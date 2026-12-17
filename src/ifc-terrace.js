import {linear} from './city-geometry.js';
import {frame,edges,pt,mix,circle} from './pujiang-detail.js';
import {podium,skylight} from './ifc-precinct.js';
import {loop,white,silver,slate,steel} from './plaza-details.js';

// Successive sections through the glazed horseshoe. Use corresponding
// vertices on the outer edge and the scalloped courtyard edge so the
// open centre remains a terrace when viewed from either tower.
const spans=[[34,33],[35,32],[0,31],[1,29],[2,27],[3,26],[4,25],[5,24],[6,23],[7,22],
  [8,21],[9,20],[10,19],[11,18],[12,17],[13,16],[14,15]];
const crest=(s,t)=>29.27+1.24*(1-Math.abs(t-.54)*1.86)+.32*Math.sin(.62*s);
const terracePath=[[151,-1408],[175,-1412],[206,-1402],[221,-1402],[226,-1411],[233,-1416]];
function canopy({k}){
  const color=[0x7599a1,0x80abb1,0x87acb8,0x698c9a,0x829e9e].map(linear);
  const mesh=(i,t)=>{
    const [u,v]=spans[i];
    return mix(skylight[u],skylight[v],t);
  };
  for(let i=0;i<spans.length-1;i++){
    for(let j=0;j<8;j++){
      const t=j/8,u=(j+1)/8,a=mesh(i,t),b=mesh(i+1,t),c=mesh(i+1,u),d=mesh(i,u);
      const A=crest(i,t),B=crest(i+1,t),C=crest(i+1,u),D=crest(i,u);
      k.solid.quad(pt(a,A),pt(b,B),pt(c,C),pt(d,D),color[(i*11+j*7)%5]);
      k.tube(a,d,A,D,.077,silver);
      k.tube(a,b,A,B,.046,0x567986);
      if(j===2||j===6)k.tube(a,b,A+.024,B+.024,.045,0xa9d9d3,k.lights,4);
      for(let l=1;l<4;l++){
        const f=l*.25;
        k.tube(mix(a,b,f),mix(d,c,f),A+(B-A)*f,D+(C-D)*f,.027,0x50666d);
      }
    }
  }
  edges(skylight,(a,b)=>{
    const f=frame(a,b),L=f.lengthM;
    k.face(k.glass,a,b,23.91,5.13,0x678894);
    for(let j=0;j<L;j+=1.45)k.box(f(j),24,.073,.078,5.11,silver);
    k.beam(a,b,28.57,.58,.87,silver);
    k.face(k.lights,f(0,.31),f(L,.31),28.74,.069,0xffe3ac);
  });
  k.floor(skylight,28.94,0x9eb0bb,k.solid);
}

function parasol({k,plants},p,r,tone){
  const top=27.51;
  k.tube(p,p,24.02,top,.065,slate);
  const rim=circle(p,r,8,.34);
  edges(rim,(a,b)=>{
    k.solid.tri(pt(p,top),pt(a,top-.59),pt(b,top-.59),linear(tone));
    k.tube(p,a,top-.032,top-.63,.021,white);
    k.face(k.solid,a,b,top-.72,.13,tone);
  });
  k.tube(p,p,26.67,26.84,.24,0xffd8a6,k.lights,10);
  k.block(circle(p,.79,10),24.87,.122,0xa87a48);
  for(const q of circle(p,1.18,4))k.box(q,24.04,.48,.47,.58,0xa78c65);
  plants.leaf([p[0]+1.69,p[1]+1.44],24.61,.69,.75,0x58813d);
}

export function roofGarden(ctx){
  const {k,plants}=ctx;
  const green=[[108,-1402],[145,-1403],[146,-1375],[161,-1360],[173,-1335],
    [196,-1333],[197,-1306],[178,-1316],[118,-1315],[109,-1322]];
  k.floor(green,24.01,0x69844d,k.solid);
  loop(k,green,23.94,.63,.27,white);
  for(const [a,b,z] of [[112,139,-1394],[113,124,-1388],[121,138,-1386],[125,137,-1374],
       [111,122,-1367],[117,140,-1361],[113,128,-1349],[144,162,-1343],[130,150,-1333],
       [116,135,-1324],[164,174,-1327],[158,190,-1321]]){
    for(let x=a;x<b;x+=2.1)k.box([x,z],24.04,1.96,2.3,.23,0x304649);
  }
  canopy(ctx);
  const upper=[[146,-1405],[164,-1419],[193,-1417],[213,-1409],[230,-1418],[246,-1416],
    [246,-1406],[229,-1403],[218,-1386],[211,-1372],[199,-1371],[187,-1377],[179,-1399]];
  k.floor(upper,24.034,0x73844c,k.solid);
  loop(k,upper,23.91,.34,.53,0xc6baac);
  const edgesOfWalk=k.ribbon(terracePath,3.43,24.051,0xdacaad,k.solid);
  for(let i=1;i<edgesOfWalk.length;i++){
    const a=edgesOfWalk[i-1],b=edgesOfWalk[i];
    for(const side of ['left','right']){
      const f=frame(a[side],b[side]);
      for(let d=.74;d<f.lengthM;d+=4.18){
        const p=f(d);
        k.tube(p,p,24.05,24.46,.076,slate);
        k.tube(p,p,24.46,24.58,.083,0xffcd8a,k.lights,8);
        k.box(p,24.58,.179,.177,.04,steel);
      }
    }
  }
  for(const [x,z]of [[161,-1411],[167,-1414],[174,-1415],[198,-1395],[204,-1392],
       [211,-1390],[218,-1399],[225,-1406],[230,-1412],[234,-1418],[241,-1417]])
    parasol(ctx,[x,z],2.41,(x+z)%2?0xc54837:0xf2e2c1);
  edges(podium,(a,b,i)=>{
    if(i>=6&&i<=8||i===26||i>=31)return;
    const f=frame(a,b),L=f.lengthM;
    k.beam(a,b,23.89,.17,.97,0xbdbdb6);
    k.face(k.lights,f(0,-.25),f(L,-.25),23.76,.091,0xffd693);
    if(i<11)return;
    for(let j=1.19;j<L;j+=2.28)plants.leaf(f(j,1.33),24.91,1.39,.85,0x476637);
  });
  const east=[[260,-1335],[269,-1322],[266,-1312],[272,-1306],[246,-1279],[230,-1291]];
  k.floor(east,23.96,0x587147,k.solid);
  loop(k,east,23.98,.21,.69,0xbbaf8f);
  for(const a of [[246,-1328],[249,-1330],[253,-1333],[257,-1334]]){
    k.box(a,24.03,2.53,2.14,1.83,0x96a1a9);
    k.tube(a,a,25.86,25.93,.77,slate,k.solid,12);
  }
}

// Only the roof triangles in this material receive the diffuse light
// under the glazed canopy. No scene lights or extra texture passes.
export function terraceLighting(group){
  const material=group.getObjectByName('檐口、屋顶与滨江栏杆').material;
  const dusk={value:0};
  const path=terracePath;
  material.onBeforeCompile=shader=>{
    shader.uniforms.terraceNight=dusk;
    shader.uniforms.terraceAxis={value:new Float32Array(path.flat())};
    shader.vertexShader='varying vec3 terraceP;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n terraceP=position;');
    shader.fragmentShader='varying vec3 terraceP;uniform float terraceNight;uniform vec2 terraceAxis['+path.length+'];\n'+
      shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      if(terraceNight>.0 && terraceP.y>23.87 && terraceP.y<30.96){
        if(terraceP.y>28.92){
          float panes=.56+.44*smoothstep(28.95,30.4,terraceP.y);
          totalEmissiveRadiance+=vec3(.39,.233,.094)*panes*sqrt(vColor.rgb);
        }else{
          vec2 p=terraceP.xz;
          float along=280.;
          for(int i=1;i<${path.length};i++){
            vec2 a=p-terraceAxis[i-1],b=terraceAxis[i]-terraceAxis[i-1];
            vec2 d=a-b*clamp(dot(a,b)/dot(b,b),0.,1.);
            along=min(along,dot(d,d));
          }
          float beam=.042+.34*exp(-.021*along);
          totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.644,.35)*beam;
        }
      }`);
  };
  material.customProgramCacheKey=()=>'ifc-terrace-'+path.length;
  return night=>dusk.value=Number(night);
}
