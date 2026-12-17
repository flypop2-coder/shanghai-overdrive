import {DoubleSide,MeshBasicMaterial} from 'three';
import {atrium,lowerWell as lower,hotelWell,stationPlan} from './magnolia-station.js';
import {stationFlight} from './magnolia-portals.js';
import {handrail} from './magnolia-court.js';
import {lowerLevel as low} from './magnolia-court-site.js';
import {mallLevel as mid} from './magnolia-site.js';
import {screenCenter as centre,balconyEdge as rim} from './magnolia-atrium-site.js';
import {Batch,linear,meshInto} from './city-geometry.js';
import {mix,len,frame,pt,edges,circle} from './pujiang-detail.js';
import {play} from './playground-site.js';

const steel=0x7c7871,slate=0x333337,warm=0xffe7bf;
// The screen is fixed to the inner face of the slab, below the glass.
// Use the cumulative length, including corners, to wrap the art without
// a wide final tile or a visible join at zero. Art is original to the game.
function ribbon(ctx){
  const {k,paint,lamp}=ctx;
  const panels=new Batch();
  let distance=0,length=0;
  edges(rim,(a,b)=>{length+=len(a,b);});
  edges(rim,(a,b,i)=>{
    const u=distance/length,v=(distance+=len(a,b))/length;
    handrail(ctx,a,b,mid,mid,i%7===1);
    const p=mix(a,centre,.003),q=mix(b,centre,.003);
    k.face(paint,a,b,mid-1.414,1.411,slate);
    panels.quad(pt(p,mid-1.35),pt(q,mid-1.35),pt(q,mid-.075),pt(p,mid-.075),
      [1,1,1],[[u,0],[v,0],[v,1],[u,1]]);
    k.tube(p,q,mid-1.376,mid-1.376,.035,slate,paint,4);
    k.tube(p,q,mid-.055,mid-.055,.036,steel,paint,4);
    const t=mix(a,centre,-.027),s=mix(b,centre,-.027);
    k.face(paint,t,s,mid-1.415,.469,steel);
    k.floor([a,b,s,t],mid-1.441,0x4c4240,paint);
    k.tube(t,s,mid-1.426,mid-1.426,.019,0xffc783,lamp,4);
  });
  const mesh=meshInto(k.group,panels,new MeshBasicMaterial({side:DoubleSide}));
  mesh.name='白玉兰广场 · LG2 环形显示屏';
  const time={value:0};
  mesh.material.customProgramCacheKey=()=>'magnolia-wrap';
  mesh.material.onBeforeCompile=shader=>{
    shader.uniforms.elapsed=time;
    shader.vertexShader='varying vec2 ribbonUV;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nribbonUV=uv;');
    shader.fragmentShader='uniform float elapsed;varying vec2 ribbonUV;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
        float phase=6.283185*ribbonUV.x*8.+elapsed*.22;
        vec2 p=vec2((fract(ribbonUV.x*14.-elapsed*.004)-.5)*3.62,ribbonUV.y-.5);
        float v=ribbonUV.y;
        float angle=atan(p.y,p.x);
        float leaf=.214+.173*pow(abs(cos(2.5*angle+.096*elapsed)),2.);
        float l=length(p);
        vec3 field=mix(vec3(.59,.068,.147),vec3(.064,.164,.497),.48+.45*cos(phase-1.122*v));
        float wave=v-.45-.29*sin(phase+v*.127);
        float silk=.5+.5*cos(29.*wave+phase);
        vec3 pink=vec3(1.,.514,.543);
        vec3 gold=vec3(1.,.791,.392);
        vec3 tint=mix(mix(pink,gold,v),vec3(.695,.891,.979),.5+.5*cos(phase));
        float trace=pow(max(0.,silk),12.)*exp(-abs(wave)*5.);
        field+=tint*(trace*.49+.31*exp(-abs(wave)*10.));
        float flower=(1.-smoothstep(leaf-.019,leaf,l))*smoothstep(.03,leaf,l);
        field=mix(field,tint,flower);
        vec2 cell=fract(ribbonUV*vec2(7312.,154.));
        float aa=1.-smoothstep(.002,.005,fwidth(ribbonUV.y));
        outgoingLight=field*(1.23-aa*.21*step(.47,abs(cell.x-.5)));
        #include <opaque_fragment>`);
  };
  mesh.onBeforeRender=()=>{time.value=(performance.now()*.001)%10000;};
  return model=>{
    const release=model.release;
    model.release=()=>{mesh.material.dispose();release();};
  };
}
function structure(ctx){
  const {k,paint,lamp,wall}=ctx;
  for(const [i,h]of [[0,low],[1,mid]]){
    const top=i?-.94:mid-1.033;
    for(let j=0;j<rim.length;j++){
      const p=rim[j],q=rim[(j+1)%rim.length];
      const a=mix(centre,p,1.24),b=mix(centre,q,1.24);
      k.floor([p,q,b,a],top-.042,0x423d3b,paint);
      k.tube(a,b,top-.055,top-.055,.052,0xc6ae84,paint,5);
      if(j%3===0){
        k.tube(mix(p,a,.209),mix(p,a,.671),top-.067,top-.067,.027,warm,lamp,4);
      }
      if(j%2===0)k.tube(p,a,top-.047,top-.047,.025,0x847c70,paint,4);
    }
    for(const j of [1,11,33,42,53,65]){
      const base=mix(centre,rim[j],1.243),cap=mix(centre,rim[j],1.177);
      const radius=.604,foot=circle(base,radius,20);
      const ring=circle(cap,radius,20);
      edges(foot,(p,q,n)=>{
        const shade=Math.abs(Math.cos(n*.497+.98));
        const tone=linear(0xc7c5c4).map(c=>c*(.329+.634*shade));
        paint.quad(pt(p,h),pt(q,h),pt(ring[(n+1)%ring.length],top),pt(ring[n],top),tone);
        wall(p,q,h-.095,top-h+.11);
        k.face(paint,p,q,h+.018,.111,steel);
      });
      for(const v of [.066,.931])k.tube(mix(base,cap,v),mix(base,cap,v),h+(top-h)*v,
        h+(top-h)*v+.019,radius+.016,steel,paint,16);
    }
  }
}
function upperGallery({k,paint,lamp,retail:t,artStart}){
  let u=0;
  for(const line of stationPlan.walls)for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],f=frame(a,b),L=f.lengthM;
    if(L<.043)continue;
    const [s,d]=play.local(...f(L/2)),[station,lateral]=hotelWell.at.local(...f(L/2));
    if(s> -162.7||d<31.9||d>62.4||station<13&&Math.abs(lateral)<4.25)continue;
    const v=u+L/1.373;
    const tint=[0x8f6658,0x787979,0x737882,0x95785f][Math.floor(u*.161)%4];
    t.panel(t.windows,f(-.014,-.122),f(L+.012,-.122),mid+.082,mid+3.29,u,v,tint);
    t.panel(t.metal,f(-.019,-.139),f(L+.029,-.139),mid+3.266,mid+4.174,u/2,v/2,slate);
    for(const h of [.063,3.289]){
      k.tube(f(-.016,-.134),f(L+.017,-.134),mid+h,mid+h,.056,steel,paint,4);
    }
    k.tube(f(-.012,-.192),f(L+.019,-.192),mid+3.391,mid+3.391,.025,warm,lamp,5);
    if(Math.floor(u)%8===4&&L>1.4){
      k.sign(f(L-.072,-.186),f(.071,-.186),mid+.241,2.942,artStart+3+Math.floor(u*.53)%2);
    }
    if(L>3.33){
      const p=f(L/2,-.194);
      k.tube(p,p,mid,mid+3.216,.055,slate,paint,5);
    }
    u=v;
  }
  // The centre uses a louvred ceiling and radial strips, whereas the
  // perimeter of the balcony has a white curved return fascia.
  const h=mid+4.075;
  edges(rim,(a,b,i)=>{
    const p=mix(centre,a,.63),q=mix(centre,b,.63);
    k.floor([a,b,centre],h,0x393a3e,paint);
    k.face(paint,a,b,h-.591,.602,0xc2bbb3);
    k.tube(a,b,h-.586,h-.586,.044,0x8b8075,paint,5);
    k.tube(p,q,h-.061,h-.061,.035,warm,lamp,4);
    for(let j=0;j<4;j++){
      const t=mix(a,b,j*.25);
      k.tube(t,mix(centre,t,.161),h-.02,h-.02,.018,0x79706b,paint,3);
    }
    if(!((i+3)%7))k.tube(p,mix(centre,p,.626),h-.043,h-.043,.03,0xffe6c3,lamp,4);
  });
}
function lowerGallery(ctx){
  const {k,paint,wall,retail:t,lamp,terrazzo,streetStart}=ctx;
  for(const [ring,...holes]of atrium.bottom)k.floor(ring,low,0xbdb3a6,terrazzo,holes);
  for(const [ring,...holes]of atrium.underside)k.floor(ring,mid-1.017,0x8c8074,paint,holes);
  for(const row of atrium.walls){
    let offset=0;
    for(let j=1;j<row.length;j++){
      const f=frame(row[j-1],row[j]),L=f.lengthM;
      if(L<.012)continue;
      const a=f(0),b=f(L),u=offset/1.509,v=(offset+=L)/1.509;
      wall(a,b,low-.09,mid-low+.107);
      k.face(paint,a,b,low,mid-low,0x5a5147);
      t.panel(t.windows,f(0,-.042),f(L,-.042),low+.118,mid-1.772,u,v,0x765338);
      t.panel(t.metal,f(0,-.073),f(L,-.073),mid-1.821,mid-1.016,u*.337,v*.337,0x3b3c3c);
      k.tube(f(0,-.097),f(L,-.097),mid-1.715,mid-1.715,.036,warm,lamp,4);
      if(L>5.47){
        const m=L/2;
        k.sign(f(m+2.19,-.122),f(m-2.19,-.122),mid-1.633,.473,streetStart+4);
      }
    }
  }
  // A full-size landing prevents an underground wall crossing the tread.
  const {at:f,run:r,width:w,cut}=lower;
  stationFlight(ctx,lower,low);
  for(let j=0;j<3;j++){
    const a=cut[j],b=cut[j+1];
    handrail(ctx,a,b,mid,mid,true);
    k.face(paint,a,b,mid-1.022,1.022,0xb8b2a7);
  }
  k.face(paint,f(0,-w),f(0,w),low-.127,mid-low+.117,0x5a534c);
  wall(f(0,-w),f(0,w),low-.128,mid-low+.101);
  k.face(paint,f(r+1.565,-w),f(r+1.565,w),mid-.923,.751,slate);
  k.sign(f(r+1.537,-1.457),f(r+1.537,1.457),mid-.783,.464,streetStart+16);
  const gate=frame(...atrium.gate),L=gate.lengthM;
  k.sign(gate(L-.316,-.194),gate(.316,-.194),mid-1.658,.495,streetStart+3);
}
export function screenAtrium(ctx){
  lowerGallery(ctx);upperGallery(ctx);structure(ctx);
  return ribbon(ctx);
}
