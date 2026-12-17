import {linear} from './city-geometry.js';
import {pt} from './pujiang-detail.js';

// Shallow bas-relief. The subjects survive in the restoration photos.
// Their assignment to individual bays and the smaller cuts are inferred.
const symbols=[
  // Drafting compass
  [[-.28,-.18],[0,.21],[.28,-.18]], [[-.19,-.04],[.19,-.04]],
  // Balance
  [[0,.22],[0,-.21]], [[-.125,-.21],[.125,-.21]], [[-.25,.14],[.25,.14]],
  [[-.23,.14],[-.32,-.09],[-.12,-.09],[-.23,.14]], [[.23,.14],[.32,-.09],[.12,-.09],[.23,.14]],
  // Chemical flask
  [[-.116,.225],[.116,.225]], [[-.073,.224],[-.073,.065],[-.239,-.176],[.239,-.176],[.073,.065],[.073,.224]],
  [[-.169,-.072],[.155,-.072]],
  // Open folio
  [[-.273,.196],[0,.102],[.273,.196],[.273,-.124],[0,-.214],[-.273,-.124],[-.273,.196]],
  [[0,.102],[0,-.214]],
];
const cuts=[0,2,7,10,12];
export function crest({k,ls},f,x,y,index){
  const place=(u,d=.207)=>f(x+u,d),stone=ls.stone;
  const shield=[[-.407,.401],[-.407,-.086],[-.33,-.239],[-.21,-.32],[0,-.401],
    [.21,-.32],[.33,-.239],[.407,-.086],[.407,.401]];
  k.face(stone,place(-.58,.107),place(.58,.107),y-.55,1.12,0xb6a993);
  k.face(stone,place(-.532,.128),place(.532,.128),y-.51,1.036,0xd8cab3);
  for(let i=0;i<shield.length;i++){
    const [a,h]=shield[i],[b,H]=shield[(i+1)%shield.length];
    const l=pt(place(a),y+h),r=pt(place(b),y+H);
    stone.quad(l,r,pt(place(b,.126),y+H),pt(place(a,.126),y+h),linear(0x937f68));
    stone.tri(l,r,pt(place(0),y),linear(0xe9ddc7));
  }
  const draw=path=>{
    for(let i=1;i<path.length;i++){
      const [u,h]=path[i-1],[v,H]=path[i];
      k.tube(place(u,.237),place(v,.237),y+h,y+H,.027,0x9e8669,stone,4);
    }
  };
  if(index===4){
    const rosette=(teeth,w)=>draw(Array.from({length:teeth*2+1},(_,j)=>{
      const a=Math.PI*j/teeth,r=w*(j%2?.719:1);
      return [r*Math.sin(a),r*Math.cos(a)];
    }));
    rosette(10,.27);rosette(4,.104);
  }else for(let i=cuts[index];i<cuts[index+1];i++)draw(symbols[i]);
}
