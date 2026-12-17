import {hotelLocation} from './peace-hotel-plan.js';
import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three';

const span = 4.5;
const segments = [
  ['Hips','Chest',.37], ['Chest','Neck',.25], ['Neck','Head',.17],
  ...['Left','Right'].flatMap(side => [
    [side+'UpperLeg',side+'LowerLeg',.16], [side+'LowerLeg',side+'Foot',.115],
    [side+'UpperArm',side+'LowerArm',.108], [side+'LowerArm',side+'Hand',.083],
  ]),
];

// Static city shadows are cached on phones. Project the actor's current pose
// onto a small patch instead of redrawing the city's shadow map for every step.
export function createDriverShadow(actor, surfaces, night) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 144;
  const c = canvas.getContext('2d');
  const map = new CanvasTexture(canvas);
  const geometry = new PlaneGeometry(span,span).rotateX(-Math.PI / 2);
  const material = new MeshBasicMaterial({map, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2});
  const mesh = new Mesh(geometry,material);
  mesh.name = '驾驶员地面阴影';
  mesh.visible = false;
  mesh.renderOrder = 1;
  const joints = new Map();
  actor.traverse(n => {
    if (n.isSkinnedMesh) n.castShadow = false;
    if (n.isBone) joints.set(n.name,{ bone:n, point:new Vector3() });
  });
  const paths = segments.map(([a,b,width]) => [joints.get(a),joints.get(b),width]);
  const normal = new Vector3(), up = new Vector3(0,1,0);
  const scale = canvas.width / span, mid = canvas.width / 2;
  let last = -Infinity;
  function update(t, opacity) {
    mesh.visible = opacity > .015;
    if (!mesh.visible) return;
    const base = actor.position;
    mesh.position.copy(base);
    mesh.position.y += .022;
    const soft=night || (base.y<4 && !!hotelLocation(base.x,base.z));
    material.opacity = opacity * (soft ? .33 : .38);
    if (t - last < 1/25) return;
    last = t;
    const xSample = surfaces.sample(base.x+.19,base.z,base.y);
    const zSample = surfaces.sample(base.x,base.z+.19,base.y);
    const rise = value => value && Math.abs(value.y - base.y) < .085 ? (value.y-base.y)/.19 : 0;
    mesh.quaternion.setFromUnitVectors(up,normal.set(-rise(xSample),1,-rise(zSample)).normalize());
    for (const joint of joints.values()) {
      joint.bone.getWorldPosition(joint.point).sub(base);
      const h = Math.max(0,joint.point.y);
      joint.u = mid + (joint.point.x + h*(soft ? .14 : .61))*scale;
      joint.v = mid + (joint.point.z - h*(soft ? .12 : .58))*scale;
    }
    c.clearRect(0,0,canvas.width,canvas.height);
    c.lineCap = 'round';
    c.filter = soft ? 'blur(2.4px)' : 'blur(1px)';
    // Opaque strokes form one silhouette. Material opacity controls its density
    // so overlapping arms and legs do not darken twice.
    c.strokeStyle = c.fillStyle = '#111418';
    for (const [a,b,width] of paths) {
      c.beginPath(); c.moveTo(a.u,a.v); c.lineTo(b.u,b.v);
      c.lineWidth = width*scale; c.stroke();
    }
    const head = joints.get('Head');
    c.beginPath(); c.arc(head.u,head.v,.122*scale,0,Math.PI*2); c.fill();
    c.filter = 'none';
    for (const name of ['LeftFoot','RightFoot']) {
      const foot = joints.get(name).point;
      const x = mid + foot.x*scale, z = mid + foot.z*scale;
      const glow = c.createRadialGradient(x,z,0,x,z,.21*scale);
      const weight = Math.max(0,1-Math.max(0,foot.y-.10)*2.6);
      glow.addColorStop(0,'rgba(5,7,9,'+weight+')');
      glow.addColorStop(1,'rgba(5,7,9,0)');
      c.fillStyle = glow; c.fillRect(x-.22*scale,z-.22*scale,.44*scale,.44*scale);
    }
    map.needsUpdate = true;
  }
  return { mesh, update,
    setNight(value) { if (night !== value) { night = value; last = -Infinity; } },
    dispose() { mesh.removeFromParent(); map.dispose(); geometry.dispose(); material.dispose(); },
  };
}
