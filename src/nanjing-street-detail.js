import * as T from 'three';
import {Batch,linear} from './city-geometry.js';
import survey from '../tools/surveys/nanjing-promenade.json' with {type:'json'};

// The two 1999 gateway screens and the 37 cast-iron relief covers sit in
// the original 4.2 m belt. Stations are fitted to the game's actual paving
// and crossing masks, not individually surveyed. Sources:
// https://news.sina.cn/sa/1999-09-21/detail-ikknscsh9669699.d.html
// https://www.thepaper.cn/newsDetail_forward_4417063
// https://www.sohu.com/a/548055324_121399922
// https://www.thepaper.cn/newsDetail_forward_9014687
const axis=survey.axis, station=[0];
for(let i=1;i<axis.length;i++) {
  const [x,z]=axis[i], [a,b]=axis[i-1];
  station.push(station[i-1]+Math.hypot(x-a,z-b));
}
function frame(s,d,face=0) {
  const j=station.findIndex(a=>a>=s), [x,z]=axis[j-1], [a,b]=axis[j];
  const t=station[j]-station[j-1], dx=(a-x)/t,dz=(b-z)/t;
  const X=x+(s-station[j-1])*dx-d*dz,Z=z+(s-station[j-1])*dz+d*dx;
  // A screen faces out of its block along the axis.
  const c=face ? face*dz : dx, f=face ? -face*dx : dz;
  return (u,y,v)=>[X+c*u-f*v,y,Z+f*u+c*v];
}
const castings=[37.5,66.5,90.5,119.5,148,177,201.5,230,260,279.5,299.5,319,339,358.5,386,410,439,467.5,
  492,521,554,587,615.5,649,673,697.5,726,755,779,808,841,865.5,890,918.5,947.5,971.5,1000.5];

function engravings() {
  const c=document.createElement('canvas');
  c.width=1024;c.height=512;
  const p=c.getContext('2d');
  p.textAlign='center';p.textBaseline='middle';
  const random=rng(518);
  p.fillStyle='#833e32';p.fillRect(0,0,1024,248);
  for(let i=0;i<31500;i++){
    p.fillStyle=i%2?'rgba(35,18,16,.30)':'rgba(219,156,121,.14)';
    p.fillRect(random()*1024,random()*248,1+random()*3,1+random()*3);
  }
  p.font='bold 142px "STKaiti","Kaiti SC","KaiTi",serif';
  p.save();p.translate(0,124);p.scale(1,.6);p.translate(0,-124);
  for(const [i,letter] of [...'南京路步行街'].entries()){
    const x=126+154*i;
    p.fillStyle='#442317';p.fillText(letter,x+3,130);
    p.fillStyle='#edc683';p.fillText(letter,x,126);
  }
  p.restore();
  p.fillStyle='#784337';p.fillRect(0,248,1024,94);
  p.fillStyle='#f7d497';p.font='bold 32px "Songti SC",serif';
  p.fillText('南京路步行街　　一九九九年九月二十日',512,276);
  p.font='21px Georgia,serif';p.fillText('NANJING ROAD PEDESTRIAN STREET     ·     20 SEPTEMBER 1999',512,315);
  // Representative original line elevations. Each lid has a physical
  // iron rim, raised edge, recessed centre and two lifting holes.
  for(const [i,name] of ['大新公司','陆家嘴','江海关','外滩十二号','国际饭店','龙华塔'].entries()){
    p.save();p.translate(84+i*170,426);
    p.fillStyle='#474341';p.fillRect(-84,-84,168,168);
    p.strokeStyle='#a3927d';p.lineWidth=2;
    function tower(x,y,w,h) {
      p.strokeRect(x,y,w,h);
      for(let r=y+5;r<y+h-2;r+=7)for(let a=x+4;a<x+w-1;a+=6)p.fillRect(a,r,2.5,3.6);
    }
    function ring(x,y,r) {
      p.beginPath();p.arc(x,y,r,0,Math.PI*2);p.stroke();
    }
    p.fillStyle='#958671';
    ring(0,0,77);ring(0,0,72);
    for(let j=0;j<56;j++){p.fillRect(-1,-72,2,4);p.rotate(Math.PI/28);}
    if(i===1){
      tower(-38,-15,16,42);tower(12,-26,24,53);tower(17,-44,14,18);
      p.fillRect(-6,-57,3,84);ring(-5,8,13);ring(-5,-28,8);
    } else if(i===5) {
      for(let j=0;j<7;j++) {
        const y=21-j*10,w=27-j*2;
        p.fillRect(-w*.6,y-7,w*1.2,9);p.fillRect(-w,y,w*2,3);
      }
      p.fillRect(-1,-57,2,18);
    } else if(i===4) {
      tower(-32,-19,64,48);tower(-23,-35,46,16);tower(-12,-48,24,13);
    } else {
      tower(-45,-4,90,32);tower(-23,-14,46,10);
      if(i===3) {p.beginPath();p.arc(0,-14,18,Math.PI,2*Math.PI);p.stroke();}
      else {tower(-13,-38,26,24);ring(0,-25,8);p.fillRect(-2,-54,3,15);}
    }
    p.fillStyle='#c1ad91';p.font='bold 14px sans-serif';p.fillText(name,0,43,79);
    p.fillStyle='#201e1c';for(const x of [-60,60])p.fillRect(x-3,-7,6,14);
    p.restore();
  }
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
function rng(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);}
const tau=Math.PI*2, white=[1,1,1], brass=linear(0x99703f), dark=linear(0x454448);
function cylinder(batch,x,z,low,hi,r,R,col,n=10,cap=false) {
  const point=(a,y,w)=>[x+w*Math.cos(a),y,z+w*Math.sin(a)];
  for(let i=0;i<n;i++) {
    const a=tau*i/n,b=tau*(i+1)/n,A=point(a,hi,R),B=point(b,hi,R);
    batch.quad(point(a,low,r),A,B,point(b,low,r),col);
    if(cap)batch.tri(A,[x,hi,z],B,col);
  }
}
function marker(body,ink,flowers,s,face) {
  const p=frame(s,-3.15,face), stone=linear(0xb3a395),head=linear(0x843f34);
  const block=(x,y,z,w,h,d,col,open=false)=>{
    const q=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([a,b])=>p(x+a/2,y,z+b/2));
    const u=q.map(([X,Y,Z])=>[X,Y+h,Z]);
    for(let j=0;j<4;j++){
      if(open && j%2===0)continue;
      const k=(j+1)%4;body.quad(q[j],u[j],u[k],q[k],col);
    }
    body.quad(u[0],u[3],u[2],u[1],col);
  };
  const bottom=.083;
  block(0,bottom,0,3.92,.24,.89,linear(0x847975));
  block(0,.323,0,3.78,1.52,.54,linear(0x827773));
  for(const side of [-1,1]){
    for(let i=0;i<4;i++)for(let j=0;j<3;j++)
      block((i-1.5)*.944,.324+j*.506,side*.282,.938,.501,.024,stone);
  }
  block(0,1.07,0,3.07,1.34,.66,head,true);
  const faceUV=(y1,y2)=>[[.006,1-y2/512],[.994,1-y2/512],[.994,1-y1/512],[.006,1-y1/512]];
  ink.quad(p(-1.535,1.07,.33),p(1.535,1.07,.33),p(1.535,2.41,.33),p(-1.535,2.41,.33),white,faceUV(4,242));
  body.quad(p(1.535,1.07,-.33),p(-1.535,1.07,-.33),p(-1.535,2.41,-.33),p(1.535,2.41,-.33),head);
  ink.quad(p(1.48,1.49,-.333),p(-1.48,1.49,-.333),p(-1.48,1.99,-.333),p(1.48,1.99,-.333),white,faceUV(251,338));
  const random=rng(s),palette=[0x486032,0x788447,0x3d5426,0x526733,0x8a5038,0x557434].map(linear);
  const blooms=[0xcd4e67,0xe7a29c,0xb14e4f,0xebc4bb,0xcf7e67].map(linear);
  for(const side of [-1,1]) {
    block(0,bottom,.72*side,3.66,.34,.54,linear(0x858278));
    block(0,.423,.72*side,3.60,.014,.47,linear(0x433e34));
    const green=linear(0x3b4728);
    const top=(x,z)=>.48+Math.abs(x)*.098+.03*Math.cos(x*5.4)-.9*z*z;
    // A continuous clipped core under drooping leaves and clusters of flowers.
    for(let i=0;i<18;i++) {
      const a=-1.80+.2*i,b=a+.2;
      const loft=(x,z)=>p(x,top(x,z),z+.72*side);
      flowers.quad(loft(a,-.24),loft(a,.24),loft(b,.24),loft(b,-.24),green);
      for(const z of [-.24,.24]) flowers.quad(p(a,.43,z+.72*side),p(b,.43,z+.72*side),loft(b,z),loft(a,z),green);
    }
    for(let i=0;i<147;i++) {
      const x=random()*3.37-1.69,v=random()*.32-.16,z=side*.72+v;
      const y=top(x,v)+.063+random()*.087;
      const shade=Math.floor(random()*palette.length);
      for(let j=0;j<4;j++){
        const angle=tau*j/4+random()*.65;
        const a=Math.cos(angle)*.145,b=Math.sin(angle)*.145;
        const blade=p(x+a,y-.072-random()*.14,z+b), eye=p(x,y,z);
        const l=p(x+.54*a-.43*b,y-.041,z+.54*b+.43*a);
        const r=p(x+.54*a+.43*b,y-.068,z+.54*b-.43*a);
        flowers.quad(eye,l,blade,r,palette[(shade+j)%6]);
      }
      if(random()>.44){
        const c=Math.floor(random()*5);
        for(let j=0;j<5;j++){
          const a=j*tau/5,b=a+tau/5;
          flowers.tri(p(x,y+.018,z),p(x+.052*Math.cos(a),y+.035+random()*.04,z+.052*Math.sin(a)),
            p(x+.052*Math.cos(b),y+.065,z+.052*Math.sin(b)),blooms[(c+(j%2))%5]);
        }
      }
    }
  }
}
function lid(body,ink,s,i) {
  const p=frame(s,-1.68),[x,,z]=p(0,0,0);
  const y=s>=260 && s<=386 ? .068 : .089;
  const uv=a=>[(84+170*(i%6)+80*Math.cos(a))/1024,(86-80*Math.sin(a))/512];
  const point=(a,r,h)=>p(r*Math.cos(a),h,r*Math.sin(a));
  for(let j=0;j<18;j++){
    const a=tau*j/18,b=tau*(j+1)/18;
    ink.tri(point(a,.331,y),[x,y,z],point(b,.331,y),white,uv(a),[(84+170*(i%6))/1024,86/512],uv(b));
    body.quad(point(a,.352,y-.002),point(a,.331,y+.004),point(b,.331,y+.004),point(b,.352,y-.002),dark);
  }
}

export function addNanjingStreetDetail(parent,entry) {
  const group=new T.Group();group.name='南京路 · 街碑、金带浮雕与铸铁灯具';
  const map=engravings();
  const metal=new T.MeshStandardMaterial({vertexColors:true,metalness:.25,roughness:.55,side:T.DoubleSide});
  const plaque=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,roughness:.43,metalness:.29,side:T.DoubleSide});
  const glow=new T.MeshStandardMaterial({color:0xf4e6cf,emissive:0xffd994,roughness:.38,side:T.DoubleSide});
  const green=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true});
  const add=(batch,mat,name,walk=false)=>{
    const o=batch.mesh(mat);
    if(!o)return;
    o.name=name;o.receiveShadow=true;o.castShadow=walk;
    if(walk)o.userData.walkSurface='paving';else o.userData.visualSceneryOnly=true;
    group.add(o);
  };
  for(const [s,face] of [[14,-1],[1027,1]]) {
    const body=new Batch(),ink=new Batch(),flowers=new Batch();
    marker(body,ink,flowers,s,face);
    add(body,metal,'街碑 · 红石与基座',true);
    add(ink,plaque,'街碑 · 烫金题字',true);
    add(flowers,green,'街碑 · 花境');
  }
  const metalwork=new Batch(), light=new Batch();
  for(const [low,high,ring] of entry.walls??[]){
    if(low!==.083 || high!==4.8 || ring.length!==12)continue;
    const x=ring.reduce((a,b)=>a+b[0]/12,0),z=ring.reduce((a,b)=>a+b[1]/12,0);
    if(x< -1490){
      cylinder(metalwork,x,z,.38,.42,.205,.206,brass);
      cylinder(metalwork,x,z,4.47,4.65,.119,.185,brass);
    } else {
      cylinder(metalwork,x,z,6.66,6.80,.14,.147,dark);
      cylinder(light,x,z,6.80,7.26,.133,.133,white);
      cylinder(metalwork,x,z,7.26,7.38,.145,.133,dark,10,true);
      for(let i=0;i<4;i++)
        cylinder(metalwork,x+.136*Math.cos(i*Math.PI/2),z+.136*Math.sin(i*Math.PI/2),6.80,7.26,.009,.009,dark,4);
      cylinder(metalwork,x,z,5.94,6.01,.139,.139,brass);
    }
  }
  add(metalwork,metal,'东西两段 · 金属灯箍和灯头');
  add(light,glow,'东拓段 · 灯头乳白玻璃');
  for(let j=0;j<castings.length;j+=13){
    const body=new Batch(),ink=new Batch();
    for(let i=j;i<Math.min(j+13,castings.length);i++)lid(body,ink,castings[i],i);
    add(body,metal,'金带 · 铸铁边框');
    add(ink,plaque,'金带 · 历史建筑纹样');
  }
  parent.add(group);
  return {group,setNight(value){
    glow.emissiveIntensity=value?2.3:.08;
    plaque.emissiveIntensity=value ? .28 : .008;
  },dispose(){
    group.removeFromParent();for(const m of group.children)m.geometry.dispose();
    for(const m of [metal,plaque,glow,green,map])m.dispose();
  }};
}
