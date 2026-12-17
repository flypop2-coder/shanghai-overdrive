import {Group} from 'three';
import {yinchengMarkings,yinchengVerge} from './yincheng-underpass.js';
import {Batch,linear,meshInto,WHITE} from './city-geometry.js';
import {walkSurface} from './walk-surfaces.js';
import {roadAsphalt} from './asphalt-coverage.js';
import {label,verge} from './xinjian-tunnel.js';
import {dongtaiJunction} from './dongtai-paint.js';
import {puchengSplit,splitArrows} from './ring-islands.js';
import joints from '../tools/surveys/renmin-joins.json' with {type:'json'};

// East Ring: short cut-and-cover boxes, not the shield section under the
// Huangpu. Headwalls have chamfered corners and red relief letters. Stations
// are measured along each carriageway so no fixture resets at a tile seam.
const color=Object.fromEntries(Object.entries({
  marble:0xb8b7b4,stone:0xb3b2b1,cap:0x969693,seam:0x757778,base:0x929492,
  curb:0xb0aca3,skirt:0x646867,wall:0xaab0af,lead:0x5e6263,
  pale:0xc5c9c9,lid:0x343a3e,rail:0x535c61,box:0x242f36,green:0x20fbc2,
  amber:0xffad42,edge:0xdcdcd5
}).map(([key,value])=>[key,linear(value)]));
const pt=(p,u,h)=>[p.x-u*p.tz,p.y+h,p.z+u*p.tx];
const lamp=[2.31,2.39,2.27];
const {marble,stone,cap,seam,base,curb,skirt,wall,lead,pale,lid,rail,box,green,amber,edge}=color;

export function ringUnderpass(road,start,end,mats){
  const root=new Group(),deck=new Batch(),shell=new Batch(),paint=new Batch(),glow=new Batch(),signs=new Batch();
  const from=Math.max(start,0),last=Math.min(road.length,end),data=road.data;
  const tube=data.underpasses?.[0],yincheng=data.yinchengUnderpass;
  const north=road.id===(yincheng?'yincheng-north':'lujiazui-ring-north');
  const fork=data.ringUnderpass?.fork;
  const [gapStart,gapEnd]=joints[road.id]?.open[0]??[];
  const [enter,exit]=tube?.covered??[];
  const owns=s=>s>=from&&s<last;
  const width=s=>road.roadEdges(s)[1];
  const point=(s,u,h)=>pt(road.at(s),u,h);
  root.name=data.name+' · '+from;
  if(last<=from)return root;
  if(!yincheng&&north&&owns(0))dongtaiJunction(root,shell,paint,mats);
  const knots=new Set([from,last]);
  for(const s of [tube?.start,enter,exit,tube?.end,fork-6,gapStart,gapEnd,...data.carriageway.rows.map(r=>r[0])])
    if(s>from&&s<last)knots.add(s);
  for(let s=3*Math.floor(from/3)+3;s<last;s+=3)knots.add(s);
  const stations=[...knots].sort((a,b)=>a-b);
  for(let j=1;j<stations.length;j++){
    const s=stations[j-1],t=stations[j],a=road.at(s),b=road.at(t),w=width(s),W=width(t);
    const mid=(s+t)/2,closed=mid>=enter&&mid<exit,cut=mid>=tube?.start&&mid<tube?.end;
    const band=(batch,u,v,h,c,U=u,V=v)=>batch.quad(pt(a,u,h),pt(a,v,h),pt(b,V,h),pt(b,U,h),c);
    band(deck,-w,w,0,WHITE,-W,W);
    const two=mid<fork;
    if(yincheng)yinchengMarkings(road,s,t,w,W,band,paint,edge);
    else if(two&&(mid%9<3||mid>fork-62)&&mid>(north?17:31))
      band(paint,-.068,.068,.024,edge);
    if(closed){
      band(shell,-w+.34,w-.34,4.98,lid,-W+.34,W-.34);
      for(let u of [-1.71,1.71]){
        band(shell,u-.18,u+.18,4.91,rail);
        if(Math.min(mid-enter,exit-mid)<48 || mid%9<3){
          const r=Math.max(s,Math.floor(mid/3)*3+.38),q=Math.min(t,Math.floor(mid/3)*3+2.43);
          if(q>r){
            const rect=(batch,d,y,col)=>batch.quad(point(r,u-d,y),point(r,u+d,y),point(q,u+d,y),point(q,u-d,y),col);
            rect(shell,.24,4.87,box);
            rect(glow,.147,4.84,lamp);
          }
        }
      }
    }
    for(let side of [-1,1]){
      const face=(batch,x,y,z,h,col)=>batch.quad(pt(a,side*(w+x),y),pt(a,side*(w+z),h),
        pt(b,side*(W+z),h),pt(b,side*(W+x),y),col);
      // The northbound connector from Renmin merges from the right.
      // The far wall is continuous and the two ceiling panels overlap.
      if(side===1&&mid>gapStart&&mid<gapEnd){
        face(shell,-.48,5.013,.47,5.013,lid);
        face(shell,-.03,-.027,.47,-.037,skirt);
        continue;
      }
      const open=mid>fork-6&&mid<fork+14;
      if(!open&&tube&&mid>tube.start-4&&mid<(yincheng?tube.end+3:fork+18))
        face(paint,-.26,.024,-.12,.024,edge);
      if(!cut||(!north&&mid>=fork-6))continue;
      // Splayed wheel deflector, ledge and drainage seam at the foot of
      // the concrete wall. Keep the ledge outside every traffic lane.
      face(shell,-.085,-.05,.012,.37,skirt);
      face(shell,.012,.37,.087,.76,curb);
      face(shell,.087,.76,.195,.76,pale);
      face(shell,.195,.75,.195,.96,base);
      for(const h of [.39,.65])face(shell,.049+(h-.39)*.29,h,.052+(h-.39)*.29,h+.024,seam);
      if(closed){
        face(shell,.194,.96,.194,4.48,mid%6<3?wall:pale);
        for(let h of [1.22,2.12,3.02,3.92])face(shell,.186,h,.186,h+.022,seam);
        face(shell,.194,4.48,-.34,4.98,lead);
        face(shell,-.15,4.78,-.30,4.78,rail);
        if(s%3===0){
          const q=road.at(s+.04);
          shell.quad(pt(a,side*(w+.18),.97),pt(a,side*(w+.18),4.47),
            pt(q,side*(w+.18),4.47),pt(q,side*(w+.18),.97),seam);
        }
      }else{
        const top=p=>Math.max(1.14,1.17-p.y);
        const x=side*(w+.196),X=side*(W+.196),y=top(a),Y=top(b);
        const outside=(batch,d,H,k,K,col)=>batch.quad(pt(a,x+side*d,H),pt(b,X+side*d,K),
          pt(b,X+side*k,Y),pt(a,x+side*k,y),col);
        outside(shell,0,.96,0,.96,mid%6<3?marble:stone);
        outside(shell,.18,y,0,Y,cap);
        outside(shell,.18,y-1.19,.18,Y-1.19,base);
        for(let h=1.79;h<Math.min(y,Y)-.01;h+=.82)
          face(shell,.182,h,.182,h+.021,seam);
        if(s%3===0){
          const q=road.at(s+.035);
          shell.quad(pt(a,x-side*.013,.94),pt(a,x-side*.013,y),pt(q,x-side*.013,y),pt(q,x-side*.013,.94),seam);
        }
      }
      if(s%12===0){
        const q=road.at(s+.27),u=side*(w+.058);
        glow.quad(pt(a,u,.52),pt(q,u,.52),pt(q,u,.62),pt(a,u,.62),amber);
      }
    }
  }
  const board=(batch,p,u,v,h,H,col)=>batch.quad(pt(p,u,h),pt(p,v,h),pt(p,v,H),pt(p,u,H),col);
  const text=(p,i,u,v,h,H)=>label(signs,i,pt(p,u,h),pt(p,v,h),pt(p,v,H),pt(p,u,H));
  function downArrow(s,u){
    const p=road.at(s),q=road.at(s-.04),y=4.37;
    board(shell,p,u-.34,u+.34,y,y+.56,box);
    for(let side of [-1,1])glow.quad(pt(q,u,y+.041),pt(q,u+side*.222,y+.237),
      pt(q,u+side*.222,y+.344),pt(q,u,y+.159),green);
    board(glow,q,u-.041,u+.041,y+.106,y+.494,green);
  }
  function fascia(s,front){
    if(!owns(s))return;
    const p=road.at(s),q=road.at(s+(front?-.026:.026)),w=width(s)+.374,top=1.17-p.y;
    board(shell,p,-w,w,4.97,top,marble);
    board(shell,q,-w,w,top-.08,top,cap);
    board(shell,q,-w,w,5.55,5.582,seam);
    for(let k=-3;k<=3;k++)board(shell,q,k*1.03-.011,k*1.03+.011,4.98,top-.08,seam);
    for(let side of [-1,1]){
      shell.tri(pt(p,side*(w-.18),4.44),pt(p,side*(w-.18),4.98),pt(p,side*(w-.71),4.98),cap);
      board(glow,q,side*1.29-.076,side*1.29+.076,5.01,5.12,amber);
    }
    if(front){
      text(road.at(s-.07),yincheng?15:8,-3.08,3.08,5.66,Math.min(top-.11,6.57));
      if(yincheng)for(const u of [-1.67,1.67])downArrow(s+.48,u);
      else downArrow(s+.48,0);
    }
  }
  function guide(s,panels){
    if(!owns(s))return;
    const p=road.at(s),q=road.at(s+.05),w=width(s),y=Math.max(4.88,5.3-p.y);
    for(const side of [-1,1]){
      const u=side*(w+.1);
      board(shell,q,u-.072,u+.072,.62,y+1.13,rail);
      bandPost(s,u,.071,.63,y+1.13);
    }
    board(shell,q,-w-.18,w+.18,y+.53,y+.69,rail);
    for(let i=0;i<panels.length;i++){
      const a=-w+.11+2*w*i/panels.length,b=-w-.11+2*w*(i+1)/panels.length;
      board(shell,q,a,b,y,y+1.04,lead);
      text(p,panels[i],a,b,y,y+1.04);
    }
  }
  function bandPost(s,u,d,y,h){
    const p=road.at(s-.04),q=road.at(s+.13);
    for(const x of [u-d,u+d])shell.quad(pt(p,x,y),pt(q,x,y),pt(q,x,h),pt(p,x,h),lead);
  }
  if(yincheng){
    fascia(enter,true);fascia(exit,false);
    guide(tube.start+11,[18]);
    guide(exit+53,[north?17:16]);
    for(let s=enter+63;s<exit-28;s+=78)
      if(owns(s))for(const u of [-1.67,1.67])downArrow(s,u);
    yinchengVerge(road,shell,paint,from,last);
  }else if(tube){
    if(!north&&owns(fork))puchengSplit(shell,paint,deck);
    for(const s of [fork-47,fork-21])if(owns(s))splitArrows(road,s,paint,north);
    fascia(enter,true);fascia(exit,false);
    guide(tube.start+14,[north?10:9]);
    guide(exit+47,north?[14,12]:[11,13]);
    for(let s=enter+74;s<exit-36;s+=91)if(owns(s))for(const u of [-1.68,1.68])downArrow(s,u);
    if(north){
      for(const side of [-1,1])verge(shell,road,Math.max(48,from),Math.min(enter,last),side,3.94,4.58);
    }else{
      verge(shell,road,Math.max(exit+19,from),Math.min(fork-5,last),-1,3.87,4.38);
    }
  }
  roadAsphalt(meshInto(root,deck,mats.road),road.id,[from,last]);
  meshInto(root,shell,mats.roadDetail??mats.solid);
  meshInto(root,paint,mats.districtPaint??mats.solid);
  meshInto(root,glow,mats.tunnelLens??mats.solid);
  if(mats.tunnelSign)meshInto(root,signs,mats.tunnelSign);
  return walkSurface(root);
}
