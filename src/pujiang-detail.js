import * as T from 'three';
import { Batch, linear, flat, meshInto } from './city-geometry.js';
import { joinedEdges } from './street-plan.js';
import { mapAsset } from './course.js';
import { paneLighting } from './pane-lighting.js';

export const mix=([x,z],[u,v],t)=>[x+(u-x)*t,z+(v-z)*t];
export const len=([x,z],[u,v])=>Math.hypot(x-u,z-v);
export const pt=([x,z],y)=>[x,y,z];
export function frame(a,b){
  const length=len(a,b),tx=(b[0]-a[0])/length,tz=(b[1]-a[1])/length;
  return Object.assign((s,d=0)=>[a[0]+s*tx-d*tz,a[1]+s*tz+d*tx],{lengthM:length});
}
// Overlap a surveyed endpoint slightly. After float32 rounding an exact
// terminal coordinate can otherwise lie outside the last walk triangle.
export function extendPath(line,extra=.18){
  const a=frame(line[0],line[1]),b=frame(...line.slice(-2));
  return [a(-extra),...line.slice(1,-1),b(b.lengthM+extra)];
}
export const circle=([x,z],r,n=28,phase=0)=>Array.from({length:n},(_,i)=>{
  const t=phase+i*Math.PI*2/n;return [x+r*Math.cos(t),z+r*Math.sin(t)];
});
export function edges(ring,fn){ring.forEach((a,i)=>fn(a,ring[(i+1)%ring.length],i));}

function canvas(w,h,draw,repeat=false){
  if(typeof document==='undefined')return null;
  const el=document.createElement('canvas');el.width=w;el.height=h;
  draw(el.getContext('2d'));
  const t=new T.CanvasTexture(el);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;
  return t;
}
function masonry(brick){
  return canvas(512,512,g=>{
    let seed=1831;
    const rand=()=>((seed=seed*48271%2147483647)/2147483647);
    g.fillStyle=brick?'#c6a493':'#767572';g.fillRect(0,0,512,512);
    const w=brick?64:128,h=brick?20.48:64;
    for(let j=0;j<512/h;j++)for(let i=-1;i<512/w;i++){
      const x=(i+(j%2)*.5)*w,y=j*h,a=Math.round(rand()*18);
      g.fillStyle=brick?'rgb('+(164+a)+','+(78+a)+','+(49+a)+')':'rgb('+(222+a)+','+(220+a)+','+(216+a)+')';
      g.fillRect(x,y,w-1.4,h-(brick?2:1.1));
      g.fillStyle=brick?'#6d44357d':'#fffefee0';g.fillRect(x,y,w-1,1.1);
    }
    for(let j=0;j<19500;j++){
      g.fillStyle=j%2?'#442b1a38':'#f5f2ea35';g.fillRect(rand()*512,rand()*512,1.4,1.4);
    }
  },true);
}
function galleryWindows(){
  return canvas(256,256,g=>{
    const tones=g.createLinearGradient(0,0,0,256);
    for(const [t,c] of [[0,'#51555a'],[.056,'#919391'],[.15,'#deded8'],[.2,'#e8e6dc'],[.4,'#c4c7c3'],[.82,'#a0a5a8'],[1,'#5f6266']])tones.addColorStop(t,c);
    g.fillStyle=tones;g.fillRect(0,0,256,256);
    for(const u of [0,236]){
      for(let i=0;i<5;i++){
        g.fillStyle=['#75777b','#898786','#595855'][i%3];g.fillRect(u+i*4,0,4,256);
      }
    }
    g.fillStyle='#fffdf4';g.fillRect(74,24,108,5);
    g.fillStyle='#515659';g.fillRect(0,207,256,8);
    for(const x of [41,126,203]){
      g.fillStyle='#676867';g.fillRect(x,176,36,35);g.fillRect(x+13,209,6,36);
    }
    g.fillStyle='#33393b';g.fillRect(0,0,256,5);
  },true);
}

// Local wall washers. Only these materials use fixed east/south coordinates.
// No global lights or shadow maps are added to the racing scene.
function wash(mat,kind){
  const evening={value:0};
  mat.onBeforeCompile=shader=>{
    shader.uniforms.quayEvening=evening;
    shader.vertexShader='varying vec3 quayWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nquayWorld=position;');
    const flux=kind==='beacon'?`
      float h=max(0.,quayWorld.y-.4);
      float sector=atan(quayWorld.z+2375.6,quayWorld.x+437.8);
      float key=.70+.30*cos(sector*5.+.4);
      float light=.37+1.16*exp(-h*.29)*key+.35*exp(-abs(h-9.47)*3.);
      totalEmissiveRadiance+=quayEvening*vColor.rgb*vec3(1.,.54,.16)*light;
    `:kind==='paving'?`
      float r=distance(quayWorld.xz,vec2(-437.8,-2375.6));
      float pool=exp(-r*r*.022);
      float strip=exp(-abs(quayWorld.x+425.)*.23)*step(-1614.,quayWorld.z)*step(quayWorld.z,-1553.);
      totalEmissiveRadiance+=quayEvening*vec3(.96,.55,.24)*(.24*pool+.066*strip);
    `:`
      float att=.07+.085*pow(max(0.,cos(quayWorld.x*.89+quayWorld.z*.44)),6.);
      float edge=exp(-abs(quayWorld.y-8.72)*.19);
      totalEmissiveRadiance+=quayEvening*vColor.rgb*vec3(1.,.56,.29)*(att+edge*.09);
    `;
    shader.fragmentShader='uniform float quayEvening;varying vec3 quayWorld;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+flux);
  };
  mat.customProgramCacheKey=()=>'pujiang-'+kind;
  return value=>evening.value=Number(!!value);
}

const labels=['浦东美术馆','MUSEUM OF ART PUDONG','MAP','世界会客厅','THE GRAND HALLS','北外滩','漫步道   STROLL','滨江大道','陆家嘴','虹口港','吴昌硕纪念馆','颖川小筑','魔都矩阵','陆家嘴中心绿地','2'];
function lettering(labels){
  return canvas(1024,128*labels.length,g=>{
    g.textAlign='center';g.textBaseline='middle';
    labels.forEach((s,i)=>{
      if(typeof s==='function'){
        // Share the street's existing lettering atlas with a full-colour
        // transit panel. The artwork is specified in 1024 x 256 units.
        g.save();g.translate(0,i*128);g.scale(1,.5);s(g);g.restore();
        return;
      }
      const size=Math.min(105,Math.floor(970/(s.length*(i===1||i===4?.62:1))));
      g.font=s==='Kempinski'?'italic '+size+'px Georgia,serif':'bold '+size+'px "PingFang SC",system-ui,sans-serif';
      const width=Math.min(1000,g.measureText(s).width);
      g.save();g.translate(512,64+128*i);g.scale(984/width,100/size);
      g.fillStyle='#fff';g.fillText(s,0,0);g.restore();
    });
  });
}
function mirror(){
  const textures=typeof document!=='undefined'?['day','night'].map(time=>{
    const t=new T.TextureLoader().load(mapAsset('assets/shanghai/map-west-'+time+'.webp'));
    t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
  }):[null,null];
  // Perspective panorama from the in-game west facade. Project the reflected
  // sightline into that same 76 degree, 5:3 camera, fading to sky at grazing angles.
  const material=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{
    daylight:{value:textures[0]},evening:{value:textures[1]},night:{value:0}},
    vertexShader:`varying vec3 world; varying vec2 st;
    void main(){st=uv;world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader:`varying vec3 world;varying vec2 st;uniform sampler2D daylight,evening;uniform float night;
    void main(){
      vec3 v=normalize(world-cameraPosition);
      vec3 r=reflect(v,normalize(vec3(-1.,.0025*sin(37.*st.x),.0037+.004*sin(123.*st.x))));
      vec2 q=vec2(.5)+vec2(-.6*r.z,r.y)/(1.56257*max(.01,-r.x));
      float fade=smoothstep(.0,.08,min(min(q.x,1.-q.x),min(q.y,1.-q.y)));
      vec3 image=mix(texture2D(daylight,q).rgb,texture2D(evening,q).rgb,night);
      vec3 tint=mix(vec3(.065,.158,.21),vec3(.014,.037,.058),night);
      float inner=smoothstep(.012,.095,min(st.y,1.-st.y));
      vec3 col=mix(tint,mix(tint,image,fade),.50+.28*night);
      col*=vec3(.79,.96,1.)*(.85+.15*inner);
      col+=night*vec3(.13,.065,.022)*(.44+1.-inner);
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`});
  material.userData.phases=textures;return material;
}

const tones=new Map();
const color=h=>{if(!tones.has(h))tones.set(h,linear(h));return tones.get(h);};
export function detailKit(captions=labels,sharedWalls=null,sharedSigns=null){
  const group=new T.Group(), materials=[], cubes=[];
  const beaconWall=new Batch(),solid=new Batch(),stone=new Batch(),deck=new Batch(),brick=new Batch(),signs=sharedSigns??new Batch(),
    lights=new Batch(),glass=new Batch(),foliage=new Batch(),walls=sharedWalls??new Batch(),polished=new Batch();
  function face(batch,a,b,y,h,hex,scale=4){
    const u=batch===glass?1:len(a,b)/scale,v=batch===glass?1:h/scale;
    batch.quad(pt(a,y),pt(b,y),pt(b,y+h),pt(a,y+h),color(hex),[[0,0],[u,0],[u,v],[0,v]]);
  }
  function floor(ring,y,col=0xdedbd4,batch=deck,holes=[]){
    const start=batch.p.length;
    flat(batch,ring,y,color(col),holes);
    if(batch===stone||batch===deck)for(let i=start;i<batch.p.length;i+=3){
      batch.uv[i/3*2]=batch.p[i]/5.6;batch.uv[i/3*2+1]=batch.p[i+2]/5.6;
    }
  }
  function beam(a,b,y,w,h,hex){
    const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);
    if(d>.0001)cubes.push([(a[0]+b[0])/2,y+h/2,(a[1]+b[1])/2,d,h,w,-Math.atan2(dz,dx),hex]);
  }
  function box([x,z],y,w,d,h,col){cubes.push([x,y+h/2,z,w,h,d,0,col]);}
  function block(ring,y,h,col,batch=solid){
    edges(ring,(a,b)=>face(batch,a,b,y,h,col));floor(ring,y+h,col,batch);
  }
  function tube(a,b,y,Y,r,col,batch=solid,n=6){
    const axis=new T.Vector3(b[0]-a[0],Y-y,b[1]-a[1]).normalize();
    const side=axis.clone().cross(Math.abs(axis.y)>.98?new T.Vector3(1,0,0):new T.Vector3(0,1,0)).normalize();
    const up=axis.clone().cross(side);
    let old;
    for(let i=0;i<=n;i++){
      const angle=2*Math.PI*i/n,v=side.clone().multiplyScalar(r*Math.cos(angle)).addScaledVector(up,r*Math.sin(angle));
      const p=[a[0]+v.x,y+v.y,a[1]+v.z],q=[b[0]+v.x,Y+v.y,b[1]+v.z];
      if(old)batch.quad(old[0],p,q,old[1],color(col));
      old=[p,q];
    }
  }
  function ribbon(path,width,y,col,batch=deck){
    const ends=joinedEdges(path,width);
    let d=0;
    for(let i=1;i<ends.length;i++){
      const a=ends[i-1],b=ends[i],s=d;
      d+=len(a.p,b.p);
      const at=e=>typeof y==='function'?y(e.p):y;
      batch.quad(pt(a.left,at(a)),pt(b.left,at(b)),pt(b.right,at(b)),pt(a.right,at(a)),color(col),
        [[s/5.6,0],[d/5.6,0],[d/5.6,width/5.6],[s/5.6,width/5.6]]);
    }
    return ends;
  }
  function railing(path,y,height=1.13,kerb=true){
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],n=Math.ceil(len(a,b)/2.18);
      const Y=typeof y==='function'?y(a):y,H=typeof y==='function'?y(b):y;
      walls.quad(pt(a,Y-.25),pt(b,H-.25),pt(b,H+height),pt(a,Y+height));
      for(let k=0;k<=n;k++){
        const p=mix(a,b,k/n);box(p,Y+(H-Y)*k/n-.04,.075,.075,height+.03,0x424747);
      }
      if(kerb&&Math.abs(Y-H)<.001)beam(a,b,Y-.12,.21,.26,0x908c83);
      for(const h of [.25,.46,.67,.88,height])tube(a,b,Y+h,H+h,h===height?.065:.018,h===height?0x935736:0x69716f);
    }
  }
  function sign(a,b,y,h,id,col=0xf3ebd3){
    const v=1-id/captions.length,u=v-1/captions.length;
    signs.quad(pt(a,y),pt(b,y),pt(b,y+h),pt(a,y+h),color(col),[[0,u],[1,u],[1,v],[0,v]]);
  }
  function tuft(p,y,r,h,col,n=7){
    const base=circle(p,r*.7,n),rim=circle(p,r,n),top=circle(p,r*.63,n);
    edges(rim,(a,b,i)=>{
      const j=(i+1)%n;
      foliage.quad(pt(base[i],y),pt(base[j],y),pt(b,y+h*.57),pt(a,y+h*.57),color(col));
      foliage.quad(pt(a,y+h*.57),pt(b,y+h*.57),pt(top[j],y+h*.9),pt(top[i],y+h*.9),color(col));
      foliage.tri(pt(top[i],y+h*.9),pt(top[j],y+h*.9),pt(p,y+h),color(col));
    });
  }
  function bench(a,b,y){
    const f=frame(a,b),l=f.lengthM;
    for(const s of [.28,l-.28])beam(f(s,-.29),f(s,.29),y,.16,.42,0x545858);
    for(let j=-2;j<=2;j++)beam(f(0,.118*j),f(l,.118*j),y+.42,.108,.068,0xa46b42);
    for(const s of [.18,l-.18])box(f(s,-.26),y+.4,.063,.064,.49,0x454d4c);
    for(const h of [.59,.74])beam(f(0,-.28),f(l,-.28),y+h,.065,.135,0xb2794b);
  }
  function finish(night,local=true){
    function draw(batch,name,map,kind,unlit=false){
      if(!batch.p.length)return;
      const Material=unlit?T.MeshBasicMaterial:T.MeshLambertMaterial;
      const mat=new Material({side:T.DoubleSide,vertexColors:true,map:map??null,alphaTest:batch===signs?.34:0});
      materials.push(mat);
      const m=meshInto(group,batch,mat);
      m.name=name;m.receiveShadow=!unlit;m.castShadow=batch===stone||batch===brick||batch===solid;
      if(kind)m.userData.walkSurface=kind;
      if(batch===walls){m.layers.disableAll();m.userData.excludeFromRiverReflection=true;}
      return m;
    }
    const slab=stone.p.length||deck.p.length?masonry(false):null;
    const wall=draw(stone,'石材分格',slab);
    const brickwork=draw(brick,'清水红砖与灰缝',brick.p.length?masonry(true):null);
    const trim=draw(solid,'檐口、屋顶与滨江栏杆');
    const steps=draw(deck,'花岗岩广场与步道',slab,'paving');
    const white=draw(beaconWall,'海事塔 · 石砌塔身与洗墙光');
    const washes=local&&steps?[wash(steps.material,'paving')]:[];
    if(white)washes.push(wash(white.material,'beacon'));
    if(brickwork)for(const m of [brickwork,wall])washes.push(wash(m.material,'hall'));
    const windows=draw(glass,'窗框内玻璃',glass.p.length?galleryWindows():null);
    if(windows){
      windows.material.emissiveMap=windows.material.map;
      paneLighting(windows);
    }
    const lightsMesh=draw(lights,'沿江照明',null,null,true);
    const text=sharedSigns?null:draw(signs,'场馆字标和路面标记',signs.p.length?lettering(captions):null,null,true);
    const plants=draw(foliage,'沿江花境');
    const barriers=sharedWalls?null:draw(walls,'栏杆和台阶边缘',null,'barrier');
    let reflect;
    if(polished.p.length){
      reflect=mirror();materials.push(reflect);
      meshInto(group,polished,reflect).name='镜厅 · 外滩倒影';
    }
    for(const m of [wall,brickwork,trim,windows])if(m)m.userData.flightStructure=true;
    const mat=new T.MeshLambertMaterial();materials.push(mat);
    const frame=new T.InstancedMesh(new T.BoxGeometry(),mat,cubes.length);
    const t=new T.Object3D(),c=new T.Color();
    cubes.forEach(([x,y,z,w,h,d,angle,hex],i)=>{
      t.position.set(x,y,z);t.scale.set(w,h,d);t.rotation.y=angle;t.updateMatrix();
      frame.setMatrixAt(i,t.matrix);frame.setColorAt(i,c.setHex(hex));
    });
    frame.name='门窗、挑檐、灯柱与沿街小品';frame.receiveShadow=true;group.add(frame);
    group.userData.riverSilhouette=true;
    function setNight(value){
      if(reflect)reflect.uniforms.night.value=+!!value;
      for(const apply of washes)apply(value);
      for(const [obj,tone] of [[wall,0x312a23],[brickwork,0x351d11],[trim,0x171619],
          [steps,0x252320],[windows,0xe4ddd7],[plants,0x272b1b],[frame,0x211c17]])
        if(obj)obj.material.emissive.setHex(value?tone:0);
      if(lightsMesh)lightsMesh.material.color.setScalar(value?1.8:.65);
      if(text)text.material.color.setScalar(value?1.35:.93);
    }
    setNight(night);
    return {group,setNight,barriers,release(){
      group.removeFromParent();
      for(const mesh of group.children){mesh.geometry.dispose();if(mesh.isInstancedMesh)mesh.dispose();}
      const maps=new Set(materials.map(m=>m.map).filter(Boolean));
      for(const t of reflect?.userData.phases??[])if(t)maps.add(t);
      for(const t of maps)t.dispose();
      for(const m of materials)m.dispose();
    }};
  }
  return {group,beaconWall,solid,stone,deck,brick,glass,polished,lights,signs,foliage,walls,face,floor,beam,box,block,tube,ribbon,railing,sign,tuft,bench,finish,
    get beamCount(){return cubes.length;}};
}
