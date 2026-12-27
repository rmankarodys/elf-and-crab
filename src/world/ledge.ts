/**
 * High ground: a level deck above the ground round it, with one ramp up and one gap in its fence to
 * jump down from. Its edges can't be walked over, up or down, but anyone can see and shoot over them.
 * The land itself is that much higher there (hills.ts), so whoever and whatever is on it is drawn up on it.
 * No three.js here, nor the level (the server's code reaches this file): unit tested. Where it goes: ledgePlan.ts.
 */
export interface Box {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

export interface Spot {
  x: number;
  z: number;
}

export interface Ledge {
  high: number;
  deck: Box;
  ramp: Box;
  /** The way up the ramp (a unit step along x or z). */
  up: Spot;
  /** What can't be walked over: lines along the tiles' borders, [x0, z0, x1, z1]. */
  edges: [number, number, number, number][];
  /** The gap in the fence, and the way down through it. */
  gap: { x: number; z: number; half: number; dx: number; dz: number };
  /** The chest up there, and where its guards stand. */
  chest: Spot;
  guards: Spot;
}

/** How high it is (m), and its measures in tiles: along its front, from front to back, the ramp's and the ground before the ramp's foot. */
export const HIGH = 3;
export const [LONG, DEEP, RAMP, FOOT] = [6, 4, 5, 3];
/** Two spots with more than this between their heights (m) are out of arm's reach of each other. */
const ARMS = 1.4;
/** A jump down: how long it takes (s), how far it goes (m), and its rise at the start. */
export const JUMP = { time: 0.55, far: 3, arc: 0.7 };

/** Its sheer sides are this far inside its borders, where the ground's corners lie (m). */
export const RIM = 0.01;

const inBox = (b: Box, x: number, z: number, inX = 0, inZ = inX) => x > b.x0 + inX && x < b.x1 - inX && z > b.z0 + inZ && z < b.z1 - inZ;

/** How far the ground at (x, z) is raised by the ledge (m). */
export function raised(l: Ledge | null | undefined, x: number, z: number): number {
  if (!l) return 0;
  const { deck: d, ramp: r, up } = l;
  if (inBox(d, x, z, RIM)) return l.high;
  // (The ramp reaches a hair into the deck, so there's no slit between them.)
  if (!inBox(r, x, z, up.x ? -2 * RIM : RIM, up.x ? RIM : -2 * RIM)) return 0;
  const t = up.x ? (up.x > 0 ? x - r.x0 : r.x1 - x) / (r.x1 - r.x0) : (up.z > 0 ? z - r.z0 : r.z1 - z) / (r.z1 - r.z0);
  return l.high * Math.min(1, Math.max(0, t));
}

/** Is one of them up on the ledge and the other below it, out of each other's reach? */
export function apart(l: Ledge | null | undefined, a: Spot, b: Spot): boolean {
  return !!l && Math.abs(raised(l, a.x, a.z) - raised(l, b.x, b.z)) > ARMS;
}

/** Does the straight way from a to b cross an edge? (Edges run along x or z.) */
export function crosses(l: Ledge | null | undefined, a: Spot, b: Spot): boolean {
  if (!l) return false;
  return l.edges.some(([x0, z0, x1, z1]) => {
    const along = x0 === x1;
    const [p, q, at] = along ? [a.x, b.x, x0] : [a.z, b.z, z0];
    if (p < at === q < at) return false;
    const t = (at - p) / (q - p);
    const v = along ? a.z + (b.z - a.z) * t : a.x + (b.x - a.x) * t;
    return along ? v >= z0 && v <= z1 : v >= x0 && v <= x1;
  });
}

/** Someone `radius` wide at `p` up there, moving (vx, vz): do they step off through the gap? */
export function stepsOff(l: Ledge | null | undefined, p: Spot, vx: number, vz: number, radius: number): boolean {
  if (!l || !inBox(l.deck, p.x, p.z)) return false;
  const { x, z, dx, dz, half } = l.gap;
  const out = vx * dx + vz * dz;
  return out > 1 && out > Math.abs(vx * dz + vz * dx) * 0.6 && (x - p.x) * dx + (z - p.z) * dz < radius + 0.12 && Math.abs((p.x - x) * dz + (p.z - z) * dx) < half;
}

/** How high above the ground below someone is, `t` (0–1) of the way through a leap from height `from` to height `to`, at (x, z). */
export function aloft(l: Ledge | null | undefined, t: number, from: number, to: number, arc: number, x: number, z: number): number {
  const fall = from > to ? t * t : 1 - (1 - t) ** 2;
  return Math.max(0, from + (to - from) * fall + Math.sin(t * Math.PI) * arc - raised(l, x, z));
}

/** Where its ramp starts: the ground before it is kept clear, too (a tile is 2 m). */
export function footprint(l: Ledge): Box {
  const [{ deck, ramp: r, up }, foot] = [l, FOOT * 2];
  return {
    x0: Math.min(deck.x0, r.x0 - (up.x > 0 ? foot : 0)), x1: Math.max(deck.x1, r.x1 + (up.x < 0 ? foot : 0)),
    z0: Math.min(deck.z0, r.z0 - (up.z > 0 ? foot : 0)), z1: Math.max(deck.z1, r.z1 + (up.z < 0 ? foot : 0)),
  };
}
