import type { Circle, Point } from '../game/combat';

/**
 * Fallen trees across the Woodland's paths (and the seats round an outpost's fire): low enough to jump, never the only way. The hero hurdles
 * them, the small go round, the big break them, and shots fly over. (No three.js: unit tested.)
 */
export interface Log {
  x: number;
  z: number;
  /** Which way it lies, as a turn about the upright of something that lay along x. */
  yaw: number;
  long: number;
  /** How high it is, and how deep (m). */
  high: number;
  birch: boolean;
  /** How far he jumps over this one (m), if there's less room than in the Woodland. */
  far?: number;
}

/** From this close (m, to its middle) he jumps, this far, in this long (s), this high. */
export const HURDLE = { from: 1.25, far: 3.6, time: 0.5, arc: 0.75 };

/** Along it and across it: where `p` lies, seen from its middle. */
export function fromLog(l: Log, p: Point): { along: number; off: number } {
  const [ux, uz] = [Math.cos(l.yaw), -Math.sin(l.yaw)];
  const [dx, dz] = [p.x - l.x, p.z - l.z];
  return { along: dx * ux + dz * uz, off: -dx * uz + dz * ux };
}

/** What it keeps from walking through. */
export function logBlocks(l: Log): Circle[] {
  const radius = l.high / 2;
  const n = Math.ceil((l.long - l.high) / 0.3);
  return Array.from({ length: n + 1 }, (_, i) => {
    const s = (i / n - 0.5) * (l.long - l.high);
    return { x: l.x + Math.cos(l.yaw) * s, z: l.z - Math.sin(l.yaw) * s, radius, low: true, log: l };
  });
}

/** Someone at `p` heading (dx, dz), a unit long: straight over which log, if there's one before them within `within` m? */
export function logAhead(logs: readonly Log[], p: Point, dx: number, dz: number, within: number): { log: Log; x: number; z: number; off: number } | null {
  for (const log of logs) {
    const { along, off } = fromLog(log, p);
    if (Math.abs(off) > within || Math.abs(along) > log.long / 2 + 0.1) continue;
    const side = off > 0 ? -1 : 1;
    const [x, z] = [Math.sin(log.yaw) * side, Math.cos(log.yaw) * side];
    if (dx * x + dz * z > 0.6) return { log, x, z, off: Math.abs(off) };
  }
  return null;
}

/** The way round its nearer end for someone `radius` wide at `p` who is about to walk into it (null: they aren't). */
export function roundLog(l: Log, p: Point, dx: number, dz: number, radius: number): { x: number; z: number } | null {
  const { along, off } = fromLog(l, p);
  if (Math.abs(off) > radius + 2 || Math.abs(along) > l.long) return null;
  const len = Math.hypot(dx, dz) || 1;
  const [ux, uz] = [Math.cos(l.yaw), -Math.sin(l.yaw)];
  const go = { along: (dx * ux + dz * uz) / len, off: (-dx * uz + dz * ux) / len };
  if (off * go.off >= 0) return null;
  const t = -off / go.off;
  const meets = along + go.along * t;
  const half = l.long / 2 + radius + 0.15;
  if (t > radius + 1.5 || Math.abs(meets) > half) return null;
  const end = (meets < 0 ? -1 : 1) * (half + 0.35);
  return { x: l.x + ux * end - p.x, z: l.z + uz * end - p.z };
}

/** How far a familiar is lifted as it scrambles over. */
export function overLog(o: Circle, p: Point): number {
  const k = Math.min(1, Math.max(0, 1 - (Math.hypot(p.x - o.x, p.z - o.z) - 0.2) / 0.9));
  return (o.log?.high ?? 0) * k * k * (3 - 2 * k);
}
