// Keep both edges of a tap even if the renderer never saw the button down.
// Keyboard and touch share one effective pair, including overlapping sources.
export class SteeringButtons {
  constructor() { this.clear(); }
  clear() {
    this.edges = [];
    this.held = this.sampled = {left:false, right:false};
  }
  set(left, right, time) {
    if (left === this.held.left && right === this.held.right) return;
    this.held = {left, right};
    this.edges.push({time:Math.max(time, this.edges.at(-1)?.time ?? time), held:this.held});
  }
  read(start, end) {
    let used = 0, cursor = start, spans;
    // A mobile browser can deliver a complete gesture after its original
    // render frame. Fit the unseen edges before the next on-time edge,
    // preserving their durations whenever that frame has enough room.
    let late = 0;
    while (late < this.edges.length && this.edges[late].time <= start) late++;
    const overdue = late > 1 ? this.edges[late-1].time - this.edges[0].time : 0;
    const room = Math.min(end, this.edges[late]?.time ?? end) - start;
    const scale = overdue > 0 ? Math.min(1, room / overdue) : 0;
    for (const edge of this.edges) {
      if (edge.time > end) break;
      const time = used < late ? start + (edge.time-this.edges[0].time)*scale : edge.time;
      if (time > cursor) {
        (spans ??= []).push({...this.sampled, until:(time-start)/(end-start)});
        cursor = time;
      }
      this.sampled = edge.held;
      used++;
    }
    if (used) this.edges.splice(0, used);
    if (spans && cursor < end) spans.push({...this.sampled, until:1});
    return {...this.sampled, steeringSpans:spans};
  }
}

// Replay the measured press/release times inside the normal physics steps.
// Relative intervals also work when the simulation caps a long render frame.
export function stepSteeringFrame(input, dt, step, maxStep=1/60) {
  let elapsed = 0;
  function until(end, keys) {
    while (end - elapsed > 1e-12) {
      const sub = Math.min(maxStep, end - elapsed);
      step(sub, keys);
      elapsed += sub;
    }
  }
  if (!input.steeringSpans) until(dt, input);
  else for (const span of input.steeringSpans)
    until(dt * span.until, {...input, left:span.left, right:span.right});
}

// Measure the walk / flight stick in CSS pixels, even on scaled mobile HUDs.
export function moveAnalogStick(stick, box, clientX, clientY) {
  const radius = box.width * .36;
  const dx = clientX - box.left - box.width / 2, dy = clientY - box.top - box.height / 2;
  const distance = Math.hypot(dx, dy), scale = Math.max(radius, distance, 1);
  const dead = distance < radius * .12;
  stick.x = dead ? 0 : dx / scale;
  stick.forward = dead ? 0 : -dy / scale;
  return radius;
}

// Both maps feed the same keyboard, pedal, tilt and joystick mapping.
export function drivingInput(has,held,steering,tilt,stick,armor) {
  return {
    ...steering,
    tilt,
    gas: has('KeyW', 'ArrowUp') || held('gas') || held('fly-forward'),
    ascend: has('KeyE') || held('ascend'),
    descend: has('KeyQ') || held('descend'),
    freeRev: has('KeyM') || held('free-rev'),
    brake: held('brake'),
    brakeReverse: has('KeyS', 'ArrowDown'),
    handbrake: has('Space') || held('flight-hover'),
    reverse: has('KeyR') || held('reverse') || held('fly-back'),
    supersonic: armor && (has('KeyK') || held('armor-mach')),
    boost: has('ShiftLeft', 'ShiftRight', 'KeyN') || held('boost'),
    streetFire: has('KeyK') || held('street-fire'),
    walkX: Number(has('KeyD', 'ArrowRight')) - Number(has('KeyA', 'ArrowLeft')) || stick.x,
    walkForward: Number(has('KeyW', 'ArrowUp')) - Number(has('KeyS', 'ArrowDown')) || stick.forward,
    run: has('ShiftLeft', 'ShiftRight') || held('run') || held('armor-fast'),
  };
}

// Use sub-frame button timing on the road. Flight integrates its own yaw,
// and a walking stick must keep its independent analog axes.
export function driveFrame(has,held,buttons,start,end,tilt,stick,vehicle){
  const input=drivingInput(has,held,buttons.read(start,end),tilt,stick,vehicle.armor);
  if(vehicle.aircraft)input.steeringSpans=undefined;
  return input;
}
