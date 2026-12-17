import {reflectiveSurface} from './plaza-reflections.js';
import * as T from 'three';
import {addNauticalCourt} from './north-bund-park-court.js';
import {mapAsset} from './course.js';
import {Batch, meshInto, linear} from './city-geometry.js';
import {parkGroundMaterial} from './central-ground.js';
import {createNorthBundParkMaterials} from './north-bund-park-materials.js';
import {createDreamBoat, createParkEntranceSign, createCloudSeed} from './north-bund-park-objects.js';
import {parkSurvey, insideNorthPark, terrainHeight, walkGrade, rainbow, walks, pathMargin} from './north-bund-park-layout.js';
import {walkSurface} from './walk-surfaces.js';
import {makeCanopies, canopyMaterial} from './street-canopy.js';
import crownSurvey from '../tools/surveys/north-bund-canopy.json' with {type:'json'};

function terrainGeometry() {
  const ring=parkSurvey.outline.map(([x,z])=>new T.Vector2(x,z));
  const p=[], c=[], indices=[], vertices=new Map();
  const lawn=linear('#668144');
  function vertex(v) {
    const key=Math.round(v.x*1000)+','+Math.round(v.y*1000);
    if(vertices.has(key))return vertices.get(key);
    const i=p.length/3, y=terrainHeight(v.x,v.y);
    const tone=.93+.07*Math.sin(v.x*.06+v.y*.11);
    p.push(v.x,y,v.y);c.push(...lawn.map(value=>value*tone));vertices.set(key,i);
    return i;
  }
  function tessellate(a,b,c) {
    const ab=a.distanceToSquared(b),bc=b.distanceToSquared(c),ca=c.distanceToSquared(a);
    if(Math.max(ab,bc,ca)<3.8) {indices.push(vertex(c),vertex(b),vertex(a));return;}
    if(bc>=ab && bc>=ca){const m=b.clone().lerp(c,.5);tessellate(a,b,m);tessellate(a,m,c);}
    else if(ca>=ab){const m=c.clone().lerp(a,.5);tessellate(b,c,m);tessellate(b,m,a);}
    else {const m=a.clone().lerp(b,.5);tessellate(c,a,m);tessellate(c,m,b);}
  }
  for(const [a,b,c] of T.ShapeUtils.triangulateShape(ring,[]))tessellate(ring[a],ring[b],ring[c]);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(indices);
  g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();g.computeBoundingSphere();
  return g;
}

const coords=(p,y)=>[p.x,y,p.z];
const floor=(p)=>walkGrade(p.x,p.z);
const white=linear(0xd2d2c9), fascia=linear(0xb9bdba), silver=linear(0xb9c0bf), wood=linear(0x99714d);
function railBeam(batch,a,b,r,color) {
  const A=new T.Vector3(...a),B=new T.Vector3(...b),axis=B.clone().sub(A).normalize();
  let side=axis.clone().cross(new T.Vector3(0,1,0));
  if(side.lengthSq()<.001)side.set(1,0,0);
  side.normalize();const up=axis.clone().cross(side);
  const offsets=[0,1,2,3,4].map(i=>side.clone().multiplyScalar(Math.cos(i*Math.PI*.5)*r).addScaledVector(up,Math.sin(i*Math.PI*.5)*r));
  for(let i=0;i<4;i++)batch.quad(A.clone().add(offsets[i]).toArray(),B.clone().add(offsets[i]).toArray(),
    B.clone().add(offsets[i+1]).toArray(),A.clone().add(offsets[i+1]).toArray(),color);
}
function walkMesh(root,batch,material,name,kind='paving') {
  const mesh=meshInto(root,batch,material);
  if(mesh){mesh.name=name;mesh.receiveShadow=true;if(kind)walkSurface(mesh,kind);}
  return mesh;
}
function ribbon(batch,line,s,t,left,right,atHeight,col) {
  const a=line.at(s),b=line.at(t);
  const l=left(a,s), r=right(a,s), ll=left(b,t),rr=right(b,t);
  const corners=[line.at(s,l),line.at(t,ll),line.at(t,rr),line.at(s,r)];
  batch.quad(...corners.map((p,i)=>coords(p,atHeight(p,i===0||i===3?s:t))),col,[[l,s],[ll,t],[rr,t],[r,s]]);
}

function parkWalks(root,mats,solid,glow) {
  const backing=new Batch(),path=new Batch(), secondary=new Batch(), light=new Batch(), border=new Batch(),history=new Batch(),run=new Batch();
  const main=walks.main;
  // Three low risers occupy the centre of the main threshold. A parallel sloped
  // strip on its east side joins the same plaza continuously.
  const top=s=>.38*Math.min(1,Math.max(0,(s-1.2)/1.8))*Math.max(0,1-Math.max(0,s-3)/7);
  for(const [key,line] of Object.entries(walks)){
    const raised=key==='main', batch=raised?path:key==='riverside'?run:secondary;
    const n=Math.ceil(line.length/.9);
    const cuts=Array.from({length:n+1},(_,i)=>i/n*line.length);
    if(raised)cuts.push(1.2,1.8,2.4,3);
    cuts.sort((a,b)=>a-b);
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i], section=(a+b)*.5;
      if(b-a<.0001)continue;
      const half=p=>p.width*.5, lo=p=>-half(p);
      if(raised && section<10){
        const level=section<1.2?0:section<1.8?.125:section<2.4?.25:section<3?.375:null;
        const grade=(p,s)=>floor(p)+.031+(level??top(s));
        ribbon(batch,line,a,b,lo,p=>half(p)-1.5,grade,white);
        ribbon(batch,line,a,b,p=>half(p)-1.5,half,(p,s)=>floor(p)+.031+top(s),white);
        if([1.2,1.8,2.4].some(s=>Math.abs(a-s)<.001)){
          const row=line.at(a),l=line.at(a,-row.width/2),r=line.at(a,row.width/2-1.5), y=floor(row)+.031+level;
          border.quad(coords(l,y-.125),coords(l,y),coords(r,y),coords(r,y-.125),fascia);
        }
      }else ribbon(batch,line,a,b,lo,half,p=>floor(p)+(raised?.044:key==='riverside'?.030:.022),white);
      for(const side of [-1,1]){
        const start=line.at(a,side*line.at(a).width/2),end=line.at(b,side*line.at(b).width/2);
        const dy=raised?.044:key==='riverside'?.030:.022;
        const y=p=>floor(p)+dy-.006;
        backing.quad(coords(start,Math.min(y(start),terrainHeight(start.x,start.z)-.04)),
          coords(start,y(start)),coords(end,y(end)),coords(end,Math.min(y(end),terrainHeight(end.x,end.z)-.04)),linear('#98948b'));
      }
    }
  }
  // The 77 m maritime history axis starts beyond the entrance steps.
  for(let s=11; s<88; s+=.5){
    const l=(_,t)=>.31*Math.sin(t*.27)+.16*Math.sin(t*.53);
    ribbon(light,main,s,s+.5,(_,t)=>l(null,t)-.057,(_,t)=>l(null,t)+.057,p=>floor(p)+.060,linear('#4292a9'));
  }
  const inscription=new Batch();
  for(let i=0;i<26;i++){
    const s=13+i*2.87,side=(i%2?1:-1)*.93;
    ribbon(history,main,s,s+.48,()=>side-.29,()=>side+.29,p=>floor(p)+.059,linear('#848680'));
    if(i===13 && mats.mapped){
      const points=[[s,side-.33],[s+.50,side-.33],[s+.50,side+.33],[s,side+.33]].map(([station,offset])=>main.at(station,offset));
      inscription.quad(...points.map(p=>coords(p,floor(p)+.067)),white,[[0,0],[0,1],[1,1],[1,0]]);
    }else{
      // Only the Zheng He inscription is legible in the published close-up.
      // Use a brass compass inlay on the other markers.
      const center=main.at(s+.24,side);
      for(let k=0;k<8;k++){
        const a=k*Math.PI/4,tip=main.at(s+.24+.13*Math.cos(a),side+.13*Math.sin(a));
        const wing=main.at(s+.24+.045*Math.cos(a+.52),side+.045*Math.sin(a+.52));
        history.tri(coords(center,floor(center)+.062),coords(tip,floor(tip)+.062),coords(wing,floor(wing)+.062),wood);
      }
    }
  }
  walkMesh(root,backing,solid,'园径收边与铺装基层',false);
  walkMesh(root,path,mats.paving,'时空航线 · 花岗岩主园路');
  walkMesh(root,secondary,mats.secondary,'林下岔道与两处码头入口');
  const track=new T.MeshLambertMaterial({color:0x914f47,side:T.DoubleSide});
  walkMesh(root,run,track,'滨江耐磨慢跑道');
  walkMesh(root,border,solid,'入口台阶踢面');
  if(inscription.p.length){
    const canvas=document.createElement('canvas');canvas.width=384;canvas.height=288;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#777c7b';ctx.fillRect(0,0,384,288);
    ctx.fillStyle='#d5bb87';ctx.font='bold 41px sans-serif';ctx.fillText('1405至1433年',22,84);
    ctx.font='23px sans-serif';ctx.fillText('中国明代航海家郑和率领船',22,151);ctx.fillText('队七下西洋。',22,193);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;root.userData.parkInscription=map;
    walkMesh(root,inscription,new T.MeshLambertMaterial({map,side:T.DoubleSide}),'郑和下西洋历史嵌板',false);
  }
  walkMesh(root,history,solid,'航运大事记 · 26处金属嵌板',false);
  walkMesh(root,light,glow,'航运史轴蓝色嵌带',false);

  const walls=new Batch();
  for(const side of [-1,1])for(let s=1;s<10;s+=.5){
    const section=(s,towardWalk)=>{
      const p=main.at(s),u=side*(p.width/2+.10+(towardWalk?0:.48));
      const q=main.at(s,u),h=floor(q)+.20+.19*Math.sin((s-1)/9*Math.PI)+(towardWalk?0:.11);
      return [coords(q,floor(q)-.03),coords(q,h)];
    };
    const [a,A]=section(s,true),[b,B]=section(s+.5,true),[,C]=section(s+.5,false),[,D]=section(s,false);
    walls.quad(a,A,B,b,white,[[s,0],[s,.42],[s+.5,.42],[s+.5,0]]);
    walls.quad(A,D,C,B,white,[[s,0],[s,.48],[s+.5,.48],[s+.5,0]]);
  }
  walkMesh(root,walls,mats.terrazzo,'白水磨石弧形花池坐沿');
}

// Two returns of the glazed lightwell bend down towards the landscaped
// banks. Its outer ribs wrap the wings, leaving the axial park walk open.
function rainbowSoffit(root,trim,rails,glazing,grade){
  const mesh=new Batch(),joint=linear(0x465155);
  for(const [begin,end] of [[6,43],[74,94]]){
    const count=Math.ceil((end-begin)/1.38);
    function row(s){
      const p=rainbow.at(s),h=grade(s)-.77;
      const span=p.width/2;
      return (u,t)=>{
        const v=t*Math.PI/2,q=rainbow.at(s,span*u*(1+.34*(1-Math.cos(v))));
        return coords(q,h+(terrainHeight(q.x,q.z)+.14-h)*Math.sin(v));
      };
    }
    for(let i=0;i<count;i++){
      const a=row(begin+(end-begin)*i/count),b=row(begin+(end-begin)*(i+1)/count);
      for(const s of [-1,1])for(let j=0;j<6;j++){
        const A=a(s,j/6),B=b(s,j/6),C=b(s,(j+1)/6),D=a(s,(j+1)/6);
        glazing.quad(A,B,C,D,linear(j%2?0x6c9095:0x84a09e));
        railBeam(rails,A,B,.036,silver);railBeam(rails,A,D,.038,silver);
      }
    }
    // Concave end cap, setback at the centre where the planted bank rises.
    const s=begin===6?end:begin,sign=begin===6?-1:1;
    const p=rainbow.at(s),h=grade(s)-.772;
    function g(u,t){
      const under=rainbow.at(s+sign*t*t*4.75,(u-.5)*p.width);
      return coords(under,h+(terrainHeight(under.x,under.z)+.08-h)*t);
    }
    for(let j=0;j<8;j++)for(let i=0;i<6;i++){
      const A=g(i/6,j/8),B=g((i+1)/6,j/8),C=g((i+1)/6,(j+1)/8),D=g(i/6,(j+1)/8);
      glazing.quad(A,B,C,D,linear(i%3?0xa2bbb9:0x90a7a6));
      railBeam(rails,A,B,.029,white);railBeam(rails,A,D,.037,white);
      if(i===5)railBeam(rails,B,C,.038,white);
    }
  }
  const panel=(s,t)=>{
    const p=rainbow.at(s);
    return coords(rainbow.at(s,p.width*(t-.5)),grade(s)-.771);
  };
  for(let i=0;i<32;i++)for(let j=0;j<4;j++){
    const s=43+31*i/32,t=43+31*(i+1)/32;
    const A=panel(s,j/4),B=panel(t,j/4),C=panel(t,(j+1)/4),D=panel(s,(j+1)/4);
    mesh.quad(A,B,C,D,white);
    railBeam(rails,A,B,.017,joint);railBeam(rails,A,D,.016,joint);
  }
  for(const s of [50.6,65.1]){
    const outer=rainbow.at(s,1.73),base=coords(outer,terrainHeight(outer.x,outer.z)-.08);
    for(const u of [.096,.91]){
      const cap=panel(s+(s<55?1:-1),u);
      railBeam(trim,base,cap,.151,silver);
      railBeam(trim,cap,[cap[0],cap[1]-.12,cap[2]],.238,fascia);
    }
  }
  // A small second probe is only active underneath the bridge. Its
  // faces share the same one-face-per-frame budget as the lift shell.
  const model={group:root,setNight(){},release(){}};
  model.surface=reflectiveSurface(model,mesh,[-244.9,5.44,-2549.6],false,
    {ground:1.06,below:7.1,radius:42,name:'彩虹桥 · 桥底镜面分格'});
  return model;
}

function buildBridge(root,solid,glow,glass){
  const deck=new Batch(),trim=new Batch(),rails=new Batch(),lamps=new Batch(),walls=new Batch(), glazing=new Batch();
  const bright=linear('#ffd5a8');
  const grade=s=>{const p=rainbow.at(s);return floor(p)+.05+p.y;};
  // Build level treads against the mapped grade on both flights, joining a
  // continuous bridge over the central park path. No ground slab across it.
  const steps=[0], heights=[];
  for(let i=1;i<rainbow.stations.length;i++){
    const start=rainbow.stations[i-1],end=rainbow.stations[i],stair=i<=3 || i>=6;
    const n=stair?Math.max(1,Math.ceil(Math.abs(grade(end)-grade(start))/.145)):Math.ceil((end-start)/1.2);
    for(let j=0;j<n;j++){
      const a=start+(end-start)*j/n,b=start+(end-start)*(j+1)/n;
      steps.push(b);heights.push(stair ? grade(i<=3?a:b) : null);
    }
  }
  function point(s,side,y){const p=rainbow.at(s);return coords(rainbow.at(s,side*p.width/2),y);}
  for(let i=0;i<heights.length;i++){
    const a=steps[i],b=steps[i+1],h=heights[i],ya=h??grade(a),yb=h??grade(b);
    const l=point(a,-1,ya),r=point(a,1,ya),L=point(b,-1,yb),R=point(b,1,yb);
    const tone=linear(i%5===0?'#b5b0a5':'#bab5ad');
    const u=rainbow.at(a).width*.5,v=rainbow.at(b).width*.5;
    deck.quad(l,L,R,r,tone,[[-u,a/.56],[-v,b/.56],[v,b/.56],[u,a/.56]]);
    if(i && h!==null){
      const prior=heights[i-1]??grade(a);deck.quad(point(a,-1,prior),l,r,point(a,1,prior),fascia);
      if(i%3===0){
        const d=a+(prior>ya?.018:-.018),h=Math.min(prior,ya);
        lamps.quad(point(d,-.96,h+.038),point(d,-.96,h+.069),point(d,.96,h+.069),point(d,.96,h+.038),bright);
      }
    }
    trim.quad(point(a,1,grade(a)-.72),point(b,1,grade(b)-.72),point(b,-1,grade(b)-.72),point(a,-1,grade(a)-.72),fascia);
    for(const side of [-1,1])trim.quad(point(a,side,grade(a)-.72),point(b,side,grade(b)-.72),
      point(b,side,yb),point(a,side,ya),silver);
  }
  const soffit=rainbowSoffit(root,trim,rails,glazing,grade);
  // Thin fins repeat cyan, yellow and orange on different faces. The
  // exposed colours change with the viewing direction along the curve.
  const colors=['#008da9','#e6e632','#eb6726','#babeba','#f4b907','#046c9c'].map(linear);
  const panels=new Batch();
  const fins=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const clay=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  fins.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance*=vColor.rgb*(.64+.63*finHeight);');
    shader.vertexShader='varying float finHeight;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfinHeight=uv.y;');
    shader.fragmentShader='varying float finHeight;\n'+shader.fragmentShader;
  };
  fins.customProgramCacheKey=()=>'rainbow-fin';
  root.userData.railFins=fins;
  root.userData.bridgeTiles=clay;
  // Darken the narrow mortar joints in metre UVs. Suppress them as
  // individual slabs disappear into a pixel at skyline distances.
  clay.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 board;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nboard=uv;');
    shader.fragmentShader='varying vec2 board;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 cell=abs(fract(board+.5)-.5);
      vec2 span=max(fwidth(board),vec2(.0001));
      vec2 joint=(1.-smoothstep(vec2(.001),vec2(.006)+span,cell))*min(vec2(1.),.013/span);
      diffuseColor.rgb*=1.-.42*max(joint.x,joint.y);
    `);
  };
  clay.customProgramCacheKey=()=>'rainbow-terracotta';
  for(const side of [-1,1]){
    const n=Math.ceil(rainbow.length/.164);
    function row(s){
      const p=rainbow.at(s),h=floor(p)+.05+p.y;
      return (l,d,y)=>[p.x+l*p.tx-side*(p.width*.5+d)*p.tz,h+y,p.z+l*p.tz+side*(p.width*.5+d)*p.tx];
    }
    for(let i=0;i<n;i++){
      const s=i*rainbow.length/n,a=row(s);
      const face=(u,v,c)=>panels.quad(a(...u,.254),a(...v,.254),a(...v,1.19),a(...u,1.19),colors[c]);
      const l=[-.031,-.068],tip=[0,-.085],r=[.031,-.068],back=[.031,.031],end=[-.031,.031];
      face(l,tip,1);face(tip,r,0);face(r,back,2);face(back,end,4);face(end,l,5);
    }
    const N=Math.ceil(rainbow.length/.84);
    for(let i=0;i<N;i++){
      const a=row(i*rainbow.length/N),b=row((i+1)*rainbow.length/N);
      const fold=(batch,u,v,c)=>batch.quad(a(0,...u),a(0,...v),b(0,...v),b(0,...u),c);
      fold(trim,[-.14,-.16],[-.14,.19],fascia);
      fold(trim,[-.14,.19],[-.106,.27],white);
      fold(trim,[-.106,.27],[.066,.27],silver);
      fold(trim,[.066,.27],[.066,-.32],white);
      fold(trim,[.066,-.32],[0,-.71],fascia);
      fold(rails,[-.107,1.17],[-.107,1.23],white);
      fold(rails,[-.107,1.23],[.077,1.23],silver);
      fold(rails,[.077,1.23],[.077,1.17],white);
      fold(lamps,[-.108,1.17],[.078,1.17],bright);
      fold(lamps,[-.109,1.165],[-.109,1.185],bright);
      fold(walls,[-.08,-.18],[-.08,1.23],white);
    }
  }
  walkMesh(root,panels,fins,'彩虹桥 · 彩色竖向翼片',false);
  for(const s of [rainbow.stations[2],rainbow.stations[3]-4,rainbow.stations[5]+4,rainbow.stations[6]]) {
    const p=rainbow.at(s);
    for(const side of [-1,1]){
      const foot=rainbow.at(s,side*(p.width*.5+.57));
      railBeam(trim,coords(foot,terrainHeight(foot.x,foot.z)),point(s,side,grade(s)-.66),.16,silver);
    }
  }
  walkMesh(root,deck,clay,'彩虹桥 · 陶土板台阶与中央桥面');
  walkMesh(root,trim,solid,'彩虹桥 · 铝板桥腹与斜支柱','paving');
  walkMesh(root,rails,solid,'彩虹桥 · 多面彩色栏杆',false);
  walkMesh(root,glazing,glass,'虹空间 · 两翼采光带','paving');
  walkMesh(root,lamps,glow,'彩虹桥 · 扶手和踏步暖光',false);
  const hidden=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false});
  hidden.visible=false;
  walkMesh(root,walls,hidden,'彩虹桥扶手碰撞面','barrier');
  return soffit;
}

function flowerBorders(root,solid,mapped) {
  const leaves=new Batch(), petals=new Batch(), bed=new Batch();
  let seed=40611;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const greens=['#405737','#51663b','#657a42','#73844c'].map(linear);
  const blooms=['#b89ab2','#d6beca','#bc8fba','#a88ca7','#dfcfbe'].map(linear);
  const aroundLift=[
    [-249.7,-2524.8,4.1,1.02,-.5],[-252.33,-2518.6,3.55,1.26,1.15],[-246.6,-2515.2,4.3,1.02,.15],
    [-243.13,-2523.8,3.1,.91,.96],[-241.46,-2514,2.3,.78,.6],[-232.9,-2531.9,4.2,1.08,1.43],
    [-252.2,-2536.9,4.1,1.24,-.63],[-261.2,-2529,5.26,1.18,-.73],
  ];
  for(const [x,z,major,minor,angle] of [...parkSurvey.plantBeds,...aroundLift]){
    const cos=Math.cos(angle),sin=Math.sin(angle);
    // Raised, interlocking flower cushions follow the bed edge, keeping bare
    // soil and the pavement visible between the different planting drifts.
    const cushions=Math.ceil(major*1.9);
    for(let j=0;j<=cushions;j++){
      const f=2*j/cushions-1, bx=x+f*major*cos+.22*Math.cos(j*1.7)*sin;
      const bz=z+f*major*sin-.22*Math.cos(j*1.7)*cos, w=minor*(.50+.24*(1-f*f));
      if(pathMargin(bx,bz)<w+.06)continue;
      const by=terrainHeight(bx,bz), h=.23+.15*(1-f*f);
      function knob(i,k){
        const polar=Math.PI*.5*k/4, a=i*Math.PI/5;
        const xx=bx+Math.cos(a)*Math.sin(polar)*w, zz=bz+Math.sin(a)*Math.sin(polar)*w*.93;
        return [xx,by+h*Math.cos(polar)-.03,zz];
      }
      for(let k=0;k<4;k++)for(let i=0;i<10;i++){
        const q=[knob(i,k),knob(i,k+1),knob(i+1,k+1),knob(i+1,k)];
        bed.quad(...q,white,q.map(([x,,z])=>[x*1.5,z*1.5]));
      }
    }
    for(let i=0;i<major*minor*12;i++){
      const a=rand()*Math.PI*2,r=Math.sqrt(rand()),u=major*r*Math.cos(a),v=minor*r*Math.sin(a);
      const px=x+u*cos-v*sin,pz=z+u*sin+v*cos;
      if(pathMargin(px,pz)<.23)continue;
      const h=terrainHeight(px,pz), top=h+.16+.20*(1-r)+rand()*.12;
      const color=greens[Math.floor(rand()*greens.length)];
      for(let j=0;j<5;j++){
        const d=rand()*6.28,len=.09+rand()*.12,dx=Math.cos(d)*len,dz=Math.sin(d)*len;
        leaves.tri([px,h+.06,pz],[px+dx*.5-dz*.28,top-.025,pz+dz*.5+dx*.28],[px+dx,top+.023,pz+dz],color);
        leaves.tri([px,h+.06,pz],[px+dx,top+.023,pz+dz],[px+dx*.55+dz*.24,top-.06,pz+dz*.55-dx*.24],color);
      }
      if(rand()>.74)continue;
      const col=blooms[Math.floor(rand()*blooms.length)];
      for(let k=0;k<7;k++){
        const dx=(rand()-.5)*.12,dz=(rand()-.5)*.12,py=top+.03+rand()*.03;
        petals.tri([px+dx-.032,py-.014,pz+dz],[px+dx,py+.025,pz+dz-.035],[px+dx+.034,py,pz+dz+.025],col);
      }
    }
  }
  const skirt=new T.MeshLambertMaterial({color:0xe6dbea,side:T.DoubleSide});
  if(mapped){const map=new T.TextureLoader().load(mapAsset('assets/streets/north-bund-flowerbed.webp'));
    map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
    skirt.map=map;root.userData.parkBlossoms=map;}
  walkMesh(root,bed,skirt,'花境 · 连片草花与低矮冠丛',false);
  walkMesh(root,leaves,solid,'园路两侧 · 花境叶丛',false);
  walkMesh(root,petals,solid,'园路两侧 · 淡紫粉白花序',false);
}

function plants(root,maps,crown,bark){
  if(!maps?.trunk)return;
  const rows=crownSurvey.crowns.filter(([x,z])=>insideNorthPark(x,z) && pathMargin(x,z)>1.45);
  // Canopy-height data misses several isolated crowns beside the narrow axis.
  const individual=[[-277,-2607,8.1,5.6],[-267,-2581,7.8,5.3],[-242,-2582,6.4,4.4],
    [-242,-2599,7.6,5.7],[-265,-2566,7.4,5.4],[-233,-2568,7.3,5],[-219,-2592,8,5.5],
    [-227,-2607,7.8,5.3],[-230,-2513,6.8,5.1],[-261,-2505,7.1,5.4],[-188,-2541,7.6,5]];
  for(const tree of individual)if(pathMargin(tree[0],tree[1])>1.85 && rows.every(([a,b])=>Math.hypot(tree[0]-a,tree[1]-b)>4.8))rows.push(tree);
  for(const [x,z] of parkSurvey.orthophotoCrowns){
    if(!insideNorthPark(x,z) || pathMargin(x,z)<1.9 || rows.some(([a,b])=>Math.hypot(x-a,z-b)<4.4))continue;
    // Leave the port skylights, bridge and entrance sculpture free of tree trunks.
    if((x+243)**2+(z+2550)**2<17**2 || (x+275.5)**2+(z+2623.4)**2<8**2 ||
       (z>-2558 && z<-2510 && x< -219 && x> -289) || (x+246.8)**2+(z+2520.5)**2<6**2)continue;
    const n=Math.abs(Math.sin(x*1.37+z*.43));
    rows.push([x,z,6.2+6.0*n,4.5+3.7*n]);
  }
  root.add(makeCanopies(rows,crown,maps.trunk,bark,terrainHeight));
  const image=new T.TextureLoader().load(mapAsset('assets/streets/north-bund-foliage.webp'));
  image.colorSpace=T.SRGBColorSpace;image.anisotropy=4;root.userData.parkFoliage=image;
  const leaf=new T.MeshLambertMaterial({map:image,emissiveMap:image,emissive:0x80876c,alphaTest:.35,vertexColors:true,side:T.DoubleSide});
  root.userData.leafShading=leaf;
  const foliage=new Batch();
  function cluster(x,y,z,width,height,angle,index,tint){
    const u=(index+.01)/3,v=(index+.99)/3;
    for(let k=0;k<3;k++){
      const dir=angle+k*Math.PI/3,dx=Math.cos(dir)*width/2,dz=Math.sin(dir)*width/2;
      foliage.quad([x-dx,y,z-dz],[x+dx,y,z+dz],[x+dx,y+height,z+dz],[x-dx,y+height,z-dz],
        tint,[[u,0],[v,0],[v,1],[u,1]]);
    }
    const r=width*.27;
    foliage.quad([x-r,y+height*.45,z-r],[x-r,y+height*.72,z+r],[x+r,y+height*.81,z+r],[x+r,y+height*.54,z-r],
      tint,[[u,0],[v,0],[v,1],[u,1]]);
  }
  // Individual clusters preserve gaps between branches under the crown.
  for (const [x,z,h,w] of rows)for(let j=0;j<6;j++){
    const a=j*2.40+x*.63, r=j===5?0:w*.225;
    cluster(x+r*Math.cos(a),terrainHeight(x,z)+h*(j===5?.53:.32+.08*Math.cos(a)),
      z+r*Math.sin(a),w*(j===5?.74:.67),h*.48,a,j%3,linear(j%2?'#dee6bd':'#c6cfaf'));
  }
  // Clipped shrubs and groundcover form continuous clumps at the borders,
  // leaving the surveyed lawn in front of the sculpture open.
  for(const [x,z,a,b,angle] of parkSurvey.plantBeds){
    const n=Math.ceil(a*2.2);
    for(let i=0;i<=n;i++){
      const f=2*i/n-1,dx=Math.cos(angle),dz=Math.sin(angle);
      const px=x+dx*a*f-dz*b*.6,pz=z+dz*a*f+dx*b*.6;
      if(pathMargin(px,pz)<.68)continue;
      const cap=.27+.48*(1-f*f);
      cluster(px,terrainHeight(px,pz)-.03,pz,1.08+.61*(1-f*f),cap,angle+i,i%3,linear('#c7d4a5'));
      if(i%4===1 && pathMargin(px-dz*b,pz+dx*b)>1.3)
        cluster(px-dz*b,terrainHeight(px-dz*b,pz+dx*b)-.1,pz+dx*b,2.05,1.3+.45*Math.sin(i),angle,2,linear('#d0dd9a'));
    }
  }
  for(const [x,z,w,h] of [[-242,-2523,2.2,1.1],[-245,-2525.5,3,1.3],[-242,-2516.5,2.7,1.15],
    [-249.7,-2516.5,3,1.5],[-252,-2522,3.8,1.9],[-249,-2526.3,2.3,1.15],[-229,-2527,3.1,1.5]]) {
    cluster(x,terrainHeight(x,z)-.05,z,w,h,x,2,linear('#d2dda7'));
  }
  const crowns=walkMesh(root,foliage,leaf,'航海公园 · 彩叶冠层与常绿花境',false);
  if(crowns)crowns.castShadow=true;
}

function parkLights(root,lighting,solid,glow){
  const posts=new Batch(),lenses=new Batch(),removals=[];
  for(const [line,s,side] of [[walks.main,21,-1],[walks.main,51,1],[walks.main,84,-1],[walks.main,118,1],
    [walks.main,147,-1],[walks.east,52,1],[walks.east,115,-1],[walks.riverside,35,1]]){
    const p=line.at(s), lamp=line.at(s,side*(p.width/2+.60)),y=terrainHeight(lamp.x,lamp.z);
    railBeam(posts,coords(lamp,y),coords(lamp,y+3.13),.068,silver);
    railBeam(posts,coords(lamp,y+3.13),[lamp.x+p.tz*.24*side,y+3.20,lamp.z-p.tx*.24*side],.094,fascia);
    const tip=[lamp.x+p.tz*.24*side,y+3.17,lamp.z-p.tx*.24*side];
    railBeam(lenses,[tip[0]-.08,tip[1],tip[2]], [tip[0]+.08,tip[1],tip[2]],.042,white);
    if(lighting)removals.push(lighting.add(null,...tip,0xffe0ba,52,false,
      {surfaceY:floor(p),ux:p.tz*side,uz:-p.tx*side,height:3.2,width:5,tier:1}));
  }
  walkMesh(root,posts,solid,'沿园路步行灯杆',false);walkMesh(root,lenses,glow,'园路步行灯',false);
  return removals;
}

export function buildNorthBundPark(parent,maps,lighting,materials) {
  const root=new T.Group();
  root.name='北外滩航海公园 · 草坡与垂江通廊';
  const {paving,terrazzo}=materials??createNorthBundParkMaterials();
  const solid=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  paving.color.setHex(0x92948e);
  terrazzo.color.setHex(0xcacac3);
  const secondary=paving.clone();
  secondary.color.setHex(0x888780);
  const glow=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const lawn=maps?.['park-ground']?parkGroundMaterial(maps,false):new T.MeshLambertMaterial({vertexColors:true});
  const ground=walkSurface(new T.Mesh(terrainGeometry(),lawn),'grass');
  ground.name='北高南低覆土草坡';ground.receiveShadow=true;root.add(ground);
  for(const mat of [paving,secondary,solid,lawn]) lighting?.bindSurface(mat);
  lighting?.bindSurface(terrazzo,'wall');
  const warmGlow=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const glass=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.28,metalness:.38});
  parkWalks(root,{paving,terrazzo,secondary,mapped:!!maps},solid,glow);
  const soffit=buildBridge(root,solid,warmGlow,glass);
  flowerBorders(root,solid,!!maps);
  addNauticalCourt(root,solid,glow,!!maps);
  const removals=parkLights(root,lighting,solid,warmGlow);
  const seats=new Batch();
  for(const [x,z,angle,length] of [[-242.6,-2513.5,-.4,1.75],[-243.5,-2508.3,-.67,1.85],[-250.8,-2488.5,-.45,3.5]]){
    const base=terrainHeight(x,z), width=length>3?.62:.39;
    function seat(u,v,y){return [x+u*Math.cos(angle)-v*Math.sin(angle),base+y,z+u*Math.sin(angle)+v*Math.cos(angle)];}
    for(let i=0;i<22;i++){
      const a=(i/22-.5)*length,b=a+length/22-.009;
      const w=width*(length>3?.34+.66*Math.sin((i+.5)*Math.PI/22):1);
      const y=.46+(length>3?.15*(2*i/22-1)**2:0);
      seats.quad(seat(a,-w,y),seat(a,w,y),seat(b,w,y),seat(b,-w,y),wood);
      seats.quad(seat(a,-w,y-.085),seat(a,-w,y),seat(b,-w,y),seat(b,-w,y-.085),wood);
      seats.quad(seat(a,w,y-.085),seat(b,w,y-.085),seat(b,w,y),seat(a,w,y),wood);
    }
    for(const u of [-.29*length,.29*length])for(const v of [-width*.68,width*.68])
      railBeam(seats,seat(u,v,0),seat(u,v,.44),.046,fascia);
  }
  walkMesh(root,seats,solid,'云影园木座与滨江船形坐凳','paving');
  const crown=maps?.canopy && canopyMaterial(maps.canopy.map,false,true);
  const bark=new T.MeshLambertMaterial({vertexColors:true,color:0xbeb5a0,side:T.DoubleSide});
  if(crown)plants(root,maps,crown,bark);

  function place(object,x,z,yaw,y){
    object.position.set(x,y??terrainHeight(x,z),z);object.rotation.y=yaw;root.add(object);
  }
  const signPoint=walks.main.at(9.35,-5.1);
  place(createParkEntranceSign(),signPoint.x,signPoint.z,-Math.atan2(signPoint.tz,signPoint.tx));
  place(createDreamBoat(),-275.5,-2623.4,-.46);
  const base=walkGrade(-246.8,-2520.5)+.075;
  // Fill the final gap between the surveyed end of the path and the
  // recessed threshold. The paving falls away towards the main path.
  const apron=new Batch();
  const side=(u,d,h)=>[-246.8+Math.sin(1.23)*d+Math.cos(1.23)*u,h,-2520.5+Math.cos(1.23)*d-Math.sin(1.23)*u];
  for(let i=0;i<6;i++){
    const p=(j,u)=>side(u,1.49+j*.42,base+.027-.021*j);
    apron.quad(p(i,-1.06),p(i+1,-1.06),p(i+1,1.06),p(i,1.06),white,[[0,i*.42],[0,(i+1)*.42],[2,(i+1)*.42],[2,i*.42]]);
  }
  walkMesh(root,apron,secondary,'云影园 · 电梯门前平台');
  const skirt=new Batch();
  for(let i=0;i<64;i++){
    const rim=(j,r,h)=>side(Math.cos(j*Math.PI/32)*r,Math.sin(j*Math.PI/32)*r,h);
    skirt.quad(rim(i,2.013,base-.39),rim(i,2.013,base+.005),rim(i+1,2.013,base+.005),rim(i+1,2.013,base-.39),linear(0x575552));
  }
  walkMesh(root,skirt,solid,'云影园 · 镜面下缘',false);
  const egg=createCloudSeed(-246.8,-2520.5,base);
  walkSurface(egg.group,'structure');place(egg.group,-246.8,-2520.5,1.23,base);
  parent.add(root);
  return {group:root,setNight(night){
    egg.setNight(night);soffit.setNight(night);
    glass.emissive.setHex(night?0x937953:0);
    root.userData.railFins.emissive.setHex(night?0xffffff:0);
    root.userData.railFins.emissiveIntensity=night?.66:0;
    lawn.emissive.setHex(night?0x0b1707:0);
    for(const mat of [paving,secondary])mat.emissive.setHex(night?0x342d20:0);
    root.userData.bridgeTiles.emissive.setHex(night?0x574738:0);
    lawn.userData.setNight?.(night);crown?.userData.setNight?.(night);
    bark.color.setHex(night?0x736756:0xbeb5a0);
    root.userData.leafShading?.emissive.setHex(night?0x20251b:0x848a6a);
    glow.emissive.setHex(night?0x3287b4:0);
    warmGlow.emissive.setHex(night?0xffc793:0);warmGlow.emissiveIntensity=night?1.5:0;
  },dispose(){
    for(const remove of removals)remove?.();
    const owned=new Set();
    root.traverse(o=>{if(o.material)for(const m of [].concat(o.material))owned.add(m);});
    for(const model of [egg,soffit]){
      owned.delete(model.surface.material);
      model.release();
    }
    for(const m of owned)m.dispose();
    paving.map?.dispose();terrazzo.map?.dispose();root.userData.parkFoliage?.dispose();root.userData.parkChart?.dispose();root.userData.parkBlossoms?.dispose();root.userData.parkInscription?.dispose();
  }};
}
