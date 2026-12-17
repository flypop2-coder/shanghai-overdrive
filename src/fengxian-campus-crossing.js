import {DoubleSide, Group, MeshLambertMaterial} from 'three';
import plan from '../tools/surveys/fengxian-campus-approach.json' with {type:'json'};
import {Batch, WHITE, flat, linear, meshInto} from './city-geometry.js';
import {crossingWhite} from './road-paint.js';
import {walkSurface} from './walk-surfaces.js';

const kerb = linear(0x8b877d);
const median = linear(0x736e65);
const paint = linear(crossingWhite);
const along = (a,b,t) => [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];

export function addFengxianCampusCrossing(parent, roadMaterial) {
  const group = new Group();
  group.name='瓦洪公路 · 弘合路校门口';
  const asphalt=new Batch(), markings=new Batch(), islands=new Batch();
  // Include the full motor junction and school-side bellmouth between the four mapped arms.
  flat(asphalt,plan.asphalt,.057,roadMaterial ? WHITE : linear(0x484745));
  for (const [[a,b,c,d], count] of plan.crossings) {
    for (let i=0;i<count;i++) {
      const left=(i+.14)/count, right=(i+.65)/count;
      flat(markings,[along(a,b,left),along(a,b,right),along(d,c,right),along(d,c,left)],.065,paint);
    }
  }
  for (const [a,b] of plan.stops) {
    const dx=b[0]-a[0], dz=b[1]-a[1], scale=.17/Math.hypot(dx,dz);
    const at=(p,sign)=>[p[0]-sign*dz*scale,p[1]+sign*dx*scale];
    flat(markings,[at(a,-1),at(b,-1),at(b,1),at(a,1)],.065,paint);
  }
  for (const ring of plan.islands) {
    flat(islands,ring,.198,median);
    for (let i=0;i<ring.length;i++) {
      const a=ring[i], b=ring[(i+1)%ring.length];
      islands.quad([a[0],.052,a[1]],[b[0],.052,b[1]],[b[0],.198,b[1]],[a[0],.198,a[1]],kerb);
    }
  }
  const surface = new MeshLambertMaterial({vertexColors:true,side:DoubleSide});
  const striped = new MeshLambertMaterial({vertexColors:true,side:DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const pavement=meshInto(group,asphalt,roadMaterial ?? surface);
  walkSurface(pavement,'asphalt');
  walkSurface(meshInto(group,islands,surface),'paving');
  meshInto(group,markings,striped);
  for (const mesh of group.children) mesh.receiveShadow=true;
  parent.add(group);
  return () => {
    group.removeFromParent();
    for (const mesh of group.children) mesh.geometry.dispose();
    surface.dispose();
    striped.dispose();
  };
}
