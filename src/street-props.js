import * as T from 'three';
import { GameModelLoader } from './game-model-loader.js';
import { spatialOutput, placeSound, disconnectSpatial } from './acoustic-output.js';
import { soundLineBlocked } from './acoustic-reflections.js';
import { soundSpeed } from './sound-propagation.js';

const folder='assets/street-props/';
export const streetWeapons=[
  {id:'pistol',name:'Colt M1911',category:'手枪',grip:'pistol',supportPoint:[.043,-.018,.016],tip:[0,.071,.190],interval:.31},
  {id:'rifle',name:'AK-47',category:'步枪',grip:'long',supportPoint:[.022,.091,.270],tip:[0,.116,.620],interval:.16},
  {id:'smg',name:'FN P90',category:'冲锋枪',grip:'long',supportPoint:[.018,.010,.118],tip:[0,.039,.299],interval:.105},
  {id:'machinegun',name:'MG 08/15',category:'机枪',grip:'long',supportPoint:[.029,.081,.260],tip:[0,.115,.755],interval:.145},
  {id:'launcher',name:'RPG-7',category:'火箭筒',grip:'launcher',supportPoint:[.028,.057,.190],tip:[0,.088,.516],interval:1.05},
  {id:'sniper',name:'AWP 风格',category:'狙击枪',grip:'long',supportPoint:[.020,.032,.255],tip:[0,.079,.834],interval:.82},
].map(item=>({...item,image:folder+item.id+'.webp'}));

const models=new Map();
function displayModel(id) {
  if (!models.has(id)) {
    const loading=new GameModelLoader().loadAsync(folder+id+'.glb').then(gltf=>gltf.scene)
      .catch(e=>{models.delete(id);throw e;});
    models.set(id,loading);
  }
  return models.get(id);
}

// Game sound design. Decaying filtered noise supplies the attack, with a low
// pitched body and a separate dissipating tail for the launcher effect.
const reports={
  pistol:[.21,205,2300,.020,.48], rifle:[.29,144,2580,.036,.58],
  smg:[.15,236,2050,.019,.40], machinegun:[.31,114,1900,.042,.54],
  sniper:[.49,119,2800,.048,.67], launcher:[.37,82,1050,.12,.51],
  burst:[.81,60,1460,.18,.80],
};
const samples=new WeakMap();
function effectBuffer(ctx,id) {
  let cache=samples.get(ctx);
  if (!cache) {cache=new Map();samples.set(ctx,cache);}
  if (cache.has(id)) return cache.get(id);
  const [duration,body,air,release]=reports[id], rate=ctx.sampleRate;
  const clip=ctx.createBuffer(1,Math.ceil(rate*duration),rate), data=clip.getChannelData(0);
  const soft=id==='launcher'||id==='burst';
  const grainRate=-Math.expm1(-2*Math.PI*air/rate), lowRate=-Math.expm1(-2*Math.PI*220/rate);
  const decay=seconds=>Math.exp(-1/(rate*seconds));
  const fadeIn=decay(soft?.011:.0027), pitchDecay=decay(.044);
  const grainDecay=decay(release/(1+1/.65)), toneDecay=decay(release/(1+1/.95)), tailDecay=decay(release*1.3);
  let attack=1,pitch=1,grainLevel=1,toneLevel=1,tailLevel=1;
  let seed=id.charCodeAt(0)*16877+id.length,low=0,grain=0,phase=0;
  for (let i=0;i<data.length;i++) {
    const t=i/rate;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const white=seed/2147483648-1;
    grain+=(white-grain)*grainRate;
    low+=(white-low)*lowRate;
    phase+=2*Math.PI*body*(.54+.65*pitch)/rate;
    const envelope=(1-attack)*Math.min(1,(duration-t)/.024);
    const tail=soft ? low*2.8*tailLevel : 0;
    data[i]=(.68*grain*grainLevel+.31*Math.sin(phase)*toneLevel)*envelope+
      tail*(1-attack)*Math.min(1,(duration-t)/.032);
    attack*=fadeIn;pitch*=pitchDecay;grainLevel*=grainDecay;toneLevel*=toneDecay;tailLevel*=tailDecay;
  }
  cache.set(id,clip);
  return clip;
}

function glowMap() {
  const size=48, rgba=new Uint8Array(size*size*4);
  for (let y=0;y<size;y++) for (let x=0;x<size;x++) {
    const d=Math.hypot(2*(x+.5)/size-1,2*(y+.5)/size-1);
    const i=4*(y*size+x);
    rgba[i]=rgba[i+1]=rgba[i+2]=255;
    rgba[i+3]=Math.round(255*Math.max(0,1-d*d)**3);
  }
  const texture=new T.DataTexture(rgba,size,size);
  texture.magFilter=texture.minFilter=T.LinearFilter;texture.needsUpdate=true;
  return texture;
}

export function createStreetProps({parent,hand,sound}) {
  const held=new T.Group(), fx=new T.Group();
  held.name='手持道具'; fx.name='街头道具特效'; hand.add(held);parent.add(fx);
  const map=glowMap(), voices=new Set();
  function sprite(color,additive) {
    const material=new T.SpriteMaterial({color,map,transparent:true,depthWrite:false,
      toneMapped:false,blending:additive ? T.AdditiveBlending : T.NormalBlending});
    const sprite=new T.Sprite(material);sprite.visible=false;fx.add(sprite);
    return sprite;
  }
  const flash=sprite(0xffcb77,true), comet=sprite(0xffa659,true);
  const puffs=Array.from({length:10},(_,i)=>sprite(i<4 ? 0xff9c38 : 0x555c63,i<4));
  const origin=new T.Vector3(), direction=new T.Vector3(), dest=new T.Vector3(), check=new T.Vector3();
  const flashWorld=new T.Vector3(), burstWorld=new T.Vector3();
  let item=null,model=null,disposed=false,listener=null,loadSerial=0,retry=0;
  let cooldown=0,flareLeft=0,flight=0,burstAge=1,flareSize=.24,kick=0;

  async function attachModel() {
    const serial=++loadSerial;
    try {
      const object=await displayModel(item.id);
      if (disposed || serial!==loadSerial) return;
      model=object.clone();held.add(model);
    } catch {
      if (serial===loadSerial && !disposed) retry=2;
    }
  }
  function equip(id) {
    const next=streetWeapons.find(w=>w.id===id) ?? null;
    if (item===next || disposed) return;
    ++loadSerial; retry=0; item=next;
    held.rotation.x=held.position.z=kick=0;
    if (model) {held.remove(model);model=null;}
    if (item) void attachModel();
  }
  function play(id,point) {
    if (!sound?.enabled || !sound.master || !listener?.right || sound.ctx?.state!=='running') return;
    const ctx=sound.ctx, ear=listener.position ?? listener;
    const dist=Math.hypot(point.x-ear.x,point.y-ear.y,point.z-ear.z);
    if (dist>180) return;
    const clip=effectBuffer(ctx,id), level=reports[id][4], rate=.965+.07*Math.random();
    const send=(from,length,factor,occluded)=>{
      const source=ctx.createBufferSource(),lowpass=ctx.createBiquadFilter(),volume=ctx.createGain();
      const pan=spatialOutput(ctx,sound.master);
      placeSound(pan,listener,from.x-ear.x,from.y-ear.y,from.z-ear.z,0,true);
      lowpass.type='lowpass';lowpass.Q.value=-4;
      lowpass.frequency.value=Math.min(ctx.sampleRate*.46,(occluded ? 950 : 6200)/(1+length/100)*(1-.54*(listener.cabinSeal ?? 0)));
      volume.gain.value=level*factor/Math.hypot(1,length/2.3);
      source.buffer=clip;source.playbackRate.value=rate;
      source.connect(lowpass).connect(volume).connect(pan);
      const v={source,volume};voices.add(v);
      source.onended=()=>{voices.delete(v);source.disconnect();lowpass.disconnect();volume.disconnect();disconnectSpatial(pan);};
      source.start(ctx.currentTime+.004+length/soundSpeed);
    };
    const path=listener.acoustics?.trace(point,ear);
    send(point,dist,path?.occluded ? .35 : 1,path?.occluded);
    const wall=path?.reflections?.[0];
    if (wall && wall.length<100) send(wall,wall.length,.32,false);
  }
  function fire() {
    if (!item || disposed || cooldown>0) return false;
    cooldown=item.interval;
    held.updateWorldMatrix(true,false);
    flashWorld.fromArray(item.tip).applyMatrix4(held.matrixWorld);
    held.getWorldDirection(direction);
    kick=item.grip==='pistol' ? .052 : .03;
    flash.position.copy(parent.worldToLocal(flashWorld.clone()));
    flareLeft=.067;flareSize=item.id==='launcher'?.46:item.id==='pistol'?.17:.28;
    flash.visible=true;flash.material.opacity=.95;flash.scale.setScalar(flareSize);
    play(item.id,flashWorld);
    if (item.id==='launcher') {
      origin.copy(flashWorld);
      // Stage a short, visible effect in front of the actor. Intersect registered
      // city walls so it finishes on the visible side of a nearby facade.
      let distance=13;
      const field=listener?.acoustics;
      if (field?.inBounds && soundLineBlocked(field,origin,check.copy(origin).addScaledVector(direction,distance))) {
        let lo=0,hi=distance;
        for (let i=0;i<7;i++) {
          const mid=(lo+hi)/2;
          if (soundLineBlocked(field,origin,check.copy(origin).addScaledVector(direction,mid))) hi=mid;
          else lo=mid;
        }
        distance=lo;
      }
      dest.copy(origin).addScaledVector(direction,distance);
      burstWorld.copy(dest);
      parent.worldToLocal(origin);parent.worldToLocal(dest);
      flight=.34;comet.visible=true;comet.scale.setScalar(.25);comet.position.copy(origin);
    }
    return true;
  }
  function silence(){
    for (const v of voices) {
      if (v.stopping) continue;
      v.stopping=true;
      const {source,volume}=v;
      const t=source.context.currentTime;
      volume.gain.setTargetAtTime(0,t,.005);
      source.stop(t+.025);
    }
  }
  function pause(){
    flight=flareLeft=cooldown=0;burstAge=1;
    held.rotation.x=held.position.z=kick=0;
    flash.visible=comet.visible=false;puffs.forEach(s=>{s.visible=false;});
    silence();
  }
  function update(dt,view) {
    if(disposed)return;
    listener=view;
    if (!sound?.enabled && voices.size) silence();
    if (retry>0 && (retry-=dt)<=0 && item) void attachModel();
    cooldown=Math.max(0,cooldown-dt);
    if (kick>0) {
      held.rotation.x=-kick;held.position.z=-kick*.16;
      kick*=Math.exp(-dt/.045);
      if (kick<.0001) held.rotation.x=held.position.z=kick=0;
    }
    if (flareLeft>0) {
      flareLeft=Math.max(0,flareLeft-dt);
      flash.visible=flareLeft>0;flash.material.opacity=flareLeft/.067;flash.scale.setScalar(flareSize*(.75+flareLeft/.067));
    }
    if (flight>0) {
      flight=Math.max(0,flight-dt);
      comet.position.lerpVectors(origin,dest,1-flight/.34);
      if (!flight) {comet.visible=false;burstAge=0;play('burst',burstWorld);}
    }
    if (burstAge<1) {
      burstAge=Math.min(1,burstAge+dt*1.25);
      puffs.forEach((s,i)=>{
        const fire=i<4, life=fire ? burstAge*2 : burstAge;
        s.visible=life<1;
        if (!s.visible) return;
        const angle=i*2.399963, travel=Math.sin(Math.min(1,life)*Math.PI/2)*(.38+i*.045);
        s.position.copy(dest);s.position.x+=Math.cos(angle)*travel;
        s.position.z+=Math.sin(angle)*travel;s.position.y+=life*(fire?.35:1.4);
        s.scale.setScalar((fire?.52:.35)+(fire?1.35:1.55)*Math.sqrt(life));
        s.material.opacity=(1-life)*(fire?.95:.48);
      });
    }
  }
  function dispose() {
    if (disposed) return;
    disposed=true;++loadSerial;pause();
    hand.remove(held);parent.remove(fx);
    fx.children.forEach(s=>s.material.dispose());map.dispose();
  }
  return {equip,fire,update,pause,dispose};
}
