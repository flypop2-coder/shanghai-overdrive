import * as T from 'three';
import { installDayGrassVariation } from './grass-material.js';
import { Batch, linear, meshInto } from './city-geometry.js';
import { mapAsset } from './course.js';
import { mapTileJSON } from './map-tile-json.js';
import { walkSurface } from './walk-surfaces.js';

const base='assets/routes/pudong-airport/';
const lightColors={
  101:0x2bd593,102:0x337bd8,103:0xf9ab26,104:0xf4b337,105:0x43dca7,106:0xf44839,
  white:0xffeed0, amber:0xffb444, red:0xf44839, green:0x62ec8e,
};
const floorColors={1:linear(0x565b59),2:linear(0xa29e92),5:linear(0x818170),27:linear(0x525456),31:linear(0x484a4b),35:linear(0x414345),50:linear(0xb0aaa0)};
const runwayColor=linear(0xa4a195), asphaltRunwayColor=linear(0x444648), shoulderColor=linear(0x85877e), blastColor=linear(0x505452);
const runwayWhite=linear(0xdfdfd1), yellow=linear(0xf5c758);
const planeY=.224;
let pending;
function loadLayout() {
  const read=async file=>{
    const res=await fetch(mapAsset(base+file));
    if(!res.ok)throw Error('浦东机场地面资料未能载入');
    return mapTileJSON(res,true);
  };
  return pending??=Promise.all([read('airfield-geometry.json.gz'),read('airfield-infields.json.gz')])
    .then(([layout,infields])=>({...layout,infields})).catch(error=>{pending=null;throw error;});
}

// The same data powers the route and the open city. All groups and GPU
// resources are scene-owned, while the decoded immutable survey is shared.
export async function createPvgAirfield({airfield,night=false,geometry}) {
  const data=geometry??await loadLayout();
  const group=new T.Group(), transient=[];
  group.name=airfield.sceneName ?? '浦东国际机场 · 飞行区';
  const floor=new T.MeshLambertMaterial({vertexColors:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});
  const pigment=new T.MeshLambertMaterial({vertexColors:true, polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-12});
  const dash=paintMaterial();
  const glow=lightMaterial();
  const vertical=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const lod=[];
  floor.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 apronPosition; varying vec2 runwayUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\napronPosition=(modelMatrix*vec4(position,1.)).xz; runwayUV=uv;');
    shader.fragmentShader='varying vec2 apronPosition; varying vec2 runwayUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 panel=mat2(.951,-.309,.309,.951)*apronPosition/vec2(5.0,5.25);
      vec2 aa=max(fwidth(panel),vec2(.0005));
      vec2 border=1.-smoothstep(vec2(.002),aa*1.2+vec2(.004),min(fract(panel),1.-fract(panel)));
      float fade=1.-smoothstep(.018,.23,max(aa.x,aa.y));
      float varied=fract(sin(dot(mod(floor(panel),173.),vec2(15.19,49.13)))*715.27);
      diffuseColor.rgb*=1.+fade*((varied-.5)*.028-max(border.x,border.y)*.13);
      if(runwayUV.x>1000.){
        float len=floor((runwayUV.x+50.)/100.)*100.;
        float sideways=runwayUV.x-len;
        float s=min(runwayUV.y,len-runwayUV.y);
        float envelope=(.18+.82*smoothstep(30.,220.,s))*(1.-smoothstep(420.,1420.,s));
        float lane=exp(-pow((abs(sideways)-4.8)/4.2,2.))+.38*exp(-pow(sideways/7.,2.));
        float streak=.66+.2*cos(sideways*2.7+sin(runwayUV.y*.013))+.14*cos(sideways*6.5);
        diffuseColor.rgb*=1.-min(.5, .44*envelope*lane*streak);
      }
    `);
  };
  const common={floor,pigment,dash,glow,vertical};
  if(data.infields) {
    const grass=new T.MeshLambertMaterial({color:0x838259,polygonOffset:true,polygonOffsetFactor:-.5,polygonOffsetUnits:-2});
    grass.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec2 grassXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\ngrassXZ=(modelMatrix*vec4(position,1.)).xz;');
      shader.fragmentShader=`varying vec2 grassXZ;
        float grassHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
        float grassNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(grassHash(i),grassHash(i+vec2(1.,0.)),f.x),mix(grassHash(i+vec2(0.,1.)),grassHash(i+1.),f.x),f.y);}
      `+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec2 p=mat2(.951,-.309,.309,.951)*grassXZ;
        float range=max(fwidth(p.x),fwidth(p.y));
        float broad=grassNoise(p/vec2(39.,73.));
        float turf=(grassNoise(p*vec2(1.3,.55))-.5)*(1.-smoothstep(.4,2.,range));
        float blade=(grassNoise(p*vec2(9.,3.))-.5)*(1.-smoothstep(.035,.3,range));
        diffuseColor.rgb *= vec3(.89+broad*.22,.87+broad*.27,1.02-broad*.14)*(1.+turf*.13+blade*.19);
      `);
    };
    grass.userData.setNight = installDayGrassVariation(grass,night,'field');
    common.grass=grass;
    const pos=[];
    for(const [ix,iz,faces] of data.infields.tiles){
      const x=ix*airfield.tileSize,z=iz*airfield.tileSize;
      for(let i=0;i<faces.length;i+=2)pos.push(x+faces[i]/10,.142,z+faces[i+1]/10);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geometry.computeVertexNormals();
    const patch=new T.Mesh(geometry,grass);
    patch.receiveShadow=true;
    group.add(walkSurface(patch,'grass'));
  }
  for(const [ix,iz,dataTile] of data.tiles) {
    const root=new T.Group();
    const x=ix*airfield.tileSize, z=iz*airfield.tileSize;
    root.position.set(x,0,z);
    const tilesize=airfield.tileSize;
    const p=dataTile.floor??[], surf=new Batch();
    for(let i=0;i<p.length;i+=7){
      const code=p[i], y=planeY+(code===2?.008:code===5?-.018:0);
      surf.tri([p[i+1]/10,y,p[i+2]/10],[p[i+3]/10,y,p[i+4]/10],[p[i+5]/10,y,p[i+6]/10],floorColors[code]??floorColors[2]);
    }
    walkSurface(meshInto(root,surf,floor),'paving');
    const stripMesh=lineMesh(dataTile.line??[],dash);
    if(stripMesh) root.add(stripMesh);
    const dots=[];
    for(let i=0, lights=dataTile.light??[];i<lights.length;i+=3) {
      const id=lights[i], col=id===105 && i%2 ? lightColors.amber : lightColors[id]??lightColors.amber;
      dots.push([lights[i+1]/10,.38,lights[i+2]/10,col]);
    }
    const lamps=points(dots,glow);
    if(lamps) root.add(lamps);
    group.add(root);
    lod.push({x:x+tilesize/2,z:z+tilesize/2,stripMesh, lamps});
  }
  const markings=new Batch(), surface=new Batch(), structures=new Batch(), lamps=[];
  for(const runway of airfield.runways) addRunway(runway,surface,markings,lamps);
  for(const location of airfield.windsocks) windsock(structures,location);
  for(const [type,x,z,h] of airfield.fixtures) {
    const angle=h*Math.PI/180, dx=Math.cos(angle),dz=Math.sin(angle);
    // Each PAPI survey entry is a row of four lamp heads, not four red beacons.
    const count=type===2?4:2;
    for(let i=0;i<count;i++){
      const off=(i-(count-1)/2)*(type===2?8.5:1.6);
      const px=x+dx*off,pz=z+dz*off;
      block(structures,px,pz,.22,.6,.38,.32,linear(0x93948c));
      if(type===2){
        const cut=[2.5,2.83,3.17,3.5][i]*Math.PI/180;
        lamps.push([px,.88,pz,lightColors.red,lightColors.white,[0,0],cut]);
      } else lamps.push([px,.88,pz,lightColors.amber]);
    }
  }
  const runwaySurface=floor.clone();
  runwaySurface.onBeforeCompile=floor.onBeforeCompile;
  runwaySurface.polygonOffsetUnits=-7;
  common.runwaySurface=runwaySurface;
  walkSurface(meshInto(group,surface,runwaySurface),'paving');
  meshInto(group,markings,pigment);
  meshInto(group,structures,vertical);
  const runwayLights=points(lamps,glow);
  group.add(runwayLights);
  const signs=makeSigns(data.signs,transient);
  if(signs) group.add(signs);
  const setNight=value=>{
    night=!!value;
    common.grass?.color.setHex(night ? 0x838259 : 0x788958);
    common.grass?.userData.setNight(night);
    glow.uniforms.power.value=night?1:.035;
    dash.uniforms.night.value=night?.39:1;
    if(signs) signs.material.color.setScalar(night?.68:1);
  };
  group.userData.setNight=setNight;
  group.userData.update=pos=>{
    if (!pos || !Number.isFinite(pos.x+pos.z)) return;
    for(const part of lod){
      const d=Math.hypot(pos.x-part.x,pos.z-part.z);
      if(part.stripMesh) part.stripMesh.visible=d<2100+Math.min(1000,Math.max(0,pos.y??0));
      if(part.lamps) part.lamps.visible=night && d<3400;
    }
  };
  group.userData.dispose=()=>{
    group.traverse(o=>o.geometry?.dispose());
    Object.values(common).forEach(m=>m.dispose());
    transient.forEach(resource=>resource.dispose());
  };
  setNight(night);
  return group;
}

function paintMaterial() {
  // S is the original stripe station; lane gaps and double/hold bars survive
  // arbitrary curve subdivision and the 850 m tile boundaries.
  return new T.ShaderMaterial({depthWrite:false, side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-10,
    uniforms:{night:{value:1}},
    vertexShader:`attribute float style; varying float code; varying vec2 st;
    void main(){st=uv;code=style;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float code;varying vec2 st;uniform float night;
    float stripe(float t,float middle,float w){return 1.-smoothstep(w,w+max(.015,fwidth(t)*.5),abs(t-middle));}
    void main(){
      float c=code>50.?code-50.:code,t=st.y;
      bool border=code>50.;bool road=c>=19.;float draw=1.;
      float dashed=step(mod(st.x,6.),3.0);
      if(c==2.||c==22.||c==8.)draw=dashed;
      if(c==3.) draw=max(stripe(t,-.18,.075),stripe(t,.18,.075));
      if(c==4.) draw=max(max(stripe(t,-.53,.105),stripe(t,-.18,.105)),max(stripe(t,.18,.105),stripe(t,.53,.105))*step(mod(st.x,1.8),.9));
      if(c==5.) draw=max(stripe(t,-.16,.08),stripe(t,.16,.08)*dashed);
      if(c==6.) draw=max(stripe(abs(t),.43,.07),step(mod(st.x,2.),.18));
      if(c==7.) draw=max(stripe(t,0.,.075),stripe(abs(t),.36,.075)*dashed);
      if(c==21.) draw=step(.5,fract(st.x/.8+step(0.,t)*.5));
      if(c==1.||c==2.||c==8.) draw*=stripe(t,0.,.105);
      vec3 ink=road?(c==24.?vec3(.63,.14,.115):vec3(.77,.76,.66)):vec3(.97,.62,.065);
      if(draw<.5 && !border) discard;
      gl_FragColor=vec4(mix(vec3(.07,.07,.058),ink,draw)*night,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
}

function lineMesh(data,material) {
  if(!data.length)return null;
  const pos=[],uv=[],codes=[],index=[];
  for(let i=0;i<data.length;i+=6){
    const style=data[i], c=style>50?style-50:style;
    const x=data[i+1]*.1,z=data[i+2]*.1,nx=data[i+3]*.1,nz=data[i+4]*.1,station=data[i+5]*.1;
    const len=Math.hypot(nx-x,nz-z);
    if(len<.04)continue;
    const half=({3:.28,4:.7,5:.3,6:.56,7:.52,21:.44,24:.17,32:.2}[c]??.13)+(style>50?.048:0);
    const dx=(nz-z)*half/len,dz=(x-nx)*half/len, first=pos.length/3;
    pos.push(x-dx,.278,z-dz,x+dx,.278,z+dz,nx+dx,.278,nz+dz,nx-dx,.278,nz-dz);
    uv.push(station,-half,station,half,station+len,half,station+len,-half);
    codes.push(style,style,style,style);
    index.push(first,first+1,first+2,first,first+2,first+3);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geom.setAttribute('style',new T.Uint8BufferAttribute(codes,1));geom.setIndex(index);
  const mesh=new T.Mesh(geom,material);mesh.renderOrder=1;return mesh;
}

function lightMaterial(){
  return new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexColors:true,
    uniforms:{power:{value:1}},
    vertexShader:`attribute vec3 reverseColor;attribute vec3 bearing;
    varying vec3 hue;varying float range;void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;
      gl_Position.z-=.0000018*gl_Position.w;
      vec3 delta=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;
      float dir=dot(delta.xz,bearing.xy);
      float blend=bearing.z>0.?smoothstep(bearing.z-.002,bearing.z+.002,atan(delta.y,max(length(delta.xz),.1))):step(0.,dir);
      hue=mix(color,reverseColor,blend);range=length(v.xyz);gl_PointSize=clamp(290./max(1.,-v.z)+1.7,1.,11.);
    }`,
    fragmentShader:`varying vec3 hue;varying float range;uniform float power;void main(){
      float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;
      gl_FragColor=vec4(hue,power*(1.-smoothstep(900.,4800.,range))*exp(-3.*r*r));
      #include <colorspace_fragment>
    }`
  });
}

function points(rows,mat){
  if(!rows.length)return null;
  const position=[],colors=[],reverse=[],bearing=[],cache=new Map();
  const color=hex=>{if(!cache.has(hex))cache.set(hex,linear(hex));return cache.get(hex);};
  for(const [x,y,z,col,back=col,axis=[0,0],slope=0] of rows){
    position.push(x,y,z);colors.push(...color(col));reverse.push(...color(back));
    bearing.push(...axis,slope);
  }
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geom.setAttribute('reverseColor',new T.Float32BufferAttribute(reverse,3));
  geom.setAttribute('bearing',new T.Float32BufferAttribute(bearing,3));
  return new T.Points(geom,mat);
}

function block(batch,x,z,y,wide,deep,height,c) {
  const a=[x-wide/2,y,z-deep/2],b=[x+wide/2,y,z-deep/2],d=[x-wide/2,y,z+deep/2],e=[x+wide/2,y,z+deep/2];
  const up=p=>[p[0],y+height,p[2]];
  for(const [p,q] of [[a,b],[b,e],[e,d],[d,a]])batch.quad(p,q,up(q),up(p),c);
  batch.quad(up(a),up(d),up(e),up(b),c);
}
function windsock(batch,[x,z]){
  block(batch,x,z,.25,.15,.15,5.8,linear(0xb7b5a8));
  for(let band=0;band<5;band++){
    const ring=(i,j)=>{
      const angle=2*Math.PI*j/8,r=.52-.067*i;
      return [x+i*.62,6.05-i*.13+r*Math.cos(angle),z+.15*i+r*Math.sin(angle)];
    };
    for(let j=0;j<8;j++)batch.quad(ring(band,j),ring(band+1,j),ring(band+1,j+1),ring(band,j+1),
      linear(band%2?0xe6e2d1:0xd66d27));
  }
}

// Runway thresholds share a coordinate frame with their stopways. A positive
// lateral offset is to a pilot's right when reading the near-end designation.
function addRunway(r,bed,marks,lamps){
  const dx=r.b[0]-r.a[0],dz=r.b[1]-r.a[1],length=Math.hypot(dx,dz),tx=dx/length,tz=dz/length;
  const half=r.width/2, test=r.ref==='15/33';
  const at=(s,u,h)=>[r.a[0]+tx*s-tz*u,h,r.a[1]+tz*s+tx*u];
  function rect(batch,s,t,l,rr,h,color) {
    batch.quad(at(s,l,h),at(s,rr,h),at(t,rr,h),at(t,l,h),color);
  }
  function line(s,u,t,v,w,col=runwayWhite) {
    const len=Math.hypot(t-s,v-u);if(!len)return;
    const ds=(v-u)/len*w/2,du=(s-t)/len*w/2;
    marks.quad(at(s+ds,u+du,.303),at(s-ds,u-du,.303),at(t-ds,v-du,.303),at(t+ds,v+du,.303),col);
  }
  // The public 15/33 footprint includes 7.5 m paved shoulders on each side.
  rect(bed,-r.overruns[0],length+r.overruns[1],-half-7.5,half+7.5,.244,shoulderColor);
  for(const [a,b] of [[-r.overruns[0],0],[length,length+r.overruns[1]]])
    rect(bed,a,b,-half,half,.251,blastColor);
  const L=r.referenceLength;
  bed.quad(at(0,-half,.255),at(0,half,.255),at(length,half,.255),at(length,-half,.255),r.finish==='asphalt'?asphaltRunwayColor:runwayColor,
    [[L-half,0],[L+half,0],[L+half,length],[L-half,length]]);
  rect(marks,0,length,-half+.3,-half+1.2,.296,runwayWhite);
  rect(marks,0,length,half-1.2,half-.3,.296,runwayWhite);
  const ids=r.ref.split('/');
  const glyphs={
    1:[[[.18,.75],[.5,1],[.5,0]]],
    2:[[[.04,.78],[.18,.99],[.8,.99],[.97,.83],[.97,.69],[.03,.12],[.03,.01],[.98,.01]]],
    3:[[[0,1],[.8,1],[.97,.88],[.97,.66],[.7,.51],[.96,.39],[.96,.15],[.8,.01],[.02,.01]],[[.34,.51],[.72,.51]]],
    4:[[[.79,0],[.79,1],[.63,1],[.05,.4],[.05,.32],[1,.32]]],
    5:[[[.95,.99],[.05,.99],[.05,.56],[.76,.56],[.95,.45],[.95,.15],[.78,.01],[.03,.01]]],
    6:[[[.86,.99],[.37,.99],[.06,.71],[.06,.14],[.2,.01],[.8,.01],[.97,.18],[.97,.43],[.8,.55],[.09,.55]]],
    7:[[[0,1],[.95,1],[.27,0]]],
    8:[[[.22,.5],[.06,.65],[.06,.84],[.22,1],[.78,1],[.94,.84],[.94,.65],[.78,.5],[.22,.5],[.05,.36],[.05,.15],[.21,.01],[.79,.01],[.95,.15],[.95,.36],[.78,.5]]],
    L:[[[.12,1],[.12,.02],[.95,.02]]],
    R:[[[.11,0],[.11,.99],[.8,.99],[.96,.81],[.96,.61],[.8,.48],[.12,.48]],[[.53,.48],[.98,0]]]
  };
  const offsets=r.thresholdOffsets??[0,0];
  for(const end of [0,1]){
    const forward=end?-1:1,offset=offsets[end];
    const st=n=>end?length-offset-n:n+offset;
    const lateral=u=>u*forward;
    const stripe=(lo,hi,a,b,col=runwayWhite)=>rect(marks,Math.min(st(lo),st(hi)),Math.max(st(lo),st(hi)),Math.min(lateral(a),lateral(b)),Math.max(lateral(a),lateral(b)),.293,col);
    const sideline=(a,u,b,v,w,col)=>line(st(a),lateral(u),st(b),lateral(v),w,col);
    if(offset>0){
      stripe(-1.8,0,-half+1.2,half-1.2);
      for(let d=-offset+18;d < -12;d+=40){
        sideline(d-7,0,d+5,0,.55);
        sideline(d-1,-2,d+5,0,.55);sideline(d-1,2,d+5,0,.55);
      }
    }
    const bars=r.width<50?6:8, spacing=Math.min(1.8,(half-2.5)/(bars*2));
    for(let k=0;k<bars;k++) for(const side of [-1,1]){
      let u=1.65+k*spacing*2;
      stripe(6,36,side*u,side*(u+spacing));
    }
    const text=(chars,s,width,height)=>{
      const gap=width*.3,full=chars.length*(width+gap)-gap;
      [...chars].forEach((char,i)=>{
        for(const path of glyphs[char]??[])for(let j=1;j<path.length;j++){
          const a=path[j-1],b=path[j],u=-full/2+i*(width+gap);
          sideline(s+a[1]*height,u+a[0]*width,s+b[1]*height,u+b[0]*width,width*.14);
        }
      });
    };
    text(ids[end].slice(0,2),54,8,24);
    if(ids[end].length>2)text(ids[end].slice(2),88,6,14);
    for(const side of [-1,1]){
      stripe(385,430,side*8.5,side*16);
      for(const meter of [150,300,600,750,900]){
        const stripes=meter<=300?3:meter<=600?2:1;
        for(let i=0;i<stripes;i++){
          const u=9.1+i*2.3;
          stripe(meter,meter+22.5,side*u,side*(u+1.15));
        }
      }
    }
    for(let s=15;s<r.overruns[end]-2;s+=20){
      sideline(-offset-s,-half*.64,-offset-s+9,0,.85,yellow);
      sideline(-offset-s+9,0,-offset-s,half*.64,.85,yellow);
    }
    if(!test){
      for(let u=-half+2;u<=half;u+=3)lamps.push([...at(st(0),u,.43),lightColors.green,lightColors.red,[forward*tx,forward*tz]]);
      for(let n=1;n<=15;n++){
        const s=st(-n*30);for(const u of [-1.6,0,1.6])lamps.push([...at(s,u,.55),lightColors.white]);
        if(n===5 || n===10)for(let u=-14;u<=14;u+=2)lamps.push([...at(s,u,.55),lightColors.white]);
      }
    }
  }
  for(let s=offsets[0]+116;s<length-offsets[1]-116;s+=60)
    rect(marks,s,Math.min(length-offsets[1]-116,s+30),-.45,.45,.291,runwayWhite);
  if(test){
    for(const sign of [-1,1])line(length*.5-10,-10*sign,length*.5+10,10*sign,1.3);
  } else {
    for(let s=0;s<=length;s+=60){
      for(const side of [-1,1])lamps.push([...at(s,side*(half+1.4),.42),lightColors.white]);
    }
    const centerColor=(remaining,i)=>remaining<300 || remaining<900 && i%2===0 ? lightColors.red : lightColors.white;
    for(let s=15,i=0;s<length;s+=15,i++)
      lamps.push([...at(s,.1,.38),centerColor(length-s,i),centerColor(s,i),[tx,tz]]);
  }
}

function makeSigns(signs,resources){
  if(typeof document==='undefined')return null;
  const atlas=document.createElement('canvas'),count=32,w=96,h=22;
  const keys=[...new Set(signs.map(row=>row[4]))];
  const rows=Math.ceil(keys.length/count);
  atlas.width=count*w;atlas.height=rows*h;
  const ctx=atlas.getContext('2d');if(!ctx)return null;
  const lookup=new Map(),arrow={l:'←',r:'→',u:'↑',d:'↓',ld:'↙',lu:'↖',rd:'↘',ru:'↗'};
  for(let i=0;i<keys.length;i++){
    const raw=keys[i],x=(i%count)*w,y=Math.floor(i/count)*h;
    let mode='Y';const sections=[];
    function put(label){
      if(!label)return;
      if(sections.at(-1)?.mode===mode) sections.at(-1).label+=label;
      else sections.push({mode,label});
    }
    for(const token of raw.split(/(\{[^}]*\})/)){
      if(token.startsWith('{')){
        for(const code of token.slice(1,-1).split(',')){
          if(code[0]==='@') mode=code.slice(1);
          else if(code[0]==='^')put(arrow[code.slice(1)]??'');
        }
      } else put(token.replaceAll('|',' '));
    }
    const letters=sections.reduce((s,v)=>s+v.label.length,0)||1;
    let u=x+1;
    ctx.font='bold 14px system-ui';ctx.textBaseline='middle';ctx.textAlign='center';
    for(const part of sections){
      const dx=(w-2)*part.label.length/letters;
      ctx.fillStyle=part.mode==='L'?'#191b18':part.mode==='R'?'#9b382c':'#d6aa45';
      ctx.fillRect(u,y+1,dx,h-2);
      ctx.fillStyle=part.mode==='L'?'#ebcb60':part.mode==='R'?'#f3e5d1':'#292a21';
      ctx.fillText(part.label,u+dx/2,y+h/2,Math.max(1,dx-2));u+=dx;
    }
    lookup.set(raw, {u:(x+1)/atlas.width,v:1-(y+h-1)/atlas.height,
      uu:(x+w-1)/atlas.width,vv:1-(y+1)/atlas.height,width:Math.min(8,Math.max(1.3,letters*.42))});
  }
  const map=new T.CanvasTexture(atlas);map.colorSpace=T.SRGBColorSpace;
  const material=new T.MeshBasicMaterial({map,side:T.DoubleSide});
  resources.push(material,map);
  const batch=new Batch();
  for(const [x,z,heading,size,label] of signs){
    const t=lookup.get(label),ang=heading*Math.PI/180,ux=Math.cos(ang)*t.width/2,uz=Math.sin(ang)*t.width/2;
    const low=.43,high=low+(size===3?.89:.65);
    batch.quad([x-ux,low,z-uz],[x+ux,low,z+uz],[x+ux,high,z+uz],[x-ux,high,z-uz],undefined,
      [[t.u,t.v],[t.uu,t.v],[t.uu,t.vv],[t.u,t.vv]]);
  }
  return batch.mesh(material);
}
