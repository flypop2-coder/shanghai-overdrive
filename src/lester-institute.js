import {linear} from './city-geometry.js';
import {frame,edges,pt} from './pujiang-detail.js';
import {lester as at,centralHall,lesterWings,lesterAnnex,auditorium} from './lester-site.js';
import {lesterPorch} from './lester-arcade.js';
import {lesterTower} from './lester-crown.js';
import {crest} from './lester-crests.js';

const ivory=0xe3d6bc,sand=0xd7c7ae,buff=0xcaba9f,shade=0x988674;
const brick=0xb07557,iron=0x645e51,base=0x9d8470;
const rise=4.243,wingTop=13.836,middleTop=18.08;
function shell({k,ls,walls},ring,H,color=sand,top=color){
  edges(ring,(a,b)=>k.face(ls.stone,a,b,-.303,H+.303,color));
  k.floor(ring,H,top,ls.stone);
  walls.push({ring,base:-.39,height:H+.33});
}

function parapet({k,ls},f,x,w,y){
  for(const t of [-1,1]){
    const a=x-w*t*.5,b=x;
    const L=f(a,.03),R=f(b,.03);
    const low=y-.017,high=y+.272;
    ls.stone.tri(pt(L,low),pt(R,low),pt(R,high),linear(sand));
    ls.stone.quad(pt(L,low),pt(R,high),pt(f(b,-.418),high),pt(f(a,-.418),low),linear(buff));
    k.tube(L,R,low,high,.087,ivory,ls.stone,5);
  }
}
// The projecting fins terminate in short fluted pinnacles, higher than
// the chevron parapet. Sills and spandrels sit behind the fins.
function pier({k,ls},f,x,y,H,deep){
  const w=deep?.383:.187,d=deep?.394:.243,cap=H+(deep?1.1:-.97);
  const ring=[f(x-w,-.025),f(x+w,-.025),f(x+w,d*.7),f(x+.373*w,d),f(x-.373*w,d),f(x-w,d*.7)];
  k.block(ring,y,cap-y,sand,ls.stone);
  if(y<1.17){
    k.block(ring.map(p=>[p[0]+(f(x,.022)[0]-f(x)[0]),p[1]+(f(x,.022)[1]-f(x)[1])]),
      .065,1.097,base,ls.stone);
  }
  if(deep){
    k.beam(f(x-w,d*.572),f(x+w,d*.572),H+.034,.397,.079,shade);
    for(let j=-2;j<=2;j++){
      const s=x+j*.118;
      k.beam(f(s-.026,d-.017*Math.abs(j)),f(s+.026,d-.017*Math.abs(j)),H+.147,.047,.853,0xb4a995);
    }
    k.tube(f(x,.129),f(x,.129),cap-.219,cap+.14,.297,ivory,ls.stone,8);
  }
}

function bank(ctx,f,units,width,start,top,motif){
  const {k,ls}=ctx,l=f.lengthM,w=l/units;
  const left=start===0?.046:5.128;
  if(!start){
    k.block([f(0,-.03),f(l,-.03),f(l,.102),f(0,.102)],.047,1.141,base,ls.stone);
    for(let j=0;j<3;j++)k.beam(f(0,.114),f(l,.114),.34+j*.398,.067,.034,shade);
    k.beam(f(0,.078),f(l,.078),1.16,.212,.094,buff);
  }
  for(let j=0;j<=units;j++){
    const x=w*(j+.5);
    pier(ctx,f,w*j,left,top,true);
    if(j===units)break;
    parapet(ctx,f,x,w,top);
    const space=(w-.984)/width;
    for(let t=0;t<width;t++){
      const u=x+(t+.5-width*.5)*space,a=u-space*.406,b=u+space*.406;
      if(t>0)pier(ctx,f,u-space*.5,left+.097,top,false);
      for(let level=start;level<(start===0?3:4);level++){
        const y=1.281+rise*level,h=2.381;
        ls.window(f(a,.036),f(b,.036),y,h);
        k.beam(f(a-.091,.048),f(b+.091,.048),y-.066,.246,.076,shade);
        k.beam(f(a-.061,.044),f(b+.061,.044),y+h,.141,.071,buff);
        if(y+h+2<top){
          ls.ribbed(f(a-.045,.057),f(b+.045,.057),y+h+.072,rise-h-.141);
        }
      }
    }
    if(motif>=0)crest(ctx,f,x,top-.971,(j+motif)%5);
    k.beam(f(x-w*.5,.016),f(x+w*.5,.016),top-1.591,.211,.116,buff);
    if(start===0){
      const p=f(w*j+.623,.696),q=f(w*j+1.101,.696);
      k.beam(p,q,.195,.167,.093,iron);
      k.face(k.lights,p,q,.26,.034,0xffcf7a);
    }
  }
}

function side(ctx,a,b,levels,w=2.419,ground=0,centers=null){
  const {k,ls}=ctx,f=frame(a,b),L=f.lengthM;
  const bays=centers??Array.from({length:Math.floor(L/w)},(_,i)=>(i+.5)*L/Math.floor(L/w));
  if(!ground){
    k.face(ls.stone,f(0,.021),f(L,.021),0,1.152,base);
    k.beam(f(0,.024),f(L,.024),1.142,.176,.057,buff);
  }
  for(const s of bays){
    const l=s-.59,r=s+.59;
    for(let j=ground;j<levels;j++){
      const y=1.337+rise*j;
      ls.window(f(l,.046),f(r,.046),y,2.389);
      k.beam(f(l-.045,.052),f(r+.044,.052),y-.061,.122,.074,shade);
      if(j+1<levels)ls.ribbed(f(l,.041),f(r,.041),y+2.391,1.772);
    }
    k.beam(f(l-.156,.063),f(l-.043,.063),1.14+ground*rise,.143,(levels-ground)*rise-.414,ivory);
  }
  k.beam(f(0,-.006),f(L,-.006),1.107+rise*levels,.311,.301,buff);
}

function penthouse({k},f,x,y,w,d,h){
  k.beam(f(x-w*.5,-d*.5),f(x+w*.5,-d*.5),y,d,h,0xb5a68f);
  k.beam(f(x-w*.5-.04,-d*.5),f(x+w*.5+.04,-d*.5),y+h,d+.084,.104,0xc7b9a7);
  for(let i=-1;i<=1;i++)k.beam(f(x-.508,.033),f(x+.508,.033),y+h*.62+.162*i,.102,.126,iron);
}
function condenser({k},f,x,y,n,depth){
  for(let i=0;i<n;i++){
    const s=x+i*1.596;
    k.beam(f(s-.644,depth),f(s+.644,depth),y,1.103,1.069,0xa3a39e);
    k.beam(f(s-.682,depth),f(s+.682,depth),y+1.064,1.139,.072,0xcfcfc9);
    const center=f(s,depth);
    k.tube(center,center,y+1.126,y+1.19,.423,iron,k.solid,9);
    k.beam(f(s-.4,depth),f(s+.4,depth),y+1.138,.468,.047,0x666c6c);
    k.beam(f(s-.524,depth+.588),f(s+.524,depth+.588),y+.268,.044,.514,0x737575);
  }
}

function teachingWing(ctx,ring,i){
  const {k}=ctx,west=i===0;
  shell(ctx,ring,wingTop,sand,brick);
  const fore=west?frame(ring[3],ring[4]):frame(ring[4],ring[3]);
  bank(ctx,fore,5,3,0,wingTop,west?3:0);
  // Three bays on the return, terminating just before the corner fins.
  const sideA=ring[west?2:3],sideB=ring[west?3:2];
  bank(ctx,frame(sideA,sideB),3,3,0,wingTop,west?1:4);
  const a=ring[west?1:2],b=ring[west?2:1];
  side(ctx,a,b,3);
  const back=frame(a,b);
  k.beam(back(0,-.098),back(back.lengthM,-.098),wingTop,.369,.551,buff);
  const x=west?22.08:2.1;
  condenser(ctx,back,x,wingTop,8,-1.45);
  condenser(ctx,back,x+2.89,wingTop,5,-3.47);
  k.beam(back(x-.71,-.772),back(x+12.17,-.772),wingTop+.281,.159,.194,0x665b51);
  penthouse(ctx,fore,west?24.912:4.07,wingTop,5.962,6.139,2.769);
}

function core(ctx){
  const {k}=ctx;
  shell(ctx,centralHall,middleTop,sand,0x918a80);
  for(const t of [-1,1]){
    const a=t<0?-13.668:5.542,b=t<0?-5.542:13.668;
    bank(ctx,frame(at(a,8.94),at(b,8.94)),2,2,1,middleTop,-1);
    const u=t*13.74;
    side(ctx,at(u,8.918*t-2.1),at(u,-8.918*t-2.1),4,2.524,3);
    penthouse(ctx,frame(at(-14,-5.9),at(14,-5.9)),14+t*7.89,middleTop,8.367,5.808,2.199);
  }
  side(ctx,centralHall[0],centralHall[1],4,2.47,3);
  condenser(ctx,frame(at(-12,-3.173),at(12,-3.173)),.126,middleTop,4,1.2);
  condenser(ctx,frame(at(-12,-3.173),at(12,-3.173)),18.526,middleTop,4,0);
  lesterPorch(ctx);lesterTower(ctx);
}

function rearHall(ctx){
  const {k,ls}=ctx,cap=10.496;
  shell(ctx,auditorium,cap);
  for(const t of [-1,1]){
    const x=t>0?9.35:-9.32;
    const f=frame(at(x,-25.5+t*12.18),at(x,-25.5-t*12.18));
    for(let i=0;i<6;i++){
      const u=i*3.982+2.144;
      for(let j=-1;j<=1;j++){
        const s=u+j*.883;
        ls.window(f(s-.387,.049),f(s+.387,.049),1.96,5.481);
      }
      const face=(v,d)=>f(u+v,d+.139);
      k.beam(face(-1.69,.034),face(-1.534,.034),1.4,.327,6.79,ivory);
      k.beam(face(-1.478,0),face(1.478,0),1.86,.249,.121,buff);
      for(const s of [-1,1])k.tube(face(s*1.379,0),face(0,0),7.49,8.039,.153,ivory,ls.stone,5);
    }
  }
  side(ctx,auditorium[0],auditorium[1],2);
  // The restored multifunction room has three ranks of north light.
  for(let j=0;j<3;j++){
    const v=-36.013+j*7.327,y=cap+.014,h=y+1.872;
    for(const [L,R]of [[-8.66,-1.21],[-.81,8.63]]){
      const a=at(L,v),b=at(R,v),c=at(R,v+7.284),d=at(L,v+7.284);
      k.solid.quad(pt(a,h),pt(b,h),pt(c,y),pt(d,y),linear(0xd6c9b7));
      ls.stone.tri(pt(a,h),pt(a,y),pt(d,y),linear(buff));
      ls.stone.tri(pt(b,h),pt(b,y),pt(c,y),linear(buff));
      for(let i=0;i<4;i++){
        const w=(R-L)/4;
        ls.window(at(L+i*w,v),at(L+(i+1)*w,v),y,h-y);
      }
      k.beam(a,b,h-.019,.111,.097,iron);
    }
  }
  k.beam(at(-1.01,-36.12),at(-1.01,-14.01),cap,.418,1.967,shade);
}
function annex(ctx){
  const {k}=ctx,ring=lesterAnnex,h=17.665;
  shell(ctx,ring,h,0xc8baa7,0x746e68);
  edges(ring,(a,b,i)=>{
    if(i===1||i===5||i===0)side(ctx,a,b,4,i===1?2.61:2.926);
    else if(i===4)side(ctx,a,b,4);
    k.beam(a,b,h,.421,.662,ivory);
  });
  const f=frame(ring[1],ring[2]);
  penthouse(ctx,f,12.36,h,9.381,7.967,3.15);
  penthouse(ctx,f,41.6,h,7.391,6.724,3.15);
  condenser(ctx,f,10.3,h,9,-12);
}
export function lesterInstitute(ctx){
  core(ctx);
  lesterWings.forEach((ring,i)=>teachingWing(ctx,ring,i));
  rearHall(ctx);annex(ctx);
}
