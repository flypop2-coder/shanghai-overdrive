import { MathUtils } from 'three';

const ease=(a,b,p)=>MathUtils.smoothstep(p,a,b);
const pulse=(a,b,c,d,p)=>ease(a,b,p)*(1-ease(c,d,p));
const {lerp,clamp}=MathUtils;
const sideName=i=>i===0?'left':'right';

// All anchors are measured in metres in the character's +Z-forward rig.
// The controller owns world motion. A planted sole or palm must subtract
// that motion to stay fixed to its original tread or ledge as the body rises.
export class DriverTraversalPose {
  constructor() {
    this.legs=Array.from({length:2},()=>({height:0,forward:0,pitch:0}));
    this.lastKind=null;
    this.lastPhase=0;
  }

  sample(move,worldY) {
    this.weight=this.crouch=this.lean=this.shift=this.back=this.armSwing=this.brace=0;
    this.climbing=false;
    this.contact=null;
    const kind=move?.kind;
    if(!kind || kind==='stairs') {this.lastKind=null;return;}
    const p=clamp(move.phase,0,1), lead=move.lead===1?1:0;
    const rise=move.rise, travel=move.travel ?? .55;
    const advance=move.advance ?? travel*ease(.17,.92,p);
    const rootY=move.rootY ?? worldY, startY=move.startY ?? rootY-rise*p;
    const top=(move.endY ?? startY+rise)-rootY;
    const edge=move.edge ?? travel*.44;
    this.weight=pulse(0,.12,.93,1,p);
    if(kind==='climb'){
      this.climbing=true;this.lipY=top;this.lipZ=edge-advance;
      const take=pulse(.01,.14,.17,.34,p), fold=pulse(.21,.49,.74,.99,p);
      this.crouch=.13*take+.36*fold;
      this.lean=.24*take+1.03*pulse(.16,.44,.68,.95,p);
      this.shift=.042*fold*(lead===0?1:-1);
      this.back=.15*pulse(.04,.28,.66,.87,p);
      this.handY=top+.028;
      this.handZ=edge+.075-advance;
      // Land both palms before the pelvis clears the surface. Elbows extend
      // as the torso passes forward over the hands and the lead shoe plants.
      this.brace=pulse(.025,.22,.60,.81,p);
    }else{
      const push=pulse(0,.10,.14,.26,p);
      const land=pulse(.72,.91,.93,1,p);
      this.crouch=(kind==='hop'?.16:.075)*push+.17*land;
      this.lean=.30*push+.16*pulse(.16,.34,.72,.91,p)+.27*land;
      this.armSwing= -.26*push + .69*pulse(.14,.35,.65,.95,p);
    }
    for(let i=0;i<2;i++){
      const leg=this.legs[i],first=i===lead;
      if(kind==='climb'){
        const lift=ease(first?.19:.44,first?.57:.80,p);
        const land=ease(first?.42:.63,first?.69:.92,p);
        const fold=pulse(first?.18:.42,first?.42:.67,first?.50:.75,first?.67:.94,p);
        const tuck=(first?.135:.105)*fold;
        // Until a shoe is above the lip its toes stay behind the riser.
        const preLip=clamp(edge-.25,0,travel);
        const toLip=preLip*ease(.08,.42,p);
        const sole=Math.max(startY-rootY+rise*lift, -.39)+tuck;
        leg.forward=lerp(toLip,travel,land*ease(-.006,.03,sole-top+.035*lift))-advance;
        leg.height=lerp(sole,Math.max(sole,top+.024*fold),land);
        leg.pitch=-.21*fold;
      } else {
        const pushEnd=kind==='hop'?.15:.40;
        const air=pulse(pushEnd,first?.44:.50,first?.61:.70,first?.82:.93,p);
        leg.height=kind==='drop' ? (first?-.065:.12)*air : (first?.22:.14)*air;
        leg.forward=(first?.13:-.085)*air;
        leg.pitch=(first?-.19:.17)*air;
      }
    }
    const plant=kind==='climb'?.66:.86, gather=kind==='climb'?.92:.94;
    const previous=this.lastKind===kind && this.lastPhase<=p ? this.lastPhase : 0;
    if(previous<plant && p>=plant)this.contact=sideName(lead);
    if(previous<gather && p>=gather)this.contact=sideName(1-lead);
    this.lastKind=kind;this.lastPhase=p;
  }
}

export function stairSwing(phase,leg,running) {
  const footPhase=(phase+(leg===0?0:.5))%1;
  const swing=clamp((footPhase-lerp(.53,.35,running))/(lerp(.47,.65,running)),0,1);
  return Math.sin(Math.PI*swing)**2;
}
