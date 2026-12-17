import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { Box3, Group, Vector3 } from 'three';
import { createDriverAvatar, createSeatedDriver } from '../src/driver-avatar.js';
import { getDriverCabin } from '../src/car-doors.js';
import { CarDriver } from '../src/driver-control.js';
import { cars } from '../src/ui.js';
import { createHelmet } from '../src/driver-helmet.js';

// Decode the production GLB with its original vertices, bones and weights.
// The tests need its skin geometry, so embedded images need no GPU upload.
async function loadOffline(appearance) {
  const saved = new Map();
  function install(key, value) {
    saved.set(key, globalThis[key]);
    globalThis[key] = value;
  }
  const realFetch = globalThis.fetch;
  install('self', globalThis);
  install('createImageBitmap', async () => ({ width: 1, height: 1, close() {} }));
  install(
    'ProgressEvent',
    class {
      constructor(type, init) {
        Object.assign(this, { type }, init);
      }
    },
  );
  install(
    'Request',
    class extends Request {
      constructor(input, init) {
        super(
          typeof input === 'string' && !input.includes(':') ? new URL(input, 'https://game.test/') : input,
          init,
        );
      }
    },
  );
  install('fetch', async (input) => {
    const url = typeof input === 'string' ? new URL(input, 'https://game.test/') : new URL(input.url);
    if (url.origin !== 'https://game.test') return realFetch(input);
    return new Response(await readFile(new URL('../dist' + url.pathname, import.meta.url)));
  });
  try {
    return await createDriverAvatar(appearance);
  } finally {
    for (const [key, old] of saved) {
      if (old === undefined) delete globalThis[key];
      else globalThis[key] = old;
    }
  }
}

function skinBounds(actor) {
  actor.root.updateMatrixWorld(true);
  const mesh = actor.root.getObjectByProperty('isSkinnedMesh', true);
  const point = new Vector3(),
    box = new Box3();
  for (let i = 0; i < mesh.geometry.attributes.position.count; i++)
    box.expandByPoint(mesh.getVertexPosition(i, point).applyMatrix4(mesh.matrixWorld));
  return box;
}

test('both full-face shells clear the chin without the former long lower lip, with independent shield positions', () => {
  for(const style of ['carbon','moto','endurance']){
    const helmet=createHelmet(new Group(),'male-tee',1.765);
    helmet.set(style,'clear');
    const positions=helmet.group.getObjectByName('paint').geometry.attributes.position;
    let bottom=1,front=0;
    for(let i=0;i<positions.count;i++){
      const y=positions.getY(i),z=positions.getZ(i);
      if(Math.abs(positions.getX(i))>.012||y>-.033||z<.100)continue;
      bottom=Math.min(bottom,y);front=Math.max(front,z);
    }
    // Distances in the surveyed head's local frame, in metres.
    assert.ok(bottom>=-.099 && bottom<=-.090,style+' chin depth '+bottom);
    assert.ok(front>=.140 && front<=.162,style+' chin projection '+front);
    const pivot=helmet.group.getObjectByName('镜片铰链');
    const clear=helmet.group.getObjectByName('lens').material;
    helmet.set(style,'cracked'); assert.ok(pivot.rotation.x<0&&pivot.rotation.x>-.2);
    helmet.set(style,'raised'); assert.ok(pivot.rotation.x<-.65);
    helmet.set(style,'gold'); assert.notEqual(helmet.group.getObjectByName('lens').material,clear);assert.equal(pivot.rotation.x,0);
    assert.equal(helmet.group.getObjectByName('band').visible,style==='endurance');
  }
});

test('walking rigs plant on split-level treads, tuck in flight and brace both hands on the stationary ledge',async()=>{
  const ease=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
  for(const appearance of [{gender:'male',outfit:'sport'},{gender:'female',outfit:'yoga',legLength:-.5,armLength:-.3}]){
    const actor=await loadOffline(appearance);
    const sides=['left','right'];
    const feet=()=>sides.map(side=>actor.getFootPoint(side,new Vector3()));
    try{
      actor.pose();const level=feet();
      actor.pose({traversal:{kind:'stairs',rise:.18,phase:1,lead:0,groundFeet:[.18,0]}});
      const split=feet();
      for(const [i,off] of [.18,0].entries())assert.ok(Math.abs(split[i].y-level[i].y-off)<.003);
      const rise=1.15,travel=.64,edge=.22;
      const events=[];
      for(let frame=0;frame<=60;frame++){
        const phase=frame/60,rootY=rise*ease(.14,.53,phase),advance=travel*ease(.48,.94,phase);
        actor.root.position.set(0,rootY,-advance);
        const {footfall}=actor.pose({time:phase,traversal:{kind:'climb',rise,phase,lead:1,startY:0,endY:rise,rootY,travel,edge,advance}});
        if(footfall)events.push(footfall);
        for(const side of ['Left','Right']){
          const joints=['UpperLeg','LowerLeg','Foot'].map(bone=>actor.root.getObjectByName(side+bone).getWorldPosition(new Vector3()));
          for(let bone=1;bone<joints.length;bone++)for(let n=0;n<=8;n++){
            const point=new Vector3().lerpVectors(joints[bone-1],joints[bone],n/8);
            assert.ok(point.y>=rise-.003 || point.z>=-edge-.003,'limb crosses the riser on frame '+frame);
          }
        }
        if(phase>=.24 && phase<=.63){
          for(const [i,side] of sides.entries()){
            const hand=actor.getGripPoint(side,new Vector3());
            assert.ok(hand.distanceTo(new Vector3(i?.245:-.245,rise+.028,-edge-.075))<.018,
              appearance.gender+' hand anchor '+phase+' '+hand.toArray());
          }
        }
        if(frame===31){
          const [trail,lead]=feet();
          assert.ok(lead.y-trail.y>.29 && lead.y>rise,'lead shoe must clear the lip before the trailing leg swings');
        }
      }
      assert.deepEqual(events,['right','left']);
      actor.root.position.set(0,.64,-.18);
      actor.pose({traversal:{kind:'hop',rise:.54,phase:.52,lead:0,startY:0,rootY:.64,travel:.54,advance:.18}});
      const tucked=feet();
      assert.ok(tucked[0].y-level[0].y>.83 && tucked[1].y-level[1].y>.745);
      actor.root.position.set(0,0,0);actor.pose();
      for(const [i,p] of feet().entries())assert.ok(level[i].distanceTo(p)<.001,'return to ordinary standing');
    }finally{actor.dispose();}
  }
});

test('the street prop follows the right palm in metres, punches alternate and door/climb poses take over',async()=>{
  for (const appearance of [{gender:'male'},{gender:'female',outfit:'yoga',armLength:-.35}]) {
    const actor=await loadOffline(appearance), mount=actor.rightHandMount;
    try {
      const hand=side=>actor.getGripPoint(side,new Vector3());
      actor.root.position.set(3,.4,-12);
      actor.root.rotation.y=.82;
      const front=new Vector3(0,0,-1).applyQuaternion(actor.root.quaternion);
      let time=0;
      const step=(opts={})=>actor.pose({...opts,time:time+=1/60});
      const advance=(n,opts)=>{for(let i=0;i<n;i++)step(opts);};
      const support=[.027,.035,.185];
      actor.setStreetGrip('long',support);
      advance(34);
      assert.ok(mount.visible);
      assert.ok(mount.getWorldPosition(new Vector3()).distanceTo(hand('right'))<1e-5);
      assert.ok(mount.localToWorld(new Vector3(...support)).distanceTo(hand('left'))<.035);
      assert.ok(mount.getWorldScale(new Vector3()).distanceTo(new Vector3(1,1,1))<1e-6);
      assert.ok(mount.getWorldDirection(new Vector3()).dot(front)>.999);
      for(let i=1;i<=36;i++){
        step({speed:3.8,stride:3.8*i/60});
        assert.ok(mount.getWorldPosition(new Vector3()).distanceTo(hand('right'))<1e-5);
        assert.ok(mount.localToWorld(new Vector3(...support)).distanceTo(hand('left'))<.055);
      }
      step();

      const feet=['left','right'].map(side=>actor.getFootPoint(side,new Vector3()));
      for(const lead of ['right','left']){
        assert.ok(actor.punch());
        actor.setStreetGrip(null);
        assert.equal(actor.punch(),false);
        advance(15);
        const other=lead==='left'?'right':'left';
        assert.ok(hand(lead).sub(hand(other)).dot(front)>.19,lead+' fist leads at extension');
        assert.equal(mount.visible,false);
        for (const [i,side] of ['left','right'].entries())
          assert.ok(feet[i].distanceTo(actor.getFootPoint(side,new Vector3()))<.001);
        advance(18);
      }
      actor.setStreetGrip('launcher');
      advance(10);
      step({seat:.5,stepOut:.36});
      assert.equal(mount.visible,false);
      assert.equal(actor.punch(),false);
      step({traversal:{kind:'climb',rise:.85,phase:.4,lead:1,startY:0,rootY:.36,travel:.6,edge:.2,advance:.08}});
      assert.equal(mount.visible,false);
      assert.equal(actor.punch(),false);
    } finally { actor.dispose(); }
  }
});

test('only the walking player wears a fitted backpack that follows the moving chest',async()=>{
  for(const appearance of [{gender:'male',outfit:'puffer',shoulders:.6},{gender:'female',outfit:'yoga'}]){
    const actor=await loadOffline(appearance), pt=new Vector3();
    try{
      assert.equal(actor.root.getObjectByName('都市运动双肩包'),undefined);
      actor.pose({seat:1,stepOut:0});
      actor.setBackpackVisible(true);
      const bag=actor.root.getObjectByName('都市运动双肩包');
      assert.equal(bag.visible,false);
      assert.equal(bag.parent.name,'Chest');
      actor.pose({time:1});
      assert.ok(bag.visible);
      bag.geometry.computeBoundingBox();
      const box=bag.geometry.boundingBox, size=box.getSize(pt);
      assert.ok(size.x>.22 && size.x<.52 && size.y>.35 && size.y<.49,size.toArray());
      assert.ok(box.min.z<-.15 && box.max.z>.05,'straps extend over shoulders to the chest');
      assert.ok(new Box3().setFromObject(bag).max.y<actor.getEarPoint(pt).y);
      actor.root.rotation.y=-.78;
      actor.pose({time:1.1,speed:3.8,stride:.38});
      assert.ok(bag.getWorldPosition(new Vector3()).distanceTo(bag.parent.getWorldPosition(pt))<1e-6);
      assert.ok(bag.visible);
      actor.pose({time:1.2,traversal:{kind:'climb',rise:.95,phase:.4,lead:1,startY:0,rootY:.4,travel:.6,edge:.2,advance:.08}});
      assert.ok(bag.visible);
      actor.pose({time:1.3,seat:.42,stepOut:.36});
      assert.equal(bag.visible,false);
      actor.setBackpackVisible(false);
      actor.pose();
      assert.equal(bag.visible,false);
    } finally {actor.dispose();}
  }
});

test('the photographed driver is 1.80 m, fits the cars and grips their rims with the same arms', async () => {
  const actor = await loadOffline();
  try {
    const rest = skinBounds(actor);
    assert.ok(Math.abs(rest.min.y) < 0.00001 && Math.abs(rest.max.y - 1.8) < 0.00001);
    assert.ok(actor.standingFeet[0][0] < 0 && actor.standingFeet[1][0] > 0);
    const ears=actor.getEarPoint(new Vector3());
    assert.ok(ears.y>1.64 && ears.y<1.69);
    assert.ok(actor.getFootPoint('left',new Vector3()).x<actor.getFootPoint('right',new Vector3()).x);
    const mesh = actor.root.getObjectByProperty('isSkinnedMesh', true);
    const full = mesh.geometry;
    actor.setCockpit(true);
    assert.ok(mesh.geometry.index.count < full.index.count * 0.94);
    assert.equal(mesh.geometry.morphAttributes.position, full.morphAttributes.position);
    actor.setCockpit(false);

    for (const { id } of cars.filter(c => !c.twoWheeler && !c.aircraft)) {
      const meta = JSON.parse(await readFile(new URL('../dist/assets/models/' + id + '.json', import.meta.url)));
      const cab = getDriverCabin({ userData: { car: meta } }, id);
      const wheel = [cab.wheel[0] - cab.seat[0], cab.wheel[1], cab.wheel[2] - cab.seat[2]];
      const fit = cab.wheelFit;
      assert.ok(fit, id+' cockpit wheel');
      const neutralHeight = {};
      for (const turn of [0, -1, -.4, .4, 1]) {
        actor.pose({ seat: 1, hipAboveOrigin: cab.seat[1], wheel, wheelFit:fit, headroom: cab.ceiling, turn });
        for (const [side, sign] of [
          ['left', 1],
          ['right', -1],
        ]) {
          const target = new Vector3(...fit[side]).sub(new Vector3(...fit.center))
            .applyAxisAngle(new Vector3(...fit.axis), -turn*.83).add(new Vector3(...wheel));
          const grip = actor.getGripPoint(side, new Vector3());
          assert.ok(grip.distanceTo(target)<.019, id+' '+side+' / '+turn+' missed rim by '+grip.distanceTo(target));
          if (!turn) neutralHeight[side]=grip.y;
          else assert.ok((grip.y-neutralHeight[side])*Math.sign(turn)*sign > .02, id+' turns '+turn+' with '+side+' hand');
        }
      }
      assert.ok(skinBounds(actor).max.y < cab.ceiling, id + ' headroom');
    }
    const opts = { hipAboveOrigin: 0.36, headroom: 1.12, wheel: [0, 0.65, -0.32] };
    const one = await createSeatedDriver(opts),
      two = await createSeatedDriver(opts);
    assert.equal(one.root.geometry, two.root.geometry);
    assert.equal(one.root.geometry.index.count / 3, 2366);
    one.setSteering(-.55); two.setSteering(.275);
    assert.deepEqual(one.root.morphTargetInfluences,[1,0]);
    assert.deepEqual(two.root.morphTargetInfluences,[0,.5]);
    const p=new Vector3(), q=new Vector3();
    let movement=0;
    for (let i=0;i<one.root.geometry.attributes.position.count;i++)
      movement=Math.max(movement,one.root.getVertexPosition(i,p).distanceTo(two.root.getVertexPosition(i,q)));
    assert.ok(movement>.12, 'two drivers turn their own arms on the shared geometry');
    two.setSteering(0);
    assert.deepEqual(two.root.morphTargetInfluences,[0,0]);
    one.dispose();
    two.dispose();
  } finally {
    actor.dispose();
  }
});

test('the skinned shoes stay in the footwells after chassis motion and clear the sills in both directions', async () => {
  const avatar = await loadOffline();
  try {
    const mesh = avatar.root.getObjectByProperty('isSkinnedMesh', true);
    const skin = mesh.geometry.attributes.skinIndex, shoes = [], point = new Vector3();
    for (let i = 0; i < skin.count; i++) {
      if (/Foot|Toe/.test(mesh.skeleton.bones[skin.getX(i)].name)) shoes.push(i);
    }
    for (const car of cars.filter(c => !c.twoWheeler && !c.aircraft)) {
      const data = JSON.parse(await readFile(new URL('../dist/assets/models/'+car.id+'.json',import.meta.url)));
      const vehicle = new Group();
      vehicle.userData.car = {...data, dimensions:new Vector3(car.width,1.4,car.length)};
      const cab = getDriverCabin(vehicle, car.id);
      const door = {...cab, setOpen() {}, getHandlePosition(out, inside) {
        return out.fromArray(inside ? cab.innerHandle : cab.handle);
      }};
      const player = {heading:0, frontAngle:0, speed:0};
      const driver = new CarDriver({avatar,vehicle,door,race:{player,racers:[]},
        surfaces:{sample:(x,z,y) => ({y})},shadow:{update() {}}});
      function clear(seated) {
        avatar.root.updateMatrixWorld(true);
        const inverse = vehicle.matrixWorld.clone().invert().multiply(mesh.matrixWorld);
        for (const i of shoes) {
          mesh.getVertexPosition(i,point).applyMatrix4(inverse);
          if (seated) assert.ok(point.y >= driver.passage.floor - .003, car.id+' footwell');
          else if (-point.x >= driver.passage.inner && -point.x <= driver.passage.outer) {
            assert.ok(point.y >= driver.passage.sill + .015, car.id+' threshold at '+driver.t);
            assert.ok(driver.aperture > .98, car.id+' moving through a closing door');
          }
        }
      }
      // Pose without rendering a frame between chassis transforms.
      driver.update(.1,{},0,false);
      for (const [x,y,z,yaw] of [[120,3,-875,1.4],[-3200,8,1700,-.7]]) {
        vehicle.position.set(x,y,z);
        vehicle.rotation.set(.065,yaw,-.04,'YXZ');
        player.heading=-yaw;
        player.frontAngle=yaw>0 ? .55 : -.55;
        driver.update(.1,{},0,false);
        clear(true);
        for (const side of ['left','right']) {
          const fit = cab.wheelFit;
          const hand = vehicle.worldToLocal(avatar.getGripPoint(side,new Vector3()));
          const expected = new Vector3(...fit[side]).sub(new Vector3(...fit.center))
            .applyAxisAngle(new Vector3(...fit.axis), -Math.sign(player.frontAngle)*.83).add(new Vector3(...fit.center));
          assert.ok(hand.distanceTo(expected)<.019, car.id+' '+side+' hand on tilted chassis');
        }
      }
      driver.beginExit();
      for (let i=0; i<75; i++) { driver.update(2.9/72,{},0,false); clear(false); }
      assert.equal(driver.state,'walking');
      driver.interact();
      for (let i=0; i<102; i++) { driver.update(2.9/72,{},0,false); clear(driver.state==='driving'); }
      assert.equal(driver.state,'driving');
    }
  } finally { avatar.dispose(); }
});

test('walk and run cadence follows the retargeted stride and alternates with actual shoe contacts', async () => {
  const actor=await loadOffline();
  try {
    for (const [speed,lo,hi] of [[1.62,112,126],[4.45,173,192]]) {
      actor.pose({stride:0});
      const hits=[];
      for (let i=1;i<=540;i++) {
        const r=actor.pose({speed,stride:speed*i/60,time:i/60});
        if (r.footfall) hits.push([i/60,r.footfall]);
      }
      const cadence=60*(hits.length-1)/(hits.at(-1)[0]-hits[0][0]);
      assert.ok(cadence>=lo && cadence<=hi,'steps per minute at '+speed+' m/s: '+cadence);
      hits.slice(1).forEach((hit,i)=>assert.notEqual(hit[1],hits[i][1]));
    }
  } finally { actor.dispose(); }
});

test('the run has airborne contact and independent arm swing while the walk keeps a foot down', async () => {
  const actor = await loadOffline();
  try {
    const mesh = actor.root.getObjectByProperty('isSkinnedMesh', true);
    const shoes = [[], []];
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
      const name = mesh.skeleton.bones[mesh.geometry.attributes.skinIndex.getX(i)].name;
      if (name === 'LeftFoot' || name === 'RightFoot') shoes[name === 'LeftFoot' ? 0 : 1].push(i);
    }
    const p = new Vector3();
    for (const [speed, maxLift] of [
      [1.45, 0.004],
      [4.2, 0.08],
    ]) {
      let air = 0;
      const footfalls = [];
      actor.pose({ stride: 0 });
      for (let i = 0; i < 75; i++) {
        const { footfall } = actor.pose({ speed, stride: (speed * i) / 55, time: i / 55 });
        actor.root.updateMatrixWorld(true);
        if (footfall) footfalls.push(footfall);
        const ground = Math.min(
          ...shoes.map((indices) => {
            let low = Infinity;
            for (const id of indices)
              low = Math.min(low, mesh.getVertexPosition(id, p).applyMatrix4(mesh.matrixWorld).y);
            return low;
          }),
        );
        assert.ok(ground > -0.003 && ground < maxLift, 'shoe contact ' + ground);
        air = Math.max(air, ground);
      }
      assert.ok(footfalls.includes('left') && footfalls.includes('right'));
      if (speed > 3) assert.ok(air > 0.025);
    }
  } finally {
    actor.dispose();
  }
});


test('all wardrobe scans preserve a ground contact, morph the actual face and body, and seat with the selected helmet', async () => {
  for (const gender of ['female','male']) for (const outfit of ['sport','street','racing']) {
    const style={gender,outfit,helmet:'none'};
    const actor=await loadOffline(style);
    const mesh=actor.root.getObjectByProperty('isSkinnedMesh',true);
    const head=actor.root.getObjectByName('赛用全盔');
    const eyes=actor.root.getObjectByName('车手双眼');
    try {
      const bounds=skinBounds(actor);
      assert.ok(Math.abs(bounds.min.y)<.006 && Math.abs(bounds.max.y-1.8)<.005,gender+'/'+outfit+' height '+bounds.min.y+' '+bounds.max.y);
      const full=mesh.geometry;
      for(const [k,key] of ['faceWidth','jaw','nose','shoulders','waist','build'].entries()) {
        assert.ok(actor.setAppearance({...style,[key]:.8}));
        assert.equal(mesh.morphTargetInfluences[k+2],.8);
        assert.ok(full.morphAttributes.position[k+2].array.some(n=>Math.abs(n)>.008));
      }
      assert.ok(actor.setAppearance({...style,helmet:'red'}));
      assert.ok(head.visible && !eyes.visible);
      actor.setCockpit(true);
      assert.ok(!head.visible && !eyes.visible && mesh.geometry.index.count<full.index.count);
      actor.setCockpit(false);
      assert.ok(head.visible);
      const opts={hipAboveOrigin:.40,wheel:[0,.71,-.34],headroom:1.19,floorHeight:.12};
      actor.pose({...opts,seat:1});
      assert.ok(actor.getEyePoint(new Vector3()).toArray().every(Number.isFinite));
      const fitted=skinBounds(actor);
      assert.ok(fitted.min.y>opts.floorHeight-.005,gender+'/'+outfit+' pedal support '+fitted.min.y);
      const rimTarget=new Vector3(opts.wheel[0]-.163*Math.sin(1.23),opts.wheel[1]+.155*Math.cos(1.23),opts.wheel[2]-.045*Math.cos(1.23));
      assert.ok(actor.getGripPoint('left',new Vector3()).distanceTo(rimTarget)<.035,gender+'/'+outfit+' reach');
      for (const car of cars.filter(c=>!c.twoWheeler && !c.aircraft)) {
        const data=JSON.parse(await readFile(new URL('../dist/assets/models/'+car.id+'.json',import.meta.url)));
        const cab=getDriverCabin({userData:{car:data}},car.id), fit=cab.wheelFit;
        const wheel=[fit.center[0]-cab.seat[0],fit.center[1],fit.center[2]-cab.seat[2]];
        for (const turn of [-1,1]) {
          actor.pose({seat:1,hipAboveOrigin:cab.seat[1],headroom:cab.ceiling,wheel,wheelFit:fit,turn});
          for (const hand of ['left','right']) {
            const onRim=new Vector3(...fit[hand]).sub(new Vector3(...fit.center))
              .applyAxisAngle(new Vector3(...fit.axis),-turn*.83).add(new Vector3(...wheel));
            assert.ok(actor.getGripPoint(hand,new Vector3()).distanceTo(onRim)<.035,gender+'/'+outfit+' '+car.id+' '+hand);
          }
        }
      }
      const one=await createSeatedDriver(opts,{...style,helmet:'red',build:.25});
      const two=await createSeatedDriver(opts,{...style,helmet:'red',build:.25});
      assert.equal(one.root.geometry,two.root.geometry);
      assert.ok(one.root.getObjectByName('赛用全盔'));
      const helmet=one.root.getObjectByName('赛用全盔'), centre=helmet.quaternion.clone();
      one.setSteering(.55);
      assert.ok(helmet.quaternion.angleTo(centre)>.1 && two.root.getObjectByName('赛用全盔').quaternion.angleTo(centre)<1e-7);
      one.setSteering(0);
      assert.ok(helmet.quaternion.angleTo(centre)<1e-7);
      assert.ok(one.root.geometry.attributes.position.array.every(Number.isFinite));
      if (gender==='female') assert.equal(one.root.geometry.groups.length,4);
      one.dispose();two.dispose();
      for (const id of ['zx820rr','yadea','ninebot']) {
        const {riderFit:fit}=JSON.parse(await readFile(new URL('../dist/assets/models/'+id+'.json',import.meta.url)));
        const pair=([x,y,z])=>[-1,1].map(sign=>[sign*Math.abs(x)-fit.seat[0],y,z-fit.seat[2]]);
        const grips=pair(fit.grip);
        actor.pose({seat:1,hipAboveOrigin:fit.seat[1]+.08,headroom:2.5,grips,feet:pair(fit.foot),riderLean:id==='zx820rr'?.83:.17});
        const error=actor.getGripPoint('left',new Vector3()).distanceTo(new Vector3(...grips[0]));
        assert.ok(error<.05,gender+'/'+outfit+' '+id+' handlebars '+error);
      }
    } finally { actor.dispose(); }
  }
});

test('the portrait preset preserves the rider fit and the helmet and clothing use the edited rig', async () => {
  const { applyFacePreset, normalizeAppearance } = await import('../src/driver-appearance.js');
  const fit = normalizeAppearance({outfit:'jk',helmet:'carbon',visor:'raised',thigh:.42});
  const portrait = applyFacePreset(fit,'wonyoung');
  assert.equal(portrait.gender,'female');
  assert.equal(portrait.hair,'long');
  for (const field of ['outfit','helmet','visor','thigh']) assert.equal(portrait[field],fit[field]);
  const actor = await loadOffline(portrait);
  try {
    const body = actor.root.getObjectByProperty('isSkinnedMesh',true);
    const dress = actor.root.getObjectByName('驾驶员衣片');
    assert.ok(dress.children.length >= 3);
    assert.ok(dress.children.every(m=>m.skeleton === body.skeleton));
    assert.ok(actor.root.getObjectByName('车手双眼').visible);
    const leg = dress.children.find(m => m.name.includes('腿'));
    const original = leg.geometry.attributes.position.array.slice();
    assert.ok(actor.setAppearance({...portrait,thigh:-.8}));
    assert.ok(leg.geometry.attributes.position.array.some((n,i)=>Math.abs(n-original[i])>.001));
    actor.setCockpit(true);
    assert.equal(actor.root.getObjectByName('赛用全盔').visible,false);
    actor.setCockpit(false);
    assert.equal(actor.root.getObjectByName('赛用全盔').visible,true);
    actor.setAppearance({...portrait,visor:'smoke'});
    assert.equal(actor.root.getObjectByName('车手双眼').visible,false);
    const neutral = applyFacePreset(portrait,'scan');
    assert.equal(neutral.thigh,portrait.thigh);
    assert.equal(neutral.eyeWidth,0);
  } finally { actor.dispose(); }
});
