import {WHITE,flat,linear} from './city-geometry.js';
import {laneWhite,centerYellow,crossingWhite,crosswalkBars} from './road-paint.js';
import {laneBoundary,dashDimensions} from './motor-lanes.js';
import {paintLaneArrow} from './bund-road-markings.js';
import {cruiseJunctions,cruiseArms,cruiseLines} from './changzhi-junctions.js';
import {officeDrive,officeLoop} from './changzhi-road.js';
import apron from '../tools/surveys/magnolia-drive.json' with {type:'json'};

const white=linear(laneWhite),yellow=linear(centerYellow),zebra=linear(crossingWhite);
const point=([x,z],y)=>[x,y,z];
const clamp=(s,lo,hi)=>Math.max(lo,Math.min(s,hi));

function longitudinal(a,lo,hi,paint,y){
  const approaches=cruiseArms.filter(p=>p.way===a.way);
  const {period,length}=dashDimensions(false);
  for(const [from,to]of cruiseLines[a.way]){
    const low=Math.max(from,lo),high=Math.min(to,hi);
    if(high<=low+.002)continue;
    const cuts=new Set([low,high]);
    const cut=s=>{if(s>low+.002&&s<high-.002)cuts.add(s);};
    for(const s of a.breaks)cut(s);
    for(const p of approaches)cut(p.s-26*p.sign);
    // Add samples at the tapers. In particular, the innermost divider
    // must not jump a lane when its neighbour becomes wide enough.
    for(let s=Math.ceil(low/3)*3;s<high;s+=3)cut(s);
    const sorted=[...cuts].sort((a,b)=>a-b);
    for(let i=1;i<sorted.length;i++){
      const x=sorted[i-1],z=sorted[i],mid=(x+z)*.5;
      const p=a.section(x),q=a.section(z),m=a.section(mid);
      const bar=(left,right,color=white,direction=0,width=.143)=>{
        const offset=s=>left+(right-left)*clamp((s-x)/(z-x),0,1);
        const at=(s,n)=>point(a.at(s,offset(s)+width*n),y+.019);
        const draw=(s,t)=>{
          if(t<=s+.002)return;
          paint.quad(at(s,-.5),at(s,.5),at(t,.5),at(t,-.5),color);
        };
        if(!direction||approaches.some(t=>direction===t.sign&&Math.abs(t.s-mid)<26.01))draw(x,z);
        else for(let s=Math.floor(x/period)*period;s<z;s+=period)draw(Math.max(x,s),Math.min(z,s+length));
      };
      const left=c=>c.left+c.leftMargin,right=c=>c.right-c.rightMargin;
      if(m.rightMargin>.78&&a.way!==officeDrive)bar(right(p),right(q));
      if(m.leftMargin>.78&&m.opposing&&a.way!==officeDrive)bar(left(p),left(q));
      const boundary=(c,j)=>laneBoundary(c,Math.max(c.opposing,c.opposing+c.forward-j));
      for(let j=1;j<m.forward;j++)bar(boundary(p,j),boundary(q,j),white,1);
      for(let j=1;j<m.opposing;j++)bar(laneBoundary(p,j),laneBoundary(q,j),white,-1);
      if(m.opposing){
        const centre=c=>laneBoundary(c,c.opposing);
        const reversible=a.way===71521593||a.way===1068447145;
        if(reversible){
          bar(centre(p)-.136,centre(q)-.136,yellow,1,.111);
          bar(centre(p)+.136,centre(q)+.136,yellow,1,.111);
        }else bar(centre(p),centre(q),yellow,0,.163);
      }
    }
  }
}

export function paintChangzhi(a,lo,hi,owns,solid,asphalt,{paint,lenses},y,pole){
  if(!a||hi<a.lo||lo>a.hi)return;
  longitudinal(a,lo,hi,paint,y);
  if(a.way===officeLoop&&owns(1))flat(asphalt,apron[0],y-.008,WHITE,[apron[1]]);
  for(const j of cruiseJunctions){
    if(a.way!==j.way||!owns(j.s))continue;
    flat(asphalt,j.boundary,y-.008,WHITE);
    for(const [p,q,width] of j.crossings)
      crosswalkBars(paint,...p,...q,width,y+.031,zebra,null,[1.02]);
  }
  for(const m of cruiseArms){
    const {way,s,sign,l,r,phase,plan,mast,turns}=m;
    if(way!==a.way)continue;
    const [x,z]=a.at(s),{dx,dz}=a.frame(s);
    const at=(u,h,d)=>[x-dz*u+dx*d,y+h,z+dx*u+dz*d];
    if(owns(s)){
      paint.quad(at(l,.027,-.193),at(r,.027,-.193),at(r,.027,.193),at(l,.027,.193),white);
      // The cantilever is mounted just outside the cycle strip, and
      // carries the same phase and plan as the AI at this stop line.
      pole(solid,lenses,at,mast,sign,phase,plan,true);
    }
    for(const offset of [6.96,33.42]){
      const station=s-sign*offset;
      if(!a.within(station)||!owns(station))continue;
      const c=a.section(station),count=sign>0?c.forward:c.opposing;
      if(count!==turns.length)continue;
      for(let j=0;j<count;j++){
        const n=sign>0?c.opposing+j:c.opposing-1-j;
        const centre=(laneBoundary(c,n)+laneBoundary(c,n+1))/2;
        paintLaneArrow(paint,(u,d)=>point(a.at(station+d*sign,centre+sign*u),y+.029),turns[j]);
      }
    }
  }
}
