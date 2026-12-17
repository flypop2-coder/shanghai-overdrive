import { flat } from './city-geometry.js';
import { edges, gap, lerp, pigment, rect, polygon, wall, wood, dark, red } from './yuyuan-architecture.js';

// Looking south from the centre of Nine Turn Bridge. The two corner towers
// flank the front hall. The rear tea room projects towards the opposite bank.
export function teahouse(kit,plinth){
  const {floor,walls,trim,furniture,box,beam,lamp,bulb,sign,curtain,elevation,hip,canopy,finial}=kit;
  const X=-.425;
  // OSM pier 879207724 shares the base outline with way 228035340.
  // Only the hall floor and bridge carry pedestrians. The lower cap is
  // stonework, with a dark wet course just above the normal waterline.
  flat(trim,plinth,.15,pigment(0x8d897d));
  edges(plinth,(a,b)=>{
    beam(a,b,-.57,-.57,.13,.53,0x605e53);
    kit.curtain(a,b,-.045,.19,0x655d52);
    const n=Math.ceil(gap(a,b)/1.1);
    for(let j=0;j<n;j++)beam(lerp(a,b,(j+.01)/n),lerp(a,b,(j+.99)/n),
      -.044,-.044,.19,.207,[0x989385,0xa59d8a,0x9b9689][j%3]);
  });
  const pier=(x,z)=>{
    box(x,z,-.62,.27,.27,1.07,0xbfb7a8);
    box(x,z,.05,.43,.43,.23,0xc6bca9);
  };
  function hall(ring,open){
    flat(floor,ring,.452,pigment(0xb59c7c));
    flat(trim,ring,3.345,pigment(0xefe4ca));
    flat(trim,ring,7.36,pigment(dark));
    edges(ring,(a,b,i)=>{
      const opening=open(i);
      beam(a,b,.18,.18,.22,.26,wall);
      pier(...a);
      if(opening!==true){
        const draw=(l,r)=>{
          elevation(l,r,.45,3.36,{screen:true});
          // Keep the opening clear even at shoulder height.
          curtain(l,r,.45,3.36,wood,walls);
        };
        if(!opening)draw(a,b);
        else{
          const [l,r]=opening;
          draw(a,l);draw(r,b);
          for(const p of [l,r])box(...p,.45,.22,.22,3.4,wood);
        }
      }
      if(opening!==true)elevation(a,b,3.84,3.52,{screen:true});
    });
  }
  // The centre bay opens directly to the bridge. Side galleries adjoin the
  // octagons along an open chord, without collision planes inside the room.
  hall(rect(X,6.25,8,7.42),i=>i===0?[[X-1.32,2.54],[X+1.32,2.54]]:
    i===2?[[X+3.18,9.96],[X-3.18,9.96]]:true);
  hall(rect(X,13.19,6.36,6.46),i=>i===0);
  for(const side of [-1,1]){
    const x=X+side*4.57,z=6.23;
    const ring=polygon(x,z,2.54);
    hall(ring,i=>side===1?i>=2&&i<=4:i===0||i>5);
    for(const [a,b] of [[2.54,3.89],[8.57,9.96]]){
      const l=[X+4*side,a],r=[X+4*side,b];
      elevation(l,r,.45,3.4);curtain(l,r,.45,3.4,wood,walls);
    }
    for(const [r,y,rise,lift] of [[3.03,3.66,.7,.34],[3.65,7.24,2.98,.87]]){
      const outer=polygon(x,z,r);
      canopy(outer,outer.map(v=>rise<1?[x+(v[0]-x)*.72,z+(v[1]-z)*.72]:[x,z]),y,rise,lift,true);
    }
    finial(x,z,10.22,.23);
  }
  const rim=rect(X,6.25,10.1,9.38);
  canopy(rim,rect(X,6.25,7.86,7.3),3.56,.8,.78,true);
  hip(X,6.25,10.44,10.1,7.21,4.64,1.35,true,0);
  finial(X,6.25,11.85,.31);
  hip(X,13.19,8.13,8.26,7.22,2.6,1.04,true,4.2);
  for(const x of [X-2.58,X-1.47,X+1.47,X+2.58]){
    box(x,2.39,.41,.21,.23,3.04,wood);
    box(x,2.39,.445,.26,.26,.23,0xbeb1a0);
    box(x,2.39,3.22,.47,.38,.13,red);
  }
  beam([X-4.12,2.36],[X+4.12,2.36],3.19,3.19,.31,.32,wood);
  sign([X-1.15,2.12],[X+1.15,2.12],2.87,.59,0);
  for(const dir of [-1,1]){
    const x=X+dir*1.31;
    const leaf=[x-dir*.225,1.69];
    elevation([x,2.52],leaf,.45,2.46,{bays:1,screen:true});
    curtain([x,2.52],leaf,.45,2.46,wood,walls);
    bulb(x-dir*.23,1.83,1.56,.055,.09,0xcd9e4c,trim);
    const l=X+dir*3.43;
    box(l,2.08,.445,.82,.7,.42,0x88745a,furniture);
    box(l,2.08,.81,.91,.78,.09,0xb6ac93);
    box(l,2.08,.91,.091,.11,.7,0x614432);
    for(let j=0;j<4;j++)bulb(l+Math.cos(j*4)*.24,2.08,1.08+j*.16,.38,.34,0x446132,trim);
  }
  sign([X-2.03,2.09],[X-1.72,2.09],2.99,.21,10);
  teaHall(kit);
}

function teaHall({box,sign,bulb,trim,furniture,lanterns}){
  for(const x of [-3.25,3.15])for(const z of [4.1,7.7,11.45,14.8]){
    box(x,z,3.05,.032,.032,.79,0x47372e);
    bulb(x,z,2.86,.21,.39,0xffdc94);
  }
  for(const x of [-4.21,-2.62,1.76,3.35])box(x,6.21,3.17,.13,7.47,.21,dark);
  for(const z of [3.22,6.51,9.79])box(-.425,z,3.19,7.97,.13,.16,dark);
  const x=-.425,z=5.65;
  box(x,z,2.89,.048,.048,.46,0x775031);
  bulb(x,z,2.42,.34,.52,0xffcf5d,lanterns,8);
  for(let j=0;j<8;j++){
    const u=x+.302*Math.cos(j*Math.PI*.25),v=z+.302*Math.sin(j*Math.PI*.25);
    box(u,v,2.41,.034,.034,.53,0x562c1a);
    if(j%2===0)box(u,v,2.28,.039,.039,.17,red);
  }
  for(const h of [2.42,2.68,2.88])box(x,z,h,.61,.61,.047,0x623e27);
  box(-.42,14.3,.455,4.7,.86,1.02,wood,furniture);
  box(-.42,14.3,1.45,4.84,1.02,.11,0x806045);
  box(-.42,15.89,.47,5.69,.52,3.27,dark);
  for(let i=0;i<4;i++){
    box(-.42,15.51,1.6+i*.42,5.7,.36,.06,0x965935);
    for(let j=0;j<15;j++){
      const x=-2.93+j*.36;
      bulb(x,15.51,1.66+i*.42,.114,.249,j%2?0xc1c9af:0xc07b40,trim,7);
      box(x,15.51,1.9+i*.42,.14,.14,.04,0xcdac66);
    }
  }
  sign([-1.78,13.8],[.94,13.8],2.81,.69,1);
  for(const [x,z] of [[-5,6.19],[4.14,6.19],[-2.72,8.7],[1.84,8.7],[-2.37,12],[1.47,12]]){
    box(x,z,.45,.18,.18,.72,dark,furniture);
    box(x,z,1.17,1.27,.87,.082,0x8b4d31,furniture);
    for(const s of [-1,1]){
      const Z=z+.74*s;
      box(x,Z,.87,.47,.46,.081,wood,furniture);
      box(x,Z+s*.2,.91,.48,.079,.5,wood,furniture);
      for(const i of [-1,1])box(x+i*.18,Z+s*.15,.45,.057,.35,.445,dark);
      bulb(x+.35*s,z,1.26,.058,.076,0xf0e4c8,trim);
    }
    box(x,z,1.255,.46,.32,.03,0x342a24);
    bulb(x,z,1.28,.11,.13,0x8c4e32,trim);
    box(x,z,1.403,.12,.112,.04,0x834328);
  }
}
