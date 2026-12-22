import {lineBoard} from './dongcheng-bus.js';
import {CatmullRomCurve3, Vector3} from 'three';
import {linear} from './city-geometry.js';
import {mix,len,pt,circle,edges} from './pujiang-detail.js';
import {publicRoom} from './culture-finishes.js';
import {huaneng as h,finance as w,energyRoof,financeRoof,energySkirt,financeSkirt,
  energyFoot,energyWing,financeFoot,financeWing} from './dongcheng-site.js';
import {dongchengBridge} from './dongcheng-bridge.js';
import {dongchengStreets} from './dongcheng-streets.js';

export const dongchengCaptions=['华能联合大厦','HUANENG UNION TOWER','958','世界金融大厦','WORLD FINANCE TOWER',
  '中国建设银行','900','陆家嘴金融城1路','东城路陆家嘴环路','东城路','DONGCHENG LU','银洲街','YINZHOU JIE',
  '陆家嘴环路','Lujiazui Rd. (Ring)','陆家嘴中心绿地','Lujiazui Central Green',...'中国建设银行',
  '延安东路隧道','Yanan Rd. (E) Tunnel','新建路隧道','Xinjian Rd. Tunnel','北外滩','North Bund'];
const rose=0xb37c6d,granite=0xc09584,peach=0xcba594,metal=0x7f929c,silver=0xc2cccc,
  blue=0x44769a,light=0x80acc0,navy=0x264053,deep=0x253239,bronze=0x946149,
  jade=0x285d62,emerald=0x337477,white=0xf3f1e5,gold=0xffd485;
const facade={name:'东城路 · 华能蓝玻璃与世界金融大厦弧形幕墙',entrances:[[...w(32,14),15]],fragment:`
  vec2 uv=moduleUV;
  vec2 f=fract(uv);
  float j=step(80.,uv.y);
  float seed=fract(sin(dot(vec2(floor(uv.x*.42),floor(uv.y)),vec2(16.225,4.67)))*6523.);
  vec2 width=clamp(fwidth(uv)*.8,.005,.3);
  vec2 q=min(f,1.-f);
  float border=smoothstep(.009,.022+width.x,q.x)*smoothstep(.012,.02+width.y,q.y);
  float pane=smoothstep(.06,.1+width.y,f.y)*(1.-smoothstep(.77,.82+width.y,f.y));
  float shade=.91+.18*seed-.17*step(.58+.46*seed,f.y);
  float farField=smoothstep(.22,1.,length(width));
  diffuseColor.rgb*=mix(.48+.54*border*shade,.9,farField);
  vec3 suites=districtRoom(109.+32.*j,0.,.24-.035*j,pane*border);
  totalEmissiveRadiance+=evening*(suites+mix(vec3(.005,.009,.016),vec3(.004,.014,.017),j));
`};
function pane(r,a,b,y,Y,n,m,c,u=0,v=0){
  r.office.quad(pt(a,y),pt(b,y),pt(b,Y),pt(a,Y),linear(c),[[u,v],[u+n,v],[u+n,v+m],[u,v+m]]);
}
function mast(k,p,y,tip){
  k.tube(p,p,y,tip-2.7,.169,silver);
  for(let i=0;i<9;i++){
    const a=y+(tip-y)*i/9;
    k.tube(p,p,a,a+(tip-y)/9,.208-.01*i,i%2?white:0xb34335);
  }
  k.tube(p,p,tip-.26,tip,.14,0xff4426,k.lights);
}
function rib(k,a,b,y,Y,w,c){k.beam(a,b,y,w,Y-y,c)}
function outline(k,ring,y,w,H,c){edges(ring,(a,b)=>k.beam(a,b,y,w,H,c))}
function sloped(k,a,b,y,z,H,G,c){
  k.solid.quad(pt(a,y),pt(b,z),pt(b,H),pt(a,G),linear(c));
}

// Four identical bays round the 36.8 m square. The front and rear bows
// sit outside their bearing line. Half-storey frames stand free of the roof.
function energyTower(k,r){
  const y=energySkirt,roof=156.28,pitch=(roof-y)/33;
  for(let face=0;face<4;face++){
    const cos=Math.cos(face*Math.PI/2),sin=Math.sin(face*Math.PI/2);
    const F=(x,d)=>h(35.525+cos*x-sin*(18.51+d),-42.70+sin*x+cos*(18.51+d));
    const front=face%2===0;
    const base=face===2?.12:y;
    const lower=face===2?5:0;
    function bay(a,b,cols,tone,u){
      if(lower)pane(r,a,b,base,y,cols,lower,tone,u,1);
      pane(r,a,b,y,roof,cols,33,tone,u,6);
    }
    const bow=x=>front?2.54*(1-(x/8.16)**2):.12;
    const arc=i=>F(i,bow(i));
    for(let i=-8;i<8;i++){
      const a=arc(i),b=arc(i+1);
      bay(a,b,1,i>=-4&&i<4?blue:light,i+8+face*22);
      if(i%4===0||i===-1)k.tube(a,a,base,roof,.079,metal);
      k.beam(a,b,roof-.21,.29,.59,silver);
      if(front&&i>=-5&&i<5)for(let l=14;l<=17;l++){
        const Y=y+pitch*l;
        k.beam(a,b,Y-.18,.59,.46,deep);
        k.beam(a,b,Y+.28,.46,.36,silver);
      }
    }
    for(const side of [-1,1]){
      const at=x=>F(side*x,0);
      bay(at(8),at(18.51),6,blue,face*7);
      for(const [a,b,d,colour]of [[8,9.32,.32,peach],[13.42,15.34,.22,rose],[17.57,18.55,.28,granite]])
        rib(k,at(a),at(b),base,roof,d,colour);
      for(let i=-lower;i<33;i++){
        const Y=i<0?y+(y-base)*i/lower:y+pitch*i;
        k.beam(at(9.17),at(13.6),Y,.33,2.03,rose);
        k.beam(at(9.19),at(13.59),Y+1.85,.45,.21,peach);
      }
      rib(k,F(side*14.72,0),F(side*14.72,1.48),base,164.18,.62,rose);
      rib(k,F(side*14.32,1.46),F(side*15.27,1.46),base,164.16,.25,granite);
      sloped(k,F(side*14.75,1.46),F(side*5.94,1.46),156.5,156.5,159.34,164.13,rose);
      k.tube(F(side*14.72,1.49),F(side*.3,1.49),164.15,156.71,.155,silver);
      k.tube(F(side*12.33,1.47),F(side*12.33,1.47),156.76,162.85,.12,metal);
      k.tube(at(13.29),at(13.29),y+.4,156.2,.063,gold,k.lights);
    }
    k.beam(F(-14.8,1.55),F(14.8,1.55),155.9,.91,4.2,rose);
    k.beam(F(-14.82,1.56),F(14.82,1.56),160,.97,.27,peach);
    k.beam(F(-14.4,1.99),F(14.4,1.99),156.12,.12,.11,gold);
  }
  k.floor(energyFoot,roof,metal,k.solid);
  outline(k,energyFoot,roof,.32,.65,peach);
  const tip=h(35.525,-42.7);
  for(const [width,base,top]of [[8.19,156.26,164.3],[4.11,164.21,176.44]]){
    const ring=h.rect(35.525-width,-42.7-width,35.525+width,-42.7+width);
    edges(ring,(a,b)=>{
      // The two lanterns support the mast above floor 38.
      k.face(r.mirror,a,b,base,top-base,0x468396);
      k.tube(a,a,base,top+1.24,.28,rose);
      sloped(k,a,mix(a,b,.5),top-1.72,top-1.72,top-1.09,top+1.16,peach);
      sloped(k,mix(a,b,.5),b,top-1.72,top-1.72,top+1.16,top-1.09,granite);
    });
    k.floor(ring,top,navy,k.solid);
  }
  for(let s of [-1,1])for(let u of [-1,1]){
    const a=h(35.525+s*13.8,-42.7+u*13.8);
    k.tube(a,tip,157.1,162,.173,steelBlue);
    k.tube(a,a,157.16,157.49,.2,0xff583a,k.lights);
  }
  mast(k,tip,176.4,energyRoof);
}
const steelBlue=0x637887;

function entrance(k,r){
  const y=.891,ceil=5.79;
  const at=(x,z)=>h(32.45+x,z);
  for(let i=0;i<4;i++){
    const v=1.98-i*.43,Y=.179+(i+1)*(y-.179)/4;
    k.floor(h.rect(25.42,v-.46,39.48,v+.013),Y,0x62615c);
    k.face(k.solid,at(-7.01,v),at(7.01,v),Y-.185,.185,0x484948);
    k.beam(at(-6.97,v-.062),at(6.97,v-.062),Y,.029,.009,metal);
  }
  k.floor(h.rect(16.7,-18.16,48.1,.31),y,0xd1cbbb);
  for(let x=-14;x<=14;x+=2){
    k.beam(at(x,-17.87),at(x,-.06),y,.016,.004,0x8c8478);
    if(x%4===0)for(let v of [-3.4,-6.8,-10.2,-13.6])k.beam(at(x-.14,v),at(x+.14,v),y,.28,.006,0x443c39);
  }
  for(const [a,b]of [[-14.8,-3.68],[-1.55,-1.04],[1.04,1.55],[3.68,14.8]])
    r.screen(at(a,0),at(b,0),y,ceil-y,Math.max(1,Math.ceil((b-a)/1.61)));
  for(let x of [-4.21,4.21]){
    k.beam(at(x-.65,0),at(x+.65,0),y,1.02,ceil-y,granite);
    k.beam(at(x-.47,.52),at(x+.47,.52),2.32,.071,.51,bronze);
    if(x>0)k.sign(at(x-.31,.56),at(x+.31,.56),2.42,.31,2,white);
  }
  for(const x of [-2.57,0,2.57]){
    k.face(r.panes,at(x-1.15,0),at(x+1.15,0),3.34,2.46,0x5e8c99);
    k.beam(at(x-1.16,0),at(x+1.16,0),3.33,.25,.23,silver);
    for(let s of [-1,1]){
      const p=at(x+s*.92,.07);
      k.tube(p,p,1.02,3.34,.044,metal);
    }
  }
  for(let x of [-13.9,-7.47,7.47,13.9])for(let v of [-4.2,-11.82]){
    k.block(h.rect(32.45+x-.52,v-.54,32.45+x+.52,v+.54),y,ceil-y,0xd6c8b4,r.wood);
    k.beam(at(x-.53,v),at(x+.53,v),y,1.13,.17,deep);
  }
  const back=at(0,-9.56);
  for(const x of [-7.47,7.47]){
    for(const z of [-4.2,-11.82]){
      for(let i=1;i<6;i++)
        k.beam(at(x-.53,z),at(x+.53,z),y+i*.78,1.093,.018,0x918a7c);
      k.beam(at(x-.61,z),at(x+.61,z),ceil-.26,1.22,.24,0x998a78);
    }
  }
  k.floor(h.rect(17.52,-18.14,47.5,.26),ceil,creamColor,r.wood);
  k.floor(circle(back,4.01,36),ceil-.055,0xe7dec6,r.wood);
  edges(circle(back,4,36),(a,b)=>k.tube(a,b,ceil-.08,ceil-.08,.062,gold,k.lights));
  for(let j=0;j<5;j++)for(let i=-6;i<=6;i++){
    const a=at(i*2,-2.8-j*3.2);if(len(a,back)>4.3)k.tube(a,a,ceil-.077,ceil-.015,.085,white,k.lights);
  }
  k.face(r.wood,at(-15.01,-17.89),at(15.01,-17.89),y,5.14,0xd3cabe);
  k.sign(at(-3.8,-17.81),at(3.8,-17.81),3.1,.94,0,bronze);
  k.sign(at(-3.44,-17.81),at(3.44,-17.81),2.62,.32,1,deep);
  // Long counter and the marble return to the left of the atrium.
  k.block(h.rect(28.05,-15.12,36.85,-13.81),y,1.16,0xb78243,r.wood);
  k.block(h.rect(27.98,-15.16,36.94,-13.71),y+1.13,.11,0x393a3d);
  for(let j=0;j<19;j++){
    const x=-4.14+j*.46;
    k.tube(at(x,-13.769),at(x,-13.769),y+.056,y+1.11,.018,bronze);
  }
  for(let x of [-3.34,3.34]){
    k.beam(at(x-.37,-14.55),at(x+.37,-14.55),y+1.28,.19,.09,deep);
    k.beam(at(x-.41,-14.53),at(x+.41,-14.53),y+1.35,.088,.41,0x3d505c);
  }
  for(const x of [-5.47,5.47,12.1]){
    k.block(circle(at(x,-13.03),.47,14),y,.67,0x574840);
    for(let n=0;n<9;n++){
      const p=at(x+.36*Math.cos(n*2.4),-13+.36*Math.sin(n*2.4));
      k.tube(at(x,-13),p,y+.43,y+1.07+n*.053,.024,0x365543);
      k.tuft(p,y+.93+n*.056,.25,.42,0x4b7649);
    }
  }
  for(let i=0;i<4;i++){
    const u=6.7+i*1.78;
    k.beam(at(u,-17.71),at(u+1.68,-17.71),y+.22,.09,3.07,0x45525d);
    k.beam(at(u+.07,-17.64),at(u+1.61,-17.64),y+.3,.08,2.91,0x9da9aa);
    k.beam(at(u+.83,-17.58),at(u+.86,-17.58),y+.28,.08,2.92,deep);
  }
  k.face(k.walls,at(-15,-13.38),at(15,-13.38),y,5,deep);
  for(let i=0;i<15;i++)k.beam(at(-10.68,-13.92+i*.32),at(-7.59,-13.92+i*.32),y,.33,(15-i)*.17,0xa47758);
  for(let x of [-10.71,-7.56]){
    for(let i=0;i<15;i+=2){
      const p=at(x,-13.92+i*.32);
      k.tube(p,p,y+(15-i)*.17,y+(15-i)*.17+1.05,.04,silver);
    }
    k.tube(at(x,-14.16),at(x,-9.19),4.48,2.02,.061,bronze);
    k.face(k.walls,at(x,-14.22),at(x,-9.08),y,4.2,deep);
  }
  k.face(k.walls,at(-10.8,-8.96),at(-7.52,-8.96),y,3.47,deep);
  for(let x of [-14.68,14.68])k.face(r.wood,at(x,-17.83),at(x,.05),y,5.07,0xbeb5a3);
}
const creamColor=0xede8d7;

function energyPodium(k,r){
  // Five floors. Leave the central opening clear at ground level.
  edges(energyWing,(a,b,i)=>{
    if(i<3||i===5)return;
    const n=Math.ceil(len(a,b)/2.22);
    pane(r,a,b,.14,energySkirt,n,5,0x436479,2+i*31);
    for(let j=0;j<n;j+=3)k.tube(mix(a,b,j/n),mix(a,b,j/n),.14,energySkirt,.45,rose);
    for(let Y of [4.71,9.11,13.51,17.91,22.31])k.beam(a,b,Y,.54,1.54,granite);
  });
  for(let a of [17.12,53.93])pane(r,h(a,-61.19),h(a,a<30?-32.88:-53.98),.13,energySkirt,a<30?14:4,5,blue);
  k.floor(energyWing,energySkirt,0x7a8484,k.solid);
  k.floor(h.rect(11.35,-24.22,51.4,-4.86),energySkirt+.13,0x36514b,k.solid);
  for(let x=0;x<=14;x++)k.beam(h(11.35+x*2.86,-24.22),h(11.35+x*2.86,-4.82),energySkirt+.135,.072,.093,metal);
  for(let i=0;i<=7;i++)k.beam(h(11.35,-24.22+i*2.76),h(51.4,-24.22+i*2.76),energySkirt+.135,.072,.093,metal);
  outline(k,energyWing,energySkirt,.38,.73,rose);
  for(let x of [0,6.29,12.58,18.87,25.16,39.74,45.77,51.8,57.83,63.68])
    k.beam(h(x-.32,0),h(x+.32,0),.13,.76,energySkirt,granite);
  for(let [a,b]of [[0,17.7],[47.2,63.68]])pane(r,h(a,0),h(b,0),.13,5.83,10,1,navy);
  for(let [a,b]of [[0,25.18],[39.72,63.68]]){
    pane(r,h(a,0),h(b,0),5.72,energySkirt,13,4,blue);
    for(let y of [5.28,9.83,14.21,18.66,22.33])k.beam(h(a,.12),h(b,.12),y,.61,1.33,granite);
  }
  for(let x=0;x<16;x++){
    const at=j=>h(25.16+14.58*j/16,1.73*Math.sin(Math.PI*j/16));
    const a=at(x),b=at(x+1);
    pane(r,a,b,6.1,23.79,1,4,light,x);
    k.tube(a,a,6.07,23.89,.043,silver);
  }
  k.block(h.rect(21.51,-.2,43.39,2.79),5.42,.83,granite);
  k.beam(h(22.4,2.8),h(42.5,2.8),5.52,.06,.063,gold);
  k.beam(h(24.78,2.15),h(40.13,2.15),6.29,.11,1.66,0x386376);
  k.sign(h(26.15,2.23),h(38.74,2.23),6.51,1.18,0,gold);
  for(let x of [23.04,41.86])k.tube(h(x,1.84),h(x,1.84),.09,5.42,.325,rose);
  // The large display is a permanent part of the roof silhouette.
  // Neutral architectural lettering replaces transitory advertisements.
  k.beam(h(-.25,1.24),h(63.93,1.24),20.46,1.57,6.35,deep);
  k.face(r.mirror,h(.13,2.05),h(63.52,2.05),20.81,5.62,0x486271);
  k.sign(h(17.9,2.12),h(45.8,2.12),23.13,2.21,0,white);
  k.sign(h(17.9,2.12),h(45.8,2.12),21.75,.89,1,silver);
  for(let s of [-1,1]){
    for(let n=0;n<3;n++){
      const x=31.84+s*(18.79+n*4.09);
      k.beam(h(x-1.17,2.19),h(x+1.17,2.19),21.62,.085,3.92,0x365163);
      k.tube(h(x-1.1,2.26),h(x+.53,2.26),21.81,25.36,.091,0xd3aa6f);
      k.tube(h(x-.51,2.26),h(x+1.08,2.26),21.81,25.36,.091,silver);
    }
  }
  for(let x=1;x<63;x+=5.58)k.tube(h(x,-.03),h(x,-3.16),26.68,23.87,.106,metal);
  for(let u=0;u<4;u++){
    const x=5+u*4.89;
    k.block(h.rect(x-2,-15,x+2,-8.16),23.84,1.91,metal);
    for(let d of [-10.16,-13.12]){
      k.tube(h(x,d),h(x,d),25.72,26.06,1.21,silver,k.solid,16);
      k.tube(h(x,d),h(x,d),26.04,26.11,1.03,navy,k.solid,16);
      k.floor(circle(h(x,d),1.04,16),26.123,deep,k.solid);
    }
  }
  entrance(k,r);
}

// The wings of World Finance Tower are two different curves, with
// projecting vertical fins between them. The upper bands step back
// independently of the dark, flared crown.
function spline(points,n){
  const line=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)));
  return line.getPoints(n).map(p=>[p.x,p.z]);
}
function worldTower(k,r){
  const front=spline(financeFoot.slice(1,8),24);
  const rear=spline(financeFoot.slice(9),28);
  const centre=w(32,-4.4);
  const ring=[financeFoot[0],...front,financeFoot[8],...rear];
  const pitch=4.22,base=5.56,top=base+42*pitch;
  const n=ring.length;
  const belt=base+28*pitch;
  let u=0;
  edges(ring,(a,b,i)=>{
    const end=i===0||i===24||i===25||i===n-1;
    const short=i===0||i===24;
    const face=i>0&&i<24;
    const step=end?4:Math.max(0,Math.ceil((Math.abs(12.5-i)-6)*.72));
    const depth=i<25?step:Math.max(0,Math.ceil((Math.abs(i-(n+25)/2)-9)*.71));
    const setback=Math.min(4,depth),cap=top-setback*pitch;
    const glass=end?0x286577:face?emerald:jade;
    const count=Math.max(1,Math.round(len(a,b)/1.51));
    if(!face)k.face(r.mirror,a,b,.12,base-.12,0x2c515b);
    // Keep the double-height entrance as a single storey. The returned
    // windows at each setback continue the same 42 upper courses.
    if(face && (i<9||i>15))pane(r,a,b,.14,base,count,1,glass,u,80);
    pane(r,a,b,base,cap,count,42-setback,glass,u,81);
    const A=mix(a,centre,.21),B=mix(b,centre,.21);
    if(cap<top){
      k.solid.quad(pt(a,cap),pt(b,cap),pt(B,cap),pt(A,cap),linear(metal));
      pane(r,A,B,cap,top,count,setback,navy,u,123-setback);
      k.face(r.mirror,a,A,cap,top-cap,0x264452);
    }
    u+=count;
    if(end){
      k.tube(a,a,base,top,.29,deep);
      k.tube(b,b,base,top,.24,deep);
      if(short)k.beam(a,b,cap,.37,top-cap,0x36626b);
      return;
    }
    for(let m=0;m<42;m++){
      const y=base+m*pitch;
      if(y+.1>cap)break;
      const mechanical=m===28||m===29;
      k.beam(a,b,y,.39,mechanical?2.44:m>29?1.07:1.54,mechanical?0x8e675c:0x9e7164);
      if(m%3===0)k.beam(a,b,y+.05,.42,.094,0xceafa1);
      if(mechanical)k.beam(a,b,y+3.11,.31,.37,bronze);
    }
    if(i===12||i===13||i===39){
      pane(r,mix(centre,a,1.022),mix(centre,b,1.022),belt,top,count,14,jade,0,109);
      k.tube(mix(centre,a,1.022),mix(centre,a,1.022),belt,top,.127,navy);
    }
  });
  k.floor(ring.map(p=>mix(p,centre,.22)),top,metal,k.solid);
  k.floor(ring,base,deep,k.solid);
  // Long vertical blades project beyond each end of the office lens.
  for(let side of [0,1]){
    const i=side?8:0,p=financeFoot[i];
    const a=financeFoot[side?7:1],b=financeFoot[side?9:16];
    const topPoint=mix(centre,p,1.078);
    k.face(r.mirror,p,b,financeSkirt,top-financeSkirt,0x315865);
    k.face(r.mirror,a,p,base,top-base,0x427888);
    k.tube(p,p,base,top,.451,0x366470);
    k.tube(p,topPoint,top-24,top+5,.43,0x326271);
    k.tube(a,a,base,top,.15,navy);
    r.office.quad(pt(p,top-17),pt(a,top-17),pt(a,top),pt(topPoint,top),
      linear(0x305c67),[[0,118],[5,118],[5,122],[0,122]]);
    k.face(r.mirror,p,a,.12,base-.12,0x253b45);
    r.mirror.quad(pt(p,top-24),pt(b,top-24),pt(b,top+3.41),pt(topPoint,top+5),linear(0x38616a));
  }
  const upper=ring.map(p=>mix(centre,p,.97));
  const flare=ring.map(p=>mix(centre,p,1.076));
  edges(upper,(a,b,i)=>{
    const j=(i+1)%n;
    r.mirror.quad(pt(a,top-.41),pt(b,top-.41),pt(flare[j],top+5.81),pt(flare[i],top+5.81),linear(0x263f43));
    k.beam(flare[i],flare[j],top+5.74,.27,.36,silver);
    k.tube(a,b,top+.03,top+.03,.079,0xbbdfef,k.lights);
  });
  k.floor(flare,top+5.83,0x56676b,k.solid);
  const name='中国建设银行';
  for(let j=0;j<name.length;j++){
    const a=mix(centre,ring[7+3*j],1.126),b=mix(centre,ring[10+3*j],1.126);
    k.sign(a,b,top+1.06,3.63,dongchengCaptions.indexOf(name[j]),white);
  }
  k.block(w.rect(25,-9,41,3),top+5.83,2.06,metal);
  for(let x of [15,21,43,49])k.block(w.rect(x-1.73,-9,x+1.73,-2),top+5.8,1.22,navy);
  mast(k,centre,top+7.86,financeRoof);
  // The low fan follows the rear, leaving the front drop-off open.
  edges(financeWing,(a,b,i)=>{
    if(i>10)return;
    const n=Math.max(2,Math.round(len(a,b)/1.95));
    pane(r,a,b,.14,financeSkirt,n,4,0x416672,3*i,91);
    for(let y of [3.96,7.94,11.92,15.34])k.beam(a,b,y,.53,.93,rose);
    k.tube(a,a,.13,financeSkirt,.41,granite);
  });
  k.floor(financeWing,financeSkirt,0x65736f,k.solid);
  outline(k,financeWing,financeSkirt,.34,.54,rose);
  for(let i=2;i<8;i++){
    const a=financeWing[i],b=financeWing[i+1],p=mix(mix(a,b,.5),centre,.155);
    k.block(circle(p,2.04,14),16.2,1.08,metal);
    k.floor(circle(p,1.68,14),17.32,deep,k.solid);
  }
  // Reflected vestibule behind the glass. Access stops at the outer doors.
  k.floor(w.rect(21,5,44,12.74),.181,0xc1bab0,r.wood);
  k.face(r.wood,w(21,5),w(44,5),.15,5.42,0xbca988);
  for(let x of [24.1,28.55,35.45,39.9]){
    k.tube(w(x,8.79),w(x,8.79),.18,5.56,.37,silver);
    k.beam(w(x-.51,8.81),w(x+.51,8.81),5.37,.96,.066,white,k.lights);
  }
  k.sign(w(28.42,5.06),w(35.59,5.06),2.54,.62,5,0x124d7d);
  k.beam(w(27.34,7.27),w(36.68,7.27),.18,1.02,1.08,0x395b78);
  for(let i=9;i<=15;i++){
    const a=ring[i],b=ring[i+1];
    r.screen(a,b,.18,5.41,2);
  }
  for(let x of [24.52,28.11,36.06,39.55]){
    k.tube(w(x,13.73),w(x,13.73),.16,5.7,.257,silver);
    k.tube(w(x,13.73),w(x,13.73),.16,.75,.32,bronze);
  }
  k.block(w.rect(22.78,9.13,41.24,15.41),5.52,.64,deep);
  k.beam(w(22.74,15.37),w(41.31,15.37),5.83,.17,.46,silver);
  k.beam(w(25.44,15.23),w(38.52,15.23),5.03,.31,1.37,0x224967);
  k.sign(w(27.82,15.407),w(36.24,15.407),5.34,.84,3,white);
  k.sign(w(28.42,15.407),w(35.59,15.407),5.098,.21,4,white);
  for(let x=24;x<41;x+=2.25)k.tube(w(x,14.61),w(x,14.61),5.42,5.53,.15,gold,k.lights);
  for(let x of [26.25,30.54,33.46,37.77]){
    const p=w(x,12.89);
    k.tube(p,p,.16,4.77,.043,silver);
    for(let z of [1.33,2.73])k.tube(w(x,12.91),w(x,13.19),z,z,.041,bronze);
    k.tube(w(x,13.19),w(x,13.19),1.29,2.77,.04,bronze);
  }
}
export function dongcheng(k,night){
  const r=publicRoom(k,facade);
  energyTower(k,r);energyPodium(k,r);worldTower(k,r);
  dongchengBridge(k);
  const plants=dongchengStreets(k,r);
  const model=r.install(k.finish(night,false),night,h(32.45,-4.3),17);
  model.buildings=[
    {ring:energyFoot,height:156.28,base:0},{ring:energyWing,height:energySkirt,base:5.5},
    {ring:h.rect(0,-32.88,17.77,0),height:5.56,base:0},
    {ring:h.rect(47.13,-24.19,63.68,0),height:5.56,base:0},
    {ring:h.rect(53.93,-53.99,63.68,-24.19),height:5.56,base:0},
    {ring:h.rect(17.12,-24.19,53.93,-17.8),height:5.56,base:0},
    {ring:financeFoot,height:188.6,base:0},{ring:financeWing,height:financeSkirt,base:0}];
  const light=plants.install(model),board=lineBoard(model),phase=model.setNight;
  model.setNight=v=>{phase(v);light(v);board(v)};
  model.setNight(night);
  return model;
}
