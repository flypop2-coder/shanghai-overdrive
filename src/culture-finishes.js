import {DoubleSide,MeshStandardMaterial,MeshLambertMaterial} from 'three';
import {Batch,linear} from './city-geometry.js';
import {frame,pt} from './pujiang-detail.js';
import {tenantInteriors} from './shanghai-night-use.js';

// Custom tower meshes already have their own mullions, coatings and UV
// offsets. Only the light behind those openings shares a common model.
const suiteLighting = tenantInteriors + `
  vec3 districtRoom(float seed,float use,float chance,float pane) {
    if (evening < .5) return vec3(0.);
    vec2 footprint=fwidth(moduleUV);
    float filterWidth=smoothstep(.22,1.05,max(footprint.x,footprint.y));
    float transmission=mix(pane,.62,filterWidth);
    #ifndef FLAT_SHADED
      float cosine=abs(dot(normalize(vViewPosition),normalize(vNormal)));
      transmission*=mix(.44,1.,smoothstep(.03,.55,cosine));
    #endif
    return 1.58*transmission*tenantLight(moduleUV,seed,use,chance,vec3(1.));
  }
`;

// Keep the clear entrance screens separate from reflective office glass.
// Material ownership follows the streamed model, including its night switch.
export function publicRoom(k,facade){
  const panes=new Batch(),wood=new Batch(),mirror=new Batch(),office=new Batch();
  const materials=[];
  function screen(a,b,y,h,n=1,door=false,tint=0x7399a6){
    const f=frame(a,b),l=f.lengthM;
    k.face(panes,a,b,y,h,tint);
    if(!door)k.face(k.walls,a,b,y,h,0xffffff);
    for(let j=0;j<=n;j++){
      const t=l*j/n;
      k.beam(f(t-.023),f(t+.023),y,.089,h,0x7f9298);
    }
  }
  function install(model,night,focus,radius){
    const change=model.setNight,release=model.release;
    function attach(batch,name,mat){
      materials.push(mat);
      const mesh=batch.mesh(mat);
      if(!mesh)return;
      mesh.name=name;
      if(batch!==panes)mesh.userData.flightStructure=true;
      model.group.add(mesh);
    }
    const common={side:DoubleSide,vertexColors:true};
    const window=new MeshStandardMaterial({...common,metalness:.38,roughness:.13,transparent:true,opacity:.25,depthWrite:false,forceSinglePass:true});
    attach(panes,'通透落地玻璃',window);
    const warm=new MeshLambertMaterial({...common});
    attach(wood,'室内木饰面与暖光',warm);
    const plate=new MeshStandardMaterial({...common,metalness:.59,roughness:.2});
    attach(mirror,'折面幕墙',plate);
    const glass=new MeshStandardMaterial({...common,metalness:.54,roughness:.17});
    const evening={value:0};
    const pools=[[...focus,radius],...(facade?.entrances??[])];
    // Spill from the illuminated foyer onto floors, benches and stairs.
    // World-space falloff keeps the landmark's distant surroundings dark.
    for(const obj of model.group.children){
      if(!obj.isInstancedMesh&&obj.userData.walkSurface!=='paving')continue;
      const mat=obj.material;
      mat.customProgramCacheKey=()=>'lobby-spill-'+pools.length;
      mat.onBeforeCompile=shader=>{
        shader.uniforms.roomNight=evening;
        shader.uniforms.pool={value:new Float32Array(pools.flat())};
        shader.vertexShader='varying vec2 roomXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
          #ifdef USE_INSTANCING
            roomXZ=(instanceMatrix*vec4(position,1.)).xz;
          #else
            roomXZ=position.xz;
          #endif
        `);
        shader.fragmentShader='varying vec2 roomXZ;uniform float roomNight;uniform vec3 pool['+pools.length+'];\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          float spill=0.;
          for(int i=0;i<${pools.length};i++){
            vec2 offset=(roomXZ-pool[i].xy)/pool[i].z;
            spill=max(spill,exp(-dot(offset,offset)*1.26));
          }
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.725,.46)*(.11+.65*roomNight)*spill;
        `);
      };
    }
    // Three keys on the callback source by default. Here two callbacks
    // can have identical source but close over different fragment code.
    if(facade)glass.customProgramCacheKey=()=>facade.fragment;
    glass.onBeforeCompile=s=>{
      s.vertexShader='varying vec2 moduleUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n moduleUV=uv;');
      s.fragmentShader=s.fragmentShader.replace('void main() {',
        'varying vec2 moduleUV;uniform float evening;\n'+suiteLighting+'\nvoid main() {')
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        ${facade?.fragment??`vec2 m=moduleUV;
        float storey=floor(m.y);
        vec2 cell=fract(m);
        float key=fract(sin(dot(vec2(floor(m.x*.33),storey),vec2(17.21,1.47)))*3274.);
        float edge=smoothstep(.04,.08,cell.x)*(1.-smoothstep(.92,.96,cell.x));
        float clear=smoothstep(.11,.16,cell.y)*(1.-smoothstep(.78,.84,cell.y));
        float pane=edge*clear;
        diffuseColor.rgb*=mix(.48,1.12,pane)*(.84+.24*key);
        float service=1.-step(.1,mod(storey+1.,10.));
        vec3 office=districtRoom(19.,0.,.218,pane)*step(storey,36.)*(1.-service);
        totalEmissiveRadiance+=evening*(office+vec3(.005,.008,.014)+vec3(.035,.07,.12)*service*edge);`}
        // Do not let the bright daylight albedo turn unlit glass cyan.
        float paneLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(paneLuma),diffuseColor.rgb,.65)*.47,evening);
      `);
      s.uniforms.evening=evening;
    };
    attach(office,facade?.name??'友邦金融中心 · 竖梃与分层办公玻璃',glass);
    model.setNight=value=>{
      change(value);evening.value=Number(!!value);
      plate.envMapIntensity=value?.32:1.04;
      glass.envMapIntensity=value?.34:1.09;
      window.opacity=value?.145:.27;
      window.envMapIntensity=value?.38:1;
      warm.emissive.setScalar(value?.39:.12);
      // Interior lighting follows the individual finish colour.
    };
    warm.onBeforeCompile=s=>{
      s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n totalEmissiveRadiance*=vColor.rgb*vec3(1.,.74,.44);');
    };
    model.release=()=>{materials.forEach(m=>m.dispose());release();};
    model.setNight(night);
    return model;
  }
  return {panes,wood,mirror,office,screen,install};
}

// World axes may be rotated. The riser at a landing faces the lower level.
export function steps(k,a,b,y,Y,width,count,col,rail=false){
  const f=frame(a,b),d=f.lengthM/count,w=width/2,h=(Y-y)/count;
  for(let j=0;j<count;j++){
    const p=f(j*d,-w),q=f(j*d,w),u=f(j*d+d,-w),v=f(j*d+d,w);
    const top=y+h*(j+1);
    k.floor([p,u,v,q],top,col);
    k.face(k.solid,p,q,top-h,h,0xb19578);
    k.beam(p,q,top,.038,.009,0xe9c894);
    if(rail)for(const sign of [-1,1]){
      const x=f(j*d,sign*w),z=f(j*d+d,sign*w);
      k.face(k.solid,x,z,top-.46,.46,col);
      k.face(k.walls,x,z,top-.17,1.31,0xffffff);
      if(j%3===0)k.tube(x,x,top,top+1,.032,0x987650);
    }
  }
  if(rail)for(const side of [-w,w]){
    const p=f(0,side),q=f(f.lengthM,side);
    k.tube(p,q,y+1.06,Y+1.06,.051,0xa17845);
    k.tube(p,q,y-.32,Y-.32,.14,0xc6b6a4);
  }
  if(rail)k.solid.quad(pt(f(0,-w),y-.36),pt(f(0,w),y-.36),pt(f(f.lengthM,w),Y-.36),pt(f(f.lengthM,-w),Y-.36),linear(col));
}
