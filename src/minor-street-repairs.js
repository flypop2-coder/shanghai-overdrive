import { DataTexture, NearestFilter, RGBAFormat, RGFormat, Vector2 } from 'three';

const cellsPerPage = 8;
const key = (x,z) => (x+32768)*65536+z+32768;

function texture(bytes, width, height, format) {
  const map = new DataTexture(bytes, width, height, format);
  map.minFilter = map.magFilter = NearestFilter;
  map.generateMipmaps = false;
  map.userData.streetLibrary = true;
  map.needsUpdate = true;
  return map;
}

// The two lookup textures cover only pages actually containing a ground-street
// repair. Both banks of the river and every scene share the same metre frame.
export function readStreetRepairs(buffer) {
  const data = new DataView(buffer);
  if (data.byteLength < 12 || data.getUint32(0) !== 0x53485253 ||
      data.getUint32(4, true) !== 1) throw Error('上海小路路面资料无效');
  const count = data.getUint32(8, true);
  if (!count || data.byteLength !== 12 + 12 * count) throw Error('上海小路路面资料无效');
  const slots = new Map(), ways = new Set();
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (let i = 12; i < data.byteLength; i += 12) {
    const x = Math.floor(data.getInt16(i,true)/cellsPerPage);
    const z = Math.floor(data.getInt16(i+2,true)/cellsPerPage);
    const cell = key(x,z);
    if (!slots.has(cell)) slots.set(cell,slots.size);
    minX=Math.min(x,minX); maxX=Math.max(x,maxX);
    minZ=Math.min(z,minZ); maxZ=Math.max(z,maxZ);
    ways.add(data.getUint32(i+8,true));
  }
  const width=maxX-minX+1, height=maxZ-minZ+1;
  const columns=Math.ceil(Math.sqrt(slots.size));
  const atlasWidth=columns*cellsPerPage, atlasHeight=Math.ceil(slots.size/columns)*cellsPerPage;
  const index=new Uint8Array(width*height*2), atlas=new Uint8Array(atlasWidth*atlasHeight*4);
  for (let i = 12; i < data.byteLength; i += 12) {
    const x=data.getInt16(i,true), z=data.getInt16(i+2,true);
    const px=Math.floor(x/cellsPerPage), pz=Math.floor(z/cellsPerPage);
    const slot=slots.get(key(px,pz)), addr=((pz-minZ)*width+px-minX)*2;
    index[addr]=(slot+1)&255;
    index[addr+1]=(slot+1)>>8;
    const ax=(slot%columns)*cellsPerPage+x-px*cellsPerPage;
    const az=Math.floor(slot/columns)*cellsPerPage+z-pz*cellsPerPage;
    atlas.set(new Uint8Array(buffer,i+4,4),4*(az*atlasWidth+ax));
  }
  return {
    ways, origin:new Vector2(minX,minZ), columns,
    index:texture(index,width,height,RGFormat),
    sites:texture(atlas,atlasWidth,atlasHeight,RGBAFormat),
  };
}

export const minorStreetShader = `
  varying vec3 vStreetWorld;
  uniform sampler2D streetPageIndex, streetSites;
  uniform ivec2 streetOrigin;
  uniform int streetColumns;
  float localStreetWear(vec3 p) {
    vec2 pixel = fwidth(p.xz);
    float aa = max(.003,max(pixel.x,pixel.y));
    // No ground repair may project onto an overpass, tunnel or distant mip.
    if (abs(p.y) > .65 || aa > .56) return 1.;
    vec2 metric = p.xz / 32.;
    ivec2 cell = ivec2(floor(metric)), page = ivec2(floor(metric/8.));
    ivec2 coord = page - streetOrigin;
    if (any(lessThan(coord,ivec2(0))) || any(greaterThanEqual(coord,textureSize(streetPageIndex,0)))) return 1.;
    ivec2 code = ivec2(texelFetch(streetPageIndex,coord,0).rg*255.+.5);
    int slot = code.x + 256*code.y - 1;
    if (slot < 0) return 1.;
    ivec2 uv = 8*ivec2(slot%streetColumns,slot/streetColumns)+(cell-8*page);
    vec4 mark = texelFetch(streetSites,uv,0);
    vec2 delta = (fract(metric)-mark.rg)*32.;
    if (mark.a == 0. || dot(delta,delta)>12.25) return 1.;
    float angle=mark.b*3.14159265, type=floor(mark.a*255.+.5);
    vec2 direction=vec2(cos(angle),sin(angle));
    vec2 lane=vec2(dot(delta,direction),dot(delta,vec2(-direction.y,direction.x)));
    float v=fract(type*.618034), w=fract(type*.381966+.37);
    if (mod(type,3.)<1.) {
      float halfLen=1.2+1.45*w;
      float bend=sin(2.1*lane.x+type)*.049+sin(6.7*lane.x+type)*.016;
      float line=abs(lane.y-bend), halfWidth=.010+.009*v;
      float seal=1.-smoothstep(max(0.,halfWidth-aa*.5),halfWidth+aa*.5,line);
      seal*=min(1.,2.*halfWidth/aa)*(1.-smoothstep(halfLen-.25,halfLen,abs(lane.x)));
      return 1.-.19*seal*(1.-smoothstep(.025,.12,aa));
    }
    vec2 halfSize=vec2(.78+1.18*w,.32+.26*v);
    vec2 edge=abs(lane)-halfSize;
    float dist=max(edge.x,edge.y);
    float fill=1.-smoothstep(-aa*.5,aa*.5,dist);
    float joint=(1.-smoothstep(.011,.022+aa*.5,abs(dist)))*min(1.,.032/aa);
    return 1.-((.082+.065*v)*fill+.055*joint)*(1.-smoothstep(.18,.56,aa));
  }
`;
