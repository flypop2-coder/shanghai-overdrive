import {outline,plots} from './tower-sites.js';
import {passageCourts,passageWays,plazaLevel as high,concourse as low,mezzanine as mid,
  northPortal,rectangle} from './financial-passage.js';
import {frame,edges,circle} from './pujiang-detail.js';
import {column,panel,marker,flight,guard,metal,ice,slate,ivory,warm,ink} from './passage-kit.js';

function stoneBay(k,a,b,gap=false){
  const f=frame(a,b),L=f.lengthM;
  if(L<.01)return;
  const h=gap?low+4.41:low;
  k.face(k.stone,a,b,h,high-h,0xa59d92,2.8);
  k.face(k.walls,a,b,h,high-h,slate);
  for(let v=high-.38;v>h;v-=.407)k.beam(a,b,v,.094,.046,0x635f59);
  if(gap){
    k.beam(a,b,h-.13,.55,.21,ivory);
    k.face(k.lights,f(0,.24),f(L,.24),h-.128,.075,warm);
  }else for(let s=1.25;s<L-.45;s+=2.56)k.box(f(s),low,.045,.045,high-low,slate);
}
function wall(k,a,b,start,end){
  const f=frame(a,b);
  if(start==null)return stoneBay(k,a,b);
  stoneBay(k,a,f(start));stoneBay(k,f(start),f(end),true);stoneBay(k,f(end),b);
}
function court(k,c,index){
  const {at,l,r,depth:D,stairs:steps}=c;
  const rect=(u,v,s,t)=>[at(u,v),at(s,v),at(s,t),at(u,t)];
  k.floor(c.outline,low,0xb4afa4);
  const X=index?northPortal:363.52;
  wall(k,at(l,D),at(r,D),X-l-4.71,X-l+4.71);
  if(index)wall(k,at(l,0),at(r,0),X-l-4.42,X-l+4.42);
  else wall(k,at(l,0),at(r,0));
  if(!index)wall(k,at(l,0),at(l,D),5.87,11.13);
  else wall(k,at(l,0),at(l,D));
  wall(k,at(r,0),at(r,D));
  // Floor above the retained wall, split around the only street entrance.
  const U=r-2.18;
  for(let [a,b] of [[at(l,0),at(U-1.71,0)],[at(U+1.71,0),at(r,0)],
        [at(r,0),at(r,D)],[at(r,D),at(l,D)],[at(l,D),at(l,0)]])guard(k,a,b,high);
  k.floor(rect(l-.93,.033,r+.67,-3.69),high,ivory);
  k.floor(rect(l-.93,D-.01,r+.65,D+1.52),high-.012,ivory);
  for(let [a,b]of [[l-1.21,l],[r,r+1.04]])k.floor(rect(a,0,b,D),high,ivory);
  // Paired flights, a street-level canopy and an intermediate return.
  flight(k,steps[2],steps[1],mid,high,3.42,32);
  flight(k,steps[6],steps[5],low,mid,3.47,32);
  k.floor(rect(r-7.765,13.71,r-.432,D),mid,0xc0bcaf);
  k.floor(rect(r-7.765,13.71,r-.432,D),mid-.43,slate,k.solid);
  panel(k,at(r-7.78,13.72),at(r-7.78,D),low,mid-low,0x867e70);
  guard(k,at(r-7.78,13.72),at(r-7.78,D),mid);
  // Keep the underside of the first flight out of the lower public lane.
  panel(k,at(r-4.12,2.56),at(r-4.12,D),low,3.28,slate);
  panel(k,at(r-4.12,2.56),at(r,2.56),low,3.28,slate);
  k.beam(at(r-7.74,13.72),at(r-.41,13.72),mid-.45,.2,.46,slate);
  guard(k,at(r-4.12,13.72),at(r-3.89,13.72),mid);
  const left=U-1.95,right=U+1.95;
  for(let v of [-1.79,3.38,8.42]){
    // Anchor the two inner bents to the stair stringers, below the lip.
    const base=v<0?.058:high-v*(high-mid)/13.72;
    for(const [x,s] of [[left,1],[right,-1]]){
      k.tube(at(x,v),at(x,v),base,3.33,.084,metal);
      if(v>0)k.beam(at(x,v),at(x+s*.29,v),base,.157,.115,metal);
      else k.box(at(x,v),high,.23,.23,.078,slate);
    }
    k.beam(at(left,v),at(right,v),3.23,.144,.19,metal);
  }
  for(let x of [left,U,right])k.beam(at(x,-2.15),at(x,8.81),3.26,.152,.21,metal);
  k.floor(rect(left,-2.16,right,8.82),3.364,0x8eacb3,k.solid);
  for(let v=-2.13;v<=8.85;v+=1.36)k.beam(at(left,v),at(right,v),3.33,.076,.12,metal);
  marker(k,at(left,-1.84),at(right,-1.84),2.381,0,.811,true);
  k.beam(at(left,-1.91),at(right,-1.91),2.319,.2,.059,ice);
  const a=at(X-3.8,D-.22),b=at(X+3.8,D-.22);
  marker(k,...(index?[a,b]:[b,a]),low+3.17,2,.81);
  if(index){
    marker(k,at(X+3.51,.27),at(X-3.51,.27),low+3.22,4);
    column(k,at(391.08,5.32),low,mid-.36,.55);
    k.beam(at(l,5.32),at(l+1.79,5.32),mid-.49,3.66,.43,slate);
  }else marker(k,at(l+.15,10.83),at(l+.15,6.17),low+3.18,6);
  k.bench(at(l+1.22,D-2.36),at(l+1.22,D-5.07),low);
  const bamboo=at(l+1.29,2.38);
  k.block(circle(bamboo,.99),low,.53,0x554e45);
  for(let i=0;i<14;i++){
    const p=[bamboo[0]+Math.cos(i*2.45)*.687,bamboo[1]+Math.sin(i*2.45)*.627];
    const h=5.77+Math.cos(i*2.14)*1.66;
    k.tube(p,p,low+.43,low+h,.037,0x637d44);
    k.tuft(p,low+h-.38,.66,1.14,0x648945);
  }
  for(let x=l+1.7;x<r-7.79;x+=2.67){
    k.beam(at(x,.38),at(x,D-.28),low+.002,.022,.003,0x736e65);
    for(let d of [1.1,D-1.1])k.box(at(x,d),low+.017,.133,.144,.018,warm);
  }
}
export function courts(k){
  passageCourts.forEach((c,i)=>court(k,c,i));
  for(const id of passageWays)k.ribbon(plots[id],id===961638133?3.86:2.68,high-.019,0xc3bcb0);
  k.ribbon([[380.145,-1350.37],[381.23,-1360.3],[383.64,-1364.54]],3.15,high-.008,ivory);
  k.ribbon([[374.22,-1279.18],[374.2,-1284.6]],3.73,high-.01,ivory);
  k.ribbon([[387.8,-1231.09],[388.32,-1209.79],[387.24,-1190.12],[388.3,-1185.1],
    [407.82,-1185.1],[407.82,-1189.58]],3.38,high-.01,ivory);
  k.ribbon([[407.82,-1185.1],[409.2,-1177.15]],3.73,high-.009,ivory);
  k.ribbon([[388.3,-1185.1],[372.33,-1189.19],[370.94,-1188.79]],2.94,high-.006,ivory);
  // Stepped service structure and planted square along the path to Century Avenue.
  const ring=outline(961656405);
  k.block(ring,.05,3.61,0x938e84,k.stone);
  edges(ring,(a,b)=>k.beam(a,b,3.59,.27,.29,metal));
  for(let i=0;i<16;i++)k.beam([356.78,-1317.96],[363,-1318.07],.19+.169*i,.19,.088,ink);
  for(let i=0;i<3;i++){
    const x=357.32+1.87*i;
    k.box([x,-1325.65],.16,1.78,.29,2.57,slate);
    for(let j=0;j<11;j++)k.box([x,-1325.83],.32+j*.203,1.71,.16,.083,metal);
  }
  for(let i=0;i<6;i++)for(let j=0;j<4;j++){
    const p=[370.8+i*2.29,-1301.93+j*3.35];
    k.tuft(p,.08,1.24,.64,i%2?0x42663b:0x456138);
    for(let [u,b]of circle(p,.65,7,i*.34+j*.29).entries()){
      const h=.49+.18*Math.sin(u+i*2.47+j);
      k.tuft(b,.28,.67,h,[0x6a944c,0x527443,0x798f46][(u+i+j)%3]);
      if((i+j+u)%3===0)for(const q of circle(b,.32,5))
        k.tuft(q,.23+h,.125,.13,j===3?0xe2a577:0xe4ca9d,4);
    }
  }
  for(let v of [-1301,-1295,-1289])k.bench([384.47,v],[384.53,v+2.67],high);
  return [{ring,base:0,height:3.8}];
}
