import {pt,edges,circle,mix} from './pujiang-detail.js';
import {linear} from './city-geometry.js';
import {play as f,loungeOutline,loungeLevel as top,gardenLevel as base,terraceStair as st,stairTread} from './playground-site.js';

const white=0xf3f1e7,bar=0x333839,wood=0xbf997b,steel=0x797870;
const mustard=0xffb51e,yellow=0xe9a223;

// A fan of narrow ribs is carried on the rim and on a low ring. The
// legs and arms are shared by the terrace, cocktail bar and slide exit.
function chair({k,wall},x,z,y,a,c){
  const u=Math.cos(a),v=Math.sin(a);
  const p=(s,d)=>f(x+u*d-v*s,z+v*d+u*s),rim=j=>p(.389*Math.cos(j*Math.PI/4),.351*Math.sin(j*Math.PI/4));
  const h=j=>y+.733+.248*Math.sin(j*Math.PI/4);
  const face=linear(c),centre=pt(p(0,0),y+.362);
  for(let j=0;j<8;j++){
    const A=rim(j),B=rim(j+1);
    k.solid.tri(centre,pt(A,h(j)),pt(B,h(j+1)),face);
    k.tube(A,B,h(j),h(j+1),.016,bar,k.solid,3);
    if(j%2===1){
      const s=Math.sign(Math.cos(j*Math.PI/4)),d=Math.sign(Math.sin(j*Math.PI/4));
      k.tube(p(.213*s,.188*d),p(.099*s,.072*d),y,y+.431,.016,bar,k.solid,3);
    }
  }
  for(const t of [-1,1])wall(p(-.287,.157*t),p(.287,.157*t),y-.06,.78);
}
export function cafeSet(ctx,x,z,y,n=3,shade=false,phase=0){
  const {k,wall}=ctx,p=f(x,z);
  k.tube(p,p,y,y+.655,.054,bar);
  k.block(circle(p,.401,12),y+.631,.059,0xffe6c5);
  k.block(circle(p,.243,8),y,.054,bar);
  wall(f(x-.277,z),f(x+.277,z),y,.71);
  if(shade){
    k.tube(p,p,y+.664,y+2.795,.033,0x9b8268);
    const rim=circle(p,1.497,12),rib=circle(p,.832,12);
    edges(rim,(a,b,j)=>{
      const i=(j+1)%12;
      const outer=linear([0xe89f10,0xf6b01c,0xf5a11d][j%3]);
      k.solid.quad(pt(a,y+2.129),pt(b,y+2.129),pt(rib[i],y+2.587),pt(rib[j],y+2.587),outer);
      k.solid.tri(pt(rib[j],y+2.587),pt(rib[i],y+2.587),pt(p,y+2.754),linear(mustard));
      k.face(k.solid,a,b,y+2.062,.067,0xcf8910);
      if(j%2===0)k.tube(a,p,y+2.113,y+2.488,.012,0xd1b77f,k.solid,3);
    });
  }
  for(let i=0;i<n;i++){
    const a=i*Math.PI*2/n+phase;
    chair(ctx,x+.888*Math.cos(a),z+.888*Math.sin(a),y,a,i%2?mustard:yellow);
  }
}
function stairs(ctx){
  const {k,wall,lamp}=ctx,{left:l,right:r,count:n,head,run,landing}=st,mid=n/2;
  const rise=(top-base)/n;
  const landingStart=stairTread(mid)-landing;
  function tread(a,b,y){
    const floor=f.rect(l,a,r,b+.006);
    k.block(floor,base-.015,y-base+.01,0xded9cc);
    k.floor(floor,y,0xe6e0d5,k.deck);
    k.face(lamp,f(l,a-.006),f(r,a-.006),y-.042,.026,0xffedcc);
  }
  for(let i=0;i<n;i++)tread(stairTread(i),stairTread(i)+run,base+rise*(i+1));
  tread(landingStart,stairTread(mid),base+rise*mid);
  wall(f(l,head),f(r,head),base-.027,top-base-.16);
  for(const u of [l,r]){
    for(const [a,b,y,Y]of [[stairTread(0),landingStart,base,base+rise*mid],
      [landingStart,stairTread(mid),base+rise*mid,base+rise*mid],[stairTread(mid),head,base+rise*mid,top]]){
      const A=f(u,a),B=f(u,b);
      wall(A,B,base-.144,Y-base+1.224);
      k.tube(A,B,y+1.124,Y+1.124,.041,steel);
      k.tube(A,B,y+.341,Y+.341,.024,steel);
      k.solid.quad(pt(A,y+.218),pt(B,Y+.218),pt(B,Y+.069),pt(A,y+.069),linear(white));
      const count=Math.ceil((b-a)/1.064);
      for(let i=0;i<count;i++){
        const p=mix(A,B,i/count),h=y+(Y-y)*i/count;
        k.tube(p,p,h-.074,h+1.128,.032,steel,k.solid,5);
      }
      k.tube(B,B,Y-.039,Y+1.124,.031,steel,k.solid,5);
    }
  }
}
function turf(k,x,d,w,h,level=top+.021,phase=0){
  const ring=Array.from({length:36},(_,i)=>{
    const a=i*Math.PI/18,c=w*Math.cos(a),s=h*Math.sin(a);
    return f(x+c*Math.cos(phase)-s*Math.sin(phase),d+c*Math.sin(phase)+s*Math.cos(phase));
  });
  k.floor(ring,level,0x446032,k.solid);
}
function skyCafe(ctx){
  const {k,lamp,wall,guard,sportStart}=ctx;
  const lid=f.path([[-30.129,67.593],[-26.35,69.41],[-22.81,70.39],[-18.31,70.66],[-11.861,69.914],
    [-12.647,74.37],[-14.197,78.83],[-16.058,81.929],[-19.43,84.253],[-22.2,85.47],
    [-25.221,85.715],[-27.626,85.312],[-28.896,83.63],[-29.508,81.115],[-30.37,74.911]]);
  const y=top+3.653;
  k.block(lid,y,.492,white);
  k.floor(lid,y-.012,0xe8d8c0,k.solid);
  const p=f(-21,76.85);
  k.floor(lid.map(a=>mix(a,p,.056)),y+.511,0x59823b,k.solid);
  edges(lid,(a,b)=>{
    k.tube(a,b,y+.47,y+.47,.044,white,k.solid,4);
    k.tube(a,b,y-.016,y-.016,.029,0xffe4a5,lamp,4);
  });
  for(const [x,z]of [[-28.681,70.71],[-14.094,72.722],[-17.044,80.429],[-27.69,80.5]]){
    const p=f(x,z);
    k.tube(p,p,top,y,.191,white,k.solid,8);
    wall(f(x-.155,z),f(x+.155,z),top-.03,3.73);
  }
  // The upper kiosk and its screened rear leave a passage on the
  // river-facing side and keep a clear landing at the staircase.
  const booth=f.rect(-27.977,72.063,-23.811,79.636);
  k.block(booth,top-.011,3.691,white);
  edges(booth,(a,b)=>wall(a,b,top-.041,3.759));
  k.face(k.solid,f(-26.96,72.042),f(-24.503,72.042),top+.076,2.8,0x202020);
  k.sign(f(-24.62,72.017),f(-26.85,72.017),top+2.914,.253,sportStart+3);
  const window=(d)=>f(-23.79,d);
  k.face(k.solid,window(73.341),window(78.741),top+1.043,1.838,0x63452c);
  k.face(guard,window(73.389),window(78.716),top+1.625,1.263,0xa3cdd2);
  for(let i=0;i<7;i++){
    const p=f(-23.763,73.801+.713*i);
    k.tube(p,p,top+1.097,top+1.431,.096,i%2?0x79aeab:0xf9ba4e);
    k.tube(p,p,top+1.416,top+1.544,.042,0x9cb4ae);
  }
  k.beam(f(-23.539,73.237),f(-23.539,78.824),top+1.001,.63,.108,wood);
  k.tube(window(73.382),window(78.733),top+2.84,top+2.84,.027,0xffda8a,lamp);
  k.sign(f(-23.718,77.92),f(-23.718,74.004),top+2.969,.454,sportStart+3);
  for(const v of [72.15,74.179,76.24,78.36,80.31]){
    k.beam(f(-26.67,v),f(-16.488,v),y-.214,.162,.219,white);
    const p=f(-19.683,v);
    k.tube(p,p,y-.273,y-.169,.142,0xfff1bf,lamp);
  }
  cafeSet(ctx,-17.771,73.251,top,3,false,.81);
  cafeSet(ctx,-19.063,78.137,top,4,false,1.1);
}
export function loungeDeck(ctx){
  const {k,wall,lamp}=ctx,ring=loungeOutline();
  k.floor(ring,top,wood,k.deck);
  k.floor(ring,top-.429,0xd0bea9,k.solid);
  edges(ring,(a,b,j)=>{
    k.face(k.solid,a,b,top-.42,.419,white);
    if(j===0)return;
    wall(a,b,top-.118,1.371);
    k.face(k.solid,a,b,top-.022,1.207,white);
    k.beam(a,b,top+1.11,.134,.077,white);
    k.tube(a,b,top-.281,top-.281,.036,0xfff3b6,lamp,5);
    if(j%2===1)k.tube(a,a,top-.423,top+1.134,.058,white,k.solid,5);
  });
  for(const [x,z]of [[-26.142,58.472],[-30.111,62.87],[-28.86,68.87],[-13.744,67.14],[-17.426,61.436]]){
    const p=f(x,z);
    k.tube(p,p,base-.01,top-.327,.176,white,k.solid,8);
    wall(f(x-.158,z),f(x+.158,z),base-.041,top-base-.186);
  }
  turf(k,-21.174,65.44,5.554,4.063,top+.011,.32);
  turf(k,-26.965,59.478,3.197,2.141,top+.011,-.33);
  turf(k,-28.391,64.311,1.94,1.85);
  for(const [i,[x,z]]of [[-27.413,59.692],[-28.55,64.48],[-22.479,64.456],[-18.893,66.524],
    [-23.58,67.451],[-19.51,63.598]].entries())
    cafeSet(ctx,x,z,top,i>1?3:4,i<2,i*.38);
  skyCafe(ctx);stairs(ctx);
}
