/**
 * How a hero opens and closes a door: a tall one, pushed open and pulled shut, and a small round one in a
 * burrow, on one knee, pulled open and shoved shut. The left hand does it (the right one has the weapon).
 * Like climb.ts: where the hand, the feet and the door are comes from `k` (0 … 1, how far along the move
 * is) and nothing else, so the hand stays on the door however fast it goes. (No three.js: unit tested. alive.ts bends the arms and legs to fit.)
 */
import { through, type Key, type Spot } from './climb';

export const DOORS = ['door', 'hatch'] as const;
export type DoorKind = (typeof DOORS)[number];
export type DoorMove = 'open' | 'close';

/** Length (s), when the door starts to move, when the hand lets go, and when it hits the frame or its stop (0 … 1: sounds go here). `free`: from here he may walk off. */
export const DOOR_TIMES: Record<DoorKind, Record<DoorMove, { time: number; starts: number; lets: number; thud: number; free: number }>> = {
  door: { open: { time: 1.2, starts: 0.27, lets: 0.56, thud: 0.82, free: 0.62 }, close: { time: 1.35, starts: 0.35, lets: 0.77, thud: 0.72, free: 0.8 } },
  hatch: { open: { time: 1.5, starts: 0.35, lets: 0.6, thud: 0.8, free: 0.8 }, close: { time: 1.45, starts: 0.31, lets: 0.74, thud: 0.66, free: 0.78 } },
};
/** The hinge is on his left, away from the weapon; `hinge`: how far from the middle, `grip`: the handle, that far from the hinge and that high, `proud` of the wood; `open`: how far it swings (degrees, away from him is positive). */
export const DOOR_SIZE: Record<DoorKind, { hinge: number; grip: number; high: number; proud: number; open: number }> = {
  door: { hinge: 0.56, grip: 0.95, high: 1.06, proud: 0.085, open: 84 },
  hatch: { hinge: 0.52, grip: 0.84, high: 0.54, proud: 0.085, open: -104 },
};
/** The hero's measures (m): arm from shoulder to wrist, leg from hip to ankle. */
export interface Build { arm: number; leg: number }
const short = (b: Build) => b.leg < 0.6;
/** How far from the door he stands (m): the game brings him there first, facing it. */
export const standOff = (kind: DoorKind, b: Build): number => (kind === 'door' ? (short(b) ? 0.66 : 0.8) : short(b) ? 1.16 : 1.38);

export interface DoorPose {
  /** How much of him this has (0 … 1); the rest is whatever he was doing. */
  hold: number;
  hips: Spot;
  /** Forward, turned to his left, to his right (radians), shared out from the hips to the chest. */
  tip: Spot;
  feet: [Spot, Spot];
  toes: [number, number];
  /** The left hand: what it touches, where the fingers point and the palm faces, and how much it's there. */
  hand: { at: Spot; fingers: Spot; palm: Spot; on: number };
  head: [number, number];
  /** How much the weapon hand goes ahead with him (0 … 1): in a doorway it stays outside, clear of the post. */
  along: number;
}

const RAD = Math.PI / 180;
const SWING: Record<DoorKind, Record<DoorMove, readonly Key[]>> = {
  door: {
    open: [[0, 0], [0.27, 0], [0.4, 17], [0.56, 58], [0.7, 80], [0.82, 87], [0.91, 83], [1, 84]],
    close: [[0, 84], [0.35, 84], [0.48, 62], [0.62, 20], [0.72, 0], [1, 0]],
  },
  hatch: {
    open: [[0, 0], [0.35, 0], [0.45, -16], [0.6, -58], [0.71, -92], [0.8, -107], [0.89, -103], [1, -104]],
    close: [[0, -104], [0.31, -104], [0.42, -84], [0.55, -36], [0.66, 0], [1, 0]],
  },
};
/** How far the door is open (radians; away from him is positive). */
export const doorSwing = (kind: DoorKind, move: DoorMove, k: number): number => through(SWING[kind][move], k)[0] * RAD;
/** How far the latch is lifted (0 … 1). */
export const latch = (kind: DoorKind, move: DoorMove, k: number): number => {
  const { starts, thud } = DOOR_TIMES[kind][move];
  return through(move === 'open' ? [[0, 0], [starts - 0.09, 0], [starts - 0.01, 1], [starts + 0.12, 1], [starts + 0.22, 0], [1, 0]] : [[0, 0], [thud - 0.1, 0], [thud - 0.03, 1], [thud + 0.02, 1], [thud + 0.07, 0], [1, 0]], k)[0];
};
/** A spot on the door, `out` from the hinge, `high` up, `proud` of the side that faces him when it's shut; and which ways lie along it and out of it. */
export function onDoor(kind: DoorKind, swing: number, off: number, out: number, high: number, proud: number): { at: Spot; along: Spot; face: Spot } {
  const [c, s] = [Math.cos(swing), Math.sin(swing)];
  return { at: [DOOR_SIZE[kind].hinge - out * c - proud * s, high, off + out * s - proud * c], along: [-c, 0, s], face: [-s, 0, -c] };
}
const sum = (...parts: [number, Spot][]): Spot => [0, 1, 2].map((i) => parts.reduce((n, [k, v]) => n + k * v[i], 0)) as Spot;

/** Hips ahead, sink; tip forward, turn, side; head down, turn (degrees). */
const BODY: Record<DoorKind, Record<DoorMove, readonly Key[]>> = {
  door: {
    //      at     x      down    ahead  fwd  turn side  head
    open: [[0, 0, 0, 0, 0, 0, 0, 0, 0], [0.18, -0.07, -0.03, 0.05, 6, -30, 0, 10, 14], [0.27, -0.08, -0.06, 0, 3, -24, 0, 8, 10], [0.42, -0.1, -0.1, 0.2, 17, -38, 2, -6, 28], [0.57, -0.13, -0.09, 0.34, 20, -40, 0, -12, 34], [0.72, -0.12, -0.05, 0.2, 9, -22, 0, -6, 16], [1, 0, 0, 0, 0, 0, 0, 0, 0]],
    close: [[0, 0, 0, 0, 0, 0, 0, 0, 0], [0.12, -0.08, -0.04, 0.14, 8, -16, 0, 4, 10], [0.29, -0.11, -0.17, 0.54, 24, -42, 0, -8, 40], [0.36, -0.11, -0.18, 0.52, 20, -38, 0, -8, 36], [0.5, -0.1, -0.13, 0.26, 4, -14, 0, 0, 18], [0.66, -0.07, -0.09, 0, -7, -14, -2, 6, 6], [0.74, -0.08, -0.06, -0.02, -1, -22, 0, 10, 12], [1, 0, 0, 0, 0, 0, 0, 0, 0]],
  },
  hatch: {
    open: [[0, 0, 0, 0, 0, 0, 0, 0, 0], [0.13, -0.03, -0.2, 0.1, 18, -14, 0, 4, 4], [0.26, -0.06, -0.41, 0.24, 28, -34, 0, -4, 20], [0.35, -0.06, -0.41, 0.26, 30, -34, 0, -4, 20], [0.47, -0.12, -0.4, 0.06, 12, -14, 3, 6, 8], [0.61, -0.18, -0.39, -0.12, 2, 8, 6, 12, 14], [0.72, -0.07, -0.4, 0.04, 20, 4, 2, -2, 0], [0.82, -0.03, -0.34, 0.06, 22, 0, 0, -8, 0], [0.92, 0, -0.1, 0.03, 9, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0, 0, 0]],
    close: [[0, 0, 0, 0, 0, 0, 0, 0, 0], [0.12, -0.02, -0.2, 0.02, 12, 6, -2, 10, 18], [0.27, -0.02, -0.4, 0, 14, 14, -5, 12, 18], [0.33, -0.02, -0.4, 0, 14, 14, -5, 12, 18], [0.46, -0.05, -0.4, 0.06, 18, -10, -2, 6, 14], [0.6, -0.06, -0.41, 0.2, 28, -30, 0, -6, 20], [0.68, -0.06, -0.41, 0.26, 32, -36, 0, -8, 24], [0.76, -0.05, -0.38, 0.2, 26, -20, 0, -4, 12], [0.9, 0, -0.1, 0.05, 9, 0, 0, 0, 0], [1, 0, 0, 0, 0, 0, 0, 0, 0]],
  },
};
const KNEEL_L: readonly Key[] = [[0, 0.13, 0, 0.13, 0], [0.08, 0.13, 0, 0.13, 0.1], [0.24, 0.13, 0, -0.24, 1.05], [0.8, 0.13, 0, -0.24, 1.05], [0.9, 0.13, 0.04, -0.04, 0.5], [1, 0.13, 0, 0.13, 0]];
const KNEEL_R: readonly Key[] = [[0, -0.13, 0, 0.1, 0], [0.04, -0.13, 0, 0.1, 0], [0.12, -0.17, 0.07, 0.2, 0], [0.2, -0.21, 0, 0.32, 0], [0.8, -0.21, 0, 0.32, 0], [0.88, -0.17, 0.06, 0.2, 0.1], [0.97, -0.13, 0, 0.1, 0], [1, -0.13, 0, 0.1, 0]];
/** Each foot: aside, up, ahead (under the ball of the foot), and how far it points down (radians). */
const FEET: Record<DoorKind, Record<DoorMove, readonly [left: readonly Key[], right: readonly Key[]]>> = {
  door: {
    open: [
      [[0, 0.13, 0, 0.13, 0], [0.36, 0.13, 0, 0.13, 0], [0.55, 0.13, 0, 0.13, 0.55], [0.68, 0.13, 0, 0.13, 0.2], [0.8, 0.13, 0, 0.13, 0], [1, 0.13, 0, 0.13, 0]],
      [[0, -0.13, 0, 0.1, 0], [0.24, -0.13, 0, 0.1, 0], [0.32, -0.14, 0.09, 0.34, -0.1], [0.42, -0.15, 0, 0.62, 0], [0.7, -0.15, 0, 0.62, 0], [0.82, -0.14, 0.08, 0.36, 0.3], [0.94, -0.13, 0, 0.1, 0], [1, -0.13, 0, 0.1, 0]],
    ],
    close: [
      [[0, 0.13, 0, 0.13, 0], [0.05, 0.13, 0, 0.13, 0.1], [0.14, 0.14, 0.1, 0.5, -0.15], [0.25, 0.15, 0, 0.9, 0], [0.44, 0.15, 0, 0.9, 0], [0.54, 0.14, 0.08, 0.5, -0.25], [0.65, 0.13, 0, 0.13, 0], [1, 0.13, 0, 0.13, 0]],
      [[0, -0.13, 0, 0.1, 0], [0.12, -0.13, 0, 0.1, 0.1], [0.27, -0.13, 0, 0.1, 0.85], [0.38, -0.13, 0, 0.1, 0.8], [0.56, -0.14, 0.03, 0.02, 0.3], [0.66, -0.15, 0, -0.08, 0], [0.84, -0.15, 0, -0.08, 0], [0.91, -0.14, 0.04, 0.02, 0.1], [0.98, -0.13, 0, 0.1, 0], [1, -0.13, 0, 0.1, 0]],
    ],
  },
  // (Down on the left knee, the right foot in front.)
  hatch: { open: [KNEEL_L, KNEEL_R], close: [KNEEL_L, KNEEL_R] },
};

/** Through the tall door a gnome needs more steps than one, there and back. */
const SHORT_STEPS: Record<DoorMove, readonly [left: readonly Key[], right: readonly Key[]]> = {
  open: [[[0, 0.18, 0, 0.1, 0], [0.35, 0.18, 0, 0.1, 0], [0.41, 0.18, 0.09, 0.475, 0.1], [0.47, 0.18, 0, 0.85, 0], [0.72, 0.18, 0, 0.85, 0], [0.78, 0.18, 0.09, 0.625, 0.1], [0.84, 0.18, 0, 0.4, 0], [0.88, 0.18, 0, 0.4, 0], [0.93, 0.18, 0.09, 0.25, 0.1], [0.98, 0.18, 0, 0.1, 0], [1, 0.18, 0, 0.1, 0]], [[0, -0.18, 0, 0.1, 0], [0.24, -0.18, 0, 0.1, 0], [0.3, -0.18, 0.09, 0.3, 0.1], [0.36, -0.18, 0, 0.5, 0], [0.47, -0.18, 0, 0.5, 0], [0.515, -0.18, 0.09, 0.725, 0.1], [0.56, -0.18, 0, 0.95, 0], [0.62, -0.18, 0, 0.95, 0], [0.675, -0.18, 0.09, 0.75, 0.1], [0.73, -0.18, 0, 0.55, 0], [0.82, -0.18, 0, 0.55, 0], [0.87, -0.18, 0.09, 0.325, 0.1], [0.92, -0.18, 0, 0.1, 0], [1, -0.18, 0, 0.1, 0]]],
  close: [[[0, 0.18, 0, 0.1, 0], [0.02, 0.18, 0, 0.1, 0], [0.065, 0.18, 0.09, 0.275, 0.1], [0.11, 0.18, 0, 0.45, 0], [0.19, 0.18, 0, 0.45, 0], [0.23, 0.18, 0.09, 0.725, 0.1], [0.27, 0.18, 0, 1.0, 0], [0.46, 0.18, 0, 1.0, 0], [0.505, 0.18, 0.09, 0.7, 0.1], [0.55, 0.18, 0, 0.4, 0], [0.62, 0.18, 0, 0.4, 0], [0.66, 0.18, 0.09, 0.25, 0.1], [0.7, 0.18, 0, 0.1, 0], [1, 0.18, 0, 0.1, 0]], [[0, -0.18, 0, 0.1, 0], [0.1, -0.18, 0, 0.1, 0], [0.15, -0.18, 0.09, 0.475, 0.1], [0.2, -0.18, 0, 0.85, 0], [0.38, -0.18, 0, 0.85, 0], [0.425, -0.18, 0.09, 0.725, 0.1], [0.47, -0.18, 0, 0.6, 0], [0.54, -0.18, 0, 0.6, 0], [0.585, -0.18, 0.09, 0.35, 0.1], [0.63, -0.18, 0, 0.1, 0], [1, -0.18, 0, 0.1, 0]]],
};

/** The hero `k` (0 … 1) of the way through it, standing `standOff` from the door. */
export function atDoor(kind: DoorKind, move: DoorMove, k: number, b: Build): DoorPose {
  const { starts, lets } = DOOR_TIMES[kind][move];
  const [side, down, ahead, fwd, turn, lean, nod, look] = through(BODY[kind][move], k);
  const small = short(b);
  const s = b.leg / 0.9;
  // (A gnome is as low as the round door already: he only bends his knees.)
  const low = kind === 'hatch' && small ? 0.3 : 1;
  const foot = (i: 0 | 1): [Spot, number] => {
    if (small && kind === 'door') {
      const [x, y, z, toe] = through(SHORT_STEPS[move][i], k);
      return [[x, y, z], toe];
    }
    const [x, y, z, toe] = through(FEET[kind][move][i], k);
    const wide = small ? 1.4 : 1;
    const kneel = kind === 'hatch' && small ? 0.35 : 1;
    return [[x * wide, y * Math.max(0.6, s), z * (small ? 0.75 : 1)], toe * kneel];
  };
  const [[left, toeL], [right, toeR]] = [foot(0), foot(1)];
  const { grip, high, proud } = DOOR_SIZE[kind];
  const swing = doorSwing(kind, move, k);
  const off = standOff(kind, b);
  const on = through([[0, 0], [starts - 0.06, 1], [lets, 1], [Math.min(0.98, lets + 0.27), 0], [1, 0]], k)[0];
  const shove = kind === 'hatch' && move === 'close';
  // Pushing: the palm on the wood by the handle. Pulling: the fingers hooked behind it. The round one is shoved shut from behind, by its rim.
  const push = kind === 'door' && move === 'open' ? through([[0, 0], [starts, 0], [starts + 0.12, 1], [1, 1]], k)[0] : shove ? 1 : 0;
  const { at, along, face } = onDoor(kind, swing, off, shove ? 0.7 : grip, high + (shove ? 0.36 : 0.05 * push), proud * (1 - push) + 0.02 * push);
  const up: Spot = [0, 1, 0];
  return {
    hold: through([[0, 0], [0.1, 1], [0.88, 1], [1, 0]], k)[0],
    hips: [side, down * s * low, ahead * (!small ? 1 : kind === 'door' ? 1.55 : 0.75)],
    tip: [fwd * RAD, turn * RAD, lean * RAD],
    feet: [left, right],
    toes: [toeL, toeR],
    hand: { at, fingers: sum([0.8 * push, up], [-0.8 * (1 - push), face], [0.55 * (1 - push) - 0.2 * push, along]), palm: sum([-push, face], [(1 - push) * 0.55, face], [0.8 * (1 - push), along]), on },
    head: [nod, look],
    along: kind === 'door' ? 0 : 0.95,
  };
}
