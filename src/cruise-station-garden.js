import {stationStairs} from './magnolia-station.js';
import {circle,edges,frame,len} from './pujiang-detail.js';
import {insideRing} from './acoustic-reflections.js';

// Gate 1. The stair looks west. Negative transverse offsets are on
// East Changzhi Road. Keep the fan from both pavement approaches clear.
const f=stationStairs[0].at;
export const stationBeds=[
  [[-4.051,-3.219],[-2.23,-9.87],[1.23,-10.57],[10.812,-10.84],[16.489,-9.483],
    [20.315,-8.618],[20.17,-3.954],[13.31,-3.573],[12.361,-3.199]],
  [[-17.86,-8.882],[-9.142,-9.478],[-9.125,-5.34],[-9.823,-3.852],[-16.94,-3.927]],
  [[-17.273,4.061],[-5.571,3.418],[4.957,3.238],[6.692,5.302],[1.466,8.297],
    [-11.668,9.966],[-16.712,7.557]],
  [[6.31,3.253],[12.441,3.26],[12.92,-2.764],[20.307,-3.267],[19.815,.978],
    [14.561,4.801],[10.18,6.035],[8.619,5.531]],
].map(f.path);

// Canopy dimensions and positions are fitted to leaf cover and the
// station photograph. These aren't a species or tree-by-tree inventory.
export const stationTrees=[
  [-1.89,-4.608,6.6,5.3],[3.811,-5.023,8.177,6.51],[10.158,-4.917,7.62,6.189],
  [.423,-8.605,7.54,6.84],[7.143,-8.77,8.86,6.82],[14.429,-7.323,7.28,6.641],
  [-10.914,-5.915,6.954,5.822],[-15.063,-7.34,6.232,5.518],
  [-14.524,5.651,6.251,6.276],[-8.262,5.962,8.454,7.07],[-2.368,5.095,7.285,6.82],
  [2.253,5.042,6.194,4.614],[10.471,4.549,7.641,6.118],[15.148,.739,7.23,6.121],
  [18.332,-1.21,6.35,5.341],
].map(([s,d,h,w])=>[...f(s,d),h,w]);

function margin(ring,[x,z]){
  let near=Infinity;
  edges(ring,([a,b],[c,d])=>{
    const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)));
    near=Math.min(near,Math.hypot(x-a-u*t,z-b-v*t));
  });
  return near;
}

function fence(k,a,b){
  const p=frame(a,b),l=len(a,b),runs=Math.ceil(l/1.89);
  const grey=0x737e83;
  for(let i=0;i<=runs;i++){
    const u=i*l/runs;
    k.beam(p(u-.024),p(u+.024),.154,.052,.661,grey);
    if(i===runs)continue;
    const v=(i+1)*l/runs,panels=Math.round((v-u)/.222);
    for(const h of [.273,.663])k.beam(p(u),p(v),h,.03,.033,grey);
    for(let j=0;j<panels;j++){
      const s=u+(v-u)*(j+.5)/panels;
      for(const d of [-.075,.075])k.beam(p(s+d-.009),p(s+d+.009),.252,.02,.474,grey);
      for(let n=0;n<4;n++){
        const t=n*Math.PI/4,r=(n+1)*Math.PI/4;
        k.tube(p(s+Math.cos(t)*.075),p(s+Math.cos(r)*.075),
          .72+Math.sin(t)*.087,.72+Math.sin(r)*.087,.011,grey,k.solid,4);
      }
    }
  }
}

export function gateGarden({k,plants,walls}){
  const colors=[0x354f30,0x476234,0x526c36,0x2d523b,0x58733e];
  for(const [i,ring]of stationBeds.entries()){
    k.block(ring,.132,.126,0x797c79);
    k.floor(ring,.26,0x53693f,k.foliage);
    walls.push({ring,base:.12,height:.65});
    const local=ring.map(p=>f.local(...p)),xs=local.map(p=>p[0]),zs=local.map(p=>p[1]);
    for(let x=Math.min(...xs)+.49;x<Math.max(...xs);x+=.941){
      for(let d=Math.min(...zs)+.36;d<Math.max(...zs);d+=.83){
        const p=f(x+plants.rand()*.205,d+plants.rand()*.203);
        if(!insideRing(ring,...p))continue;
        const room=margin(ring,p);
        if(room<.29)continue;
        const t=plants.rand(),h=(.19+.122*t)*Math.min(1,.55+room*.35);
        plants.leaf(p,.29+h*.57,Math.min(room*.946,.694+t*.231),h,colors[Math.floor(t*colors.length)]);
        if(t>.731)plants.bloom(p,.29+h*1.46,.076,0xe8d6dc);
      }
    }
    edges(ring,(a,b,j)=>{
      const n=Math.ceil(len(a,b)/.39);
      k.beam(a,b,.225,.096,.058,0xa8acab);
      if((i===0&&j===0)||(i===1&&j===1))fence(k,a,b);
      const rim=frame(a,b);
      const inside=insideRing(ring,...rim(rim.lengthM*.5,.15))?1:-1;
      for(let v=0;v<n;v++){
        const p=rim((v+.5)/n*rim.lengthM,inside*.321);
        plants.leaf(p,.307,.301,.133,0x405830);
        if(v%2===0)plants.leaf(rim((v+.5)/n*rim.lengthM,inside*.611),.363,.353,.186,0x567543);
      }
    });
  }
  fence(k,f(-4.011,-3.208),f(-.947,-3.208));
  // Pavers and the cover sit outside the two step noses and end
  // before the stair cut. No extra walkable plane over the stairwell.
  k.floor(f.rect(-10.33,-3.06,-5.342,3.1),.159,0x8c9091,k.deck);
  k.floor(f.rect(-8.792,-11.78,-4.876,-3.017),.16,0x8c9091,k.deck);
  const p=f(-6.804,1.122);
  k.floor(circle(p,.414,20),.162,0x99958e);
  k.floor(circle(p,.38,20),.164,0x565855);
  for(let j=-4;j<5;j++){
    const d=j*.074,x=Math.sqrt(.121-d*d);
    k.beam(f(-6.804-x,1.122+d),f(-6.804+x,1.122+d),.166,.032,.006,0x878880);
  }
}
