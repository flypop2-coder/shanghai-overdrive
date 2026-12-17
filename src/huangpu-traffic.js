// Huangpu centreline samples from the same Shanghai OSM extract as the water
// polygons. The two offset tracks and turning circles are a simulation of river
// traffic. Coordinates are metres east/south, ordered towards Wusongkou.
import {
  BufferGeometry, CatmullRomCurve3, DoubleSide, DynamicDrawUsage, Float32BufferAttribute,
  Group, Mesh, MeshStandardMaterial, ShaderMaterial, Vector3,
} from 'three';
import { huangpuBanks } from './huangpu-channel.js';
import { createBankSampler } from './shore-index.js';
import channel from './huangpu-channel.json' with {type:'json'};
import { acquireLandmark } from './landmark-model.js';
import { createDeckRegistry, setVesselFrame } from './vessel-decks.js';
import { installDeckFittings } from './vessel-layout.js';
import { createVesselPayload } from './vessel-payload.js';
import { mapAsset } from './course.js';
import { Batch, flat, linear } from './city-geometry.js';

// From upstream of Lupu through the Bund bend and past Yangpu Bridge.
// Right-hand traffic shares a single timetable so a faster model cannot
// pass through the preceding vessel; ships slow on the two outlying turns.
const centre = channel.axis.slice(81,129);
const bounds = centre.reduce(([l,t,r,b],[x,z])=>[Math.min(l,x),Math.min(t,z),Math.max(r,x),Math.max(b,z)],
  [Infinity,Infinity,-Infinity,-Infinity]);
export function nearHuangpuTraffic({x,z}) {
  return x>bounds[0]-3300 && x<bounds[2]+3300 && z>bounds[1]-3300 && z<bounds[3]+3300;
}
const trailLength = 145;
const trailRows = 32;
const bow = 19.5;
const beam = 10.9;
let route;

function makeRoute() {
  const lane = 76;
  const frames = centre.map(([x,z],i) => {
    const [ax,az]=centre[Math.max(0,i-1)], [bx,bz]=centre[Math.min(centre.length-1,i+1)];
    const len=Math.hypot(bx-ax,bz-az);
    return {x,z,dx:(bx-ax)/len,dz:(bz-az)/len};
  });
  const knots=[];
  function add(f, normal, along=0) {
    knots.push(new Vector3(f.x+along*f.dx-normal*f.dz,0,f.z+along*f.dz+normal*f.dx));
  }
  for (const f of frames) add(f,lane);
  for (let i=1;i<8;i++) add(frames.at(-1),lane*Math.cos(i*Math.PI/8),lane*Math.sin(i*Math.PI/8));
  for (const f of frames.slice().reverse()) add(f,-lane);
  for (let i=1;i<8;i++) add(frames[0],-lane*Math.cos(i*Math.PI/8),-lane*Math.sin(i*Math.PI/8));
  const curve=new CatmullRomCurve3(knots,true);
  curve.arcLengthDivisions=12000;
  const positions=curve.getSpacedPoints(8192);
  const count=positions.length-1, step=curve.getLength()/count;
  const arrival=new Float64Array(count+1), velocity=new Float32Array(count);
  const downstream=new Float32Array(count), bankClearance=new Float32Array(count);
  const bank=createBankSampler(huangpuBanks.map(line=>['huangpu',line]),160);

  for (let i=0;i<count;i++) {
    const p=positions[i],q=positions[i+1],prev=positions[(i-1+count)%count];
    bankClearance[i]=bank(p)?.distance ?? 160;
    const h1=Math.atan2(p.x-prev.x,p.z-prev.z), h2=Math.atan2(q.x-p.x,q.z-p.z);
    const bend=Math.abs(Math.atan2(Math.sin(h2-h1),Math.cos(h2-h1)))/step;
    // Slow down through the turns. The period integral gives a continuous
    // position even when a tab resumes or the camera changes scenes.
    velocity[i]=3.95-Math.min(1.25,Math.max(0,bend-.003)*90);
    arrival[i+1]=arrival[i]+step/velocity[i];
    let best=Infinity;
    for (const f of frames) {
      const d=(p.x-f.x)**2+(p.z-f.z)**2;
      if (d<best) {
        best=d;
        downstream[i]=Math.cos(h2)*f.dz+Math.sin(h2)*f.dx;
      }
    }
  }
  return {positions,count,step,arrival,velocity,downstream,bankClearance,period:arrival[count]};
}

function station(t,r) {
  t=((t%r.period)+r.period)%r.period;
  let lo=0,hi=r.count;
  while (hi-lo>1) {
    const m=(lo+hi)>>1;
    if (t>=r.arrival[m]) lo=m; else hi=m;
  }
  return lo+(t-r.arrival[lo])*r.velocity[lo]/r.step;
}
function at(s,r,out) {
  const k=Math.floor(s),i=((k%r.count)+r.count)%r.count,f=s-k;
  const a=r.positions[i],b=r.positions[i+1];
  const prev=r.positions[(i+r.count-1)%r.count],next=r.positions[(i+2)%r.count];
  const dx=(1-f)*(b.x-prev.x)+f*(next.x-a.x), dz=(1-f)*(b.z-prev.z)+f*(next.z-a.z);
  const len=Math.hypot(dx,dz);
  out.x=a.x+f*(b.x-a.x);out.z=a.z+f*(b.z-a.z);out.dx=dx/len;out.dz=dz/len;
  out.speed=r.velocity[i];out.flow=r.downstream[i];
  out.clearance=Math.min(r.bankClearance[i],r.bankClearance[(i+1)%r.count])-r.step;
}

// 41.51 m × 10.9 m, modelled after the proportions and smoked-glass silhouette
// of Shanghai's electric sightseeing launches. Municipal specification and photo:
// https://www.gzw.sh.gov.cn/shgzw_zxzx_gqdt/20230907/07b26612b9034e02a894178deace9a47.html
function buildLaunch() {
  const metal=new Batch(),glass=new Batch(),windows=new Batch();
  const bronze=linear(0x807969), dark=linear(0x3e413f), rubber=linear(0x242829);
  const cream=linear(0xd3d1bb), roof=linear(0xaaa99d), rail=linear(0xb9b7aa);
  const tint=linear(0x3d5864), lounge=linear(0x536068);
  // Half beams and sheer along the length; the bow is forward (+Z).
  const hull=[[-20.75,3.8,1.7],[-19,4.9,1.8],[-14,5.37,1.85],[-5,beam/2,1.87],
    [7,5.38,1.92],[13,4.57,2.02],[17.7,2.65,2.3],[20.76,.10,2.53]];
  const halfDeck=hull.map(([z,w,h])=>[w,h,z]);
  const sheer=halfDeck.concat(halfDeck.slice().reverse().map(([x,y,z])=>[-x,y,z]));
  function wallLoop(batch,one,two,col) {
    for(let i=0;i<one.length;i++) {
      const j=(i+1)%one.length;
      batch.quad(one[i],one[j],two[j],two[i],col);
    }
  }
  const under=sheer.map(([x,y,z])=>[x*.80,-1.25,z*.94]);
  const belt=sheer.map(([x,y,z])=>[x*.988,.45,z*.991]);
  wallLoop(metal,under,belt,dark);
  wallLoop(metal,belt,sheer,bronze);
  wallLoop(metal,sheer.map(([x,y,z])=>[x*1.003,y-.26,z]),sheer,rubber);
  for(let i=1;i<halfDeck.length;i++) {
    const a=halfDeck[i-1],b=halfDeck[i];
    metal.quad(a,[-a[0],a[1],a[2]],[-b[0],b[1],b[2]],b,roof);
  }

  // Multi-faceted glazed saloons with raked ends, staggered decks and
  // continuous mullions. Narrow caps read as sunshades at road level.
  function deckRing(back,front,width,y) {
    return [[width*.78,y,back],[width,y,back+2.3],[width,y,front-3],
      [width*.70,y,front],[-width*.70,y,front],[-width,y,front-3],
      [-width,y,back+2.3],[-width*.78,y,back]];
  }
  function cabin(back,front,width,bottom,top,inset,occupied) {
    const s=deckRing(back,front,width,bottom);
    const t=deckRing(back+.8,front-inset,width-.32,top);
    const lerp=(a,b,k)=>a.map((v,i)=>v+k*(b[i]-v));
    for(let i=0;i<s.length;i++) {
      const j=(i+1)%s.length,n=Math.ceil(Math.hypot(s[j][0]-s[i][0],s[j][2]-s[i][2])/2.7);
      for(let k=0;k<n;k++) {
        const a=k/n,b=(k+.94)/n,c=(k+1)/n;
        const lit=occupied && (i===1 || i===5) && k>1 && k<n*.6;
        // Small variation between adjacent angled glazing panels, tied to the
        // cabin layout. The pane remains opaque enough to carry sky reflections.
        const pane=lit?lounge:tint.map(v=>v*(.92+.1*Math.cos((k+2*i)*.86)));
        (lit?windows:glass).quad(lerp(s[i],s[j],a),lerp(s[i],s[j],b),lerp(t[i],t[j],b),lerp(t[i],t[j],a),pane);
        metal.quad(lerp(s[i],s[j],b),lerp(s[i],s[j],c),lerp(t[i],t[j],c),lerp(t[i],t[j],b),dark);
      }
    }
    const edge=t.map(([x,y,z])=>[x*1.04,y+.15,z*1.025]);
    wallLoop(metal,t,edge,cream);
    flat(metal,edge.map(([x,,z])=>[x,z]),top+.15,roof);
  }
  cabin(-17.7,15,4.93,1.79,4.05,3.05,true);
  cabin(-14.3,11.1,4.64,4.12,6.42,3.5,true);
  cabin(-13.4,6.8,4.20,6.53,8.25,2.25,false);
  // Angled support at the aft saloon, low rails on the open bow and stern.
  for(const side of [-1,1]) {
    metal.quad([side*4.92,1.9,-17.1],[side*4.91,1.9,-13.7],[side*4.1,7.7,-8.7],[side*4.1,7.9,-10.2],cream);
    for(const [start,end,width] of [[-20.1,-17.75,3.8],[12.6,18,2.16]]) {
      const x=side*width;
      metal.quad([x,2.82,start],[x,2.82,end],[x,2.91,end],[x,2.91,start],rail);
      for(let z=start;z<=end;z+=1.7) metal.quad([x,1.8,z],[x,1.8,z+.09],[x,2.82,z+.09],[x,2.82,z],rail);
    }
  }
  const rescue=linear(0xb55c3c);
  for(const sign of [-1,1]) {
    // Two life rings on the boarding deck, at their real handrail height.
    for (const centreZ of [11.3,12.4]) {
      const point=(a,r)=>[4.98*sign,2.70+r*Math.cos(a),centreZ+r*Math.sin(a)];
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6,b=(i+1)*Math.PI/6;
        metal.quad(point(a,.33),point(b,.33),point(b,.22),point(a,.22),i%3?rescue:cream);
      }
    }
    const x=4.69*sign;
    metal.quad([x,4.11,-14],[x,4.11,-10.8],[x,6.64,-8.3],[x,6.64,-10.85],cream);
  }
  const mast=[[-.13,8.38,-4.05],[.13,8.38,-4.05],[.13,8.38,-3.8],[-.13,8.38,-3.8]];
  wallLoop(metal,mast,mast.map(([x,,z])=>[x,10.35,z]),dark);
  const hullMat=new MeshStandardMaterial({vertexColors:true,roughness:.55,metalness:.22,side:DoubleSide});
  const glassMat=new MeshStandardMaterial({vertexColors:true,roughness:.26,metalness:.48,side:DoubleSide});
  const loungeMat=glassMat.clone();
  loungeMat.emissive.setHex(0xebaf72);
  loungeMat.emissiveIntensity=0;
  const model=new Group();
  model.add(metal.mesh(hullMat),glass.mesh(glassMat),windows.mesh(loungeMat));
  return {model,loungeMat};
}

export function makeWake(length=41.51) {
  const scale=length/41.51;
  const geometry=new BufferGeometry(),p=new Float32Array((trailRows+1)*6),uv=[],index=[];
  for(let i=0;i<=trailRows;i++) {
    const along=i*trailLength/trailRows, width=2.0+along*.34;
    uv.push(along,-width,along,width);
    if(i<trailRows) {const j=2*i;index.push(j,j+2,j+1,j+1,j+2,j+3);}
  }
  geometry.setAttribute('position',new Float32BufferAttribute(p,3).setUsage(DynamicDrawUsage));
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geometry.setIndex(index);
  const mat=new ShaderMaterial({
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,polygonOffset:true,polygonOffsetFactor:-1,
    uniforms:{clock:{value:0},night:{value:0},speed:{value:1}},
    vertexShader:`varying vec2 wake;
      void main(){wake=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 wake;
      uniform float clock, night, speed;
      void main(){
        float s=wake.x,w=abs(wake.y),u=wake.y;
        float end=1.-smoothstep(86.,145.,s);
        // Divergent crests spread out from the bow; the narrow aerated
        // propeller trail begins at the stern, 40 m behind it.
        float front=smoothstep(.3,7.,s);
        float along=s+1.0*sin(u*.31-clock*.7)+.62*sin(.51*u+.23*s+clock*.91);
        float edge=.326*along-w;
        float envelope=smoothstep(-.9,1.2,edge)*(1.-smoothstep(1.5,12.+s*.13,edge));
        float width=max(.32,fwidth(edge));
        // Rotate the crests into the V: reflected light breaks into oblique
        // scallops while the edge of the group still follows the Kelvin angle.
        float ripple=.5+.5*cos(.31*along+1.12*edge+.013*edge*edge+.46*sin(.19*u+clock*.5));
        float grouping=.68+.32*sin(.116*along-.22*u+.61*sin(clock*.41+.18*u));
        ripple=mix(ripple,.43,smoothstep(.4,1.6,width));
        float crest=envelope*(.10+.90*ripple*ripple)*grouping*front;
        float stern=smoothstep(36.,45.,s);
        float stemWidth=1.05+.048*max(0.,s-40.);
        float jet=exp(-abs(w-stemWidth*.64)/stemWidth)*stern;
        float broken=.66+.20*sin(s*.38-clock*1.65+u*.92)+.13*sin(s*.81-clock*1.13-u*.53);
        float alpha=end*(.31*crest + .30*jet*broken)*speed;
        gl_FragColor=vec4(mix(vec3(.32,.34,.295),vec3(.088,.124,.139),night),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new Mesh(geometry,mat);
  mesh.userData.excludeFromRiverReflection=true;
  mesh.name='船首散波与船尾尾流';
  mesh.userData.wakeScale=scale;
  mesh.frustumCulled=false;
  return mesh;
}

const ships = {
  launch: {name:'浦江游船',length:41.51},
  cruise: {name:'水晶公主观光船',length:59.98},
  yacht: {name:'三层豪华游艇',length:41.62},
  'cargo-bulk': {name:'内河干散货船',length:64,horn:[-21,6.2]},
  'cargo-container': {name:'内河集装箱船',length:65,horn:[-22,9.1]},
  'cargo-cement': {name:'散装水泥槽罐船',length:68,horn:[-25,8.6]},
  'cargo-pusher': {name:'推轮与砂石驳',length:85,horn:[-28,5.6]},
};

// Each point lies on the survey axis. The sign selects an upstream or downstream lane.
// Initial positions put traffic in view from the Bund, North Bund and the bridges.
const departures = [
  ['launch',105,1],['launch',115,-1],['cruise',108,-1],['yacht',111,1],
  ['cargo-bulk',103,-1],['cargo-container',114,1],['cargo-pusher',101,1],
  ['cargo-cement',117,-1],['cargo-container',119,1],['cargo-pusher',122,-1],
  ['cargo-bulk',125,1],['cargo-container',126,-1],['cargo-pusher',96,-1],
  ['cargo-bulk',93,1],['cargo-container',89,-1],['cargo-pusher',84,1],
];

function departureTime(r,axisIndex,direction) {
  const [x,z]=channel.axis[axisIndex];
  let best=Infinity, index=0;
  for(let i=0;i<r.count;i++){
    if(r.downstream[i]*direction<.85) continue;
    const p=r.positions[i],distance=(p.x-x)**2+(p.z-z)**2;
    if(distance<best){best=distance; index=i;}
  }
  return r.arrival[index];
}

export function createHuangpuTraffic(scene, loadModel = typeof document === 'undefined' ? null : acquireLandmark) {
  route??=makeRoute();
  const r=route;
  const fleet=new Group();fleet.name='黄浦江 · 过江船队';scene.add(fleet);
  const {model,loungeMat}=buildLaunch();
  const models=new Map();
  let night=false,closed=false;
  const boats=departures.map(([kind,axisIndex,direction],i)=>{
    const {length,name}=ships[kind];
    const launch=kind==='launch' ? (i===0 ? model : model.clone()) : new Group();
    launch.name=kind==='launch'?name+' '+(i+1):name;
    launch.userData.vesselType=kind;
    launch.userData.vesselLength=length;
    const wake=makeWake(length);fleet.add(launch,wake);
    const horn = ships[kind].horn ? {id:i,x:0,y:0,z:0,vx:0,vy:0,vz:0} : null;
    return {id:i,kind,launch,wake,horn,start:departureTime(r,axisIndex,direction),ready:kind==='launch' || !loadModel};
  });

  const decks=createDeckRegistry(boats);
  function equip(boat) {
    if(!boat.payload){
      boat.removeFittings=installDeckFittings(boat.launch,boat.kind);
      boat.payload=createVesselPayload(boat.launch,boat.kind,boat.id);
    }
  }

  function setLights(record){
    for(const [material,day] of record.lights) material.emissiveIntensity=night?day:.10*day;
  }
  function load(kind) {
    const cached=models.get(kind);
    if(cached && !(cached.retryAt && performance.now()>=cached.retryAt)) return;
    const record={lights:new Map()};
    models.set(kind,record);
    loadModel(mapAsset('assets/shanghai/vessels/'+kind+'.glb')).then(asset=>{
      if(closed){asset.release();return;}
      record.asset=asset;
      // Clone emissive materials once per ship class. Keep shared loader
      // materials pristine for a second race/scene loading the same model.
      const source=asset.original.clone(true),variants=new Map();
      function variant(mat) {
        if(!mat.emissive?.getHex()) return mat;
        if(!variants.has(mat)){
          const copy=mat.clone();
          variants.set(mat,copy);
          record.lights.set(copy,copy.emissiveIntensity);
        }
        return variants.get(mat);
      }
      source.traverse(o=>{
        if(o.isMesh) o.material=Array.isArray(o.material)?o.material.map(variant):variant(o.material);
      });
      setLights(record);
      for(const boat of boats) if(boat.kind===kind) {
        boat.launch.add(source.clone(true));
        boat.ready=true;
      }
    }).catch(()=>{record.retryAt=performance.now()+12000;});
  }

  const ship={},trail={},horns=[];
  return {
    decks,horns,
    // Sample without mutating the live ships, horns or wakes. Check the
    // nearest point along each hull, including the long articulated tow.
    crossingClear(seconds,x,z,clearance){
      const p={};
      for(const boat of boats){
        at(station(seconds+boat.start,r),r,p);
        const dx=x-p.x,dz=z-p.z;
        if(Math.abs(dx)>clearance+49||Math.abs(dz)>clearance+49)continue;
        const half=ships[boat.kind].length*.5;
        const t=Math.min(half,Math.max(-half,p.dx*dx+p.dz*dz));
        if((dx-p.dx*t)**2+(dz-p.dz*t)**2<clearance*clearance)return false;
      }
      return true;
    },
    update(seconds,tideLevel,currentScale,playerPosition) {
      const {x,z}=playerPosition;
      horns.length=0;
      fleet.visible=nearHuangpuTraffic(playerPosition);
      if(!fleet.visible) return;
      for(const boat of boats) {
        const {kind,launch,wake,start}=boat;
        const s=station(seconds+start,r);
        at(s,r,ship);
        const distance=Math.hypot(ship.x-x,ship.z-z,playerPosition.y??0);
        launch.position.set(ship.x,tideLevel,ship.z);
        launch.rotation.y=Math.atan2(ship.dx,ship.dz);
        setVesselFrame(boat,launch,seconds);
        launch.visible=distance<3200;
        if (boat.horn && boat.ready && launch.visible) {
          const [along,height]=ships[kind].horn, horn=boat.horn;
          const {frame,previous}=boat, dt=frame.seconds-previous.seconds;
          horn.x=ship.x+along*ship.dx; horn.y=tideLevel+height; horn.z=ship.z+along*ship.dz;
          if (dt>0 && dt<.5) {
            horn.vx=(horn.x-previous.x-along*previous.sin)/dt;
            horn.vy=(tideLevel-previous.y)/dt;
            horn.vz=(horn.z-previous.z-along*previous.cos)/dt;
          } else {
            horn.vx=ship.dx*ship.speed; horn.vy=0; horn.vz=ship.dz*ship.speed;
          }
          horns.push(horn);
        }
        if(distance<360 && boat.ready && typeof document!=='undefined') equip(boat);
        boat.payload?.setNear(distance<360);
        if (launch.visible && kind!=='launch' && loadModel) load(kind);
        wake.visible=distance<1800 && (kind==='launch' || (loadModel ? !!models.get(kind)?.asset : launch.children.length>0));
        if(!wake.visible) continue;
        const scale=wake.userData.wakeScale;
        wake.position.y=tideLevel+.024;
        const positions=wake.geometry.attributes.position;
        for(let i=0;i<=trailRows;i++) {
          const along=i*trailLength/trailRows;
          // Follow the curved track behind the bow. On the first row use
          // the actual ship heading so the wave stays attached to the stem.
          const point=i===0 ? ship : trail;
          if(i) at(s+(bow-along)*scale/r.step,r,trail);
          const ahead=(i ? along*.12*currentScale*point.flow : bow)*scale;
          const cx=point.x+point.dx*ahead,cz=point.z+point.dz*ahead;
          const width=Math.max(0,Math.min((2+along*.34)*scale, point.clearance-Math.abs(ahead)-2));
          positions.setXYZ(2*i,cx+point.dz*width,0,cz-point.dx*width);
          positions.setXYZ(2*i+1,cx-point.dz*width,0,cz+point.dx*width);
        }
        positions.needsUpdate=true;
        wake.material.uniforms.clock.value=seconds;
        wake.material.uniforms.speed.value=Math.min(1,(ship.speed-.48*currentScale*ship.flow)/3.95);
      }
    },
    setNight(value) {
      night=value;
      loungeMat.emissiveIntensity=value ? .23 : 0;
      for(const record of models.values()) setLights(record);
      for(const {wake} of boats) wake.material.uniforms.night.value=Number(value);
    },
    dispose() {
      closed=true;
      fleet.removeFromParent();
      for(const boat of boats){boat.removeFittings?.();boat.payload?.dispose();}
      for(const mesh of model.children){mesh.geometry?.dispose();mesh.material?.dispose();}
      for(const {wake} of boats){wake.geometry.dispose();wake.material.dispose();}
      for(const record of models.values()){
        for(const material of record.lights.keys()) material.dispose();
        record.asset?.release();
      }
    },
  };
}
