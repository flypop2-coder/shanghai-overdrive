import * as T from 'three';
import { bindPreviewDrag } from './preview-drag.js';
import { rendererAt } from './models.js';
import {driverHeight} from './driver-appearance.js';
import { createDriverAvatar } from './driver-avatar.js';

export function createAppearancePreview(host, onFreeRotate) {
  const { renderer, resize, environment } = rendererAt(host);
  const canvas = renderer.domElement;
  const priorStyle = canvas.style.cssText;
  const priorLabel = canvas.getAttribute('aria-label');
  const priorTabIndex = canvas.getAttribute('tabindex');
  canvas.style.cssText += ';display:block;width:100%;height:100%;';
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', '车手三维预览，横向拖动或按左右键旋转，纵向拖动或按上下键调整俯仰或观察高度，滚轮、双指或加减键缩放，双击或按 0 复位');

  const status = document.createElement('span');
  status.setAttribute('role', 'status');
  status.style.cssText = 'position:absolute;inset:auto 0 12%;text-align:center;color:#e3e6e8;pointer-events:none';
  host.append(status);

  const scene = new T.Scene();
  // A soft studio sweep behind the model, independent of orbit and zoom.
  const sweep=document.createElement('canvas');
  sweep.width=sweep.height=512;
  const ctx=sweep.getContext('2d');
  const light=ctx.createRadialGradient(245,226,0,256,248,356);
  light.addColorStop(0,'#64707a'); light.addColorStop(.65,'#37404a'); light.addColorStop(1,'#1d242c');
  ctx.fillStyle=light;ctx.fillRect(0,0,512,512);
  const backdrop=new T.CanvasTexture(sweep);
  backdrop.colorSpace=T.SRGBColorSpace;
  scene.background=backdrop;
  scene.fog = new T.FogExp2(0x3d4750, .088);
  scene.environment = environment;
  scene.environmentIntensity = .46;
  scene.add(new T.HemisphereLight(0xfffcf1, 0xb5bcc7, 1.03));
  function lamp(color, power, x, y, z) {
    const light = new T.DirectionalLight(color, power);
    light.position.set(x, y, z);
    scene.add(light);
  }
  lamp(0xfff6ee, 2.38, -3.6, 2.7, -4);
  lamp(0xe5edff, .84, 3, .5, -3.4);
  lamp(0xe7efff, 3.0, 2, 2.5, 3);
  lamp(0xf7fcff, 1.05, -3, 1.4, 1.4);

  const floor = new T.Mesh(
    new T.CircleGeometry(14, 96),
    new T.MeshStandardMaterial({ color: 0x171e24, roughness: .91 }),
  );
  floor.material.transparent=true;
  floor.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a*=1.-smoothstep(6.,12.,length(vViewPosition));\n#include <opaque_fragment>');
  };
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.067;
  const plinth = new T.Mesh(
    new T.CylinderGeometry(.66, .68, .06, 96),
    new T.MeshStandardMaterial({ color: 0x2a3239, metalness: .36, roughness: .52 }),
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
  const rim=new T.Mesh(new T.RingGeometry(.622,.626,128),
    new T.MeshBasicMaterial({color:0xc2d768,toneMapped:false}));
  rim.rotation.x=-Math.PI/2;
  rim.position.y=-.002;
  scene.add(floor, plinth, rim, pivot);

  const camera = new T.PerspectiveCamera(29, 1, .025, 70);
  const eye = new T.Vector3();
  let view = 'body', focusY=.92, visibleHeight=2.16, focusZ=0, elevation=.042, actor, desired, version = 0, loading = false;
  let vertical='tilt', pitch=0, pan=0, subjectHeight=1.8;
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
    // Use one frame for all shoes. A raised sole moves the character
    // up in world space without shrinking the body to fill the frame.
    const height=actor?driverHeight(actor.root.userData.appearance):1.8;
    subjectHeight=height;
    // Shared stage for the six drivers. Only expand for custom tall builds.
    const frameHeight=Math.max(1.83,height);
    const lift=actor?actor.root.userData.height-height:0;
    const hip=actor?.standingHip!=null?actor.standingHip-lift:height*.54;
    const safe=Math.min(.25,54/host.clientHeight), room=1/(1-safe);
    const shift=safe*.5*room;
    // Reserve a strip under the shoes for the camera rail. Reframe from
    // the posed pelvis and crown, including the current footwear lift.
    const targets=view==='feet' ? [.138-shift*.37,Math.max(.39*room,.64/aspect),-.055,.32] :
      view==='legs' ? [hip*(.52-shift),Math.max(hip*1.13*room,.61/aspect),0,.047] :
      view==='waist' ? [hip+lift-.72*shift,Math.max(.76*room,.8/aspect),0,.028] :
      view==='helmet' ? [eye.y-.018-.48*shift,Math.max(.54*room,.48/aspect),-.065,.019] :
      view==='face' ? [eye.y-.034-.36*shift,Math.max(.375*room,.37/aspect),-.04,.038] :
        [frameHeight*(.51-shift)+.023,Math.max((frameHeight+.196)*room,.86/aspect),0,.025];
    let moving=false;
    function approach(from,to) {
      if(reduced.matches||Math.abs(from-to)<.001) return to;
      moving=true;return T.MathUtils.damp(from,to,12,dt);
    }
    [focusY,visibleHeight,focusZ,elevation]=[focusY,visibleHeight,focusZ,elevation].map((n,i)=>approach(n,targets[i]));
    // A longer portrait lens limits perspective distortion at nose and ears.
    const fov=view==='face'?16:view==='body'?21:29;
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    const distance=visibleHeight/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
    const target=T.MathUtils.clamp(focusY+pan,.065,height+.048);
    // Orbit a point on the driver. Keep the radius constant and avoid
    // slipping below the plinth, including after dragging down from a closeup.
    const lower=Math.asin(T.MathUtils.clamp((.072-target)/distance,-1,1));
    const angle=T.MathUtils.clamp(elevation+pitch,Math.max(lower,-.37),.78);
    camera.position.set(0,target+Math.sin(angle)*distance,focusZ-Math.cos(angle)*distance);
    camera.lookAt(0,target,focusZ);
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

  // Only changing the base rig or period calls for a replacement.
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
  function resetCamera(){
    pitch=pan=0;
    zoom(camera.zoom);
  }
  function moveVertical(d,mode=vertical){
    if(mode==='height'){
      // Pan in screen units, even when the user changes focal length.
      pan=T.MathUtils.clamp(pan+d/1.5*visibleHeight/camera.zoom,.065-focusY,subjectHeight+.048-focusY);
    }else{
      const radius=visibleHeight/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2)));
      const floorAngle=Math.asin(T.MathUtils.clamp((.072-focusY-pan)/radius,-1,1));
      pitch=T.MathUtils.clamp(pitch+d,Math.max(floorAngle,-.37)-elevation,.78-elevation);
    }
    schedule();
  }
  const drag = bindPreviewDrag(canvas,delta=>{
    onFreeRotate?.();
    pivot.rotation.y += delta;
    schedule();
  },zoom,{tilt:moveVertical});
  canvas.addEventListener('dblclick',resetCamera,opts);
  canvas.addEventListener('keydown', e => {
    if(e.ctrlKey || e.metaKey || e.altKey)return;
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){
      e.preventDefault();
      const mode=e.shiftKey?'height':vertical;
      moveVertical((e.key==='ArrowUp'?1:-1)*(mode==='height'?.105:.075),mode);
      return;
    }
    if (['+','=','-','0'].includes(e.key)) {
      e.preventDefault();
      if(e.key==='0') resetCamera(); else zoom(e.key==='-' ? 1.25 : .8);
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
    resetZoom:resetCamera,
    setVertical(mode){vertical=mode;},
    set(appearance,periodPreview=false) {
      if (closed) return;
      desired = { ...appearance,periodPreview };
      version++;
      if (!updateFrame && !loading) updateFrame = requestAnimationFrame(refresh);
    },
    setView(next) {
      if (view !== next) resetCamera();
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
      for (const mesh of [floor, plinth, rim]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      sole.dispose();
      contact.dispose();
      backdrop.dispose();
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
