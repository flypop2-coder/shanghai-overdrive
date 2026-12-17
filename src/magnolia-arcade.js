import arcSurvey from '../tools/surveys/magnolia-arcade.json' with {type:'json'};
import {stationFlight} from './magnolia-portals.js';
import {streetWell} from './magnolia-station.js';
import {elevation,storefront} from './magnolia-fronts.js';
import {arcadeEdge,arcade,arcadeLevels,balcony} from './magnolia-arcade-site.js';
import {barrel} from './magnolia-canopy.js';
import {arcadeBalconies} from './magnolia-balcony.js';
import {play} from './playground-site.js';
import {pt,len,edges,mix,circle} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {entranceLeaves,streetPot} from './magnolia-shopfront.js';

const slate=0x292f32,brass=0xbe986e,ivory=0xdcd8ce,warm=0xffe3b3;
const tones=[0x494642,0x9b764d,0x675043,0x373331,0x8f4235,0x737773];
const face=side=>arcadeEdge(side);
const ground=arcadeLevels[0];
function cladding(ctx,side){
  const f=face(side),{k,lamp,retail,artStart,wall}=ctx;
  const {panel,strip,lettering,rim,fascia}=elevation(ctx,f);
  const start=side===1?27.161:21.651,end=side===1?124.931:125.528;
  const cap=side===1?89.774:107.367;
  // Set the shopfront behind the walkable metal bands. Keep the
  // ceiling light visible from several storeys below each gallery.
  panel(start,cap,.443,15.584,16.963,0xbdb7ac);
  fascia(start,cap,.798,14.521,1.076,0xbeb7a9);
  strip(start,cap,.551,2.881,14.671,0x7b6c54);
  panel(start,cap,2.881,14.649,16.571,0xbcb8ac,false,3.11);
  strip(start,cap,.036,2.881,16.564,0xadaaa0);
  rim(start,cap,2.884,15.596,.018,0x6d6c6c);
  rim(start,cap,2.552,14.649,.039,warm,lamp);
  rim(start,cap,2.897,16.413,.061,ivory);
  for(let j=0;j<3;j++){
    const low=arcadeLevels[j],high=j===2?14.71:arcadeLevels[j+1]-.939;
    // The portal behind the W glass vault reaches the plaza here.
    // Keep the upper galleries continuous across the opening.
    const finish=side===1&&!j?108.634:end;
    const n=Math.round((finish-start)/(j===0?8.17:10.602));
    const width=(finish-start)/n;
    const x=.416;
    for(let i=0;i<n;i++){
      const a=start+i*width,b=a+width,c=(a+b)/2;
      const tone=tones[(i+3*j+(side<0?0:2))%tones.length];
      const wide=1.263+.359*Math.sin(.97*i-j);
      panel(a,b,x,low,high,tone,true,wide,1.73*j+3.172*i);
      if(!j){
        // End wall at the base and the returns are necessary even
        // where the survey includes an opening at the edge of the tower.
        f.span(a,b,(u,v)=>wall(f(u,.37),f(v,.37),low-.108,high-low+.127));
        entranceLeaves(ctx,f,c-1.316,c+1.316,.458,low,3.401,1);
      }
      panel(a,b,.512,high-.866,high,tone,false,1.739,1.43);
      rim(a,b,.54,high-.763,.018,warm,lamp);
      rim(a,b,.466,low+.096,.062,slate);
      if(i%3===0&&j===0){
        lettering(a+.29,a+1.739,.582,low+.401,2.609,artStart+3+i%2,ivory,side>0);
      }
      if(i%4===1&&j>0){
        const l=c-1.351;
        lettering(l,l+2.701,.541,low+.567,1.841,artStart+(i+j)%3,ivory,side>0);
      }
      if(i%3===2||j===1&&i===0){
        const n=1+(i+j)%4;
        for(let m=0;m<n;m++){
          const p=f(c+(m-(n-1)*.5)*.421,.545);
          k.tube(p,p,high-.483,high-.311,.072,warm,lamp,5);
        }
      }
      const p=f(a,.512);
      k.tube(p,p,low,high,.093,brass,k.solid,4);
      k.tube(p,p,high-.998,high-.908,.103,0xffd98b,lamp,4);
    }
  }
  floorLights(ctx,side,start,end);
}
function floorLights({k,lamp},side,start,end){
  const f=face(side);
  for(let i=0;i<28;i++){
    const s=start+(end-start)*(i+.384)/28;
    const a=f(s,1.41),b=f(s,2.521);
    k.beam(a,b,14.569,.156,.117,0xb0aa9e);
    k.tube(a,b,14.547,14.547,.027,0xffdaa4,lamp,4);
  }
}

function paving({k}){
  const left=[],right=[];
  const tiles=(a,b)=>{
    left.push(arcade(a,-arcade.half(a)));
    right.push(arcade(a,arcade.half(a)));
    for(const t of [-1,1]){
      if(t>0&&a<60.3&&b>42.564)continue;
      const p=u=>s=>arcade(s,t*(arcade.half(s)-u));
      k.floor([p(2.167)(a),p(2.167)(b),p(2.291)(b),p(2.291)(a)],ground+.01,0x938e83,k.solid);
    }
  };
  arcade.span(10.742,130.19,tiles);
  left.push(arcade(130.19,-arcade.half(130.19)));
  right.push(arcade(130.19,arcade.half(130.19)));
  k.floor([...left,...right.reverse()],ground,0xb9b4aa,k.deck,[streetWell.cut]);
  for(let s=10.966;s<129;s+=2.245){
    const w=arcade.half(s);
    k.beam(arcade(s,-w+.334),arcade(s,s>45.9&&s<58.65?1.748:w-.334),ground+.003,.045,.009,0x8d897f);
  }
}
function lowerStairs(ctx){
  const {k,paint,guard,lamp,wall,streetStart}=ctx;
  const {cut,at,run,width}=streetWell;
  stationFlight(ctx,streetWell);
  for(const [p,q]of [[cut[0],cut[1]],[cut[1],cut[2]],[cut[2],cut[3]]]){
    k.face(paint,p,q,ground-1.129,1.139,0xaa9f91);
    k.beam(p,q,ground-.041,.154,.169,slate);
    k.tube(p,q,ground+1.12,ground+1.12,.037,brass);
    k.tube(p,q,ground-.129,ground-.129,.029,warm,lamp);
    k.face(guard,p,q,ground+.021,1.09,0xa1c5cd);
    wall(p,q,ground-1.143,2.342);
    const n=Math.ceil(len(p,q)/1.562);
    for(let i=0;i<=n;i++){
      const v=mix(p,q,i/n);
      k.tube(v,v,ground+.04,ground+1.112,.034,brass,k.solid,5);
    }
  }
  k.face(paint,cut[0],cut[3],-5.182,5.331,0x584e45);
  wall(cut[0],cut[3],-5.182,5.213);
  k.face(k.solid,at(run+1.709,width),at(run+1.709,-width),-1.009,.828,0x443d39);
  k.sign(at(run+1.688,-1.523),at(run+1.688,1.523),-.773,.454,streetStart+1);
}
export function retailArcade(ctx){
  paving(ctx);arcadeBalconies(ctx);lowerStairs(ctx);
  for(const side of [-1,1])cladding(ctx,side);
  bakery(ctx);roofGarden(ctx,arcSurvey.garden);
  return barrel(ctx);
}

// The bakery is the glazed round end after passing gate 3. Its window
// band follows the bend from the plaza into the covered street.
const loaf=storefront(play.path([[-117.127,10.349],[-106.277,9.958],[-102.479,9.818],
  [-101.14,9.91],[-100.083,10.193],[-99.211,10.711],[-98.894,11.316],
  [-98.92,11.872],[-99.29,12.493],[-100.051,13.118],[-101.69,14.051],
  [-104.239,15.364],[-108.681,17.473],[-109.83,17.539]]));
function bakery(ctx){
  const {k,lamp,wall,streetStart,guard}=ctx;
  const {panel,rim,strip,fascia,lettering}=elevation(ctx,loaf);
  const w=loaf.lengthM;
  panel(0,w,.192,ground,3.609,0x7c5a38,true,1.133,4.68);
  fascia(0,w,.616,3.517,1.836,0xc2bcaf);
  rim(0,w,.636,4.18,.029,slate);
  for(const [h,H]of [[5.342,8.78],[10.381,13.694]]){
    panel(0,w,.212,h,H,0x658b84,true,1.256);
    fascia(0,w,.514,H,1.569,0xc1bcb0);
    rim(0,w,.536,H+.961,.025,slate);
    rim(0,w,.544,H+.177,.024,warm,lamp);
    for(let i=0;i<16;i++){
      const p=loaf((i+.226)*w/16,.329);
      k.tube(p,p,h+.017,H,.031,0x334948,k.solid,4);
    }
  }
  const seats=[];
  loaf.span(0,w,(a,b)=>{
    const p=loaf(a,.168),q=loaf(b,.168);
    wall(p,q,.115,3.51);
    k.tube(p,p,ground,3.65,.051,0x353832,k.solid,5);
    if(a>4.49&&a<w-2.774){
      const p=loaf(a,.262);
      k.tube(p,p,2.574,3.466,.016,brass,k.solid,4);
      k.tube(p,p,2.492,2.736,.126,warm,lamp,8);
    }
    seats.push(loaf(a,.547));
  },1.33);
  seats.push(loaf(w,.547));
  k.floor(seats,15.255,0xbbafa1,k.solid);
  lettering(9.51,22.361,.456,7.837,.859,streetStart+8,0xe9f8ea);
  panel(16.861,19.024,.689,3.783,5.969,slate);
  for(let i=0;i<2;i++){
    const start=k.signs.uv.length;
    lettering(16.974,18.915,.721,5.074-.606*i,.547,streetStart+8,paleCream);
    for(let j=start;j<k.signs.uv.length;j+=2)
      k.signs.uv[j]=i===0?.424*k.signs.uv[j]:.459+.541*k.signs.uv[j];
  }
  entranceLeaves(ctx,loaf,16.114,20.174,.226,ground,3.39,1);
  strip(15.614,20.754,.251,1.074,3.018,0x949694,guard);
  rim(15.612,20.75,1.074,3.031,.043,slate);
  for(const s of [14.981,20.948])streetPot(ctx,loaf(s,.829));
}
const paleCream=0xfff8e4;
function roofGarden({k,wall},outline){
  const centre=play(-120.6,16.351);
  const grass=outline.map(p=>mix(p,centre,.143));
  k.floor(grass,15.139,0x557433,k.foliage);
  for(let j=0;j<4;j++){
    const s=play(-114.576-j*4.992,12.853+j*1.576);
    k.tuft(s,15.081,1.731,.856,0x567640,8);
  }
  edges(grass,(a,b,i)=>{
    k.tube(a,b,15.869,15.869,.043,0x8c9692,k.solid,5);
    const n=Math.ceil(len(a,b)/2.22);
    for(let j=0;j<n;j++){
      const p=mix(a,b,j/n);
      k.tube(p,p,15.04,15.885,.026,slate,k.solid,4);
      if(i%2===1)k.tuft(mix(p,centre,.233),15.083,.816,.764,0x506d32);
    }
  });
}
