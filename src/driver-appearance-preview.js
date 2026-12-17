import * as T from 'three';
import { bindPreviewDrag } from './preview-drag.js';
import { rendererAt } from './models.js';
import { createDriverAvatar } from './driver-avatar.js';

export function createAppearancePreview(host, onFreeRotate) {
  const { renderer, resize, environment } = rendererAt(host);
  const canvas = renderer.domElement;
  const priorStyle = canvas.style.cssText;
  const priorLabel = canvas.getAttribute('aria-label');
  const priorTabIndex = canvas.getAttribute('tabindex');
  canvas.style.cssText += ';display:block;width:100%;height:100%;';
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', '车手三维预览，横向拖动或按左右键旋转，滚轮、双指或加减键缩放');

  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  status.style.cssText = 'position:absolute;inset:auto 0 12%;text-align:center;color:#e3e6e8;pointer-events:none';
  host.append(status);

  const scene = new T.Scene();
  scene.background = new T.Color(0x22292f);
  scene.fog = new T.FogExp2(0x22292f, .047);
  scene.environment = environment;
  scene.environmentIntensity = .33;
  scene.add(new T.HemisphereLight(0xfffcf1, 0xb5bcc7, 1.03));
  function lamp(color, power, x, y, z) {
    const light = new T.DirectionalLight(color, power);
    light.position.set(x, y, z);
    scene.add(light);
  }
  lamp(0xfff6ee, 2.38, -3.6, 2.7, -4);
  lamp(0xe5edff, .84, 3, .5, -3.4);
  lamp(0xe7efff, 2.8, 2, 2.5, 3);

  const floor = new T.Mesh(
    new T.CircleGeometry(35, 96),
    new T.MeshStandardMaterial({ color: 0x242a30, roughness: .91 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.067;
  const plinth = new T.Mesh(
    new T.CylinderGeometry(.71, .72, .06, 96),
    new T.MeshStandardMaterial({ color: 0x394047, metalness: .36, roughness: .52 }),
  );
  plinth.position.y = -.033;
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 64;
  const pen = shadowCanvas.getContext('2d');
  const falloff = pen.createRadialGradient(32, 32, 1, 32, 32, 32);
  falloff.addColorStop(0, 'rgba(0,0,0,.78)');
  falloff.addColorStop(.45, 'rgba(0,0,0,.48)');
  falloff.addColorStop(1, 'rgba(0,0,0,0)');
  pen.fillStyle = falloff;
  pen.fillRect(0, 0, 64, 64);
  const shadow = new T.CanvasTexture(shadowCanvas);
  const sole = new T.PlaneGeometry(.24, .42).rotateX(-Math.PI / 2);
  const contact = new T.MeshBasicMaterial({map: shadow, transparent: true, depthWrite: false});
  const feet = [new T.Mesh(sole, contact), new T.Mesh(sole, contact)];
  const pivot = new T.Group();
  pivot.add(...feet);
  feet.forEach(foot => { foot.visible = false; });
  pivot.rotation.y = 0;
  scene.add(floor, plinth, pivot);

  const camera = new T.PerspectiveCamera(29, 1, .025, 70);
  const eye = new T.Vector3();
  let view = 'body', focusY=.92, visibleHeight=2.16, focusZ=0, elevation=.042, actor, desired, version = 0, loading = false;
  let frame = 0, updateFrame = 0, lastTime = 0, closed = false;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  function render(time) {
    frame = 0;
    if (closed || document.hidden || !host.clientWidth || !host.clientHeight) return;
    const dt = lastTime ? Math.min(.08, (time - lastTime) / 1000) : 1 / 60;
    lastTime = time;
    const aspect = host.clientWidth / host.clientHeight;
    // Fit both dimensions, even in a split panel narrower than the shoulders.
    if (actor) actor.getEyePoint(eye);
    else eye.set(0, 1.68, 0);
    const targets=view==='feet' ? [.132,Math.max(.39,.62/aspect),-.055,.32] :
      view==='legs' ? [.425,Math.max(1.01/Math.max(.62,1-97/host.clientHeight),.56/aspect),0,.047] :
      view==='helmet' ? [eye.y-.025,Math.max(.51,.41/aspect),-.09,.019] :
      view==='face' ? [eye.y-.010,Math.max(.365,.293/Math.max(.56,1-105/host.clientHeight),.305/aspect),-.075,.016] :
        [.983,Math.max(2.07/Math.max(.58,1-104/host.clientHeight),.90/aspect),0,.035];
    let moving=false;
    function approach(from,to) {
      if(reduced.matches||Math.abs(from-to)<.001) return to;
      moving=true;return T.MathUtils.damp(from,to,12,dt);
    }
    [focusY,visibleHeight,focusZ,elevation]=[focusY,visibleHeight,focusZ,elevation].map((n,i)=>approach(n,targets[i]));
    // A longer portrait lens limits perspective distortion at nose and ears.
    const fov=view==='face'?16:29;
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    const distance=visibleHeight/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
    camera.position.set(0,focusY+elevation*distance,focusZ-distance);
    camera.lookAt(0,focusY,focusZ);
    renderer.render(scene, camera);
    if (moving) schedule();
    else lastTime = 0;
  }
  function schedule() {
    if (!frame && !closed) frame = requestAnimationFrame(render);
  }
  function layout() {
    if (!host.clientWidth || !host.clientHeight || closed) return;
    resize(1.75);
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.updateProjectionMatrix();
    schedule();
  }
  const observer = new ResizeObserver(layout);
  observer.observe(host);
  function alignContacts(){
    actor.standingFeet.forEach(([x,,z],i)=>{
      feet[i].position.set(x,-.002,z);
      feet[i].visible=true;
    });
  }

  // Only start a new rig when the existing scan cannot carry this outfit.
  // Keep displaying the current rig until its replacement is actually ready.
  async function refresh() {
    updateFrame = 0;
    if (closed || loading || !desired) return;
    const requested = version;
    try {
      const period=desired.periodPreview;
      if (actor && !!actor.period===period && actor.setAppearance(desired)) {
        alignContacts();
        status.textContent = '';
        schedule();
        return;
      }
      loading = true;
      if (!actor) status.textContent = '正在载入车手…';
      const next = period
        ? await (await import('./shanghai1936/period-driver.js')).createPeriodDriver(desired,true)
        : await createDriverAvatar(desired);
      if (closed || (requested !== version && (period!==desired.periodPreview || !next.setAppearance(desired)))) {
        next.dispose();
        return;
      }
      actor?.dispose();
      actor = next;
      pivot.add(actor.root);
      alignContacts();
      status.textContent = '';
      schedule();
    } catch (error) {
      if (!closed && requested === version) {
        status.textContent = '车手模型载入失败，请重新选择外观';
        console.warn('车手预览载入失败', error);
      }
    } finally {
      loading = false;
      if (!closed && requested !== version && !updateFrame) updateFrame = requestAnimationFrame(refresh);
    }
  }

  const events = new AbortController();
  const opts = { signal: events.signal };
  function zoom(factor) {
    camera.zoom = T.MathUtils.clamp(camera.zoom / factor,.65,3.5);
    camera.updateProjectionMatrix();
    schedule();
  }
  const drag = bindPreviewDrag(canvas,delta=>{
    onFreeRotate?.();
    pivot.rotation.y += delta;
    schedule();
  },zoom);
  canvas.addEventListener('keydown', e => {
    if (!e.ctrlKey && !e.metaKey && ['+','=','-','0'].includes(e.key)) {
      e.preventDefault();
      zoom(e.key==='0' ? camera.zoom : e.key==='-' ? 1.25 : .8);
      return;
    }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    onFreeRotate?.();
    pivot.rotation.y += e.key === 'ArrowLeft' ? -.16 : .16;
    schedule();
  }, opts);
  window.addEventListener('driver-appearance-texture', schedule, opts);
  canvas.addEventListener('webglcontextrestored', layout, opts);
  document.addEventListener('visibilitychange', schedule, opts);
  layout();

  return {
    zoom,
    resetZoom() { zoom(camera.zoom); },
    set(appearance,periodPreview=false) {
      if (closed) return;
      desired = { ...appearance,periodPreview };
      version++;
      if (!updateFrame && !loading) updateFrame = requestAnimationFrame(refresh);
    },
    setView(next) {
      if (view !== next) zoom(camera.zoom);
      view = next;
      schedule();
    },
    setAngle(angle) {
      pivot.rotation.y = {front:0, quarter:.69, side:-Math.PI / 2, right:Math.PI / 2, back:Math.PI}[angle] ?? 0;
      schedule();
    },
    dispose() {
      if (closed) return;
      closed = true;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(updateFrame);
      events.abort();
      drag.dispose();
      observer.disconnect();
      actor?.dispose();
      for (const mesh of [floor, plinth]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      sole.dispose();
      contact.dispose();
      shadow.dispose();
      status.remove();
      canvas.style.cssText = priorStyle;
      for (const [key, value] of [['aria-label', priorLabel], ['tabindex', priorTabIndex]]) {
        if (value === null) canvas.removeAttribute(key);
        else canvas.setAttribute(key, value);
      }
      canvas.remove();
    },
  };
}
