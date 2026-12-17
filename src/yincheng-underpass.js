import {linear} from './city-geometry.js';
import {verge} from './xinjian-tunnel.js';
import {gardenArms} from './jinmao-junction.js';
import {paintLaneArrow} from './bund-road-markings.js';

const steel=linear(0x727b7f),dark=linear(0x454948),white=linear(0xe3e1da);
const bandColor=linear(0x647c81),door=linear(0x878f8c),red=linear(0x9d392d);
const concrete=linear(0xbbbcb8),reflector=linear(0xf1ba37);

// Close the exposed end of the parapet against the stepped kerb profile.
function endFace(road,shell,s,side,front){
  const w=road.roadEdges(s)[1],h=Math.max(1.14,1.17-road.at(s).y);
  const point=(u,y,offset=0)=>{
    const p=road.at(s+offset,side*(w+u));
    return [p.x,p.y+y,p.z];
  };
  const band=(u,y,v,t,c)=>shell.quad(point(u,y),point(.376,y),point(.376,t),point(v,t),c);
  band(-.085,-.05,.012,.37,concrete);
  band(.012,.37,.087,.76,concrete);
  band(.195,.76,.196,h,concrete);
  if(!front)return;
  const at=(u,y)=>point(u,y,-.011);
  shell.quad(point(.105,.16,-.005),point(.34,.16,-.005),point(.34,.71,-.005),point(.105,.71,-.005),dark);
  for(const y of [.18,.35,.52]){
    shell.quad(at(.105,y+.081),at(.34,y),at(.34,y+.08),at(.105,y+.161),reflector);
  }
}

// The marked exit fans out before the signal shared with the service
// road. Stop the two lane lines at the same station the vehicles use.
export function yinchengMarkings(road,s,t,w,W,band,paint,color){
  const south=road.id==='yincheng-south',tube=road.data.underpasses[0];
  const mid=(s+t)/2,stop=road.length-gardenArms[71316407].back;
  if(south&&mid>=tube.end){
    if(s>=stop)return;
    const fraction=d=>Math.min(1,(d-tube.end)/(road.length-22-tube.end));
    for(const side of [-1,1]){
      const at=(d,k)=>{
        const u=side*fraction(d)*(road.roadEdges(d)[1]-.21)/3;
        const p=road.at(d,u+k);
        return [p.x,p.y+.023,p.z];
      };
      const end=Math.min(t,stop);
      paint.quad(at(s,-.067),at(s,.067),at(end,.067),at(end,-.067),color);
    }
  }else if(mid>9&&mid<road.length-15&&(mid%9<3||mid>=tube.start&&mid<tube.start+47)){
    band(paint,-.069,.069,.023,color);
  }
}

export function yinchengVerge(road,shell,paint,from,last){
  const north=road.id==='yincheng-north',tube=road.data.underpasses[0];
  const [enter,exit]=tube.covered;
  const owns=s=>s>=from&&s<last;
  for(const side of [-1,1]){
    if(owns(tube.start))endFace(road,shell,tube.start,side,true);
    if(owns(tube.end))endFace(road,shell,tube.end,side,false);
  }
  const hedge=(a,b,side,w)=>verge(shell,road,Math.max(from,a),Math.min(last,b),side,3.93,w);
  // Keep the narrow lane beside the IFC and the tangent to Central
  // Green clear. The planted strips end before each merging lane.
  hedge(tube.start+7,enter,-1,north?5.08:5.28);
  hedge(tube.start+8,enter,1,north?4.66:4.86);
  hedge(exit,tube.end-6,-1,north?5.26:5.18);
  hedge(exit,tube.end-9,1,north?4.57:4.91);

  // The two walls diverge beside Central Green and narrow again
  // towards Huayuanshiqiao Road. Only one side owns the shared soil.
  if(north){
    const lawn=linear(0x708445);
    for(const stations of [
      [[35,8],[102,8],[132,6.4],[enter,6.4]],
      [[333,8.9],[379,8.9],[413,8.1],[455,7.7],[478,7.2]]]){
      for(let i=1;i<stations.length;i++){
        const [a,u]=stations[i-1],[b,v]=stations[i];
        const point=(s,outer)=>{
          const p=road.at(s,outer?-(u+(v-u)*(s-a)/(b-a)):-4.21);
          return [p.x,.192,p.z];
        };
        for(let s=Math.max(a,from);s<Math.min(b,last);){
          const t=Math.min(s+2,b,last);
          shell.quad(point(s,false),point(s,true),point(t,true),point(t,false),lawn);
          s=t;
        }
      }
    }
  }

  for(const d of [tube.start+23,enter-28,exit+76]){
    if(!owns(d))continue;
    for(const u of [-1.645,1.645])paintLaneArrow(paint,(v,t)=>{
      const p=road.at(d+t,u+v);
      return [p.x,p.y+.029,p.z];
    },'straight');
  }
  // Recessed service bays, joint covers, a wall band and a shallow
  // drainage channel. Edge pieces only span their own streamed chunk.
  for(const side of [-1,1]){
    const point=(s,offset,h)=>{
      const p=road.at(s,side*(road.roadEdges(s)[1]+offset));
      return [p.x,p.y+h,p.z];
    };
    const face=(a,b,u,h,H,tone)=>shell.quad(point(a,u,h),point(b,u,h),point(b,u,H),point(a,u,H),tone);
    for(let a=Math.max(from,tube.start);a<Math.min(last,tube.end);){
      const b=Math.min(a+2.5,last,tube.end),mid=(a+b)/2;
      for(const u of [-.115,-.074])shell.quad(point(a,u,.008),point(a,u+.023,.008),
        point(b,u+.023,.008),point(b,u,.008),dark);
      if(mid>=enter&&mid<=exit){
        face(a,b,.158,1.048,1.26,bandColor);
        face(a,b,.15,1.28,1.321,steel);
        face(a,b,.151,3.86,3.94,steel);
      }
      a=b;
    }
    for(let a=enter+(side>0?33:18);a<exit-6;a+=39){
      if(!owns(a))continue;
      face(a,a+1.41,.126,.96,2.97,dark);
      face(a+.071,a+1.34,.113,1.048,2.89,door);
      face(a+.688,a+.727,.098,1.06,2.9,dark);
      face(a+.19,a+1.23,.085,2.36,2.684,red);
      face(a+.388,a+1.014,.072,2.481,2.551,white);
      for(let i=0;i<5;i++)face(a+.18,a+1.23,.091,1.24+i*.077,1.27+i*.077,steel);
    }
  }
}
