import {DoubleSide,MeshBasicMaterial} from 'three';
import {Batch,linear} from './city-geometry.js';
import {detailKit,edges,frame,len,pt} from './pujiang-detail.js';
import {planting} from './river-planting.js';
import {steps} from './culture-finishes.js';
import {exposedRail} from './survey-stair-joints.js';
import {surveyPierFrames} from './survey-bridge-piers.js';
import {outline,ramps,linkDeck,galleryY as y,galleryWays} from './tower-sites.js';

// The deck east of IFC is a separate crossing from the Century Avenue bridge.
// w520629578 also supplies the flares at the stair heads and SWFC's spur.
const steel=0xa9b1af,white=0xe5e6df,dark=0x52626a,ivory=0xd4c9b6,silver=0xcbd0cd;
const signs=['环球金融中心方向','Shanghai World Financial Center','上海中心大厦','Shanghai Tower',
  '国金中心方向','Shanghai IFC','金茂大厦','Jin Mao Tower','上海国金中心','上海环球金融中心'];
const rim=outline(520629578);
// Keep the last node of the centreline on the floor at the eastern turnout.
rim.splice(19,1,[755.6,-1221.52],[760.95,-1222.87],[763.23,-1225.82]);
const landings=ramps.map(([a,b],i)=>{
  const f=frame(a,b),D=[9.45,11.5,10.2][i];
  const ring=[f(-.55,-2.06),f(-.55,2.06),f(D,2.06),f(D,-2.06)];
  return {ring,y,x0:a[0]-12,x1:a[0]+12,z0:a[1]-12,z1:a[1]+13,D};
});

function guard(k,panes,a,b){
  if(len(a,b)<.08)return;
  const f=frame(a,b),L=f.lengthM,n=Math.ceil(L/2.16);
  k.face(k.walls,a,b,y-.06,1.31,white);
  k.face(panes,a,b,y+.16,.96,0x95c6ce);
  k.beam(a,b,y-.034,.27,.18,0x848d8e);
  k.beam(a,b,y+1.11,.091,.089,steel);
  for(let i=0;i<=n;i++){
    const p=f(i*L/n);
    k.box(p,y+.082,.065,.065,1.07,steel);
    k.box(p,y+.14,.102,.102,.2,dark);
  }
}
function stair(k,opening,index){
  const [high,toe]=ramps[index],f=frame(high,toe);
  const d=opening.D,run=(f.lengthM-d-4.8-1.54)/3;
  // Three straight flights, with a level section above the skew deck cut.
  k.floor(opening.ring,y-.012,ivory);
  k.floor(opening.ring,y-.47,dark,k.solid);
  const strip=(a,b,Y)=>{
    for(const side of [-2.03,2.03]){
      const p=f(a,side),q=f(b,side);
      k.face(k.walls,p,q,Y,1.16,white);
      k.tube(p,q,Y+1.06,Y+1.06,.052,steel);
      k.face(k.solid,p,q,Y-.46,.47,steel);
    }
  };
  k.ribbon([f(f.lengthM-1.73),f(f.lengthM+1.02)],4.06,.11,ivory);
  // Long and short edges of an angled landing run into the deck at
  // different stations; close both sides exactly up to the perimeter.
  const openingEdges=[[9.05,6.87],[9.14,8.88],[8.97,4.55]][index];
  for(const [i,u] of [-2.03,2.03].entries()){
    const a=f(openingEdges[i]-.065,u),b=f(d,u);
    k.face(k.walls,a,b,y-.12,1.32,white);
    k.tube(a,b,y+1.06,y+1.06,.052,steel);
    k.face(k.solid,a,b,y-.46,.47,steel);
    k.face(k.solid,a,b,y+.126,.15,steel);
  }
  for(let i=0;i<3;i++){
    const s=d+(run+2.4)*i,t=s+run,h=y-(y-.11)*i/3,H=y-(y-.11)*(i+1)/3;
    steps(k,f(t),f(s),H,h,4.06,13,ivory,true);
    if(i===2)continue;
    const pad=[f(t,-2.03),f(t,2.03),f(t+2.4,2.03),f(t+2.4,-2.03)];
    k.floor(pad,H,0xb2afa8);k.floor(pad,H-.46,dark,k.solid);
    strip(t,t+2.4,H);
    const post=f(t+1.2);
    k.tube(post,post,.02,H-.44,.31,steel,k.solid,12);
    k.beam(f(t+1.2,1.67),f(t+1.2,-1.67),H-.63,.63,.18,steel);
  }
}
function planter(k,plants,f,s,d){
  const a=f(s-.76,d),b=f(s+.76,d);
  for(let o of [-.49,.49])k.beam(f(s+o,d-.39),f(s+o,d+.39),y,.145,.19,dark);
  k.beam(a,b,y+.16,.49,.52,steel);
  for(let j=0;j<4;j++)k.beam(a,b,y+.168+.134*j,.54,.115,white);
  for(let j=-3;j<=3;j++){
    const p=f(s+j*.192,d);
    plants.leaf(p,y+.715,.22,.175,0x597539);
    plants.bloom(f(s+j*.192,d+.081),y+.86,.087,j%3?0xffc142:0xe96552);
  }
}
function shelter(k,panes,plants,a,b,start=0,stop=0){
  const f=frame(a,b),L=f.lengthM-stop-start,n=Math.max(1,Math.round(L/6.7));
  if(L<4)return;
  for(let i=0;i<n;i++){
    const s=start+L*i/n,t=start+L*(i+1)/n;
    const slab=(x,d)=>pt(f(x,d),y+3.31+(3.01-d)*.097);
    panes.quad(slab(s,3.6),slab(t,3.6),slab(t,-.92),slab(s,-.92),linear(0x94bdc2));
    for(const d of [-.91,3.45]){
      k.beam(f(s,d),f(t,d),y+3.26+(3-d)*.097,.112,.123,silver);
    }
    k.beam(f(s,2.89),f(t,2.89),y+3.16,.26,.17,steel);
    k.face(k.lights,f(s+.4,2.74),f(t-.4,2.74),y+3.16,.06,0xfff3d5);
    for(let j=0;j<5;j++){
      const h=s+(t-s)*j/5;
      k.tube(f(h,3.43),f(h,-.88),y+3.211,y+3.632,.035,dark);
    }
    for(const x of i===n-1?[s,t]:[s]){
      const p=f(x,2.91);
      k.beam(f(x-.18,2.91),f(x+.18,2.91),y,.37,3.29,silver);
      k.tube(p,f(x,-.85),y+3.05,y+3.61,.113,steel);
      k.tube(p,f(x,.37),y+2.8,y+3.37,.067,steel);
    }
    if(i%4===1)planter(k,plants,f,(s+t)/2,3.31);
    if(i%4===2)k.bench(f(s+1.5,3.45),f(t-1.5,3.45),y);
  }
}
function direction(k,x,z,angle){
  const p=[x,z];
  k.tube(p,p,y,y+3.48,.075,dark);
  k.box(p,y+3.41,.15,.15,.071,white);
  for(let j=0;j<4;j++){
    const a=angle+j*Math.PI/2,d=Math.cos(a),e=Math.sin(a),h=y+3.01-.368*j;
    const at=(s,t)=>[x+s*d-t*e,z+s*e+t*d];
    k.beam(at(.06,0),at(2.18,0),h,.068,.35,0x162943);
    for(const side of [1,-1]){
      const v=(s)=>at(1.12+side*s,.04*side);
      k.sign(v(-.74),v(.74),h+.133,.172,j*2,white);
      k.sign(v(-.67),v(.67),h+.028,.078,j*2+1,white);
      for(const t of [-1,1])k.tube(at(2,.05*side),at(2.117,.05*side),h+.18+.09*t,h+.18,.02,white);
    }
  }
}

export function centuryGallery(streets,night){
  const parts=streets.lines.filter(r=>galleryWays.has(r[4])&&r[0]==='walk');
  if(!parts.some(r=>r[4]===328910842))return null;
  const k=detailKit(signs),panes=new Batch(),plants=planting(520629578);
  k.floor(rim,y,ivory);
  k.floor(rim,y-1.02,0x778587,k.solid);
  edges(rim,(a,b,i)=>{
    k.face(k.solid,a,b,y-1.02,1.025,steel);
    const f=frame(a,b),L=f.lengthM;
    k.beam(a,b,y-.83,.12,.42,0x829197);
    k.beam(a,b,y-.29,.14,.081,white);
    for(const side of [-1,1])k.face(k.lights,f(0,side*.075),f(L,side*.075),y-.25,.049,0xffd99a);
    if(i===11||i===12||i>=rim.length-2)return;
    for(const [p,q]of exposedRail(a,b,y,landings))guard(k,panes,p,q);
  });
  for(const [,line,,,id]of parts){
    const d=[0];
    for(let i=1;i<line.length;i++)d.push(d.at(-1)+len(line[i-1],line[i]));
    for(const pier of surveyPierFrames(id,line,d,()=>y)){
      const p=[pier.x,pier.z];
      if(len(p,line[0])<1)continue;
      const f=frame(line[pier.segment-1],line[pier.segment]),s=len(line[pier.segment-1],p);
      k.tube(p,p,-.12,5.29,.43,steel,k.solid,12);
      k.tube(p,p,4.97,5.37,.49,0x899396,k.solid,12);
      k.beam(f(s,-2.59),f(s,2.59),5.19,.83,.28,dark);
      for(let sign of [-1,1])k.tube(p,f(s,2.41*sign),4.21,5.34,.16,steel);
    }
  }
  landings.forEach((l,i)=>stair(k,l,i));
  // Sidewalks and rain cover follow the centre of the measured box girder,
  // a little south of the mapped walking line at the three landings.
  for(const [a,b,start,end] of [[linkDeck[0],[364,-1398],8,6],[[375,-1397.51],[557,-1317.8],4,13],
        [[562.1,-1315.45],[596.5,-1299.85],7,5],[[600,-1299.2],[630,-1294.02],9,1],
        [[630,-1294.02],[744.2,-1254.6],2,4]]){
    shelter(k,panes,plants,a,b,start,end);
    const f=frame(a,b),L=f.lengthM;
    for(let d=0;d<4;d++)k.beam(f(0,-2.24+d*.079),f(L,-2.24+d*.079),y+.012,.031,.014,0x938e83);
    for(let s=2;s<L-1;s+=5.36)k.beam(f(s,-3.86),f(s,2.3),y+.005,.46,.009,0xaea79b);
    for(let s=10;s<L-5;s+=17.34)planter(k,plants,f,s,-3.24);
  }
  direction(k,368.4,-1398.24,.42);direction(k,555.73,-1314.41,.38);direction(k,598.2,-1301.85,.26);
  // Glass doors and the threshold belong to the IFC through-passage.
  const model=k.finish(night,false),phase=model.setNight,flowers=plants.install(model),release=model.release;
  model.group.name='陆家嘴 · 世纪连廊';
  const mat=new MeshBasicMaterial({side:DoubleSide,vertexColors:true,transparent:true,depthWrite:false,opacity:.38,forceSinglePass:true});
  const m=panes.mesh(mat);
  m.name='世纪连廊 · 单侧玻璃雨棚与护栏';model.group.add(m);
  model.setNight=v=>{phase(v);flowers(v);mat.color.setScalar(v?.56:1);
    model.group.getObjectByName('花岗岩广场与步道').material.emissive.setHex(v?0x443d32:0)};
  model.release=()=>{mat.dispose();release()};
  model.setNight(night);
  return model;
}

