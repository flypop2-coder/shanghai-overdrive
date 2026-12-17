import {linear} from './city-geometry.js';
import {pt} from './pujiang-detail.js';
import {plazaAt as at,stairHalf,stairRadius,front,fanRun,fanLanding,streetY,courtY,shopY,spiralStart,spiralSweep} from './ifc-site.js';

const steel=0xb1b7b6,shadow=0x627474,glassGreen=0x50908f;

// A tread is a ring sector, including its two radial joints. Preserve the
// exact endpoints for contiguous triangles on the steps and on the landing.
export function annulus(k,inner,outer,a,b,n,y,col,batch=k.deck){
  const c=linear(col);
  for(let i=0;i<n;i++){
    const l=a+(b-a)*i/n,r=a+(b-a)*(i+1)/n;
    const v=[at(inner,l),at(outer,l),at(outer,r),at(inner,r)];
    batch.quad(...v.map(p=>pt(p,y)),c,v.map(([x,z])=>[x/4,z/4]));
  }
}

export function fanStair(k){
  const start=front-stairHalf,end=front+stairHalf;
  const landing=fanLanding,run=fanRun;
  let r=stairRadius,y=streetY;
  for(let j=0;j<36;j++){
    const R=j===11||j===23?r-run-landing:r-run;
    const Y=streetY-(streetY-courtY)*(j+1)/36;
    annulus(k,R,r,start,end,40,Y,j%2?0xbdbbb4:0xc8c5bf);
    annulus(k,r-.058,r,start,end,40,Y+.003,0x88847e,k.solid);
    for(let i=0;i<40;i++){
      const a=start+(end-start)*i/40,b=start+(end-start)*(i+1)/40;
      k.face(k.solid,at(r,a),at(r,b),Y,y-Y,0x928d85);
      if(j%3===2)k.face(k.lights,at(r-.006,a),at(r-.006,b),Y+.089,.023,0xffedc1);
    }
    for(const angle of [start,end]){
      const p=at(r,angle),q=at(R,angle);
      k.face(k.solid,p,q,Y-.14,streetY-Y+.29,0xbab6ad);
      k.face(k.walls,p,q,Y-.14,streetY-Y+1.26,steel);
      k.beam(p,q,streetY,.42,.19,0xe1ded4);
    }
    for(const f of [-.955,-.35,.35,.955]){
      const a=front+f*stairHalf;
      const p=at(r,a),q=at(r-run,a);
      if(j%4===0||j%12===11)k.tube(p,p,Y,Y+.99,.044,shadow);
      k.tube(p,q,y+.92,Y+.92,.047,steel);
      if(R<r-run-.1)k.beam(q,at(R,a),Y+.88,.09,.09,steel);
    }
    y=Y;r=R;
  }
}

export function spiralLevels(){
  const arr=[];
  // DBZ section and stair axonometry. Two flights of 16, one resting
  // landing, 4.90 m between floors. Radius 3.125 m, clear width 1.70 m.
  const run=spiralSweep/36;
  for(let i=0;i<32;i++){
    const a=spiralStart+run*(i+(i>=16?4:0)),b=a+run;
    const y=courtY+(shopY-courtY)*(i+1)/32;
    arr.push({a,b,y});
    if(i===15)arr.push({a:b,b:b+4*run,y,landing:true});
  }
  return arr;
}

export function spiral(k,glass){
  const outer=3.125,inner=1.425;
  const p=at(0);
  // The platform is flush with the lower sales floor at the downhill exit.
  k.tube(p,p,shopY,shopY+.12,inner,0xc6c4bc,k.solid,48);
  const levels=spiralLevels();
  for(let j=0;j<levels.length;j++){
    const {a,b,y,landing}=levels[j],n=landing?8:2;
    const previous=j?levels[j-1].y:courtY;
    annulus(k,inner,outer,a,b,n,y,0xb2d9d9);
    k.face(k.solid,at(inner,a),at(outer,a),y-.08,.08,glassGreen);
    for(let i=0;i<n;i++){
      const l=a+(b-a)*i/n,r=a+(b-a)*(i+1)/n;
      const h=previous+(y-previous)*i/n,H=previous+(y-previous)*(i+1)/n;
      const L=at(outer,l),R=at(outer,r);
      k.face(k.solid,L,R,y-.078,.078,glassGreen);
      k.tube(at(inner,l),at(inner,r),h+.96,H+.96,.037,steel);
      if(j>1&&j<levels.length-2){
        glass.quad(pt(L,h-.17),pt(R,H-.17),pt(R,H+1.07),pt(L,h+1.07));
        k.walls.quad(pt(L,h-.17),pt(R,H-.17),pt(R,H+1.07),pt(L,h+1.07));
        k.tube(L,R,h+1.07,H+1.07,.034,steel);
      }
    }
    k.tube(at(inner-.04,a),at(inner+.13,a),y-.065,y-.064,.046,0x616f73);
    k.tube(at(outer-.152,a),at(outer+.042,a),y-.05,y-.048,.045,steel);
  }
  // Open the upper guard only at the entrance to the down flight.
  for(let i=0;i<96;i++){
    const a=spiralStart+Math.PI*i/48,b=a+Math.PI/48;
    const p=at(inner,a),q=at(inner,b),l=at(3.19,a),r=at(3.19,b);
    k.face(glass,p,q,shopY,6.05,0xffffff);
    k.face(k.walls,p,q,shopY,6.05,steel);
    k.beam(p,q,courtY+1.14,.038,.038,glassGreen);
    if(i>=5&&i<88){
      k.face(glass,l,r,courtY-.38,1.52,0xffffff);
      k.face(k.walls,l,r,courtY-.38,1.52,steel);
      k.beam(l,r,courtY+1.12,.046,.043,steel);
      k.beam(l,r,courtY-.41,.085,.126,steel);
    }
  }
}
