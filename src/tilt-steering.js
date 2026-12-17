const radians = Math.PI / 180;
const deadZone = 3, fullLock = 35;
const orientationPriorityMs = 320;

// Project world up onto the screen's right edge. A lowered right edge steers right.
function screenBank(upX, upY, screenAngle) {
  const angle = screenAngle * radians;
  const down = -upX * Math.cos(angle) + upY * Math.sin(angle);
  return Math.asin(Math.max(-1, Math.min(1, down))) / radians;
}

export class TiltSteering {
  constructor(host, onStatus) {
    this.host = host;
    this.onStatus = onStatus;
    this.status = 'idle';
    this.generation = 0;
    this.value = 0;
    this.permissions = new Map();
    this.onOrientation = event => {
      const {beta,gamma} = event;
      if (!Number.isFinite(beta) || !Number.isFinite(gamma)) return;
      this.onRotation();
      const bank = screenBank(-Math.cos(beta*radians)*Math.sin(gamma*radians), Math.sin(beta*radians), this.angle);
      const now = this.now();
      const absolute = event.type === 'deviceorientationabsolute';
      const reading = this.orientations[absolute ? 1 : 0];
      if (reading.bank == null || Math.abs(bank-reading.bank) >= .35) {
        reading.bank = bank;
        reading.changed = now;
      }
      // Some mobile browsers fire just one pose, or repeat a frozen pose.
      // Neither may pin the wheel while another channel measures a real turn.
      if (absolute && now-this.orientations[0].changed < orientationPriorityMs) return;
      if (now-reading.changed >= orientationPriorityMs &&
          (now-this.gravityAt < 850 || now-this.orientations[1].changed < orientationPriorityMs)) return;
      this.orientationAt = reading.changed;
      this.sample(bank);
    };
    this.onMotion = event => this.gravity(event.accelerationIncludingGravity, event.timeStamp, true);
    this.onRotation = () => {
      const angle = this.screenAngle();
      if (this.angle === angle) return;
      this.angle = angle;
      this.orientations = [{bank:null,changed:-Infinity},{bank:null,changed:-Infinity}];
      this.orientationAt = this.gravityAt = this.motionAt = this.gravityChanged = -Infinity;
      this.gravityBank = null;
      this.neutral = this.bank = this.motionTime = null;
      this.value = 0;
    };
  }
  now() {
    return this.host.performance?.now() ?? performance.now();
  }
  screenAngle() {
    const screen = this.host.screen?.orientation;
    const angle = Number.isFinite(screen?.angle) ? screen.angle :
      Number.isFinite(this.host.orientation) ? this.host.orientation :
      ({'landscape-primary':90,'landscape-secondary':270,'portrait-secondary':180}[screen?.type] ?? 0);
    return (angle % 360 + 360) % 360;
  }
  setStatus(status) {
    if (this.status === status) return;
    this.status = status;
    this.onStatus(status);
  }
  gravity(vector,timeStamp,legacy) {
    if (!vector) return;
    const {x,y,z} = vector;
    if (![x,y,z].every(Number.isFinite)) return;
    const length = Math.hypot(x,y,z);
    if (length < 7 || length > 12.5) return;
    this.onRotation();
    const now = this.now();
    const bank = screenBank(x/length,y/length,this.angle);
    if (this.gravityBank == null || Math.abs(this.gravityBank-bank) >= .7) {
      this.gravityBank = bank;
      this.gravityChanged = now;
    }
    this.gravityAt = now;
    if (legacy) {
      this.motionAt = now;
      this.stopSensor();
    }
    if (now-this.orientationAt < orientationPriorityMs ||
        (this.gravityChanged < this.orientationAt && Math.abs(bank-this.bank)>2.5)) return;
    this.sample(bank,timeStamp ?? now);
  }
  sample(bank,motionTime) {
    if (Number.isFinite(motionTime) && this.motionTime != null && motionTime > this.motionTime) {
      const weight = -Math.expm1(-(motionTime-this.motionTime)/85);
      this.bank += (bank-this.bank)*weight;
    } else {
      this.bank = bank;
    }
    this.motionTime = motionTime;
    if (this.neutral == null) this.neutral = this.bank;
    const offset = this.bank - this.neutral;
    const magnitude = Math.max(0,Math.abs(offset)-deadZone)/(fullLock-deadZone);
    this.value = magnitude > 0 ? Math.sign(offset)*Math.min(1,magnitude) : 0;
    this.setStatus('ready');
  }
  calibrate() {
    this.neutral = this.bank;
    this.value = 0;
  }
  stopSensor() {
    if (!this.sensor) return;
    this.sensor.onreading = this.sensor.onerror = null;
    this.sensor.stop();
    this.sensor = null;
  }
  startSensor() {
    if (this.sensor || !this.motionAllowed) return;
    // Device-frame metres/s², through the browser's accelerometer permission.
    const types = [this.host.GravitySensor,this.host.Accelerometer];
    while (this.sensorIndex < types.length) {
      const Sensor = types[this.sensorIndex++];
      if (!Sensor) continue;
      try {
        const sensor = this.sensor = new Sensor({frequency:30,referenceFrame:'device'});
        sensor.onreading = () => this.gravity(sensor,sensor.timestamp,false);
        sensor.onerror = ({error}) => {
          this.stopSensor();
          if (error?.name === 'NotReadableError') this.startSensor();
          else this.sensorIndex = types.length;
        };
        sensor.start();
        return;
      } catch (error) {
        this.stopSensor();
        if (error.name === 'SecurityError' || error.name === 'NotAllowedError') {
          this.sensorIndex = types.length;
          return;
        }
      }
    }
  }
  permission(api,retry) {
    if (!api?.requestPermission) return Promise.resolve(true);
    if (!this.permissions.has(api) || retry) {
      let request;
      try { request = Promise.resolve(api.requestPermission()).then(result=>result==='granted'); }
      catch { request = Promise.resolve(false); }
      this.permissions.set(api,request.catch(()=>false));
    }
    return this.permissions.get(api);
  }
  get restriction() {
    if (this.host.isSecureContext === false) return 'insecure';
    const doc = this.host.document, policy = doc?.permissionsPolicy ?? doc?.featurePolicy;
    return policy?.allowsFeature?.('accelerometer') === false ? 'blocked' : null;
  }
  async start(retry = false) {
    const restriction = this.restriction;
    if (this.active && !retry && !restriction) return;
    this.stop();
    const generation = this.generation, host = this.host;
    if (restriction) { this.setStatus(restriction); return; }
    this.active = true;
    this.setStatus('waiting');
    this.onRotation();
    // Both calls must begin inside the activating tap. Different WebViews can
    // grant motion and orientation independently.
    let pending = 2, orientationAllowed = false;
    const orientation = this.permission(host.DeviceOrientationEvent,retry).then(allowed=>{
      if (this.generation !== generation) return;
      pending--;
      orientationAllowed = allowed;
      if (allowed) {
        host.addEventListener('deviceorientation',this.onOrientation);
        host.addEventListener('deviceorientationabsolute',this.onOrientation);
      }
    });
    const motion = this.permission(host.DeviceMotionEvent,retry).then(allowed=>{
      if (this.generation !== generation) return;
      pending--;
      this.motionAllowed = allowed;
      if (allowed) host.addEventListener('devicemotion',this.onMotion);
    });
    host.screen?.orientation?.addEventListener?.('change',this.onRotation);
    host.addEventListener('orientationchange',this.onRotation);
    const started = this.now();
    const check = () => {
      if (this.generation !== generation) return;
      if (this.now()-Math.max(this.motionAt,this.orientationAt)>1000) this.startSensor();
      if (this.bank == null && (!pending || this.now()-started > 4500))
        this.setStatus(!pending && (!this.motionAllowed || !orientationAllowed) ? 'denied' : 'unavailable');
      this.timer = host.setTimeout(check,1800);
    };
    this.timer = host.setTimeout(check,1200);
    await Promise.all([orientation,motion]);
    if (this.generation === generation && !orientationAllowed && !this.motionAllowed) {
      host.clearTimeout(this.timer);
      this.setStatus('denied');
    }
  }
  stop() {
    this.generation++;
    this.active = this.motionAllowed = false;
    this.host.clearTimeout(this.timer);
    this.host.removeEventListener('deviceorientation',this.onOrientation);
    this.host.removeEventListener('deviceorientationabsolute',this.onOrientation);
    this.host.removeEventListener('devicemotion',this.onMotion);
    this.host.screen?.orientation?.removeEventListener?.('change',this.onRotation);
    this.host.removeEventListener('orientationchange',this.onRotation);
    this.stopSensor();
    this.sensorIndex = 0;
    this.angle = this.neutral = this.bank = this.motionTime = null;
    this.value = 0;
    this.setStatus('idle');
  }
}
