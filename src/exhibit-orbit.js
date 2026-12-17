import { MathUtils, PerspectiveCamera } from 'three';

const defaultElevation = MathUtils.degToRad(8);
const floorClearance = .24, ceilingClearance = 5.15;

export class ExhibitOrbit {
  constructor(stand) {
    this.camera = new PerspectiveCamera(36, 1, .065, 6500);
    this.pivot = stand.clone();
    this.worldTarget = stand.clone();
    this.elevation = defaultElevation;
  }

  fit(width, height, vehicle) {
    const size = vehicle?.dimensions;
    const modelHeight = size?.y ?? 1.25;
    const bands = vehicle?.framing ?? [{
      radius: size ? Math.hypot(size.x, size.z) / 2 : 2.65,
      low: 0, high: modelHeight,
    }];
    this.pivot.y = modelHeight / 2;
    this.radius = Math.max(4.7, 2.8 + Math.max(...bands.map(band => band.radius)));
    this.minElevation = Math.asin((floorClearance - this.pivot.y) / this.radius);
    this.maxElevation = Math.min(MathUtils.degToRad(48),
      Math.asin(Math.min(1, (ceilingClearance - this.pivot.y) / this.radius)));

    // Fit the complete turn and elevation range once per vehicle/viewport.
    // Pitch changes only the pose: the lens and the projected pivot stay put.
    const aspect = width / height, portrait = width < height;
    const center = portrait ? .56 : .52;
    const sideRoom = portrait ? .91 : .86;
    const above = 2 * (center - .08), below = 2 * (.965 - center);
    let slope = vehicle?.bike || vehicle?.armor ? .195 : .30;
    for (let i = 0; i <= 12; i++) {
      const angle = MathUtils.lerp(this.minElevation, this.maxElevation, i / 12);
      const sin = Math.sin(angle), cos = Math.cos(angle);
      for (const band of bands) {
        for (const level of [band.low, band.high]) {
          const y = level - this.pivot.y, distance = this.radius - y * sin;
          // Horizontal tangent and near/far vertical extrema of this ring.
          const tangent = band.radius / Math.sqrt(distance ** 2 - (band.radius * cos) ** 2);
          slope = Math.max(slope, tangent / (aspect * sideRoom));
          for (const depth of [-band.radius, band.radius]) {
            const vertical = (y * cos - depth * sin) / (distance - depth * cos);
            slope = Math.max(slope, vertical / above, -vertical / below);
          }
        }
      }
    }
    this.camera.fov = MathUtils.radToDeg(2 * Math.atan(slope));
    this.camera.setViewOffset(width, height, 0, (.5 - center) * height, width, height);
    this.setElevation(this.elevation);
  }

  setElevation(angle) {
    this.elevation = MathUtils.clamp(angle, this.minElevation, this.maxElevation);
    const { x, y, z } = this.pivot;
    this.camera.position.set(x, y + this.radius * Math.sin(this.elevation),
      z + this.radius * Math.cos(this.elevation));
    this.worldTarget.copy(this.pivot);
    this.camera.parent?.localToWorld(this.worldTarget);
    this.camera.lookAt(this.worldTarget);
  }

  reset() {
    this.camera.zoom = 1;
    this.camera.updateProjectionMatrix();
    this.setElevation(defaultElevation);
  }
}
