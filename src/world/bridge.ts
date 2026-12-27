import type { WalkMap } from '../game/walkmap';
import { TILE } from '../game/walkmap';

/**
 * The Great Bridge's ground plan: the old dwarves' viaduct over the ravine between the Old Chapel and the
 * Orc Fort. Low walls keep you on it, but here and there they've fallen, and you can step off the edge. Near its
 * north end the roadway itself is gone: the way on is a rope over the side, a little way back (rope.ts).
 */

interface Spot {
  x: number;
  z: number;
}

/** Where the wall is gone on one side, from z0 to z1 (z0 < z1); `bite`: some of the roadway went with it. */
export interface Gap {
  side: -1 | 1;
  z0: number;
  z1: number;
  bite: boolean;
}

export interface Bridge {
  /** Its middle line, and the ravine's south and north rims (`to` < `from`). */
  x: number;
  from: number;
  to: number;
  gaps: Gap[];
  /** The wider place halfway across. */
  court: { z0: number; z1: number };
  /** Where it has fallen in, right across. */
  broken: { z0: number; z1: number };
  /** Where the rope hangs over the side. */
  rope: { side: -1 | 1; z: number };
  /** Tiles open to walk into but with nothing to stand on (indices in the map). */
  holes: Set<number>;
}

/** Tiles from rim to rim, and from the far rim to the gate. */
export const SPAN = 60;
export const APRON = 7;
/** Half the roadway's width, and what's left of it beside a bite, and at the court (m). */
export const HALF = 5;
const BITTEN = 3;
export const COURT_HALF = 9;
/** Rows from the south rim: first, how many, and whether the roadway is bitten. Every other one on the other side. */
const GAPS = [[8, 2, false], [17, 3, true], [23, 2, false], [36, 3, true], [44, 2, false]] as const;
/** Here (rows, first and past the last) the whole roadway is gone: far too wide to jump. Of these, so many are open to step off into. */
const BREAK = [52, 58] as const;
const BRINK = 3;
/** The row the rope hangs at, on the side that keeps its wall further on. */
const ROPE = 42;
const COURT = [27, 6] as const;
/** This far past the edge (m) there's no standing. */
const OVER = 0.2;

/** Falling: how long until it's over (s), and how far down after `t` s (m). */
export const FALL_TIME = 1.25;
export const fallen = (t: number): number => 11 * t * t;

/** Lays the bridge out north from the rim at row `head`; `flip`: which side the first gap is on. Its floor goes into `floor`. */
export function makeBridge(map: WalkMap, col: number, head: number, flip: boolean, floor: Set<number>): Bridge {
  const z = (row: number) => map.originZ + (head - row) * TILE;
  const gaps: Gap[] = GAPS.map(([row, n, bite], i) => ({ side: (i % 2 === 0) === flip ? 1 : -1, z0: z(row + n), z1: z(row), bite }));
  const bridge: Bridge = { x: map.centre(col, head).x, from: z(0), to: z(SPAN), gaps, court: { z0: z(COURT[0] + COURT[1]), z1: z(COURT[0]) }, broken: { z0: z(BREAK[1]), z1: z(BREAK[0]) }, rope: { side: gaps[gaps.length - 1].side === 1 ? -1 : 1, z: z(ROPE) - TILE / 2 }, holes: new Set() };
  for (let r = head - SPAN; r < head; r++)
    for (let c = col - 6; c <= col + 6; c++) {
      const p = map.centre(c, r);
      const side = p.x < bridge.x ? -1 : 1;
      const out = Math.abs(p.x - bridge.x);
      const i = r * map.cols + c;
      if (p.z < bridge.broken.z1) {
        // (Nobody gets to the stump on the far side.)
        if (out < HALF && p.z > bridge.broken.z1 - BRINK * TILE) {
          floor.add(i);
          bridge.holes.add(i);
        }
      } else if (out < edge(bridge, side, p.z)) floor.add(i);
      else if (out < HALF + TILE && gapAt(bridge, side, p.z)) {
        floor.add(i);
        bridge.holes.add(i);
      }
    }
  return bridge;
}

function gapAt(b: Bridge, side: number, z: number): Gap | undefined {
  return b.gaps.find((g) => g.side === side && z >= g.z0 && z < g.z1);
}

/** How far the roadway reaches from the middle on that side at z (m). */
export function edge(b: Bridge, side: number, z: number): number {
  if (z >= b.court.z0 && z < b.court.z1) return COURT_HALF;
  return gapAt(b, side, z)?.bite ? BITTEN : HALF;
}

/** Is z between the rims? */
export function inRavine(b: Bridge | undefined, z: number): boolean {
  return !!b && z > b.to && z < b.from;
}

/** Has whoever is at (x, z) stepped off the edge? */
export function offEdge(b: Bridge | undefined, { x, z }: Spot): boolean {
  if (!b || !inRavine(b, z)) return false;
  if (z < b.broken.z1 - OVER) return true;
  const side = x < b.x ? -1 : 1;
  return Math.abs(x - b.x) > edge(b, side, z) + OVER;
}

/** Those who look after themselves don't fall: moves `p` back from the edge, `most` m at a time. */
export function keepOn(b: Bridge | undefined, p: Spot, most = 0.15): void {
  if (!b || !inRavine(b, p.z)) return;
  if (p.z < b.broken.z1 + 0.5) p.z += Math.min(b.broken.z1 + 0.5 - p.z, most);
  const side = p.x < b.x ? -1 : 1;
  const over = Math.abs(p.x - b.x) - (edge(b, side, p.z) - 0.5);
  if (over > 0) p.x -= side * Math.min(over, most);
}
