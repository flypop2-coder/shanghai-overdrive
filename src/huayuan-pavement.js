import {linear} from './city-geometry.js';
import {groundRise,streetDatum} from './street-elevation.js';
import {frame,len,mix,pt} from './pujiang-detail.js';
import {axis} from './river-culture-sites.js';
import {roadName} from './lujiazui-footway.js';
import {busBoard} from './plaza-street.js';
import {gardenKerb,gardenStop} from './ifc-precinct.js';
import {joinedEdges} from './street-plan.js';

const stone=linear(0xbab9b1),trim=linear(0xd7d3c8),guide=linear(0xdabc79),shadow=linear(0x88877f);
const clamp=t=>Math.max(0,Math.min(1,t));

// Fitted in X/Z to the right shoulder of the westbound lanes. At the
// north drive a gap in the vertical kerb and a pair of dropped ends
// preserve both the walking line and the full width of the driveway.
function edge(p,d){
  const [x,z]=p;
  const drop=Math.min(clamp((Math.abs(x-235.04)-3.22)/1.74),clamp((302.19-x)/2.4));
  const y=streetDatum+groundRise(x,z)+.028+.073*drop;
  const t=clamp((d-3.4)/11);
  return [x,y+(.104-y)*t*t*(3-2*t),z-d];
}
function pavement({k}){
  const b=k.deck;
  let along=0;
  for(let j=1;j<gardenKerb.length;j++){
    const a=gardenKerb[j-1],z=gardenKerb[j],n=Math.ceil(len(a,z)/1.43);
    for(let i=0;i<n;i++){
      const m=mix(a,z,i/n),q=mix(a,z,(i+1)/n),start=along;
      along+=len(m,q);
      if(m[0]>=231.74&&q[0]<=238.34)continue;
      function strip(l,h,col,rise=0){
        const at=(p,d)=>{const v=edge(p,d);v[1]+=rise;return v;};
        b.quad(at(m,l),at(q,l),at(q,h),at(m,h),col,
          [[start/4,l/4],[along/4,l/4],[along/4,h/4],[start/4,h/4]]);
      }
      const A=edge(m,0),B=edge(q,0);
      k.solid.quad(pt(m,-.24),pt(q,-.24),B,A,shadow);
      strip(0,.305,trim);
      strip(.305,2.01,stone);
      strip(2.01,2.28,guide);
      strip(2.28,3.44,stone);
      for(let v=3.44;v<15;v+=2)strip(v,v+2,stone);
      if(m[0]<165)strip(15.44,32,stone);
      for(let d of [2.061,2.152,2.235])strip(d-.016,d+.016,trim,.009);
    }
  }
}

// OSM w40784707 and w803292726 diverge past the course finish. Their
// independently mitred edges leave a gap up to 2 m wide. Continue the
// surface between them, following the grade on both sides of the seam.
function divider(k){
  const side=(points,width)=>{
    const line=joinedEdges(points,width).map(e=>e.left).sort((a,b)=>a[0]-b[0]);
    return x=>{
      const i=Math.max(1,line.findIndex(p=>p[0]>=x)),[a,b]=line.slice(i-1,i+1);
      return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
    };
  };
  const north=side([[345.3,-1181.4],[293.4,-1187.5],[235.1,-1192.9],[196.1,-1183.3]],9);
  const south=side([[226.9,-1181.6],[236.5,-1183.1],[248.9,-1182.9],[325.7,-1172.3]],8.7);
  const datum=(x,z,h)=>[x,streetDatum+groundRise(x,z)+h,z];
  function cross(x,t,h){
    const n=north(x)-.18,s=south(x)+.18;
    return datum(x,n+t*(s-n),h);
  }
  for(let i=0;i<164;i++){
    const x=224.5+i*.5,u=x+.5;
    k.deck.quad(cross(x,0,-.018),cross(x,1,-.018),cross(u,1,-.018),cross(u,0,-.018),
      linear(0x565653),[[0,0],[1,0],[1,.1],[0,.1]]);
    if(x<240||x>299)continue;
    for(const t of [.37,.63]){
      const at=(s,d)=>{const p=cross(s,t,.01);p[2]+=d;return p;};
      k.solid.quad(at(x,-.049),at(x,.049),at(u,.049),at(u,-.049),linear(0xe3bb5b));
    }
  }
}

export function huayuanNorth(ctx){
  const {k,plants}=ctx;
  pavement(ctx);divider(k);
  const bus=axis(...gardenStop,1,.093);
  busBoard(k,{at:bus},17);
  roadName(k,[286.44,-1196.25],[291.14,-1195.82],12);
  // The waiting strip follows the tangent of the kerb. Keep the tactile
  // line open behind each waiting bench and by the crossing.
  for(const [a,b] of [[-15.7,-9.45],[8.94,16.51]]){
    const rim=bus.rect(a,-2.59,b,-1.48);
    k.block(rim,.09,.34,0x79766b);
    k.beam(bus(a,-1.48),bus(b,-1.48),.398,.19,.08,0xc8bead);
    for(let s=a+.21;s<b;s+=.53){
      plants.leaf(bus(s,-2),.66,.57,.37,0x4c642f);
      plants.bloom(bus(s,-1.7),.94,.109,0xe26c67);
    }
  }
  const f=frame([285.4,-1196.91],[294.5,-1195.98]);
  for(let s=0;s<=9;s+=1.48){
    const a=f(s,1.31);
    k.tube(a,a,.16,.91,.087,0x525554);
    k.tube(a,a,.84,.901,.098,0xd9ddd0);
  }
}
