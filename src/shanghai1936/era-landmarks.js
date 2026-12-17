import {towers,spineHeight} from './broadway-plan.js';
import {hotels,cap,hallLight} from './bund-hotels.js';
import {departments} from './arcade-survey.js';
import {companyFacade} from './arcade-architecture.js';
import {sunExterior} from './nanking-street.js';
// Bund & Nanking Road, late 1936. Metres, main frontage +Z.
// Footprints are fitted envelopes, not cadastral boundaries. Elevations, signage,
// roof plant and lighting reconstructed from period views, not exact surveys.
// https://www.shanghai.gov.cn/nw5827/20200905/0001-5827_632318.html  Cathay copper roof
// https://m.thepaper.cn/newsDetail_forward_5791742  Palace after the rooftop fire
// https://m.thepaper.cn/baijiahao_17096553  Customs House clock
// https://www.pipcn.net/research/201012/14594.htm  HSBC portico
// https://ghzyj.sh.gov.cn/gzdt/20240517/cbd52398e2ba44379a76ba12e813e8dc.html  Broadway
// https://www.cnr.cn/shanghai/tt/20170827/t20170827_523920698.shtml  Park Hotel
// https://www.adstyle.com.cn/architecture/news_1834ae1753e424a7.html  Grand Theatre
// https://www.cnr.cn/shanghai/tt/20191206/t20191206_524887845.shtml  Daxin
// https://www.zs.gov.cn/ywb/landscape/touristsights/content/post_2368685.html  Sincere
// https://mzj.sh.gov.cn/lnb-wsws/20231204/c6c7b33e371847178599e3b641a9a440.html  Sun Sun
// https://www.thepaper.cn/newsDetail_forward_19007857  Wing On
import * as T from 'three';

export const historicLots={
  cathay:[49,87,77],palace:[24,86,30],customs:[47,77,76.2],hsbc:[93,72,60],
  broadway:[73,54,76.7],park:[35,33.6,83.8],grand:[31,53,29],
  ...Object.fromEntries(Object.values(departments).map(q=>[q.id,[q.w,q.d,q.h]])),daxin:[57.912,67.056,42.672],
  yokohama:[30,48,30],jardine:[65,50,29],club:[39,56,33],
};
const pi=Math.PI, tau=2*pi, sin=Math.sin,cos=Math.cos;
const stone=0xc5b8a3,ash=0xa89d8d,pale=0xe0d4bb,dark=0x554d45,iron=0x3e4240,
  sand=0xbba486,grey=0x9d9587,clay=0x8a493c,verdigris=0x3d7569;
const signs=[
  ['華懋飯店','CATHAY HOTEL'],['匯中飯店','PALACE HOTEL'],
  ['香港上海滙豐銀行','HONGKONG & SHANGHAI BANKING CORPORATION'],['江海關','CUSTOM HOUSE'],
  ['國際飯店','PARK HOTEL'],['百老匯大廈','BROADWAY MANSIONS'],
  ['先施公司','THE SINCERE CO. LTD.'],['永安公司','WING ON CO. LTD.'],['七重天','WING ON'],
  ['新新公司','SUN SUN CO. LTD.'],['大新公司','THE SUN CO. LTD.'],['大光明大戲院','GRAND THEATRE'],
  ['橫濱正金銀行','YOKOHAMA SPECIE BANK'],['怡和洋行','JARDINE MATHESON & CO.'],['上海總會','SHANGHAI CLUB']
];
// All buildings, including illuminated signs, share a single packed texture per time of day.
const atlases=new Map();
function getAtlas(night){
  if(atlases.has(night))return atlases.get(night);
  const canvas=typeof document!=='undefined'?document.createElement('canvas'):null;
  const uv={},size=1536;
  if(canvas)canvas.width=canvas.height=size;
  const c=canvas?.getContext('2d');
  function tile(key,x,y,w,h,paint) {
    uv[key]=[(x+2)/size,1-(y+h-2)/size,(x+w-2)/size,1-(y+2)/size];
    if(!c)return;
    c.save();c.translate(x,y);c.beginPath();c.rect(0,0,w,h);c.clip();paint(w,h);c.restore();
  }
  function fill(col,x,y,w,h){c.fillStyle=col;c.fillRect(x,y,w,h);}
  function title(t,x,y,sz,w,color,face='Georgia, "Songti SC", serif'){
    c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.font='700 '+sz+'px '+face;c.fillText(t,x,y,w);
  }
  for(let i=0;i<12;i++)tile(i,i*128,0,128,192,(w,h)=>{
    const lit=night && (i%4===3||i>=10),shop=i>=10;
    const frame=i<4?'#3d3730':i<8?'#958879':'#40362e';
    fill('#473e35',0,0,w,h);
    let g=c.createLinearGradient(0,9,28,180);
    const colors=lit?['#986b42','#ffd696','#fcc47e']:night?['#191c21','#2c3032','#16151a']:
      [['#474f51','#899398','#383537'],['#363d40','#5f6c70','#343538'],['#565044','#938370','#54483d'],['#473e36','#a7957a','#585248']][i%4];
    colors.forEach((s,k)=>g.addColorStop(k/2,s));
    fill(g,5,6,118,179);
    if(shop){
      fill(night?'#904524':'#544238',8,10,112,160);
      if(i===10){
        for(let j=0;j<18;j++){
          const xx=9+j%6*19,yy=52+Math.floor(j/6)*46,hh=14+j%4*3;
          fill(['#af9979','#8e452e','#997160','#553929'][j%4],xx,yy-hh,16,hh+6);
          fill('#d1bf9c',xx+1,yy-hh,14,2);
          fill('#be9f76',xx+5,yy-hh*.6,6,5);
        }
        for(let j=0;j<3;j++)fill('#30251e',6,58+46*j,116,6);
      }else{
        fill('#312219',9,28,110,122);
        for(let k=0;k<2;k++){
          c.save();c.translate(k?86:42,80+k*13);c.rotate(k?-.077:.084);
          c.beginPath();c.arc(0,-29,7,0,tau);c.fillStyle='#ceaf86';c.fill();
          c.fillStyle=k?'#996e3b':'#794033';
          c.beginPath();c.moveTo(-12,-21);c.lineTo(12,-21);c.lineTo(7,1);c.lineTo(17,51);c.lineTo(-17,51);c.lineTo(-7,0);c.fill();
          fill('#dfb485',-8,-2,16,4);fill('#dfb485',-4,-20,8,8);c.restore();
        }
        fill('#9d7151',8,144,112,6);
      }
      fill('#e5ae5a',3,4,122,4);
      for(const x of [26,93]){
        const gl=c.createRadialGradient(x,22,2,x,22,47);
        gl.addColorStop(0,night?'#fff2bd':'#c3a37d');gl.addColorStop(1,'rgba(254,184,74,0)');
        fill(gl,x-47,-25,94,94);
      }
    }else if(i%3===1||lit){
      for(let j=0;j<10;j++)fill(j%2?'#fff8de29':'#24222129',8+j*11,9,7,177);
      fill(lit?'#774f3077':'#bfb2a4bb',6,6,w-12,i%2?72:35);
    }
    const count=i%2?3:2;
    for(let j=0;j<=count;j++)fill(frame,4+j*118/count,6,4,179);
    for(const y of shop?[29,157]:[45,111,181])fill(frame,5,y,118,5);
    if(shop){
      c.fillStyle=night?'#ffe1ae14':'#ccdaff29';
      c.beginPath();c.moveTo(56,6);c.lineTo(122,6);c.lineTo(72,114);c.lineTo(15,114);c.fill();
    }
    fill('#201b166e',5,5,118,10);fill('#201b165b',5,9,7,175);
    fill('#e2d7bbad',0,184,128,8);
  });
  tile('lamp',512,1148,96,128,(w,h)=>{
    fill('#4b3527',0,0,w,h);fill(night?'#ffd17b':'#d5ad68',5,5,86,117);fill(night?'#fff8c7':'#ffe7a9',12,15,72,98);
    fill('#593926',45,3,5,122);fill('#593926',3,36,90,5);
  });
  tile('dial',0,192,256,256,(w,h)=>{
    fill(night?'#68583e':'#a69d8e',0,0,w,h);c.translate(128,128);
    for(const [r,col] of [[125,'#2d2a28'],[114,'#b09970'],[108,'#352c29'],[103,night?'#ffdfa0':'#e9dbbb']]){
      c.beginPath();c.arc(0,0,r,0,tau);c.fillStyle=col;c.fill();
    }
    for(let i=0;i<60;i++){
      fill('#271e1a',-1.7,-100,3.4,i%5?5:13);
      if(i%5===0)title(['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i/5],0,-73,21,40,'#271e1a');
      c.rotate(tau/60);
    }
    c.rotate(-.97);fill('#2a231c',-5,-63,10,75);
    c.rotate(2.02);fill('#2a231c',-3,-87,6,100);
  });
  for(let i=0;i<signs.length;i++){
    const [cn,en]=signs[i],tone=['#27372f','#4d2d27','#38252b','#2a3033'][i%4];
    const gold=night?'#ffefb9':'#efce8e',glow=night?'#ffab5b':'#bf9359';
    tile('s'+i,i%3*512,448+Math.floor(i/3)*140,512,140,(w,h)=>{
      fill(tone,0,0,w,h);fill(glow,6,5,w-12,3);fill(glow,6,h-8,w-12,3);
      if(night){c.shadowColor='#ff9943';c.shadowBlur=12;}
      if(i===11){
        fill(night?'#ffe8b5':'#dfd1b5',4,14,w-8,h-28);
        title('G R A N D   T H E A T R E',256,72,67,474,'#412c21','Arial');
      }else{
        title(Array.from(cn).reverse().join(' '),256,51,60,460,gold);
        title(en,256,107,35,469,gold);
      }
    });
    tile('v'+i,256+i*84,192,84,256,(w,h)=>{
      fill(night&&i>5?'#722c21':tone,0,0,w,h);fill(glow,5,5,2,246);fill(glow,77,5,2,246);
      if(night){c.shadowColor='#ff4926';c.shadowBlur=12;}
      Array.from(cn).forEach((s,k)=>title(s,42,10+(k+.5)*236/cn.length,Math.min(61,232/cn.length),64,gold));
    });
  }
  tile('theatre',0,1148,512,388,(w,h)=>{
    // Original film-reel and searchlight motif, no cast likeness or modern poster.
    fill('#4e2825',0,0,w,h);
    for(let k=0;k<14;k++){
      c.beginPath();c.moveTo(260,250);c.lineTo(260+600*cos(k*tau/14),250+600*sin(k*tau/14));c.lineTo(260+600*cos((k+.48)*tau/14),250+600*sin((k+.48)*tau/14));c.fillStyle='#ab5834';c.fill();
    }
    c.save();c.translate(256,138);
    for(const r of [108,95,88]){c.beginPath();c.arc(0,0,r,0,tau);c.fillStyle=r===95?'#422618':'#f0d492';c.fill();}
    for(let i=0;i<5;i++){c.beginPath();c.arc(0,-54,25,0,tau);c.fillStyle='#442c2a';c.fill();c.rotate(tau/5);}
    c.restore();fill('#251f1e',0,257,w,131);title('映   放   日   今',256,300,62,469,'#eed99d');
    title('N O W   S H O W I N G',256,360,34,483,'#ebb975');
  });
  const map=c?new T.CanvasTexture(canvas):null;
  if(map){map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;}
  let masonry=null;
  if(c){
    const raw=new Uint8Array(256*256*4);
    let seed=38967;
    const rand=()=>{seed=Math.imul(48271,seed)>>>0;return seed/4294967296;};
    const tones=Array.from({length:64},()=>Math.floor(rand()*12));
    for(let j=0;j<256;j++)for(let i=0;i<256;i++){
      const row=j>>4,col=(i+(row&1)*32)%256;
      const n=(i+256*j)*4,shade=tones[4*row+(col>>6)];
      const joint=(j%16===0||col%64===0)?26:j%16===1?0:5;
      const value=Math.min(255,255-shade-joint+Math.floor(rand()*18)-8);
      raw[n]=raw[n+1]=raw[n+2]=value;
      raw[n+3]=255;
    }
    masonry=new T.DataTexture(raw,256,256);
    masonry.wrapS=masonry.wrapT=T.RepeatWrapping;
    masonry.minFilter=T.LinearMipmapLinearFilter;masonry.magFilter=T.LinearFilter;
    masonry.generateMipmaps=true;masonry.needsUpdate=true;
  }
  const a={map,masonry,uv,refs:0};
  atlases.set(night,a);
  return a;
}

function rect(w,d,x=0,z=0,corner=0,r=0,n=1) {
  const L=x-w/2,R=x+w/2,F=z+d/2,B=z-d/2;
  if(!corner)return [[L,F],[R,F],[R,B],[L,B]];
  const ring=[];
  if(corner>0)ring.push([L,F]);else ring.push([L,B]);
  for(let i=0;i<=n;i++){
    const a=(corner>0?i:n-i)*pi*.5/n;
    ring.push([x+corner*(w/2-r+r*sin(a)),F-r+r*cos(a)]);
  }
  if(corner<0)ring.push([R,F]);ring.push([R,B]);if(corner>0)ring.push([L,B]);
  return ring;
}
function circle(x,z,r,n=16,phase=0){
  return Array.from({length:n},(_,i)=>[x+r*sin(i*tau/n+phase),z+r*cos(i*tau/n+phase)]);
}
function center(r){
  const x=r.map(p=>p[0]),z=r.map(p=>p[1]);
  return [(Math.min(...x)+Math.max(...x))/2,(Math.min(...z)+Math.max(...z))/2];
}
function grow(r,w){
  const [x,z]=center(r),h=Math.max(...r.map(p=>p[0]))-x,d=Math.max(...r.map(p=>p[1]))-z;
  return r.map(([a,b])=>[a+(a-x)*w/h,b+(b-z)*w/d]);
}

export function eraLandmark(id,night=false){
  if(Object.hasOwn(departments,id))return companyFacade(departments[id],night);
  if(id==='daxin')return sunExterior(night);
  if(!Object.prototype.hasOwnProperty.call(historicLots,id))throw new RangeError('Unknown 1936 landmark '+id);
  const [W,D,H]=historicLots[id],F=D/2,R=W/2;
  const atlas=getAtlas(night);
  const out=new T.Group();out.name='1936 · '+id;
  const P=[],C=[],G=[],U=[],colors=new Map();
  function face(a,b,c,d,col,tex){
    if(tex!==undefined){
      const [l,j,r,k]=atlas.uv[tex];
      G.push(...a,...b,...c,...a,...c,...d);U.push(l,j,r,j,r,k,l,j,r,k,l,k);
      return;
    }
    if(!colors.has(col))colors.set(col,new T.Color(col).toArray());
    const v=colors.get(col);
    P.push(...a,...b,...c);C.push(...v,...v,...v);
    if(d){P.push(...a,...c,...d);C.push(...v,...v,...v);}
  }
  function lift([x,z],y){return [x,y,z];}
  function shell(r,y,t,col=stone,roof=grey,end=r){
    if(id==='broadway'&&roof!==null&&end.length>8){
      for(const [a,b,c]of T.ShapeUtils.triangulateShape(end.map(([u,v])=>new T.Vector2(u,v)),[]))
        face(lift(end[a],t),lift(end[b],t),lift(end[c],t),null,roof);
      roof=null;
    }
    for(let i=0;i<r.length;i++){
      const j=(i+1)%r.length;
      face(lift(r[i],y),lift(r[j],y),lift(end[j],t),lift(end[i],t),col);
      if(roof!==null && i && j)face(lift(end[0],t),lift(end[i],t),lift(end[j],t),null,roof);
    }
    return r;
  }
  function block(x,z,w,d,y,t,col,cap=col){return shell(rect(w,d,x,z),y,t,col,cap);}
  function drum(x,z,r,y,t,col,n=16,r2=r){
    const a=circle(x,z,r,n);
    return shell(a,y,t,col,col,r===r2?a:circle(x,z,r2,n));
  }
  function band(r,y,gap=.35,h=.42,col=pale){
    shell(grow(r,gap*.6),y-h,y-h*.67,dark,dark);
    shell(grow(r,gap),y-h*.67,y,col,col);
  }
  function dome(x,z,r,y,h,col,n=20){
    let a=0;
    for(const b of [.22,.46,.74,1,1.22,1.4,1.53]){
      drum(x,z,r*cos(a),y+h*sin(a),y+h*sin(b),col,n,r*cos(b));a=b;
    }
  }
  function wall(a,b){
    const len=Math.hypot(b[0]-a[0],b[1]-a[1]),u=(b[0]-a[0])/len,v=(b[1]-a[1])/len;
    const p=(s,q)=>[a[0]+s*u-q*v,a[1]+s*v+q*u];
    const plate=(s,y,w,h,q,col,k)=>{
      const l=p(s-w/2,q),r=p(s+w/2,q);
      face(lift(l,y),lift(r,y),lift(r,y+h),lift(l,y+h),col,k);
    };
    const beam=(s,y,w,h,q,d,col)=>{
      const l=s-w/2,r=s+w/2;
      const loop=[p(l,q),p(r,q),p(r,q-d),p(l,q-d)];
      shell(loop,y,y+h,col,col);
      face(lift(loop[0],y),lift(loop[3],y),lift(loop[2],y),lift(loop[1],y),col);
    };
    function arch(s,y,w,h,q,col){
      for(let j=0;j<12;j++){
        const pt=(i,r,H)=>lift(p(s+cos(i*pi/12)*r,q),y+sin(i*pi/12)*H);
        face(pt(j,w,h),pt(j+1,w,h),pt(j+1,w+.22,h+.2),pt(j,w+.22,h+.2),col);
      }
      beam(s,y+h-.18,.37,.53,q+.07,.22,col);
    }
    return {p,len,beam,plate,arch};
  }
  function around(r,f){
    for(let i=0;i<r.length;i++)f(wall(r[i],r[(i+1)%r.length]),i);
  }
  const front=(r,i=0)=>wall(r[i],r[(i+1)%r.length]);
  function sign(w,s,y,width,h,k,d=.42){
    w.beam(s,y-.07,width+.19,h+.14,d,d+.04,iron);
    w.plate(s,y,width,h,d+.025,0,k);
  }
  let seed=Object.keys(historicLots).indexOf(id)*127;
  function glass(kind) {
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const r=seed/4294967296;
    if(kind===8)return r<.35?6:r<.7?8:3;
    if(kind===10)return r<.5?10:11;
    return kind+Math.floor(r*4);
  }
  function stack(r,y,t,floors,col=stone,bay=3.8,opt={}){
    shell(r,y,t,col);
    const {g=0,wide=.5,high=.6,piers=false,arch=false,ribs=0,trim=pale,ledges=true}=opt;
    const h=(t-y)/floors;
    around(r,({len,beam,plate,arch:arc},i)=>{
      if(opt.skip?.includes(i)||len<1.1)return;
      const n=Math.max(1,Math.round(len/bay)),dx=len/n;
      for(let j=0;j<n;j++){
        const s=(j+.5)*dx,w=dx*wide;
        if(piers && j>0)beam(j*dx,y,Math.min(.76,dx*.24),t-y,.19,.24,piers);
        for(let k=0;k<floors;k++){
          const base=y+h*k,py=base+(g===10?.033:(1-high)*.55)*h;
          if(ribs)plate(s,base+.03,dx*.8,h-.06,.025,ribs);
          plate(s,py-.04,w+.17,h*high+.11,.048,dark);
          plate(s,py,w,h*high,.079,0,glass(g));
          if(ledges && (i===0||bay>=4.4))beam(s,py-.11,w+.33,.16,.23,.25,trim);
          if(arch && k===floors-1)arc(s,py+h*high-.05,w*.52,h*(1-high)*.36,.1,trim);
        }
      }
    });
    return r;
  }
  function pillar(x,z,y,t,r,col=stone){
    drum(x,z,r*1.33,y,y+.39,ash,12);
    drum(x,z,r*1.13,y+.39,y+.66,pale,12,r);
    drum(x,z,r,y+.66,t-.96,col,12,r*.83);
    drum(x,z,r*.93,t-.96,t-.76,ash,12);
    drum(x,z,r,t-.76,t-.32,pale,12,r*1.27);
    block(x,z,2.7*r,2.7*r,t-.32,t,pale);
  }
  function lamp(w,s,y,q=.43) {
    w.beam(s,y+.26,.12,.12,q+.05,q+.1,dark);
    w.beam(s,y+.15,.09,.17,q+.04,.12,dark);
    w.beam(s,y+.10,.42,.08,q+.21,.42,iron);
    w.beam(s,y-.42,.31,.52,q+.14,.3,dark);
    w.beam(s,y-.47,.41,.08,q+.21,.42,iron);
    w.plate(s,y-.4,.31,.5,q+.17,0,'lamp');
  }
  function entrance(w,s,y,width,h,idx,span=1){
    const n=span*2+1,d=width/n;
    w.beam(s,y,width+.65,h,.27,.38,dark);
    for(let j=0;j<n;j++){
      const x=s+(j-span)*d;
      w.plate(x,y+.09,d-.18,h-.23,.3,0,glass(8));
      if(span && j<n-1)w.beam(x+d*.5,y,.2,h,.39,.28,sand);
    }
    w.beam(s,y+h,width+1.6,.21,1.72,1.85,dark);
    w.beam(s,y+h+.19,width+1.7,.11,1.76,1.84,sand);
    sign(w,s,y+h+.42,width+.45,1.41,'s'+idx,.54);
    for(const k of [-1,1]){
      const p=s+k*(width/2+.78);
      w.beam(p,y,.49,h,.25,.3,ash);
      w.beam(p,y,.59,.4,.36,.41,stone);
      w.beam(p,y+h-.36,.67,.29,.41,.49,stone);
      lamp(w,p,y+2.8,.79);
    }
  }
  function skylight(x,z,w,d,y){
    block(x,z,w,d,y,y+.68,grey);
    shell(rect(w+.18,d+.18,x,z),y+.68,y+2.04,0x586360,0x455454,rect(.52,d-.73,x,z));
    for(let i=-d*.5;i<=d*.5;i+=1.31){
      const a=rect(w+.27,.14,x,i+z);
      shell(a,y+.69,y+2.11,iron,iron,rect(.54,.16,x,i+z));
    }
  }
  function coping(r,y){
    around(r,w=>{
      w.beam(w.len/2,y,w.len,.79,.08,.34,ash);
      w.beam(w.len/2,y+.74,w.len,.18,.19,.6,pale);
    });
  }
  const main=rect(W,D);
  const frontWall=front(main);
  if(id==='cathay'){
    const body=hotels.cathay;
    stack(body,0,6.8,1,grey,4.3,{g:10,wide:.77,high:.72});
    band(body,6.75,.4,.53);
    stack(body,6.8,37.6,7,stone,3.91,{g:0,wide:.57,high:.58,piers:stone});
    band(body,37.6,.42,.41);
    const upper=grow(body,-.44);
    stack(upper,37.6,47.9,2,stone,3.91,{piers:pale,wide:.56,arch:true,high:.57});
    band(upper,47.9,.64,.8);
    const faceC=front(body,1),axis=faceC.len*.5;
    for(let i of [-1,1]){
      faceC.beam(axis+i*3.81,35.99,.32,7.36,.29,.85,pale);
      faceC.beam(axis+i*6.71,38.04,.42,4.19,.28,.83,pale);
    }
    faceC.beam(axis,37.6,6.38,9.12,.33,.6,ash);
    faceC.plate(axis,37.74,5.72,7.17,.39,0,0);
    faceC.arch(axis,44.96,2.84,1.47,.42,pale);
    for(let i of [3,5]){
      const w=front(body,i);
      for(let j=0;j<4;j++)w.beam(6.8+j*(w.len-13.6)/3,6.87,1.32,31.7,.32,.45,pale);
      entrance(w,w.len*.52,0,10.8,4.51,0);
      sign(w,w.len*.52+7.1,7.5,1.75,8.9,'v0',.95);
    }
    entrance(front(body,1),axis,0,8.5,4.63,0);
    coping(upper,47.93);
    skylight(hallLight.x,hallLight.z,hallLight.w,hallLight.d,47.9);
    const {x,z,r:width}=cap,r=rect(width*2,width*2,x,z);
    stack(r,47.87,56.9,2,stone,3.8,{wide:.55,high:.54,piers:pale});
    band(r,57.03,.54,.7);
    shell(grow(r,.34),57.03,58,grey,grey);
    shell(grow(r,.22),58,76.84,verdigris,verdigris,rect(.2,.2,x,z));
    around(grow(r,.28),w=>{
      for(let i=1;i<14;i++){
        const p=w.p(i*w.len/14,.05),q=w.p(i*w.len/14+.12,.05);
        face(lift(p,58),lift(q,58),[x,77,z],null,0x203e35);
      }
    });
    drum(x,z,.18,76.7,H,dark,8);
    for(let side of [-1,1])for(let j=0;j<3;j++)
      block(side<0?-25.65+j*4.912:9.12,-F+10+j*15,4.533,6.41,47.9,48.86,ash);
  }else if(id==='palace'){
    // After the 1914 fire the two original rooftop pavilions were
    // absent. White brick, red string courses, projecting stone surrounds.
    const body=hotels.palace;
    stack(body,0,5.832,1,ash,4.539,{g:10,high:.712,wide:.744,arch:true});
    band(body,5.951,.58,.62);
    stack(body,5.845,23.601,4,0xe0c9ac,3.98,{g:4,piers:pale,arch:true,trim:pale,wide:.61});
    band(body,23.811,.63,.65);
    stack(body,23.67,29.14,1,stone,4.13,{g:4,wide:.61,high:.59,arch:true});
    for(let k=0;k<4;k++){
      const y=5.842+k*4.438;
      band(body,y+.086,.184,.231,stone);
      for(const h of [.347,.62,3.796])band(body,y+h,.11,.136,clay);
    }
    for(const i of [0,2]){
      const w=front(body,i),n=Math.round(w.len/3.98),dx=w.len/n;
      for(let j=0;j<n;j++){
        const s=(j+.5)*dx;
        if(j===1||j===n-2||Math.abs(j+.5-n/2)<=1.501){
          for(const k of [1,3]){
            const y=6.435+4.438*k;
            w.beam(s,y,dx,.235,.937,.984,pale);
            w.beam(s,y+.934,dx,.075,.927,.066,iron);
            for(let m=-4;m<=4;m++)w.beam(s+m*dx*.108,y+.225,.045,.735,.91,.076,iron);
          }
          w.arch(s,22.421,dx*.42,.968,.313,pale);
        }
        for(const d of [-.338,0,.338])w.beam(s+d*dx,28.34,.242,.491,.513,.542,pale);
      }
    }
    band(body,29.32,.836,.73);
    shell(body,29.31,29.98,stone,grey);
    for(let i=-28;i<=28;i+=14)block(0,i,6.3,8,29.97,30,dark);
    entrance(front(body,0),11.85,0,7.2,4.657,1);
    entrance(front(body,2),43.54,0,7.2,4.657,1);
  }else if(id==='hsbc'){
    const core=rect(W,D-2.8,0,-1.4);
    stack(core,0,7.67,1,ash,4.62,{high:.54,wide:.43});
    const w=front(core);
    for(let j=0;j<8;j++)w.plate(R,.76+j*.87,W,.055,.031,dark);
    band(core,7.8,.56,.63);
    stack(core,7.7,23.9,3,stone,4.77,{piers:stone,wide:.48,arch:true});
    band(core,24.1,.96,.89);
    stack(core,24,29.6,1,stone,4.65,{wide:.47});
    band(core,29.9,.53,.6);
    for(const side of [-1,1]){
      const wing=rect(14.1,7.1,side*(R-7.05),F-5.68);
      stack(wing,.01,29.8,5,stone,4.7,{wide:.45,high:.51,piers:pale});
      for(let h of [7.8,24.1,30.36])band(wing,h,.65,.68);
    }
    const z=F-1.32;
    block(0,z,32.2,3.2,0,7.79,ash);
    const entry=wall([-16.1,F+.28],[16.1,F+.28]);
    for(let j=-1;j<=1;j++){
      const s=16.1+j*5.64;
      entry.plate(s,.88,3.55,4.53,.08,0,8);
      entry.arch(s,5.42,1.78,1.53,.13,pale);
      lamp(entry,s-2.68,4.34,.55);
      for(let k=0;k<9;k++){
        const dx=(k-4)*.389,hh=Math.sqrt(1-(dx/1.8)**2)*1.54;
        entry.plate(s+dx,5.4,.39,hh,.04,k%2?iron:dark);
      }
    }
    for(let i of [-1,1]){
      const s=16.1+i*12.85;
      entry.plate(s,1.91,2.81,3.38,.05,0,4);
      entry.beam(s,1.82,3.21,.24,.28,.31,pale);
      entry.beam(s,5.35,3.21,.21,.26,.3,stone);
    }
    lamp(entry,24.42,4.34,.55);
    for(let j=0;j<6;j++)block(0,F+.28+j*.27,19,.32,0,(6-j)*.144,stone);
    for(let j=0;j<6;j++)pillar((j-2.5)*5.64,z,7.83,23.9,1.13,pale);
    band(rect(32.6,3.28,0,z),8.1,.37,.55);
    block(0,z,32.4,3.54,23.89,26.51,stone);
    sign(entry,16.1,24.3,28.3,1.82,'s2',.41);
    band(rect(32.6,3.45,0,z),26.87,.7,.64);
    coping(core,29.91);
    for(const j of [-1,1]){
      skylight(26*j,5,9.2,38,29.6);
      block(24*j,-23,24,11,29.6,32,stone);
    }
    const q=F-16;
    stack(rect(31,29,0,q),29.8,34.3,1,stone,4.3,{high:.59});
    band(rect(31,29,0,q),34.48,.48,.66);
    drum(0,q,13.42,34.4,35.4,ash,28);
    stack(circle(0,q,11.3,24),35.4,43.6,1,stone,3.2,{high:.73,piers:pale,ledges:false});
    drum(0,q,12.14,43.6,44.5,pale,24);
    dome(0,q,11.64,44.5,10.98,0xbcb7ab,24);
    drum(0,q,2.3,54.94,55.7,dark);
    drum(0,q,1.87,55.7,57.45,stone);
    dome(0,q,2.22,57.45,1.65,grey);
    drum(0,q,.28,59,60,iron);

  }else if(id==='customs'){
    const core=rect(W,D-2.72,0,-1.36);
    stack(core,0,8.1,1,grey,4.7,{g:8,wide:.57,high:.61});
    stack(core,8.1,37.6,6,stone,4.7,{high:.61,wide:.53,piers:stone});
    stack(core,37.6,42.3,1,stone,4.7,{high:.65,wide:.5});
    for(const y of [8.1,37.61,42.34])band(core,y,.58,.63);
    const base=front(core);
    entrance(base,R,.9,15,4.5,3);
    const stepZ=F-1.38;
    for(let j=0;j<6;j++)block(0,F-.08-j*.52,24,.55,0,.16*(j+1),stone);
    for(let j=0;j<4;j++)pillar((j-1.5)*6.56,stepZ,.73,13.42,1.19,stone);
    block(0,stepZ,23.4,3,13.42,15.2,stone);
    band(rect(23.4,3,0,stepZ),15.37,.45,.54);
    coping(core,42.35);
    skylight(0,-12,12.5,24,42.3);
    const z=F-14;
    const seat=rect(21.8,20.4,0,z);
    stack(seat,42.3,46.8,1,stone,4.44,{piers:pale});
    band(seat,46.94,.48,.75);
    const chime=rect(15.6,15.6,0,z);
    stack(chime,46.94,57.48,1,ash,4.98,{g:8,piers:stone,wide:.51,high:.79,ledges:false});
    band(chime,57.67,.72,.98);
    const clock=rect(13.45,13.45,0,z);
    shell(clock,57.6,68.45,stone);
    around(clock,w=>{
      w.plate(w.len/2,58.42,9.3,9.3,.075,0,'dial');
      for(const j of [-1,1])w.beam(w.len/2+j*5.73,57.84,.87,10.36,.32,.47,pale);
    });
    band(clock,68.6,.48,.7);
    const cap=rect(10.83,10.83,0,z);
    stack(cap,68.56,72.6,1,stone,3.12,{high:.61,wide:.36,g:8,ledges:false});
    band(cap,72.73,.52,.56);
    shell(grow(cap,-.46),72.73,75.38,grey,grey,rect(6.26,6.26,0,z));
    block(0,z,6.56,6.56,75.38,H,stone);
    // Paired uprights and gussets frame the four belfry openings.
    around(chime,w=>{
      for(const x of [.61,w.len-.61]){
        w.beam(x,46.77,1.34,10.81,.5,.64,stone);
        w.beam(x,56.45,1.61,.64,.54,.72,pale);
      }
    });
  }else if(id==='park'){
    const brown=0x684033,teak=0x815441,granite=0x534e48;
    stack(main,0,5.5,1,granite,3.86,{g:10,wide:.76,high:.78});
    entrance(frontWall,R,0,8.53,3.72,4);
    stack(main,5.5,14.5,2,granite,3.86,{g:0,wide:.69,high:.62,piers:granite});
    band(main,14.64,.25,.37,grey);
    let y=14.5;
    // 22 floors. Stepping begins above floor 15.
    for(const [w,d,t,n] of [[35,33.6,57,12],[32,30,64.25,2],[27,26,71.5,2],[21,22,78.8,2],[14,17,82.7,1]]){
      const shaft=rect(w,d);
      stack(shaft,y,t,n,brown,3.28,{piers:teak,ribs:0x4c352e,ledges:false,wide:.59,high:.61});
      if(w===35){
        for(const side of [-1,1]){
          const x=side*11.4;
          const p=rect(6.6,2.11,x,F);
          stack(p,y,60.2,13,brown,3.31,{piers:teak,wide:.57,ledges:false,ribs:0x4b3430});
          for(let j=-1;j<=1;j++)block(x+3.23*j,F+1.12,.26,.37,y,60.9,teak);
        }
      }
      band(shaft,t+.08,.17,.23,teak);
      y=t;
    }
    block(0,0,11.6,14.6,82.72,H,teak);
    for(const side of [-1,1])block(5*side,8.5,.37,.44,71.5,H,teak);
  }else if(id==='broadway'){
    // Continuous setbacks reveal the corner terraces. The same rings
    // determine the flight surface and keep the X-shaped courts open.
    const brick=0x936449,accent=0xb28b6c,edge=0x714c39;
    let base=0;
    for(const [count,y,r]of towers){
      if(!base){
        stack(r,0,y,1,ash,4.794,{g:10,high:.749,wide:.728});
        entrance(front(r),34.173,0,14.24,4.67,5);
        band(r,y+.14,.282,.395,pale);
      }else{
        stack(r,base,y,count,brick,3.572,{g:4,high:.573,wide:.62,ledges:false});
        around(r,({len,beam,plate})=>{
          const n=Math.round(len/3.572);
          for(let j=0;j<n;j++){
            const x=len*(j+.5)/n;
            beam(x,y-.3,len/n,.135,.148,.21,edge);
            if(base>31)for(const k of [-1,0,1])plate(x+.37*k,y-.625,.21,.253,.129,accent);
          }
        });
        band(r,y+.085,.122,.153,brick);
      }
      base=y;
    }
    for(const side of [-1,1]){
      const wall=rect(11.18,7.11,0,13.764*side);
      stack(wall,5.562,spineHeight,20,brick,3.677,{g:4,piers:accent,ribs:edge,ledges:false,high:.683,wide:.426});
      const w=front(wall,side>0?0:2);
      for(let i=0;i<4;i++)w.beam(.103+i*3.65,5.721,.295,66.862,.413,.546,accent);
      for(let i=0;i<14;i++)w.beam(.336+i*.802,71.433,.355,1.561,.468,.493,accent);
      for(let i=0;i<6;i++)w.beam(5.59,68.96+.557*i,1.951+.363*i,.397,.67,.8,i%2?accent:edge);
    }
    block(0,0,13.97,18.31,76.521,76.7,edge);
    drum(0,0,.091,76.69,79.54,dark,8);
  }else if(id==='grand'){
    const ivory=0xd9ceb6;
    const back=rect(W,D-4.1,0,-2.05);
    stack(back,0,15.1,3,stone,5.2,{high:.49,g:0,wide:.78,skip:[0]});
    band(back,15.22,.38,.6);
    const r=rect(22,8,4.32,F-5.52);
    stack(r,0,5.6,1,iron,4.4,{g:10,high:.79,wide:.84});
    shell(r,5.6,20.3,ivory);
    const a=front(r);
    a.plate(11,5.93,19.87,10.39,.13,0,'theatre');
    for(let j=0;j<6;j++)a.beam(11,17.1+j*.6,22,.15,.36,.52,stone);
    for(let j=0;j<4;j++)a.beam(5+j*4,16.39,.37,5.3,1.13,1.35,ivory);
    a.beam(11,4.06,23,.49,2.08,2.17,iron);
    sign(a,11,4.58,22.7,1.34,'s11',2);
    for(const y of [4.51,5.98])a.beam(11,y,22.98,.085,2.13,2.2,pale);
    const tower=rect(5.3,6.8,-8.52,F-3.6);
    shell(tower,0,28.67,ivory);
    for(let i=0;i<24;i++)band(tower,16.27+i*.51,.08,.093,ash);
    band(tower,29,.16,.33);
    const tw=front(tower);
    tw.plate(2.65,.2,3.64,3.78,.05,0,10);
    for(const y of [4.22,5.1,5.98,6.86,7.74,8.62,9.5,10.38,11.26,12.14])
      tw.beam(2.65,y,5.31,.083,.064,.15,ash);
    lamp(tw,2.65,5.06);
    sign(front(tower),2.65,13.5,3.61,13.6,'v11',.18);
    sign(front(tower,1),3.4,21.23,5.34,4,'s11',.2);
    const west=rect(4.2,6,-13.3,F-3.7,1,2.3,5);
    stack(west,0,14,3,ivory,4.3,{wide:.91,high:.45});
    for(let i=1;i<=3;i++)band(west,4.66*i,.39,.48,ivory);
  }else{
    const club=id==='club',bank=id==='yokohama';
    const idx=club?14:bank?12:13;
    const t=club?26.5:H;
    const r=rect(W,D-1.76,0,-.88);
    stack(r,0,6.71,1,ash,4.51,{g:8,wide:.47,high:.52});
    stack(r,6.71,t-5.2,3,stone,4.42,{g:4,wide:.53,high:.59,arch:true});
    band(r,6.83,.58,.61);
    band(r,t-5.12,.71,.94);
    stack(r,t-5.2,t-.53,1,stone,4.44,{wide:.51});
    band(r,t,.55,.68);
    const n=club?6:bank?4:12;
    for(let j=0;j<n;j++)pillar((j/(n-1)-.5)*(W-10),F-.64,6.72,t-5.56,.78,pale);
    for(let y of [6.84,t-5.28])band(rect(W-7,2.48,0,F-1),y,.42,.56);
    if(club||bank){
      for(const side of [-1,1]){
        const x=side*(R-3.09);
        for(const y of [6.88,t-5.34]){
          block(x,F-1.7,5.86,2.68,y-.38,y+.18,pale);
          for(let k=0;k<9;k++)block(x-2.37+k*.58,F-.42,.26,.26,y+.18,y+1.09,stone);
          block(x,F-.42,5.34,.47,y+1.09,y+1.3,pale);
        }
      }
    }
    const a=front(r);
    entrance(a,R,0,10.7,4.51,idx);
    if(club){
      for(const side of [-1,1]){
        const x=side*(R-2.81),z=F-4.2;
        stack(circle(x,z,2.53,8),t,t+3.4,1,stone,2.05,{g:0,high:.64,wide:.66,ledges:false});
        drum(x,z,2.92,t+3.4,t+3.76,ash,8);
        dome(x,z,2.52,t+3.76,2.74,dark,12);
      }
    }
  }

  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));
  g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.computeVertexNormals();
  const texcoords=new Float32Array(P.length*2/3),normals=g.attributes.normal.array;
  const scale=['park','broadway','newwing','palace'].includes(id)?1.73:5.68;
  for(let i=0,j=0;i<P.length;i+=3,j+=2){
    const top=Math.abs(normals[i+1])>.82;
    texcoords[j]=(Math.abs(normals[i])>.7?P[i+2]:P[i])/scale;
    texcoords[j+1]=(top?P[i+2]:P[i+1])/scale;
  }
  g.setAttribute('uv',new T.BufferAttribute(texcoords,2));
  const stonework=new T.Mesh(g,new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true,map:atlas.masonry}));
  stonework.receiveShadow=true;
  out.add(stonework);
  if(G.length){
    const facade=new T.BufferGeometry();
    facade.setAttribute('position',new T.Float32BufferAttribute(G,3));
    facade.setAttribute('uv',new T.Float32BufferAttribute(U,2));
    const trim=new T.Mesh(facade,new T.MeshBasicMaterial({map:atlas.map,side:T.DoubleSide,color:atlas.map?0xffffff:0x535651}));
    atlas.refs++;
    const release=()=>{
      facade.removeEventListener('dispose',release);
      if(--atlas.refs===0){
        atlas.map?.dispose();atlas.masonry?.dispose();atlases.delete(night);
      }
    };
    facade.addEventListener('dispose',release);
    out.add(trim);
  }
  return out;
}
