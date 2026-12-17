import { wall } from './yuyuan-architecture.js';

// The entrance at 279 Yuyuan Old Street is an enclosed brick-carved
// portal, with a single opening between the pale stepped compound walls.
export function gardenGate(kit){
  const {box,hip,sign,lamp,bulb,beam,trim,furniture}=kit;
  const centre=.71,z=-25.15;
  const pale=0xb3aa95,stone=0x887f6d,relief=0x615e53,base=0x494640;
  function block(u,v,y,w,d,h,col,batch=trim){
    box(centre+u,z+v,y,w,d,h,col,batch);
  }
  function carving(u,v,y,w,h,col){
    bulb(centre+u,z+v,y,w,h,col,trim,8);
  }
  for(const dir of [-1,1]){
    const end=dir>0?18.7:12.8;
    for(const [a,b,h] of [[1.51,5.65,4.16],[5.65,end,3.16]]){
      const u=dir*(a+b)/2;
      block(u,0,.02,b-a,.48,h,wall,furniture);
      block(u,0,.02,b-a,.55,.58,base);
      block(u,0,h-.17,b-a,.61,.24,stone);
      hip(centre+u,z,b-a+.17,1.11,h,.37,.09);
    }
    block(dir*1.54,.12,.08,.48,1.21,3.44,stone,furniture);
    block(dir*1.54,.12,.1,.59,1.29,.69,pale);
    for(const u of [1.37,1.7])block(dir*u,.75,.79,.059,.085,2.59,pale);
    block(dir*1.54,.747,.85,.23,.065,2.45,relief);
    // Open leaves return into the reveals.
    block(dir*1.259,-.53,.12,.095,1.67,3.21,base,furniture);
    for(let j=0;j<=10;j++)block(dir*1.254,-.52,.27+j*.292,.114,1.57,.026,stone);
    // Stone guardian, with a stepped plinth, forepaws, collar and curled mane.
    const X=dir*2.11;
    block(X,.82,.12,.66,.81,.64,stone,furniture);
    block(X,.82,.18,.71,.86,.09,pale);
    block(X,.82,.72,.73,.89,.1,pale);
    carving(X,.76,.8,.31,.73,pale);
    carving(X,.79,1.28,.255,.51,pale);
    carving(X,.82,1.41,.297,.13,relief);
    carving(X,.89,1.59,.33,.51,pale);
    carving(X,1.112,1.63,.217,.18,stone);
    carving(X,1.271,1.74,.091,.078,relief);
    carving(X,1.056,1.29,.069,.111,stone);
    for(const s of [-1,1]){
      carving(X+s*.19,1.04,.84,.091,.49,pale);
      carving(X+s*.19,1.157,.81,.115,.13,pale);
      carving(X+s*.122,1.176,1.83,.043,.077,base);
      carving(X+s*.141,1.149,1.89,.109,.074,pale);
    }
    for(let j=0;j<11;j++){
      const a=.76+j*.465;
      carving(X+.302*Math.sin(a),.866,1.756-.26*Math.cos(a),.082,.155,j%2?pale:stone);
    }
    for(let j=0;j<3;j++)block(dir*1.98,.41,3.65+j*.47,.14,.27,.086,stone);
  }
  block(0,.11,3.33,3.65,1.09,1.88,stone);
  for(const [h,w] of [[3.34,3.68],[3.68,4.02],[4.38,3.91],[4.58,3.89],[4.91,4.14],[5.07,4.51]]){
    block(0,.17,h,w,1.28,.092,pale);
    block(0,.13,h+.091,w-.13,1.19,.048,relief);
  }
  for(const h of [3.48,4.73]){
    for(let i=-15;i<=15;i++){
      const x=i*.111;
      block(x,.704,h+.027*Math.cos(i*2),.098,.092,.116,relief);
      block(x,.756,h+.041*Math.sin(i*1.8),.06,.062,.108,pale);
    }
  }
  for(const dir of [-1,1])for(const [x,w] of [[.8,.34],[1.405,.73]]){
    block(x*dir,.699,3.83,w,.12,.5,relief);
    for(let i=0;i<3;i++)for(let j=0;j<5;j++){
      block(x*dir+w*(j-2)*.16,.77,3.85+i*.138+Math.sin(i*21+j)*.036,w*.092,.064,.11,stone);
    }
  }
  sign([centre+.58,z+.773],[centre-.58,z+.773],3.82,.53,2);
  sign([centre+3.4,z+.29],[centre+2.96,z+.29],2.38,.29,9);
  block(3.32,.273,1.61,1.12,.06,.57,0xd1c6a8);
  for(let i=0;i<4;i++)block(3.32,.31,1.76+i*.079,.74-i*.063,.025,.019,relief);
  for(let j=-4;j<=4;j++){
    for(let i=0;i<4;i++){
      block(j*.475,.49+i*.096,5.12+.116*i,.112+i*.066,.63+.09*i,.118,i%2?pale:stone);
    }
  }
  hip(centre,z+.28,5.58,2.58,5.51,.92,.69,true,3.91);
  for(const dir of [-1,1]){
    for(let i=0;i<5;i++)carving(dir*(1.22+i*.108),.23,6.52+i*.059,.095,.234,stone);
    beam([centre+dir*1.52,z+.23],[centre+dir*1.91,z+.23],6.67,6.99,.135,.11,pale);
  }
  for(const x of [-2.68,-.93,.93,2.68])lamp(centre+x,z-2.58,3.25,.211);
  block(0,-2.58,3.28,6.27,.21,.21,0x5b2c21);
  for(const x of [-3,3])block(x,-2.58,.13,.2,.21,3.15,0x642822,furniture);
}
