import {eastern as f,elevation} from './magnolia-fronts.js';
import {pt} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {flowerMark,soffit,entranceLeaves,streetPot,shopRun,platinum,pale,warm,trim,slate} from './magnolia-shopfront.js';

const y=.147,roof=16.58;
function logoWindow(ctx){
  const {k,retail,lamp,streetStart}=ctx;
  const {strip,rim,fascia,panel,lettering}=elevation(ctx,f);
  const a=9.019,b=23.078,s=16.049;
  f.span(a,b,(l,r)=>{
    retail.panel(retail.lobby,f(l,.437),f(r,.437),4.219,roof,l, r,0x828982);
    retail.panel(retail.entrance,f(l,.191),f(r,.191),y,4.248,l,r);
  });
  strip(a,b,.179,.551,4.116,0x97755b);
  panel(a,b,.525,3.953,4.538,platinum);
  entranceLeaves(ctx,f,a+.24,b-.219,.209,y,3.902,3);
  for(const u of [a,b]){
    panel(u-.234,u+.194,.626,y,roof,platinum);
    k.beam(f(u,.257),f(u,.687),y,.409,4.57,platinum);
    streetPot(ctx,f(u,1.048));
  }
  // A tall uninterrupted central pane behind the bilingual name.
  // Horizontal louvres accumulate at each side of the glass.
  for(let j=0;j<48;j++){
    const h=4.849+j*.224;
    const amount=Math.min(6.988,3.698+.032*j+1.264*Math.cos(j*.153));
    for(const [l,r]of [[a,a+amount],[b-amount,b]])rim(l,r,.527,h,.036,0x806e56);
  }
  for(let i=-5;i<=5;i++){
    const p=f(s+1.197*i,.469);
    k.tube(p,p,4.363,roof,.021,slate,k.solid,4);
  }
  for(const h of [4.818,7.022,9.153,11.279,13.419,15.545])rim(a,b,.493,h,.033,trim);
  lettering(12.273,19.826,.696,6.957,1.173,streetStart+5,pale,false);
  lettering(11.241,20.879,.707,6.09,.774,streetStart+4,pale,false);
  flowerMark(ctx,f,s,.728,10.446,1.918);
  soffit(ctx,f,a-.27,b+.36,3.042,4.453,.347,1.308);
  const vol=t=>.78+2.191*Math.sin(Math.PI*t)**1.83;
  const rain=(x,z=0)=>f(2.783+x*31.672,vol(x)+z);
  for(let i=0;i<40;i++){
    const x=i/40,X=x+.025,m=rain(x),n=rain(X);
    const v=16.281;
    const L=f(2.783+x*31.672),R=f(2.783+X*31.672);
    for(const h of [v,v+.417])
      k.solid.quad(pt(L,h),pt(R,h),pt(n,h),pt(m,h),linear(h>v?platinum:0xb2a089));
    k.face(k.solid,m,n,v,.417,platinum);
    k.tube(m,n,v+.327,v+.327,.026,trim,k.solid,5);
    k.tube(m,n,v+.395,v+.395,.028,warm,lamp,5);
    k.beam(L,m,v-.042,.026,.052,trim);
    if(i%2===1){
      const point=rain(x,-.21);
      k.tube(point,point,v-.061,v-.019,.051,pale,lamp,6);
    }
  }
  fascia(a-.213,b+.229,.827,15.693,.366,platinum);
  rim(a,b,.756,5.261,.023,warm,lamp);
}
function transition(ctx){
  const {k,lamp,artStart}=ctx,{rim,panel,lettering}=elevation(ctx,f);
  const l=2.944,u=8.998;
  // A pair of rising ribbons returns into the recessed entrance.
  for(const offset of [0,4.911]){
    for(let i=0;i<19;i++){
      const x=l+i*(u-l)/19,X=l+(i+1)*(u-l)/19;
      const height=t=>.264+offset+3.584/(1+Math.exp(-(t-5.833)*1.743));
      const h=height(x),H=height(X);
      const band=(low,high,d,tone)=>{
        k.solid.quad(pt(f(x,d),h+low),pt(f(X,d),H+low),pt(f(X,d),H+high),
          pt(f(x,d),h+high),linear(tone));
      };
      band(0,1.303,.707,0xbdb6a4);band(.55,.596,.718,trim);
      k.tube(f(x,.728),f(X,.728),h+1.284,H+1.284,.047,warm,lamp,5);
      k.tube(f(x,.712),f(X,.712),h+.047,H+.047,.051,trim,k.solid,5);
    }
  }
  panel(l,u,.477,y,5.424,0x807968,true,1.71,1.614);
  lettering(l,u,.506,.197,3.633,artStart+2,pale,false);
  panel(l,u,.488,5.405,10.243,0xc3a282,true);
  panel(l,u,.47,10.214,13.899,0xbd9876,true);
  panel(l,u,.531,13.815,roof,platinum);
  rim(l,u,.562,15.312,.032,trim);
}
export function eastFront(ctx){
  const {panel,fascia,rim,lettering}=elevation(ctx,f);
  const {lamp,artStart}=ctx;
  transition(ctx);logoWindow(ctx);southShops(ctx);eastLane(ctx);
  shopRun(ctx,f,23.101,53.987,.421,y,3.901,4);
  panel(23.085,53.964,.479,3.899,5.795,0xdbd5c9,false,.691);
  rim(23.121,54.037,.534,3.957,.033,pale,lamp);
  for(const [a,b]of [[25.233,29.192],[32.24,35.366],[43.399,47.636]]){
    lettering(a,b,.472,.27,2.233,artStart+(Math.floor(a)%3),0xfff7ed,false);
  }
  for(const [a,b]of [[23.112,53.998],[54.012,144.311]]){
    for(let i=0;i<2;i++){
      const h=5.805+i*4.468;
      panel(a,b,.455,h,h+2.791,0x93a9af,true,1.701,4.271+i*.79);
      fascia(a,b,.567,h+2.782,1.699,platinum);
      rim(a,b,.577,h+3.75,.021,0x897d6d);
    }
    fascia(a,b,.724,14.758,1.857,platinum);
    rim(a,b,.743,15.609,.031,0x817769);
  }
}

function upperBand(ctx,a,b,top,step,base){
  const {panel,fascia,rim}=elevation(ctx,f);
  const {lamp}=ctx;
  for(let j=0;j<top;j++){
    const d=base+step*j,Y=.661*step+d;
    panel(a,b,.404,d,Y,0x82817d,true,1.753,a+1.24*j);
    fascia(a,b,.507,Y,step*.349,platinum);
    rim(a,b,.517,Y+.77,.024,0x787875);
    if(!j)rim(a,b,.442,Y-.069,.027,warm,lamp);
  }
}

function southShops(ctx){
  const {k,lamp,artStart,streetStart}=ctx;
  const {panel,strip,rim,lettering}=elevation(ctx,f);
  shopRun(ctx,f,54.072,97.061,.421,y,3.952,5);
  shopRun(ctx,f,97.084,132.02,.421,y,3.952,4);
  shopRun(ctx,f,132.038,144.446,.401,y,3.952,2);
  panel(54.045,144.442,.481,3.953,5.808,platinum);
  rim(54.082,144.409,.513,5.297,.029,0x706960);
  rim(54.082,144.345,.519,4.397,.028,pale,lamp);
  for(const [a,b]of [[56.74,78.13],[88.671,99.352],[111.082,129.825]]){
    const tone=a>80?0x6d5b47:0x4a5a53;
    const D=a>80?1.297:1.961;
    strip(a,b,.073,D,3.297,0xc9b292);
    strip(a,b,.073,D,3.487,0xab8865);
    panel(a,b,D,3.296,3.494,tone);
    rim(a,b,D+.037,3.296,.019,pale,lamp);
    f.span(a,b,(l,r)=>{
      k.tube(f(l,.529),f(l,D-.093),4.119,3.492,.03,trim);
      k.beam(f(l,.521),f(l,D-.031),3.27,.069,.088,trim);
      k.tube(f(l,D-.086),f(r,D-.086),3.269,3.269,.018,pale,lamp);
    },1.894);
    for(const s of [a+.153,b-.153])streetPot(ctx,f(s,.982));
  }
  lettering(68.611,76.554,.558,4.578,.536,streetStart+4,pale,false);
  for(let j=0;j<6;j++){
    const a=108.309+j*3.988;
    lettering(a,a+3.89,.548,.27,2.982,artStart+j%3,pale,false);
  }
}

function eastLane(ctx){
  const {k,lamp,wall,streetStart,artStart}=ctx;
  const {panel,lettering,rim}=elevation(ctx,f);
  // Keep an uninterrupted reveal at the opposite-door sports lift.
  for(const [a,b]of [[144.366,219.164],[224.516,243.882]]){
    upperBand(ctx,a,b,2,5.366,5.367);
    panel(a,b,.461,3.795,5.376,platinum);
    rim(a,b,.489,4.129,.027,warm,lamp);
    rim(a,b,.489,4.67,.021,trim);
  }
  shopRun(ctx,f,144.423,166.129,.439,y,3.795,3);
  shopRun(ctx,f,166.13,179.144,.445,y,3.795,1);
  shopRun(ctx,f,205.522,219.155,.451,y,3.792,2);
  shopRun(ctx,f,224.602,243.91,.449,y,3.794,2);
  // Set back the service bays between two structural returns. Ribbed
  // shutters stay closed and are not part of the car navigation graph.
  panel(179.138,205.538,.201,.115,3.84,0x696966,false,1.924);
  for(let i=0;i<4;i++){
    const a=179.784+6.351*i,b=a+5.252;
    panel(a,b,.267,.153,3.446,i===3?0x393d40:0x5f615f,false,2.345);
    for(let j=0;j<17;j++)k.beam(f(a,.293),f(b,.293),.229+j*.19,.044,.036,0x878780);
    panel(b-1.197,b-.167,.343,.171,2.471,slate);
    k.beam(f(b-1.037,.398),f(b-.885,.398),1.166,.069,.044,0xb4b3ab);
    k.tube(f(a+.892,.379),f(b-.913,.379),3.524,3.524,.036,pale,lamp,5);
    const post=f(a-.241,.936);
    k.tube(post,post,.148,.969,.112,0x63635d);
    k.tube(post,post,.882,.967,.12,0xdcb24c,k.lights);
    wall(f(a-.346,.931),f(a-.143,.931),.144,.823);
  }
  for(const x of [164.587,179.271,206.782,231.42]){
    panel(x,x+3.76,.589,5.752,8.401,slate);
    lettering(x+.076,x+3.69,.632,5.847,2.471,artStart+Math.round(x)%3,pale,false);
  }
  lettering(167.84,177.263,.546,4.526,.627,streetStart+5,pale,false);
  soffit(ctx,f,168.116,177.911,1.554,3.693,.188,2.173);
}
