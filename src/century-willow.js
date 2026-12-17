import {DoubleSide,MeshLambertMaterial} from 'three';
import {willowSprayMap,installTimber} from './willow-timber.js';
import {Batch,linear} from './city-geometry.js';
import {frame,mix,pt,len,edges,circle} from './pujiang-detail.js';
import {planting} from './river-planting.js';
import {willow} from './willow-site.js';
import {willowWater} from './willow-water.js';
import {willowLight} from './willow-light.js';
import {avenueBorders,vergeEdge} from './century-verge.js';
import {forkTip} from './century-fork.js';

const route=frame(...willow.axis);
const bridgeY=.227,pavingY=.168;
const triangle=.148;

function paving(k){
  // Retain the two intersecting mapped paths at the east, including the
  // short dogleg that leads out to the signalised crossing.
  for(const [key,line] of Object.entries(willow.paths)){
    const width=key==='1300193610'?4.35:key==='165592613'?3.54:2.85;
    const ends=k.ribbon(line,width,pavingY,0xb3aca1);
    for(const side of ['left','right']){
      const border=ends.map(p=>p[side]);
      k.ribbon(border,.16,.171,0x777a77,k.solid);
    }
  }
  const court=(s,d,w,h)=>{
    const lw=w/2,lh=h/2;
    k.floor([route(s-lw,d-lh),route(s+lw,d-lh),route(s+lw,d+lh),route(s-lw,d+lh)],.17,0xbab6ac);
  };
  court(101,-11,6.7,20.2);
  court(4,-10,6.84,20.45);
  court(12.1,-9.6,13.52,10.17);
  // Granite paths lead to timber bays on the long sides. Keep the two
  // bridge ends over the granite so small walking steps have support.
  k.ribbon([route(28,-21.9),route(28,-11)],3.53,.175,0xc3bfb3);
  k.ribbon([route(101,-9.8),route(95,-10.1)],2.56,.175,0xc5c1b9);
  const boundary=willow.paths[1300193610];
  // The footway bends at way 1300193608, where the north crossing
  // meets the garden. Keep a paved landing through the inside of the turn.
  k.ribbon([boundary[0],[791.16,-1273.79],[789.35,-1266.82],[788.62,-1264.03]],
    3.48,p=>p[1]>-1265?.092:pavingY,0xd8d4cb);
  k.floor([[790.42,-1292.52],[795.23,-1293.14],[796.14,-1286.05],
    [792.2,-1281.61],[790.04,-1282.97]],.169,0xc2bcaf);
}

function timber(k,boards,path,width,light){
  const plank=[0x8b5c3b,0x976542,0x905f3b,0x805834,0x865c3d,0x905f40,0x805233];
  // A narrow dark reveal under each saw cut also keeps the avatar's
  // supporting plane continuous between individual boards.
  const strip=k.ribbon(path,width,bridgeY-.007,0x392b21);
  for(let i=1;i<strip.length;i++){
    const a=strip[i-1],b=strip[i];
    const n=Math.ceil(len(a.p,b.p)/.192);
    const between=(t,key)=>mix(a[key],b[key],t);
    for(let j=0;j<n;j++){
      const lo=(j+.024)/n,hi=(j+.976)/n;
      const tint=plank[(j*11+i*17)%plank.length];
      const u=(j*.612+i*.13)%1,v=(j*.23+i*.521)%1,end=u+width*.25;
      boards.quad(pt(between(lo,'left'),bridgeY),pt(between(lo,'right'),bridgeY),
        pt(between(hi,'right'),bridgeY),pt(between(hi,'left'),bridgeY),linear(tint),
        [[u,v],[end,v],[end,v+.128],[u,v+.128]]);
    }
  }
  for(const side of ['left','right']){
    const rim=strip.map(r=>r[side]);
    for(let i=1;i<rim.length;i++){
      const a=rim[i-1],b=rim[i];
      k.beam(a,b,-.052,.13,.288,0x6b4633);
      if(!light||i===1||i===strip.length-1)continue;
      const f=frame(a,b),n=Math.max(1,Math.ceil(f.lengthM/1.44));
      k.walls.quad(pt(a,0),pt(b,0),pt(b,1.32),pt(a,1.32));
      k.beam(a,b,1.23,.105,.069,0x875038);
      for(let j=0;j<=n;j++){
        if(i>1&&j===0)continue;
        const p=f(f.lengthM*j/n);
        k.box(p,.204,.085,.084,1.04,0x5e5751);
        k.box(p,.221,.156,.156,.091,0x847972);
        if((i+j)%3===0){
          // Downward-facing step lights set low within the handrail posts.
          light.marker(p);
          k.box(p,.64,.109,.109,.041,0x4f4943);
          k.tube(p,p,.584,.638,.058,0xffcb82,k.lights,8);
        }
      }
      for(let h=.397;h<1.18;h+=.185)k.beam(a,b,h,.019,.021,0xa29e96);
    }
    if(light)k.beam(rim[0],rim[1],.263,.05,.033,0xb29b82);
  }
}

function lakeFurniture(k,plants,boards,light){
  const A=route;
  timber(k,boards,willow.bridge,2.17,light);
  // Connections and overlooks at the two ends of the channel.
  const west=[A(27.1,-14.55),A(34.76,-14.55),A(34.76,-7.02),A(27.1,-7.02)];
  const east=[A(91.73,-13.35),A(98.42,-13.35),A(98.42,-6.47),A(91.73,-6.47)];
  timber(k,boards,[mix(west[0],west[3],.5),mix(west[1],west[2],.5)],7.49);
  timber(k,boards,[mix(east[0],east[3],.5),mix(east[1],east[2],.5)],6.87);
  for(const link of willow.links)timber(k,boards,link,2.42);
  for(const path of [
    [A(29.88,-14.55),west[1],west[2],A(31.68,-7.02)],[A(28.32,-7.02),west[3],A(27.1,-9.57)],
    [east[1],east[0],east[3],east[2],A(98.42,-8.1)],
  ])k.railing(path,bridgeY,.988,false);
  for(const [s,d]of [[10,-18],[23,-17.8],[30,-22.7],[47,-23.67],[57,-24.5],
      [69,-23.28],[84,-24.65],[105,-8.7],[75,2.27],[35,2.49]]){
    k.bench(A(s,d),A(s+2.36,d),.17);
    const end=A(s+2.72,d);
    light.bench(end);
    k.box(end,.15,.055,.055,.66,0x434643);
    k.box(end,.728,.16,.16,.032,0x646963);
    k.box(end,.851,.19,.19,.038,0x515852);
    k.tube(end,end,.758,.853,.084,0xffce8b,k.lights,8);
  }
  // Stone sill with planted breaks. Block only the exposed pond edges,
  // preserving the three links and both bridge landings.
  const openings=[willow.bridge,...willow.links,[A(12,-10),A(33,-10)],
    [A(28,-22),A(28,-8)],[A(95,-10),A(102,-10)]];
  const near=(p,path)=>path.slice(1).some((b,i)=>{
    const a=path[i],d=len(a,b),t=Math.max(0,Math.min(1,
      ((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/(d*d)));
    return len(mix(a,b,t),p)<2.18;
  });
  edges(willow.pond,(a,b,i)=>{
    const f=frame(a,b),n=Math.max(1,Math.ceil(f.lengthM/.65));
    k.beam(a,b,-.11,.28,.272,0x84877d);
    k.beam(a,b,.146,.305,.041,0xa8a89a);
    for(let j=0;j<n;j++){
      const s=f.lengthM/n,mid=f(s*(j+.5));
      if(openings.some(p=>near(mid,p)))continue;
      const p=f(s*j),q=f(s*(j+1));
      k.walls.quad(pt(p,-.16),pt(q,-.16),pt(q,.59),pt(p,.59));
      if((i*11+j)%17>10)continue;
      const target=f(s*(j+.5),-.18-plants.rand()*.27);
      plants.leaf(target,.18,.39,.194,plants.rand()<.58?0x588043:0x779239);
      if(plants.rand()<.4)plants.bloom(target,.391,.13,0xe8b596);
    }
  });
  // Sparse lily pads at the sheltered ends, each leaf with a radial notch.
  for(const [s,d] of [[23,-8.6],[34,-5.55],[62,-13.66],[87,-8.73]]){
    for(let i=0;i<19;i++){
      const center=A(s+3.5*(plants.rand()-.5),d+2.9*(plants.rand()-.5));
      const r=.066+plants.rand()*.185;
      const ring=circle(center,r,10,6.28*plants.rand());
      const y=.045+plants.rand()*.018,tint=linear(plants.rand()<.59?0x4d733f:0x5f8038);
      for(let j=1;j<ring.length;j++)k.foliage.tri(pt(center,y),pt(ring[j-1],y+.015),pt(ring[j],y+.015),tint);
    }
  }
}

function weepingTree(k,plants,sprays,light,s,d,H){
  const {rand}=plants,root=route(s,d),tint=0x574c38;
  light.washer(root);
  const lean=6.28*rand(),tilt=.27+.34*rand();
  const fork=[root[0]+tilt*Math.cos(lean),root[1]+tilt*Math.sin(lean)];
  k.tube(root,fork,.075,H*.36,.192,tint,k.solid,8);
  for(let i=0;i<8;i++){
    const angle=i*2.4+.31*rand()+lean,theta=angle+.19,reach=H*(.165+.231*rand());
    const tip=[fork[0]+reach*Math.cos(angle),fork[1]+reach*Math.sin(angle)];
    const joint=[fork[0]+.51*reach*Math.cos(theta),fork[1]+.51*reach*Math.sin(theta)];
    const h=H*(.646+.321*rand());
    k.tube(fork,joint,H*.34,h-.79,.097,tint);
    k.tube(joint,tip,h-.79,h,.063,0x63593d);
    // Several arches from each limb separate into hanging sprays. Bend
    // the outer whips downward and keep the ends off the walk surface.
    for(let j=0;j<10;j++){
      const a=angle+(rand()-.5)*2.58;
      const r=(j%3===0?.34:1.02)*(.57+.51*rand());
      const at=mix(joint,tip,.26+.77*rand());
      const lift=.28+rand()*.85,fall=Math.min(h-1.72-rand()*.87,1.25+rand()*4.98);
      const start=[at[0],h-.29+rand()*.39,at[1]];
      const point=(dist,y)=>[at[0]+r*dist*Math.cos(a),y,at[1]+r*dist*Math.sin(a)];
      const arch=point(.86,h+lift),low=point(1.47,h+lift-.96);
      k.tube([start[0],start[2]],[arch[0],arch[2]],start[1],arch[1],.026,tint,k.solid,4);
      const base=[start,arch,low,point(1.78,h-.52*fall),point(1.47+rand()*.68,h-fall)];
      const shade=linear([0x77904d,0x8ca655,0xacc76f,0x547a43,0x6b864e][(i+j)%5]);
      for(const turn of [0,1.19]){
        const wide=.52+.63*rand();
        const p=(v,t)=>[v[0]+wide*t*Math.sin(a+turn),v[1],v[2]-wide*t*Math.cos(a+turn)];
        for(let m=1;m<base.length;m++){
          const p0=base[m-1],p1=base[m];
          const v0=[1,.83,.61,.37][m-1],v1=[.83,.61,.37,0][m-1];
          sprays.quad(p(p0,-.5),p(p0,.5),p(p1,.5),p(p1,-.5),shade,[[0,v0],[1,v0],[1,v1],[0,v1]]);
        }
      }
    }
  }
}
function willowLeaves(model,batch){
  const map=willowSprayMap();
  const mat=new MeshLambertMaterial({map,vertexColors:true,side:DoubleSide,alphaTest:.415});
  mat.shadowSide=DoubleSide;
  const wind={value:0};
  mat.onBeforeCompile=shader=>{
    shader.uniforms.willowTime=wind;
    shader.vertexShader='uniform float willowTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float sway=willowTime*1.31+position.x*.36+position.z*.24;
      transformed.xz+=pow(1.-uv.y,2.)*vec2(.065*sin(sway),.036*cos(1.32*sway));
    `);
  };
  mat.customProgramCacheKey=()=> 'century-willow-foliage';
  const mesh=batch.mesh(mat);
  mesh.name='柳园 · 迎水垂枝';mesh.castShadow=mesh.receiveShadow=true;
  mesh.onBeforeRender=()=>{wind.value=performance.now()*.001;};
  model.group.add(mesh);
  const release=model.release;
  model.release=()=>{mat.dispose();map?.dispose();release();};
  return v=>{mat.emissive.setHex(v?0x121908:0x091005);mat.color.setScalar(v?.62:1.31);};
}
function garden(k,plants,turf,boards,sprays,light){
  k.floor(forkTip,triangle,0x637b4b,turf,[willow.pond]);
  edges(forkTip,(a,b,i)=>{
    if(i>=11&&i<20)return;
    vergeEdge(k,a,b,1,i);
    const f=frame(a,b);
    for(let s=.5;s<f.lengthM;s+=1.17){
      const p=f(s,.934);
      if(i<3||p[0]>751&&i<20)continue;
      const light=plants.rand()<.4;
      plants.leaf(p,.397,.934,.269+.19*plants.rand(),light?0x5b753b:0x41682e);
      if(i<20||plants.rand()>.45)continue;
      const color=light?0xe5c1a4:0xae444f;
      for(let j=0;j<5;j++)plants.bloom(f(s+plants.rand()-.5,.54+plants.rand()*.91),.756,.174,color);
    }
  });
  paving(k);
  lakeFurniture(k,plants,boards,light);
  for(const q of [[17.3,-18.72,7.62],[36.52,-18.23,8.81],[49.3,-26.84,7.32],
    [71.05,-3.6,7.63],[85.7,-18.46,8.77],[92.8,-2.8,6.82]])weepingTree(k,plants,sprays,light,...q);
}
export function centuryWillow(k,night,grass){
  const plants=planting(47280147),turf=new Batch();
  avenueBorders(k,plants,turf);
  const boards=new Batch(),sprays=new Batch(),light=willowLight();
  garden(k,plants,turf,boards,sprays,light);
  const model=k.finish(night,false),{group}=model;
  const mat=grass??new MeshLambertMaterial({side:DoubleSide,vertexColors:true});
  const lawns=turf.mesh(mat);
  lawns.name='世纪大道 · 柳园与分流岛草地';
  lawns.receiveShadow=true;
  lawns.userData.walkSurface='grass';
  group.add(lawns);
  const water=willowWater(model,willow.pond,light);
  const wood=installTimber(model,boards),leaves=willowLeaves(model,sprays);
  const apply=plants.install(model,'柳园 · '),set=model.setNight;
  const lamps=light.shade(model),release=model.release;
  model.release=()=>{mat.dispose();release();};
  model.setNight=v=>{set(v);apply(v);water(v);wood(v);leaves(v);lamps(v);mat.userData.setNight?.(v);};
  model.setNight(night);
  return model;
}
