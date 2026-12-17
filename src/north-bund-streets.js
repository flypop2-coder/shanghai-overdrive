import { crosswalkBars, crossingWhite, laneWhite, roadPaintMaterial } from './road-paint.js';
import * as T from 'three';
import { Batch, WHITE, linear, meshInto } from './city-geometry.js';
import { canopyMaterial, makeCanopies } from './street-canopy.js';
import { walkSurface } from './walk-surfaces.js';
import { eastDamingApproach, eastDamingLane, eastDamingPoint, eastDamingSection,
  northBundKnots, northBundRoad as survey, northBundRoadLength } from './north-bund-road.js';

const colors = Object.fromEntries(Object.entries({
  paint:laneWhite, crossing:crossingWhite, edge:laneWhite, kerb:'#948f87', paving:'#b7b1a6', joint:'#938c80',
  tactile:'#b5a583', steel:'#626b6c', iron:'#414747', rim:'#797d78', stripe:'#c8bc8b',
  soil:'#453c36', leaf:'#3c563b', tips:'#577044', foliage:'#48633c', brick:'#745956',
  mist:'#d7d8cc', lamp:'#fff1cf', dark:'#323b39',
}).map(([k,c])=>[k,linear(c)]));

const roadside = (s,side) => {
  const section = eastDamingSection(s);
  return side===1 ? section.right : section.left;
};
function at(s,u,y) {
  const p=eastDamingPoint(s,u);
  return [p.x,y,p.z];
}
function patch(batch,a,b,l0,r0,l1,r1,y,color) {
  batch.quad(at(a,l0,y),at(b,l1,y),at(b,r1,y),at(a,r0,y),color,
    [[l0,a],[l1,b],[r1,b],[r0,a]]);
}
function box(batch,s,u,y,along,across,height,color) {
  const a=s-along/2,b=s+along/2,l=u-across/2,r=u+across/2;
  const p=[at(a,l,y),at(b,l,y),at(b,r,y),at(a,r,y)], q=p.map(([x,v,z])=>[x,v+height,z]);
  for(let i=0;i<4;i++) batch.quad(p[i],q[i],q[(i+1)%4],p[(i+1)%4],color);
  batch.quad(q[0],q[1],q[2],q[3],color);
}

function signAtlas() {
  const rows=[...survey.junctions.map(j=>j[1]),'东大名路',...new Set(survey.busStops.map(row=>row[2]))];
  const english=['LÜSHUN RD','WHITE MAGNOLIA PLAZA','XINJIAN RD','GAOYANG RD','DANTU RD','GONGPING RD','HAIMEN RD','E. DAMING RD'];
  const height=128, canvas=document.createElement('canvas');
  canvas.width=512; canvas.height=rows.length*height;
  const pen=canvas.getContext('2d');
  for (const [i,name] of rows.entries()) {
    const bus=i>7,y=i*height;
    pen.fillStyle=bus?'#ebeee6':'#285075'; pen.fillRect(0,y,512,height);
    pen.strokeStyle=bus?'#39786d':'#dce9ed';pen.lineWidth=4;pen.strokeRect(5,y+5,502,height-10);
    pen.textAlign='center';pen.fillStyle=bus?'#234f48':'#eef2eb';
    pen.font='600 '+(bus?46:53)+'px "PingFang SC", "Noto Sans CJK SC", sans-serif';
    pen.fillText(name,256,y+67,482);
    pen.font='27px Arial, sans-serif';pen.fillText(bus?'上海公交   SHANGHAI BUS':english[i],256,y+104,467);
  }
  const map=new T.CanvasTexture(canvas); map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return {rows,map};
}
function plate(batch,s,u,y,width,height,id,rows) {
  const p=eastDamingPoint(s,u), front=(x,v,t)=>{
    return [p.x-p.tz*x+p.tx*t,y+v,p.z+p.tx*x+p.tz*t];
  };
  const y0=1-(id+.99)/rows, y1=1-(id+.01)/rows;
  for (const side of [-1,1]) {
    const f=(x,v)=>front(x*side,v,side*.027);
    batch.quad(f(-width/2,0),f(width/2,0),f(width/2,height),f(-width/2,height),WHITE,
      [[.004,y0],[.996,y0],[.996,y1],[.004,y1]]);
  }
}

function crossingStops(s,index) {
  const [c]=survey.junctions[index];
  return index===1 ? [-1,1] : [s<c ? 1 : -1];
}
function markings(parts) {
  for (const [s,w,skew,index] of survey.crossings) {
    const {left,right,median}=eastDamingSection(s);
    // Skew is taken from each individual crosswalk, so the paint reaches the kerb ramps.
    const a=eastDamingPoint(s+skew*left,left), b=eastDamingPoint(s+skew*right,right);
    const fit=survey.crossingRepeats[s];
    if (fit) crosswalkBars(parts(s).paint,a.x,a.z,b.x,b.z,w,.082,colors.crossing,null,fit);
    else {
      const first=left+((right-left-.4)%1)/2;
      for (let u=first; u+.4<=right+.001; u+=1) {
        const quad=(along,offset)=>at(s+along+skew*offset,offset,.082);
        parts(s).paint.quad(quad(-w/2,u),quad(w/2,u),quad(w/2,u+.4),quad(-w/2,u+.4),colors.crossing);
      }
    }
    for (const side of crossingStops(s,index)) {
      const outer=side>0 ? right-.32 : left+.32, inner=median+side*.46;
      const stop=s-side*(w/2+2.05), point=(u,k)=>at(stop+skew*u+k,u,.082);
      parts(s).paint.quad(point(inner,-.18),point(outer,-.18),point(outer,.18),point(inner,.18),colors.paint);
    }
    for(const side of [-1,1]){
      const curb=roadside(s,side),cs=s+skew*curb, p=parts(cs).solid;
      const surface=(v,u)=>at(cs+v,u,.067+Math.abs(u-curb)*.124);
      p.quad(surface(-w/2,curb),surface(w/2,curb),surface(w/2,curb+side*1.35),surface(-w/2,curb+side*1.35),colors.paving);
      patch(p,cs-w/2,cs+w/2,curb+side*1.36,curb+side*1.96,curb+side*1.36,curb+side*1.96,.238,colors.tactile);
      for(let a=cs-w/2+.2;a<cs+w/2;a+=.31) {
        patch(p,a,a+.065,curb+side*1.49,curb+side*1.82,curb+side*1.49,curb+side*1.82,.242,colors.joint);
      }
    }
  }
  for(const [lo,hi] of survey.medianRuns) for(const side of [-1,1]) {
    const line=(s,kerb)=>{
      const direction=side<0, from=eastDamingLane(s,direction,0),inside=eastDamingLane(s,direction,1);
      return kerb?2*from-(from+inside)/2:(from+inside)/2;
    };
    for(let s=lo;s<hi;s+=5) {
      const b=Math.min(hi,s+5), aU=line(s,true),bU=line(b,true);
      patch(parts(s).paint,s,b,aU-.075,aU+.075,bU-.075,bU+.075,.077,colors.edge);
    }
    for(let s=lo;s<hi;s+=9) {
      const b=Math.min(hi,s+4.45), aU=line(s,false),bU=line(b,false);
      patch(parts(s).paint,s,b,aU-.075,aU+.075,bU-.075,bU+.075,.078,colors.paint);
    }
  }
}

function flowerRail(parts) {
  // Planters are wider than the linked metal railing. Keep each run short of its stop line.
  const rings=[[-.91,-.27],[-.8,-.40],[.8,-.40],[.91,-.27],[.91,.27],[.8,.40],[-.8,.40],[-.91,.27]];
  // The untextured street batch has spare UVs. Store the shrub's base/tip
  // weight there so its daytime leaf tint stays within this street draw call.
  const leafBase = [-4096, 0], leafTip = [-4096, 1];
  for(const [lo,hi] of survey.medianRuns) {
    const count=Math.max(1,Math.round((hi-lo)/6.4)), span=(hi-lo)/count;
    for(let i=0;i<count;i++) {
      const s=lo+(i+.5)*span,{median}=eastDamingSection(s), b=parts(s).solid;
      const ring=(scale,y)=>rings.map(([v,u])=>at(s+v*scale,median+u*scale,y));
      const lower=ring(.81,.109), upper=ring(1,.61), lip=ring(1,.66), inside=ring(.9,.65);
      for(let k=0;k<8;k++){
        const j=(k+1)%8;
        b.quad(lower[k],upper[k],upper[j],lower[j],colors.iron);
        b.quad(upper[k],lip[k],lip[j],upper[j],colors.rim);
        b.quad(lip[k],inside[k],inside[j],lip[j],colors.rim);
        b.tri(inside[k],at(s,median,.66),inside[j],colors.soil);
      }
      for(let k=0;k<5;k++) {
        const v=s+(k-2)*.31,u=median+(k%2?.07:-.06);
        const leaf=(x,z,y)=>at(v+x,u+z,y);
        const base=[leaf(-.21,-.13,.71),leaf(.02,-.22,.70),leaf(.23,-.06,.72),leaf(.19,.16,.72),leaf(-.11,.19,.71)];
        const top=leaf(-.01,.01,.88+(k%3)*.045);
        for(let j=0;j<5;j++)b.tri(base[j],top,base[(j+1)%5],[colors.leaf,colors.tips,colors.foliage][(j+k)%3],leafBase,leafTip,leafBase);
      }
      if(i===count-1)continue;
      const end=s+span, c=eastDamingSection(end).median;
      const strand=(a,v,h)=>[at(a,v-.032,h),at(a,v+.032,h),at(a,v+.032,h+.055),at(a,v-.032,h+.055)];
      for(const h of [.32,.67]) {
        const L=strand(s+.81,median,h),R=strand(end-.81,c,h);
        for(const j of [1,2,3]) b.quad(L[j],R[j],R[(j+1)%4],L[(j+1)%4],colors.steel);
      }
      for(let j=1;j<6;j++) {
        const cS=s+.81+(span-1.62)*j/6;
        box(b,cS,eastDamingSection(cS).median,.33,.038,.048,.37,colors.steel);
      }
    }
  }
}

export function northBundLightPositions() {
  const fixtures=[];
  const put=(kind,s,side,junction,extra={})=>{
    const u=roadside(s,side)+side*.85, p=eastDamingPoint(s,u);
    fixtures.push({kind,s,side,p,u,junction,phase:(junction??0)*9,...extra});
  };
  for (const [s,w,skew,j] of survey.crossings) {
    const centre=survey.junctions[j][0];
    for(const side of [-1,1]) {
      const kerbS=s+skew*roadside(s,side);
      put('north-pedestrian',kerbS+side*(w/2+.6),side,j,{fullColumn:j===1});
      if (j===1 || (s>centre)===(side===1))
        put('north-signal',kerbS+side*(w/2+2.8),side,j);
    }
  }
  for(const side of [-1,1]) {
    for(let s=side<0?30:45; s<northBundRoadLength-13;s+=31.5) {
      if (eastDamingApproach(s,side) || fixtures.some(f=>f.side===side && Math.abs(s-f.s)<10)) continue;
      put('north-street',s,side);
    }
  }
  return fixtures;
}

function streetBed(parts) {
  const breaks=new Set([0,northBundRoadLength,...northBundKnots]);
  for(let s=4;s<northBundRoadLength;s+=4)breaks.add(s);
  for(const [lo,hi] of survey.drivewayOpenings){breaks.add(lo);breaks.add(hi);}
  for(const [s,w,k] of survey.crossings)for(const side of [-1,1]){
    const edge=s+k*roadside(s,side);
    breaks.add(edge-w/2);breaks.add(edge+w/2);
  }
  const arcs=[...breaks].sort((a,b)=>a-b);
  for(let i=1;i<arcs.length;i++) {
    const a=arcs[i-1],b=arcs[i];
    if (b-a<.001)continue;
    const m=(a+b)/2, A=eastDamingSection(a),B=eastDamingSection(b), p=parts(m);
    patch(p.road,a,b,A.left,A.right,B.left,B.right,.058,WHITE);
    for (const side of [-1,1]) {
      if (survey.junctions.some(([s],j)=>j!==1 && Math.abs(s-m)<(j===2?23:8.5)))continue;
      const u=side===1?A.right:A.left,v=side===1?B.right:B.left;
      const opening=survey.drivewayOpenings.some(([lo,hi,d])=>d===side && lo<m && m<hi);
      const ramp=survey.crossings.some(([s,w,k])=>Math.abs(m-s-k*roadside(s,side))<w/2);
      const curbHeight=opening ? .082 : .227, far=side*(side<0?2.55:2.8);
      if (!ramp) {
        p.solid.quad(at(a,u,.057),at(a,u,curbHeight),at(b,v,curbHeight),at(b,v,.057),colors.kerb);
        patch(p.solid,a,b,u,u+side*.29,v,v+side*.29,curbHeight,colors.kerb);
        patch(p.solid,a,b,u+side*.29,u+far,v+side*.29,v+far,curbHeight,colors.paving);
        if (!opening && b-a>2)patch(p.solid,m,m+.025,(u+v)/2+side*.29,(u+v)/2+far,(u+v)/2+side*.29,(u+v)/2+far,.229,colors.joint);
      } else {
        patch(p.solid,a,b,u+side*1.32,u+far,v+side*1.32,v+far,.231,colors.paving);
      }
      // Feather the outer edge into the flatter plaza and river park.
      // At several crossings the old edge ended over the lower ground
      // mesh, leaving a 33 cm step behind the tactile paving.
      if(!opening){
        const top=ramp ? .231 : curbHeight;
        p.solid.quad(at(a,u+far,top),at(b,v+far,top),
          at(b,v+far+side*1.28,.148),at(a,u+far+side*1.28,.148),colors.paving);
      }
    }
  }
}

function stopsAndPlates(parts,atlas) {
  for(const [s,side,name] of survey.busStops){
    const u=roadside(s,side)+side*1.18,p=parts(s);
    box(p.solid,s,u,.22,.14,.16,2.74,colors.steel);
    box(p.solid,s,u,1.15,.10,.52,.92,colors.mist);
    for(let i=0;i<3;i++) box(p.solid,s-.055,u,1.27+i*.19,.022,.39,.035,colors.steel);
    plate(p.signs,s,u,2.34,1.36,.43,atlas.rows.indexOf(name),atlas.rows.length);
  }
  for (const [i,[s]] of survey.junctions.entries()) {
    if(i===1)continue;
    const ss=s+(i===0?22:i===6?-20:15),u=roadside(ss,i===6?-1:1)+(i===6?-1.22:1.22);
    box(parts(ss).solid,ss,u,.19,.115,.115,2.95,colors.steel);
    plate(parts(ss).signs,ss,u,2.58,1.46,.42,i,atlas.rows.length);
  }
}

function lampPoolMaterial() {
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`varying vec2 pool; void main(){pool=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 pool; void main(){
      float light=max(0.,1.-dot(pool,pool));
      gl_FragColor=vec4(vec3(.095,.080,.057),light*light*.32);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
}

export function buildNorthBundStreets(root,asphalt,fixtures,maps,lighting) {
  const group=new T.Group();group.name='东大名路 · 旅顺路至海门路';
  const chunks=new Map(), parts=s=>{
    const key=Math.floor(s/216);
    if (!chunks.has(key))chunks.set(key,{road:new Batch(),solid:new Batch(),paint:new Batch(),signs:new Batch(),pools:new Batch()});
    return chunks.get(key);
  };
  const atlas=signAtlas();
  streetBed(parts);markings(parts);flowerRail(parts);stopsAndPlates(parts,atlas);
  for(const {s,u,side,kind} of (lighting?.bindSurface ? [] : fixtures)) {
    if(kind==='north-pedestrian') continue;
    const p=parts(s).pools, center=u-side*4.1, rx=6.3,rz=12.4;
    p.quad(at(s-rz,center-rx,.094),at(s+rz,center-rx,.094),at(s+rz,center+rx,.094),at(s-rz,center+rx,.094),WHITE);
  }
  const solid=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const sunnyLeaves = {value:true};
  solid.onBeforeCompile = shader => {
    shader.uniforms.sunnyLeaves = sunnyLeaves;
    shader.vertexShader = 'uniform bool sunnyLeaves;\n' + shader.vertexShader.replace('#include <color_vertex>', `
      #include <color_vertex>
      if (sunnyLeaves && uv.x == -4096.) {
        vColor.rgb *= mix(vec3(.86,1.28,.89), vec3(1.75,1.98,.96), uv.y);
      }
    `);
  };
  const paint=roadPaintMaterial();
  const signs=new T.MeshLambertMaterial({map:atlas.map,side:T.DoubleSide});
  lighting?.bindSurface?.(paint);
  const pool=lampPoolMaterial();
  const crown=canopyMaterial(maps.canopy.map,false,true);
  const bark=new T.MeshLambertMaterial({vertexColors:true,color:0x736756,side:T.DoubleSide});
  const treeBuckets=new Map();
  for (const tree of survey.trees) {
    const key=Math.floor(tree[0]/216);
    if (!treeBuckets.has(key))treeBuckets.set(key,[]);
    treeBuckets.get(key).push(tree);
  }
  for (const trees of treeBuckets.values()) {
    const row=makeCanopies(trees,crown,maps.trunk,bark);
    row.name='东大名路行道树与树下照明';
    group.add(row);
  }
  for(const p of chunks.values()) {
    const surface=walkSurface(meshInto(group,p.road,asphalt),'asphalt');
    if(surface)surface.receiveShadow=true;
    const kerb=walkSurface(meshInto(group,p.solid,solid));
    if(kerb)kerb.castShadow=kerb.receiveShadow=true;
    const stripes=meshInto(group,p.paint,paint);
    if(stripes)stripes.receiveShadow=true;
    meshInto(group,p.signs,signs);
    const glow=meshInto(group,p.pools,pool);
    if(glow)glow.renderOrder=1;
  }
  group.userData.roadLength=northBundRoadLength;
  root.add(group);
  return {setNight(night) {
    sunnyLeaves.value = !night;
    pool.visible=night;
    crown.userData.setNight(night);
    bark.color.setHex(night ? 0x736756 : 0xbeb5a0);
    bark.emissive.setHex(night?0x282c17:0);
    signs.emissive.setHex(night?0x32342d:0);
    solid.emissive.setHex(night?0x10110f:0);
  },dispose() {
    atlas.map.dispose();for(const m of [solid,paint,signs,pool,crown,bark])m.dispose();
  }};
}
