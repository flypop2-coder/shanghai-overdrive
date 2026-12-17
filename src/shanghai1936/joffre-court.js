import {shell,plaque,close,landing} from './east-rooms.js';
import {sides,moving,brass,walnut,ivory,black,clock} from './fittings.js';

// The 56 x 13 metre cancha runs along the long axis of the building.
// https://sghexport.shobserver.com/html/baijiahao/2023/04/23/1011520.html
// Locations are in metres. The points on the front wall and the floor
// are explicit so that neither contact can disappear at a low frame rate.
const pi=Math.PI,coat=0xeee9dc,blue=0x193c61,red=0x992823,green=0x1c4c38,wall=0x427666;
const fronts=[1.739,9.356],spots=[2.11,10.028],flight=2.187;
const strike=i=>[fronts[i],1.557,spots[i]-.901];
function arc(a,b,t,T){
 const k=t/T;
 return [a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k+4.905*t*(T-t),a[2]+(b[2]-a[2])*k];
}
export function pelota(time){
 const j=Math.floor(time/flight)%2,t=time%flight;
 const bounce=[5.29+3.004*(1-2*j),.069,spots[1-j]-11.43];
 const front=[5.066+j*1.613,4.231+j*.346,-27.901];
 if(t<.779)return arc(strike(j),front,t,.779);
 if(t<1.726)return arc(front,bounce,t-.779,.947);
 return arc(bounce,strike(1-j),t-1.726,flight-1.726);
}
function player(h,j){
 const x=fronts[j]-.362,z=spots[j],belt=j?red:blue;
 const tone=0xbc8062;
 moving(h,x,.014,z,m=>{
  for(const s of sides){
   const a=.15*s;
   m.rod([a,.907,0],[a*1.34,.493,a],.122,coat,'paint',9,.101);
   m.rod([a*1.34,.504,a],[a*2.152,.11,a*2.11],.102,coat,'paint',9,.068);
   m.ball(a*2.152,.061,a*2.11-.052,.081,.062,.149,black);
  }
  m.cyl(0,1.181,0,.163,.581,coat,'paint',11,.221);
  m.cyl(0,.951,0,.181,.125,belt);
  m.ball(0,1.624,-.053,.13,.16,.133,tone);
  m.ball(0,1.712,-.041,.134,.107,.14,black);
  m.rod([-.153,1.389,-.013],[-.376,1.091,-.245],.055,tone);
  m.rod([-.376,1.091,-.245],[-.257,1.282,-.48],.047,tone);
 },(o,t)=>{o.rotation.z=Math.sin(t*2.35+j)*.061;});
 moving(h,x+.151,1.394,z,a=>{
  a.rod([0,0,0],[.193,-.133,-.213],.068,coat);
  a.rod([.193,-.133,-.213],[.211,.031,-.459],.055,tone);
  for(let i=0;i<9;i++){
   const p=(k,off)=>[.211+off,.033+.237*(1-Math.cos(k*.216)),-.452-k*.069];
   for(const s of sides)a.rod(p(i,.076*s),p(i+1,.076*s),.018,0xc18d52);
   a.rod(p(i,-.074),p(i,.074),.016,0xe7bb77);
  }
 },(o,t,dt,state)=>{
  const time=state.activity==='rally'?state.elapsed:t;
  const d=(time+j*flight+flight)%(flight*2)-flight;
  o.rotation.x=-.476*Math.cos(pi*d/flight)+.476+1.47*Math.sin(d*6.712)*Math.exp(-d*d*9);
 });
}
function bleachers(h){
 const b=h.box;
 for(let level=0;level<2;level++){
  const base=level*5.521;
  b(-8.083,base-.219,0,10.155,.424,55.792,walnut,'wood');
  for(let row=0;row<10;row++){
   const x=-4.922-row*.818,y=base+row*.262;
   b(x,base+row*.131-.031,0,.823,row*.262+.061,55.659,0x725544);
   for(let bank=0;bank<4;bank++){
    const Z=(bank-1.5)*13.72;
    for(let j=-12;j<=12;j++){
     const z=Z+.505*j;
     b(x,y+.463,z,.434,.125,.477,red,'velvet');
     b(x-.228,y+.727,z,.114,.653,.483,0x6b2d2a,'velvet');
     b(x,y+.211,z,.321,.392,.248,black);
    }
    if((row+bank+level)%5===0)h.actor((bank+row*2)%15,x,Z+.505*((row+bank)%7),pi/2,'audience',y);
   }
  }
  if(level){
   for(let k=-44;k<=44;k++)b(-3.212,base+.508,k*.621,.056,1.019,.055,black);
   for(const y of [.13,1.011])b(-3.212,base+y,0,.081,.09,55.237,brass,'metal');
  }
 }
 h.solid(-8.769,0,8.671,55.689);
}
export function auditorium(h){
 const upper=h.level===2,b=h.box;
 shell(h,13.42,30.692,13.918,0xddd5bf);
 h.title='回力球场 · '+(upper?'楼座':'场边');
 h.spawn={x:upper?-3.827:-2.223,z:23.18,heading:2.678};
 h.entry=h.spawn.z;h.pitch=upper?-.261:.108;
 if(upper){h.access=(x,z,r)=>x+r< -3.168&&x-r> -4.469&&Math.abs(z)<27.29;h.elevation=()=>5.521;}
 b(5.6,.006,0,13,.024,56,0x9a7561,'wood');
 b(5.6,6.034,-28.157,13.021,12.076,.313,green);
 b(5.6,5.713,28.179,13.06,11.426,.349,wall);
 b(12.234,6.001,0,.275,12.047,56.22,wall);
 h.solid(5.729,0,13.443,57.193);
 for(const y of [.941,10.887])b(5.59,y,-27.971,13.016,.097,.056,ivory);
 for(let i=1;i<=14;i++){
  const z=-28+i*4;
  b(12.063,.558,z,.031,1.092,.057,ivory);
  h.sign(12.045,1.566,z,.789,.595,String(i),ivory,green,-pi/2);
  if([4,7,10].includes(i))b(5.595,.027,z,13,.012,.071,ivory);
 }
 for(const s of sides)b(5.596+s*6.393,.024,0,.051,.014,56,ivory);
 for(let k=-7;k<=7;k++){
  const z=k*4;
  b(-.9,5.379,z,.069,10.743,.069,black);
  b(0,12.901,z,26.773,.377,.281,green);
  for(let i=-3;i<=3;i++)for(const s of sides)
   h.rod([i*3.537,12.767,z],[i*3.537+1.755*s,13.726,z],.048,green);
  for(const s of sides)b(s*6.638,12.594,z,3.448,.143,.487,ivory,'glow');
 }
 // Slim strands minimise occlusion from the first row.
 for(let i=-139;i<140;i++)b(-.899,5.357,.2*i,.008,10.714,.008,black);
 for(let i=1;i<54;i++)b(-.901,i*.2,0,.009,.009,56,black);
 bleachers(h);
 for(const j of [0,1])player(h,j);
 moving(h,0,0,0,k=>k.ball(0,0,0,.068,.068,.068,ivory,'glow',14),
  (o,t,dt,state)=>o.position.fromArray(pelota(state.activity==='rally'?state.elapsed:t)));
 plaque(h,5.641,12.668,-28.131,8.251,'A U D I T O R I U M',green);
 clock(h,5.634,9.528,27.765,1.036);
 if(upper){
  close(h,'balcony','俯瞰球场',-3.817,.2,'俯瞰前墙','从上层看前墙、侧墙和球场划线。',[-3.62,7.277,10.525],[5.426,2.457,-10.061],65);
  landing(h,'ring','回场边',-3.832,24.942,'下楼看球',1,-2.223,23.18,[-4,5.521,27.221],2.678);
 }else{
  close(h,'rally','看回合',-2.172,11.836,'看一回合回力球','球从弧形藤篮抛出，击中前墙，落地一次后由对手接回。比赛为游戏演绎。',[-.753,2.461,14.082],[4.114,1.908,1.822],78);
  close(h,'lines','场地线',-2.334,-12.924,'看界线和前墙','球场长五十六米，宽十三米。具体分线参照同类场地推绘。',[-.761,1.85,-11.564],[5.575,4.29,-26.273],63);
  close(h,'mesh','看台',-2.416,-.32,'回看两层看台','铁丝网把球场与观众隔开。上下层和分区排布均为推绘。',[-1.483,2.669,-7.036],[-7.411,4.216,-1.861],74);
  landing(h,'gallery','楼座',-2.972,26.499,'前往楼座',2,-3.827,23.18,[-4.129,2.27,27.441],2.678);
 }
}
