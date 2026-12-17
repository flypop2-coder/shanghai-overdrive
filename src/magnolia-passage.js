import {frame,len,pt} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {play} from './playground-site.js';
import {liftHall,mallLevel as Y} from './magnolia-site.js';
import {stationPlan as plan,streetWell} from './magnolia-station.js';
import {storefront,elevation} from './magnolia-fronts.js';

const warm=0xffedc4,bronze=0x82654e,dark=0x34363a;
const finishes=[0x554741,0x986d47,0x7a877d,0x6e3931,0x453831,0x7f8993];
// Winding of all of the exterior and hole edges in the survey puts
// the public concourse to the right of a directed wall. Work from
// those edges so installing a bay can never span a shop or lift door.
function shopWall(f){
  const mid=f(f.lengthM/2),[s,d]=play.local(...mid),[u,v]=liftHall.local(...mid);
  if(s< -203.3||s< -162.7&&d>31.9&&d<62.4)return;
  if(d<9.21||f.lengthM<4.9||Math.abs(u)<17&&v<12.67)return;
  if(d<34&&s< -124)return;
  if(s< -161&&d>68.4)return;
  return {bakery:s> -154&&s< -149&&d>39&&d<44,
    seed:Math.abs(Math.floor(s+3*d)),width:f.lengthM};
}

function baguette({lamp},f,c,y){
  // Broad illuminated blade, with a darker arc around each diagonal cut.
  const at=(t,a)=>{
    const r=.308*Math.pow(Math.max(0,1-t*t),.375);
    return pt(f(c+1.928*t,.092+r*Math.cos(a)),y+r*Math.sin(a));
  };
  for(let i=0;i<52;i++){
    const a=i/26-1,b=a+1/26;
    for(let j=-6;j<6;j++){
      const u=j*Math.PI/12,v=u+Math.PI/12;
      const cut=Math.abs((i+52+Math.sin((u+v)*.5)*3.79)%13-6.5);
      const color=linear(cut<.91?0xbf7c22:cut<1.89?0xffe69d:j< -2?0xd78c1c:0xffc635);
      lamp.quad(at(a,u),at(b,u),at(b,v),at(a,v),color);
    }
  }
}

// The unit is reported as LG1-M20. Its side of the walk, frontage
// length and the relief of the sign are estimated from the shop photo.
function redFront(ctx,f){
  const {k,paint,wall,streetStart,lamp}=ctx;
  const bend=[[0,0],[.2,.355],[.46,.542],[.831,.663],[1.44,.723],[2.19,.748],
    [4.8,.748],[5.213,.714],[5.612,.536],[5.983,.212],[6.043,0]];
  const face=storefront(bend.map(([s,d])=>f(s+.032,d+.088)));
  const L=face.lengthM,c=L*.5;
  face.span(0,L,(s,t)=>{
    const a=face(s),b=face(t);
    const light=.93+.052*Math.cos((s+t)*.537);
    paint.quad(pt(a,Y),pt(b,Y),pt(b,Y+3.636),pt(a,Y+3.636),
      linear(0x9b5042).map(u=>u*light));
    k.face(paint,face(s,.015),face(t,.015),Y,.159,0xb96755);
    wall(a,b,Y,3.636);
  });
  const {lettering}=elevation(ctx,face);
  lettering(c-1.006,c+.994,.027,Y+2.193,.503,streetStart+9,0xfff8ec);
  k.tube(face(c-1.187,.021),face(c-1.187,.045),Y+2.422,Y+2.422,.117,0xf41339,lamp,12);
  baguette(ctx,face,c,Y+1.647);
  wall(face(c-1.94,.301),face(c+1.94,.301),Y+1.386,.571);
  for(let i=0;i<5;i++){
    const p=face(.636+i*1.33,.5);
    k.tube(p,p,Y+3.523,Y+3.627,.071,warm,lamp,8);
  }
}

function shops(ctx,f,{width:L,seed,bakery}){
  const {k,lamp,paint,artStart}=ctx;
  const {panel,rim,strip,lettering}=elevation(ctx,f);
  const n=Math.max(1,Math.round(L/11.417)),W=L/n;
  for(let i=0;i<n;i++){
    const j=seed+i,a=i*W,b=a+W,c=(a+b)/2,tone=finishes[j%finishes.length];
    // Ceiling baffles, display windows, brass jambs and the lower runners.
    panel(a,b,.061,Y,Y+3.244,tone,true,1.347+.188*Math.cos(j),j*1.487);
    k.face(paint,f(a,.058),f(b,.058),Y+3.221,.954,0xdbc8ae);
    k.face(paint,f(a,.111),f(b,.111),Y+2.958,.677,tone);
    k.face(paint,f(a,.128),f(b,.128),Y,.116,dark);
    strip(a,b,.053,1.499,Y+3.638,0x544b42,paint);
    for(let j=1;j<10;j++){
      const d=j*.148;
      strip(a,b,d,d+.062,Y+3.623,j===8?0xffe9c0:0x8a8072,j===8?lamp:paint);
    }
    rim(a,b,.145,Y+3.042,.017,warm,lamp);
    const pillar=(s,d,h,w)=>k.face(paint,f(s-w,d),f(s+w,d),Y,h,0x584f45);
    pillar(a+.087,.154,3.659,.087);
    if(bakery){redFront(ctx,f);continue;}
    const door=c+(W>8.4&&j%2===0?1.321:0);
    for(const t of [-1,1]){
      const s=door+1.051*t;
      pillar(s,.141,2.957,.036);
      const a=f(door+.112*t,.184);
      k.tube(a,a,Y+.841,Y+1.701,.026,bronze,k.solid,5);
    }
    pillar(door,.14,2.947,.019);
    k.face(paint,f(door-1.084,.153),f(door+1.084,.153),Y+2.603,.106,bronze);
    if(W>8.935&&j%3!==1){
      const wide=j%2===0?1.314:2.131;
      const x=a+.541;
      k.face(paint,f(x-.082,.139),f(x+wide+.082,.139),Y+.349,2.222,dark);
      lettering(x,x+wide,.179,Y+.436,2.05,artStart+(wide<2?3+j%2:j%3),0xfff7ea);
    }
    if(j%2===0)for(let b=-1;b<=1;b++){
      const p=f(door+b*.537,.315);
      k.tube(p,p,Y+3.184,Y+3.659,.014,bronze,k.solid,4);
      k.tube(p,p,Y+3.148,Y+3.237,.092,warm,lamp,9);
    }
  }
}

function direction({k,lamp,paint,streetStart},a,b){
  const f=frame(a,b),s=f.lengthM*.5;
  const h=Y+2.674;
  k.face(paint,f(s,-2.227),f(s,2.227),h,.551,0x22292e);
  k.sign(f(s-.016,-2.087),f(s-.016,2.087),h+.062,.411,streetStart+12,0xf3ecd6);
  k.sign(f(s+.016,2.087),f(s+.016,-2.087),h+.062,.411,streetStart+13,0xf3ecd6);
  k.tube(f(s,-2.227),f(s,2.227),h,h,.017,warm,lamp,4);
  for(const t of [-1,1]){
    const p=f(s,t*1.615);
    k.tube(p,p,h+.54,Y+4.166,.029,dark,k.solid,4);
  }
}
export function lowerPassage(ctx){
  for(const line of plan.walls)for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i];
    if(len(a,b)<4.9)continue;
    const x=shopWall(frame(a,b));
    if(x)shops(ctx,storefront([a,b]),x);
  }
  const path=streetWell.link;
  for(const i of [3,6])direction(ctx,path[i],path[i+1]);
}
