import { FLOOR, TILE, WALL, WalkMap } from '../game/walkmap';
import { mulberry32 } from '../util/rng';
import { APRON, makeBridge, SPAN, type Bridge } from './bridge';
import type { Level } from './levelgen';

/**
 * The safe places on the road between two levels. An outpost lies in the same map as the level before
 * it, beyond its exit gate: the party walks through without stopping. Its ground is solid until the
 * gate opens (nothing spawns, wanders or drops there), and once the party is in, the level behind is.
 */
export type OutpostKind = 'hunters' | 'miners' | 'chapel' | 'dock' | 'forge' | 'watch';

export const OUTPOST_NAMES: Record<OutpostKind, string> = { hunters: 'The Hunters’ Camp', miners: 'The Miners’ Post', chapel: 'The Old Chapel', dock: 'The River Dock', forge: 'The Dwarf Forge', watch: 'The Last Watch' };
export const OUTPOST_ICONS: Record<OutpostKind, string> = { hunters: '🏕️', miners: '⛏️', chapel: '⛪', dock: '⚓', forge: '⚒️', watch: '🏰' };
/**
 * The Ash King's ash: more of it the nearer he is (user, 2026-12-30). How thick it falls, where there's sky above, and
 * how much lies about (0 … 1): into the two under the mountain it's only carried in on people's boots.
 */
export const ASH: Record<OutpostKind, { falls: number; lies: number }> = {
  hunters: { falls: 0.1, lies: 0.14 }, miners: { falls: 0, lies: 0.22 }, chapel: { falls: 0.28, lies: 0.36 },
  dock: { falls: 0.5, lies: 0.55 }, forge: { falls: 0, lies: 0.6 }, watch: { falls: 1, lies: 1 },
};
/** Told as its gate opens. */
export const OUTPOST_CALLS: Record<OutpostKind, string> = {
  hunters: 'there’s a camp up the road',
  miners: 'there are lanterns further down the tunnel',
  chapel: 'stairs lead up to the open air, and a bell is ringing',
  dock: 'steps climb up through the mountain',
  forge: 'you can hear hammers ahead',
  watch: 'a beacon burns through the ash',
};

interface Spot {
  x: number;
  z: number;
}

export interface Outpost {
  kind: OutpostKind;
  /** The middle of its square, where the fire burns, and how far out it reaches (m). */
  x: number;
  z: number;
  r: number;
  /** The way on: the middle of its threshold, to the north. */
  gate: Spot;
  merchant: Spot;
  shrine: Spot;
  /** The tiles of its floor (indices in the map), and those of the way in, which shuts behind the party. */
  floor: number[];
  passage: number[];
  /** The River Dock's way in: the middle line of its winding steps, from the gate up (a point about every half metre). */
  stair?: Spot[];
  /** The Old Chapel's way on: over the ravine. */
  bridge?: Bridge;
}

/** The river at the dock: how far east of the fire its shore is, and how far north and south it runs (m). */
export const SHORE = { x: 18, z: 26 };

/** Is (x, z) on the narrow stair up to the River Dock, or in the rock right beside it? */
export function onStair(o: Outpost | undefined, x: number, z: number, beside = 0): boolean {
  return !!o?.stair && z < o.stair[0].z - 1 && z > o.stair[o.stair.length - 1].z - 1 && Math.abs(x - o.x) < CLIMB.swing + CLIMB.half + 0.5 + beside;
}

/** Is (x, z) in an outpost's open water? */
export function inWater(o: Outpost | undefined, x: number, z: number): boolean {
  return o?.kind === 'dock' && x > o.x + SHORE.x && x < o.x + SHORE.x + 44 && Math.abs(z - o.z) < SHORE.z;
}

/** Off an outpost's edge, where a shot flies on: over the dock's river, or anywhere past the ravine's south rim beside and beyond the bridge. */
export function offShore(o: Outpost | undefined, x: number, z: number): boolean {
  if (o?.kind === 'dock') return x > o.x + SHORE.x - TILE / 2 && Math.abs(z - o.z) < SHORE.z; // (the quay's last tile may end that much short of the water)
  return !!o?.bridge && z < o.bridge.from;
}

const RADIUS = 27;
/** The River Dock lies on the mountain: the secret passage up to it is that much longer (rows of tiles) than the other ways in, climbs so high, swings so far to each side, and is so narrow (m, from its middle). */
export const CLIMB = { rows: 18, high: 7, swing: 9, half: 1.5 };
/** Rows of tiles added north of the level to hold it. */
const SQUARE_ROWS = 42;
/** How close to the fire it heals, and how much of your health a second. */
export const FIRE_REACH = 8;
export const FIRE_HEAL = 0.2;

/** Lays `kind` out north of `level`'s exit gate. */
export function withOutpost(level: Level, kind: OutpostKind): Level {
  const { exit, map: old } = level;
  if (!exit) return level;
  const climb = kind === 'dock' ? CLIMB.rows : 0;
  const ROWS = SQUARE_ROWS + climb + (kind === 'chapel' ? SPAN + APRON : 0);
  const rng = mulberry32(level.seed ^ 0x0077);
  const map = new WalkMap(old.cols, old.rows + ROWS, old.originX, old.originZ - ROWS * TILE, new Uint8Array(old.cols * (old.rows + ROWS)));
  map.tiles.set(old.tiles, ROWS * old.cols);
  const c0 = map.col(exit.x);
  // (The fire stands where four tiles meet, in line with both gates.)
  const x = exit.x;
  const z = old.originZ - 4 - RADIUS - climb * TILE;
  const [a, b] = [rng() * 6.3, rng() * 6.3];
  const floor = new Set<number>();
  const add = (c: number, r: number, to: Set<number>) => {
    if (c > 0 && r > 0 && c < map.cols - 1 && !map.isFloor(c, r)) to.add(r * map.cols + c);
  };
  for (let r = 0; r < map.rows; r++)
    for (let c = 0; c < map.cols; c++) {
      const p = map.centre(c, r);
      if (kind === 'dock' && p.x > x + SHORE.x) continue; // (the river)
      const t = Math.atan2(p.z - z, p.x - x);
      if (Math.hypot(p.x - x, p.z - z) < RADIUS * (1 + 0.035 * Math.sin(3 * t + a) + 0.025 * Math.sin(7 * t + b))) add(c, r, floor);
    }
  // The way in, from the gate to the camp's edge.
  const passage = new Set<number>();
  const inner = map.row(z + RADIUS * 0.9);
  let stair: Spot[] | undefined;
  if (kind === 'dock') {
    // A narrow stair that winds up through the rock: straight in past the loose stones, then this way and that.
    const [foot, top, way] = [exit.z - 5, z + RADIUS + 1, rng() < 0.5 ? -1 : 1];
    stair = [];
    for (let p = exit.z; p > z + RADIUS * 0.9; ) {
      const t = Math.min(1, Math.max(0, (foot - p) / (foot - top)));
      stair.push({ x: x + way * CLIMB.swing * Math.sin(t * Math.PI * 3) * Math.min(1, t * 5, (1 - t) * 5), z: p });
      p -= 0.25;
    }
    for (let r = inner; r < map.row(exit.z + 0.1); r++) for (let c = 1; c < map.cols - 1; c++) {
      const p = map.centre(c, r);
      const by = p.z > foot ? Math.abs(c - c0) <= 1 : stair.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < CLIMB.half);
      if (by && !floor.has(r * map.cols + c)) add(c, r, passage);
    }
  } else for (let r = inner; r < map.row(exit.z + 0.1); r++) for (let c = c0 - 1; c <= c0 + 1; c++) if (!floor.has(r * map.cols + c)) add(c, r, passage);
  // The way on.
  const head = map.row(z - RADIUS - 5);
  for (let r = head; r < map.row(z); r++) for (let c = c0 - 1; c <= c0 + 1; c++) add(c, r, floor);
  let gateRow = head;
  let bridge: Bridge | undefined;
  if (kind === 'chapel') {
    bridge = makeBridge(map, c0, head, rng() < 0.5, floor);
    gateRow = head - SPAN - APRON;
    for (let r = gateRow; r < head - SPAN; r++) for (let c = c0 - 4; c <= c0 + 4; c++) if (r > gateRow + 2 || Math.abs(c - c0) <= 1) add(c, r, floor);
    for (let r = head; r < head + 2; r++) for (let c = c0 - 2; c <= c0 + 2; c++) add(c, r, floor);
  }
  const outpost: Outpost = {
    kind, x, z, r: RADIUS,
    gate: { x, z: map.originZ + gateRow * TILE },
    merchant: { x: x - 13, z: z - 4 },
    shrine: { x: x + 13, z: z - 4 },
    floor: [...floor, ...passage],
    passage: [...passage],
    ...(bridge ? { bridge } : {}),
    ...(stair ? { stair } : {}),
  };
  // The road: in at one gate, round the fire, out at the other, with paths to the stalls. Trodden bare in the square.
  const line = (p: Spot, q: Spot) => {
    const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 1.5);
    return Array.from({ length: n + 1 }, (_, i) => ({ x: p.x + ((q.x - p.x) * i) / n + Math.sin(i * 0.5 + a) * 0.25, z: p.z + ((q.z - p.z) * i) / n }));
  };
  const ring = (r: number) => Array.from({ length: Math.ceil(r * 4.5) }, (_, i) => ({ x: x + Math.sin((i / Math.ceil(r * 4.5)) * Math.PI * 2) * r, z: z + Math.cos((i / Math.ceil(r * 4.5)) * Math.PI * 2) * r }));
  const roads = [
    line({ x, z: exit.z + 4 }, { x, z: z + 7 }), line({ x, z: z - 7 }, { x, z: outpost.gate.z }),
    ...[1.6, 3.4, 5.2, 7].map(ring),
    line({ x: x - 7, z: z - 1 }, { x: x - 13, z: z }), line({ x: x + 7, z: z - 1 }, { x: x + 13, z: z }),
    line({ x: x - 6, z: z + 4 }, { x: x - 12.5, z: z + 8 }), line({ x: x + 6, z: z + 4 }, { x: x + 12.5, z: z + 8 }),
  ];
  return { ...level, map, outpost, ...(level.trails ? { trails: [...level.trails, ...roads] } : {}) };
}

/** Makes `tiles` of the map floor, or solid again. */
export function setFloor(map: WalkMap, tiles: readonly number[], open: boolean): void {
  for (const i of tiles) map.tiles[i] = open ? FLOOR : WALL;
}
