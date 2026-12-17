import {linear} from './city-geometry.js';
import {edges,frame,len,pt} from './pujiang-detail.js';
import {publicRoom} from './culture-finishes.js';
import {azia as a,aziaFoot,aziaTop,annex,annexFoot,bank as b,bankRoof,officeFoot,wingFoot,bankTip,
  gold as g,goldFoot,goldTop,gardenFence} from './dongyuan-site.js';
import {dongyuanStreets} from './dongyuan-streets.js';

export const dongyuanCaptions=['AZIA','AZIA CENTER','汇亚大厦','上海银行','BANK OF SHANGHAI',
  '东园路','DONGYUAN LU','银城中路','YINCHENG ZHONGLU','东园路银城中路','银城中路东园路','1233','189','陆家嘴环路','LUJIAZUI HUANLU'];
const silver=0xc2cacc,steel=0x748389,teal=0x348580,ink=0x243540,ivory=0xf3eedc,
  stone=0xc4b7ae,bronze=0x946940,white=0xf4f5ef;
const glass={name:'东园路 · 汇亚玻璃与上海银行办公窗',fragment:`
  vec2 m=moduleUV, uvw=fract(m);
  float bank=step(60.,m.y);
  float n=fract(sin(dot(vec2(floor(m.x*.2857),floor(m.y)),vec2(13.17,4.31)))*643.5);
  float sharp=1.-smoothstep(.32,1.,length(fwidth(m)));
  float edge=smoothstep(.012,.046,min(uvw.x,1.-uvw.x));
  float light=edge*smoothstep(.041,.13,uvw.y)*(1.-smoothstep(.76,.805,uvw.y));
  float shade=mix(1.,.43,smoothstep(.26+.56*n,.31+.56*n,uvw.y));
  float rib=mix(.59,1.07,light)*(1.-.19*(1.-shade));
  diffuseColor.rgb*=mix(.89,rib,sharp)*(.82+.26*n);
  float lit=step(.715-bank*.055,n)*mix(.23,light*shade,sharp);
  vec3 lamp=mix(vec3(.47,.66,.94),vec3(1.,.74,.44),fract(n*7.45));
  totalEmissiveRadiance+=evening*(lit*lamp*(.28+.37*n)+mix(vec3(.009,.036,.052),vec3(.018,.022,.034),bank));
`};
function windows(r,A,B,start,top,cols,rows,offset,tone,phase=0){
  const m=phase+cols,z=offset+rows;
  r.office.quad(pt(A,start),pt(B,start),pt(B,top),pt(A,top),linear(tone),
    [[phase,offset],[m,offset],[m,z],[phase,z]]);
}
function portalLights(k,p,from,to,y,z,n){
  for(let j=0;j<=n;j++){
    const x=from+j*(to-from)/n;
    k.face(k.lights,p(x-.13,z),p(x+.13,z),y,.085,0xffdda3);
  }
}

function aziaLobby(k,r){
  const x=28.57;
  k.floor(a.rect(18.9,-13.9,38.3,.2),.178,0xe6ded1);
  k.floor(a.rect(18.9,-14,38.3,.5),8.17,0x795c46,r.wood);
  for(const sign of [-1,1]){
    const u=x+9.47*sign;
    for(let j=0;j<7;j++){
      const v=-2*j;
      k.face(r.wood,a(u,v-1.98),a(u,v),.14,8.03,j%2?0xc9b28f:0xcfbd9c);
      k.beam(a(u,v-1.99),a(u,v),3.44,.061,.049,bronze);
      k.beam(a(u,v-.052),a(u,v+.052),.152,.14,8.02,bronze);
    }
    k.beam(a(x+sign*6.3,-13.9),a(x+sign*6.3,.21),7.82,.51,.36,0xcf9c5c);
    k.face(r.wood,a(x+sign*6.07,-14),a(x+sign*6.07,0),7.87,.22,0xffe2b6);
    k.face(k.walls,a(u,-14),a(u,.24),.12,8,white);
    // Transparent side doors stop at the open centre pair.
    r.screen(a(u,0),a(x+sign*1.65,0),.17,3.49,4);
    k.beam(a(u,0),a(x+sign*1.65,0),.16,.15,.18,silver);
    for(const offset of [1.66,3.52,5.47]){
      const s=x+sign*offset;
      k.tube(a(s,.09),a(s,.09),.2,3.68,.055,silver);
      k.tube(a(s,.14),a(s,.14),.85,1.68,.045,steel);
    }
    for(let j=0;j<4;j++){
      const s=x+sign*(1.35+1.32*j);
      k.beam(a(s,-10.6),a(s,-8.83),.176,.214,1.02,steel);
      k.beam(a(s,-10.6),a(s,-8.86),1.18,.221,.09,ink);
      k.face(r.panes,a(s,-9.61),a(s-sign*.48,-9.61),.35,.74,teal);
      k.face(k.lights,a(s-.054,-8.85),a(s+.054,-8.85),1.09,.058,0x51d3a6);
    }
  }
  k.face(k.walls,a(18.95,-8.67),a(38.2,-8.67),.14,7.98,white);
  k.face(r.wood,a(18.9,-13.95),a(38.3,-13.95),.13,8.04,0xdfc5a3);
  for(let i=0;i<5;i++)k.beam(a(19,-13.86),a(38.2,-13.86),1.52+i*1.41,.12,.024,bronze);
  k.sign(a(26.25,-13.71),a(30.89,-13.71),3.12,1.37,0,ink);
  for(const u of [21.1,34.84]){
    k.beam(a(u,-13.77),a(u+1.45,-13.77),.18,.27,6.2,ink);
    for(let j=0;j<6;j++)k.beam(a(u+.19,-13.59),a(u+1.22,-13.59),2.16+j*.4,.09,.04,ivory);
  }
  for(let i=0;i<11;i++)k.beam(a(19,-i*1.22),a(38.2,-i*1.22),.179,.027,.007,grey);
  r.screen(a(19.08,0),a(38.06,0),3.66,4.57,10,true);
  for(const y of [3.59,6.1,8.11])k.beam(a(18.97,0),a(38.17,0),y,.21,.132,steel);
  // Large triangular recess, open at ground level. Two planes slope down
  // from the ridge of the transparent canopy to the flanking steel rafters.
  for(const sign of [-1,1]){
    const u=x+sign*9.48;
    const at=(y,z)=>a(x+sign*(9.48-.323*y),z);
    const y=28.45;
    r.mirror.tri(pt(at(8.2,.35),8.2),pt(a(x,.37),8.2),pt(a(x,.37),y),linear(0x648389));
    for(const z of [.42,1.33]){
      k.tube(a(u,z),a(x,z),.13,y,.33,ink,k.solid,8);
      k.tube(a(u,z+.34),a(x,z+.34),.15,y,.078,silver);
    }
    for(let j=0;j<9;j++)k.beam(at(9+j*2,.48),a(x,.48),9+2*j,.16,.079,silver);
    for(let j=0;j<6;j++){
      const t=j*1.76,T=t+1.76;
      const ridge=v=>pt(a(x,v),7.79),edge=v=>pt(a(x+sign*6.21,v),5.79);
      r.panes.quad(ridge(t),ridge(T),edge(T),edge(t),linear(0x82b6b9));
      k.tube(a(x,T),a(x+sign*6.21,T),7.79,5.79,.082,steel);
      k.tube(a(x+sign*6.21,T),a(x,T),5.74,5.74,.087,silver);
      k.tube(a(x,T),a(x,T),5.74,7.79,.061,steel);
    }
    for(const d of [2.07,4.14,6.21])k.beam(a(x+sign*d,0),a(x+sign*d,10.56),7.73-d*.322,.115,.14,silver);
    for(const z of [3.51,8.78])k.tube(at(14.6,1.33),a(x+6.21*sign,z),14.6,5.81,.044,ink);
  }
  k.beam(a(x,0),a(x,10.66),7.66,.202,.205,steel);
  portalLights(k,a,22.6,34.55,5.64,10.56,7);
}

function aziaTower(k,r){
  const w=57.15,cap=aziaTop;
  edges(aziaFoot,(u,v,i)=>{
    const e=frame(u,v),l=e.lengthM,n=Math.round(l/1.55);
    const front=i===1;
    if(front){
      for(const [s,t] of [[0,19.09],[38.05,w]])windows(r,e(s),e(t),.09,8.21,12,1,0,teal,s);
    }else windows(r,u,v,.09,8.21,n,1,0,teal,i*43);
    windows(r,u,v,8.19,155.44,n,30,1,i%2?0x458c8b:0x457a85,i*43);
    windows(r,u,v,155.44,cap,n,2,31,0x487481,43*i);
    for(let j=0;j<=n;j++){
      const x=j*l/n;
      let start=.11;
      if(front&&Math.abs(x-28.57)<9.49)start=Math.max(8.21,28.47-3.02*Math.abs(x-28.57));
      const rib=j%4===0||j===n;
      k.beam(e(x,-.14),e(x,rib?.38:.18),start,rib?.182:.079,cap-start,rib?silver:0x9ab4b2);
      if(rib&&l>24)k.face(k.lights,e(x-.031,.392),e(x+.031,.392),start,cap-start-.58,0x6089aa);
    }
    for(const y of [38.1,79.4,119.7,155.46,168.34])k.beam(u,v,y-.15,.4,.232,silver);
    if(front||i===3){
      const mid=front?w*.5:l*.5;
      k.beam(e(mid-.88,.38),e(mid+.88,.38),28.3,.36,cap-28.3,0x283844);
      for(let j=0;j<69;j++)k.beam(e(mid-.72,.57),e(mid+.72,.57),28.5+2.02*j,.05,.096,steel);
      if(front){
        // A second, offset, dark vertical slot stops above the main lobby.
        k.beam(e(37,.36),e(37.72,.36),51.5,.74,116.96,ink);
        k.sign(e(7,.62),e(23.8,.62),159.06,4.3,1);
      }
    }
  });
  k.floor(aziaFoot,166.24,0x526164,k.solid);
  k.block(a.rect(13.7,-37.5,43.5,-10.5),166.22,1.07,0x858c8e);
  for(let j=0;j<6;j++){
    const u=14.8+4.75*j;
    k.block(a.rect(u,-34,u+3.4,-13.3),167.28,.64,steel);
    for(let n=0;n<6;n++)k.beam(a(u,-33+n*3.3),a(u+3.4,-33+n*3.3),167.93,.88,.07,ink);
  }
  aziaLobby(k,r);
}

const grey=0x939899;
function sideBuilding(k,r){
  // w965004773 lacks a verified name and surveyed height. Preserve its
  // original raster height. The planted roof is visible in the aerial.
  edges(annexFoot,(a,b,i)=>{
    const plane=frame(a,b),l=plane.lengthM,n=Math.round(l/2.27);
    k.face(r.mirror,a,b,.03,38.76,0x354046);
    for(let j=0;j<=n;j++){
      const u=j*l/n;
      k.beam(plane(u,-.2),plane(u,.23),.1,.122,38.7,0x716e65);
    }
    for(let m=1;m<=8;m++)k.beam(a,b,m*4.811,.48,.3,i%2?0x777b78:0x5b605e);
  });
  k.floor(annexFoot,38.57,0x88966a,k.foliage);
  k.block(annex.rect(2.2,2.1,14.9,21.8),38.55,.19,0xaa9375);
  k.block(annex.rect(3,30,20,43.6),38.54,.22,0xbfbfba);
  k.floor(annex.rect(23.2,2,31,44),38.65,grey,k.solid);
  for(let j=0;j<11;j++){
    const z=2.5+j*3.7;
    k.beam(annex(24,z),annex(30,z),38.66,2.92,.139,steel);
    k.tuft(annex(1.45,z),38.57,1.08,.8,0x557445);
  }
}

function bankLetters(k,p,u,v,y,scale){
  const xy=(x,z=0)=>p(u+x*scale,v+z);
  const badge=(x,h)=>pt(xy(x),y+h*scale);
  k.lights.tri(badge(-6.64,1.72),badge(-4.48,3.34),badge(-2.33,1.72),linear(0xf7bb38));
  k.lights.tri(badge(-6.64,1.51),badge(-4.48,0),badge(-2.33,1.51),linear(0x196fd4));
  k.sign(xy(-1.94),xy(6.64),y+1.21*scale,2.14*scale,3,white);
  k.sign(xy(-1.93),xy(6.64),y+.19*scale,.94*scale,4,ivory);
}

export const bankLanding=.924;
function bankPortal(k,r){
  const y=bankLanding;
  // The paired flights flank a stone apron and curved entrance. The
  // façade slots continue vertically past the top of the portal.
  const curve=u=>3.38-.027*(u-27.94)**2;
  for(let i=0;i<14;i++){
    const x=18.14+i*1.4,z=curve(x),Z=curve(x+1.4);
    const A=b(x,z),B=b(x+1.4,Z);
    k.face(r.mirror,A,B,y+3.7,13.63,0x507382);
    k.tube(A,A,y+3.66,18.25,.047,silver);
    for(let h=5.12;h<18;h+=2.43)k.beam(A,B,h,.12,.065,silver);
    if(i<5||i>8)k.face(r.mirror,A,B,y,3.72,0x405968);
    if(i%2===0)k.tube(A,A,y,y+3.8,.077,steel);
  }
  k.face(r.wood,b(24.93,-.35),b(30.94,-.35),y,3.79,0x966c41);
  r.screen(b(24.95,3.25),b(30.91,3.25),y,3.73,4,true);
  for(const x of [25.18,26.54,27.93,29.33,30.69]){
    k.beam(b(x,3.09),b(x,3.58),y,.112,3.89,silver);
    k.tube(b(x+.12,3.6),b(x+.12,3.6),y+1,y+2.06,.042,silver);
  }
  k.beam(b(23.9,4.15),b(32,4.15),4.76,3.1,.24,silver);
  for(const x of [24,26,28,30,32])k.tube(b(x,5.66),b(x,2.97),4.8,6.26,.048,steel);
  for(const x of [17.6,38.28]){
    k.beam(b(x-1.23,4),b(x+1.23,4),y,4.04,20.11,stone);
    for(let j=0;j<17;j++)k.beam(b(x-1.22,6.03),b(x+1.22,6.03),1.38+j*1.17,.096,.034,steel);
    k.beam(b(x-.89,6.08),b(x+.89,6.08),y,.23,.62,grey);
    k.face(k.walls,b(x-1.21,6),b(x+1.21,6),.13,20,white);
  }
  k.beam(b(16,4.2),b(40,4.2),18.25,5.9,2.17,stone);
  k.beam(b(18.67,1.84),b(37.2,1.84),18.05,6.9,.28,ink);
  portalLights(k,b,19.57,36.32,18,5.19,9);
  bankLetters(k,b,28,3.91,13.1,1.12);
}

function bankTower(k,r){
  const width=56.93,depth=35.91;
  // Bank of Shanghai, Tange. Three low storeys plus a recessed rear wing.
  edges(wingFoot,(A,B,i)=>{
    if(i>=7)return;
    const q=frame(A,B),l=q.lengthM,n=Math.max(1,Math.round(l/3.81));
    if(i===2)return;
    windows(r,A,B,.16,20.6,n*2,3,60,0x596b76,i*21);
    for(let j=0;j<=n;j++)k.beam(q(l*j/n,-.48),q(l*j/n,.45),.13,.88,20.49,stone);
    for(const y of [4.87,9.49,15.67,19.89])k.beam(A,B,y,1.26,.68,stone);
  });
  k.floor(wingFoot,20.61,0x958d83,k.solid);
  k.block(b.rect(0,-59.73,56.46,-31.47),.12,23.27,stone);
  for(let i=0;i<7;i++){
    const u=3+i*7.56;
    k.block(b.rect(u,-55,u+5.24,-41),23.37,.45,steel);
    for(let j=0;j<9;j++)k.beam(b(u,-54+1.33*j),b(u+5.22,-54+1.33*j),23.82,.47,.113,ink);
  }
  bankPortal(k,r);
  for(const rear of [false,true]){
    const at=rear?(x,v)=>b(width-x,-depth-v):b;
    windows(r,at(0,0),at(width,0),20.44,181.3,36,35,63,0x53697a,rear?48:0);
    const mid=width/2;
    for(let j=0;j<=35;j++){
      const y=20.44+j*4.59;
      k.beam(at(mid-9.6,.11),at(mid+9.6,.11),y-.52,.87,1.14,stone);
      k.beam(at(mid-9.6,.39),at(mid+9.6,.39),y+.61,.54,.098,ivory);
    }
    for(let j=0;j<6;j++)k.beam(at(20.72+3.1*j,-.14),at(20.72+3.1*j,.31),20.64,.17,160.53,silver);
    for(const side of [-1,1]){
      const x=mid+side*19.14;
      const q=(u,v)=>at(x+u*side,v);
      for(const [u,w,d] of [[-8.7,1.08,1.37],[-5.89,.61,.82],[-3.32,1.23,1.46],[3.32,1.23,1.46],[5.89,.61,.82],[8.86,1.18,1.3]]){
        k.beam(q(u,-.09),q(u,d),20.48,w,161.28,stone);
        if(w>1){
          k.beam(q(u,d),q(u,d+.084),20.64,.19,160.94,ivory);
          k.face(k.lights,q(u-.037,d+.11),q(u+.037,d+.11),20.55,160.84,0xd6b684);
        }
      }
      for(const y of [55.68,91.18,126.77,178.5]){
        k.beam(q(-9.19,.72),q(9.34,.72),y-.68,1.68,1.28,stone);
        k.beam(q(-9.43,.72),q(9.43,.72),y+.57,1.79,.18,ivory);
      }
      for(let j=0;j<=5;j++)k.beam(q(-2.6+1.04*j,.7),q(-2.6+1.04*j,.26),136,.12,42.9,silver);
      for(let j=0;j<=23;j++)k.beam(q(-2.65,.69),q(2.65,.69),136+j*1.78,.24,.132,silver);
      for(const j of [-8.87,-3.32,3.32,8.87])k.beam(q(j,.16),q(j,1.38),179.54,1.15,5.51,stone);
      k.beam(q(-9.25,.44),q(9.27,.44),184.45,1.79,.93,stone);
    }
    // Inward curve of the glass between the two projecting shoulder piers.
    for(let i=0;i<18;i++){
      const u=-12.85+25.7*i/18,v=u+25.7/18;
      const arc=t=>at(mid+t,-7.6+.022*t*t);
      windows(r,arc(u),arc(v),181.12,219.8,1,8,98,0x465e71,i);
      k.tube(arc(u),arc(u),181.17,219.84,.084,silver);
      k.beam(arc(u),arc(v),219.71,.51,.41,ivory);
      k.beam(arc(u),arc(v),181.16,.51,.34,silver);
    }
    bankLetters(k,at,mid,-2.09,211.5,1.9);
  }
  for(const x of [0,width]){
    windows(r,b(x,-depth),b(x,0),20.34,181.35,22,35,63,0x778694,x);
    for(let i=0;i<=11;i++){
      const v=-depth*i/11;
      k.beam(b(x-.71,v),b(x+.71,v),20.39,i%3===0?1.63:.87,161.04,stone);
    }
    for(let j=0;j<18;j++)k.beam(b(x,-depth),b(x,0),27.51+j*8.74,1.22,.84,stone);
  }
  k.floor(b.rect(0,-depth,width,0),181.31,0x8b8882,k.solid);
  k.block(b.rect(14,-27.72,43,-8.21),181.29,36.42,0x475863,r.mirror);
  for(const x of [10.2,46.73]){
    k.block(b.rect(x-5.54,-32.95,x+5.54,-2.96),181.26,bankRoof-181.26,stone);
    for(const v of [-33.11,-2.78]){
      k.face(r.mirror,b(x-3.09,v),b(x+3.09,v),183.4,43.6,0x384451);
      for(let i=0;i<24;i++)k.beam(b(x-3.23,v),b(x+3.23,v),184.18+i*1.64,.38,.26,stone);
      for(const dx of [-3.84,3.84]){
        k.beam(b(x+dx,v-.5),b(x+dx,v+.51),181.29,1.62,48.71,stone);
        k.face(k.lights,b(x+dx-.088,v+.57),b(x+dx+.088,v+.57),182.05,46.8,0xf3d5a3);
      }
    }
    const mast=b(x,-16.85);
    k.tube(mast,mast,bankRoof-.4,242.5,.36,silver);
    k.tube(mast,mast,242.42,bankTip,.153,silver);
    k.tube(mast,mast,bankTip-.35,bankTip,.23,0xd94238,k.lights);
  }
}

function goldenLandmark(k,r){
  // Dark window bays and stone grid. No occupied office lighting or
  // public entrances have been assumed for the enclosed site.
  const width=44.29,depth=44.95,sand=0xb79b80,brown=0x84634c;
  function storeys(ring,y,Y,cols,rows){
    edges(ring,(a,b)=>{
      const q=frame(a,b),m=q.lengthM/cols;
      k.face(r.mirror,a,b,y,Y-y,0x342f31);
      for(let i=0;i<=cols;i++){
        const x=m*i;
        k.beam(q(x,-.42),q(x,.45),y,i%3?.49:.77,Y-y,sand);
        k.beam(q(x,-.49),q(x,.56),y,.176,Y-y,bronze);
      }
      for(let j=0;j<=rows;j++){
        const h=y+(Y-y)*j/rows;
        k.beam(a,b,h-.36,.89,.72,brown);
        k.beam(a,b,h+.31,.99,.16,sand);
      }
    });
  }
  storeys(goldFoot,.12,166.75,12,37);
  k.block(g.rect(-.6,-depth-.51,width+.57,.59),166.45,1.84,brown);
  for(const [inset,lo,hi,n] of [[0,168,177.36,9],[5.2,178.15,187.96,7]]){
    const ring=g.rect(inset,-depth+inset,width-inset,-inset);
    edges(ring,(a,b)=>{
      const f=frame(b,a),w=f.lengthM/n,top=hi-2.94;
      k.face(r.mirror,a,b,lo,hi-lo,0x343137);
      for(let j=0;j<n;j++){
        const s=j*w;
        k.beam(f(s,-.4),f(s,.55),lo,.94,hi-lo,sand);
        // Masonry spandrels fill the space above each arched opening.
        for(let m=0;m<10;m++){
          const end=i=>{
            const t=Math.PI*i/10;
            return [f(s+w*.5-w*.403*Math.cos(t),.24),top+w*.44*Math.sin(t)];
          };
          const [u,U]=end(m),[v,V]=end(m+1);
          k.solid.quad(pt(u,U),pt(v,V),pt(v,hi),pt(u,hi),linear(sand));
          k.tube(u,v,U,V,.11,brown,k.solid,4);
        }
        k.beam(f(s),f(s+w),lo+.78,.91,.43,sand);
      }
      k.beam(a,b,hi-.4,1.3,.58,bronze);
    });
    k.block(ring,hi,.96,sand);
  }
  function hip(x,z,r,y,Y){
    const rim=g.rect(x-r,z-r,x+r,z+r);
    const apex=g(x,z);
    edges(rim,(a,b,i)=>{
      k.solid.tri(pt(a,y),pt(b,y),pt(apex,Y),linear(i%2?0x5b5045:0x67564c));
      k.tube(a,apex,y,Y,.093,bronze);
    });
  }
  for(const x of [2.51,width-2.51])for(const z of [-2.51,2.51-depth])hip(x,z,2.66,178.2,184.12);
  hip(width*.5,-depth*.5,16.72,188.82,201.77);
  const cap=g.rect(20.74,-23.83,23.54,-21.06);
  edges(cap,(a,b)=>{
    k.tube(a,a,200.18,204.08,.154,bronze);
    k.beam(a,b,203.83,.36,.28,brown);
    k.beam(a,b,201.06,.37,.28,brown);
  });
  hip(width*.5,-depth*.5,1.88,204.04,goldTop);
}
export function dongyuan(k,night){
  const r=publicRoom(k,glass);
  aziaTower(k,r);
  bankTower(k,r);
  sideBuilding(k,r);
  goldenLandmark(k,r);
  const plants=dongyuanStreets(k,r,bankLanding);
  const model=r.install(k.finish(night,false),night,a(28.57,4),21);
  // The central passage at AZIA is open to the lobby. Keep the tower
  // above it and stop people at the turnstiles, not at the canopy.
  model.buildings=[
    {ring:aziaFoot,base:8.17,height:aziaTop},
    {ring:a.rect(0,-27.2,19.08,0),base:0,height:8.17},
    {ring:a.rect(38.05,-47.5,57.15,0),base:0,height:8.17},
    {ring:a.rect(12.26,-47.5,38.05,-13.94),base:0,height:8.17},
    {ring:annexFoot,base:0,height:38.8},{ring:officeFoot,base:0,height:181.31},
    {ring:b.rect(0,-59.73,56.46,-31.47),base:0,height:23.27},{ring:wingFoot,base:0,height:20.61},
    {ring:b.rect(4.66,-32.95,52.27,-2.96),base:181.3,height:bankRoof},
    {ring:goldFoot,base:0,height:goldTop},{ring:gardenFence,base:0,height:2.32}];
  const setPlants=plants.install(model),change=model.setNight;
  model.setNight=value=>{change(value);setPlants(value);};
  model.setNight(night);
  return model;
}
