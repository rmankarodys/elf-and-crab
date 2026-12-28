import { TILE, type WalkMap } from '../game/walkmap';

/**
 * The upper storey: the parts of a level that lie one floor above the rest (bluffs, shelves, galleries,
 * ramparts, and passages between them), tile by tile, with stairs up to it. Its cliffs can't be walked
 * over, but anyone can see and shoot over them, and jump down where there's room to land. The land itself
 * is that much higher there (hills.ts), so whoever and whatever is up there is drawn up there.
 * No three.js here, nor the level (the server's code reaches this file): unit tested. Where it goes: storeyPlan.ts.
 */
export interface Spot {
  x: number;
  z: number;
}

export interface Box {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** A flight of stairs, or a ramp: it rises over the whole of its box, toward `up` (a unit step along x or z). */
export interface Stair extends Box {
  up: Spot;
}

/** A gap in a fence, to jump down through: (dx, dz) is the way down. */
export interface Gap extends Spot {
  half: number;
  dx: number;
  dz: number;
}

/** A tile's four sides, as bits: north, east, south, west. */
export const SIDES: readonly [dc: number, dr: number, bit: number][] = [[0, -1, 1], [1, 0, 2], [0, 1, 4], [-1, 0, 8]];

export interface Storey {
  high: number;
  cols: number;
  rows: number;
  originX: number;
  originZ: number;
  /** Per tile: 0 the ground, 1 the upper storey (the walls round it, too), 2 + i the stair `i`. */
  at: Uint8Array;
  stairs: Stair[];
  /** Per tile, by `SIDES`: which can't be walked over, and over which of those one can jump down. */
  edge: Uint8Array;
  drop: Uint8Array;
  /** Per tile: which of its 8 neighbours lie on the ground, as bits (dr + 1) * 3 + dc + 1. */
  rim: Uint16Array;
  /** Where its fences are open (natural cliffs have none: one can jump anywhere). */
  gaps: Gap[];
  fenced: boolean;
  /** What the land must be fairly level under, and lamps along its passages. */
  pads: Box[];
  lamps: Spot[];
}

/** How much higher it lies (m). */
export const HIGH = 3;
/** Two spots with more than this between their heights (m) are out of arm's reach of each other. */
const ARMS = 1.4;
/** A jump down: how long it takes (s), how far it goes (m), and its rise at the start. */
export const JUMP = { time: 0.55, far: 3, arc: 0.7 };
/** The sheer sides are this far inside their tiles, whose corners lie on the ground (a share of a tile). */
export const RIM = 0.005;

type Maybe = Storey | null | undefined;

const tileOf = (s: Storey, x: number, z: number): number => {
  const [c, r] = [Math.floor((x - s.originX) / TILE), Math.floor((z - s.originZ) / TILE)];
  return c < 0 || r < 0 || c >= s.cols || r >= s.rows ? -1 : r * s.cols + c;
};

/** How high the stair stands at (x, z). */
function onStairs(s: Storey, t: Stair, x: number, z: number): number {
  const k = t.up.x ? (t.up.x > 0 ? x - t.x0 : t.x1 - x) / (t.x1 - t.x0) : (t.up.z > 0 ? z - t.z0 : t.z1 - z) / (t.z1 - t.z0);
  return s.high * Math.min(1, Math.max(0, k));
}

/** How high tile `i` stands at (x, z), were it to go on past its borders. */
export function heightOf(s: Storey, i: number, x: number, z: number): number {
  const k = s.at[i];
  return k > 1 ? onStairs(s, s.stairs[k - 2], x, z) : k * s.high;
}

/** How far the ground at (x, z) is raised (m). The shader does the same (hills.ts). */
export function raised(s: Maybe, x: number, z: number): number {
  if (!s) return 0;
  const i = tileOf(s, x, z);
  if (i < 0 || !s.at[i]) return 0;
  const [u, v] = [(x - s.originX) / TILE, (z - s.originZ) / TILE].map((t) => t - Math.floor(t));
  const [dx, dz] = [u, v].map((t) => (t < RIM ? -1 : t > 1 - RIM ? 1 : 0));
  if ((dx || dz) && s.rim[i] & ((1 << (4 + dx)) | (1 << (4 + dz * 3)) | (1 << (4 + dz * 3 + dx)))) return 0;
  return heightOf(s, i, x, z);
}

/** Is any tile within `d` m of (x, z) on another floor than its own, or a stair? */
export function byEdge(s: Maybe, x: number, z: number, d: number): boolean {
  if (!s) return false;
  const here = tileOf(s, x, z);
  if (here < 0) return false;
  if (s.at[here] > 1) return true;
  for (let r = Math.floor((z - d - s.originZ) / TILE); r <= Math.floor((z + d - s.originZ) / TILE); r++)
    for (let c = Math.floor((x - d - s.originX) / TILE); c <= Math.floor((x + d - s.originX) / TILE); c++)
      if (c >= 0 && r >= 0 && c < s.cols && r < s.rows && s.at[r * s.cols + c] !== s.at[here]) return true;
  return false;
}

/** Is one of them up there and the other below, out of each other's reach? */
export function apart(s: Maybe, a: Spot, b: Spot): boolean {
  return !!s && Math.abs(raised(s, a.x, a.z) - raised(s, b.x, b.z)) > ARMS;
}

/** Does the straight way from a to b go over an edge? */
export function crosses(s: Maybe, a: Spot, b: Spot): boolean {
  if (!s) return false;
  const [ax, az, bx, bz] = [(a.x - s.originX) / TILE, (a.z - s.originZ) / TILE, (b.x - s.originX) / TILE, (b.z - s.originZ) / TILE];
  const barred = (c: number, r: number, bit: number) => c >= 0 && r >= 0 && c < s.cols && r < s.rows && (s.edge[r * s.cols + c] & bit) !== 0;
  for (let i = Math.floor(Math.min(ax, bx)) + 1; i <= Math.floor(Math.max(ax, bx)); i++) if (barred(i - 1, Math.floor(az + ((bz - az) * (i - ax)) / (bx - ax)), 2)) return true;
  for (let j = Math.floor(Math.min(az, bz)) + 1; j <= Math.floor(Math.max(az, bz)); j++) if (barred(Math.floor(ax + ((bx - ax) * (j - az)) / (bz - az)), j - 1, 4)) return true;
  return false;
}

/** Someone `radius` wide at `p` up there, moving (vx, vz): do they step off, and which way? */
export function stepsOff(s: Maybe, p: Spot, vx: number, vz: number, radius: number): Spot | null {
  if (!s) return null;
  const i = tileOf(s, p.x, p.z);
  if (i < 0 || !s.drop[i]) return null;
  const [u, v] = [(p.x - s.originX) / TILE - (i % s.cols), (p.z - s.originZ) / TILE - Math.floor(i / s.cols)];
  for (const [dx, dz, bit] of SIDES) {
    if (!(s.drop[i] & bit)) continue;
    const out = vx * dx + vz * dz;
    const left = (dx > 0 ? 1 - u : dx < 0 ? u : dz > 0 ? 1 - v : v) * TILE;
    // (Up or down a ramp he may brush along its side; he has to turn to it.)
    if (out > 1 && out > Math.abs(vx * dz + vz * dx) * (s.at[i] > 1 ? 1.2 : 0.6) && left < radius + 0.12) return { x: dx, z: dz };
  }
  return null;
}

/** Climbing up: the faces stand this far out from the edge (m), rocks and all. */
export const FACE = 0.3;

/** Someone on the ground at `p`, heading (dx, dz), a unit long: is there high ground to climb straight ahead, its edge at most `within` m away? Fences leave only their gaps. */
export function climbsUp(s: Maybe, p: Spot, dx: number, dz: number, within: number): { x: number; z: number; far: number } | null {
  if (!s) return null;
  const i = tileOf(s, p.x, p.z);
  if (i < 0 || s.at[i]) return null;
  const [u, v] = [(p.x - s.originX) / TILE - (i % s.cols), (p.z - s.originZ) / TILE - Math.floor(i / s.cols)];
  for (const [x, z, bit] of SIDES) {
    if (dx * x + dz * z < 0.85) continue;
    const n = i + x + z * s.cols;
    const far = (x > 0 ? 1 - u : x < 0 ? u : z > 0 ? 1 - v : v) * TILE;
    if (far > within || s.at[n] !== 1 || !(s.edge[i] & bit)) continue;
    if (!s.fenced || s.drop[n] & (bit < 4 ? bit << 2 : bit >> 2)) return { x, z, far };
  }
  return null;
}

/** How high above the ground below someone is, `t` (0–1) of the way through a leap from height `from` to height `to`, at (x, z). */
export function aloft(s: Maybe, t: number, from: number, to: number, arc: number, x: number, z: number): number {
  const fall = from > to ? t * t : 1 - (1 - t) ** 2;
  return Math.max(0, from + (to - from) * fall + Math.sin(t * Math.PI) * arc - raised(s, x, z));
}

/** Works out the edges of what's laid out in `at` and `stairs` on `map`. `gaps`: the only ways through its fences (none: natural cliffs). */
export function makeStorey(map: WalkMap, at: Uint8Array, stairs: Stair[], more: { gaps?: Gap[]; pads?: Box[]; lamps?: Spot[]; fenced?: boolean } = {}): Storey {
  const { cols, rows, originX, originZ } = map;
  const n = cols * rows;
  const s: Storey = { high: HIGH, cols, rows, originX, originZ, at: new Uint8Array(at), stairs, edge: new Uint8Array(n), drop: new Uint8Array(n), rim: new Uint16Array(n), gaps: [], pads: [], lamps: [], fenced: false, ...more };
  const { tiles } = map;
  const floor = (c: number, r: number) => c >= 0 && r >= 0 && c < cols && r < rows && tiles[r * cols + c] !== 0;
  const on = (c: number, r: number) => (c < 0 || r < 0 || c >= cols || r >= rows ? 0 : at[r * cols + c]);
  // The rock round the upper floors stands on them, unless there's ground right beside it.
  const rock = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (tiles[i] && at[i] === 1) for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) rock[i + dr * cols + dc] = 1;
  for (let r = 1; r < rows - 1; r++)
    for (let c = 1; c < cols - 1; c++) {
      if (!rock[r * cols + c] || tiles[r * cols + c]) continue;
      let [upper, ground] = [false, false];
      for (let dr = -2; dr <= 2; dr++)
        for (let dc = -2; dc <= 2; dc++) {
          if (!floor(c + dc, r + dr)) continue;
          if (on(c + dc, r + dr) === 1) upper = true;
          else if (Math.max(Math.abs(dc), Math.abs(dr)) === 1) ground = true;
        }
      if (upper && !ground) s.at[r * cols + c] = 1;
    }
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const k = s.at[i];
      if (k) for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (c + dc < 0 || r + dr < 0 || c + dc >= cols || r + dr >= rows || !s.at[(r + dr) * cols + c + dc]) s.rim[i] |= 1 << ((dr + 1) * 3 + dc + 1);
      if (!tiles[i]) continue;
      for (const [dc, dr, bit] of SIDES) {
        if (!floor(c + dc, r + dr)) continue;
        const other = on(c + dc, r + dr);
        if (k === other) continue;
        // Onto a stair at its foot from the ground, at its top from above.
        const joins = (stair: number, floor: number, x: number, z: number) => {
          const { up } = stairs[stair - 2];
          return floor < 2 && x === up.x * (floor ? 1 : -1) && z === up.z * (floor ? 1 : -1);
        };
        if (k > 1 ? joins(k, other, dc, dr) : other > 1 && joins(other, k, -dc, -dr)) continue;
        s.edge[i] |= bit;
        if (!k || other || !floor(c + 2 * dc, r + 2 * dr) || on(c + 2 * dc, r + 2 * dr)) continue;
        const p = map.centre(c, r);
        // (Off the sides of a ramp, too, unless there are fences.)
        if (!s.fenced || k === 1 && s.gaps.some((g) => g.dx === dc && g.dz === dr && Math.abs((p.x + dc - g.x) * dc + (p.z + dr - g.z) * dr) < 0.1 && Math.abs((p.x - g.x) * dr + (p.z - g.z) * dc) < g.half)) s.drop[i] |= bit;
      }
    }
  return s;
}
