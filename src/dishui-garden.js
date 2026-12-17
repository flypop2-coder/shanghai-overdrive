import {Float32BufferAttribute,Vector3} from 'three';
import {Batch} from './city-geometry.js';
import {frame,len,circle} from './pujiang-detail.js';
import {seeds,stoneTrail,gateAccess,riverTrail,stroll} from './dishui-site.js';
import {planting} from './river-planting.js';
import {reflectiveSurface} from './plaza-reflections.js';

const stone=0xcccac0;
function musicGate(k){
  // The north approach is seven 150 mm rises in the existing terminal GLB.
  // Supply the missing walkable surface, preserving the original tower and
  // central lift walls. Extend the deck to a flight on the river side.
  const back=frame([18.02,-2742.77],[54.48,-2762.28]);
  const main=frame([35.57,-2709.98],[72.03,-2729.49]);
  const width=back.lengthM;
  for(let i=0;i<7;i++){
    const y=.15*(i+1)+.006;
    const a=i*.6,b=i===6?37.18:a+.6;
    k.floor([back(0,a),back(width,a),back(width,b),back(0,b)],y,0xbfbfba);
    if(i<6){
      const s=(5-i)*.52,t=s+.52;
      k.floor([main(3,s),main(width-3,s),main(width-3,t),main(3,t)],y,stone);
      k.face(k.solid,main(3,t),main(width-3,t),.15*i,.156,0x908f8a);
      for(const j of [3,width-3])k.face(k.solid,main(j,s),main(j,t),-.4,y+.4,0x94908a);
      if(i%2===0)k.face(k.lights,main(3,t+.01),main(width-3,t+.01),y-.058,.027,0xffde9c);
    }
  }
  k.ribbon(gateAccess.slice(0,4),5.4,.103,stone);
  k.floor([back(2,0),back(width-2,0),back(width-4,-7),back(6,-7)],.113,stone);
  k.floor([main(3,0),main(width-3,0),main(width-3,17.4),main(3,17.4)],.116,stone);
  k.ribbon([[36.6,-2685.2],[62.4,-2701.1],[89.8,-2716]],9.4,.125,0xd2d0c7);
  // The gate's pale longitudinal paving bands continue between the hanging pods.
  for(let i=0;i<8;i++){
    const d=4.3+i*4.71;
    k.beam(back(d,3.62),back(d,37.18),1.057,.16,.004,0x92958f);
    k.beam(main(d,3.13),main(d,15),.121,.16,.008,0x96958e);
  }
}

function smoothSeed(surface,normals,k,[x,z,a,b,h,theta]){
  const c=Math.cos(theta),s=Math.sin(theta);
  const pos=(u,t)=>{
    const r=Math.cos(t);
    const l=r*a*Math.cos(u),d=r*b*Math.sin(u);
    return new Vector3(x+c*l-s*d,.022+h*(.31+.69*Math.sin(t)),z+s*l+c*d);
  };
  const count=72,bands=28;
  const floor=Math.asin(-.31/.69);
  const vert=(i,j)=>{
    const u=i*tau/count,t=floor+j*(Math.PI/2-floor)/bands;
    const point=pos(u,t);
    const n=j===bands?new Vector3(0,1,0):pos(u,t+.001).sub(pos(u,t-.001))
      .cross(pos(u+.001,t).sub(pos(u-.001,t))).normalize();
    return {point:point.toArray(),normal:n.toArray()};
  };
  const tau=Math.PI*2;
  let ring=Array.from({length:count},(_,i)=>vert(i,0));
  for(let i=0;i<count;i++){
    const p=pos(i*tau/count,0),q=pos((i+1)*tau/count,0);
    k.face(k.walls,[p.x,p.z],[q.x,q.z],-.28,h*.92,stone);
  }
  for(let j=1;j<=bands;j++){
    const next=Array.from({length:count},(_,i)=>vert(i,j));
    for(let i=0;i<count;i++){
      const r=(i+1)%count;
      const tri=(a,b,c)=>{
        surface.tri(a.point,b.point,c.point);
        normals.push(...a.normal,...b.normal,...c.normal);
      };
      tri(ring[i],next[i],ring[r]);
      if(j<bands)tri(ring[r],next[i],next[r]);
    }
    ring=next;
  }
}

function beds(k,flowers){
  const {leaf,rand,bloom}=flowers;
  const swatches=[[0x376039,0x547d45,0x819847],[0x7c8f27,0x93a538,0x76933c],[0x365436,0x43743d,0x506435]];
  function bed(x,z,rx,rz,shade,tint){
    const angle=-.49,c=Math.cos(angle),s=Math.sin(angle);
    const at=(u,v)=>[x+c*u-s*v,z+s*u+c*v];
    const border=Array.from({length:36},(_,i)=>{
      const a=i*Math.PI/18,r=.96+.075*Math.cos(3*a);
      return at(Math.cos(a)*rx*r,Math.sin(a)*rz*r);
    });
    k.block(border,.01,.215,0x456131,k.foliage);
    for(let i=0;i<rx*rz*4.9;i++){
      const a=i*2.39996,r=Math.sqrt(rand());
      const p=at(Math.cos(a)*rx*r,Math.sin(a)*rz*r);
      const h=.327+.38*(1-r)+rand()*.15;
      leaf(p,h*.64,.53,h*.59,swatches[shade][i%3]);
      if(tint&&i%2===0){
        const top=h*1.21;
        bloom(p,top,.143,tint);
        bloom([p[0]-.16,p[1]+.1],top-.033,.118,tint);
      }
    }
  }
  for(const [x,z,w,d] of [[58,-2681,5.5,2.1],[69.3,-2692,3.21,1.29],[83,-2688.3,3.52,1.79],
      [75,-2669.2,3.36,1.5],[90.9,-2676,4.94,2.05],[63.5,-2668,2.53,1.31],
      [56,-2673.1,4.45,1.71],[89.6,-2687.5,4.91,2.09],[83.76,-2677.8,2.37,1.09]]){
    bed(x,z,w,d,0,0x8492ee);
    bed(x-.92,z+2.14,w*.87,d*.64,1,0xffe492);
  }
  for(const p of [[50.2,-2686.4,3.5,1.2],[73.9,-2687.6,4.8,1.13],[93,-2669.2,5.9,1.78],[61,-2659,7.42,1.79]])
    bed(...p,2,0xf4c7c8);
}

function steppingStones(k){
  // Independent slabs with grass joints around the two taller drops.
  const start=stoneTrail[0];
  k.ribbon([start,stoneTrail[1]],3.32,.132,stone);
  for(let i=2;i<stoneTrail.length;i++){
    const a=stoneTrail[i-1],b=stoneTrail[i],n=Math.ceil(len(a,b)/.84);
    const f=frame(a,b),step=f.lengthM/n;
    for(let j=0;j<n;j++){
      const u=j*step+.04,v=(j+1)*step-.038,w=.8+.09*Math.cos(1.35*j);
      const ring=[f(u,-w+.07),f(u+.03,w),f(v,w-.03),f(v-.05,-w)];
      k.floor(ring,.078,(i+j)%3===0?0xb9b9b4:0xd3cec1);
    }
  }
  // Carry the final slabs to the terminal deck, including the grass
  // joints just beyond the end of the mapped lawn.
  k.ribbon([stoneTrail.at(-2),[86.2,-2635.3]],1.85,.056,stone);
  k.ribbon(stroll,2.34,.086,0xaca399);
  k.ribbon(stroll,2.08,.095,0xad544c,k.solid);
  // End caps cover the half-sole between separately tiled centre lines.
  for(const p of [riverTrail[0],riverTrail.at(-1)])k.floor(circle(p,1.23,18),.104,stone);
  k.ribbon(riverTrail,3.25,.14,0xc0bfb8);
  k.ribbon(riverTrail,2.9,.148,0xb2483e,k.solid);
  for(let i=1;i<riverTrail.length;i++){
    const f=frame(riverTrail[i-1],riverTrail[i]);
    for(let u=4;u<f.lengthM-2;u+=22){
      k.beam(f(u,-1.83),f(u+.155,-1.83),.05,.12,.71,0x585951);
      k.face(k.lights,f(u,-1.756),f(u+.155,-1.756),.52,.143,0xffe2b7);
    }
  }
}

export function dishuiGarden(k,night,grass){
  const flowers=planting(656626140);
  const turf=new Batch(),mirror=new Batch(),normals=[];
  k.floor([[19,-2667.6],[57.5,-2693.1],[92,-2712.8],[160,-2730.8],[205,-2736.8],[231,-2737.4],
    [232,-2705.2],[159,-2683.2],[118,-2664.4],[39,-2624],[19,-2620]],.022,0x708a46,turf);
  musicGate(k);
  steppingStones(k);
  beds(k,flowers);
  seeds.forEach(seed=>smoothSeed(mirror,normals,k,seed));
  const model=k.finish(night,false);
  const ground=turf.mesh(grass??model.group.getObjectByName('沿江花境').material);
  ground.name='滴水园 · 临江草坡';ground.userData.walkSurface='grass';
  ground.receiveShadow=true;model.group.add(ground);
  const planter=flowers.install(model),set=model.setNight;
  model.setNight=value=>{set(value);planter(value);};
  const shell=reflectiveSurface(model,mirror,[72.3,2.79,-2677.57]);
  shell.geometry.setAttribute('normal',new Float32BufferAttribute(normals,3));
  shell.castShadow=true;
  // A closed footprint also keeps the orbit camera out of the reflections.
  model.buildings=seeds.map(([x,z,a,b,height,theta])=>({
    height,base:0,ring:Array.from({length:48},(_,i)=>{
      const t=Math.PI*i/24,l=a*Math.cos(t),d=b*Math.sin(t);
      return [x+Math.cos(theta)*l-Math.sin(theta)*d,z+Math.sin(theta)*l+Math.cos(theta)*d];
    }),
  }));
  model.setNight(night);
  return model;
}
