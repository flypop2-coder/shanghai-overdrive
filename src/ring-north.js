import {linear} from './city-geometry.js';
import {edges,frame,mix,pt,circle,len} from './pujiang-detail.js';
import {publicRoom} from './culture-finishes.js';
import {hotel as h,dbs as d,fox as f,kempFoot,dbsFoot,foxFoot,kempHeight,rampFoot} from './ring-north-site.js';
import {ringStreets} from './ring-north-streets.js';

export const ringCaptions=['Kempinski','Grand Kempinski Hotel','Shanghai','上海凯宾斯基大酒店',
  '星展银行','DBS','星展银行大厦','FOXCONN','陆家嘴环路','LUJIAZUI HUANLU','百步街','BAIBU JIE',
  '滨江大道','BINJIANG DADAO','东园路','DONGYUAN LU','陆家嘴环路东园路','1366','1318','1288','P','陆家嘴金融城1路'];
const bronzeTrim=0xb49166,rim=0xc6d0d1,iron=0x263442,sill=0x869ba6,white=0xfafaff,honey=0xffcf84;
// Three UV ranges on one batch. Module coordinates stay in the plane of
// each window even on the tilted folds. Filter the lights beyond street LOD.
const facade={name:'陆家嘴环路 · 客房与双层办公幕墙',fragment:`
  vec2 m=moduleUV, c=fract(m), grad=fwidth(m);
  float hotel=step(79.9,m.y), fox=step(39.9,m.y)-hotel;
  float row=floor(m.y);
  float seed=fract(sin(dot(vec2(floor(m.x*mix(.32,.5,hotel)),row),vec2(5.94,17.21)))*1839.);
  float line=smoothstep(.012,.051,min(c.x,1.-c.x));
  float pane=line*smoothstep(.075,.12,c.y)*(1.-smoothstep(.78,.82,c.y));
  float detail=1.-smoothstep(.32,1.22,max(grad.x,grad.y));
  float blind=smoothstep(.56+seed*.2,.59+seed*.2,c.y);
  diffuseColor.rgb*=mix(.87,mix(.45,1.16,pane)*(1.-.16*blind),detail)*(.84+seed*.21);
  float lit=step(.64+.14*hotel+.07*fox,seed);
  vec3 tint=mix(mix(vec3(.35,.61,.96),vec3(1.,.78,.45),fract(seed*12.)),vec3(1.,.64,.28),hotel);
  float lamp=mix(.24,pane*(1.-blind*.77),detail);
  float strip=(1.-smoothstep(.009,.034,abs(c.y-.027)))*mix(.05,1.,detail);
  totalEmissiveRadiance+=evening*(tint*lamp*lit*(.18+.47*seed)+vec3(.005,.017,.036)
    +vec3(.018,.102,.76)*hotel*strip*(.48+.52*line));
`};
function panes(r,a,b,y,Y,n,t,rows,col,u=0){
  r.office.quad(pt(a,y),pt(b,y),pt(b,Y),pt(a,Y),linear(col),[[u,t],[u+n,t],[u+n,t+rows],[u,t+rows]]);
}
function lobby(k,r,p,x,v,w,id){
  // A shallow glazed recess, real revolving doors, paired side doors and a
  // visible interior back wall. Public circulation stops at the doors.
  const a=x-w/2,b=x+w/2;
  k.face(r.wood,p(a,v-3),p(b,v-3),.09,6,0x946849);
  k.floor(p.rect(a,v-3,b,v+.12),.154,0xc3bdb4);
  for(const j of [a,b]){
    k.face(r.mirror,p(j,v-3),p(j,v),.13,5.9,sill);
    k.beam(p(j-.2,v),p(j+.2,v),.14,.72,6,iron);
  }
  for(let i=0;i<8;i++){
    const u=a+(.5+i)*w/8;
    k.face(r.wood,p(u-.15,v-2.93),p(u+.15,v-2.93),.16,5.2,0x4f3631);
    k.face(r.wood,p(u-.57,v-2.84),p(u+.57,v-2.84),1.22,2.95,i%3?0xcfa873:0x71452e);
    k.beam(p(u-.28,v-1.3),p(u+.28,v-1.3),4.4,.5,.06,honey);
  }
  for(const side of [-1,1]){
    const u=x+side*1.58,s=x+side*4.64;
    r.screen(p(u,v),p(s,v),.16,3.19,2,true);
    r.screen(p(s,v),p(x+side*w*.5,v),.16,3.19,2,true);
    for(const i of [2.96,3.25])k.tube(p(x+side*i,v+.09),p(x+side*i,v+.09),.79,1.67,.034,rim);
    k.beam(p(u,v),p(s,v),.16,.12,.1,rim);
    k.beam(p(s,v-.1),p(s,v+.1),.155,.1,3.4,rim);
  }
  k.beam(p(a,v-2.77),p(b,v-2.77),1.04,.19,.18,iron);
  k.beam(p(a,v-2.74),p(b,v-2.74),4.17,.19,.18,iron);
  for(const z of [v-2.21,v-.71])k.beam(p(a,z),p(b,z),5.03,.36,.18,0xe2c39c);
  const door=circle(p(x,v),1.54,20);
  edges(door,(a,b)=>k.face(r.panes,a,b,.17,3.1,0xb0d3de));
  for(const angle of [.52,2.09]){
    const u=Math.cos(angle)*1.49,z=Math.sin(angle)*1.49;
    r.screen(p(x-u,v-z),p(x+u,v+z),.16,3.14,2,true);
  }
  k.block(door,3.27,.24,rim);
  r.screen(p(a,v),p(b,v),3.49,2.48,8,true);
  k.beam(p(a,v),p(b,v),3.29,.5,.38,iron);
  if(id!=null)k.beam(p(x-2.8,v+.45),p(x+2.8,v+.45),3.81,.48,.86,iron);
  if(id!=null)k.sign(p(x-2.34,v+.71),p(x+2.34,v+.71),3.93,.55,id);
  k.beam(p(a,v-.97),p(b,v-.97),5.8,4.4,.27,sill);
  for(const s of [a-.93,b+.93]){
    k.block(circle(p(s,v+1),.48,9),.14,.63,0x574542);
    k.tuft(p(s,v+1),.77,.76,.87,0x507438);
  }
}

function headquarters(k,r){
  // Four projecting volumes meet at recessed ventilation slots. At the
  // fifth storey the long river-side podium steps back to a square.
  const w=44.31,depth=66.59,s=depth-w;
  const core=f.rect(1.34,s+1.34,w-1.34,depth-1.34);
  k.block(core,17.64,74.92,0x364653,r.mirror);
  k.block(f.rect(.12,1,w-.12,s+1),.13,17.56,0x546e7e,r.mirror);
  for(const [a,b] of [[0,14.01],[30.3,w]])panes(r,f(a,0),f(b,0),.1,6.14,9,40,1,0x677f8b);
  edges(f.rect(0,0,w,s),(a,b,j)=>{
    if(j===2)return;
    panes(r,a,b,6.2,17.84,Math.round(len(a,b)/1.53),41,3,0x8daebb);
    for(let i=1;i<=3;i++)k.beam(a,b,6.2+3.88*i-.18,.36,.18,rim);
  });
  k.floor(f.rect(.21,.15,w-.21,s+.1),17.86,0x688150,k.foliage);
  for(let i=0;i<4;i++)k.beam(f(2+i*10,.4),f(2+i*10,20.8),17.87,1.4,.1,0xbdbdb2);
  // The V ridges migrate across the vertical bay grid, independently of
  // the horizontal floors on the inner skin.
  edges(f.rect(0,s,w,depth),(a,b,j)=>{
    const plane=frame(b,a),span=plane.lengthM,at=(u,z)=>plane(u,z);
    const bottom=j===0?17.8:6.14,storeys=j===0?17:20;
    panes(r,at(0,-.32),at(span,-.32),bottom,94.75,30,61-storeys,storeys,0x5c7586);
    for(let y=bottom;y<94;y+=4.39)k.beam(at(19.6,-.11),at(24.7,-.11),y,.43,.13,sill);
    for(const side of [-1,1]){
      const u0=span/2+side*1.96,u1=span/2+side*(span/2-.03);
      const step=(u1-u0)/6;
      const point=(t,height)=>{
        const shift=(height-50)*.186*side;
        return at(u0+t*step+shift,.48+(t%1===0?.7:0));
      };
      // Clip in façade coordinates at the corners and the centre joint.
      const limit=(u)=>Math.max(Math.min(u0,u1),Math.min(Math.max(u0,u1),u));
      for(let band=-6;band<18;band++){
        const left=band/2,right=left+.5;
        const cuts=[bottom,94.88];
        for(const t of [left,right])for(const u of [u0,u1]){
          const y=50+(u-u0-t*step)/(.186*side);
          if(y>bottom&&y<94.88)cuts.push(y);
        }
        cuts.sort((a,b)=>a-b);
        for(let i=1;i<cuts.length;i++){
          const y=cuts[i-1],Y=cuts[i];
          const vertex=(t,h)=>{
            const m=(h-50)*.186*side,x=limit(u0+t*step+m);
            const t0=(x-u0-m)/step;
            const z=.48+.7*(1-2*Math.abs(t0-Math.round(t0)));
            return [pt(at(x,z),h),[x/1.46+j*34,61-(94.88-h)*storeys/(94.88-bottom)]];
          };
          const v=[vertex(left,y),vertex(right,y),vertex(right,Y),vertex(left,Y)];
          const col=linear(band%2?0xb2cbd6:0x799db1);
          for(const ids of [[0,1,2],[0,2,3]]){
            const [a,b,c]=ids.map(i=>v[i]);
            if(Math.abs(ids[1]===1?a[1][0]-b[1][0]:b[1][0]-c[1][0])<1e-5)continue;
            r.office.tri(a[0],b[0],c[0],col,a[1],b[1],c[1]);
          }
          const mid=u0+left*step+((y+Y)/2-50)*.186*side;
          if(mid===limit(mid))k.tube(point(left,y),point(left,Y),y,Y,.056,rim,k.solid,4);
        }
      }
      for(const u of [u0,u1])k.beam(at(u,-.45),at(u,1.24),bottom,.138,95-bottom,rim);
      k.beam(at(u0,.34),at(u1,.34),94.55,1.9,.45,rim);
      if(j===2&&side===1)k.sign(at(25.7,1.45),at(40.6,1.45),91.25,2.38,7);
    }
  });
  k.floor(f.rect(0,s,w,depth),93.93,0x77838c,k.solid);
  for(let j=0;j<9;j++){
    const u=2+4.63*j;
    for(const v of [s+1,s+35])k.block(f.rect(u,v,u+4.38,v+8),93.94,.26,0x4b5e73,r.mirror);
  }
  k.block(f.rect(12,34,32,55),93.93,.89,0xbcc1bd);
  for(let j=0;j<5;j++)k.beam(f(14+3.8*j,36),f(14+3.8*j,52),94.82,2.72,.17,iron);
  for(const [a,b] of [[0,14],[30.3,w]]){
    panes(r,f(a,66.5),f(b,66.5),.08,6.27,9,40,1,0x606e7c);
    for(let i=a;i<=b;i+=3.42)k.beam(f(i,66.3),f(i,67.1),.12,.23,6.05,rim);
  }
  for(const x of [0,w])panes(r,f(x,0),f(x,66.58),.08,6.24,41,40,1,0x748a93);
  lobby(k,r,f,22.15,66.59,16.3);
  k.beam(f(13,68),f(31.3,68),5.69,4.5,.56,0xdbdce1);
  k.beam(f(3,-2),f(41,-2),5.75,5.9,.61,rim);
  for(const x of [5,39])k.tube(f(x,-3.7),f(x,-3.7),.12,5.77,.34,sill);
  lobby(k,r,(Object.assign((u,v)=>f(w-u,-v),{rect:(a,b,A,B)=>f.rect(w-A,-B,w-a,-b)})),22.15,0,16.3);
}
function bank(k,r){
  const w=49.03,l=51.18;
  edges(d.rect(0,0,w,l),(a,b,j)=>{
    const e=frame(b,a),span=e.lengthM;
    panes(r,a,b,6.16,86.76,32,1,17,0x4c7487,j*33);
    for(let i=0;i<=17;i++){
      const y=6.16+80.6*i/17;
      k.beam(a,b,y-.5,.44,.64,0x1d2b38);
      k.beam(a,b,y+.14,.65,.096,0x506070);
    }
    for(let i=0;i<=16;i++){
      const u=i*span/16;
      k.beam(e(u,-.26),e(u,.38),.12,i%4?.098:.32,89.88,iron);
    }
    panes(r,a,b,86.79,90,32,18,1,0x35495c);
    k.beam(a,b,89.64,.69,.36,iron);
    const lo=j===2?[[0,16.45],[32.58,span]]:[[0,span]];
    for(const [u,v] of lo){
      panes(r,e(u),e(v),.09,6.18,(v-u)/1.56,0,1,0x415965);
      for(let i=u;i<v;i+=3.08)k.beam(e(i,-.18),e(i,.36),.09,.22,6.18,iron);
    }
    if(j%2===0){
      const at=(x,z=.51)=>e(span/2+x,z);
      k.sign(at(-14.5),at(-1),83.13,4.1,4,white);
      k.face(k.lights,at(-.45),at(3.23),83.48,3.68,0xd40727);
      for(const sign of [-1,1]){
        const A=at(1.39-sign*1.57,.63),B=at(1.39+sign*1.57,.63);
        k.tube(A,B,83.77,86.85,.18,white,k.lights);
      }
      k.sign(at(3.9),at(14.1),83.1,4.17,5,white);
    }
  });
  k.floor(d.rect(0,0,w,l),87.02,0x787e7e,k.solid);
  k.block(d.rect(10,15,39,36),87,2.26,0xb5b4ac);
  for(const z of [3,39])for(let i=0;i<10;i++){
    const x=3.8+i*4.27;
    k.block(d.rect(x,z,x+3.1,z+8.9),87.02,1.86,sill);
    for(const v of [2.44,6.53])k.floor(circle(d(x+1.55,v+z),1.21,10),88.91,iron,k.solid);
  }
  lobby(k,r,d,24.515,l,16.13,6);
  k.floor(d.rect(14.5,l,34.53,57.2),6.15,0xa6c7d4,r.panes);
  for(let i=0;i<9;i++){
    const x=14.5+i*2.5;
    k.beam(d(x,l),d(x,57.2),5.97,.17,.25,iron);
    k.tube(d(x,55),d(x,55),6.2,6.52,.162,rim);
  }
  for(const z of [52.4,54.8,57.11])k.beam(d(14.48,z),d(34.55,z),5.97,.2,.24,iron);
}

function hotelCrown(k,r){
  // The rounded ends wrap the rectangular glazed fin. This plate sits
  // behind the bowed ballroom front, not above the entire drop-off.
  const plate=h.path([[-4.6,24],[-2,14],[3.4,6.8],[10,2.1],[17,.2],[29,.2],[38,3.2],
    [44.6,8.7],[48.5,15],[49.6,21],[49.6,31],[48.1,38],[45,44],[40.1,49],
    [33.4,53.4],[26.2,55.1],[19.7,55.36],[12.5,54.4],[5.8,51.6],[.7,47.2],[-3,41.3],[-4.6,34.8]]);
  const fin=h.rect(10,1.2,36,56.95);
  for(const [j,outline] of [plate,fin].entries()){
    const Y=kempHeight-(j?0:3.4);
    let phase=0;
    edges(outline,(a,b,i)=>{
      const e=frame(b,a),n=Math.round(e.lengthM/1.54);
      panes(r,a,b,21.8,Y,n,85,22,j?0x437e97:0x547b95,phase);
      phase+=n;
      if(j||i%3===0)k.beam(e(0,-.08),e(0,.17),21.79,.17,Y-21.79,rim);
      if(j&&i%2===0)for(let m=1;m<n;m++){
        const u=m*e.lengthM/n;
        k.beam(e(u),e(u,.25),21.86,.09,Y-22,0x779da7);
      }
      k.beam(a,b,Y-.47,.37,.47,sill);
      k.face(k.lights,e(0,.203),e(e.lengthM,.203),Y-.44,.082,0x6799ed);
    });
    k.floor(outline,Y-.84,0x74848c,k.solid);
  }
  k.block(h.rect(11.2,14,34,40),103.14,.84,0x4c6770,r.mirror);
  for(let x=13;x<=33;x+=3.15)k.beam(h(x,14),h(x,40),103.99,.09,.01,rim);
  for(let z=16;z<=40;z+=3)k.beam(h(11.2,z),h(34,z),103.99,.1,.01,rim);
  for(let i=0;i<6;i++){
    const u=14+i*3;
    k.block(h.rect(u,44,u+2.37,53),103.16,.74,0x979d9d);
  }
  for(const x of [10,36]){
    k.face(k.lights,h(x-.058,57.25),h(x+.058,57.25),22,81.81,0x3376eb);
    for(let j=0;j<22;j++){
      k.face(k.lights,h(x-.52,57.26),h(x+.54,57.26),22.18+j*3.72,.113,0x87b5ff);
    }
  }
  k.sign(h(12,57.32),h(34,57.32),96,3.15,0);
  return plate;
}

function portico(k,r){
  const curve=u=>84.12+.0093*(u-17.4)**2;
  const span=Array.from({length:25},(_,i)=>-6.3+46*i/24);
  const front=(u,y)=>h(u,curve(u)+.164*(y-5.7));
  // The inclined double-height glass grid flares over the driveway.
  for(let i=1;i<span.length;i++){
    const a=span[i-1],b=span[i];
    const A=front(a,5.7),B=front(b,5.7),C=front(b,22),D=front(a,22);
    r.office.quad(pt(A,5.7),pt(B,5.7),pt(C,22),pt(D,22),linear(0x416975),
      [[i-1,81],[i,81],[i,85],[i-1,85]]);
    k.tube(A,D,5.7,22,.061,rim);
    for(let j=0;j<=8;j++){
      const y=5.7+16.3*j/8;
      k.beam(front(a,y),front(b,y),y-.06,.19,.11,sill);
    }
    if(a<7.6||b>26.3)panes(r,A,B,.08,5.74,1,80,1,0x41545d,i);
    k.floor([front(a,22),front(b,22),h(b,79),h(a,79)],22.04,0x69767d,k.solid);
  }
  edges(kempFoot,(a,b,i)=>{
    if(i>=5&&i<=10)return;
    panes(r,a,b,.09,22,Math.max(1,Math.round(len(a,b)/1.47)),80,5,0x325266,35*i);
    k.beam(a,b,21.66,.33,.34,rim);
    for(let m=1;m<=10;m++)k.beam(a,b,2.05*m,.1,.084,sill);
  });
  k.floor(kempFoot,21.82,0x606e76,k.solid);
  for(const x of [-6.3,39.7]){
    k.beam(h(x,curve(x)-.5),h(x,curve(x)+.12),.12,.48,21.93,rim);
    k.tube(front(x,5.7),front(x,22),5.7,22,.21,rim);
    k.face(r.mirror,h(x,curve(x)),h(x,curve(x)+2.72),6.11,15.91,0x445669);
  }
  lobby(k,r,h,17,84.16,19);
  // Fan-shaped metal fascia, glass panels, two V supports and downlights.
  const inner=u=>h(u,curve(u)-.7),outer=u=>h(u,96.6-.022*(u-17)**2);
  for(let i=0;i<18;i++){
    const a=-2+38*i/18,b=a+38/18;
    const A=inner(a),B=inner(b),C=outer(b),D=outer(a);
    k.floor([A,B,C,D],5.81,0xa1bdc3,r.panes);
    k.beam(D,C,5.46,.43,.65,0xd4c4a8);
    k.beam(A,D,5.59,.108,.26,sill);
    for(const t of [.3,.58,.89]){
      const u=mix(A,D,t),v=mix(B,C,t);
      k.beam(u,v,5.58,.092,.18,rim);
      const m=mix(u,v,.5);
      k.tube(m,m,5.45,5.61,.138,honey,k.lights);
    }
  }
  const planters=[];
  for(const x of [4.1,29.9]){
    for(const s of [-1,1])k.tube(h(x,93.3),h(x+3.42*s,93.3),.34,5.78,.177,0xc9c6b5,k.solid,10);
    const ring=Array.from({length:24},(_,i)=>h(x+6.1*Math.cos(i*Math.PI/12),93.32+1.63*Math.sin(i*Math.PI/12)));
    k.block(ring,.11,.41,0x564441);
    planters.push({ring,base:.12,height:.74});
    edges(ring,(a,b)=>k.face(k.lights,a,b,.48,.065,honey));
    for(let i=-10;i<=10;i++){
      const u=x+i*.51;
      for(const s of [-1,0,1])k.tuft(h(u,93.37+s*(1-i*i*.005)),.53,.47,.28+.065*Math.cos(i*3),s&&i%4?0x536137:0xa64735);
    }
  }
  k.sign(h(9.4,86.11),h(24.6,86.11),7.95,3.24,0);
  for(const u of [-2,36]){
    for(let i=0;i<6;i++)k.tube(h(u,87.8+i*.77),h(u,87.8+i*.77),.12,5.76,.066,bronzeTrim);
  }
  k.sign(h(3.7,88.62),h(30.3,88.62),24.74,2.02,1);
  k.sign(h(12.3,88.62),h(21.7,88.62),22.91,1.95,2);
  k.sign(h(7.2,88.46),h(26.8,88.46),20.11,1.94,3);
  for(const x of [6,10,14,18,22,26,29])k.tube(h(x,88),h(x,88),21.69,25.75,.054,iron);
  return {plate:hotelCrown(k,r),planters};
}

export function ringNorth(k,night){
  const r=publicRoom(k,facade);
  headquarters(k,r);
  bank(k,r);
  const {plate,planters}=portico(k,r);
  ringStreets(k,r);
  const model=r.install(k.finish(night,false),night,h(17,92),28);
  model.buildings=[
    {ring:kempFoot,base:0,height:22},{ring:plate,base:22,height:100.6},{ring:h.rect(10,1.2,36,56.95),base:22,height:kempHeight},
    {ring:dbsFoot,base:0,height:90},{ring:foxFoot,base:0,height:17.86},{ring:f.rect(0,22.28,44.31,66.59),base:17.86,height:95},
    {ring:rampFoot,base:0,height:3.75},...planters];
  return model;
}
