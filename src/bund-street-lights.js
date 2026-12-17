import {signalGLSL,signalSeconds} from './traffic-signal-phases.js';
import * as T from 'three';
import { northBundStreetOwnsLight } from './north-bund-road.js';
import { buildHuangpuRoad, hotelStreetLights } from './huangpu-road.js';
import {surfacesChanged} from './walk-surfaces.js';
import { buildNorthBundPark } from './north-bund-park.js';
import { buildNorthBundStreets, northBundLightPositions } from './north-bund-streets.js';
import { Batch, linear, meshInto } from './city-geometry.js';
import { bundFootprint, bundRoadSurveys } from './bund-road-survey.js';
import truss from './waibaidu-bridge-layout.json' with { type: 'json' };

const installed = new WeakMap();
const layouts = new WeakMap();
const steel = linear('#393d3f'), topSteel = linear('#484b4c'), trim = linear('#696e6d');
const housing = linear('#24282b'), recess = linear('#1e2225'), bridgeSteel = linear('#676f72');
const warm = linear('#ffe2bb'), bridgeAmber = linear('#ffcb89');
const signalColors = ['#f54840','#ffbb34','#47e2a1','#f74648','#4ce6a9',
  '#f54840','#ffbb34','#47e2a1'].map(linear);

export function isBundLightPosition(network,x,z) {
  if (northBundStreetOwnsLight(x,z)) return true;
  const area = bundFootprint(network);
  if (!area || area.distanceFromBounds(x,z)>0) return false;
  if (area.contains(x,z,3.5)) return true;
  // The Yan'an side-facing signal is mapped outside the main road footprint.
  return layOut(network).some(o=>o.kind==='side-signal' && Math.hypot(o.p.x-x,o.p.z-z)<2.5);
}

function outerEdge(road,s,side) {
  const [left,right] = road.roadEdges(s), paired = road.parallelSection(s);
  return side < 0 ? Math.min(left,paired?.left ?? left) : Math.max(right,paired?.right ?? right);
}

// Signed corners are surveyed in each road's own station/offset coordinates. Use the
// corresponding side of a skew crossing rather than projecting both ends onto its centre.
function endCorners(mark,side) {
  return [...mark.corners].sort((a,b) => side*(b[1]-a[1])).slice(0,2);
}

function layOut(network) {
  if (layouts.has(network)) return layouts.get(network);
  const fixtures = [];
  for (const [id,survey] of bundRoadSurveys) {
    const road = network.roads.get(id);
    if (!road) continue;
    const [from,to] = survey.range;
    const span = road.data.trussDeck?.span;
    const openings = road.data.carriageway?.sideOpenings ?? [];
    const roadside = [];
    const phaseByJunction = new Map();
    function add(kind,s,side,junction,offset) {
      const u = offset ?? outerEdge(road,s,side)+side*.91;
      const p = road.at(s,u);
      const fixture = {kind,s,u,side,junction,p,road,phase:phaseByJunction.get(junction) ?? 0};
      roadside.push(fixture);
      fixtures.push(fixture);
      return fixture;
    }
    for (const junction of survey.junctions) {
      if (!junction.signals) continue;
      const crossings = survey.crosswalks.filter(m=>m.junction===junction.id && m.axis==='across');
      // Neighbouring junctions have different phases. Opposing heads on the same street
      // share a phase and both change to red before the pedestrian green appears.
      phaseByJunction.set(junction.id,Math.round(junction.s/10)%49);
      for (const side of [-1,1]) {
        const boundaries = crossings.flatMap(c => endCorners(c,side).map(p=>p[0]));
        const stop = side<0 ? Math.min(junction.s-7,...boundaries)-1.1 :
          Math.max(junction.s+7,...boundaries)+1.1;
        let s = T.MathUtils.clamp(stop,from+.6,to-.6);
        // A side-street mouth must remain clear. The beam can overhang traffic; the
        // pole stands at the solid corner instead of the centreline OSM signal node.
        const opening = openings.find(([lo,hi,d]) => s>lo && s<hi && (!d || d===side));
        if (opening) {
          const before=opening[0]-.65, after=opening[1]+.65;
          s=side<0 ? (before>=from ? before : after) : (after<=to ? after : before);
        }
        add('signal',s,side,junction.id);
      }
      for (const crosswalk of crossings) {
        for (const side of [-1,1]) {
          const corners = endCorners(crosswalk,side);
          const stations = corners.map(p=>p[0]);
          const toward = (stations[0]+stations[1])/2 < junction.s ? -1 : 1;
          const s = toward < 0 ? Math.min(...stations)-.43 : Math.max(...stations)+.43;
          const u = outerEdge(road,s,side)+side*.77;
          const closest = roadside.find(o=>o.kind==='signal' && o.junction===junction.id &&
            o.side===side && Math.abs(o.s-s)<1.8);
          const fullColumn = junction.name.includes('南京');
          if (closest && !fullColumn) closest.pedestrian=true;
          else if (!roadside.some(o=>o.kind==='pedestrian' && o.side===side && Math.abs(o.s-s)<.9))
            add('pedestrian',s,side,junction.id,u).fullColumn=fullColumn;
        }
      }
      // OSM 4676163093 locates the actual signal standard on the divided Yan'an
      // approach; it faces the cars arriving from the west, across the Bund axis.
      if (junction.name.includes('延安')) add('side-signal',722.5,1,junction.id,26.9);
    }
    for (const side of [-1,1]) {
      // OSM maps the stop lines here but does not inventory the individual street
      // lamps. Between documented corners, retain the established 34 m street rhythm.
      for (let s=from+(side<0?13:18); s<to-6; s+=34) {
        if (span && s>=span[0]-4 && s<=span[1]+4) continue;
        if (openings.some(([a,b,d])=>s>=a-.9 && s<=b+.9 && (!d||d===side))) continue;
        if (survey.junctions.some(j=>Math.abs(j.s-s)<10)) continue;
        if (survey.crosswalks.some(c=>c.corners.some(([cs,u])=>Math.sign(u)===side && Math.abs(s-cs)<3))) continue;
        if (roadside.some(o=>o.side===side && Math.abs(o.s-s)<12.5)) continue;
        add('street',s,side);
      }
    }
    if (span) for (const [half,panel] of truss.laneControlPortals) {
      const mid=(span[0]+span[1])/2, axis=road.at(mid);
      const start=half===0 ? -truss.spanLength-truss.bearingGap/2 : truss.bearingGap/2;
      const s=mid+start+panel*truss.spanLength/(truss.topChordHeights.length-1);
      const beamY=truss.bottomChordY+truss.topChordHeights[panel]-truss.portalBeamDepth;
      const p={...axis,x:axis.x+axis.tx*(s-mid),z:axis.z+axis.tz*(s-mid)};
      fixtures.push({kind:'bridge',s,p,road,beamY});
    }
  }
  layouts.set(network,fixtures);
  return fixtures;
}

function frame(p) {
  return (u,y,v) => [p.x-p.tz*u+p.tx*v, p.y+y, p.z+p.tx*u+p.tz*v];
}

function box(batch,at,x,y,z,w,h,d,color) {
  const a=at(x-w/2,y,z-d/2), b=at(x+w/2,y,z-d/2), c=at(x+w/2,y,z+d/2), e=at(x-w/2,y,z+d/2);
  const A=at(x-w/2,y+h,z-d/2), B=at(x+w/2,y+h,z-d/2), C=at(x+w/2,y+h,z+d/2), E=at(x-w/2,y+h,z+d/2);
  batch.quad(b,B,A,a,color); batch.quad(c,C,B,b,color); batch.quad(e,E,C,c,color);
  batch.quad(a,A,E,e,color); batch.quad(A,B,C,E,color); batch.quad(e,c,b,a,color);
}

function tube(batch,a,b,r0,r1,color,sides=8) {
  const delta = new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)).normalize();
  const normal = new T.Vector3().crossVectors(delta,Math.abs(delta.y)>.9 ?
    new T.Vector3(1,0,0) : new T.Vector3(0,1,0)).normalize();
  const binormal = new T.Vector3().crossVectors(delta,normal);
  const point = (p,r,t) => [
    p[0]+r*(Math.cos(t)*normal.x+Math.sin(t)*binormal.x),
    p[1]+r*(Math.cos(t)*normal.y+Math.sin(t)*binormal.y),
    p[2]+r*(Math.cos(t)*normal.z+Math.sin(t)*binormal.z),
  ];
  for (let i=0;i<sides;i++) {
    const t0=i*2*Math.PI/sides, t1=(i+1)*2*Math.PI/sides;
    batch.quad(point(a,r0,t0),point(a,r0,t1),point(b,r1,t1),point(b,r1,t0),color);
  }
}

function roadLight(parts,o,registrations,lighting) {
  const {solid,glass}=parts,{side,p}=o;
  const at=frame(p), inward=-side;
  // Shanghai Huangpu's Nanjing Road photographs show a matte dark standard carrying
  // a separate curved lighting arm, with a narrow cap extending above its head.
  box(solid,at,0,.035,0,.38,.11,.38,trim);
  tube(solid,at(0,.10,0),at(0,.34,0),.178,.16,steel);
  tube(solid,at(0,.34,0),at(0,5.7,0),.145,.112,steel);
  tube(solid,at(0,5.7,0),at(0,8.69,0),.109,.069,steel);
  box(solid,at,inward*.147,.62,0,.012,.59,.125,topSteel);
  for (const [a,b,c,d,r] of [[0,7.38,.30,7.47,.073],[.30,7.47,.74,7.81,.069],
    [.74,7.81,1.21,8.00,.060],[1.21,8,1.65,8.075,.052]]) {
    tube(solid,at(inward*a,b,0),at(inward*c,d,0),r,r*.86,topSteel);
  }
  box(solid,at,inward*1.91,7.99,0,.68,.102,.295,topSteel);
  box(glass,at,inward*1.92,7.978,0,.51,.015,.218,warm);
  const tip=at(inward*1.92,7.96,0);
  if (lighting) registrations.push(lighting.add(null,...tip,0xffe3c0,305,false,roadOptic(o,7.96,15,2)));
}

function roadOptic({p,side},height,width,tier) {
  return {surfaceY:p.y,ux:p.tz*side,uz:-p.tx*side,height,width,tier};
}

const civicMast=linear('#7a8180'), armFinish=linear('#939b99'), northLamp=linear('#fff0d5');
function northRoadLight(parts,o,registrations,lighting) {
  const at=frame(o.p), inward=-o.side, b=parts.solid;
  box(b,at,0,.14,0,.39,.12,.39,topSteel);
  tube(b,at(0,.26,0),at(0,1.03,0),.162,.145,civicMast);
  tube(b,at(0,1.03,0),at(0,8.66,0),.145,.065,civicMast);
  box(b,at,inward*.143,.57,0,.018,.48,.15,trim);
  tube(b,at(0,8.22,0),at(inward*.78,8.73,0),.078,.058,armFinish);
  tube(b,at(inward*.78,8.73,0),at(inward*2.23,8.83,0),.058,.046,armFinish);
  box(b,at,inward*2.45,8.76,0,.77,.095,.32,steel);
  box(parts.glass,at,inward*2.46,8.751,0,.61,.015,.235,northLamp);
  const tip=at(inward*2.46,8.73,0);
  if(lighting)registrations.push(lighting.add(null,...tip,0xffe7c6,336,false,roadOptic(o,8.73,15,2)));
}

function lens(parts,at,cx,cy,r,slot,phase) {
  const before=parts.lenses.p.length;
  for (let j=0;j<14;j++) {
    const a=j*Math.PI/7, b=(j+1)*Math.PI/7;
    parts.lenses.tri(at(cx,cy,0),at(cx+r*Math.cos(a),cy+r*Math.sin(a),0),
      at(cx+r*Math.cos(b),cy+r*Math.sin(b),0),signalColors[slot]);
  }
  for (let i=before;i<parts.lenses.p.length;i+=3) parts.phases.push(slot,phase);
}

// Coordinates for optical faces: X runs across the face, Y is height, Z points
// towards the driver/pedestrian. The same signal housing can face any approach.
function trafficHead(parts,at,phase,crossStreet=false) {
  const {solid}=parts;
  box(solid,at,0,-.69,-.155,.55,1.38,.30,housing);
  const front=(x,y,z)=>at(x,y,z+.006);
  for (let i=0;i<3;i++) {
    const y=(1-i)*.415;
    lens(parts,front,0,y,.20,crossStreet?i+5:i,phase);
    for (let k=0;k<8;k++) {
      const a=(k/8*1.18-.09)*Math.PI,b=((k+1)/8*1.18-.09)*Math.PI;
      const v=(a,reach)=>at(.225*Math.cos(a),y+.225*Math.sin(a),reach);
      solid.quad(v(a,-.003),v(b,-.003),v(b,.18),v(a,.18),recess);
    }
  }
}

function pedestrianHead(parts,o,ownPole) {
  const {solid}=parts,{p,side}=o;
  const at=frame(p);
  const face=(x,y,z)=>at(-side*(.155+z),y,side*x);
  if (ownPole) {
    if (o.fullColumn) {
      box(solid,at,0,.07,0,.33,2.82,.34,housing);
      box(solid,at,0,.02,0,.44,.10,.44,trim);
      const before=parts.lenses.p.length;
      parts.lenses.quad(face(-.058,.85,.017),face(.058,.85,.017),
        face(.058,2.28,.017),face(-.058,2.28,.017),signalColors[3]);
      for (let i=before;i<parts.lenses.p.length;i+=3) parts.phases.push(8,o.phase);
    } else {
      tube(solid,at(0,.08,0),at(0,2.93,0),.081,.052,steel);
    }
  }
  box(solid,face,0,2.51,.015,.34,.67,.26,housing);
  const ledFace=(x,y,z)=>face(x,y,z+.15);
  for (const [slot,height] of [[3,3.00],[4,2.70]]) {
    lens(parts,ledFace,0,height+.049,.026,slot,o.phase);
    const before=parts.lenses.p.length;
    const lines=slot===3 ? [[0,.016,0,-.043],[-.012,-.006,-.031,-.052],[.012,-.006,.034,-.053],
      [0,-.039,-.018,-.106],[0,-.039,.018,-.106]] :
      [[.004,.015,-.014,-.041],[-.004,0,-.048,-.022],[.005,0,.040,-.028],
       [-.012,-.037,-.049,-.099],[-.012,-.037,.043,-.090]];
    for (const [x,y,xx,yy] of lines) {
      const l=Math.hypot(xx-x,yy-y), dx=-(yy-y)*.008/l,dy=(xx-x)*.008/l;
      parts.lenses.quad(ledFace(x+dx,height+y+dy,.002),ledFace(xx+dx,height+yy+dy,.002),
        ledFace(xx-dx,height+yy-dy,.002),ledFace(x-dx,height+y-dy,.002),signalColors[slot]);
    }
    for (let i=before;i<parts.lenses.p.length;i+=3) parts.phases.push(slot,o.phase);
  }
}

function signalPole(parts,o) {
  const at=frame(o.p), inward=-o.side;
  const reach=4.28;
  tube(parts.solid,at(0,6.58,0),at(inward*reach,6.58,0),.096,.066,steel);
  tube(parts.solid,at(0,6.05,0),at(inward*1.26,6.55,0),.056,.040,topSteel);
  const head=(x,y,z)=>at(inward*reach+x,6.42+y,-o.side*(.14+z));
  trafficHead(parts,head,o.phase);
  if (o.pedestrian) pedestrianHead(parts,o,false);
}

function yananSignal(parts,o,registrations,lighting) {
  // Surveyed outer mast on the cross street. At this intersection two east-west
  // carriageways pass the meteorological tower on opposite sides.
  const at=frame(o.p);
  roadLight(parts,{...o,p:{...o.p,tx:o.p.tz,tz:-o.p.tx}},registrations,lighting);
  tube(parts.solid,at(0,5.91,0),at(0,5.95,-2.24),.080,.061,steel);
  trafficHead(parts,(x,y,z)=>at(.13+z,5.91+y,-2.24+x),o.phase,true);
}

// The real truss carries one row of blue lane-control panels at each end and
// at midspan. Both faces read the same game lane allocation in opposite directions.
function bridgeLights(parts,o,registrations,lighting) {
  const at=frame(o.p), span=o.road.data.trussDeck.span, mid=(span[0]+span[1])/2;
  const lanes=o.road.carriageway(mid), beamBase=o.beamY-o.p.y, y=beamBase-.14;
  for (const dir of [1,-1]) {
    const count=dir===1?lanes.forward:lanes.opposing;
    for (let n=0;n<count;n++) {
      const u=o.road.trafficLane(mid,dir<0,n);
      tube(parts.solid,at(u-.18,y-.13,0),at(u-.18,y+.31,0),.024,.024,bridgeSteel);
      tube(parts.solid,at(u+.18,y-.13,0),at(u+.18,y+.31,0),.024,.024,bridgeSteel);
      box(parts.solid,at,u,y-.91,0,.72,1.02,.14,housing);
      for (const view of [1,-1]) {
        const face=(x,h,depth=0)=>at(u+x,y-.40+h,view*(.073+depth));
        const panel=linear('#19477d');
        parts.signs.quad(face(-.33,-.47),face(.33,-.47),face(.33,.47),face(-.33,.47),panel);
        const line=(x,h,xx,hh,thick,color)=>{
          const d=Math.hypot(xx-x,hh-h), dx=-(hh-h)*thick/d, dy=(xx-x)*thick/d;
          parts.signs.quad(face(x+dx,h+dy,.004),face(xx+dx,hh+dy,.004),
            face(xx-dx,hh-dy,.004),face(x-dx,h-dy,.004),color);
        };
        for (const edge of [-.30,.30]) for (const h of [-.40,-.16,.08,.32])
          line(edge,h,edge,h+.113,.018,linear('#d7e5e7'));
        if (view===-dir) {
          const light=linear('#d7f6ec');
          line(0,-.265,0,.24,.031,light);
          line(-.14,.09,0,.26,.031,light); line(0,.26,.14,.09,.031,light);
        } else {
          line(-.175,-.20,.175,.20,.040,signalColors[0]);
          line(-.175,.20,.175,-.20,.040,signalColors[0]);
        }
      }
    }
  }
  for (const side of [-1,1]) {
    box(parts.solid,at,side*4.48,beamBase-.087,0,.48,.095,.22,bridgeSteel);
    box(parts.glass,at,side*4.48,beamBase-.102,0,.37,.018,.155,bridgeAmber);
    const tip=at(side*4.48,beamBase-.117,0);
    if(lighting) registrations.push(lighting.add(null,...tip,0xffd39a,238,false,roadOptic({p:o.p,side},beamBase-.117,11.2,1)));
  }
}

export function attachBundStreetLights(scene,network,lighting,night=false,asphalt,maps) {
  if (installed.has(scene)) return installed.get(scene);
  const group=new T.Group();
  group.name='外滩道路照明与信号';
  const structural=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  const glass=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const signs=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const lenses=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const time={value:0}, gain={value:1};
  lenses.onBeforeCompile=shader=>{
    shader.uniforms.bundSignalClock=time;
    shader.uniforms.bundSignalGain=gain;
    shader.vertexShader='attribute vec2 lampCycle; varying vec2 vLampCycle;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvLampCycle=lampCycle;');
    shader.fragmentShader='varying vec2 vLampCycle; uniform float bundSignalClock; uniform float bundSignalGain;\n'+signalGLSL+'\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float t=mod(bundSignalClock+vLampCycle.y,64.);
      float k=vLampCycle.x;
      bool walk=t>=39. && t<60.;
      float mainLamp=vehicleLamp(bundSignalClock,vLampCycle.y,2.);
      float sideLamp=vehicleLamp(bundSignalClock,vLampCycle.y,3.);
      bool on=(k<2.5 && abs(k-mainLamp)<.25) || (k>=2.5 && k<3.5 && !walk) ||
              (k>=3.5 && k<4.5 && walk) || (k>=4.5 && k<7.5 && abs(k-5.-sideLamp)<.25) || k>=7.5;
      if (k>=7.5 && walk) diffuseColor.rgb=vec3(.072,.790,.395);
      diffuseColor.rgb = on ? diffuseColor.rgb*bundSignalGain : vec3(.017,.021,.021);
    `);
  };
  const registrations=[];
  const north=asphalt ? northBundLightPositions() : [];
  const street=asphalt && buildNorthBundStreets(group,asphalt,north,maps,lighting);
  let park, isNight=night;
  const huangpu=asphalt && buildHuangpuRoad(group,asphalt,lighting);
  const hotels=asphalt ? hotelStreetLights() : [];
  const buckets=new Map(), fixtures=[...layOut(network),...north,...hotels];
  for (const o of fixtures) {
    const key=Math.floor(o.p.x/240)+','+Math.floor(o.p.z/240);
    if (!buckets.has(key)) buckets.set(key,{solid:new Batch(),glass:new Batch(),signs:new Batch(),lenses:new Batch(),phases:[]});
    const parts=buckets.get(key);
    if(o.kind==='hotel-street') {
      const at=frame(o.p),n=-o.side,b=parts.solid;
      tube(b,at(0,.06,0),at(0,6.46,0),.119,.065,steel);
      tube(b,at(0,6.39,0),at(n*1.55,6.43,0),.061,.038,steel);
      for(const along of [-.17,.17]){
        box(b,at,n*1.62,6.37,along,.48,.089,.20,housing);
        box(parts.glass,at,n*1.62,6.361,along,.39,.014,.135,warm);
      }
      if(lighting)registrations.push(lighting.add(null,...at(n*1.62,6.35,0),0xffdfae,210,false,roadOptic(o,6.35,7.6,1)));
    } else if(o.kind.startsWith('north-')) {
      if(o.kind==='north-pedestrian') pedestrianHead(parts,o,true);
      else {
        northRoadLight(parts,o,registrations,lighting);
        if(o.kind==='north-signal')signalPole(parts,o);
      }
    } else if (o.kind==='bridge') bridgeLights(parts,o,registrations,lighting);
    else if (o.kind==='side-signal') yananSignal(parts,o,registrations,lighting);
    else if (o.kind==='pedestrian') pedestrianHead(parts,o,true);
    else {
      roadLight(parts,o,registrations,lighting);
      if (o.kind==='signal') signalPole(parts,o);
    }
  }
  for (const parts of buckets.values()) {
    const solid=meshInto(group,parts.solid,structural);
    solid.castShadow=solid.receiveShadow=true;
    meshInto(group,parts.glass,glass);
    meshInto(group,parts.signs,signs);
    const signals=meshInto(group,parts.lenses,lenses);
    if (signals) {
      signals.geometry.setAttribute('lampCycle',new T.Float32BufferAttribute(parts.phases,2));
      signals.onBeforeRender=(_,scene)=>{time.value=signalSeconds(scene)%64;};
    }
  }
  group.userData.streetLightCounts=Object.fromEntries(['street','signal','side-signal','pedestrian','bridge']
    .map(kind=>[kind,fixtures.filter(f=>f.kind===kind).length]));
  scene.add(group);
  const record={group,update(p) {
    const near=Math.hypot(p.x+244,p.z+2570)<2300;
    if(near && asphalt && !park) {
      park=buildNorthBundPark(group,maps,lighting);park.setNight(isNight);
      surfacesChanged(group);
    }
    if(park && park.group.visible!==near){park.group.visible=near;surfacesChanged(group);}
  },setNight(value) {
    isNight=value;
    street?.setNight(value);
    park?.setNight(value);
    huangpu?.setNight(value);
    glass.color.setScalar(value?3.15:.77);
    signs.color.setScalar(value?1.89:.87);
    gain.value=value?3.4:1.10;
    structural.emissive.setHex(value?0x14191d:0);
  },dispose() {
    if (installed.get(scene)!==record) return;
    group.removeFromParent();
    street?.dispose();
    park?.dispose();
    huangpu?.dispose();
    for (const remove of registrations) remove?.();
    group.traverse(o=>{
      if(o.isInstancedMesh)o.dispose();
      if(o.geometry && !o.geometry.userData.sharedCanopy)o.geometry.dispose();
    });
    for (const material of [structural,glass,signs,lenses]) material.dispose();
    installed.delete(scene);
  }};
  installed.set(scene,record);
  record.setNight(night);
  return record;
}
