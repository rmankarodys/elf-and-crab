/**
 * A beast's leg as hip, knee and foot, seen from the side: which way to turn the hip and the knee so the foot
 * comes down where it should. All in metres and radians; no three.js.
 */

/** A point from the side: up, and ahead. */
export interface Side {
  y: number;
  z: number;
}

export interface LegShape {
  hip: Side;
  knee: Side;
  /** The sole, standing at rest. */
  foot: Side;
}

const angle = (y: number, z: number) => Math.atan2(z, y);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Turns of the hip and the knee (about x) that bring the sole to `to`, as near as the leg reaches. The knee keeps bending its own way. */
export function reach(leg: LegShape, to: Side): { hip: number; knee: number } {
  const [ay, az] = [leg.knee.y - leg.hip.y, leg.knee.z - leg.hip.z];
  const [by, bz] = [leg.foot.y - leg.knee.y, leg.foot.z - leg.knee.z];
  const [a, b] = [Math.hypot(ay, az), Math.hypot(by, bz)];
  const [ty, tz] = [to.y - leg.hip.y, to.z - leg.hip.z];
  const d = Math.min(a + b - 1e-4, Math.max(Math.abs(a - b) + 1e-4, Math.hypot(ty, tz)));
  const rest = wrap(angle(by, bz) - angle(ay, az));
  const bend = Math.acos(Math.min(1, Math.max(-1, (d * d - a * a - b * b) / (2 * a * b)))) * (rest < 0 ? -1 : 1);
  const knee = wrap(bend - rest);
  const [c, s] = [Math.cos(knee), Math.sin(knee)];
  return { hip: wrap(angle(ty, tz) - angle(ay + by * c - bz * s, az + by * s + bz * c)), knee };
}

/**
 * Where a foot is in its step: `ahead` −1 … 1 (from the back of its stride to the front), `lift` 0 … 1. On the
 * ground for the first `duty` of the turn, going back at an even speed; then up and forward again.
 */
export function stepAt(turn: number, duty: number): { ahead: number; lift: number } {
  const t = turn - Math.floor(turn);
  if (t < duty) return { ahead: 1 - (2 * t) / duty, lift: 0 };
  const k = (t - duty) / (1 - duty);
  return { ahead: -Math.cos(k * Math.PI), lift: Math.sin(k * Math.PI) };
}

/** How fast the legs go round (radians a second) so that feet on the ground stay put, with strides no longer than `longest` each way. */
export function stepRate(speed: number, duty: number, longest: number): number {
  return Math.max(1.5 + speed * 1.9, (speed * duty * Math.PI) / longest);
}

/** Half the stride at that rate: how far ahead of its middle the foot comes down. */
export const stride = (speed: number, duty: number, rate: number) => (speed * duty * Math.PI) / rate;
