import { exhibitMassKg } from './exhibit-masses.js';

// Output-side SI parameters for the simulated 6.2 m installation. The deck
// and brake are design assumptions, separate from the vehicle specifications.
const radius = 3.10, deckMass = 580;
const deckInertia = deckMass * radius ** 2 / 2;
const bearingRadius = 0.70, bearingCoefficient = 0.0013;
const sealAndGearDrag = 72; // N m at the deck
const reduction = 132, motorConstant = 0.31, brakeResistance = 0.275;
const electricalDamping = 0.90 * (reduction * motorConstant) ** 2 / brakeResistance;
const coggingAmplitude = 5.5; // residual N m at the output after transmission compliance
const inspectSpeed = 0.56; // rad/s, maximum coast speed for the virtual exhibit drive
const displaySpeed = 2 * Math.PI / 60; // one revolution per minute

export class ExhibitTurntable {
  constructor() {
    this.angle = 0;
    this.momentum = 0;
    this.inertia = deckInertia;
  }
  load(id, { dimensions, rotors }) {
    let mass = exhibitMassKg(id);
    // Centred rectangular approximation of the car's yaw mass distribution.
    let inertia = mass * (dimensions.x ** 2 + dimensions.z ** 2) / 12;
    if (rotors) {
      // The X2's cabin is 3.56 × 1.65 m in the authored model. Approximate
      // 20% of empty mass at the eight motor hubs and two 75 kg occupants at
      // their modelled seat offsets; the swept tips do not carry that mass.
      const hubs = rotors.reduce((sum, { position: p }) => sum + p.x ** 2 + p.z ** 2, 0);
      inertia = mass * (0.8 * (3.56 ** 2 + 1.65 ** 2) / 12 + 0.2 * hubs / rotors.length)
        + 150 * (0.336 ** 2 + 0.275 ** 2);
      mass += 150;
    }
    this.inertia = deckInertia + inertia;
    this.rollingAndSealTorque = bearingCoefficient * (mass + deckMass) * 9.80665
      * bearingRadius + sealAndGearDrag;
    this.momentum = 0;
  }
  release(gestureSpeed) {
    // The exhibit drive caps the hand-off speed. Subsequent motion follows L = Iω.
    const omega = inspectSpeed * Math.tanh(gestureSpeed / inspectSpeed);
    this.momentum = Math.abs(omega) < 0.055 ? 0 : this.inertia * omega;
  }
  advance(seconds, powered = false) {
    if (powered) {
      // A speed-regulated motor carries the bearing load. The same deck
      // inertia sets the pickup time, including a handoff from a reverse flick.
      const timeConstant = this.inertia / electricalDamping;
      const omega = this.momentum / this.inertia;
      const response = -Math.expm1(-seconds / timeConstant);
      this.angle += displaySpeed * seconds + (omega - displaySpeed) * timeConstant * response;
      this.momentum += (this.inertia * displaySpeed - this.momentum) * response;
      return;
    }
    // Integrate short steps even on a slow mobile display. L is signed; friction
    // and the closed motor brake cannot push the disk backwards across rest.
    let remaining = Math.min(seconds, 10);
    while (remaining > 0 && this.momentum !== 0) {
      const dt = Math.min(remaining, 1 / 120);
      const omega = this.momentum / this.inertia;
      const drag = Math.sign(omega) * this.rollingAndSealTorque + electricalDamping * omega;
      const detent = coggingAmplitude * Math.sin(12 * reduction * this.angle);
      const next = this.momentum - (drag + detent) * dt;
      const crossesRest = next * this.momentum <= 0;
      const movingTime = crossesRest ? dt * this.momentum / (this.momentum - next) : dt;
      this.momentum = crossesRest ? 0 : next;
      this.angle += (omega + this.momentum / this.inertia) * 0.5 * movingTime;
      remaining -= dt;
    }
  }
}
