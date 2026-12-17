import rows from '../tools/surveys/magnolia-fronts.json' with {type:'json'};
import {joinedEdges} from './street-plan.js';
import {len,mix,pt,edges,circle} from './pujiang-detail.js';
import {linear} from './city-geometry.js';

// Positive offsets always face the street. Carry the endpoints of each
// surveyed segment through every offset, including its miter correction.
export function storefront(points,reverse=false){
  const parts=joinedEdges(points,2),total=[0];
  for(let i=1;i<points.length;i++)total.push(total[i-1]+len(points[i-1],points[i]));
  const sample=(j,d)=>mix(points[j],parts[j][reverse?'left':'right'],d);
  const at=(x,d=0)=>{
    let i=1;
    while(i+1<total.length&&x>total[i])i++;
    return mix(sample(i-1,d),sample(i,d),(x-total[i-1])/(total[i]-total[i-1]));
  };
  at.span=(a,b,fn,step=Infinity)=>{
    const cuts=[a,...total.filter(t=>t>a+.001&&t<b-.001),b];
    for(let i=1;i<cuts.length;i++){
      const p=cuts[i-1],q=cuts[i],n=Math.ceil((q-p)/step)||1;
      for(let j=0;j<n;j++)fn(p+(q-p)*j/n,p+(q-p)*(j+1)/n);
    }
  };
  at.lengthM=total.at(-1);
  return at;
}
export const western=storefront(rows.west),eastern=storefront(rows.east,true);
export const river=storefront(rows.waterfront),wHotel=storefront(rows.hotel);
export const crown=storefront(rows.deck,true);
const bronze=0x624437,nickel=0xbcb6a8,brass=0xb89465,steel=0x4a4c4e;

export function elevation(ctx,f){
  const {k,retail:t,lamp,guard}=ctx;
  function panel(a,b,d,y,Y,tone,glass=false,w=1.658,seed=1.51){
    f.span(a,b,(l,r)=>t.panel(glass?t.windows:t.metal,f(l,d),f(r,d),y,Y,l/w+seed,r/w+seed,tone));
  }
  function strip(a,b,d,D,h,tone,batch=k.solid){
    f.span(a,b,(l,r)=>batch.quad(pt(f(l,d),h),pt(f(r,d),h),pt(f(r,D),h),pt(f(l,D),h),linear(tone)));
  }
  function rim(a,b,d,y,radius,tone,batch=k.solid){
    f.span(a,b,(l,r)=>k.tube(f(l,d),f(r,d),y,y,radius,tone,batch,5));
  }
  function fascia(a,b,d,y,h,tone){
    strip(a,b,.007,d,y,0x766e5f);
    strip(a,b,.007,d,y+h,tone);
    panel(a,b,d,y,y+h,tone,false,2.93);
    rim(a,b,d,y+.012,.023,steel);
    rim(a,b,d-.031,y-.014,.019,0xffda98,lamp);
  }
  function glassRail(a,b,d,y,h){
    f.span(a,b,(l,r)=>{
      const p=f(l,d),q=f(r,d);
      k.face(guard,p,q,y,h,0x7bafb2);
      k.tube(p,q,y+h,y+h,.031,nickel,k.solid,5);
      k.tube(p,p,y,y+h,.021,steel,k.solid,4);
    },1.5);
  }
  // Reuse the same caption exactly once along a curved blade. Each
  // subsegment receives the portion of the glyph strip that it covers.
  function lettering(a,b,d,h,H,id,tone=0xfff0cc,reverse=true){
    const tex=k.signs.uv;
    f.span(a,b,(l,r)=>{
      const p=reverse?r:l,q=reverse?l:r,start=tex.length;
      k.sign(f(p,d),f(q,d),h,H,id,tone);
      for(let i=start;i<tex.length;i+=2)tex[i]=(reverse?b-r:l-a)/(b-a)+tex[i]*(r-l)/(b-a);
    });
  }
  return {panel,strip,rim,fascia,glassRail,lettering};
}

// A restrained, illuminated coffee medallion. The shop name is carried
// by the long bronze band around the side towards the exterior tables.
function coffeeDisc({k,lamp},f,x,h){
  const place=(s,d,y)=>pt(f(x+s,d),h+y);
  const disc=(d,r,tone,batch)=>{
    for(let i=0;i<32;i++){
      const a=i*Math.PI/16,b=(i+1)*Math.PI/16;
      batch.tri(place(0,d,0),place(Math.cos(a)*r,d,Math.sin(a)*r),
        place(Math.cos(b)*r,d,Math.sin(b)*r),linear(tone));
    }
  };
  k.tube(f(x,.898),f(x,1.079),h,h,.897,bronze,k.solid,32);
  disc(1.086,.886,0xfff6d8,lamp);disc(1.101,.832,0x00734d,k.lights);
  disc(1.11,.646,0xfff6d8,lamp);disc(1.121,.616,0x006342,k.lights);
  const line=(a,b)=>k.tube(f(x+a[0],1.15),f(x+b[0],1.15),h+a[1],h+b[1],.027,0xfff1d0,lamp,5);
  const cup=[[-.315,.088],[-.219,-.216],[.161,-.216],[.26,.088],[-.315,.088]];
  for(let i=1;i<cup.length;i++)line(cup[i-1],cup[i]);
  line([-.379,-.294],[.331,-.294]);line([.258,.061],[.363,.021]);line([.363,.021],[.346,-.083]);
  line([.346,-.083],[.21,-.107]);
  for(let i=-1;i<=1;i++)line([i*.12-.06,.189],[i*.12,.356]);
}
export function bistro({k,wall},p,v){
  const f=(s,d)=>[p[0]+Math.cos(v)*s-Math.sin(v)*d,p[1]+Math.sin(v)*s+Math.cos(v)*d];
  const table=circle(p,.436,16);
  k.tube(p,p,.136,.883,.069,steel);
  k.block(table,.881,.065,0x554738);
  k.block(circle(p,.297,12),.152,.037,0x363431);
  for(const a of [-1,1]){
    const x=.783*a;
    k.block(circle(f(x,0),.296,10),.584,.077,0x504137);
    for(const s of [-.172,.172])for(const d of [-.186,.186]){
      k.tube(f(x+s*1.227,d*1.26),f(x+s,d),.156,.611,.024,0x343437,k.solid,5);
      if(s*a>0)k.tube(f(x+s,d),f(x+s*1.39,d),.608,1.049,.029,0x2d3133,k.solid,5);
    }
    for(let i=0;i<4;i++)k.beam(f(x+.228*a,-.218),f(x+.228*a,.218),.809+i*.067,.049,.046,0x3c3734);
  }
  edges([f(-1.04,-.37),f(1.04,-.37),f(1.04,.37),f(-1.04,.37)],(a,b)=>wall(a,b,.114,.818));
}
function planters({k,wall},p){
  const ring=circle(p,.369,12);
  k.block(ring,.148,.731,0x76726c);
  k.tube(p,p,.85,1.167,.061,0x60482b);
  k.tuft(p,.908,.507,.831,0x527034,9);
  edges(ring,(a,b)=>wall(a,b,.148,1.29));
}

function terrace(ctx,start){
  const {k,lamp}=ctx;
  const f=western,{panel,strip,fascia,rim,lettering}=elevation(ctx,f);
  panel(14.62,75.33,.396,.145,4.437,nickel,true);
  panel(31,74.9,.428,6.711,8.796,nickel,true);
  fascia(29.92,74.98,.51,8.811,1.71,nickel);
  panel(31.2,74.968,.392,10.519,13.093,nickel,true);
  fascia(31.31,74.935,.482,13.094,1.824,nickel);
  for(const s of [19.4,25.1,31.8,34.12,39.3,45.35,50.2,56.49,59.18,65.7,70.43]){
    k.tube(f(s,.416),f(s+.111,.414),.144,4.387,.061,steel);
  }
  for(let i=0;i<6;i++){
    const x=30.367+3.517*i;
    if(i===2)continue;
    const p=f(x,1.572),q=f(x+.91,1.572);
    bistro(ctx,p,Math.atan2(q[1]-p[1],q[0]-p[0]));
  }
  for(const x of [27.781,37.27,49.015,51.091,52.641])planters(ctx,f(x,1.619));
  // A dark louvred belt spans the curved end facing the pedestrian court.
  fascia(27.932,73.71,.779,4.337,2.355,0x51362d);
  for(let n=0;n<276;n++){
    const x=27.966+.1657*n;
    k.beam(f(x,.734),f(x,.877),4.409,.055,2.194,n%2?0x71513b:bronze);
  }
  for(const h of [4.343,5.088,5.917,6.68]){
    rim(27.94,73.71,.876,h,.051,0x45362c);
    strip(27.94,73.71,.728,.89,h,0x4d3829);
  }
  rim(30.059,71.89,.855,5.904,.021,0xffcb7e,lamp);
  rim(32.119,69.36,.843,4.412,.017,0xffc58e,lamp);
  lettering(36.14,43.114,.913,5.144,.534,start);
  coffeeDisc(ctx,f,57.91,5.498);
  // Metal return on the upper drum, with a recessed upper window belt.
  const ledge=elevation(ctx,crown);
  ledge.fascia(29.345,77.31,.51,15.036,1.114,nickel);
  ledge.panel(29.359,77.307,.413,16.15,19.427,nickel,true,1.49,7.17);
  ledge.fascia(29.345,77.31,.482,19.456,2.172,nickel);
  ledge.fascia(29.345,77.31,.478,24.899,3.226,nickel);
  for(let n=0;n<17;n++){
    const x=32.944+n*2.465;
    k.tuft(crown(x,-.942),27.73,1.397,.74+.33*Math.sin(37*n),n%2?0x4e7336:0x738031,7);
  }
}
export function magnoliaFronts(ctx,start){
  terrace(ctx,start);
}
