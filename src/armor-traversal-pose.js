import { MathUtils, Quaternion, Vector3 } from 'three';

const smooth=(a,b,p)=>MathUtils.smoothstep(p,a,b);
const mix=MathUtils.lerp;

// The Mark III boots and gauntlets have fixed shell lengths. Pose the actual
// skinned chains with a two-link solve instead of stretching their plates.
export function createArmorTraversalPose(model,hips) {
  const spine=model.getObjectByName('Spine'),head=model.getObjectByName('Head');
  const saved=new Map(), baseFoot=Array(2).fill(0);
  function track(name) {
    const bone=model.getObjectByName(name);
    saved.set(bone,new Quaternion());
    return bone;
  }
  function chain(a,b,c) {
    const upper=track(a),lower=track(b),end=track(c);
    return {upper,lower,end,first:lower.position.clone().normalize(),second:end.position.clone().normalize(),
      lenA:lower.position.length(),lenB:end.position.length()};
  }
  saved.set(spine,new Quaternion());saved.set(head,new Quaternion());
  const limbs=['Left','Right'].map(name=>{
    const palm=model.getObjectByName(name+'PalmJet');
    return {leg:chain(name+'Thigh',name+'Shin',name+'Foot'),
      arm:chain(name+'UpperArm',name+'Forearm',name+'Hand'),
      palm:new Vector3(0,-1,0).applyQuaternion(palm.quaternion)};
  });
  const origin=new Vector3(),axis=new Vector3(),knee=new Vector3(),bend=new Vector3();
  const target=new Vector3(),pole=new Vector3(),direction=new Vector3(),current=new Vector3();
  const rotation=new Quaternion(),desired=new Quaternion(),parent=new Quaternion();
  let posed=false,treadMemory=0;
  const bootTargets=limbs.map(()=>new Vector3()), bootAngles=limbs.map(()=>new Quaternion());
  const mountUp=new Vector3(),forwardAxis=new Vector3(),mountOrigin=new Vector3();
  function save() { for(const [bone,q] of saved)q.copy(bone.quaternion);posed=true; }
  function aim(bone,bind,worldDir,w){
    bone.getWorldQuaternion(rotation);
    current.copy(bind).applyQuaternion(rotation).normalize();
    desired.setFromUnitVectors(current,worldDir).multiply(rotation);
    bone.parent.getWorldQuaternion(parent).invert();
    bone.quaternion.slerp(desired.premultiply(parent),w);
  }
  function solve(limb,w){
    const {upper,lower,end,first,second,lenA,lenB}=limb;
    upper.getWorldPosition(origin);
    axis.subVectors(target,origin);
    const span=MathUtils.clamp(axis.length(),Math.abs(lenA-lenB)+.001,lenA+lenB-.001);
    axis.normalize();
    bend.copy(pole).addScaledVector(axis,-pole.dot(axis)).normalize();
    const along=(lenA*lenA-lenB*lenB+span*span)/(2*span);
    knee.copy(origin).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,lenA*lenA-along*along)));
    aim(upper,first,direction.subVectors(knee,origin).normalize(),w);
    lower.getWorldPosition(origin);
    aim(lower,second,direction.subVectors(target,origin).normalize(),w);
    return end;
  }
  function restore() {
    if(!posed)return;
    for(const [bone,q] of saved)bone.quaternion.copy(q);
    posed=false;baseFoot.fill(0);
  }
  function treads(flight,soleAt,t,dt) {
    const mount=model.parent;
    if(t)treadMemory=.38;
    else treadMemory=Math.max(0,treadMemory-dt);
    if(!treadMemory)return;
    mount.getWorldPosition(mountOrigin);
    mountUp.set(0,1,0).transformDirection(mount.matrixWorld);
    forwardAxis.set(0,0,-1).transformDirection(mount.matrixWorld);
    let lowest=0,altered=false;
    for(const [i,{leg}] of limbs.entries()){
      const v=bootTargets[i];leg.end.getWorldPosition(v);leg.end.getWorldQuaternion(bootAngles[i]);
      const x=v.x+.035*forwardAxis.x,z=v.z+.035*forwardAxis.z;
      const expected=mountOrigin.y-(mountUp.x*(x-mountOrigin.x)+mountUp.z*(z-mountOrigin.z))/mountUp.y;
      const actual=soleAt(x,z,flight.floor);
      const delta=actual-expected;
      baseFoot[i]=delta*mountUp.y;
      const clearance=t && t.lead===i ? (.025+.34*Math.min(.30,Math.abs(t.rise)))*Math.sin(Math.PI*t.phase)**2 : 0;
      v.y+=delta+clearance;
      lowest=Math.min(lowest,delta);altered||=Math.abs(delta)>.015 || clearance>.004;
    }
    if(!altered){baseFoot.fill(0);return;}
    treadMemory=Math.max(treadMemory,.12);
    save();
    hips.position.y+=Math.max(-.36,lowest*1.04);
    spine.rotateX(-.09*(t ? Math.sin(Math.PI*t.phase) : 0));
    for(const [i,{leg}] of limbs.entries()){
      target.copy(bootTargets[i]);
      pole.set(i===0?-.075:.075,0,-1).transformDirection(mount.matrixWorld);
      solve(leg,1);
      leg.lower.getWorldQuaternion(parent).invert();
      leg.end.quaternion.copy(parent.multiply(bootAngles[i]));
    }
  }
  function update(flight,soleAt,dt) {
    const t=flight.traversal?.pose,backward=flight.groundSpeed<0;
    if(soleAt && (!t || t.kind==='stairs')){treads(flight,soleAt,t,dt);return;}
    if(!t)return;
    save();
    const mount=model.parent,p=MathUtils.clamp(t.phase,0,1),step=t.kind==='stairs',mantle=t.kind==='climb';
    const up=t.rise>0,sign=backward?-1:1,w=smooth(0,.13,p)*(1-smooth(.85,1,p));
    const pulse=Math.sin(Math.PI*p);
    const reach=smooth(.015,.18,p)*(1-smooth(.62,.95,p));
    const fold=smooth(.12,.52,p)*(1-smooth(.61,.96,p));
    const crouch=mantle ? .09*pulse+.52*fold+Math.max(0,1.05-t.rise)*.82*reach : (step?.035:.13)*pulse;
    const relativeStart=t.startY-t.rootY, relativeEnd=t.endY-t.rootY;
    hips.position.y-=crouch;
    const lean=mantle ? .34*reach+1.03*fold : (up?.14:.08)*pulse;
    spine.rotateX(-lean);head.rotateX(.56*lean);
    for(const [i,{leg,arm,palm}] of limbs.entries()) {
      const side=i===0?-1:1,lead=i===t.lead;
      const swing=smooth(lead?.015:.30,lead?.64:.97,p);
      const clearance=(step?.045+Math.min(.085,Math.abs(t.rise)*.3):mantle?(lead?.17:.12):.18)*Math.sin(Math.PI*swing);
      // Lift above the lip before carrying the toe forward. Descending puts
      // the leading foot out over the edge before letting it lower.
      const lift=smooth(up?0:.29,up?.69:1,swing);
      const ground=mix(relativeStart,relativeEnd,lift);
      baseFoot[i]=ground;
      const landing=Math.max(t.edge+.075,t.travel+(lead?.06:-.065));
      let forward=mix(lead?.07:-.08,landing,smooth(.09,.91,swing))-t.advance;
      if(mantle)forward=mix(Math.min(forward,t.edge-.24-t.advance),forward,smooth(.60,.97,swing));
      target.set(side*.115,ground+.112+clearance,-sign*forward).applyMatrix4(mount.matrixWorld);
      pole.set(side*.085,0,-1).transformDirection(mount.matrixWorld);
      solve(leg,w);
      // A planted boot remains level while the shin folds over it.
      mount.getWorldQuaternion(desired);
      leg.lower.getWorldQuaternion(parent).invert();
      leg.end.quaternion.slerp(desired.premultiply(parent),w);
      if(mantle) {
        // Keep the gauntlets at the surveyed top lip from the reach to the
        // push. Their world height stays fixed as the hips rise past them.
        const grip=smooth(.01,.19,p)*(1-smooth(.62,.82,p));
        target.set(side*.233,relativeEnd+.043,-sign*(t.edge-t.advance+.055)).applyMatrix4(mount.matrixWorld);
        pole.set(side*.7,-.68,.42).transformDirection(mount.matrixWorld);
        solve(arm,grip);
        direction.set(0,-1,0).transformDirection(mount.matrixWorld);
        aim(arm.end,palm,direction,grip);
      } else {
        arm.upper.rotateX(sign*(lead?-.24:.31)*w);
        arm.lower.rotateX((step?.16:.50)*w);
      }
    }
  }
  return {restore,update,baseFoot};
}
