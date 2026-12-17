import bootBank from '../dist/assets/audio/armor-steps.json' with {type:'json'};
import { Footsteps } from './footsteps.js';
import { airLayer, gain, target } from './engine-voice.js';
import { ArmorFlightState, armorWalkSpeed, armorRunSpeed } from './armor-flight.js';

const clamp01 = n => Math.max(0,Math.min(1,n));
const smooth = (a,b,value) => {
  const t = clamp01((value-a)/(b-a));
  return t*t*(3-2*t);
};

// Retain one event per planted boot. Audio can be muted, paused or resumed
// between render frames; never replay a backlog or a contact from a teleport.
export class ArmorFootsteps extends Footsteps {
  constructor(ctx, destination) {
    super(ctx,destination,bootBank);
  }
  follow(flight, position, listener, field) {
    const count = flight.stepCount;
    if (flight.landed && this.flight === flight && count >= this.lastCount) {
      if (this.wasAirborne) {
        this.play({position:{x:position.x,y:flight.y+.02,z:position.z}, side:'left',
          surface:flight.walkSurface, gait:'run', speed:Math.min(4.5,1.7+.4*this.descent), level:1.25},listener,field);
      } else if (count > this.lastCount && flight.footPosition) {
        const speed = Math.abs(flight.groundSpeed);
        this.play({position:flight.footPosition, side:flight.lastFoot < 0 ? 'left' : 'right', speed,
          surface:flight.walkSurface, gait:flight.runMix > .42 ? 'run' : 'walk', level:1.9},listener,field);
      }
    }
    this.lastCount = count;
    this.flight = flight;
    this.wasAirborne = !flight.landed;
    this.descent = Math.max(0,-(flight.vy ?? 0));
  }
  silence() {
    super.silence();
    this.flight = null;
    this.wasAirborne = false;
  }
}

// Narrow, moving resonances give the discharge a pitch without a motor
// fundamental. Keep every audible component on the same high-passed path.
export class ArmorVoice {
  constructor(ctx, destination, noise) {
    this.ctx = ctx;
    this.output = gain(ctx,destination);
    this.highpass = ctx.createBiquadFilter();
    this.highpass.type = 'highpass';
    this.highpass.Q.value = -3.0103;
    this.highpass.frequency.value = 760;
    this.highpass.connect(this.output);
    this.lowpass = ctx.createBiquadFilter();
    this.lowpass.type = 'lowpass';
    this.lowpass.Q.value = -3.0103;
    this.lowpass.frequency.value = 4600;
    this.lowpass.connect(this.highpass);

    this.ion = airLayer(ctx,this.lowpass,noise,850,26);
    this.corona = airLayer(ctx,this.lowpass,noise,1510,14);
    const flicker = gain(ctx,this.lowpass,1);
    this.arc = airLayer(ctx,flicker,noise,3050,3.1);
    // Irregular electrical shimmer modulates only the upper band. The
    // control signal itself never reaches the speakers.
    this.flicker = flicker;
    this.ripple = airLayer(ctx,flicker.gain,noise,92,.85);
    this.ripple.volume.gain.value = 6.8 * Math.sqrt(ctx.sampleRate/48000);
  }
  update(engine, level, pan = 0, doppler = 1, cabinSeal = 0, flight) {
    const t = this.ctx.currentTime, thrust = clamp01(engine.load);
    const airborne = flight ? !flight.landed : engine.pedal > .01;
    const rise = clamp01((flight?.vy ?? 0)/60);
    const charge = Math.max(0,engine.pedal-thrust);
    const pitch = (800 + 420*thrust + 85*rise + 210*charge) * doppler;
    const scale = (1.6 + .56*thrust) * Math.sqrt(this.ctx.sampleRate/48000);
    // The field rises with demand, then settles as thrust catches up.
    // Coasting fast with low thrust does not add an airspeed roar.
    target(this.ion.filter.frequency,pitch,t,.065);
    target(this.corona.filter.frequency,pitch*(1.71+.095*thrust),t,.097);
    target(this.arc.filter.frequency,(2530+980*thrust+650*charge)*doppler,t,.047);
    target(this.ion.volume.gain,scale*(.76+.47*thrust),t,.055);
    target(this.corona.volume.gain,scale*(.27+.19*thrust+.28*charge),t,.045);
    target(this.arc.volume.gain,scale*(.055+.092*thrust+.16*charge),t,.028);
    target(this.output.gain,airborne ? level : 0,t,airborne ? .043 : .025);
  }
  stop() {
    if (this.closed) return;
    this.closed = true;
    const t = this.ctx.currentTime, end = t+.10;
    target(this.output.gain,0,t,.009);
    for (const layer of [this.ion,this.corona,this.arc,this.ripple]) layer.source.stop(end);
    setTimeout(() => {
      for (const node of [this.flicker,this.lowpass,this.highpass,this.output]) node.disconnect();
    },165);
  }
}

const stand = {x:0,z:0,heading:0};
export const armorPreviewEar = {x:0,y:1.36,z:1.85,right:{x:1,y:0,z:0},
  forward:{x:0,y:0,z:-1},up:{x:0,y:1,z:0}};

// The showroom uses the same distance-driven stride clock, take separation,
// propulsion envelope and planted-foot events as a trip around the city.
export function auditionArmor(engine, t, dt) {
  const f = engine.auditionFlight ??= new ArmorFlightState(0);
  const airborne = t >= 3.18 && t < 6.88;
  f.landed = !airborne;
  f.groundSpeed = t < 3.18
    ? (armorWalkSpeed+(armorRunSpeed-armorWalkSpeed)*smooth(1.40,1.92,t))*
      smooth(.08,.28,t)*(1-smooth(2.80,3.05,t)) : 0;
  f.stride(stand,f.groundSpeed*dt,dt);
  const fast = smooth(3.94,5.28,t)*(1-smooth(5.53,6.44,t));
  f.forwardSpeed = airborne ? (engine.spec.gearSpeeds.at(-1)/3.6)*fast : f.groundSpeed;
  const lift = smooth(3.18,3.96,t)*(1-smooth(6.18,6.88,t));
  const clearance = 3.2*lift;
  f.vy = dt>0 ? (clearance-f.height)/dt : 0;
  f.height = clearance;
  f.y = .28*lift;
  f.sprinting = fast>.45;
  f.supersonicDrive = fast>.55;
  f.thrust = airborne ? .34+.55*fast+.34*(1-smooth(3.18,3.84,t)) : 0;
  engine.updateThrusters(f.forwardSpeed,f.thrust,dt);
}
