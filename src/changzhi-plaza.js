import {lion as at} from './changzhi-site.js';
import {edges,frame} from './pujiang-detail.js';

const treePockets=[
  [-128.5,-3.49,-118.27,5.62],[-111.55,-3.42,-92.4,5.34],[-80.22,-3.11,-73.92,5.71],
  [-60.03,-2.48,-56.17,4.48],[-38.88,-3.12,-32.66,3.95],[-26.07,-2.77,-20.39,4.91],
  [-145.3,-35.3,-141.89,-19.71],[-81.21,-67.72,-66.41,-63.82],
  [-50,-69.91,-34.1,-64.82],[-32.21,-72.4,-12.09,-66.29],[-11,-72.89,4.11,-65.38],
  [11.6,-22.21,16.31,-16.4],
];
export const lionTrees=treePockets.flatMap(([x,z,u,v],j)=>{
  const horizontal=u-x>v-z;
  const count=Math.max(1,Math.round(Math.max(u-x,v-z)/5.49));
  return Array.from({length:count},(_,i)=>{
    const t=(i+.5)/count,h=6.47+1.67*Math.cos(82.24*j+4.82*i);
    const p=at(horizontal?x+t*(u-x):(x+u)*.5,horizontal?(z+v)*.5:z+t*(v-z));
    return [...p,h,4.06+.18*h];
  });
});

function beds({k,plants,walls}){
  for(const [i,[s,d,t,v]]of treePockets.entries()){
    const ring=at.rect(s,d,t,v);
    k.block(ring,.118,.26,0x8b8881);
    k.floor(at.rect(s+.132,d+.132,t-.132,v-.132),.382,0x506333,k.foliage);
    for(let x=s+.76;x<t-.31;x+=1.41){
      for(let z=d+.76;z<v-.32;z+=1.31){
        const y=.496+plants.rand()*.1;
        plants.leaf(at(x,z),y,.961,.39,[0x52682d,0x42643b,0x78873d][(i+Math.floor(x-s))%3]);
        if(plants.rand()<.32)plants.bloom(at(x+.166,z),y+.344,.112,0xe4b4a2);
      }
    }
    walls.push({ring,base:.141,height:.762});
    if(i>5)continue;
    const a=at(s,v+.01),b=at(t,v+.01);
    k.beam(a,b,.365,.183,.074,0xb3ab98);
    k.face(k.lights,at(s,v+.111),at(t,v+.111),.279,.038,0xffcc84);
    if(i===1||i===0){
      const x=(s+t)*.5;
      k.bench(at(x-1.44,v+.372),at(x+1.44,v+.372),.17);
      walls.push({ring:at.rect(x-1.41,v+.031,x+1.41,v+.682),base:.146,height:.91});
    }
  }
}

// Linear brass inlays pick out the paths from the gate to the four deep
// bays. Keep the luminous strip flush with the stone during daylight.
function granite({k}){
  k.floor(at.path([[-144,-12.06],[-65,-12.06],[-35,-17.32],[-13.8,-17.32],[-13.8,-11.68],
    [-17.42,-11.68],[-17.42,2.08],[-13.32,5.97],[-4.16,5.97],[-4.16,7.31],[-144,7.31]]),.174,0xb6b4b3);
  for(let i=0;i<33;i++){
    const x=-139.21+i*3.66;
    const a=x< -67?-11.45:Math.max(-16.42,-11.98-(x+67)*.164);
    k.floor(at.rect(x,a,x+.81,7.268),.177,i%2?0x998f89:0xa4a0a1,k.deck);
    if(i%2===0&&x< -75)k.floor(at.rect(x+.86,-10.12,x+1.12,-4.38),.179,0xa29d97);
  }
  for(const s of [-68.16,-63.71,-59.44,-54.51,-50.78,-45.92,-41.76,-37.11]){
    for(let i=0;i<3;i++){
      const d=-10.16+5.36*i,sign=(s+51)*.0128;
      if(i===2&&(s< -63||Math.abs(s+59)<1.5||s> -39))continue;
      const f=frame(at(s,d),at(s+sign*6,d+6));
      k.beam(f(.12),f(2.26),.176,.124,.011,0x615045);
      k.face(k.lights,f(.18),f(2.2),.19,.016,0xffc278);
      k.floor([f(.19,-.027),f(2.19,-.027),f(2.19,.027),f(.19,.027)],.188,0xffcc7e,k.lights);
    }
  }
  for(const s of [-135,-116.08,-84.23,-62.04,-31.31]){
    const p=at(s,2.64);
    k.tube(p,p,.167,4.013,.063,0x312a24);
    k.tube(p,p,.164,.63,.107,0x433d38);
    k.beam(at(s-.459,2.64),at(s+.459,2.64),3.843,.114,.121,0x383836);
    for(const v of [-.36,.36]){
      const a=at(s+v,2.64);
      k.tube(a,a,3.721,3.921,.105,0x272726);
      k.tube(a,a,3.694,3.724,.082,0xffecb3,k.lights);
    }
  }
}

const bays=[[-107.8,7.54,10],[-91.7,7.68,6],[-72.6,7.78,7],[-55.13,7.86,5],[-27.39,8.36,5]];
export const parkedCycles=[];
for(const [i,[s,d,n]]of bays.entries()){
  for(let j=0;j<n;j++){
    const id=i*13+j,theta=.36+.12*Math.sin(id*37.2);
    const c=at(s+j*.737,d+.113*Math.sin(id*13.633));
    const axis=at(s+j*.737+theta,d-1);
    parkedCycles.push([...c,Math.atan2(axis[1]-c[1],axis[0]-c[0]),.172,id%7===2?1:id%8===6?2:0]);
  }
}
export function twinPlaza(ctx){
  const {k,walls}=ctx;
  granite(ctx);beds(ctx);
  for(const [x,z,n]of bays){
    const ring=at.rect(x-.38,z-1.07,x+n*.737+.021,z+1.07);
    edges(ring,(a,b)=>k.beam(a,b,.174,.056,.008,0xd7d3c1));
    walls.push({ring:at.rect(x-.25,z-.733,x+n*.737-.41,z+.733),base:.162,height:.904});
    const p=at(x-.418,z-.937);
    k.tube(p,p,.145,1.643,.028,0xabb3b1);
    k.beam(at(x-.694,z-.937),at(x+.096,z-.937),1.37,.041,.345,0x26765c);
    k.sign(at(x-.651,z-.907),at(x+.046,z-.907),1.474,.117,19);
  }
}
