// A positive road-wheel angle steers right. Seen from the seat, the top of
// the steering wheel travels to the driver's right (clockwise).
export const maxGripAngle = .83;

export function steeringTravel(frontAngle = 0) {
  return Math.max(-1, Math.min(1, frontAngle / .55));
}

export function steeringGripAngle(frontAngle) {
  return steeringTravel(frontAngle) * maxGripAngle;
}
