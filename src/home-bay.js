import * as T from 'three';
import { createCar, preloadCar, releaseCar, rendererAt, spinRotors } from './models.js';
import { bindPreviewDrag as bindTurntable } from './preview-drag.js';
export { bindTurntable };
import { ExhibitOrbit } from './exhibit-orbit.js';
import { ExhibitTurntable } from './exhibit-turntable.js';
import { bakeContact } from './garage-contact.js';
import { garageSpace, loadGalleryLighting } from './harbor-garage.js';
import { loadGarageBuilding } from './north-bund-garage.js';
import { northBundGarageSite as site } from './north-bund-garage-site.js';

const defaultYaw = 2.235;
const stand = new T.Vector3(site.parkingLocal[0], 0, site.parkingLocal[1]);
const fullTurn = Math.PI * 2;

let entryBuilding;
export function preloadHomeBay(id) {
  entryBuilding ??= loadGarageBuilding({local:true}).catch(error => { entryBuilding = null; throw error; });
  return Promise.allSettled([entryBuilding, loadGalleryLighting(), preloadCar(id)]);
}

export function createHomeBay(host, { onSpace, onReady, onError, onMusicPose, autoRotate = false }) {
  const { renderer, resize, environment } = rendererAt(host);
  const previousExposure = renderer.toneMappingExposure;
  renderer.toneMappingExposure = 0.97;
  const orbit = new ExhibitOrbit(stand);
  const { camera } = orbit;
  const parked = {x:0,z:0,road:{y:0},car:{}};
  const listener = {position:camera.position,right:new T.Vector3(),musicInterior:0};
  const shadow = renderer.shadowMap;
  const savedShadow = {
    enabled: shadow.enabled,
    autoUpdate: shadow.autoUpdate,
    needsUpdate: shadow.needsUpdate,
  };
  shadow.enabled = true;
  shadow.autoUpdate = false;

  let space, cityView, finishedLighting = false,
    car,
    closed = false,
    ticket = 0,
    frame = 0;
  const table = new ExhibitTurntable();
  table.angle = defaultYaw;
  let previousFrame = null, deck;
  const loading = new Set();
  let contact, settleTimer;
  let inspecting = false;
  const render = (now = performance.now()) => {
    frame = 0;
    if (closed || !space || document.hidden || !host.clientWidth || !host.clientHeight) {
      previousFrame = null;
      return;
    }
    if (car && !gesture.active && (autoRotate || table.momentum)) {
      const dt = previousFrame === null ? 0 : Math.max(0, (now - previousFrame) / 1000);
      previousFrame = Math.max(previousFrame ?? now, now);
      table.advance(Math.min(dt, .35), autoRotate);
      applyHeading();
      moving();
      if (autoRotate || table.momentum) schedule();
    } else previousFrame = null;
    if (car && onMusicPose) {
      parked.car.id = car.userData.modelId;
      parked.car.armor = Boolean(car.userData.car.armor);
      parked.x = car.position.x;
      parked.z = car.position.z;
      parked.road.y = car.position.y;
      listener.right.set(1,0,0).applyQuaternion(camera.quaternion);
      onMusicPose(parked,listener,0,now/1000);
    }
    cityView?.update(now / 1000);
    renderer.render(space.scene, camera);
  };
  function schedule() {
    if (!closed && !document.hidden && !frame) frame = requestAnimationFrame(render);
  }
  function drawNow() {
    cancelAnimationFrame(frame);
    render();
  }
  function moving() {
    if (!inspecting) {
      inspecting = true;
      resize();
    }
    clearTimeout(settleTimer);
    if (table.momentum || (autoRotate && car && !gesture.active)) return;
    settleTimer = setTimeout(() => {
      if (closed) return;
      inspecting = false;
      resize(2.4);
      schedule();
    }, 140);
  }
  function applyHeading() {
    if (car) car.rotation.y = table.angle;
    if (deck) deck.rotation.y = table.angle;
    space?.updateShadow();
    shadow.needsUpdate = true;
  }
  function zoom(factor) {
    moving();
    camera.zoom = T.MathUtils.clamp(camera.zoom / factor, 0.66, 2.45);
    camera.updateProjectionMatrix();
    schedule();
  }
  const gesture = bindTurntable(renderer.domElement, (delta) => {
    table.angle = (table.angle + delta) % fullTurn;
    applyHeading();
    moving();
    schedule();
  }, zoom, {
    tilt(delta) {
      orbit.setElevation(orbit.elevation + delta);
      moving();
      schedule();
    },
    brake() {
      const wasMoving = table.momentum !== 0 || (autoRotate && car);
      previousFrame = null;
      table.momentum = 0;
      if (!closed && wasMoving) {
        moving();
        schedule();
      }
    },
    release(speed) {
      if (!car) return;
      table.release(speed);
      previousFrame = performance.now();
      schedule();
    },
  });
  function layout() {
    const w = host.clientWidth, h = host.clientHeight;
    if (closed || !w || !h) return;
    resize(inspecting ? 1.55 : 2.4);
    orbit.fit(w, h, car?.userData.car);
    schedule();
  }
  function visibilityChanged() {
    previousFrame = null;
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else schedule();
  }
  document.addEventListener('visibilitychange', visibilityChanged);
  const observer = new ResizeObserver(layout);
  observer.observe(host);
  const restored = () => {
    if (car) fitContact(car);
    if (finishedLighting) space.capture();
    shadow.needsUpdate = true;
    layout();
  };
  renderer.domElement.addEventListener('webglcontextrestored', restored);
  layout();

  const pendingBuilding = entryBuilding ?? loadGarageBuilding({local:true, wanted: () => !closed});
  entryBuilding = null;
  const spaceReady = pendingBuilding.then(building => {
    if (closed || !building) { building?.dispose(); return false; }
    space = garageSpace(renderer,building,camera,environment);
    deck = space.deck;
    applyHeading();
    layout();
    drawNow();
    onSpace?.();
    return true;
  }).catch(() => {
    if (!closed) onError?.(null, '车库载入失败');
    return false;
  });
  spaceReady.then(async ready => {
    if (!ready || closed) return;
    const [{createGarageCityView}, lighting] = await Promise.all([
      import('./garage-city-view.js'), loadGalleryLighting().then(() => true, () => false),
    ]);
    if (closed) return;
    if (lighting) space.addSoftboxes();
    cityView = createGarageCityView({onChange:schedule});
    space.scene.add(cityView.group);
    await cityView.ready;
    if (closed) return;
    space.capture();
    finishedLighting = true;
    shadow.needsUpdate = true;
    schedule();
  }).catch(() => {
    if (!closed) onError?.(null, '车库窗外街区载入失败');
  });

  function detachCar() {
    if (!car) return;
    contact?.dispose();
    contact = null;
    car.removeFromParent();
    space.clearFinishes();
    releaseCar(car);
    car = null;
  }
  function fitContact(model) {
    contact?.dispose();
    contact = bakeContact(renderer, model);
    model.add(contact.mesh);
  }
  // One slow model must not block the next selection. Bound simultaneous
  // decodes on mobile, and discard superseded selections before allocating a car.
  async function loadRequested(id, version) {
    while (loading.size >= 2) {
      await Promise.race(loading);
      if (closed || version !== ticket) return null;
    }
    const pending = createCar(id),
      settled = pending.then(
        () => {},
        () => {},
      );
    loading.add(settled);
    try {
      return await pending;
    } finally {
      loading.delete(settled);
    }
  }
  return {
    async select(id) {
      const nextTicket = ++ticket;
      try {
        if (closed) return;
        if (car?.userData.modelId === id) {
          onReady?.(id);
          return;
        }
        gesture.cancel();
        const next = await loadRequested(id, nextTicket);
        if (!next) return;
        if (!(await spaceReady) || closed || nextTicket !== ticket) {
          releaseCar(next);
          return;
        }
        detachCar();
        car = next;
        car.name = 'home-' + id;
        car.position.copy(stand);
        table.load(id, car.userData.car);
        applyHeading();
        car.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = ![].concat(o.material).some((m) => m.transparent);
          o.receiveShadow = true;
        });
        space.mountCar(car);
        fitContact(car);
        shadow.needsUpdate = true;
        layout();
        drawNow();
        onReady?.(id);
      } catch {
        if (!closed && nextTicket === ticket) {
          detachCar();
          shadow.needsUpdate = true;
          schedule();
          onError?.(id, '车型载入失败');
        }
      }
    },
    zoom,
    resetZoom() { zoom(camera.zoom); },
    setAutoRotate(enabled) {
      autoRotate = enabled;
      previousFrame = null;
      if (!enabled) table.momentum = 0;
      moving();
      schedule();
    },
    updateRotors(engine, dt, flight) {
      const rig = car?.userData.car;
      if (rig?.armor) rig.armor.update(dt,flight,Math.abs(flight?.groundSpeed || flight?.forwardSpeed || 0));
      else if (rig?.rotors) spinRotors(rig, engine, dt);
      else return;
      if (engine) moving();
      else shadow.needsUpdate = true;
      schedule();
    },
    reset() {
      gesture.cancel();
      orbit.reset();
      table.angle = defaultYaw;
      applyHeading();
      schedule();
    },
    dispose() {
      closed = true;
      clearTimeout(settleTimer);
      cancelAnimationFrame(frame);
      cityView?.dispose();
      observer.disconnect();
      document.removeEventListener('visibilitychange', visibilityChanged);
      gesture.dispose();
      renderer.domElement.removeEventListener('webglcontextrestored', restored);
      detachCar();
      space?.dispose();
      Object.assign(shadow, savedShadow);
      renderer.toneMappingExposure = previousExposure;
      renderer.domElement.remove();
    },
  };
}
