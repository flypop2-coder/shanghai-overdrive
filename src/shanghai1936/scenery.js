import {onCampus,site as collegeSite} from './fudan-plan.js';
import {campusArea,pathY} from './jessfield-plan.js';
import {campusGrass,parkWater} from './jessfield-green.js';
import {millBank} from './huxi-launch.js';
import {local as mercierLocal} from './mercier-plan.js';
import {mercierStreet} from './mercier-street.js';
import {waterways} from './waterways.js';
import {daylight,distantBlocks} from './daylight.js';
import {ways,lawns as parisLawns,waters as frenchWater} from './koukaza-park.js';
import {streets as koukazaStreets} from './koukaza-street.js';
import {town as wenmiaoBlocks} from './wenmiao-street.js';
import {inPark} from './koukaza-works.js';
import {westPaths,onWestPath} from './west-gardens.js';
import {northClearing,northWalks} from './hongkew-plan.js';
import {southPort} from './south-port.js';
import {world as gardenPoint} from './nanking-plan.js';
import {fergusonFronts} from './ferguson-street.js';
import {westFronts} from './bubbling-street.js';
import {nantaoBuildings} from './nantao.js';
import {hongkewPark} from './hongkew-park.js';
import {streetsOfHongkew} from './hongkew.js';
import {creekBuildings} from './creek-fronts.js';
import {drawCreekBridge} from './creek-bridges.js';
import {eastDoors} from './east-stops.js';
import {easternStreets} from './east-street.js';
import {tradeFronts} from './shop-rows.js';
import {cornerBuildings} from './nanking-street.js';
import {raceGround} from './racecourse.js';
import {nearClub} from './race-plan.js';
import {lunghwa} from './lunghwa.js';
import {inLung,keepField,across,temple,airstrip,halts,schoolGarden} from './lunghwa-plan.js';
import {zikawei} from './zikawei.js';
import {inCompound,local} from './zikawei-plan.js';
import {railWorks} from './rail-buildings.js';
import * as T from 'three';
import {cityWorks} from './civic-works.js';
import {onCivicGround} from './civic-plan.js';
import {consulateGreen,drives,gardenEdge,lawns,trees as gardenTrees} from './garden-plan.js';
import {buildMarket,grove,westGarden,innerGarden,precinct} from './market.js';
import {parkWorks,gardenWalks} from './garden-works.js';
import {riverDistrict} from './river-towns.js';
import {drawBridge} from './garden-bridge.js';
import {publicWorks,cargoWharves} from './public-works.js';
import {makeCanopies,canopyMaterial} from '../street-canopy.js';
import {Batch,flat,meshInto,linear} from '../city-geometry.js';
import {pose,random,contains,key} from './network.js';
import {eraFrontage,releaseFrontages} from './era-frontages.js';
import {cityLandmarks} from './streetscape.js';
import {historicLots,eraLandmark} from './era-landmarks.js';

const tau=Math.PI*2;
const asphalt=linear(0x4a4c4f),cobbles=linear(0x807b75),paving=linear(0x979690),
 grass=linear(0x476638),iron=linear(0x4a4942),stone=linear(0xc6b08f),rim=linear(0xb9b0a2);
function strip(b,x,z,X,Z,w,y,c){
 const k=w*.5/(Math.hypot(X-x,Z-z)||1),u=(Z-z)*k,v=(x-X)*k;
 b.quad([x+u,y,z+v],[x-u,y,z-v],[X-u,y,Z-v],[X+u,y,Z+v],c);
}
function line(b,a,d,r,color) {
 const x=d[0]-a[0],y=d[1]-a[1],z=d[2]-a[2],k=Math.hypot(x,z);
 const u=k?r*z/k:r,v=k?-r*x/k:0,t=r/Math.hypot(x,y,z);
 if(!Number.isFinite(t))return;
 const n=[u,0,v],m=k?[t*y*v/r,t*k,t*-u*y/r]:[0,0,r];
 const f=(p,h,j)=>p.map((q,i)=>q+h*n[i]+j*m[i]);
 for(const [h,j] of [[1,1],[1,-1],[-1,-1],[-1,1]])
  b.quad(f(a,h,j),f(a,j,-h),f(d,j,-h),f(d,h,j),color);
}
function ring(p){const a=[];for(let i=0;i<p.length;i+=2)a.push([p[i],p[i+1]]);return a;}
function stoneMap(){
 const c=document.createElement('canvas');c.width=c.height=512;
 const g=c.getContext('2d'),a=g.createImageData(512,512),r=random(1912);
 for(let i=0;i<a.data.length;i+=4){
  const n=195+60*r();a.data.set([n,n,n,255],i);
 }
 g.putImageData(a,0,0);
 for(let i=0;i<520;i++){
  g.fillStyle=i%2?'rgba(131,126,110,.085)':'rgba(255,252,242,.1)';
  g.beginPath();g.ellipse(r()*512,r()*512,r()*19,r()*12,r()*tau,0,tau);g.fill();
 }
 const map=new T.CanvasTexture(c);map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
 return map;
}
function surface(scene,b,map){
 for(let i=0;i<b.p.length/3;i++){b.uv[i*2]=b.p[i*3]/6;b.uv[i*2+1]=b.p[i*3+2]/6;}
 const o=meshInto(scene,b,new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide}));
 if(o)o.receiveShadow=true;
}
// Render field divisions under the water, street and paving layers.
// Only the agricultural belt is textured this way. Individual field
// boundaries and groups of trees are conjectural, not property lines.
function fieldBanks(batch){
 const r=random(1919),shades=[0x787245,0x827850,0x726743,0x898052,0x736d46,0x65693e,0x797047].map(linear);
 const edge=linear(0x595e37);
 for(let z=-19750;z< -6140;){
  const depth=68+109*r(),skew=.183;
  for(let x=-3370;x<10550;){
   const size=58+r()*107;
   const corner=(u,v,h)=>[x+u+skew*((z+v)+12200),h,z+v];
   const hue=shades[Math.floor(r()*shades.length)];
   const shape=(w,h,c,y)=>batch.quad(corner(0,0,y),corner(w,0,y),corner(w,h,y),corner(0,h,y),c);
   shape(size-1.28,depth-.857,hue,-.127);
   if(r()>.34)shape(1.49,depth,edge,-.114);
   x+=size;
  }
  z+=depth;
 }
}
function parishGround(batch){
 // Tree belts, garden and farm plots around the rather isolated 1930s
 // town. Ground stays below roads, water, rail and entrance aprons.
 const rand=random(1901),banks=[0x636939,0x747344,0x606a39,0x75794b,0x786f4b,0x596338].map(linear);
 for(let z=3250;z<4570;z+=33){
  for(let x=-7520;x< -5500;x+=46){
   const u=x+.142*(z-3250);
   if(!inCompound(u+23,z+17)&&(u> -5780||u> -6550&&z<3890||rand()<.18))continue;
   const p=(i,j)=>[u+i+j*.142,-.125,z+j];
   batch.quad(p(0,0),p(44,0),p(44,32),p(0,32),banks[Math.floor(rand()*banks.length)]);
  }
 }
}
function longhuaFields(batch){
 const rand=random(193603),shades=[0x6e7345,0x727c42,0x716749,0x777a44,0x88804b,0x807342].map(linear);
 for(let z=4569;z<7890;z+=43)for(let x=-7120;x<-3260;x+=59){
  const p=(u,v)=>[x+u-(z+v-4570)*.158,-.13,z+v];
  const c=shades[Math.floor(rand()*shades.length)];
  batch.quad(p(0,0),p(57,0),p(57,41),p(0,41),c);
 }
}
function fieldGroves(trees,net,plots){
 const r=random(193312);
 function plant(x,z){
  if(onCampus(x,z)||keepField(x,z)||onCivicGround(x,z)||net.support(x,z,true)>-4.9||net.wet(x,z)||net.pier(x,z))return;
  for(const q of plots.slots.at(x,z)){
   const u=x-q.x,v=z-q.z;
   if(Math.abs(q.a*u+q.b*v)<q.w/2+3.6&&Math.abs(q.a*v-q.b*u)<q.d/2+3.6)return;
  }
  trees.push([x,z,r()*.9]);
 }
 for(const e of net.edges){
  if(e.z> -6100||e.bridge)continue;
  for(let s=27;s<e.len;s+=82+r()*53){
   const p=pose(e,s,r()<.5?1:-1,35+r()*115);
   for(let j=0;j<7;j++)plant(p.x+j*5.3+r()*6,p.z+r()*22);
  }
 }
 const shrubs=random(1893);
 for(let i=0;i<530;i++){
  const x=shrubs()*1170-6650,z=shrubs()*1090+3350;
  if(!inCompound(x,z)&&i%2)continue;
  if(x< -6076&&z>3758&&z<3889&&Math.abs(x+6156)<18)continue;
  for(let k=0;k<3;k++)plant(x+k*6,z+shrubs()*8);
 }
 for(let i=0;i<328;i++){
  const x=shrubs()*2350-6420,z=shrubs()*2240+4628;
  for(let k=0;k<4;k++)plant(x+7.5*k,z+shrubs()*7);
 }
 for(const {harbour:q} of plots.waterside.ports){
  for(const sign of [-1,1])for(let j=-4;j<=10;j++){
   const u=sign*(q.w*.59+8+r()*12),v=j*6.85+r()*7;
   plant(q.x+q.a*u+q.b*v,q.z+q.b*u-q.a*v);
  }
  for(let j=-110;j<=110;j+=7){
   const v=q.d*.58+15+28*r();
   plant(q.x+q.a*j+q.b*v,q.z+q.b*j-q.a*v);
  }
 }
}
function deck(net,scene,night,shore,map){
 const streets=new Batch(),rails=new Batch(),parks=new Batch(),metal=new Batch(),wires=new Batch();
 const ground=new T.Mesh(new T.PlaneGeometry(54000,48000,108,96),new T.MeshLambertMaterial({color:0x716f5f}));
 ground.rotation.x=-Math.PI/2;ground.position.y=-.15;ground.receiveShadow=true;scene.add(ground);
 fieldBanks(parks);parishGround(parks);longhuaFields(parks);
 for(const {x,z,u,v,len,width,hongkew,nantao,ferguson,koukaza,westEnd} of net.forecourts){
  if(hongkew||nantao||ferguson||koukaza||westEnd)strip(parks,x,z,x+u*len,z+v*len,2*width,-.047,linear(0x8c8981));
 }
 for(const path of northWalks)for(let i=2;i<path.length;i+=2){
  const X=path[i-2],Z=path[i-1],x=path[i],z=path[i+1],s=.48/Math.max(1,Math.hypot(x-X,z-Z));
  strip(parks,X-(x-X)*s,Z-(z-Z)*s,x+(x-X)*s,z+(z-Z)*s,4.863,-.073,linear(0xa89675));
 }
 for(const p of net.greens)flat(parks,ring(p),-.102,grass);
 for(const p of campusGrass)flat(parks,ring(p),-.114,linear(0x536c3e));
 for(const {width,line:p}of net.jess.routes)for(let i=2;i<p.length;i+=2){
  const x=p[i-2],z=p[i-1],X=p[i],Z=p[i+1];
  if(x===-7861&&z===-207)continue;
  const a=X-x,b=Z-z,k=Math.min(.49,width*.169/Math.hypot(a,b));
  strip(parks,x-k*a,z-k*b,X+k*a,Z+k*b,width,pathY,linear(z>8?0xae946f:0xa69981));
 }
 flat(parks,ring(precinct),-.058,linear(0x91887a));
 for(const g of [westGarden,innerGarden])flat(parks,ring(g),-.049,linear(0x69704c));
 flat(parks,ring(consulateGreen),-.105,linear(0x555f34));
 flat(parks,ring(gardenEdge),-.081,linear(0xab9878));
 for(const [i,p] of lawns.entries())flat(parks,ring(p),-.061,linear([0x516238,0x495831,0x536334,0x44572c][i%4]));
 for(const [i,p] of parisLawns.entries())flat(parks,ring(p),-.087,linear([0x4a713b,0x40623b,0x3b5a34][i]));
 for(const {path:p,width} of ways)for(let i=2;i<p.length;i+=2){
  const x=p[i-2],z=p[i-1],u=p[i]-x,v=p[i+1]-z,k=Math.min(1,width*.198/Math.hypot(u,v));
  strip(parks,x-u*k,z-v*k,p[i]+u*k,p[i+1]+v*k,width,-.061,linear(0xb59e76));
 }
 for(const p of westPaths)for(let i=2;i<p.length;i+=2){
  const [x,z,X,Z]=p.slice(i-2,i+2),k=.924/Math.hypot(x-X,z-Z);
  strip(parks,x+(x-X)*k,z+(z-Z)*k,X+(X-x)*k,Z+(Z-z)*k,3.91,-.064,linear(0xb3a17b));
 }
 for(const p of drives)for(let i=2;i<p.length;i+=2)strip(parks,p[i-2],p[i-1],p[i],p[i+1],5.3,-.068,linear(0xad9e83));
 for(const {x,z,u,v,len,width,posts,walk} of net.gates){
  const s=walk.stations;
  for(let i=2;i<s.length;i+=2){
   const a=s[i-2],b=s[i-1],dx=s[i]-a,dz=s[i+1]-b;
   strip(parks,a-dx*.081,b-dz*.081,a+dx*1.081,b+dz*1.081,walk.width,-.071,linear(0x9f906e));
  }
  for(const p of walk.beds)flat(parks,ring(p),-.082,linear(0x4a5729));
  strip(parks,x,z,x+u*len,z+v*len,width*2+.23,-.062,stone);
  strip(parks,x,z,x+u*len,z+v*len,width*2,-.053,linear(0xa79170));
  for(const {a,b,A,B,fence} of posts){
   line(metal,[a,-.14,b],[a,2.59,b],.319,linear(0x865b43));
   for(const y of [.11,2.32,2.617])line(metal,[a,y-.083,b],[a,y+.081,b],.38,stone);
   line(metal,[a,2.69,b],[a,2.789,b],.296,rim);
   strip(metal,a-.296,b,a+.296,b,.592,2.789,rim);
   if(fence){
    for(const y of [.16,.81,1.64])line(metal,[a,y,b],[A,y,B],.053,iron);
    for(let i=1;i<=14;i++){
     const X=a+(A-a)*i/14,Z=b+(B-b)*i/14;
     line(metal,[X,i===14?-.116:.13,Z],[X,1.79,Z],i===14?.108:.027,iron);
    }
   }
  }
 }
 for(const path of net.plan.rail)for(let i=0;i<path.length-2;i+=2){
  const [x,z,X,Z]=path.slice(i,i+4);
  strip(parks,x,z,X,Z,4,-.068,iron);strip(parks,x,z,X,Z,1.3,-.062,cobbles);
  const len=Math.hypot(X-x,Z-z),u=(X-x)/len,v=(Z-z)/len;
  for(const s of [-.7175,.7175])strip(rails,x+s*v,z-s*u,X+s*v,Z-s*u,.108,.007,rim);
 }
 for(const e of net.edges){
  const {x,z,X,Z,w,u,v,bridge}=e;
  if(e.canal||e.name==='外白渡桥'){
   if(e.canal&&e.chain!==0)continue;
   const draw=e.canal?drawCreekBridge:drawBridge;
   const truss=new Batch(),lamps=new Batch(),palette=new Map();
   const color=k=>{if(!palette.has(k))palette.set(k,linear(k));return palette.get(k);};
   draw(e.canal||e,{
    road:(a,b,c,d,k)=>streets.quad(a,b,c,d,color(k)),
    mark:(a,b,c,d,k)=>rails.quad(a,b,c,d,color(k)),
    wire:(a,b)=>wires.p.push(...a,...b),
    steel:(a,b,r,k)=>line(truss,a,b,r,color(k)),
    light:(a,b,r)=>line(lamps,a,b,r,color(night?0xffdf94:0xfff1c8))
   });
   const frame=meshInto(scene,truss,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
   frame.name=e.canal?e.name+(e.canal.truss?' · 鱼腹式双轨钢桁架':e.canal.timber?' · 木梁桥':' · 三孔钢筋混凝土'):'外白渡桥 · 双孔铆接钢桁架';frame.castShadow=frame.receiveShadow=true;
   meshInto(scene,lamps,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
   continue;
  }
  const ext=bridge?3.4:8.1;
  strip(streets,x-u*.5,z-v*.5,X+u*.5,Z+v*.5,w+ext,-.036,paving);
  const earth=!bridge&&(e.name==='同济南路'||e.name==='同济北路'||e.name==='东高通道');
  const surface=earth?linear(0x877152):e.name==='浦东路'?linear(0x574f45):w<8||e.name==='吴淞外马路'?cobbles:asphalt;
  strip(streets,x,z,X,Z,w,0,surface);
  if(w>7&&e.len>17&&!bridge)for(const side of [-1,1]){
   // Stop the kerb at the mouth of each intersecting street. A second
   // test along the side removes projections at oblique branches.
   const pad=node=>node.arms.length>2?Math.max(...node.arms.map(a=>a.e.w))*.58+.68:.16;
   const a=pad(e.a),b=e.len-pad(e.b);
   if(b<a+.6)continue;
   const l=pose(e,a,side,w*.5+.18),r=pose(e,b,side,w*.5+.18);
   if(net.support(l.x,l.z)>0||net.support(r.x,r.z)>0)continue;
   strip(rails,l.x,l.z,r.x,r.z,.31,.036,rim);
   strip(rails,l.x-v*side*.21,l.z+u*side*.21,r.x-v*side*.21,r.z+u*side*.21,.136,.015,iron);
  }
  if(e.track)for(const side of [-1,1]){
   for(const h of [-.7175,.7175]){
    const k=side*1.63+h;
    strip(rails,x+v*k,z-u*k,X+v*k,Z-u*k,.112,.011,iron);
    strip(rails,x+v*k,z-u*k,X+v*k,Z-u*k,.046,.018,rim);
   }
   const k=side*1.63;
   wires.p.push(x+v*k,5.65,z-u*k,X+v*k,5.65,Z-u*k);
  }
  if(bridge){
   const n=Math.ceil(e.len/5);
   const t=(d,s,y)=>[x+d*u+v*s,y,z+d*v-u*s];
   for(const sign of [-1,1]){
    const k=sign*(w/2+1.32);
    for(const y of [.48,1])line(metal,t(3,k,y),t(e.len-3,k,y),.053,iron);
    for(let i=0;i<=n;i++){
     const a=3+i*(e.len-6)/n;
     line(metal,t(a,k,0),t(a,k,1.1),.06,iron);
    }
   }
  }
 }
 for(const node of net.nodes.values()){
  if(node.arms.every(a=>a.e.canal))continue;
  const r=Math.max(...node.arms.map(a=>a.e.w))*.5;
  // Let the road strips cover the closure disk. Coplanar asphalt
  // flashes through cobbles at a shallow angle on the Tianyaoqiao bends.
  const fill=r<4?cobbles:asphalt;
  for(const [radius,y,c] of [[r+4,-.05,paving],[r,-.014,fill]]){
   const k=i=>[node.x+Math.cos(i*tau/12)*radius,y,node.z+Math.sin(i*tau/12)*radius];
   for(let i=0;i<12;i++)streets.tri([node.x,y,node.z],k(i+1),k(i),c);
  }
 }
 for(const p of net.plan.water){
  if(p.length<100||frenchWater.includes(p)||parkWater.includes(p))continue;
  for(let i=2;i<p.length;i+=2){
   const [x,z,X,Z]=p.slice(i-2,i+2);
   if(net.huxi&&millBank(x,z,X,Z))continue;
   if(Math.min(x,X)<-7791&&Math.max(x,X)>-7870&&Math.min(z,Z)<-200&&Math.max(z,Z)>-275)continue;
   if(x>2400||x<-3800||z>2800||z<-2800){if(net.district(x,z)<0)continue;}
   if(net.support((x+X)/2,(z+Z)/2)>-7)continue;
    const n=Math.ceil(Math.hypot(X-x,Z-z)/5);
   if((x+X)/2> -1009&&(x+X)/2< -853&&(z+Z)/2< -1878&&(z+Z)/2> -2107){
    line(metal,[x,-.086,z],[X,-.086,Z],.162,stone);
    shore.push([x,z,X,Z]);continue;
   }
   line(metal,[x,.33,z],[X,.33,Z],.28,stone);
   line(metal,[x,.93,z],[X,.93,Z],.045,iron);
   for(let j=0;j<n;j++){
    const a=x+j*(X-x)/n,b=z+j*(Z-z)/n;
    if(net.support(a,b)<-6)line(metal,[a,0,b],[a,1.05,b],.088,iron);
   }
  }
 }
 surface(scene,parks,map);surface(scene,streets,map);
 meshInto(scene,rails,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
 meshInto(scene,metal,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(wires.p,3));
 scene.add(new T.LineSegments(geometry,new T.LineBasicMaterial({color:0x41372e,transparent:true,opacity:.57})));

}
// A short manual boom often crosses the tree line above the kerb. Cut
// only the intervening fragments, in view space. Keep the tree's shadow,
// the distant canopy and the user's requested orbit / zoom untouched.
function clearSightline(mat,subject){
 const base=mat.onBeforeCompile,key=mat.customProgramCacheKey();
 mat.customProgramCacheKey=()=>key+'-era-sightline';
 mat.onBeforeCompile=function(shader,renderer){
  base.call(this,shader,renderer);
  shader.uniforms.eraFocus=subject;
  shader.vertexShader='uniform vec4 eraFocus; varying vec3 eraRay;\n'+shader.vertexShader.replace(
   '#include <project_vertex>',`#include <project_vertex>
   vec3 subject=(viewMatrix*vec4(eraFocus.xyz,1.)).xyz;
   float ratio=dot(mvPosition.xyz,subject)/max(.01,dot(subject,subject));
   eraRay=vec3(mvPosition.xy-ratio*subject.xy,ratio);`);
  shader.fragmentShader='uniform vec4 eraFocus; varying vec3 eraRay;\n'+shader.fragmentShader.replace(
   '#include <alphatest_fragment>',`#include <alphatest_fragment>
   if(eraFocus.w>0. && eraRay.z>0. && eraRay.z<1.) {
    float extent=.36+eraFocus.w*eraRay.z;
    float border=smoothstep(.72,1.15,length(eraRay.xy)/extent);
    float depth=smoothstep(.89,1.,eraRay.z);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    if(grain>max(border,depth)) discard;
   }`);
 };
}
function fixtures(net,scene,night,{leaf,trunk},plots){
 const approaches=plots.places.concat(plots.weihai.places,plots.joffre.places,plots.baxian.places,plots.museum.places,plots.huxi.places,plots.ward.places,plots.pootung.places,plots.foochow.places,plots.koukaza.places,plots.ferguson.places,plots.westEnd.places,plots.quay.places.filter(o=>o.front),plots.hk.sites.filter(o=>o.front),plots.creek.places.filter(o=>o.front),eastDoors(net,plots),plots.waterside.ports,plots.civic,plots.tracks.stops,plots.sicca,plots.lung.sites,plots.corners.filter(o=>o.passage),plots.district?.stops.filter(o=>o.retail)||[]).map(o=>{
  const front=o.front||o.facade,dx=o.x-front.x,dz=o.z-front.z,d=Math.hypot(dx,dz);
  return {x:o.x,z:o.z,u:dx/d,v:dz/d,d,door:(o.futan||o.weihai||o.joffre||o.baxian||o.museum||o.huxi||o.wayside||o.pootung||o.foochow||o.retail||o.creek||o.hongkew||o.nantao||o.westEnd||o.ferguson||o.koukaza)&&o.exit};
 });
 function atCorner(x,z,margin){
  return approaches.some(p=>{
   const a=x-p.x,b=z-p.z,l=a*p.u+b*p.v;
   if(p.door&&Math.hypot(x-p.door.x,z-p.door.z)<6.4)return true;
   return l>-p.d-4&&l<17&&Math.abs(a*p.v-b*p.u)<margin;
  });
 }
 const b=new Batch(),glass=new Batch(),lighting=new Batch(),trees=[];
 const lamp=linear(night?0xffdda0:0xffefc6),rand=random(614);
 // Each post is represented once at sidewalk level. The same stations
 // anchor the contact-wire suspensions and the lanterns.
 for(const e of net.edges){
  if(e.bridge||e.len<20)continue;
  const n=Math.ceil(e.len/(e.track?32:48));
  for(let i=0;i<n;i++){
   const p=e.len*(i+.5)/n;
   for(const side of [-1,1]){
    const pos=(k,y)=>[e.x+p*e.u+k*e.v,y,e.z+p*e.v-k*e.u];
    const k=(e.w*.5+1.05)*side,[x,,z]=pos(k,0);
    if(net.support(x,z)>-.82||net.wet(x,z)||net.atEntrance(x,z)||net.pier(x,z)||atCorner(x,z,1.9))continue;
    if(e.track||e.w>=12&&side===1&&(z>=-6100||riverDistrict(x,z))){
     line(b,pos(k,0),pos(k,6.35),.072,iron);
     line(b,pos(k,0),pos(k,.95),.142,iron);
     line(b,pos(k,5.82),pos(k-side*1.56,6.15),.06,iron);
     const h=k-side*1.42;
     line(b,pos(h,6.11),pos(h,5.92),.057,iron);
     line(b,pos(h,5.92),pos(h,5.84),.245,iron);
     line(glass,pos(h,5.48),pos(h,5.84),.152,lamp);
     line(b,pos(h,5.45),pos(h,5.5),.161,iron);
     if(e.track&&side===1)line(b,pos(k,6.16),pos(-k,6.16),.025,iron);
     if(night){
      const a=pos(k-side*1.9,.025);
      lighting.quad([a[0]-6,.025,a[2]-6],[a[0]+6,.025,a[2]-6],[a[0]+6,.025,a[2]+6],[a[0]-6,.025,a[2]+6]);
     }
    }
    if(e.name==='南京路'||e.name==='黄浦滩路'&&side>0||e.w<9&&e.name!=='福开森路'||rand()<(e.name==='福开森路'?0:.37))continue;
    const d=pose(e,p+Math.min(6,e.len/(3*n)),side,e.w/2+1.9);
    if(net.support(d.x,d.z)>-1||net.wet(d.x,d.z)||net.pier(d.x,d.z))continue;
    if((d.z<-7400||Math.abs(d.x+2511)<104&&Math.abs(d.z+1184)<93)&&atCorner(d.x,d.z,5))continue;
    const variety=rand();
    if(d.x> -4540&&d.x< -3120&&d.z> -998&&d.z< -98&&
       (e.name==='张家花园总弄'||plots.weihai.views.some(({stroll})=>Math.hypot(d.x-stroll.x,d.z-stroll.z)<5.426)))continue;
    if(d.x> -4760&&d.x< -3100&&d.z>302&&d.z<1230&&
       (atCorner(d.x,d.z,2.321)||plots.joffre.views.some(({stroll})=>Math.hypot(d.x-stroll.x,d.z-stroll.z)<4.884)))continue;
    if(plots.foochow.views.some(({stroll})=>Math.hypot(d.x-stroll.x,d.z-stroll.z)<3.75))continue;
    if(d.x< -1170&&d.x> -2500&&d.z> -830&&d.z<90&&
       (e.name==='法大马路'||plots.baxian.views.some(({stroll})=>Math.hypot(d.x-stroll.x,d.z-stroll.z)<4.5)))continue;
    if(d.x< -1020&&d.x> -1420&&plots.museum.views.some(({stroll})=>Math.hypot(d.x-stroll.x,d.z-stroll.z)<4.2))continue;
    if(d.x< -4500&&plots.huxi.views.some(({stroll})=>Math.hypot(d.x-stroll.x,d.z-stroll.z)<5.6))continue;
    trees.push([d.x,d.z,variety]);
   }
  }
 }
 for(const p of net.greens.slice(1)){
  if(p===westGarden||p===innerGarden)continue;
  const q=ring(p),x0=Math.min(...q.map(a=>a[0])),z0=Math.min(...q.map(a=>a[1]));
  const w=Math.max(...q.map(a=>a[0]))-x0,h=Math.max(...q.map(a=>a[1]))-z0;
  const count=Math.min(430,Math.ceil(w*h/680));
  for(let i=0;i<count;i++){
   const x=x0+rand()*w,z=z0+rand()*h;
   if(contains(p,x,z)&&net.support(x,z)<-5&&!net.wet(x,z))trees.push([x,z,rand()]);
  }
 }
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
 const bulbs=new T.MeshBasicMaterial({vertexColors:true,color:night?0xffdb86:0xfff3cd});
 meshInto(scene,b,mat);meshInto(scene,glass,bulbs);
 if(night){
  for(const u of [-25.927,26.02])for(const v of [-47,-19,22,48]){
   const {x,z}=collegeSite(u,v);
   lighting.quad([x-6,.012,z-6],[x+6,.012,z-6],[x+6,.012,z+6],[x-6,.012,z+6]);
  }
  const c=document.createElement('canvas');c.width=c.height=96;
  const g=c.getContext('2d'),l=g.createRadialGradient(48,48,0,48,48,48);
  l.addColorStop(0,'#ffe09c6a');l.addColorStop(.45,'#ffc8633e');l.addColorStop(1,'#ffc86500');
  g.fillStyle=l;g.fillRect(0,0,96,96);
  meshInto(scene,lighting,new T.MeshBasicMaterial({map:new T.CanvasTexture(c),depthWrite:false,side:T.DoubleSide,transparent:true,blending:T.AdditiveBlending}));
 }
 const tiles=new Map(),crown=canopyMaterial(leaf,night);
 const barkMaterial=new T.MeshLambertMaterial({vertexColors:true,color:0xd0bda4});
 const subject={value:new T.Vector4()};
 // Contact wires and lamp posts share the canopy's near-camera cutout.
 for(const material of [crown,barkMaterial,mat,bulbs])clearSightline(material,subject);
 for(const e of net.edges)if(e.name==='黄浦滩路'||e.name==='法兰西外滩'||e.name==='福开森路'){
  for(let j=7;j<e.len;j+=14){
   const a=pose(e,j,Math.sign(e.v),e.w*.5+(e.name==='福开森路'?1.6:10.6));
   if(net.support(a.x,a.z)<-1.25&&!net.wet(a.x,a.z))trees.push([a.x,a.z,rand()]);
  }
 }
 fieldGroves(trees,net,plots);
 // Sparse rows along the new public approaches, leaving both the centre
 // sightline and kerbs open. Reuse existing instanced tree tiles.
 for(const {walk:p,civic,siteCenter:q} of plots.civic.concat(plots.sicca)){
  if(civic==='arena'||civic==='station'||q.sicca==='bazaar')continue;
  const plant=(x,z)=>{
   if(net.support(x,z,true)<-3.1&&!net.wet(x,z)&&!net.pier(x,z)&&!plots.slots.at(x,z).some(o=>{
    const i=x-o.x,j=z-o.z;
    return Math.abs(i*o.a+j*o.b)<o.w/2+3.4&&Math.abs(j*o.a-i*o.b)<o.d/2+3.4;
   }))trees.push([x,z,rand()*.57]);
  };
  for(const s of [-1,1]){
   for(let i=17;i<p.len-6;i+=15){
    const side=s*(Math.min(q.w*.48,42)*(1-i/p.len)+p.width*1.66);
    plant(p.x+p.u*i+p.v*side,p.z+p.v*i-p.u*side);
   }
   if(civic!=='turf')for(let j=0;j<5;j++){
    const d=j*13+1,w=s*(q.w/2+8);
    plant(q.x+w*q.a-d*q.b,q.z+w*q.b+d*q.a);
   }
  }
 }
 const longhuaTrees=[];
 for(const s of [-1,1]){
  for(let i=0;i<11;i++){
   const u=s*(20.6+1.22*Math.sin(i)),v=-75-i*11.16;
   const p=local(temple,u,v);
   longhuaTrees.push([p.x,p.z,.41+rand()*.47]);
  }
  for(let j=0;j<12;j++)longhuaTrees.push([-3841+s*46,-7*j+5461,.38+rand()*.25]);
  for(let j=0;j<45;j++){
   const p=local(airstrip,s*(99+rand()*17),-568+j*25+rand()*19);
   longhuaTrees.push([p.x,p.z,.18+rand()*.49]);
  }
  for(let j=0;j<8;j++){
   const p=local(schoolGarden,s*(j>3?27+rand()*1.6:7.5*j+5),j>3?9-(j-4)*7:-15);
   longhuaTrees.push([p.x,p.z,.24+rand()*.38]);
  }
  for(const anchor of Object.values(halts))for(let j=0;j<13;j++){
   const p=local(anchor,s*(28+3.6*j),6+rand()*4);
   longhuaTrees.push([p.x,p.z,.24+rand()*.55]);
  }
 }
 const curated=trees.filter(([x,z])=>net.garden(x,z)!==plots.jess.park&&!campusArea(x,z)&&!(x> -3200&&x< -2810&&z>525&&z<969&&net.garden(x,z)===plots.koukaza.park)&&!contains(gardenEdge,x,z)&&!contains(consulateGreen,x,z));
 for(const {walk} of net.gates)for(const [x,z] of walk.rows)curated.push([x,z,.4+rand()*.57]);
 for(const [x,z] of [...gardenTrees,...grove])curated.push([x,z,rand()]);
 // Break up the skyline behind the circular walk without blocking the
 // link to the pool or putting tree trunks through the pitch.
 for(let i=0;i<56;i++){
  const a=i*Math.PI/16,r=62+5*Math.sin(i*1.98);
  const x=i<32?-1751+r*Math.sin(a):-1644+12*Math.sin(i*.53)+(i-32)*.83;
  const z=i<32?-5044+r*Math.cos(a):-5198-(i-32)*10.32;
  if(net.garden(x,z)&&!net.wet(x,z)&&net.support(x,z)<-6)curated.push([x,z,.38+.31*Math.cos(i*1.43)]);
 }
 // Broken belts of planting around the private garden and cemetery.
 // A separate deterministic stream leaves the other districts unchanged.
 const privateGround=net.garden(-4600,-126),cemetery=net.garden(-5135,172),grow=random(2261936);
 for(const [x0,z0,w,d,count,ground] of [[-4800,-320,482,467,716,privateGround],[-5260,50,320,286,212,cemetery]]){
  if(!ground)continue;
  for(let i=0;i<count;i++){
   const x=x0+w*grow(),z=z0+d*grow();
   if(net.garden(x,z)!==ground||net.support(x,z)>-8||net.wet(x,z)||net.atEntrance(x,z))continue;
   if(ground===privateGround&&x> -4631&&x< -4577&&z> -149&&z< -115)continue;
   if(ground===cemetery&&(Math.hypot(x+5135,z-172)<29||plots.slots.at(x,z).some(q=>q.key==='marker'&&Math.hypot(x-q.x,z-q.z)<2.4)))continue;
   curated.push([x,z,.14+grow()*.823]);
  }
 }
 if(net.futan){
  // Keep clear of the camera positions, lamp posts and paths on both banks.
  function grove(u,v,scale){
   const {x,z}=collegeSite(u,v);
   if(!net.wet(x,z)&&net.support(x,z)<-6&&
      !plots.slots.at(x,z).some(q=>Math.abs((x-q.x)*q.a+(z-q.z)*q.b)<q.w/2+1.88&&Math.abs((z-q.z)*q.a-(x-q.x)*q.b)<q.d/2+1.88))
    curated.push([x,z,scale]);
  }
  for(let i=0;i<19;i++){
   const z=-157+13.287*i;
   for(const u of [-72.74,178.256])grove(u+1.553*Math.cos(i*47+u),z,.35+.29*Math.sin(i*.826+u));
  }
  for(let i=0;i<28;i++){
   grove(-91+i*10.367,-177+1.83*Math.sin(5.43*i),.263+.337*Math.sin(i*1.52));
   grove(234.18+i*8.439,36+9.728*Math.sin(i*1.749),.47+.21*Math.sin(i*2.43));
  }
  for(let i=0;i<17;i++){
   grove(54+i*9.693,152.9+2.128*Math.cos(1.941*i),.31+.19*Math.sin(i*2.3));
   grove(48+i*10.174,189.3+3.67*Math.cos(i*.826),.24+.21*Math.cos(i*3.832));
  }
  for(const [x,z]of [[59,98],[62,100],[70,112],[73,120],[94,99],[97,102],[106,113],[112,110],[134,114],[149,116],[159,117],[15,90],[-31,88],[3,98]])grove(x,z,.34);
  for(const u of [-21,17])for(const v of [-38,36])grove(u,v,.041);
  for(const p of [[8,91],[51,90],[88,72],[154,75],[132,-105],[132,14],[112,16],[83,-1],[51,-2],[96,-141],[152,-150],[17,-98],[-27,-95],[-8,118],[35,113],[92,91],[136,87],[191,-71],[235,13],[226,91]])grove(...p,.326);
 }
 if(net.joffre){
  const tree=(x,z,s)=>{
   const p=gardenPoint(net.joffre,x,z);
   curated.push([p.x,p.z,s]);
  };
  for(const s of [-1,1]){
   for(let j=0;j<10;j++)tree(s*(25.768+1.226*Math.cos(j*7.92)),j*8.06-38,.533+.386*Math.cos(j*1.51));
   tree(s*9.67,31.278,.56);
   tree(s*15.72,4.69,.756);
   tree(s*17.451,-14.376,.658);
  }
  for(let j=-3;j<=3;j++)tree(j*6.407,-37+Math.sin(4.61*j)*1.233,.677);
  const house=plots.ferguson.lots.find(q=>q.key==='bajin');
  for(const [dx,dz] of [[-9.971,-10.03],[7.93,10.256],[9.477,-9.702],[-10.363,7.034]])
   curated.push([house.x+dx,house.z+dz,.531]);
 }
 for(const [x,z,s] of curated.concat(longhuaTrees,plots.koukaza.trees,plots.koukaza.courtTrees,plots.wen.shrubs,plots.mercier.trees,plots.trinity.trees,plots.foochow.trees,plots.jess.trees)){
  if(x< -3700&&x> -3900&&z>405&&z<641){
   const [u,v]=mercierLocal(x,z);
   if(Math.abs(u)<12&&[49,73,116,145,258].some(l=>Math.abs(v-l)<6))continue;
  }
  if(northClearing(x,z))continue;
  if(x> -5280&&x< -4290&&z> -320&&z<342&&net.garden(x,z)){
   if(net.wet(x,z)||onWestPath(x,z)||Math.hypot(x+4573,z+129)<21||
    plots.westEnd.lots.some(q=>q.park&&Math.hypot(q.x-x,q.z-z)<Math.hypot(q.w,q.d)*.55+3))continue;
  }
  if(nearClub(x,z)&&net.garden(x,z))continue;
  if(inLung(x,z)){
   if(net.lung?.surface(x,z)&&z>5580&&x>-4060||net.wet(x,z)||net.support(x,z)>-1.9)continue;
   if(plots.slots.at(x,z).some(q=>{
    const {u,v}=across(q,x,z);
    return Math.abs(u)<q.w/2+1&&Math.abs(v)<q.d/2+1;
   }))continue;
  }
  if(net.atEntrance(x,z)||net.pier(x,z)||atCorner(x,z,5.6))continue;
  if(x>-1490&&x<-774&&z>-2390&&z<-2063&&plots.slots.at(x,z).some(q=>
   (q.stream||q.id==='broadway')&&Math.abs(x-q.x)<q.w*.5+2&&Math.abs(z-q.z)<q.d*.5+2))continue;
  const id=key(Math.floor(x/210),Math.floor(z/210));
  if(!tiles.has(id))tiles.set(id,[]);
  tiles.get(id).push([x,z,7.7+s*5.2,6.6+s*3.7]);
 }
 const active=new Map();
 return (x,z,focus)=>{
  if(focus)subject.value.copy(focus);else subject.value.w=0;
  const ids=new Set();
  for(let u=Math.floor((x-365)/210);u<=Math.floor((x+365)/210);u++)
   for(let v=Math.floor((z-365)/210);v<=Math.floor((z+365)/210);v++){
    const id=key(u,v);
    ids.add(id);
    if(!tiles.has(id)||active.has(id))continue;
    const o=makeCanopies(tiles.get(id),crown,trunk,barkMaterial,()=>-.05);
    scene.add(o);active.set(id,o);
   }
  for(const [id,o]of active)if(!ids.has(id)){
   o.removeFromParent();o.children.forEach(c=>c.dispose());active.delete(id);
  }
 };
}
function blocks(scene,parcels,night){
 const bank=new Map(),tmp=new T.Object3D();
 const profiles={shop:[3,4,3,2,5],shikumen:[2,3,2],villa:[2,3,2],old:[2,1,2],bank:[4,5,6,4,7],factory:[2,3,2]};
 for(const b of parcels.scenic){
  const obj=eraLandmark(b.id,night);
  const [w,d]=historicLots[b.id];
  if(!b.bundHotel)obj.scale.set(b.w/w,1,b.d/d);
  obj.rotation.y=b.angle;obj.position.set(b.x,-.085,b.z);
  obj.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  obj.name=b.name;scene.add(obj);
 }
 const shapes=[];
 for(const [type,list] of Object.entries(profiles))for(let m=0;m<14;m++){
  const inner=m>=10;
  if(inner&&!['shikumen','factory','villa'].includes(type))continue;
  const w=13+(m*7)%10,d=type==='bank'?22:inner&&type==='factory'?28:16;
  const unit=eraFrontage(type,w,d,list[m%list.length],m*9+type.length,night,inner).children[0];
  const obj=new T.InstancedMesh(unit.geometry,unit.material,512);
  obj.castShadow=true;obj.receiveShadow=true;obj.frustumCulled=false;
  obj.instanceMatrix.setUsage(T.DynamicDrawUsage);
  obj.name=type;scene.add(obj);shapes.push(obj);
  bank.set(type+m,{obj,w,d,height:unit.userData.roofY-.094});
 }
 const modelFor=a=>bank.get(a.type+(a.inner?10+a.model%4:a.model));
 for(const a of parcels.blocks)a.h=modelFor(a).height;
 const skyline=distantBlocks(scene,parcels,night);
 let X=1e6,Z=1e6;
 return (x,z)=>{
  if(Math.hypot(X-x,Z-z)<39)return;
  X=x;Z=z;
  for(const obj of shapes)obj.count=0;
  skyline(x,z,a=>{
   const {obj,w,d}=modelFor(a);
   if(obj.count>=obj.instanceMatrix.count)return false;
   tmp.position.set(a.x,-.094,a.z);tmp.rotation.y=a.angle;tmp.scale.set(a.w/w,1,a.d/d);
   tmp.updateMatrix();obj.setMatrixAt(obj.count++,tmp.matrix);
   return true;
  });
  for(const obj of shapes)obj.instanceMatrix.needsUpdate=true;
 };
}
export function disposeObjects(root){
 const done=new Set();
 function free(o){if(!o || done.has(o))return;done.add(o);o.dispose?.();}
 root.traverse(o=>{
  if(o.isInstancedMesh||o.isLight)free(o);
  if(!o.geometry?.userData.sharedCanopy)free(o.geometry);
  for(const m of (Array.isArray(o.material)?o.material:[o.material])){if(!m?.map?.userData?.eraTree)free(m?.map);free(m);}
 });
 root.clear();
}
export function makeScene(net,parcels,night,trees,tide){
 trees.leaf.userData.eraTree=true;
 const scene=new T.Scene();
 const light=daylight(scene,night);
 const shore=[],map=stoneMap();
 deck(net,scene,night,shore,map);
 const water=waterways(scene,net,night,tide),park=parkWorks(scene,night,shore),foliage=fixtures(net,scene,night,trees,parcels);
 publicWorks(scene,night);cargoWharves(scene,parcels.docks);
 const school=wenmiaoBlocks(scene,night,map),mercier=mercierStreet(scene,night,map);
 const vallon=koukazaStreets(scene,parcels,night),garden=inPark(scene,night);
 const french=fergusonFronts(scene,parcels,night);
 const west=westFronts(scene,parcels,night);
 const south=nantaoBuildings(scene,parcels,night),port=southPort(scene,net,parcels,night);
 const creek=creekBuildings(scene,parcels,net,night),hongkew=streetsOfHongkew(scene,parcels,night),grounds=hongkewPark(scene,night);
 const eastern=easternStreets(scene,parcels,night),fronts=tradeFronts(scene,night),corners=cornerBuildings(scene,night),race=raceGround(scene,night),town=zikawei(scene,parcels,night),lung=lunghwa(scene,parcels,night);
 const urban=cityWorks(scene,parcels,night),rail=railWorks(scene,net,parcels,night);
 const gardenStreets=gardenWalks(scene,net.gates,night);
 const update=blocks(scene,parcels,night),landmarks=cityLandmarks(scene,parcels,night,net,map);
 let market;
 return {scene,update(x,z,t,alt=0,renderer,camera,traffic=true,raceTime=t,watching=false,focus=null){
  if(watching){x=camera.position.x;z=camera.position.z;}
  corners(x,z);fronts(x,z);eastern(x,z);creek(x,z,t,traffic);hongkew(x,z);south(x,z);west(x,z);french(x,z);vallon(x,z);garden(x,z,t,traffic);school(x,z,t,traffic);mercier(x,z,t,traffic);port(x,z,t);grounds(x,z,t,traffic);
  race(x,z,alt,raceTime,traffic,watching);
  light(x,z,alt);
  town(x,z,alt,t,traffic);lung(x,z,alt,t,traffic);urban(x,z,alt,t,traffic);rail(x,z,alt,t,traffic);park(x,z);gardenStreets(x,z);update(x,z);landmarks(x,z,t,traffic);foliage(x,z,focus);
  water.update(t);
  if(!market&&(x+795)**2+(z+345)**2<722**2)market=buildMarket(scene,night);
  market?.update(x,z);
 },dispose(){water.dispose();disposeObjects(scene);releaseFrontages();}};
}
