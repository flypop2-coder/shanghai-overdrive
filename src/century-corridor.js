import {DoubleSide,MeshLambertMaterial} from 'three';
import {Batch,flat,linear} from './city-geometry.js';
import {detailKit,edges,frame} from './pujiang-detail.js';
import {planting} from './river-planting.js';
import {makeCanopies} from './street-canopy.js';
import {atStreetGrade,drapeGroundTriangle,drapeGroundQuad,streetDatum} from './street-elevation.js';
import {insideRing} from './acoustic-reflections.js';
import {station,stationCaptions} from './century-station.js';
import {avenueCaptions,centuryIndicators} from './century-indications.js';
import survey from '../tools/surveys/century-corridor.json' with {type:'json'};

const axis=frame([877.7,-1225.3],[1208.7,-1108.4]);
const at=frame(survey.platform,[survey.platform[0]+331,survey.platform[1]+116.9]);
const dz=116.9/axis.lengthM,dx=331/axis.lengthM;
function surface(batch,[ring,...holes],rise,hex,paved=false){
  const begin=batch.p.length;
  const drape={tri:(...args)=>drapeGroundTriangle(batch,...args)};
  flat(drape,ring,streetDatum+rise,linear(hex),holes);
  if(!paved)return;
  for(let i=begin;i<batch.p.length;i+=3){
    const x=batch.p[i]-877.7,z=batch.p[i+2]+1225.3;
    batch.uv[i/3*2]=(x*dx+z*dz)/4.84;
    batch.uv[i/3*2+1]=(z*dx-x*dz)/4.84;
  }
}
function curb(batch,ring,level){
  const stone=linear(0xb4b1a8),side=linear(0x686b66);
  edges(ring,(a,b)=>{
    const f=frame(a,b),L=f.lengthM;
    if(L<.035)return;
    const p=(s,d,y)=>{const [x,z]=f(s,d);return [x,y+streetDatum,z];};
    drapeGroundQuad(batch,p(0,0,-.14),p(L,0,-.14),p(L,0,level),p(0,0,level),side);
    const n=Math.max(1,Math.round(L/1.31));
    for(let j=0;j<n;j++){
      const s=L*j/n+.009,t=L*(j+1)/n-.009;
      drapeGroundQuad(batch,p(s,-.09,level),p(t,-.09,level),p(t,.09,level),p(s,.09,level),stone);
    }
  });
}

function stopPad(k){
  surface(k.deck,survey.bay,.14,0x96968e,true);
  curb(k.solid,survey.bay[0],.143);
  const strip=(s,t,d,w,h,tone)=>{
    const p=(s,u)=>{const [x,z]=at(s,u);return [x,streetDatum+h,z];};
    drapeGroundQuad(k.solid,p(s,d-w/2),p(t,d-w/2),p(t,d+w/2),p(s,d+w/2),linear(tone));
  };
  strip(-13.57,13.22,-1.47,.131,.148,0xdbc56c);
  for(let i=-43;i<43;i++){
    const s=i*.30;
    strip(s,s+.292,-1.11,.296,.148,0xc2a164);
    for(let j=0;j<3;j++)strip(s+.029,s+.262,-1.21+j*.10,.048,.154,0xe5c989);
  }
  return station(k);
}

function hedges(plants){
  // Pockets have been subtracted from the driving graph and both walks.
  // Check the complete spread of each hedge before placing it at a taper.
  const {rand,leaf,bloom}=plants;
  const beds=survey.lawns.map(([ring,...holes])=>{
    const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
    return {ring,holes,l:Math.min(...xs),t:Math.min(...zs),r:Math.max(...xs),b:Math.max(...zs)};
  });
  const lawn=([x,z])=>beds.some(b=>b.l<x&&b.r>x&&b.t<z&&b.b>z&&
    insideRing(b.ring,x,z)&&!b.holes.some(h=>insideRing(h,x,z)));
  for(const d of [-39.1,-30.11,7.94,15.17,23.87]){
    for(let s=-31;s<341;s+=.92+rand()*.29){
      const p=axis(s,d);
      if(!lawn(p)||!lawn(axis(s,d-.51))||!lawn(axis(s,d+.51)))continue;
      const light=.5+.5*Math.sin(s*.16+d*.51),r=.58+rand()*.145;
      const y=atStreetGrade(...p)+.259;
      leaf(p,y,r,.221+rand()*.143,light<.48?0x365f32:0x607c39);
      if(Math.abs(d)>32||Math.sin(s*.327)<.27)continue;
      for(let i=0;i<3;i++){
        const f=axis(s+rand()-.5,d+.72*rand()-.36);
        bloom(f,y+.248+.073*rand(),.095+rand()*.049,light<.26?0xb93c49:light>.81?0xe09a97:0xdcc385);
      }
    }
  }
  for(const [x,z] of survey.trees)if(rand()<.77){
    const y=atStreetGrade(x,z)+.256;
    for(let i=0;i<4;i++){
      const a=rand()*Math.PI*2,p=[x+.584*Math.cos(a),z+.584*Math.sin(a)];
      if(lawn(p))leaf(p,y,.5,.22+rand()*.12,0x335636);
    }
  }
}

export function centuryCorridor(night,materials){
  const k=detailKit([...stationCaptions,...avenueCaptions]),turf=new Batch(),plants=planting(910784);
  for(const area of survey.walks)surface(k.deck,area,.108,0x9e9a94,true);
  for(const area of survey.lawns){
    surface(turf,area,.126,0x657b4b);
    for(const ring of area)curb(k.solid,ring,.14);
  }
  hedges(plants);
  const setup=stopPad(k),install=centuryIndicators(k),model=k.finish(night,false);
  const signals=install(model);
  const paint=materials?.localGrass?.(night)??new MeshLambertMaterial({side:DoubleSide,vertexColors:true});
  const lawn=turf.mesh(paint);
  lawn.name='世纪大道 · 渣打银行至浦东南路绿化带';
  lawn.receiveShadow=true;lawn.userData.walkSurface='grass';model.group.add(lawn);
  const stationLights=setup(model),green=plants.install(model,'世纪大道 · ');
  const rows=materials?.crown&&makeCanopies(survey.trees,materials.crown,materials.trunk,materials.bark,
    (x,z)=>atStreetGrade(x,z)+.12);
  if(rows)model.group.add(rows);
  const set=model.setNight,release=model.release;
  model.setNight=v=>{set(v);paint.userData.setNight?.(v);green(v);stationLights(v);signals(v);};
  model.release=()=>{
    if(rows){
      rows.removeFromParent();
      rows.traverse(n=>{if(n.isInstancedMesh)n.dispose();});
    }
    paint.dispose();release();
  };
  model.setNight(night);
  return model;
}
