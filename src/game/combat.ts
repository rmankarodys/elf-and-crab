/** Pure 2D (XZ-plane) geometry and rules for combat — no three.js, easy to test. */
import { apart, crosses } from '../world/storey';
import type { Log } from '../world/logs';
import type { Vault } from '../world/vaults';
import { WalkMap, type Shape } from './walkmap';

export interface Circle {
  x: number;
  z: number;
  radius: number;
  /** Low obstacles (e.g. a lava pit) block walking but not arrows or globs. */
  low?: boolean;
  /** The hero's own Rock Wall: its shots go through. */
  own?: boolean;
  /** Part of this fallen tree (logs.ts). */
  log?: Log;
  /** About half the hero's height: he vaults it (vaults.ts), and his arrows go over it. */
  vault?: Vault;
  /** The level's prop that stands here, if it answers a blow (world/reacting.ts). */
  prop?: number;
  /** Waist-high, but a shot finds it all the same (a tomb with somebody in it). */
  shot?: boolean;
  /** Shots leap off it (a crystal). */
  leaps?: boolean;
}

export interface Point {
  x: number;
  z: number;
}

/** Pushes a circle of `radius` at `p` out of every obstacle circle. Returns true if it moved. */
export function pushOutOfCircles(p: Point, radius: number, circles: readonly Circle[]): boolean {
  let moved = false;
  for (const c of circles) {
    const dx = p.x - c.x;
    const dz = p.z - c.z;
    const min = c.radius + radius;
    const d2 = dx * dx + dz * dz;
    if (d2 >= min * min) continue;
    const d = Math.sqrt(d2) || 1e-6;
    const nx = d2 === 0 ? 1 : dx / d;
    const nz = d2 === 0 ? 0 : dz / d;
    p.x = c.x + nx * min;
    p.z = c.z + nz * min;
    moved = true;
  }
  return moved;
}

/** Bodies are solid from this share of the way to where they touch: near enough to be hit by a touch, not to walk into. */
const SOLID = 0.9;
/** They're parted at most this fast (m/s), when one lands on another. */
const PARTING = 14;

/** A body this much straight ahead (cosine) stops a roll. */
const HEAD_ON = 0.7;

/** Moves `p` out of the body `o`. */
export function partBodies(p: Point, radius: number, o: Circle, dt: number): boolean {
  const [dx, dz] = [p.x - o.x, p.z - o.z];
  const d = Math.hypot(dx, dz);
  const by = Math.min((radius + o.radius) * SOLID - d, PARTING * dt);
  if (by <= 0) return false;
  p.x += (d ? dx / d : 1) * by;
  p.z += (d ? dz / d : 0) * by;
  return true;
}

/** Moves `p` by (dx, dz) in a roll along the ground: it slides past a body it only grazes, and stops at one it meets head on (then: false). In small steps, so that it can't get through between two frames. */
export function rollAmong(p: Point, radius: number, dx: number, dz: number, bodies: readonly Circle[]): boolean {
  const far = Math.hypot(dx, dz);
  if (!far) return true;
  const n = Math.ceil(far / 0.15);
  for (let i = 0; i < n; i++) {
    const [x, z] = [p.x + dx / n, p.z + dz / n];
    let [px, pz] = [x, z];
    for (const o of bodies) {
      const [ox, oz] = [o.x - p.x, o.z - p.z];
      const ahead = (ox * dx + oz * dz) / (far * (Math.hypot(ox, oz) || 1));
      const near = (radius + o.radius) * SOLID;
      const d = Math.hypot(px - o.x, pz - o.z);
      if (ahead <= 0 || d >= near) continue; // (away from one is always free)
      if (ahead > HEAD_ON) return false;
      px = o.x + ((px - o.x) / (d || 1)) * near;
      pz = o.z + ((pz - o.z) / (d || 1)) * near;
    }
    // (Squeezed between two: no way through.)
    if (bodies.some((o) => Math.hypot(px - o.x, pz - o.z) < Math.min((radius + o.radius) * SOLID, Math.hypot(p.x - o.x, p.z - o.z)) - 0.02)) return false;
    [p.x, p.z] = [px, pz];
  }
  return true;
}

/** Hall floor plans (the generator stamps halls in these shapes). */
export type ArenaShape = Shape;

let currentMap = WalkMap.fromShape('square', 28);

/** The level every walkability check uses (set when a level is built). */
export function setWalkMap(map: WalkMap): void {
  currentMap = map;
}

export function walkMap(): WalkMap {
  return currentMap;
}

/** (High ground's edges are no walls: shots and the camera go over them.) True if (x, z) is on the floor, at least `margin` from any wall. */
export function insideArena(x: number, z: number, margin = 0): boolean {
  return margin > 0 ? currentMap.clear(x, z, margin, true) : currentMap.floorAt(x, z);
}

/** Keeps a circle out of the walls, and off the upper storey's edges unless it's in the air `over` them (sliding along both). Returns true if it was moved. */
export function clampToArena(p: Point, radius: number, over = false): boolean {
  return currentMap.clampCircle(p, radius, over);
}

/** Fraction along A→B (A on the floor) just before it hits a wall, `margin` in from it; null if the way is clear. */
export function arenaExit(ax: number, az: number, bx: number, bz: number, margin = 0): number | null {
  return currentMap.raycast(ax, az, bx, bz, margin);
}

/**
 * First contact of segment A→B with a circle, as a fraction t ∈ [0, 1] along the segment,
 * or null if it misses. A start point already inside the circle hits at t = 0.
 */
export function segmentCircleHit(ax: number, az: number, bx: number, bz: number, c: Circle): number | null {
  const dx = bx - ax;
  const dz = bz - az;
  const fx = ax - c.x;
  const fz = az - c.z;
  const cc = fx * fx + fz * fz - c.radius * c.radius;
  if (cc <= 0) return 0;
  const a = dx * dx + dz * dz;
  if (a === 0) return null;
  const b = 2 * (fx * dx + fz * dz);
  const disc = b * b - 4 * a * cc;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : null;
}

/**
 * Aim assist: index of the target closest in angle to direction (dx, dz) from `origin`,
 * within `maxAngle` radians and `maxDist`; -1 if none qualifies.
 */
export function pickAimTarget(origin: Point, dx: number, dz: number, targets: readonly Point[], maxAngle: number, maxDist: number): number {
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len;
  const uz = dz / len;
  let best = -1;
  let bestAngle = maxAngle;
  targets.forEach((t, i) => {
    const tx = t.x - origin.x;
    const tz = t.z - origin.z;
    const dist = Math.hypot(tx, tz);
    if (dist === 0 || dist > maxDist) return;
    const angle = Math.acos(Math.max(-1, Math.min(1, (tx * ux + tz * uz) / dist)));
    if (angle <= bestAngle) {
      bestAngle = angle;
      best = i;
    }
  });
  return best;
}

/**
 * Ranged enemies hold a distance band: +1 to close in (too far), -1 to back off (too close),
 * 0 to circle (in range).
 */
export function rangeIntent(distance: number, min: number, max: number): -1 | 0 | 1 {
  if (distance > max) return 1;
  if (distance < min) return -1;
  return 0;
}

/** Is one of them up on high ground and the other below it, out of arm's reach? */
export function outOfReach(a: Point, b: Point): boolean {
  return apart(currentMap.storey, a, b);
}

/** Puts `p` back where it was if it went over an edge of the upper storey since (too fast a step for its circle to be held). */
export function keepSide(p: Point, from: Point): boolean {
  if (!crosses(currentMap.storey, from, p)) return false;
  p.x = from.x;
  p.z = from.z;
  return true;
}
