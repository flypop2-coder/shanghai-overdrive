import * as T from 'three';
import { wheelZoomFactor } from './menu-zoom.js';

// Track a short history in event time so a flick and a drag-then-hold are
// distinguishable even when several touch samples arrive in one rendered frame.
export function bindPreviewDrag(canvas, turn, zoom, { tilt, brake, release } = {}) {
  const points = new Map(), history = [];
  let direction = 0;
  const handlers = new AbortController();
  const options = { signal: handlers.signal };
  const radiansPerPixel = () => (2 * Math.PI) / Math.max(240, canvas.clientWidth * 0.8);
  const span = () => {
    const [a, b] = points.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  function sample(x, t) {
    const last = history.at(-1);
    if (last && t <= last.t) {
      if (t === last.t) last.x = x;
      return;
    }
    if (!last) direction = 0;
    else if (Math.abs(x - last.x) > 1) {
      const nextDirection = Math.sign(x - last.x);
      // A deliberate reversal launches in its new direction.
      if (direction && nextDirection !== direction) history.splice(0, history.length - 1);
      direction = nextDirection;
    }
    history.push({ x, t });
    while (history.length > 2 && history[1].t <= t - 110) history.shift();
  }
  function launchSpeed() {
    if (history.length < 2) return 0;
    const first = history[0], second = history[1], last = history.at(-1);
    const start = Math.max(first.t, last.t - 110);
    const x0 = T.MathUtils.lerp(first.x, second.x, (start - first.t) / (second.t - first.t));
    const dx = last.x - x0;
    return Math.abs(dx) < 2 ? 0 : dx * radiansPerPixel() * 1000 / Math.max(12, last.t - start);
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || points.size === 2) return;
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    brake?.();
    if (canvas.tabIndex >= 0) canvas.focus({preventScroll:true});
    history.length = 0;
    if (release && points.size === 1) sample(e.clientX, e.timeStamp);
    canvas.setPointerCapture(e.pointerId);
    e.preventDefault();
  }, options);

  function move(e) {
    const old = points.get(e.pointerId);
    if (!old) return;
    const prevSpan = points.size === 2 ? span() : 0;
    const dx = e.clientX - old.x, dy = e.clientY - old.y;
    old.x = e.clientX;
    old.y = e.clientY;
    if (points.size === 1) {
      if (release) {
        for (const p of e.getCoalescedEvents?.() ?? []) sample(p.clientX, p.timeStamp);
        sample(e.clientX, e.timeStamp);
      }
      if (dx) turn(dx * radiansPerPixel());
      if (dy) tilt?.(dy * 1.50 / Math.max(240, canvas.clientHeight));
    } else {
      const next = span();
      if (prevSpan > 2 && next > 2 && next !== prevSpan) zoom(prevSpan / next);
    }
    e.preventDefault();
  }
  canvas.addEventListener('pointermove', move, options);
  canvas.addEventListener('pointerup', (e) => {
    if (!points.has(e.pointerId)) return;
    move(e);
    const speed = points.size === 1 ? launchSpeed() : 0;
    points.delete(e.pointerId);
    history.length = 0;
    if (points.size) sample(points.values().next().value.x, e.timeStamp);
    else release?.(speed);
  }, options);

  function cancel() {
    const ids = [...points.keys()];
    points.clear();
    history.length = 0;
    brake?.();
    for (const id of ids)
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }
  for (const event of ['pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(event, e => { if (points.has(e.pointerId)) cancel(); }, options);
  }
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoom(wheelZoomFactor(e,canvas.clientHeight));
  }, { ...options, passive: false });
  canvas.ownerDocument.defaultView.addEventListener('blur', cancel, options);
  canvas.ownerDocument.addEventListener?.('visibilitychange', () => {
    if (canvas.ownerDocument.hidden) cancel();
  }, options);
  return {
    get active() { return points.size > 0; },
    cancel,
    dispose() { handlers.abort(); cancel(); },
  };
}
