import {play as f} from './playground-site.js';
import {apronBeds} from './magnolia-apron.js';
import {seatRun} from './magnolia-forecourt.js';
import {edges,frame,len} from './pujiang-detail.js';

// In the gate 2 coordinate frame, with the line of bikes running parallel
// to East Changzhi and the two internal islands turned toward the street.
// The stepped edge and long white return seats are visible from above.
// Exact seat gaps, canopy heights, bike positions and colours are inferred.
export const squareBeds=[
  f.path([[-89.13,-4.39],[-74.406,-4.053],[-73.731,-.314],[-75.482,-1.028],
    [-77.456,.052],[-81.489,-1.613],[-82.909,-.754],[-88.682,-2.818]]),
  f.path([[-74.106,-4.082],[-60.239,-3.837],[-59.636,-.393],[-65.559,-1.671],
    [-70.483,1.363],[-73.493,.181]]),
  f.path([[-59.934,-3.839],[-44.295,-3.41],[-44.338,-1.689],[-50.142,-.277],
    [-55.319,-2.095],[-59.401,-.594]]),
  f.path([[-72.29,15.389],[-62.794,18.841],[-63.479,20.612],[-73.203,17.297]]),
  f.path([[-60.173,22.187],[-58.862,22.558],[-59.512,25.323],[-61.135,24.601]]),
];
export const squareTrees=[
  [-86.421,-3.741,3.951],[-80.685,-3.145,4.694],[-76.361,-2.529,4.561],
  [-72.045,-1.831,4.773],[-66.783,-2.415,4.267],[-61.511,-2.537,4.179],
  [-56.026,-2.873,4.257],[-51.39,-2.48,4.761],[-46.288,-2.537,4.024],
  [-70.647,17.036,3.258],[-64.181,19.159,3.479],[-60.107,23.436,3.026],
].map(([x,d,h])=>[...f(x,d),h,h*.887]);
const toStreet=f(0,-1),angle=Math.atan2(toStreet[1]-f(0,0)[1],toStreet[0]-f(0,0)[0]);
const parking=[[-101.129,-4.012,11],[-43.123,-2.754,7]];
export const squareCycles=parking.flatMap(([x,d,n],group)=>Array.from({length:n},(_,i)=>{
  const t=Math.sin(i*86.41+group*.97),g=Math.cos(i*19.29);
  return [...f(x+i*.893+.052*t,d+.185*g+.044*i),angle+.109*t,.153,
    group?(i%3===1?1:0):(i%5<3?0:i%2+1),group];
}));

function racks({k,walls}){
  for(const [group,[x,d,n]]of parking.entries()){
    const end=(n-1)*.893;
    const path=(s,v)=>f(x+s,d+v+s*.049);
    const ring=(w,l)=>[path(-w,-l),path(end+w,-l),path(end+w,l),path(-w,l)];
    edges(ring(.631,1.27),(a,b)=>k.beam(a,b,.154,.076,.018,0xe9eadc));
    walls.push({ring:ring(.33,.861),base:.14,height:group?1.338:1.116});
    if(group){
      for(let i=0;i<=n;i++){
        const u=i*.893-.446;
        k.beam(path(u,-1.161),path(u,1.128),.156,.044,.018,0xece5b3);
      }
      continue;
    }
    for(let i=0;i<=n;i++){
      if(i%2&&i!==n)continue;
      const x=i*.893-.446,a=path(x,-.806),b=path(x,.719);
      k.tube(a,a,.142,.933,.032,0x686f74,k.solid,5);
      k.tube(b,b,.142,.933,.032,0x686f74,k.solid,5);
      k.tube(a,b,.933,.933,.034,0xb2b3ac,k.solid,5);
      k.tube(a,a,.721,.834,.036,0xf1e399,k.lights,5);
    }
  }
}
function seatedEdge(ctx,bed,indices){
  for(const i of indices){
    const a=bed[i],b=bed[(i+1)%bed.length];
    const f=frame(a,b),l=len(a,b),n=Math.ceil(l/3.39),w=l/n;
    if(l<1.14)continue;
    for(let j=0;j<n;j++)seatRun(ctx,f(w*j+.214,-.461),f(w*(j+1)-.211,-.461));
  }
}
function paving({k}){
  // The broad bands lead into the arcade. Stop them at the stairs
  // and keep the tactile strip clear of the two ground floor fronts.
  for(let i=0;i<21;i++){
    const x=-113.7+i*3.376,w=i%4===0?.254:.083;
    k.beam(f(x,3.416),f(x-.133,9.672),.156,w,.012,0x8c8b84);
    if(i>6&&i<18)k.beam(f(x-.133,9.672),f(x-.317,17.554),.156,w,.012,0x898985);
  }
  const drain=(a,b)=>{
    const t=frame(f(...a),f(...b)),l=t.lengthM;
    k.beam(t(0),t(l),.156,.151,.018,0x898884);
    for(let i=0;i<3;i++)k.beam(t(.01,.049*(i-1)),t(l-.01,.049*(i-1)),.163,.017,.017,0x4d504f);
    for(let j=1;j<l;j+=1.266)k.beam(t(j,-.097),t(j,.097),.175,.023,.01,0x95938b);
  };
  drain([-115.832,3.543],[-42.441,3.246]);
  drain([-37.808,9.317],[-22.253,9.619]);
  for(let n=0;n<6;n++){
    const a=f(-88.317+9.416*n,3.24);
    k.tube(a,a,.151,.176,.207,0x66635d,k.solid,12);
    k.tube(a,a,.175,.183,.137,0xffe5af,k.lights,10);
  }
}
export function northSquare(ctx){
  paving(ctx);apronBeds(ctx,squareBeds);racks(ctx);
  for(const [j,segments]of [[0,[3,4,5,6]],[1,[2,3,4]],[2,[2,3,4]],[3,[0,2]]])
    seatedEdge(ctx,squareBeds[j],segments);
}
