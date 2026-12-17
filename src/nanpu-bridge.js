import * as T from 'three';
import { Batch, linear } from './city-geometry.js';

// The 2005 Tongji construction section (fig. 3) places the deck 41.5 m above
// the shaft seat and the masthead 108 m above the deck. Dimensions follow the
// structure rather than the changing river stage or the centre of the race lane.
const halfWidth = 15.175, girderAxis = 12.275;
const sides = [-1, 1];
const concrete = linear(0xd4d1c4), bevel = linear(0xc2bfb4), cap = linear(0xbab8ad);
const web = linear(0x963f30), flange = linear(0xb75a45);
const underside = linear(0xaaa39a), rail = linear(0xb8b8b3);

function material() {
  return new T.MeshLambertMaterial({vertexColors:true, side:T.DoubleSide});
}

// Each family of repeated bars or sleeves shares a draw call. Local centimetre-
// scale details stay precise even when the world camera is kilometres away.
class Members {
  constructor(geometry, surface, name) {
    this.geometry = geometry;
    this.material = surface;
    this.name = name;
    this.transforms = [];
    this.colours = [];
    this.up = new T.Vector3(0,1,0);
    this.pose = new T.Object3D();
    this.axis = new T.Vector3();
  }
  add(a,b,width,depth,color) {
    this.axis.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const len = this.axis.length(), p = this.pose;
    if (len < .001) return;
    p.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
    p.scale.set(width,len,depth);
    p.quaternion.setFromUnitVectors(this.up,this.axis.divideScalar(len));
    p.updateMatrix();
    this.transforms.push(p.matrix.clone());
    this.colours.push(color);
  }
  build(root) {
    const mesh = new T.InstancedMesh(this.geometry,this.material,this.transforms.length);
    mesh.name = this.name;
    const color = new T.Color();
    this.transforms.forEach((matrix,i)=>{
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,color.fromArray(this.colours[i]));
    });
    mesh.computeBoundingSphere();
    root.add(mesh);
  }
}

function loft(batch, rings, color, chamfer=false) {
  for(let j=1;j<rings.length;j++) {
    const a=rings[j-1], b=rings[j];
    for(let i=0;i<a.length;i++) {
      const k=(i+1)%a.length;
      batch.quad(a[i],b[i],b[k],a[k],chamfer && i%2===1 ? bevel : color);
    }
  }
  for(const ends of [rings[0],rings.at(-1).slice().reverse()])
    for(let i=1;i<ends.length-1;i++)batch.tri(ends[0],ends[i],ends[i+1],color);
}

function towerSection(s, point, side, offset, elevation, width, depth) {
  const u=side*offset,w=width/2,d=depth/2,c=.28;
  const outline=[[-w+c,-d],[w-c,-d],[w,-d+c],[w,d-c],[w-c,d],[-w+c,d],[-w,d-c],[-w,-d+c]];
  return outline.map(([x,z])=>point(s+z,u+x,elevation));
}

// The opening is haunched at the columns. The upper beam carries raised red
// lettering on both traffic faces; the lower beam sits below the floating deck.
function transverse(batch, point, s, halfSpan, top, depth, thickness, haunch, color) {
  const sections=[[-halfSpan,haunch],[-halfSpan+2.4,haunch*.32],[-halfSpan+5,0],[halfSpan-5,0],[halfSpan-2.4,haunch*.32],[halfSpan,haunch]];
  for(let i=1;i<sections.length;i++) {
    const rings=sections.slice(i-1,i+1).map(([u,extra])=>[
      point(s-thickness/2,u,top),point(s+thickness/2,u,top),
      point(s+thickness/2,u,top-depth-extra),point(s-thickness/2,u,top-depth-extra)]);
    // Only the external faces. Internal caps would coincide at section joins.
    const [a,b]=rings;
    for(let f=0;f<4;f++)batch.quad(a[f],b[f],b[(f+1)%4],a[(f+1)%4],color);
    if(i===1)batch.quad(...a,color);
    if(i===sections.length-1)batch.quad(...b,color);
  }
}
function lettering() {
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=154;
  const ctx=canvas.getContext('2d');ctx.font='bold 123px STKaiti, KaiTi, "Songti SC", serif';
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#a13627';
  Array.from('南浦大桥').forEach((ch,i)=>ctx.fillText(ch,99+i*190,83));
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const m=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false});
  m.addEventListener('dispose',()=>map.dispose());return m;
}

export function addNanpuBridge(root,course,night=false) {
  const survey=course.data.bridgeSurvey;
  if(!survey || course.towers?.length!==2) return ()=>{};
  const [start,end]=survey.mainBridge, towers=course.towers;
  const centre=s=>{
    const [l,r]=course.roadEdges(s), pair=course.parallelSection(s);
    return pair?(Math.min(l,pair.left)+Math.max(r,pair.right))*.5:(l+r)*.5;
  };
  const station=(towers[0]+towers[1])*.5, o=course.at(station,centre(station));
  const group=new T.Group();group.name='南浦大桥 · 主桥';
  group.userData.riverSilhouette=true;
  group.position.set(o.x,0,o.z);group.rotation.y=Math.atan2(-o.tx,-o.tz);root.add(group);
  const frames=new Map();
  function point(s,u,h) {
    let p=frames.get(s);
    if(!p) {
      // The post-transition sample can belong to the entrance ramp, whose
      // opposite bank has a different registration. Clamp the structural axis.
      const k=Math.max(start+.01,Math.min(end-.01,s));
      const v=course.at(k,centre(k)), delta=s-k, dx=v.x+v.tx*delta-o.x,dz=v.z+v.tz*delta-o.z;
      p={x:-o.tz*dx+o.tx*dz,z:-o.tx*dx-o.tz*dz,
        nx:v.tz*o.tz+v.tx*o.tx,nz:v.tz*o.tx-v.tx*o.tz,y:v.y};
      frames.set(s,p);
    }
    return [p.x+u*p.nx,p.y+h,p.z+u*p.nz];
  }
  const towersBatch=new Batch(),floorBatch=new Batch(),girderBatch=new Batch();
  const towerMat=material(),slabMat=material(),girderMat=material();
  const cableMat=new T.MeshLambertMaterial(),fittingMat=new T.MeshLambertMaterial(),
    deckLight=new T.MeshBasicMaterial(),trimLight=new T.MeshBasicMaterial();
  const tube=new T.CylinderGeometry(1,1,1,7,1,true),box=new T.BoxGeometry(1,1,1);
  const cables=new Members(tube,cableMat,'斜拉索与塔心吊索'), sockets=new Members(tube,fittingMat,'索锚与减振套筒'),
    rails=new Members(tube,fittingMat,'观光人行道栏杆'),stripLights=new Members(box,trimLight,'桥缘洗墙灯'),
    floodLights=new Members(box,deckLight,'梁底投光灯');
  const cableColor=linear(0xd5cfc3),socketColor=linear(0xa4a39a),tip=linear(0x777972);
  const addStay=(a,b,radius)=>{
    cables.add(a,b,radius,radius,cableColor);
    const len=Math.hypot(...a.map((v,i)=>v-b[i]));
    const from=(origin,dist,dir)=>origin.map((v,i)=>v+dir*(a[i]-b[i])*dist/len);
    sockets.add(b,from(b,1.45,1),.225,.225,socketColor);
    sockets.add(from(b,1.37,1),from(b,1.72,1),.178,.178,tip);
    sockets.add(a,from(a,.48,-1),.17,.17,socketColor);
  };
  const nameMaterial=lettering(), nameGeometry=nameMaterial&&new T.PlaneGeometry(17.5,3.8);
  towers.forEach((s,towerIndex)=>{
    const y=point(s,0,0)[1];
    for(const side of sides) {
      // Straight upper shafts, inclined middle and flaring lower legs, with
      // an octagonal arris and both crossheads cast into the same tower.
      const shape=[[-41.5,10.5,5.9,8.2],[-4,19.6,5.9,7.65],[1,19.6,5.6,7.45],
        [60,12.35,4.9,7],[65,12.275,4.9,7],[108,12.275,4.8,6.9]];
      const sections=[];
      for(let i=1;i<shape.length;i++) {
        const a=shape[i-1], b=shape[i], count=Math.ceil((b[0]-a[0])/7);
        for(let j=0;j<count;j++) {
          const [h,u,w,d]=a.map((v,k)=>v+(b[k]-v)*j/count);
          sections.push(towerSection(s,point,side,u,h,w,d));
        }
      }
      const [h,u,w,d]=shape.at(-1);
      sections.push(towerSection(s,point,side,u,h,w,d));
      loft(towersBatch,sections,concrete,true);
      loft(towersBatch,[towerSection(s,point,side,10.5,-y-.2,9,13),towerSection(s,point,side,10.5,-41.4,9,13)],cap);
      const anchor=13.55;
      for(const direction of sides) {
        const back=direction===(towerIndex===0?-1:1);
        for(let n=1;n<=22;n++){
          // Compress the shore anchors to half pitch as they approach the
          // anchorage pier. The central span keeps its nine-metre spacing.
          const offset=back?(n<=16?n*9:144+(n-16)*4.5):n*9+4.5;
          const a=point(s+direction*3.43,side*12.275,66.5+(n-1)*1.87);
          const b=point(s+direction*offset,side*anchor,.44);
          addStay(a,b,.083+n*.0018);
        }
      }
      addStay(point(s,side*anchor,61.3),point(s,side*anchor,.44),.124);
    }
    transverse(towersBatch,point,s,19.7,-3.1,6.1,7.0,1.9,concrete);
    transverse(towersBatch,point,s,12.4,65.5,5.4,6.5,2.0,concrete);
    if(nameMaterial)for(const dir of sides) {
      const face=new T.Mesh(nameGeometry,nameMaterial);
      face.name='南浦大桥 · 桥名';face.position.fromArray(point(s-dir*3.27,0,62.65));
      face.rotation.y=dir<0?Math.PI:0;group.add(face);
    }
  });
  function sideBeam(batch,s,t,u,v,bottom,top,color) {
    const ring=k=>[point(k,u,top),point(k,v,top),point(k,v,bottom),point(k,u,bottom)];
    const a=ring(s),b=ring(t);
    for(let f=0;f<4;f++)batch.quad(a[f],a[(f+1)%4],b[(f+1)%4],b[f],color);
  }
  // Composite deck. Highway builders own the asphalt, median and walkway top.
  for(let s=start;s<end-.001;s+=9) {
    const t=Math.min(s+9,end);
    floorBatch.quad(point(s,-halfWidth,-.32),point(s,halfWidth,-.32),point(t,halfWidth,-.32),point(t,-halfWidth,-.32),underside);
    for(const side of sides){
      const out=side*halfWidth,ax=side*girderAxis;
      floorBatch.quad(point(s,out,.16),point(t,out,.16),point(t,out,-.38),point(s,out,-.38),cap);
      floorBatch.quad(point(s,out,-.38),point(t,out,-.38),point(t,ax,-.68),point(s,ax,-.68),underside);
      sideBeam(girderBatch,s,t,ax-.065,ax+.065,-2.53,-.32,web);
      sideBeam(girderBatch,s,t,ax-.40,ax+.40,-2.53,-2.41,flange);
      for(const h of [.68,1.27])rails.add(point(s,out,h),point(t,out,h),.037,.037,rail);
      for(let k=s;k<t-.05;k+=1.5) rails.add(point(k,out,.16),point(k,out,1.29),.033,.033,rail);
      stripLights.add(point(s+.15,out,-.04),point(t-.15,out,-.04),.087,.087,linear(0xddedff));
    }
  }
  // I-section floor beams are transverse to the two continuous red plate
  // girders. The slab closes the open bays only from above.
  for(let s=start+.5;s<end;s+=4.5) {
    const across=(width,depth,h,color)=>{
      const ring=u=>[point(s-width/2,u,h),point(s+width/2,u,h),point(s+width/2,u,h-depth),point(s-width/2,u,h-depth)];
      loft(girderBatch,[ring(-girderAxis),ring(girderAxis)],color);
    };
    across(.105,1.56,-.32,web);across(.40,.10,-1.88,flange);
    for(const side of sides) {
      const x=side*(girderAxis-.27);
      floodLights.add(point(s,x,-2.13),point(s+.3,x,-2.13),.17,.16,linear(0xffbd74));
    }
  }
  for(const [i,s] of towers.entries()) for(const distance of [94.5,171,211.5]) {
    const k=s+distance*(i===0?-1:1), y=point(k,0,0)[1];
    const pierRing=(u,h,w,d)=>towerSection(k,point,1,u,h,w,d);
    for(const side of sides){
      const u=side*9.4;
      loft(towersBatch,[pierRing(u,-y+.15,3.45,3.35),pierRing(u,-8.1,3.45,3.35),pierRing(u,-5.6,4.25,3.75)],cap);
    }
    transverse(towersBatch,point,k,13.0,-2.6,3.0,3.7,1.0,cap);
  }
  for(const [batch,m,name] of [[towersBatch,towerMat,'混凝土桥塔与支墩'],[floorBatch,slabMat,'桥沿与混凝土板底'],[girderBatch,girderMat,'双工字形钢梁与横梁']]) {
    const mesh=batch.mesh(m);mesh.name=name;group.add(mesh);
    if(batch===towersBatch) {
      const position=mesh.geometry.getAttribute('position'),normal=mesh.geometry.getAttribute('normal');
      const towerPositions=towers.map(s=>point(s,0,0));
      const washes=new Float32Array(position.count);
      for(let i=0;i<washes.length;i++) {
        const z=position.getZ(i),nearest=towerPositions.reduce((a,b)=>Math.abs(z-a[2])<Math.abs(z-b[2])?a:b);
        const rel=position.getY(i)-nearest[1], facing=Math.abs(normal.getZ(i));
        // Dedicated uplights at the deck and the top crosshead fall off up
        // the front face. The returns and the remote approach piers stay dim.
        const front=.50+.50*facing, beacon=.43+.42*Math.exp(-Math.abs(rel-5)/22)+.40*Math.exp(-Math.abs(rel-64)/25);
        washes[i]=Math.abs(z-nearest[2])<12 ? front*beacon*(rel> -5?1:.60) : .12;
      }
      mesh.geometry.setAttribute('towerWash',new T.BufferAttribute(washes,1));
      m.onBeforeCompile=shader=>{
        shader.vertexShader='attribute float towerWash; varying float vTowerWash;\n'+shader.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\n vTowerWash = towerWash;');
        shader.fragmentShader='varying float vTowerWash;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance *= vTowerWash;');
      };
    }
  }
  for(const parts of [cables,sockets,rails,stripLights,floodLights])parts.build(group);
  // Dedicated architectural lighting remains visible when an aircraft is high
  // above the bridge. It does not depend on the budget for pooled point lights.
  function setNight(on) {
    towerMat.emissive.setHex(on?0xbcb3a4:0);slabMat.emissive.setHex(on?0x605044:0);
    girderMat.emissive.setHex(on?0x8b4021:0);cableMat.emissive.setHex(on?0xbab9a9:0);
    fittingMat.emissive.setHex(on?0x55534e:0);
    deckLight.color.setScalar(on?3.0:.44);trimLight.color.setScalar(on?1.65:.51);
  }
  setNight(night);return setNight;
}
