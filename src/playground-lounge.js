import {circle,edges,len,mix} from './pujiang-detail.js';
import {play as f,gardenLevel,loungeLevel,club} from './playground-site.js';
import {cafeSet} from './playground-terrace.js';

const {west:W,east:E,north:N,south:S}=club;
const wallY=gardenLevel-.012,y=gardenLevel+.029,roof=loungeLevel-.412;
const cream=0xfadfb6,black=0x27272b,metal=0x727478;
function window(ctx,a,b,fill=false){
  const {k,wall,guard,lamp}=ctx,L=len(a,b);
  wall(a,b,wallY-.032,roof-wallY);
  if(fill){
    k.face(k.solid,a,b,wallY,roof-wallY,0x484247);
    return;
  }
  k.beam(a,b,wallY,.173,.714,0x2c3033);
  k.beam(a,b,roof-.819,.222,.831,0x252a31);
  k.beam(a,b,wallY+.712,.151,.066,metal);
  k.tube(a,b,roof-.81,roof-.81,.104,0xfbe8ac,lamp);
  k.face(guard,a,b,wallY+.736,roof-wallY-1.544,0x526278);
  const n=Math.ceil(L/1.596);
  for(let i=0;i<=n;i++){
    const p=mix(a,b,i/n);
    k.tube(p,p,wallY,roof,.059,black,k.solid,4);
  }
}
function bar({k,lamp,wall},s,d,width,depth,h){
  const l=s-width*.5,r=l+width,front=d+depth*.5,back=front-depth;
  const frame=f.rect(l,back,r,front);
  edges(frame,(a,b)=>wall(a,b,y-.04,h+.04));
  k.block(frame,y,h-.034,0x9c795c);
  k.block(f.rect(l-.108,back-.099,r+.097,front+.112),y+h-.065,.106,metal);
  k.beam(f(l,front),f(r,front),y+.05,.147,.136,metal);
  const n=Math.round(width/.134);
  for(let j=0;j<n;j++){
    const a=l+j*width/n,b=l+(j+1)*width/n;
    for(let i=0;i<5;i++)
      k.face(k.solid,f(a,front+.012),f(b-.009,front+.012),y+.197+.166*i,.158,
        [0xe6bd8e,0xd5b381,0xe0b684,0xdfb17e][(i*17+j*3)%4]);
  }
  k.tube(f(l,front+.056),f(r,front+.056),y+h-.093,y+h-.093,.029,cream,lamp);
}
function stool({k,wall},x,d,color){
  const p=f(x,d);
  k.tube(p,p,y,y+.711,.051,metal);
  k.block(circle(p,.19,10),y,.051,metal);
  k.block(circle(p,.199,10),y+.589,.044,metal);
  k.block(circle(p,.237,14),y+.628,.147,color);
  k.tube(f(x-.16,d+.147),f(x+.16,d+.147),y+.286,y+.286,.021,metal,k.solid,5);
  k.tube(p,f(x,d+.147),y+.286,y+.286,.026,metal);
  wall(f(x-.173,d),f(x+.173,d),y-.08,.829);
}
function rings({k,lamp},s,d){
  const shell=(r,h)=>{
    const rim=circle(f(s,d),r,24);
    edges(rim,(a,b,j)=>{
      if(j%6===0)k.tube(a,a,h,roof,.009,metal,k.solid,4);
      k.tube(a,b,h+.015,h+.015,.044,0x5e5752,k.solid,4);
      k.tube(a,b,h-.027,h-.027,.036,0xffd89a,lamp,5);
    });
  };
  shell(.82,y+2.918);shell(.53,y+2.529);
}
function fixtures(ctx){
  const {k,lamp,paint,sportStart}=ctx;
  bar(ctx,-22.138,73.552,6.132,1.541,1.073);
  for(let i=0;i<6;i++)stool(ctx,-24.474+i*.949,74.94,black);
  bar(ctx,-22.148,N+.481,6.824,.833,1.066);
  for(const h of [1.187,1.892,2.597]){
    const z=N+.15;
    k.beam(f(-25.663,z),f(-18.742,z),y+h,.336,.064,0x664e40);
    k.tube(f(-25.638,z+.081),f(-18.771,z+.081),y+h+.07,y+h+.07,.024,0xffac5e,lamp);
    for(let i=0;i<15;i++){
      const x=-25.123+.426*i;
      if(i>=5&&i<=9)continue;
      const p=f(x,z+.042);
      k.tube(p,p,y+h+.047,y+h+.323,.076,[0x86935a,0xa2442e,0x3b6562,0xe2a05d][i%4]);
      k.tube(p,p,y+h+.309,y+h+.463,.037,0xb3b099,k.solid,4);
    }
  }
  k.sign(f(-23.287,N+.116),f(-20.945,N+.116),y+1.407,.31,sportStart+3);
  const desk=f.rect(-28.744,70.3,-28.204,77.398);
  k.block(desk,y,1.019,0x654735);
  k.block(desk,y+1.006,.058,metal);
  for(let i=0;i<7;i++)stool(ctx,-27.793,70.946+.923*i,0x873737);
  for(let i=0;i<5;i++){
    k.face(paint,f(W+.144,71.637+i*1.221),f(W+.144,70.468+i*1.221),y+1.537,1.277,0x29416e);
    k.sign(f(W+.166,71.581+i*1.221),f(W+.166,70.497+i*1.221),y+1.591,1.118,ctx.artStart+i%3);
  }
  for(const a of [-24.112,-20.045])rings(ctx,a,73.529);
  for(let i=0;i<5;i++){
    const z=N+1.193+2.131*i;
    k.beam(f(W,z),f(E,z),roof-.329,.215,.324,0xb6a486);
    k.tube(f(-17.805,z),f(-16.488,z),roof-.344,roof-.344,.04,0xffdaad,lamp);
    k.tube(f(-27.943,z),f(-26.237,z),roof-.344,roof-.344,.04,cream,lamp);
  }
  for(const x of [-26.63,-22.845,-18.72])
    cafeSet(ctx,x,78.65,y,3,false,.62);
  cafeSet(ctx,-16.78,71.714,y,3,false,.048);
}
export function playersLounge(ctx){
  const {k,lamp,wall,sportStart}=ctx;
  const room=f.rect(W,N,E,S);
  k.floor(room,y-.002,0xd5ccbd,k.deck);
  k.floor(room,roof-.063,0x796759,k.solid);
  for(let i=0;i<24;i++)for(let j=0;j<18;j++){
    const w=(E-W)/24,d=(S-N)/18,x=W+i*w,z=N+j*d;
    const colors=[0x846c54,0xdfcdb3,0xe8dac6,0x514540,0xbf9274,0xe7d2b6];
    k.floor(f.rect(x,z,x+w-.008,z+d-.009),y+.003,colors[(i*37+j*59+i*j*7)%6],k.solid);
  }
  window(ctx,f(W,N),f(E,N),true);
  window(ctx,f(W,S),f(W,N));
  window(ctx,f(E,N),f(E,73.711));
  window(ctx,f(E,76.558),f(E,S));
  window(ctx,f(E,S),f(-24.208,S));
  window(ctx,f(-26.224,S),f(W,S));
  for(const [x,z]of [[W,N],[E,N],[E,S],[W,S],[E,73.693],[E,76.574],[-24.208,S],[-26.224,S]]){
    const p=f(x,z);
    k.tube(p,p,wallY,roof+.01,.177,cream,k.solid,5);
    wall(f(x-.103,z),f(x+.103,z),wallY,roof-wallY);
  }
  k.beam(f(E,73.555),f(E,76.677),roof-1.161,.266,1.169,black);
  k.sign(f(E+.147,76.45),f(E+.147,73.83),roof-.647,.318,sportStart+3);
  k.beam(f(-26.41,S),f(-24.026,S),roof-1.073,.272,1.099,black);
  k.tube(f(E+.155,73.709),f(E+.155,76.559),roof-1.093,roof-1.093,.039,cream,lamp);
  k.tube(f(-26.28,S+.138),f(-24.251,S+.138),roof-.984,roof-.984,.036,cream,lamp);
  fixtures(ctx);
}
