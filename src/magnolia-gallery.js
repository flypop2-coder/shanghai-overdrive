import {pt} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {western as f,elevation,river} from './magnolia-fronts.js';

const slate=0x3c4045,nickel=0xb6b2a9,brown=0x53473b,light=0xffdfa2;
const brass=0xad8852;

// The upper edge follows the shopfront, narrowing at its returns to
// the coffee shop and the southern façade. No supports in the sightline
// across the middle of the public stair and its two surface approaches.
function balcony({k,retail,lamp,guard},h,index){
  const start=74.781,end=159.84;
  const out=s=>.468+(2.09+.126*index)*Math.min(1,(s-start)/7.642,(end-s)/9.421);
  const at=(s,d=0)=>f(s,out(s)+d);
  const top=h+1.087;
  f.span(start,end,(s,S)=>{
    const p=at(s),q=at(S),a=f(s,.047),b=f(S,.047);
    const soffit=(y,tone)=>k.solid.quad(pt(p,y),pt(q,y),pt(b,y),pt(a,y),linear(tone));
    soffit(h,0x726455);soffit(top,nickel);
    retail.panel(retail.metal,p,q,h,top,s/2.352,S/2.352,0xbcb6ab);
    k.tube(p,q,h+.026,h+.026,.039,slate,k.solid,5);
    k.tube(p,q,top,top,.034,nickel,k.solid,5);
    k.tube(p,q,top-.233,top-.233,.012,0x6c645c,k.solid,4);
    const l=at(s,-.19),r=at(S,-.19);
    k.tube(l,r,h-.018,h-.018,.016,light,lamp,5);
    // Set back the glass from the stone cap to make room for the
    // planted edge and leave clear gaps in front of exterior signs.
    if(index<2){
      k.face(guard,l,r,top,1.151,0x9bb3ae);
      k.tube(l,r,top+1.154,top+1.154,.036,0xa6a08f,k.solid,5);
      k.tube(l,l,top,top+1.157,.021,0x545f61,k.solid,4);
      k.beam(at(s,-.088),at(S,-.088),top,.396,.264,0x625c4d);
      k.tube(p,q,top+.074,top+.074,.019,0xffecbc,lamp,4);
    }else{
      k.beam(l,r,top-.039,.419,.352,nickel);
      k.face(guard,l,r,top+.307,.726,0xb5cecb);
      k.tube(l,r,top+1.049,top+1.049,.031,0x9a9895,k.solid,5);
    }
  },1.578);
  for(let s=80.18;s<154.89;s+=2.641){
    const p=at(s,-.965);
    k.tube(p,p,h-.111,h,.102,slate,k.solid,6);
    k.tube(p,p,h-.136,h-.111,.084,0xffeabd,lamp,6);
  }
  if(index>1)return;
  for(let i=0;i<143;i++){
    const s=78.48+i*.538;
    if(s>150&&index===0||s>82&&s<88)continue;
    const v=Math.sin(s*1.516+index*9.35);
    k.tuft(at(s,-.07),top+.133,.413+.059*v,.388+.075*v,
      [0x7d9448,0x708137,0x5d7534,0x7b8f46][(i+index*3)%4],5);
    if(i%4===0)k.tuft(at(s,.114),top-.029,.144,.401,0x899a36,5);
  }
  for(const s of [81.126,91.36,99.09,107.31,120.65,128.424,138.95,147.17,154.3]){
    const p=at(s,-.898);
    k.tube(p,at(s+1.08,-1.14),top,top+3.916,.163,0xada998,k.solid,7);
  }
}

function publicFront(ctx){
  const {k,guard,lamp}=ctx;
  const e=elevation(ctx,f);
  for(let j=0;j<3;j++){
    const h=.169+j*5;
    if(j)e.panel(74.63,163.97,.406,h,h+3.502,nickel,true,1.551,17.6+j*13.973);
    else for(const [a,b]of [[74.63,81.13],[91.45,163.97]])
      e.panel(a,b,.406,h,h+3.502,nickel,true,1.321,17.6);
    for(let [i,s]of [75.45,82.773,91.123,98.716,107.79,116.074,124.137,133.691,140.569,148.44,156.24].entries()){
      const d=6.212;
      if(!j&&s>81&&s<91.5)continue;
      const tone=[0x786351,0x223033,0x99402c,0x474747,0x8e6a4f][(i+3*j)%5];
      e.panel(s,s+d,.487,h+2.625,h+3.414,tone,false,1.52);
      e.rim(s+.123,s+d-.152,.535,h+3.359,.017,0xffdfa2,lamp);
      if(j===0){
        const p=s+d*.5,door=(b,c,o=.576)=>f(p+b,o+c);
        for(let v of [-1,1]){
          const a=door(v*.047,0),b=door(v*1.026,0);
          k.face(guard,a,b,.173,2.579,0x78878f);
          k.beam(a,b,.164,.092,.087,slate);
          k.tube(a,a,.157,2.726,.035,0x3e3c36,k.solid,4);
          k.tube(b,b,.157,2.726,.04,nickel,k.solid,5);
          const handle=door(v*.205,.079);
          k.tube(handle,handle,.721,1.778,.024,brass,k.solid,6);
        }
        if(i!==1){
          const q=f(s,.744);
          k.tube(q,q,.148,3.871,.176,nickel,k.solid,8);
          k.tube(q,q,.143,.387,.194,slate,k.solid,8);
          k.tube(q,q,.362,.383,.2,0xffdc95,lamp,8);
        }
      }
      if((i+j)%3===2){
        const a=s+.048,b=a+1.377;
        e.lettering(a,b,.511,h+.188,2.313,ctx.artStart+3+(i+j)%2,0xeee3ca);
      }
    }
    balcony(ctx,4.102+5*j,j);
  }
  // Portal on the axis of the covered commercial passage.
  e.fascia(81.142,91.455,1.032,3.168,.856,0x474344);
  e.lettering(83.563,89.07,1.091,3.328,.477,ctx.streetStart+4);
  for(const s of [81.15,91.412])k.tube(f(s,.936),f(s,.936),.155,3.17,.321,0xc5bbb1);
  e.fascia(90.94,132.973,.498,6.361,.98,0x283e49);
  e.rim(92.03,132.84,.509,6.455,.037,0xffc275,lamp);
  for(let i=0;i<7;i++){
    const a=94.733+i*5.73;
    e.lettering(a,a+3.666,.576,6.51,.557,ctx.artStart+i%3);
  }
}
function waterfront(ctx){
  const {k,lamp}=ctx;
  const e=elevation(ctx,river);
  e.panel(0,104.79,.376,.156,3.513,nickel,true,1.52,7.77);
  e.fascia(.061,104.869,.749,3.533,1.525,nickel);
  e.panel(.041,103.881,.42,5.131,8.516,0x705044,true,1.75);
  e.fascia(.04,103.96,.528,8.543,1.411,nickel);
  for(let i=0;i<9;i++){
    const a=5.664+i*10.674;
    e.panel(a,a+8.754,.469,.216,3.36,nickel,true,1.174,6.671*i);
    e.rim(a,a+8.754,.564,3.295,.031,light,lamp);
    e.panel(a,a+8.754,.547,2.647,3.234,i<3?slate:i<7?brown:0x983c27);
    k.tube(river(a-.121,.57),river(a-.121,.57),.149,3.532,.156,0xb0aa9d);
    if(i%2===0)e.lettering(a+.2,a+1.873,.58,.247,2.27,ctx.artStart+3+i%2);
  }
  e.fascia(64.31,104.588,.766,4.008,.81,0xa12526);
  e.rim(65,104.55,.775,4.728,.033,0xf06141,lamp);
  e.lettering(15.889,24.125,.84,3.991,.549,ctx.streetStart+4);
  for(let x=9.66;x<78;x+=3.316){
    const p=river(x,.58);
    k.tube(p,p,3.097,3.491,.093,slate);
    k.tube(p,p,3.081,3.104,.081,light,lamp,7);
  }
}

export function commercialGallery(ctx){
  publicFront(ctx);waterfront(ctx);
}
