import { HALF, type Bridge } from './bridge';
import { ROPE_AHEAD, ROPE_PULL, type ClimbKind } from '../player/climb';

/** The way down from the broken Great Bridge: over the edge, hand under hand into the mist, and a jump from the rope's end. */

/** Within this of the rope (m) it can be taken hold of. */
export const ROPE_REACH = 2.6;
/** How far down the hero climbs (m); the rope hangs this far out from the bridge's middle. */
export const ROPE_DOWN = 9;
export const ROPE_OUT = HALF + 0.75;
/** He hangs this far outside it, and stands this far in before he goes over. */
const [BODY, BRINK] = [ROPE_AHEAD, HALF - 0.75];
/** When each part is over (s): at the edge, over it, down at the rope's end, off it. */
const [EDGE, OVER, END, OFF] = [0.6, 1.4, 5, 5.3];
/** From the rope's end until the mist has them. */
export const ROPE_TIME = 6.4;
/** Down this much with each hand (m). */
const HAND = ROPE_PULL / 2;
/** They come down into the fort's yard from this high (m), in this long (s). */
export const DROP_IN = { high: 9, time: 0.9 };

export interface Climb {
  x: number;
  /** Below the roadway: negative. */
  y: number;
  z: number;
  yaw: number;
  /** How much of him hangs on the rope (0 … 1). */
  hold: number;
  /** How far up the rope he is (m; negative: down), which says where each hand has hold. */
  reach: number;
  /** What he holds on to, if not a rope, and how high it is (climb.ts). */
  on?: ClimbKind;
  high?: number;
  /** Over the edge: the camera goes round to look at him from outside. */
  over: boolean;
}

const part = (t: number, from: number, to: number) => {
  const k = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return k * k * (3 - 2 * k);
};

/** Where the rope's taken hold of: on the roadway beside it. */
export function ropeSpot(b: Bridge): { x: number; z: number } {
  return { x: b.x + b.rope.side * BRINK, z: b.rope.z };
}

/** Where the hero is `t` s after taking hold of the rope at `from`. */
export function climbing(b: Bridge, from: { x: number; z: number }, t: number): Climb {
  const { side, z } = b.rope;
  const [go, over, off] = [part(t, 0, EDGE), part(t, EDGE, OVER), Math.max(0, t - OFF)];
  const spot = ropeSpot(b);
  const hung = b.x + side * (ROPE_OUT + BODY);
  // Hand under hand: quick, then a moment's hold.
  const start = 1.1;
  const down = ((Math.min(END, Math.max(OVER, t)) - OVER) / (END - OVER)) * (ROPE_DOWN - start);
  const n = down / HAND;
  const steps = Math.min(ROPE_DOWN - start, (n - Math.sin(n * Math.PI * 2) / (Math.PI * 2)) * HAND);
  return {
    x: from.x + (spot.x - from.x) * go + (hung - spot.x) * over + side * off * 2.2,
    z: from.z + (z - from.z) * go,
    y: -start * over * over - steps + off * 2 - 11 * off * off,
    yaw: -side * (Math.PI / 2),
    hold: over * (1 - part(t, OFF - 0.1, OFF + 0.2)),
    reach: -start * over * over - steps,
    over: t > EDGE,
  };
}

/** A familiar on his back is tipped up against him (radians). */
export const CLINGS = -0.75;

/** Where a familiar holds on: `size` its radius, on the back of whoever stands (or hangs) at `at`. */
export function onBack(at: { x: number; y: number; z: number; yaw: number }, size: number): { x: number; y: number; z: number; yaw: number } {
  const back = 0.2 + size * 0.45;
  return { x: at.x - Math.sin(at.yaw) * back, y: at.y + 0.85, z: at.z - Math.cos(at.yaw) * back, yaw: at.yaw };
}

/** The familiar's jump onto the hero's back: from `was`, `t` s after he took hold. */
export function hopOn(was: { x: number; z: number }, to: { x: number; y: number; z: number; yaw: number }, t: number): { x: number; y: number; z: number; yaw: number } {
  const k = Math.min(1, t / EDGE);
  return { x: was.x + (to.x - was.x) * k, y: to.y * k + Math.sin(k * Math.PI) * 1.2, z: was.z + (to.z - was.z) * k, yaw: k < 1 ? Math.atan2(to.x - was.x, to.z - was.z) : to.yaw };
}
