import {pt,edges,circle,frame,len,mix} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {axis} from './river-culture-sites.js';
import {bankRing,bankWays,quay as f} from './dongchang-layout.js';
import {dockHeights} from './fucheng-site.js';

const trim=0xc5c9c5,slate=0x394651,blue=0x164878,teal=0x527684,ink=0x273542;
const front=axis(274.2,-696.04,31.53,30.41);
function panels(k,a,b,y,height,tint,n){
  const row=frame(a,b),l=row.lengthM;
  for(let i=0;i<n;i++){
    const p=row(i*l/n),q=row((i+1)*l/n);
    k.face(k.glass,p,q,y,height,tint);
    k.beam(row(i*l/n-.038),row(i*l/n+.038),y,.145,height,slate);
  }
  k.beam(a,b,y+height-.092,.123,.114,slate);
}
function passengerHall({k,walls}){
  const ring=bankRing(10639412),top=dockHeights[10639412];
  const at=front;
  // The two entries follow the mapped passenger paths, not the midpoint
  // of the block. Keep the concourse open right through to both gangways.
  k.floor(ring,.212,0x9e9d98);
  k.block(ring,4.21,.82,trim);
  k.floor(ring,4.213,0x878e8b,k.solid);
  k.block(ring,top-.42,.42,trim);
  edges(ring,(p,q)=>panels(k,p,q,5.03,top-5.41,0x61848b,Math.ceil(len(p,q)/2.31)));
  for(const [a,b] of [[0,8.09],[15.57,31.71],[39.12,43.74]]){
    const panel=at.rect(a,.02,b,4.31);
    k.block(panel,.19,4.08,0xb1b6b3);
    walls.push({ring:panel,base:0,height:4.23});
    if(b-a>6){
      panels(k,at(a+.43,-.054),at(b-.43,-.054),.96,1.92,0x467582,Math.ceil((b-a)/2));
      k.beam(at(a+.24,-.23),at(b-.24,-.23),2.95,.68,.172,trim);
    }
    for(let s=a+.29;s<b;s+=2.35)k.beam(at(s-.012,-.025),at(s+.012,-.025),.21,.045,3.9,0x929797);
  }
  for(const [a,b] of [[0,5.75],[12.43,33.47],[41.55,43.73]]){
    k.face(k.walls,at(a,11.96),at(b,11.96),.15,4.05,ink);
    panels(k,at(a,11.96),at(b,11.96),.2,4.08,teal,Math.ceil((b-a)/1.91));
  }
  for(const x of [0,43.73]){
    k.face(k.walls,at(x,0),at(x,12),0,4.35,ink);
    k.face(k.solid,at(x,0),at(x,12),0,4.35,trim);
  }
  for(const [i,x] of [11.97,35.27].entries()){
    const a=x-3.85,b=x+3.85;
    k.beam(at(a,-1.03),at(b,-1.03),3.77,2.24,.28,trim);
    k.beam(at(a,-2.148),at(b,-2.148),3.033,.147,.925,blue);
    k.beam(at(a,-2.231),at(b,-2.231),3.17,.043,.034,0xb64536);
    k.sign(at(b-.73,-2.244),at(a+.73,-2.244),3.283,.532,12+i);
    for(const s of [a+.12,b-.12]){
      k.tube(at(s,-1.76),at(s,-1.76),.16,3.89,.121,0xb8bfbe);
      k.tube(at(s,-1.76),at(s,-1.76),.15,.89,.164,slate);
    }
    // Leave the surveyed passenger lines through the middle of each
    // gateline. The routes diverge towards opposite gangways indoors.
    for(const dx of [-3.01,-1.5,1.48,3]){
      k.beam(at(x+dx,1.1),at(x+dx,2.52),.232,.22,.85,0x878f94);
      k.beam(at(x+dx,1.25),at(x+dx,1.6),1.087,.236,.102,ink);
      k.face(k.lights,at(x+dx-.076,1.052),at(x+dx+.076,1.052),.91,.092,0x52b994);
    }
    for(let v=-.48;v<12;v+=2.95){
      k.face(k.lights,at(x-2.69,v),at(x+2.69,v),3.931,.068,0xe3c895);
      k.floor(at.rect(x-2.69,v-.07,x+2.69,v+.07),3.944,0xe3c895,k.lights);
    }
    k.bench(at(x-3.55,5.37),at(x-3.55,8.64),.23);
  }
  k.block(at.rect(16.44,-.04,29.78,3.05),9.42,1.64,0xadb9b8);
  k.sign(at(28.52,-.091),at(17.63,-.091),9.78,.916,14,0xbf493e);
  for(let s=17;s<28;s+=3.17)k.beam(at(s,8),at(s+2,8),top,2.53,.973,0xa1a9a7);
  for(const x of [1.49,42.18])k.tube(at(x,2),at(x,2),top,13.8,.049,0xa5a9a8);
  walls.push({ring,base:4.2,height:top});
}

// The north end overlooks the parking roof. Individual balconies step
// back towards a curved glass dining room. The projections, rail spacing
// and mechanical plant are estimated from the Atelier Z photographs.
function marinaTerraces(k,a,roof){
  const ivory=0xe1e0da,brass=0xb99669,wood=0x997358;
  const nose=(end,taper,r=7.68,back=6.29)=>{
    const arc=Array.from({length:19},(_,j)=>{
      const ang=Math.PI*j/18;
      return a(end+taper*(1-Math.sin(ang)),7.22-r*Math.cos(ang));
    });
    return [a(back,7.22-r),...arc,a(back,7.22+r)];
  };
  function fringe(ring,y){
    for(let i=1;i<ring.length;i++){
      const p=ring[i-1],q=ring[i],t=frame(p,q);
      for(const h of [.14,.43,.74,1.074])k.beam(p,q,y+h,h>1?.068:.026,h>1?.063:.023,h>1?brass:trim);
      const n=Math.ceil(t.lengthM/1.45);
      for(let j=0;j<n;j++)k.beam(t(j*t.lengthM/n),t(j*t.lengthM/n+.054),y,.082,1.11,steelBlue);
    }
  }
  for(let i=0;i<4;i++){
    const y=.45+4.33*i;
    const deck=i<3?a.rect(-1.77+.55*i,-.63,6.27,15.02):nose(-.59,6.13);
    k.block(deck,y-.47,.49,ivory);
    k.floor(deck,y+.025,wood,k.solid);
    k.floor(deck,y-.475,0xd7d1c4,k.solid);
    fringe(i===3?deck:[deck[1],deck[0],deck[3],deck[2]],y+.02);
    if(i<3){
      for(const d of [.51,13.93]){
        const p=a(1.27,d);
        k.tube(p,p,y,y+4.05,.327,ivory,k.solid,10);
        k.beam(a(1.27,d),a(1.27,d+.28),y+3.99,.84,.179,0xe1ddd4);
      }
      for(const s of [3.08,5.7]){
        for(const d of [-.29,14.71]){
          k.beam(a(s-.99,d),a(s+1.06,d),y+.02,.42,.53,0x77665a);
          for(let j=0;j<4;j++)k.tuft(a(s-.8+j*.52,d),y+.49,.323,.57,0x546d3e,5);
        }
      }
      k.face(k.lights,a(-1.78+.55*i,.09),a(-1.78+.55*i,14.4),y-.24,.038,0xf1cc91);
      // The glass wall is recessed behind each open balcony.
      const recess=3.41+.816*i;
      panels(k,a(recess,.26),a(recess,14.21),y+.07,3.83,0x657d7c,8);
      for(const d of [.26,14.21])panels(k,a(recess,d),a(6.36,d),y+.07,3.83,teal,3);
      if(i)for(const d of [3.44,7.1,10.81]){
        const p=a(1.31+i*.43,d);
        k.tube(p,p,y,y+.81,.054,brass);
        k.block(circle(p,.596,10),y+.81,.08,0xd2cebd);
        for(const u of [-1.1,1.1]){
          k.beam(a(1.46+i*.43,d+u),a(1.84+i*.43,d+u),y,.68,.51,wood);
          k.beam(a(1.46+i*.43,d+u*1.23),a(1.84+i*.43,d+u*1.23),y+.47,.124,.526,wood);
        }
      }
    }else{
      const pane=nose(.57,5.71,6.77,6.5);
      pane.slice(1).forEach((q,j)=>{
        const p=pane[j];
        k.face(k.glass,p,q,y+.039,4.25,0x8fa9ac);
        k.beam(p,mix(p,q,.075),y,.122,4.27,trim);
        k.beam(p,q,y+.35,.163,.18,steelBlue);
      });
    }
  }
  const crown=nose(-.72,6.26);
  k.block(crown,17.48,roof-17.48,ivory);
  k.floor(crown,roof+.013,0x9c9d97,k.solid);
  fringe(crown,roof);
  for(let d=2.32;d<=12.6;d+=1.42){
    k.beam(a(-.84,d),a(-.68,d),roof,.104,2.039,steelBlue);
    k.tube(a(-.77,d),a(3.1,d),roof+1.88,roof+.042,.041,steelBlue);
  }
  // The former tenant's name in the historic photo isn't current evidence.
  k.sign(a(-.92,1.94),a(-.92,12.59),roof+.362,1.848,15,0xd3403a);
}
function marina({k,walls}){
  const ring=bankRing(964420088),roof=dockHeights[964420088];
  const a=axis(...ring[0],ring[3][0]-ring[0][0],ring[3][1]-ring[0][1]);
  const l=len(ring[0],ring[3]);
  walls.push({ring,base:0,height:roof});
  k.block(ring,-.32,.771,slate);
  marinaTerraces(k,a,roof);
  const salon=a.rect(6.18,0,l,14.48);
  edges(salon,(p,q,j)=>{
    if(j===3)return;
    const n=Math.ceil(len(p,q)/2.46);
    for(let i=0;i<4;i++){
      panels(k,p,q,.45+i*4.33,4.26,i===0?0x426770:0x52788b,n);
      k.beam(p,q,4.47+i*4.33,.44,.28,slate);
    }
  });
  k.block(salon,17.59,roof-17.59,trim);
  k.floor(salon,roof+.013,0x949691,k.solid);
  const contour=a.rect(6.57,1.13,l-1.1,13.31);
  k.block(contour,roof,.31,0xb8bcb8);
  edges(contour,(p,q)=>k.beam(p,q,roof+.281,.41,.31,trim));
  for(const pos of [6.07,19.8,64.72,85.14])
    k.block(a.rect(pos,-.25,pos+1.63,14.69),.22,18.38,0xcad1d1);
  for(const pos of [7.42,11.82,17.1,66.75,81.33]){
    k.block(a.rect(pos,1.66,pos+2.96,4.08),roof+.33,1.12,0x777f81);
    for(const d of [2.19,3.46]){
      k.beam(a(pos-.16,d),a(pos+3.05,d),roof+1.35,.878,.226,0x8b9699);
      for(let i=0;i<10;i++)k.beam(a(pos+.29*i,d-.43),a(pos+.29*i,d+.44),roof+1.56,.073,.042,slate);
    }
  }
  // Long glass canopy towards the driveway and continuous white rim.
  for(let j=0;j<3;j++){
    k.beam(a(5.91,-.86),a(19.73,-.86),4.38+j*4.33,2.22,.51,0xd7dedc);
    k.face(k.glass,a(5.91,-1.886),a(19.73,-1.886),4.892+j*4.33,1.004,0x678c97);
    k.beam(a(5.91,-1.89),a(19.73,-1.89),5.9+j*4.33,.093,.063,trim);
  }
  k.beam(a(20.71,-1.806),a(54.91,-1.806),5.13,3.92,.59,0x337299);
  k.beam(a(20.71,-3.8),a(54.91,-3.8),4.619,.185,.77,0xaa3d46);
  k.sign(a(43.38,-3.925),a(30.84,-3.925),4.76,.459,15);
  for(let s=21.04;s<55;s+=1.41){
    k.beam(a(s,-4.93),a(s,-.03),4.36,.091,.21,0xa0adb4);
    k.tube(a(s,-4.42),a(s,-1.68),4.35,5.35,.035,steelBlue);
  }
  k.floor(a.rect(20.92,-4.8,54.55,-.17),4.58,0x678a96,k.glass);
  for(const [s,d] of [[36,-.14],[50,-.14],[45.2,14.66],[63.41,14.66]]){
    const sign=d<0?-1:1;
    for(const side of [-1,1]){
      const x=s+1.015*side;
      k.face(k.glass,a(x-.987,d),a(x+.987,d),.38,2.93,0x7f999e);
      k.beam(a(x-.924*side,d),a(x-.835*side,d),.91,.146,1.344,0xd2ccac);
      k.beam(a(s+2.06*side,d),a(s+2.31*side,d),.176,.37,3.93,trim);
    }
    k.beam(a(s-2.38,d+sign*.87),a(s+2.38,d+sign*.87),3.68,2.36,.254,steelBlue);
    k.beam(a(s-2.27,d+sign*2.07),a(s+2.27,d+sign*2.07),3.57,.092,.084,0xcfcaab);
    k.face(k.lights,a(s-2.11,d+sign*2.128),a(s+2.11,d+sign*2.128),3.59,.048,0xf0d498);
  }
}
const steelBlue=0x81939b;
function glassBlock({k,walls}){
  const ring=bankRing(964420103),roof=dockHeights[964420103];
  const centre=f(253.4,48.8);
  walls.push({ring,base:0,height:roof});
  k.block(ring,.096,2.73,0xa0a9a8);
  edges(ring,(p,q)=>{
    for(let j=0;j<9;j++){
      const y=2.79+j*1.546;
      panels(k,p,q,y,1.515,0x526c89,Math.ceil(len(p,q)/1.75));
      k.beam(p,q,y,.49,.091,ink);
    }
  });
  k.block(ring,16.67,.49,0x536574);
  // Perforated cylindrical enclosure and external winding service path.
  const drum=circle(centre,5.08,48);
  k.block(drum,roof,10.61,0x83929a);
  edges(drum,(a,b,j)=>{
    k.face(k.glass,a,b,roof,10.59,0x99aab4);
    k.beam(a,mix(a,b,.085),roof,.14,11.37,steelBlue);
    for(let v=0;v<4;v++)k.beam(a,b,roof+v*3.52,.198,.096,ink);
    for(const l of [0,3.52,7.04])if(j%4===0){
      k.tube(a,drum[(j+4)%48],roof+l,roof+l+3.52,.041,steelBlue);
      k.tube(a,drum[(j+4)%48],roof+l+3.52,roof+l,.041,steelBlue);
    }
  });
  for(let j=0;j<54;j++){
    const p=drum[j%48],q=drum[(j+1)%48],a=mix(centre,p,1.2),b=mix(centre,q,1.2);
    const y=roof+10.6*j/54,Y=y+10.6/54;
    k.solid.quad(pt(p,y),pt(a,y),pt(b,Y),pt(q,Y),linear(0x59666d));
    k.tube(a,b,y+1.103,Y+1.103,.031,ink);
    k.tube(a,a,y,y+1.103,.023,ink);
  }
  const south=bankRing(964420104);
  walls.push({ring:south,base:0,height:dockHeights[964420104]});
  k.block(south,.074,.75,0x797d82);
  edges(south,(p,q)=>panels(k,p,q,.812,5.674,0x627d83,Math.ceil(len(p,q)/2.32)));
  k.block(south,6.534,.347,trim);
}
export function dockBuildings(ctx){
  passengerHall(ctx);marina(ctx);glassBlock(ctx);
}
