import type { Circle, Point } from '../game/combat';

/** What the hero vaults on one hand, about half his own height: the Woodland's boulders, the Crypt's tombs, the outposts' tables and low walls. (No three.js: unit tested.) */
export interface Vault {
  /** How high it is (m). */
  high: number;
  /** The way it lies, if it's long: only its long sides can be vaulted. */
  along?: Point;
  /** What it's a part of, if several circles make up one thing: he's over all of it at once. */
  piece?: object;
}

/** Vaulting starts this far from the middle (m), or as near as he gets; from this far he's seen to be heading for it. */
export const VAULT_FROM = { start: 1.85, see: 2.6 };

/** Someone at `p` heading (dx, dz), a unit long, straight at something to vault: which way over it, how far off its middle is, and where that is on their way. */
export function vaultAhead(obstacles: readonly Circle[], p: Point, dx: number, dz: number): { of: Circle; x: number; z: number; off: number; mid: Point } | null {
  for (const o of obstacles) {
    if (!o.vault) continue;
    const [ox, oz] = [o.x - p.x, o.z - p.z];
    const d = Math.hypot(ox, oz);
    if (d > VAULT_FROM.see || d < 0.3) continue;
    const { along } = o.vault;
    let [x, z, off] = [ox / d, oz / d, d];
    if (along) {
      const side = ox * -along.z + oz * along.x > 0 ? 1 : -1;
      [x, z] = [-along.z * side, along.x * side];
      off = ox * x + oz * z;
      // (Not over its ends, nor so far along that a hand finds nothing.)
      if (Math.abs(ox * along.x + oz * along.z) > 0.75) continue;
    }
    if (dx * x + dz * z < 0.92) continue;
    return { of: o, x, z, off, mid: { x: p.x + x * off, z: p.z + z * off } };
  }
  return null;
}

/** Is the way over clear: nothing solid where he comes down, or in reach of his legs as they swing out to his right? */
export function vaultClear(obstacles: readonly Circle[], v: { of: Circle; x: number; z: number; mid: Point }, floor: (x: number, z: number) => boolean): boolean {
  const spots = [[1.2, 0, 0.45], [1.8, 0, 0.5], [2.3, 0, 0.45], [0, 0.9, 0.3], [0.9, 0.8, 0.3]].map(([ahead, right, r]) => ({ x: v.mid.x + v.x * ahead - v.z * right, z: v.mid.z + v.z * ahead + v.x * right, r }));
  return spots.every((s, i) => (i > 2 || floor(s.x, s.z)) && obstacles.every((o) => o === v.of || (o.vault?.piece && o.vault.piece === v.of.vault?.piece) || Math.hypot(o.x - s.x, o.z - s.z) >= o.radius + s.r));
}
