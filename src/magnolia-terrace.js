import lines from '../tools/surveys/magnolia-fronts.json' with {type:'json'};
import {elevation,storefront,eastern,bistro} from './magnolia-fronts.js';
import {stairWay,balcony} from './magnolia-arcade-site.js';
import {play} from './playground-site.js';
import {shopRun,streetPot,trim,slate,pale,warm,platinum} from './magnolia-shopfront.js';
import {edges,pt,circle} from './pujiang-detail.js';
import {linear} from './city-geometry.js';

// Stop short of the side of the escalator. Follow the concavity of the
// east plinth, then round the foot of the tower and finish at the deck.
// Use the same end section for all the reveals, lamps and guard glass.
const curtain=storefront(lines.office);
const edge=[];
eastern.span(311.072,365.043,(l,r)=>edge.push(eastern(l)),1.91);
edge.push(eastern(365.043),play(-84.738,31.033));
const corner=[];
curtain.span(70.551,81.952,(l,r)=>corner.push(curtain(l,.764)),1.3);
edge.push(...corner.reverse(),stairWay(balcony.start,-.018));
const f=storefront(edge,true),end=f.lengthM,level=.154,bronze=0x96795a;
function colonnade(ctx){
  const {k,lamp,wall,artStart,streetStart}=ctx;
  const {panel,rim,strip,lettering,glassRail}=elevation(ctx,f);
  shopRun(ctx,f,.019,21.719,.415,level,3.971,3);
  shopRun(ctx,f,21.727,48.212,.417,level,3.971,3);
  shopRun(ctx,f,48.214,end,.419,level,3.971,2);
  panel(.03,end,.538,3.865,4.627,platinum);
  rim(.014,end,.558,3.938,.024,warm,lamp);
  f.span(.013,end,(a,b)=>wall(f(a,.386),f(b,.386),level-.111,4.753));
  // Above the retail doors the silver fascia cantilevers over the
  // square. The guard is set back slightly behind its lower trim.
  for(const h of [5.46,10.711,15.977]){
    const top=h>13,lip=top?2.803:3.413;
    const lo=h>10?h-4.641:h-4.391;
    if(h>10){
      panel(.123,end,.415,lo-.646,h-.948,0x526568,true,1.509,h);
      rim(.123,end,.464,lo+.007,.056,slate);
      rim(.13,end,.427,h-1.216,.024,warm,lamp);
    }
    panel(.066,end,lip,h-.974,h+.034,platinum,false,2.331);
    strip(.065,end,.357,lip,h-.963,0x907552);
    strip(.065,end,.379,lip,h+.021,0xbeb7aa);
    rim(.065,end,lip+.034,h-.326,.036,trim);
    rim(.065,end,lip-.287,h-.978,.023,warm,lamp);
    rim(.065,end,lip,h-.857,.023,slate);
    if(!top)glassRail(.074,end,lip-.142,h+.001,1.074);
    for(let i=0;i<31;i++){
      const s=(i+.52)*end/31;
      const p=f(s,lip-1.067);
      k.tube(p,p,h-1.031,h-.951,.106,slate,k.solid,8);
      k.tube(p,p,h-1.046,h-1.013,.069,warm,lamp,7);
    }
  }
  panel(2.623,end,2.803,15.99,16.823,platinum);
  rim(2.661,end,2.835,16.769,.061,trim);
  strip(2.616,end,.044,2.818,16.823,0xbeb9af);
  // A pair of canted silver struts meets the lip of the upper
  // balcony in front of the lower curtain, as in the architect's view.
  for(const [a,b]of [[9.412,20.711],[42.483,53.951]]){
    k.tube(f(a,3.46),f(b,3.551),15.934,4.66,.211,platinum,k.solid,7);
    k.tube(f(a,3.607),f(b,3.697),15.94,4.664,.069,bronze,k.solid,5);
    k.tube(f(a,3.666),f(b,3.742),15.943,4.67,.025,warm,lamp,5);
  }
  for(const [a,b,t]of [[4.713,11.242,1],[29.309,36.054,0]]){
    panel(a,b,.552,6.291,9.487,slate);
    lettering(a+.066,b-.065,.594,6.36,3.047,artStart+t,pale,false);
  }
  panel(end-17.996,end-2.725,.587,6.003,9.572,0x292826);
  lettering(end-14.253,end-5.47,.629,7.381,1.057,streetStart+14,pale,false);
  lettering(end-13.063,end-6.356,.632,6.799,.537,streetStart+15,pale,false);
  // Low shopfront lights, recessed in front of circular ceiling grilles.
  for(let j=0;j<9;j++){
    const s=15.612+j*4.386;
    const p=f(s,1.015);
    k.tube(p,p,3.509,4.512,.024,bronze,k.solid,5);
    k.tube(p,p,3.347,3.627,.146,warm,lamp,8);
  }
}

// The outdoor seating does not extend into the principal walking band.
function terrace(ctx){
  const {k,wall}=ctx;
  const direction=Math.atan2(play(1,0)[1]-play(0,0)[1],play(1,0)[0]-play(0,0)[0]);
  for(const [x,d,a]of [[-106.594,8.983,0],[-103.063,8.931,0],[-97.228,10.083,1.146],[-98.859,14.189,-.576]]){
    bistro(ctx,play(x,d),direction+a);
  }
  for(const [x,d]of [[-101.061,8.931],[-96.41,12.081]]){
    const p=play(x,d),base=circle(p,.421,8);
    k.block(base,level,.154,0x464343);
    k.tube(p,p,level,3.364,.036,trim,k.solid,6);
    const lower=circle(p,.259,12),top=circle(p,.078,12);
    edges(lower,(a,b,i)=>{
      const color=linear(i%2?0x34353e:0x544e54);
      k.solid.quad(pt(a,1.138),pt(b,1.138),pt(top[(i+1)%12],3.216),pt(top[i],3.216),color);
      k.tube(a,top[i],1.124,3.24,.012,slate,k.solid,3);
    });
    k.tube(p,p,1.928,2.017,.195,bronze);
    edges(base,(a,b)=>wall(a,b,level,2.63));
  }
  for(const [s,d]of [[-108.241,8.961],[-100.466,15.231],[-95.274,11.584]])streetPot(ctx,play(s,d));
}
export function squareGallery(ctx){colonnade(ctx);terrace(ctx);}

// Gate 3 is integrated in the western retail podium. A round return
// above the headhouse joins the planted deck behind the bakery.
export function stationWing(ctx,gate){
  const {k,guard,lamp,artStart,streetStart}=ctx;
  const p=gate.face;
  const outline=p.path([[-6.564,11.695],[-6.644,3.481],[-6.47,1.874],[-5.951,1.065],
    [-4.537,.492],[-3.176,.341],[17.602,.326],[18.827,.683],[19.741,1.533],
    [20.277,2.514],[20.527,4.272],[20.531,8.641],[20.81,9.477],[21.516,9.779]]);
  const f=storefront(outline),w=f.lengthM;
  const {panel,rim,strip,fascia}=elevation(ctx,f);
  const upper=[...outline,p(22.84,12.177),p(-3.416,13.51)];
  k.floor(upper,5.853,0x736a59,k.solid);
  k.floor(upper,15.19,0xb6b2a7,k.solid);
  for(const [a,b]of [[5.822,6.616],[9.317,10.775],[13.468,15.261]]){
    fascia(.038,w,.416,a,b-a,platinum);
    rim(.04,w,.437,a+.397,.027,trim);
    if(a>9)rim(.041,w,.452,b-.19,.029,warm,lamp);
    if(a>12)continue;
    const h=a>9?13.469:9.318;
    panel(.019,w,.216,b,h,0x668585,true,1.323,.362);
    for(let s=1;s<w;s+=1.323){
      const q=f(s,.281);
      k.tube(q,q,b,h,.039,trim,k.solid,4);
    }
  }
  strip(.033,w,.336,.776,5.841,0x8c7652);
  const side=storefront([p(20.1,.53),p(20.1,10.635)]);
  const g=elevation(ctx,side);
  g.panel(.03,10.103,.108,level,3.561,0x6b5143,true,1.403,.95);
  g.fascia(.01,10.107,.338,3.55,2.339,platinum);
  g.rim(.06,10.089,.351,4.762,.042,trim);
  g.rim(.051,10.083,.336,5.373,.026,warm,lamp);
  for(const s of [1.227,8.697]){
    const a=side(s,.224);
    k.tube(a,a,level,3.556,.083,trim,k.solid,5);
  }
  g.lettering(1.231,8.688,.377,3.871,.772,streetStart+5,pale);
  g.lettering(1.307,3.181,.176,.398,2.711,artStart+3,pale);
  // Cantilevered glass cover on the side of the station plaza,
  // clear of the tactile approach and the station sign.
  for(const [a,b]of [[-6.449,-3.588],[4.053,20.082]]){
    const u=.614,v=-1.283,h=3.483;
    k.floor(p.rect(a,v,b,u),h,0x97afb1,guard);
    k.beam(p(a,v),p(b,v),h-.016,.152,.103,trim);
    for(let j=0;j<=(b-a)/1.427;j++){
      const s=a+j*1.427;
      k.beam(p(s,v),p(s,u),h-.061,.073,.114,platinum);
      k.tube(p(s,.517),p(s,v+.23),h+.77,h+.037,.019,trim,k.solid,4);
    }
  }
}
