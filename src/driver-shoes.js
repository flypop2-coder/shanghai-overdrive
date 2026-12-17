import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GameModelLoader } from './game-model-loader.js';
import { buildSeasonShoe, fashionSoles, leftLastOffset } from './driver-season-shoes.js';
import {buildHighHeel} from './driver-high-heel.js';
import {shoeElevation} from './driver-appearance.js';

const runnerFile='assets/routes/bund-lujiazui/people/driver-runner.glb?v=2';
const runners=new Set(['runner','roseRunner','whiteRunner']);
const templates=new Map();
let runnerRequest, mirroredLettering;

export function preloadFootwear(style) {
  if (!runners.has(style)) return null;
  return runnerRequest ??= new GameModelLoader().loadAsync(runnerFile).then(async gltf=>{
    const shoe=gltf.scene.getObjectByProperty('isMesh',true);
    const [pink,ivory]=await Promise.all([1,2].map(i=>gltf.parser.getDependency('material',i)));
    const rose=shoe.clone(); rose.material=pink;
    const white=shoe.clone(); white.material=ivory;
    templates.set('runner',shoe);
    templates.set('roseRunner',rose);
    templates.set('whiteRunner',white);
    globalThis.dispatchEvent?.(new Event('driver-appearance-texture'));
  }).catch(error=>{runnerRequest=null;throw error;});
}

const clamp=T.MathUtils.clamp;
const pi=Math.PI;
const ink=(color,roughness=.62,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide});
const upper=new T.MeshPhysicalMaterial({color:0x4f2d26,roughness:.43,clearcoat:.21,clearcoatRoughness:.38,side:T.DoubleSide});
const materials={
  calf:upper, suede:ink(0x34404b,.9), trim:ink(0x192129,.66), midsole:ink(0xb8b6a9,.77),
  sole:ink(0x292827,.87),welt:ink(0x714c36,.6),seam:ink(0xc2a888,.8),red:ink(0xae5241,.58),
  liner:ink(0x302621,.90),saddle:ink(0x452d2a,.41),
};
const mix=T.MathUtils.lerp;
function curve(points,t) {
  let i=1;
  while(i<points.length-1 && t>points[i][0])i++;
  const [a,x]=points[i-1],[b,y]=points[i];
  return mix(x,y,clamp((t-a)/(b-a),0,1));
}
function patch(rows,cols,point) {
  const pos=[],uv=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const p=point(i/cols,j/rows);pos.push(p.x,p.y,p.z);uv.push(i/cols,j/rows);
    if(i&&j){const d=j*(cols+1)+i;indices.push(d-cols-2,d-cols-1,d,d-cols-2,d,d-1);}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
  return g;
}
const vec=(x,y,z)=>new T.Vector3(x,y,z);
function classicPanels(style,add,cord) {
  const boot=style==='raceBoot',len=.275,half=.054;
  const widths=[[0,.021],[.025,.48],[.12,.71],[.23,.78],[.38,.72],[.51,.85],[.69,1],[.8,.96],[.898,.78],[.97,.46],[1,.008]];
  const heights=boot?[[0,.034],[.09,.083],[.22,.101],[.36,.099],[.48,.078],[.63,.049],[.76,.033],[.94,.026],[1,.008]]:
    [[0,.042],[.08,.061],[.18,.071],[.31,.072],[.43,.077],[.55,.062],[.70,.039],[.86,.030],[.96,.020],[1,.008]];
  const radius=t=>curve(widths,t)*half;
  const lift=t=>.007*Math.pow(Math.max(0,(t-.78)/.22),2.1)+(boot?0:.005*Math.max(0,1-Math.abs((t-.43)/.17)));
  function at(t,s,h=0){
    return vec(half*leftLastOffset(t,s)+s*radius(t),lift(t)+h,len*t);
  }
  function vamp(t,a) {
    const height=curve(heights,t);
    return at(t,Math.cos(a),.012+height*Math.pow(Math.max(0,Math.sin(a)),.73));
  }
  for(const side of [-1,1]){
    add('sole',patch(3,40,(t,y)=>at(t,side*(1+.026*Math.sin(y*pi)),.012*y)));
    if(boot)add('midsole',patch(1,40,(t,y)=>at(t,side*1.012,.009+ y*.004)));
    else cord('welt',Array.from({length:36},(_,i)=>at(i/35,side*1.003,.014)),.0019);
  }
  add('sole',patch(1,40,(t,u)=>at(t,2*u-1)));
  const opening=t=>{
    const rear=.036,end=boot?.36:.43;
    if(t<=rear||t>=end)return pi*.5;
    return pi*.5-(boot?.73:.99)*Math.sin(pi*(t-rear)/(end-rear))**.57;
  };
  for(const sign of [-1,1]){
    const point=(t,u)=>vamp(t,sign===1?u*opening(t):pi-u*opening(t));
    add(boot?'suede':'calf',patch(12,55,point));
    const edge=Array.from({length:27},(_,j)=>point(.036+((boot?.36:.43)-.036)*j/26,1));
    cord(boot?'trim':'saddle',edge,.0016);
    add('liner',patch(5,30,(u,v)=>{
      const t=.036+u*((boot?.36:.43)-.036),p=point(t,1);
      p.x*=1-.25*v;p.y-=v*.025;return p;
    }));
  }
  add('liner',patch(2,24,(u,v)=>at(.05+.38*u,1.6*v-.8,.023)));
  if(boot) {
    // The suede boot collar wraps the malleoli. The outer side sits above the inner side.
    const collar=(a,v,out=0)=>vec((.037+.005*(1-v)+out)*Math.cos(a),
      mix(.064,.132+.008*Math.cos(a)-.010*Math.sin(a),v),.062+(.041+.010*(1-v)+out)*Math.sin(a));
    add('suede',patch(9,42,(u,v)=>collar(2*pi*u,v)));
    add('trim',patch(4,42,(u,v)=>{const p=collar(2*pi*u,1,-v*.008);p.y-=v*.006;return p;}));
    add('trim',patch(4,42,(u,v)=>collar(2*pi*u,.64+v*.33,-.007)));
    add('trim',patch(6,42,(u,v)=>collar(2*pi*u,.68+v*.235,.0017)));
    // Contrasting side reinforcement and stitched heel-to-vamp seam.
    for (const side of [-1,1]) {
      const line=t=>vamp(.24+.54*t,side>0 ? .32+.2*Math.sin(pi*t) : pi-.32-.2*Math.sin(pi*t));
      cord('red',Array.from({length:17},(_,i)=>line(i/16)),.003);
      const a=side===1?0:pi;
      add('trim',patch(3,16,(u,v)=>collar(a+(u-.5)*1.55,.48+.16*u+.095*v,.0023)));
      for(let i=0;i<8;i++){
        const t=.08+i*.068,p=vamp(t,side===1?.28:pi-.28);
        const next=vamp(t+.028,side===1?.29:pi-.29);p.y+=.0007;next.y+=.0007;
        cord('seam',[p,p.clone().lerp(next,.5),next],.00065);
      }
      for (let k=0;k<5;k++){
        const t=.32+.058*k;
        const pts=[vamp(t,side>0?.93:pi-.93),vamp(t+.024,pi/2),vamp(t+.036,side>0?pi-.93:.93)];
        pts.forEach(p=>p.y+=.0025);cord('trim',pts,.0016);
      }
    }
    cord('red',[collar(1.57,.85,.002),vec(0,.137,.101),vec(0,.130,.085)],.0022);
  } else {
    // Raised apron seam, cut-out penny keeper and a separate low heel stack.
    const lip=Array.from({length:37},(_,i)=>{
      const a=-pi/2+pi*i/36;
      const t=.49+.412*Math.cos(a);
      const p=vamp(t,pi*.5+.97*Math.sin(a));p.y+=.001;return p;
    });
    cord('welt',lip,.0022);cord('seam',lip.map(p=>p.clone().add(vec(0,.0019,0))),.00063);
    for(const [lo,hi,v0,v1] of [[0,1,0,.35],[0,1,.69,1],[0,.40,.35,.69],[.60,1,.35,.69]]) {
      add('saddle',patch(4,26,(u,v)=>{
        const a=mix(.34,pi-.34,mix(lo,hi,u)),p=vamp(.405+.118*mix(v0,v1,v),a);
        p.x+=.0018*Math.cos(a);p.y+=.0035*Math.sin(a);return p;
      }));
    }
    for (const side of [-1,1]) add('welt',patch(2,18,(t,y)=>at(.014+.28*t,side*.99,.0035+y*.003)));
  }
  return materials;
}

function upperTemplate(style) {
  if(templates.has(style))return templates.get(style);
  const store=new Map(),root=new T.Group();
  function add(mat,g) {
    if(!store.has(mat))store.set(mat,[]);
    if(g.index){const plain=g.toNonIndexed();g.dispose();g=plain;}
    store.get(mat).push(g);
  }
  function cord(mat,points,r=.0011) {
    add(mat,new T.TubeGeometry(new T.CatmullRomCurve3(points),Math.max(7,points.length*2),r,5,false));
  }
  const palette=style==='highHeel'?buildHighHeel({add,cord,patch,curve,vec}):fashionSoles[style]
    ? buildSeasonShoe(style,{add,cord,patch,curve,vec})
    : classicPanels(style,add,cord);
  for(const [key,pieces] of store){
    const geo=mergeGeometries(pieces); pieces.forEach(p=>p.dispose());
    const m=new T.Mesh(geo,palette[key]);m.name='shoe-'+key;m.castShadow=true;m.receiveShadow=true;root.add(m);
  }
  templates.set(style,root);return root;
}

const cutoffs={'male-tee':.097,'male-vest':.103,'tied-knit':.119,'cropped-trousers':.160};
const sockMaterial=ink(0x373b41,.93);
const measureCache=new WeakMap();
function fitting(source) {
  if(measureCache.has(source))return measureCache.get(source);
  const {position:positions,skinIndex,skinWeight}=source.geometry.attributes;
  const skeleton=source.scene.getObjectByProperty('isSkinnedMesh',true).skeleton;
  const pair=['Left','Right'].map(side=>{
    const name=side+'Foot', foot=skeleton.getBoneByName(name), ankle=foot.getWorldPosition(new T.Vector3());
    const footIndex=skeleton.bones.indexOf(foot),shinIndex=skeleton.bones.indexOf(skeleton.getBoneByName(side+'LowerLeg'));
    const top=cutoffs[source.scan],pts=[],rim=[];
    for(let i=0;i<positions.count;i++){
      const y=positions.getY(i);
      if(y>=.064 && Math.abs(y-top)>=.012)continue;
      let weight=0;
      for(let k=0;k<4;k++){
        const joint=skinIndex.getComponent(i,k);
        if(joint===footIndex || joint===shinIndex)weight+=skinWeight.getComponent(i,k);
      }
      if(weight<=.5)continue;
      const point=vec(positions.getX(i),y,positions.getZ(i));
      if(y<.064)pts.push(point);
      if(Math.abs(y-top)<.012)rim.push(point);
    }
    const sorted=pts.slice().sort((a,b)=>a.z-b.z),n=Math.max(1,Math.floor(pts.length*.14));
    const mean=q=>q.reduce((s,p)=>s.add(p),new T.Vector3()).divideScalar(q.length);
    const forward=mean(sorted.slice(-n)).sub(mean(sorted.slice(0,n)));
    const yaw=clamp(Math.atan2(forward.x,forward.z),-.33,.33), axis=vec(Math.sin(yaw),0,Math.cos(yaw));
    const lateral=vec(axis.z,0,-axis.x);
    const u=pts.map(p=>p.dot(lateral)),v=pts.map(p=>p.dot(axis));
    const left=Math.min(...u),width=Math.max(...u)-left,back=Math.min(...v),length=Math.max(...v)-back;
    const heel=lateral.multiplyScalar(left+width/2).addScaledVector(axis,back);
    heel.y=Math.min(...pts.map(p=>p.y));
    const box=new T.Box3().setFromPoints(rim), join=box.getCenter(new T.Vector3()), size=box.getSize(new T.Vector3());
    return {name,side,ankle,yaw,width,length,heel,top,join,size,inverse:foot.matrixWorld.clone().invert(),supports:new Map()};
  });
  measureCache.set(source,pair);return pair;
}

function cropOriginal(base,source,cut,tall) {
  const rest=source.geometry.attributes.position,idx=base.index.array;
  const geo=new T.BufferGeometry(),kept=[];
  for(const g of base.groups.length?base.groups:[{start:0,count:idx.length,materialIndex:0}]){
    const start=kept.length;
    for(let i=g.start;i<g.start+g.count;i+=3){
      const a=idx[i],b=idx[i+1],c=idx[i+2];
      if(Math.max(rest.getY(a),rest.getY(b),rest.getY(c))>=cut)kept.push(a,b,c);
    }
    geo.addGroup(start,kept.length-start,g.materialIndex);
  }
  for(const [k,v] of Object.entries(base.attributes))geo.setAttribute(k,v);
  geo.setIndex(kept);geo.morphAttributes=base.morphAttributes;geo.morphTargetsRelative=base.morphTargetsRelative;
  // Keep crossing triangles and tuck their lower ends under the collar.
  // Dropping triangles by centroid left teeth from the photographed shoe.
  const live=base.attributes.position,hem=live.clone().setUsage(T.DynamicDrawUsage);
  const pair=fitting(source),ids=[...new Set(kept)].filter(i=>rest.getY(i)<cut+.09);
  geo.setAttribute('position',hem);
  let revision=-1;
  geo.userData.refitCuffs=()=>{
    if(live.version===revision)return;
    revision=live.version;
    hem.copyArray(live.array);
    for(const i of ids){
      const foot=pair[rest.getX(i)>0?0:1],dy=rest.getY(i)-cut;
      const x=live.getX(i)-foot.ankle.x,z=live.getZ(i)-foot.ankle.z;
      const t=1-T.MathUtils.smoothstep(dy,tall?.022:0,tall?.086:.036);
      const r=Math.hypot(x,z),rim=tall?.029:.046;
      const shrink=mix(1,Math.min(1,rim/Math.max(.001,r)),t);
      hem.setXYZ(i,foot.ankle.x+x*shrink,live.getY(i)-Math.min(0,dy),foot.ankle.z+z*shrink);
    }
    hem.needsUpdate=true;
    geo.computeBoundingSphere();
  };
  geo.userData.replacedFootwear=true;
  return geo;
}

export function createDriverShoes(mesh,source,redraw) {
  const cropped=[new Map(),new Map()],worn=[],soles=[...source.soles];
  let style='original',pending=null,closed=false,lift=0,ratio=1;
  function clear(){
    for(const {anchor,sock} of worn){anchor.removeFromParent();sock.geometry.dispose();}
    worn.length=0;
    soles.splice(0,2,...(ratio===1?source.soles:source.soles.map(curve=>curve.map(height=>height*ratio))));
  }
  function set(value,base,fitted,nextRatio=1){
    if(runners.has(value)&&!templates.has(value)){
      if(!pending)pending=preloadFootwear(value).then(()=>{pending=null;if(!closed)redraw();},()=>{pending=null;});
      value='original';
    }
    const tall=value==='highHeel';
    const cut=tall?(source.scan==='cropped-trousers'?.155:.136):
      source.scan==='male-vest'?.133:cutoffs[source.scan];
    if(value!==style || nextRatio!==ratio){
      ratio=nextRatio;
      const scale=source.scale*ratio;
      clear();style=value;
      // The cropped-trousers scan already stands in pumps. The boot has
      // an 85 mm heel and gives 66 mm of effective lift over flat shoes.
      // Lower the soles relative to the ankle joint, never scale the body.
      lift=shoeElevation(source.scan,style);
      if(style!=='original') {
        const template=templates.get(style)??upperTemplate(style);
        const bounds=new T.Box3().setFromObject(template),size=bounds.getSize(new T.Vector3());
        for(const [i,f] of fitting(source).entries()){
          const anchor=new T.Group();anchor.name='车手鞋 · '+f.name;
          // The shoe and ankle collar use a fixed offset in the original foot bone.
          // Live leg proportions and every animation move that bone together.
          anchor.applyMatrix4(f.inverse);mesh.skeleton.getBoneByName(f.name).add(anchor);
          const shoe=template.clone();shoe.name=style;
          const print=shoe.getObjectByName('shoe-print');
          // The Shopify scan is a right shoe. Our panel patterns are left lasts.
          // Mirroring the opposite way round crosses the big toes and arches.
          const mirrored=f.side!==(runners.has(style)?'Right':'Left');
          if(mirrored && print?.material.map) {
            if(!mirroredLettering){
              mirroredLettering=print.material.clone();mirroredLettering.map=print.material.map.clone();
              mirroredLettering.map.repeat.x=-1;mirroredLettering.map.offset.x=1;
            }
            print.material=mirroredLettering;
          }
          const heightRatio=fashionSoles[style]?.height??(style==='raceBoot'?.55:style==='loafer'?.32:.44);
          const length=source.scan==='cropped-trousers'?(tall?.231:.244):f.length;
          const width=Math.max(f.width,.088);
          shoe.scale.set((mirrored?-1:1)*width/size.x,tall?1/scale:length*heightRatio/size.y,length/size.z);
          shoe.rotation.y=f.yaw;
          // Register the last to the ankle rather than the far corner of
          // the old shoe's bounding box. Preserve the scan's toe-out angle.
          const origin=vec(tall?0:(bounds.min.x+bounds.max.x)/2,bounds.min.y,bounds.min.z+size.z*(tall?.211:.224)).multiply(shoe.scale);
          origin.applyAxisAngle(vec(0,1,0),f.yaw);
          shoe.position.copy(f.ankle).sub(origin);
          shoe.position.y=f.heel.y-origin.y-lift/scale;
          shoe.updateMatrix();anchor.add(shoe);
          const collar=patch(14,30,(u,v)=>{
            const a=u*pi*2, y=mix(tall?.118:.037-lift/scale,cut+.027,v),s=T.MathUtils.smoothstep(v,.08,.92);
            const r=1-.06*Math.sin(v*pi);
            const ankleBlend=T.MathUtils.smoothstep(v,.05,.28);
            const centre=mix(f.ankle.z+.007,clamp(f.join.z,f.ankle.z-.005,f.ankle.z+.012),s);
            return vec(mix(f.ankle.x,f.join.x,s)+r*Math.cos(a)*mix(width*.314,Math.min(.037,f.size.x*.43),s),y,
              centre+r*Math.sin(a)*mix(length*.201,Math.min(.041,f.size.z*.43),ankleBlend));
          });
          const sock=new T.Mesh(collar,sockMaterial);anchor.add(sock);worn.push({anchor,sock});
          const cached=f.supports.get(style);
          if(cached?.ratio===ratio){soles[i]=cached.curve;continue;}
          const footPrint=[],point=new T.Vector3();
          shoe.traverse(o=>{
            if(!o.isMesh)return;
            const p=o.geometry.attributes.position;
            for(let j=0;j<p.count;j++){
              point.fromBufferAttribute(p,j).applyMatrix4(shoe.matrix);
              if(point.y<f.heel.y-lift/scale+.065)footPrint.push([(point.y-f.ankle.y)*scale,(point.z-f.ankle.z)*scale]);
            }
          });
          soles[i]=Array.from({length:81},(_,j)=>{
            const a=(j-40)*.04,c=Math.cos(a),s=Math.sin(a);
            let support=-Infinity;
            for(const [dy,dz] of footPrint) support=Math.max(support,-dy*c+dz*s);
            return support;
          });
          f.supports.set(style,{ratio,curve:soles[i]});
        }
      }
    }
    if(style==='original')return base;
    for(const {sock} of worn)sock.visible=!fitted&&!tall;
    const views=cropped[Number(tall)];
    if(!views.has(base))views.set(base,cropOriginal(base,source,cut,tall));
    views.get(base).userData.refitCuffs();
    return views.get(base);
  }
  return {set,soles,get lift(){return lift;},dispose(){
    closed=true;clear();for(const views of cropped){for(const g of views.values())g.dispose();views.clear();}
  }};
}
