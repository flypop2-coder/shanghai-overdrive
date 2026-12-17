import * as T from 'three';
import stars from '../tools/surveys/magnolia-constellations.json' with {type:'json'};
import {Batch,linear,meshInto} from './city-geometry.js';
import {mix,pt,len,frame,circle,edges} from './pujiang-detail.js';
import {stationPlan as plan,platformAxis as f,stationStairs} from './magnolia-station.js';
import {liftHall as counter,mallLevel as level} from './magnolia-site.js';

// The twelve panels occupy the 120 m central vault. Project each set
// of chart stars separately, preserving the constellation's aspect ratio.
// Coordinates adapted from d3-celestial. See constellation-credits.txt.
const mid=-16.5,start=-101;
function vault(ctx){
  const {k,paint}=ctx;
  const sky=new Batch(),spark=new Batch();
  const at=(s,u,offset=0)=>pt(f(s,mid+u),level+3.986-.091*u*u+offset);
  const light=(s,u,r,v)=>{
    const ch=linear(v);
    spark.quad(at(s-r,u-r,-.024),at(s+r,u-r,-.024),at(s+r,u+r,-.024),at(s-r,u+r,-.024),ch);
  };
  for(let j=0;j<12;j++){
    const a=start+10*j;
    for(let i=0;i<14;i++){
      const u=-2.8+.4*i,v=u+.401;
      const tone=linear(0x253f70).map(c=>c*(1-.071*u*u));
      sky.quad(at(a,u),at(a+10,u),at(a+10,v),at(a,v),tone,[[0,0],[1,0],[1,1],[0,1]]);
      for(const t of [0,2.5,5,7.5]){
        paint.quad(at(a+t,u,-.008),at(a+t+.021,u,-.008),at(a+t+.021,v,-.008),at(a+t,v,-.008),linear(0x101e34));
      }
    }
    let seed=31+j*924;
    const rnd=()=>((seed=seed*48271%2147483647)/2147483647);
    for(let i=0;i<116;i++)light(a+10*rnd(),5.43*(rnd()-.5),.009+.017*rnd(),0x98c8ff);
    const points=stars[j].flat();
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const X=(Math.min(...xs)+Math.max(...xs))/2,Y=(Math.min(...ys)+Math.max(...ys))/2;
    const scale=Math.min(7.28/(Math.max(...xs)-Math.min(...xs)),4.23/(Math.max(...ys)-Math.min(...ys)));
    const project=([x,y])=>[a+5+(X-x)*scale,(y-Y)*scale];
    const seen=new Set();
    for(const line of stars[j]){
      let last;
      for(const p of line){
        const [s,u]=project(p);
        if(!seen.has(String(p)))light(s,u,.051+.046*rnd(),0xf1faff);
        seen.add(String(p));
        if(last){
          const n=Math.ceil(len(last,[s,u])/.103);
          for(let i=1;i<n;i++)light(...mix(last,[s,u],i/n),.016,0x88cff5);
        }
        last=[s,u];
      }
    }
  }
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true});
  const time={value:0};
  const lamp=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,depthWrite:false});
  lamp.onBeforeCompile=shader=>{
    shader.uniforms.stationTime=time;
    shader.vertexShader='varying vec2 lightPoint; varying float stationPhase;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nlightPoint=uv*2.-1.;stationPhase=dot(position.xz,vec2(3.1,4.9));');
    shader.fragmentShader='uniform float stationTime; varying vec2 lightPoint; varying float stationPhase;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
        float r=length(lightPoint);
        diffuseColor.a*=1.-smoothstep(.54,.99,r);
        outgoingLight*=1.12+.5*sin(stationPhase+stationTime*1.76);
        #include <opaque_fragment>`);
  };
  const starMap=meshInto(k.group,spark,lamp);
  starMap.onBeforeRender=()=>{time.value=performance.now()*.001;};
  starMap.name='国际客运中心站 · 黄道十二星座';
  meshInto(k.group,sky,mat).name='国际客运中心站 · 120 米蓝色拱顶';
  return model=>{
    const drop=model.release;
    model.release=()=>{mat.dispose();lamp.dispose();drop();};
  };
}

function stoneColumn(ctx,p,w,h){
  const {k,wall,paint}=ctx;
  const footing=frame(...p),n=footing.lengthM;
  const ring=[footing(0,-w),footing(n,-w),footing(n,w),footing(0,w)];
  edges(ring,(a,b,i)=>{
    k.face(paint,a,b,level,.125,0x282c30);
    k.face(paint,a,b,level+.125,h-.125,[0xaab9c2,0xd2dde3,0xacc1c9,0xdbe5e9][i]);
    k.beam(a,b,level+h-.065,.048,.052,0x9ba2a2);
    wall(a,b,level,h);
    k.box(a,level+.09,.039,.039,h-.09,0x636971);
  });
}
function mainHall(ctx){
  const {k,paint,wall,lamp}=ctx,y=level;
  const r=(a,b,c,d)=>f.rect(a,b+mid,c,d+mid);
  for(const sign of [-1,1]){
    k.floor(r(start,sign*2.805,start+120,sign*10.4),y+3.26,0xa09e97,paint);
    for(let i=0;i<48;i++){
      const d=sign*(2.824+.157*i);
      k.floor(r(start,d,start+120,d+.028),y+3.243,0x4b4d54,paint);
    }
    for(const s of [2.83,3.8,6.18,9.63]){
      const d=sign*s;
      for(let n=0;n<10;n++)k.floor(r(start+n*12,d,start+n*12+11.73,d+.092),y+3.212,0xf4fbff,lamp);
    }
    for(let n=0;n<=15;n++){
      const s=start+n*8.0,d=mid+sign*3.212;
      stoneColumn(ctx,[f(s-.564,d),f(s+.564,d)],.47,3.24);
      for(const dir of [-1,1]){
        const a=f(s+.568*dir,d-.364*dir),b=f(s+.568*dir,d+.364*dir);
        k.face(paint,a,b,y+1.11,1.114,0x122c49);
        for(let j=0;j<7;j++){
          const t=.18+(j*7+n*29)%68/100;
          k.face(lamp,mix(a,b,t),mix(a,b,t+.033),y+1.97-j*.077,.034,0xcdedff);
        }
      }
    }
    for(const s of [-74,-38,-9]){
      const d=mid+sign*9.7;
      k.face(paint,f(s,d),f(s+8,d),y+.44,2.01,0x253746);
      k.sign(f(sign>0?s+7.2:s+.8,d-sign*.045),f(sign>0?s+.8:s+7.2,d-sign*.045),y+1.03,.63,sign>0?20:19);
      for(let j=0;j<9;j++){
        const a=f(s+j*.97,d-sign*1.27),b=f(s+j*.97,d-sign*.13);
        k.beam(a,b,y,.19,.91,0x889393);
        k.beam(a,b,y+.82,.242,.104,0x374649);
        k.tube(a,a,y+.922,y+.94,.057,0xa6f9ce,lamp);
        if(j<8)wall(a,f(s+(j+1)*.97,d-sign*1.27),y,.98);
      }
    }
  }
  // Square granite tiles on the central path, as seen in the public hall.
  for(let i=0;i<150;i++)for(let j=-4;j<4;j++){
    const a=start+i*.8;
    k.floor(r(a,j*.8,a+.8,(j+1)*.8),y+.009,(i+j)%2?0x7f8286:0xc1beb8,paint);
  }
  for(const s of [-130,-106,22,45]){
    const a=f(s,mid-2.46),b=f(s,mid+2.46);
    k.face(paint,a,b,y+2.38,.65,0x141e26);
    k.sign(f(s-.022,mid-2.21),f(s-.022,mid+2.21),y+2.54,.33,21);
    k.sign(f(s+.022,mid+2.21),f(s+.022,mid-2.21),y+2.54,.33,18);
    for(const offset of [-1.7,1.7]){
      const p=f(s,mid+offset);
      k.tube(p,p,y+2.98,y+4.18,.031,0x404950,paint);
    }
  }
}

function strip(ctx,points,color,link){
  const {k,paint,lamp}=ctx;
  for(let i=1;i<points.length;i++){
    const basis=frame(points[i-1],points[i]),L=basis.lengthM;
    const start=i===1&&points===plan.court.link ? 2.82 : 0;
    for(const d of [-1.85,1.85]){
      k.beam(basis(start,d),basis(L,d),level+3.37,.178,.13,0xc6c8c7);
      k.tube(basis(start,d),basis(L,d),level+3.31,level+3.31,.049,0xf7fffb,lamp);
    }
    const h=level+.012;
    k.floor([basis(0,-.175),basis(L,-.175),basis(L,.174),basis(0,.174)],h,color,paint);
    for(let s=3;s<L-1;s+=4){
      const n=link?-1:1;
      k.floor([basis(s+n*.29,0),basis(s-n*.18,-.14),basis(s-n*.18,.14)],h+.006,0xf0f1e7,lamp);
    }
  }
}

// Shared wall-free openings connect the mapped station exits and LG1.
// Only the public concourse is traversable. Train platforms are off scene.
export function cruiseConcourse(ctx){
  const {k,terrazzo,paint,wall,lamp}=ctx;
  for(const [ring,...holes]of plan.floor){
    k.floor(ring,level,0xbcb7af,terrazzo,holes);
  }
  for(const [ring,...holes]of plan.ceiling)k.floor(ring,level+4.16,0xcacac7,paint,holes);
  for(const line of plan.walls)for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i];
    if(len(a,b)<.015)continue;
    wall(a,b,level-.12,4.34);
    k.face(paint,a,b,level,4.18,0xc4c2bc);
    k.face(paint,a,b,level,.147,0x8a8983);
    for(const h of [.8,1.58,2.36,3.12])k.beam(a,b,level+h,.031,.014,0x737578);
    const n=Math.ceil(len(a,b)/1.57);
    for(let j=0;j<n;j++)k.box(mix(a,b,j/n),level+.14,.02,.02,3.65,0x8f9292);
    k.beam(a,b,level+2.86,.077,.118,0x00775d);
  }
  for(const [i,path]of plan.links.entries()){
    const b=frame(...path),L=b.lengthM-7.63;
    const d=frame(b(0),b(L));
    strip(ctx,[b(0),b(L)],0xbba368,true);
    for(const t of [4.68,L-.67]){
      k.face(paint,d(t,-2.26),d(t,2.26),level+2.42,.713,0x0f1e26);
      k.sign(d(t+.02,1.83),d(t+.02,-1.83),level+2.544,.39,14+i,0xffdf7a);
      k.sign(d(t-.02,-1.88),d(t-.02,1.88),level+2.544,.39,18);
    }
    const e=stationStairs[i];
    k.floor(e.at.rect(e.run+.01,-e.width,e.run+5.13,e.width),level+3.192,0x9b9c9d,paint);
  }
  for(const [i,path] of plan.retail.entries())strip(ctx,path,i===2?0x536565:0x1d92a2,false);
  strip(ctx,plan.court.link,0x1d92a2,false);
  strip(ctx,plan.passage.link,0x358a85,false);
  mainHall(ctx);
  return vault(ctx);
}
