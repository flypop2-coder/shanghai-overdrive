import {officeLoop} from './changzhi-road.js';
import {hotelWay} from './w-drive.js';

// Consecutive navigation legs meet at map nodes. A vehicle returning
// around a landscaped island needs a tangent arc on the paved fan, not
// a pair of lines ending in a near reversal at the tip of the junction.
// This path is only a steering target. The road network, kerb contacts
// and vehicle motion all continue to be evaluated on the original ways.
function arc(a,b,bend){
  const half=bend/2;
  const initial=Math.atan2(b.x-a.x,a.z-b.z)-half;
  const radius=Math.hypot(b.x-a.x,b.z-a.z)/(2*Math.sin(half));
  const cx=a.x+Math.cos(initial)*radius,cz=a.z+Math.sin(initial)*radius;
  const length=bend*radius;
  const at=d=>{
    const heading=initial+d/radius,tx=Math.sin(heading),tz=-Math.cos(heading);
    return {x:cx+tz*radius,z:cz-tx*radius,y:a.y+(b.y-a.y)*d/length,heading,tx,tz,d};
  };
  return {
    at,length,roadEdges:()=>[-2.52,2.52],
    bendRadius:Math.abs(radius),
    project(x,z){
      const dx=cx-x,dz=cz-z;
      const d=radius*Math.atan2((dz*Math.cos(initial)-dx*Math.sin(initial))/radius,
        (dx*Math.cos(initial)+dz*Math.sin(initial))/radius);
      // After a semicircle atan2 wraps through the opposite sign.
      // A car just past the exit must stay at the end, not the start.
      return at(d<length/2-Math.PI*Math.abs(radius)?length:Math.max(0,Math.min(length,d)));
    }
  };
}

function roundReturn(first,next){
  const r=first.road;
  // The two acute right turns from Pudong South into the service lanes
  // of Century Avenue cut across wide, paved corner returns. Follow a
  // tangent arc instead of steering at the extrapolated OSM intersection.
  const approach=r.data?.osmWays?.[0],exit=next.road.data?.osmWays?.[0];
  if(first.sign===1&&next.sign===1&&
      (approach===666886091&&exit===1262056994||approach===49233715&&exit===1217052984)){
    const delta=next.road.at(next.from).heading-r.at(first.to).heading;
    const bend=Math.atan2(Math.sin(delta),Math.cos(delta));
    const inset=Math.min(5.45*Math.tan(bend/2),first.to-first.from-.1,next.to-next.from-.1);
    if(inset<9.8||bend<2)return;
    first.to-=inset;next.from+=inset;
    return arc(r.at(first.to),next.road.at(next.from),bend);
  }
  // Use the kerb lane as the tangent to the driveway. The address in
  // the underlying graph is on the centre line, two lanes farther in.
  if(r.changzhi?.axis.way===71521593&&next.road.data?.access===hotelWay&&
      first.sign===-1&&next.sign===1&&first.from-first.to>7&&next.to>12){
    const s=first.to+5.9;
    const offset=r.trafficLane(s,true);
    first.to=s;
    next.from=5.9-offset;
    return arc(r.at(s,offset),next.road.at(next.from),Math.PI/2);
  }
  if((r.eastDamingStart!=null||r.changzhi?.axis.way===71521593)&&next.road===r&&first.sign===-next.sign&&
    Math.abs(first.to-next.from)<.01&&Math.abs(first.to-first.from)>14&&Math.abs(next.to-next.from)>14){
    // At a divided intersection the centre-line graph doubles back
    // through a single node. Join the two lane centres in the actual
    // gap. A driveway without that much clear pavement cannot qualify.
    const s=first.to-10.7*first.sign;
    for(let i=0;i<15;i++)if(r.medianBarrier(first.to-first.sign*i))return;
    const a=r.at(s,r.trafficLane(s,first.sign<0)),b=r.at(s,r.trafficLane(s,next.sign<0));
    first.to=next.from=s;
    return arc(a,b,-Math.PI);
  }
  if(r.changzhi?.axis.way!==officeLoop||next.road.changzhi?.axis.way!==officeLoop||
    r.changzhi.start<1||next.road.changzhi.start>1||first.sign!==1||next.sign!==1)return;
  const delta=next.road.at(next.from).heading-r.at(first.to).heading;
  const bend=Math.atan2(Math.sin(delta),Math.cos(delta));
  const inset=Math.min(Math.abs(Math.tan(bend/2))*4.27,first.to-first.from-.1,next.to-next.from-.1);
  if(inset<11.8||bend> -2.3)return;
  first.to-=inset;next.from+=inset;
  return arc(r.at(first.to),next.road.at(next.from),bend);
}

export function pilotReturns(legs){
  for(let i=1;i<legs.length;i++){
    const road=roundReturn(legs[i-1],legs[i]);
    if(road)legs.splice(i++,0,{road,from:0,to:road.length,sign:1});
  }
}
