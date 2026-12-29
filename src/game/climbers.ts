import { raised, SIDES, type Storey } from '../world/storey';
import type { Circle } from './combat';
import type { EnemyKind } from './enemies';
import type { WalkMap } from './walkmap';

/**
 * Monsters that go straight up a cliff after the hero: which, where, and how they move on it. They only climb
 * up; down again they take the stairs. No three.js: unit tested. (Enemies moves them; the hero's own climb: player/climb.ts.)
 */
export interface Climber {
  /** From the ground to standing on top (s): slow, so there's time to shoot it off. */
  time: number;
  /** Rises through the air instead of crawling up. */
  floats?: boolean;
}
export const CLIMBERS: Partial<Record<EnemyKind, Climber>> = {
  beetle: { time: 2.6 },
  spider: { time: 2 },
  ghost: { time: 1.8, floats: true },
};
/** A cliff is as good as this many tiles of walking: they take a ramp that's nearer than that. */
export const CLIMB_COST = 6;
/** This wide (m) must be free at a cliff's foot and on its top. */
const ROOM = 0.9;
/** Two on the same wall keep this far apart (m). */
export const CLIMB_GAP = 1.5;
/** Knocked off, one doesn't try again for this long (s). */
export const CLIMB_REST = 2;

/** Where one is on its way up. */
export interface Climbing {
  x: number;
  z: number;
  /** Above the ground right under it. */
  y: number;
  yaw: number;
  /** How far it's turned up against the wall (0 … 1). */
  tilt: number;
}

/** Per tile, by `SIDES`: over which of its borders the cliff can be climbed. */
export function climbSides(map: WalkMap, obstacles: readonly Circle[]): Uint8Array {
  const out = new Uint8Array(map.cols * map.rows);
  const s = map.storey;
  if (!s) return out;
  const free = (c: number, r: number) => {
    const p = map.centre(c, r);
    return map.isFloor(c, r) && !obstacles.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.radius + ROOM);
  };
  for (let r = 1; r < map.rows - 1; r++)
    for (let c = 1; c < map.cols - 1; c++) {
      const i = r * map.cols + c;
      if (s.at[i] || !s.edge[i]) continue;
      for (const [dc, dr, bit] of SIDES) {
        const n = i + dc + dr * map.cols;
        // (Fences leave only their gaps, as for the hero.)
        if (!(s.edge[i] & bit) || s.at[n] !== 1 || (s.fenced && !(s.drop[n] & (bit < 4 ? bit << 2 : bit >> 2)))) continue;
        if (free(c, r) && free(c + dc, r + dr)) out[i] |= bit;
      }
    }
  return out;
}

const smooth = (k: number) => {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
};
/** While it's on the wall its feet are this far out from the edge (m); it pulls itself over the top from `TOP` of the way on. */
const OUT = 0.4;
const [ON, TOP] = [0.2, 0.76];

/** `k` (0 … 1) of the way up from `from`, over the border to the tile (dx, dz) from the tile with its middle at `foot`. */
export function climbAt(s: Storey, k: number, from: { x: number; z: number }, foot: { x: number; z: number }, dx: number, dz: number, floats = false): Climbing {
  const on = smooth(k / ON);
  const over = smooth((k - TOP) / (1 - TOP));
  // (In front of the middle of the wall; the border is 1 m from the tiles' middles.)
  const ahead = 1 - OUT + over * (1 + OUT);
  const x = from.x + (foot.x - from.x) * on + dx * ahead * on;
  const z = from.z + (foot.z - from.z) * on + dz * ahead * on;
  const wall = Math.min(1, Math.max(0, (k - ON) / (TOP - ON)));
  const up = floats ? (s.high + 0.3) * smooth(k / TOP) - 0.3 * over : 0.75 * on + (s.high - 0.85) * wall + 0.1 * over;
  return { x, z, y: Math.max(0, up - raised(s, x, z)), yaw: Math.atan2(dx, dz), tilt: floats ? 0 : on * (1 - over) };
}
