import { FIGHTS } from './plots';
import { TOWER } from './annexes';
import type { EnemyKind } from '../game/enemies';
import { FLOOR, WalkMap } from '../game/walkmap';
import { mulberry32 } from '../util/rng';
import type { Level, LevelTheme } from './levelgen';
import { byEdge, JUMP, makeStorey, raised, type Box, type Gap, type Spot, type Stair } from './storey';

/**
 * Which parts of a level lie on its upper storey. They follow from how it's laid out, so how many there
 * are, and how big, differs from level to level and from run to run. First its terraces: whole stretches
 * of the level, halls, corridors and all, lie one floor up; cliffs run right across the halls between, and
 * stairs lead up wherever there's room. Then shelves and galleries along the walls of what's below (partly
 * cut into the rock), and passages through the rock that join those near each other.
 */
interface Style {
  /** How much of its ground is terraces (a share, from–to), and how wide they are (m). */
  share: [number, number];
  wide: number;
  /** At most how many shelves along the walls, and how many bluffs in the open (from–to); how far apart (m). */
  shelves: [number, number];
  bluffs: [number, number];
  apart: number;
  /** From front to back, in tiles. */
  deep: [number, number];
  /** Shelves may be cut into the rock; passages may join them. */
  dig: boolean;
  /** Ragged outlines, and cliffs to jump down from anywhere (else: straight, fenced, with gaps). */
  natural: boolean;
  /** Whole rooms lie up or down instead, joined by stairs from wall to wall: the only cliffs are those of the shelves. */
  rooms?: boolean;
}

const STYLES: Partial<Record<LevelTheme['layout'], Style>> = {
  forest: { share: [0.16, 0.26], wide: 52, shelves: [0, 0], bluffs: [0, 0], apart: 40, deep: [4, 6], dig: false, natural: true },
  cavern: { share: [0.26, 0.38], wide: 38, shelves: [2, 5], bluffs: [0, 0], apart: 30, deep: [4, 6], dig: true, natural: true },
  crypt: { share: [0.3, 0.42], wide: 44, shelves: [2, 4], bluffs: [0, 0], apart: 30, deep: [3, 4], dig: true, natural: false, rooms: true },
  fortress: { share: [0.24, 0.34], wide: 34, shelves: [2, 5], bluffs: [0, 0], apart: 34, deep: [3, 4], dig: false, natural: false },
  open: { share: [0.2, 0.32], wide: 36, shelves: [1, 4], bluffs: [0, 2], apart: 36, deep: [4, 5], dig: true, natural: false },
  halls: { share: [0.28, 0.4], wide: 40, shelves: [2, 5], bluffs: [0, 0], apart: 32, deep: [4, 6], dig: true, natural: true },
};

/** In tiles: how long a stair is, and the clear ground before its foot. */
export const [RUN, FOOT] = [5, 2];
/** Ghosts are never further than this (m) from a ledge that has anybody near it. */
const HAUNT = 26;
/** How far a passage may run (tiles). */
const PASSAGE = 34;
/** How much room each kind of thing needs from a cliff, so nothing hangs over it (m, on top of its radius). */
const ROOM: Partial<Record<string, number>> = { tree: 2.2, ancient: 3.4 };

type Tile = [c: number, r: number];

class Planner {
  readonly m: WalkMap;
  readonly at: Uint8Array;
  readonly stairs: Stair[] = [];
  readonly gaps: Gap[] = [];
  readonly parts: Box[] = [];
  readonly lamps: Spot[] = [];
  /** Where each part's deck is widest: a tile from which passages start, and where a chest can stand. */
  readonly hearts: Tile[] = [];
  /** Tiles that must stay as they are (1), and those that may lie on either storey, but not on both (2). */
  private readonly keep: Uint8Array;
  /** The latter, in groups that lie on one floor together; `low`: on the ground. */
  private readonly even: { tiles: number[]; low: boolean }[] = [];
  private readonly level: Level;
  private readonly style: Style;
  private readonly fort: boolean;
  private readonly rng: () => number;
  private reached: number;
  /** Where stairs are (their middles). */
  private readonly flights: Spot[] = [];

  constructor(level: Level, style: Style, fort: boolean) {
    [this.level, this.style, this.fort] = [level, style, fort];
    const old = level.map;
    this.m = new WalkMap(old.cols, old.rows, old.originX, old.originZ, new Uint8Array(old.tiles));
    this.at = new Uint8Array(old.cols * old.rows);
    this.keep = new Uint8Array(old.cols * old.rows);
    this.rng = mulberry32(level.seed ^ 0x2f100);
    this.reached = this.reach();
    this.markKept();
  }

  private reach(): number {
    return this.m.distanceField(this.level.start.x, this.level.start.z).reduce((n, d) => n + Number(d >= 0), 0);
  }

  private i(c: number, r: number): number {
    return r * this.m.cols + c;
  }

  private range([a, b]: readonly [number, number]): number {
    return a + Math.floor(this.rng() * (b - a + 1));
  }

  /** What the level needs where it is: its way in and out, the guardian's hall, quests, doors, water, paths. */
  private markKept(): void {
    const { m, keep, level: l } = this;
    const near = (p: Spot, d: number, how = 1) => {
      for (let r = Math.max(0, m.row(p.z - d)); r <= Math.min(m.rows - 1, m.row(p.z + d)); r++)
        for (let c = Math.max(0, m.col(p.x - d)); c <= Math.min(m.cols - 1, m.col(p.x + d)); c++) {
          const q = m.centre(c, r);
          if (Math.hypot(q.x - p.x, q.z - p.z) < d && keep[this.i(c, r)] !== 1) keep[this.i(c, r)] = how;
        }
    };
    const discs: { x: number; z: number; r: number }[] = [];
    const even = (p: Spot, d: number) => {
      near(p, d, 2);
      discs.push({ x: p.x, z: p.z, r: d });
    };
    const all = (list: readonly Spot[] | undefined, d: number) => list?.forEach((p) => near(p, d));
    near(l.start, 26);
    if (l.exit) near(l.exit, 26);
    for (const h of l.halls) if (h.kind === 'boss') near(h, h.r * 1.42 + 8);
    l.chests.forEach((p) => even(p, 5));
    l.landmarks.forEach((p) => even(p, Math.max(8, ...l.props.filter((q) => q.kind === 'landmark' && Math.hypot(q.x - p.x, q.z - p.z) < 6).map((q) => q.r + 5))));
    all(l.brook, 8.5);
    l.trails?.forEach((t) => all(t, 4.5));
    all(l.river?.bank, 15.5);
    for (const q of l.quests ?? []) {
      near(q, q.r + (FIGHTS.includes(q.kind) ? 2.5 : 5));
      all(q.spots, 5);
      all(q.path, 4);
    }
    for (const p of l.props) if (p.kind === 'campfire' || p.kind === 'throne' || p.kind === 'lavapit') even(p, p.r + 3.5);
    // (The fort's gatehouses stand on the ground.)
    if (this.fort) for (let i = 0; i < keep.length; i++) if (m.tiles[i]) {
      const p = m.centre(i % m.cols, Math.floor(i / m.cols));
      if (!l.halls.some((h) => Math.max(Math.abs(p.x - h.x), Math.abs(p.z - h.z)) < h.r)) near(p, 5);
    }
    if (l.outpost) near(l.outpost, l.outpost.r + 20);
    for (const a of l.annexes ?? []) for (const d of a.doors) near(d.out, 12);
    // (The mill's tower stands beside its door: a bank under it would tear it apart.)
    for (const a of l.annexes ?? []) if (a.kind === 'mill') near({ x: a.doors[0].out.x + TOWER.fromDoor.x, z: a.doors[0].out.z + TOWER.fromDoor.z }, 7);
    const caves = (l.annexes ?? []).map((a) => a.box);
    for (let i = 0; i < keep.length; i++) {
      const [c, r] = [i % m.cols, Math.floor(i / m.cols)];
      const p = m.centre(c, r);
      // (Three tiles of solid rim all round.)
      if (c < 4 || r < 4 || c >= m.cols - 4 || r >= m.rows - 4 || caves.some((b) => p.x > b.x0 - 10 && p.x < b.x1 + 10 && p.z > b.z0 - 10 && p.z < b.z1 + 10)) keep[i] = 1;
    }
    // Discs that touch go together, and with the ground if any of it must stay there.
    for (const e of discs) {
      const group = { tiles: [] as number[], low: false };
      for (let r = Math.max(0, m.row(e.z - e.r)); r <= Math.min(m.rows - 1, m.row(e.z + e.r)); r++)
        for (let c = Math.max(0, m.col(e.x - e.r)); c <= Math.min(m.cols - 1, m.col(e.x + e.r)); c++) {
          if (!m.isFloor(c, r)) continue;
          group.tiles.push(this.i(c, r));
          if (keep[this.i(c, r)] === 1) group.low = true;
        }
      const own = new Set(group.tiles);
      for (let k = this.even.length - 1; k >= 0; k--) {
        const g = this.even[k];
        if (!g.tiles.some((i) => own.has(i))) continue;
        g.tiles.forEach((i) => own.add(i));
        group.low ||= g.low;
        this.even.splice(k, 1);
      }
      this.even.push({ tiles: [...own], low: group.low });
    }
  }

  /** On the ground, and open. */
  private ground(c: number, r: number): boolean {
    return this.m.isFloor(c, r) && !this.at[this.i(c, r)];
  }

  private free(c: number, r: number): boolean {
    return c >= 0 && r >= 0 && c < this.m.cols && r < this.m.rows && !this.keep[this.i(c, r)] && !this.at[this.i(c, r)];
  }

  /** The box round some tiles (m). */
  private box(tiles: readonly Tile[]): Box {
    const at = tiles.map(([c, r]) => this.m.centre(c, r));
    const [x, z] = [at.map((p) => p.x), at.map((p) => p.z)];
    return { x0: Math.min(...x) - 1, x1: Math.max(...x) + 1, z0: Math.min(...z) - 1, z1: Math.max(...z) + 1 };
  }

  private middle(b: Box): Spot {
    return { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 };
  }

  /** Builds a deck and its stairs, unless something would be cut off. */
  private build(deck: Tile[], stairs: { tiles: Tile[]; up: Spot }[], heart: Tile, foot: Tile[] = []): boolean {
    const { m } = this;
    const whole = [...deck, ...stairs.flatMap((s) => s.tiles)];
    const box = this.box(whole);
    const mid = this.middle(box);
    if (this.parts.some((p) => Math.hypot(this.middle(p).x - mid.x, this.middle(p).z - mid.z) < this.style.apart) || this.flights.some((p) => Math.hypot(p.x - mid.x, p.z - mid.z) < 12)) return false;
    const [tiles, at] = [new Uint8Array(m.tiles), new Uint8Array(this.at)];
    let dug = 0;
    for (const [c, r] of [...whole, ...foot]) if (!m.isFloor(c, r)) {
      m.tiles[this.i(c, r)] = FLOOR;
      dug++;
    }
    for (const [c, r] of deck) this.at[this.i(c, r)] = 1;
    stairs.forEach((s, k) => s.tiles.forEach(([c, r]) => (this.at[this.i(c, r)] = 2 + this.stairs.length + k)));
    const all = [...this.stairs, ...stairs.map((s): Stair => ({ ...this.box(s.tiles), up: s.up }))];
    m.storey = makeStorey(m, this.at, all);
    const reached = this.reach();
    if (reached < this.reached + dug || this.secondWay()) {
      m.tiles.set(tiles);
      this.at.set(at);
      return false;
    }
    this.reached = reached;
    this.stairs.splice(0, Infinity, ...all);
    this.parts.push(box);
    this.hearts.push(heart);
    this.flights.push(...stairs.map((s) => this.middle(this.box(s.tiles))));
    return true;
  }

  /** Terraces: stretches of the level that lie one floor up, whatever is on them. The first arrangement that comes out as wide as they should be (else the widest of a few). */
  terraces(): void {
    const { m, at, style } = this;
    const start = new Uint8Array(m.tiles);
    const reached = this.reached;
    let best: { share: number; tiles: Uint8Array; at: Uint8Array; stairs: Stair[]; flights: Spot[]; reached: number } | null = null;
    for (let i = 0; i < 6 && (best?.share ?? 0) < style.share[0] * 0.6; i++) {
      m.tiles.set(start);
      at.fill(0);
      m.storey = null;
      this.reached = reached;
      this.stairs.length = this.flights.length = 0;
      this.arrange();
      // (With only one way left to the guardian, or a ramp from one raised floor to another, it won't do.)
      const share = this.stairs.every((s) => this.leads(s)) && !this.secondWay() ? at.reduce((n, k, t) => n + Number(k === 1 && m.tiles[t] > 0), 0) / reached : -1;
      if (!best || share > best.share) best = { share, tiles: new Uint8Array(m.tiles), at: new Uint8Array(at), stairs: [...this.stairs], flights: [...this.flights], reached: this.reached };
    }
    m.tiles.set(best!.tiles);
    at.set(best!.at);
    this.stairs.splice(0, Infinity, ...best!.stairs);
    this.flights.splice(0, Infinity, ...best!.flights);
    this.reached = best!.reached;
    this.terraced = this.stairs.length;
    this.findHearts();
  }

  /** Does the stair go from the ground to the floor above? */
  private leads(s: Stair): boolean {
    const { x, z } = this.middle(s);
    const half = Math.abs(s.up.x ? s.x1 - s.x0 : s.z1 - s.z0) / 2 + 1;
    const on = (d: number) => this.at[this.i(this.m.col(x + s.up.x * d), this.m.row(z + s.up.z * d))];
    return on(-half) === 0 && on(half) === 1;
  }

  /** Is there another way to the guardian, once the shortest is blocked? If not: how far one gets (-1: not there). */
  private secondWay(): Int32Array | null {
    const { m, level: { start, halls } } = this;
    const boss = halls.find((h) => h.kind === 'boss')!;
    const field = m.distanceField(boss.x, boss.z);
    const tiles = new Uint8Array(m.tiles);
    for (let i = this.i(m.col(start.x), m.row(start.z)); field[i] > 0; ) {
      let next = i;
      for (const d of [-m.cols - 1, -m.cols, 1 - m.cols, -1, 1, m.cols - 1, m.cols, m.cols + 1]) if (m.tiles[i + d] && field[i + d] >= 0 && field[i + d] < field[next]) next = i + d;
      if (next === i) break;
      i = next;
      const p = m.centre(i % m.cols, Math.floor(i / m.cols));
      if (Math.hypot(p.x - start.x, p.z - start.z) > 25 && Math.hypot(p.x - boss.x, p.z - boss.z) > boss.r + 6) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) tiles[i + b * m.cols + a] = 0;
    }
    const blocked = new WalkMap(m.cols, m.rows, m.originX, m.originZ, tiles);
    blocked.storey = m.storey;
    const far = blocked.distanceField(start.x, start.z);
    return far[this.i(m.col(boss.x), m.row(boss.z))] >= 0 ? null : far;
  }

  private arrange(): void {
    const { m, at, keep, style, rng } = this;
    const n = m.cols * m.rows;
    // Soft noise, in steps of three tiles where things are built square.
    const N = 24;
    // (Wider or narrower each time, in case one doesn't suit the place.)
    const wide = style.wide * (0.75 + rng() * 0.5);
    const dots = Array.from({ length: N * N }, () => rng());
    const smooth = (t: number) => t * t * (3 - 2 * t);
    const cloud = (x: number, z: number, wide: number) => {
      const [fx, fz] = [(x + 900) / wide, (z + 900) / wide];
      const [i, j] = [Math.floor(fx), Math.floor(fz)];
      const [u, v] = [smooth(fx - i), smooth(fz - j)];
      const d = (a: number, b: number) => dots[(b % N) * N + (a % N)];
      return (d(i, j) * (1 - u) + d(i + 1, j) * u) * (1 - v) + (d(i, j + 1) * (1 - u) + d(i + 1, j + 1) * u) * v;
    };
    const step = this.fort ? 5 : style.natural ? 1 : 4;
    const lies = Float32Array.from({ length: n }, (_, i) => {
      const [c, r] = [i % m.cols, Math.floor(i / m.cols)];
      const p = m.centre(Math.floor(c / step) * step, Math.floor(r / step) * step);
      return cloud(p.x, p.z, wide) + (style.natural ? 0.16 * cloud(p.x + 300, p.z, 9) : 0);
    });
    const floors: number[] = [];
    for (let i = 0; i < n; i++) if (m.tiles[i] && keep[i] !== 1) floors.push(i);
    const sorted = floors.map((i) => lies[i]).sort((a, b) => b - a);
    const line = sorted[Math.floor(sorted.length * (style.share[0] + rng() * (style.share[1] - style.share[0])))];
    for (const i of floors) at[i] = Number(lies[i] > line);
    const round = [-1, 0, 1].flatMap((dr) => [-1, 0, 1].map((dc) => dr * m.cols + dc));
    const tidy = () => {
      // No slivers, up there or down here; and what must lie even does.
      for (const kind of [1, 0]) {
        const core = new Uint8Array(n);
        for (let i = 0; i < n; i++) if (m.tiles[i] && at[i] === kind) core[i] = Number(round.every((d) => !m.tiles[i + d] || at[i + d] === kind));
        for (const i of floors) if (at[i] === kind && !round.some((d) => core[i + d])) at[i] = 1 - kind;
      }
      for (const e of this.even) {
        const up = Number(!e.low && e.tiles.reduce((k, i) => k + at[i], 0) * 2 > e.tiles.length);
        for (const i of e.tiles) at[i] = up;
      }
    };
    // No terrace, nor any pit in one, smaller than a room.
    const crumbs = () => {
      const seen = new Uint8Array(n);
      for (const i of floors) {
        if (seen[i]) continue;
        const piece = [i];
        seen[i] = 1;
        for (const k of piece) for (const d of [1, -1, m.cols, -m.cols]) if (m.tiles[k + d] && !seen[k + d] && at[k + d] === at[k]) {
          seen[k + d] = 1;
          piece.push(k + d);
        }
        if (piece.length < 45 && piece.every((k) => keep[k] !== 1)) for (const k of piece) at[k] = 1 - at[k];
      }
    };
    tidy();
    crumbs();
    tidy();
    // (The same luck each time round, so what works stays.)
    this.barred.clear();
    this.luck = Float32Array.from({ length: n }, () => rng());
    // (Caves and outposts have doors of their own: they're cut off as it is.)
    const before = m.distanceField(this.level.start.x, this.level.start.z);
    const size = this.reached;
    const TURNS = 24;
    for (let turn = 0; turn <= TURNS; turn++) {
      const plain = new Uint8Array(at);
      this.climb();
      m.storey = makeStorey(m, at, this.stairs);
      const way = m.distanceField(this.level.start.x, this.level.start.z);
      let whole = true;
      const seen = new Uint8Array(n);
      for (let i = 0; i < n; i++) {
        if (!m.tiles[i] || way[i] >= 0 || before[i] < 0 || seen[i] || at[i] > 1) continue;
        // Cut off: a nook is filled in, a big piece goes to the other storey.
        const piece = [i];
        seen[i] = 1;
        for (const k of piece) for (const d of [1, -1, m.cols, -m.cols]) if (m.tiles[k + d] && !seen[k + d] && at[k + d] === at[i]) {
          seen[k + d] = 1;
          piece.push(k + d);
        }
        // (Not the foot of a stair.)
        const nook = piece.length < 7 && piece.every((k) => !keep[k] && [1, -1, m.cols, -m.cols].every((d) => at[k + d] < 2 || (Math.abs(d) === 1 ? !this.stairs[at[k + d] - 2].up.x : !this.stairs[at[k + d] - 2].up.z)));
        whole &&= nook;
        if (nook) for (const k of piece) [m.tiles[k], at[k], plain[k]] = [0, 0, 0];
        else {
          // (An upper piece comes down; ground shut in goes up to what's round it, or that comes down.)
          const beside = (k: number) => [1, -1, m.cols, -m.cols].map((d) => k + d).filter((q) => m.tiles[q] && plain[q] !== at[i]);
          // (Shut in by the side of a stair: no stair there, next time.)
          if (piece.length < 45) for (const k of piece) for (const d of [1, -1, m.cols, -m.cols]) if (at[k + d] > 1) this.barred.add(k + d);
          if (at[i]) for (const k of piece) plain[k] = 0;
          else if (turn > 5 || piece.some((k) => keep[k] === 1)) for (const k of piece) for (const q of beside(k)) for (let dr = -4; dr <= 4; dr++) for (let dc = -4; dc <= 4; dc++) plain[q + dr * m.cols + dc] = 0;
          else if (piece.some((k) => beside(k).some((q) => way[q] >= 0))) for (const k of piece) plain[k] = 1;
        }
      }
      if (whole) {
        // One terrace that leaves no second way to the guardian comes down: the smallest that parts what can be reached from what can't.
        const far = this.secondWay();
        if (!far) break;
        const parts = new Map<number, number[]>();
        const piece = new Int32Array(n).fill(-1);
        for (let i = 0; i < n; i++) {
          if (!m.tiles[i] || plain[i] !== 1) continue;
          let id = piece[i];
          if (id < 0) {
            id = piece[i] = i;
            const all = [i];
            for (const k of all) for (const d of [1, -1, m.cols, -m.cols]) if (m.tiles[k + d] && plain[k + d] === 1 && piece[k + d] < 0) {
              piece[k + d] = id;
              all.push(k + d);
            }
            piece[i] = id;
          }
          const parted = [1, -1, m.cols, -m.cols].some((d) => m.tiles[i + d] && !plain[i + d] && far[i] >= 0 !== far[i + d] >= 0);
          if (!parted) continue;
          if (!parts.has(id)) parts.set(id, []);
          // (At first only what's near the cliff: further along there may be room for a stair.)
          if (turn < 12) for (let dr = -5; dr <= 5; dr++) for (let dc = -5; dc <= 5; dc++) if (plain[i + dr * m.cols + dc] === 1) parts.get(id)!.push(i + dr * m.cols + dc);
        }
        if (turn >= 12) for (let i = 0; i < n; i++) parts.get(piece[i])?.push(i);
        const [least] = [...parts.values()].sort((a, b) => a.length - b.length);
        if (!least) break;
        for (const k of least) plain[k] = 0;
      }
      // Again, without what didn't work (in the end, without any).
      for (const e of this.even) if (e.tiles.some((i) => m.tiles[i] && !plain[i])) for (const i of e.tiles) plain[i] = 0;
      at.set(turn < TURNS - 1 ? plain : new Uint8Array(n));
      this.stairs.length = this.flights.length = 0;
    }
    m.storey = makeStorey(m, at, this.stairs);
    this.reached = this.reach();
    if (this.reached < size * 0.9) throw new Error('storeyPlan: too much of the level is cut off');
  }

  /** Whole rooms, with their halves of the halls between them, lie one floor up. Where a hall leads from one floor to the other, a flight of stairs fills it from wall to wall. */
  rooms(): void {
    const { m, at, keep, style, rng } = this;
    const n = m.cols * m.rows;
    interface Flight { tiles: Tile[]; low: number; top: number; along: Spot; niches: number[]; mid: Spot; luck: number }
    const found: Flight[] = [];
    for (let r = 4; r < m.rows - 12; r++) for (let c = 4; c < m.cols - 12; c++) for (const [dx, dz] of [[1, 0], [0, 1]]) {
      const tile = (k: number, w: number): Tile => [c + dx * k + dz * w, r + dz * k + dx * w];
      if (!m.isFloor(...tile(0, 0)) || m.isFloor(...tile(0, -2))) continue;
      for (const wide of [3, 4, 5]) {
        const [tiles, niches]: [Tile[], number[]] = [[], []];
        let ok = true;
        for (let k = -FOOT; k < RUN + FOOT && ok; k++) for (let w = 0; w < wide && ok; w++) {
          ok = m.isFloor(...tile(k, w));
          if (k < 0 || k >= RUN) continue;
          ok &&= !keep[this.i(...tile(k, w))];
          tiles.push(tile(k, w));
        }
        // Beside it, the walls: a burial niche in them is filled in.
        for (let k = 0; k < RUN && ok; k++) for (const [w, out] of [[-1, -2], [wide, wide + 1]]) {
          const t = tile(k, w);
          if (!m.isFloor(...t)) continue;
          ok = !keep[this.i(...t)] && !m.isFloor(...tile(k, out)) && !m.isFloor(...tile(k - 1, w)) && !m.isFloor(...tile(k + 1, w));
          niches.push(this.i(...t));
        }
        if (ok) found.push({ tiles, low: this.i(...tile(-1, 1)), top: this.i(...tile(RUN, 1)), along: { x: dx, z: dz }, niches, mid: this.middle(this.box(tiles)), luck: rng() });
      }
    }
    found.sort((a, b) => b.luck - a.luck);
    let flights: Flight[] = [];
    for (const f of found) if (flights.every((g) => Math.hypot(g.mid.x - f.mid.x, g.mid.z - f.mid.z) > 15)) flights.push(f);
    // What's left when every flight is taken out: the parts that can lie up or down.
    const part = new Int32Array(n);
    const sizes: number[] = [];
    const split = () => {
      part.fill(-1);
      sizes.length = 0;
      const shut = new Uint8Array(n);
      for (const f of flights) for (const i of [...f.tiles.map((t) => this.i(...t)), ...f.niches]) shut[i] = 1;
      for (let i = 0; i < n; i++) {
        if (!m.tiles[i] || shut[i] || part[i] >= 0) continue;
        const all = [i];
        part[i] = sizes.length;
        for (const k of all) for (const d of [1, -1, m.cols, -m.cols]) if (m.tiles[k + d] && !shut[k + d] && part[k + d] < 0) {
          part[k + d] = part[i];
          all.push(k + d);
        }
        sizes.push(all.length);
      }
    };
    split();
    // (A bit of hall between two flights is no room.)
    for (let less = true; less; ) {
      const small = flights.find((f) => part[f.low] === part[f.top] || sizes[part[f.low]] < 40 || sizes[part[f.top]] < 40);
      less = !!small;
      if (small) flights = flights.filter((f) => f !== small);
      split();
    }
    // What must lie even lies in one part, or its parts go together.
    const joined = sizes.map((_, k) => k);
    const root = (k: number): number => (joined[k] === k ? k : root(joined[k]));
    const low = new Set<number>();
    for (let i = 0; i < n; i++) if (part[i] >= 0 && keep[i] === 1) low.add(part[i]);
    for (const e of this.even) {
      const parts = [...new Set(e.tiles.map((i) => part[i]).filter((k) => k >= 0))];
      parts.forEach((k) => (joined[root(k)] = root(parts[0])));
      if (e.low && parts.length) low.add(parts[0]);
    }
    const down = new Set([...low].map(root));
    const groups = [...new Set(joined.map((_, k) => root(k)))].filter((k) => !down.has(k)).map((k) => ({ k, size: sizes.reduce((sum, s, j) => sum + (root(j) === k ? s : 0), 0), luck: rng() })).sort((a, b) => b.luck - a.luck);
    let room = this.reached * (style.share[0] + rng() * (style.share[1] - style.share[0]));
    const up = new Set<number>();
    for (const g of groups) if (g.size <= room * 1.15) {
      up.add(g.k);
      room -= g.size;
    }
    const high = (i: number) => Number(part[i] >= 0 && up.has(root(part[i])));
    for (let i = 0; i < n; i++) if (m.tiles[i] && part[i] >= 0) at[i] = high(i);
    for (const f of flights) {
      const [a, b] = [high(f.low), high(f.top)];
      if (a === b) for (const i of [...f.tiles.map((t) => this.i(...t)), ...f.niches]) at[i] = a;
      else {
        const k = this.stairs.push({ ...this.box(f.tiles), up: b ? f.along : { x: -f.along.x, z: -f.along.z } }) + 1;
        for (const t of f.tiles) at[this.i(...t)] = k;
        for (const i of f.niches) m.tiles[i] = 0;
        this.flights.push(f.mid);
      }
    }
    m.storey = makeStorey(m, at, this.stairs);
    this.reached = this.reach();
    this.findHearts();
  }

  /** Every terrace has a heart: its tile furthest from any edge. */
  private findHearts(): void {
    const { m, at, keep } = this;
    const n = m.cols * m.rows;
    const seen = new Set<number>();
    for (let i = 0; i < n; i++) {
      if (!m.tiles[i] || at[i] !== 1 || seen.has(i)) continue;
      const deck = this.deckOf([i % m.cols, Math.floor(i / m.cols)]);
      deck.forEach(([c, r]) => seen.add(this.i(c, r)));
      const inner = (t: Tile) => {
        let d = 1;
        while (d < 7 && [-d, 0, d].every((dr) => [-d, 0, d].every((dc) => m.tiles[this.i(t[0] + dc, t[1] + dr)] && at[this.i(t[0] + dc, t[1] + dr)] === 1))) d++;
        return d;
      };
      let [best, most] = [deck[0], 0];
      for (const t of deck) {
        const d = keep[this.i(...t)] ? 0 : inner(t);
        if (d > most) [best, most] = [t, d];
      }
      if (deck.length > 30) this.hearts.push(best);
    }
  }
  private luck = new Float32Array(0);
  /** Where no stair may be, or it shuts something in. */
  private readonly barred = new Set<number>();
  /** How many of the stairs belong to terraces. */
  private terraced = 0;

  /** Stairs up to the terraces: first those that join what's apart, then more wherever there's a long cliff. */
  private climb(): void {
    const { m, at, keep, luck } = this;
    const found: { tiles: Tile[]; up: Spot; low: number; top: number; mid: Spot; luck: number }[] = [];
    for (let r = 5; r < m.rows - 5; r++) for (let c = 5; c < m.cols - 5; c++) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (!m.tiles[this.i(c, r)] || at[this.i(c, r)] || at[this.i(c + dx, r + dz)] !== 1) continue;
      // (dx, dz) leads up: (c, r) is the last tile on the ground, and the flight goes on beside it, along (dz, dx).
      const edge = (w: number) => this.ground(c + dz * w, r + dx * w) && m.isFloor(c + dz * w + dx, r + dx * w + dz) && at[this.i(c + dz * w + dx, r + dx * w + dz)] === 1;
      if (!edge(0) || !edge(1) || !edge(2)) continue;
      let wide = 3;
      while (wide < 5 && edge(wide)) wide++;
      // A passage is taken up from wall to wall.
      const shut = (w: number) => !m.isFloor(c + dz * w, r + dx * w);
      if (wide === 5 && edge(5) && !shut(6)) wide = 4;
      for (const inward of [0, RUN]) {
        const tiles: Tile[] = [];
        let ok = true;
        for (let w = 0; w < wide && ok; w++)
          for (let k = -RUN - FOOT + 1; k <= 2 && ok; k++) {
            const t: Tile = [c + dz * w + dx * (k + inward), r + dx * w + dz * (k + inward)];
            const i = this.i(...t);
            const stair = k > -RUN && k <= 0;
            const upper = k + inward > 0;
            if (!m.isFloor(...t) || at[i] !== Number(upper) || (stair && (keep[i] || this.barred.has(i)))) ok = false;
            else if (stair) tiles.push(t);
          }
        if (ok) found.push({ tiles, up: { x: dx, z: dz }, low: this.i(c - dx, r - dz), top: this.i(c + dx * (RUN + 1), r + dz * (RUN + 1)), mid: this.middle(this.box(tiles)), luck: luck[this.i(c, r)] + (inward ? 0.15 : 0) + wide * 0.1 });
      }
    }
    found.sort((a, b) => b.luck - a.luck);
    // Which piece of the level each tile is in.
    const piece = new Int32Array(m.cols * m.rows).fill(-1);
    const joined: number[] = [];
    for (let i = 0; i < piece.length; i++) {
      if (!m.tiles[i] || piece[i] >= 0) continue;
      const id = joined.push(joined.length) - 1;
      const all = [i];
      piece[i] = id;
      for (const k of all) for (const d of [1, -1, m.cols, -m.cols]) if (m.tiles[k + d] && piece[k + d] < 0 && at[k + d] === at[k]) {
        piece[k + d] = id;
        all.push(k + d);
      }
    }
    const root = (i: number): number => (joined[i] === i ? i : root(joined[i]));
    const put = (f: (typeof found)[number]): boolean => {
      // (Not on top of another, nor in its way.)
      if (f.tiles.some(([c, r]) => [-2, 0, 2].some((dr) => [-2, 0, 2].some((dc) => at[this.i(c + dc, r + dr)] > 1)))) return false;
      const k = this.stairs.push({ ...this.box(f.tiles), up: f.up }) + 1;
      if (k > 250) return false;
      for (const [c, r] of f.tiles) at[this.i(c, r)] = k;
      this.flights.push(f.mid);
      return true;
    };
    for (const f of found) {
      const [a, b] = [piece[f.low], piece[f.top]].map((i) => (i < 0 ? -1 : root(i)));
      if (a < 0 || b < 0 || a === b || !put(f)) continue;
      joined[a] = b;
    }
    for (const f of found) if (this.flights.every((p) => Math.hypot(p.x - f.mid.x, p.z - f.mid.z) > this.style.apart)) put(f);
  }

  /** Shelves along the walls: their backs in the rock, a stair at one end, the front looking out. */
  shelves(): void {
    const { m, style } = this;
    const want = this.range(style.shelves);
    if (!want) return;
    const south = Math.min(m.rows, ...(this.level.annexes ?? []).map((a) => m.row(a.box.z0) - 6));
    const found: { score: number; put: () => boolean }[] = [];
    // `f`: from its back to its front; `s`: along it, from before the stair's foot.
    for (const [fx, fz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) for (const turn of [-1, 1]) {
      const [sx, sz] = [fz * turn, fx * turn];
      for (let r0 = 4; r0 < south; r0++) for (let c0 = 4; c0 < m.cols - 4; c0++) {
        if (m.tiles[this.i(c0 - fx, r0 - fz)] || !m.tiles[this.i(c0 + fx * style.deep[1], r0 + fz * style.deep[1])]) continue;
        const deep = this.range(style.deep);
        const at = (s: number, f: number): Tile => [c0 + sx * s + fx * f, r0 + sz * s + fz * f];
        const open = (s: number, f: number) => this.ground(...at(s, f));
        // How far along there's open ground before it, and rock behind.
        const fits = (s: number) => {
          for (let f = 0; f < 3; f++) if (!open(s, deep + f)) return false;
          return !m.isFloor(...at(s, -1)) && !m.isFloor(...at(s, -2));
        };
        const least = FOOT + RUN + 4;
        const most = FOOT + RUN + this.range([5, 14]);
        let long = 0;
        while (long < most && fits(long)) long++;
        if (long < least) continue;
        // Its far end is closed, or a cliff.
        const ends = [0, 1].flatMap((d) => Array.from({ length: deep }, (_, f) => m.isFloor(...at(long + d, f))));
        if (ends.some((e) => e !== ends[0])) continue;
        let [ok, dug] = [true, 0];
        for (let s = 0; s < long && ok; s++) for (let f = 0; f < deep && ok; f++) {
          if (!this.free(...at(s, f))) ok = false;
          else if (!open(s, f)) dug++;
        }
        if (!ok || (!style.dig && dug)) continue;
        // Room to fight before it, and for the camera to stand back.
        let room = 0;
        while (room < 6 && open(3, deep + 3 + room) && open(long >> 1, deep + 3 + room) && open(long - 2, deep + 3 + room)) room++;
        const part = dug / (long * deep);
        const score = room * 4 + long + (style.dig ? 10 * part : 0) - (part > 0.95 ? 8 : 0) + this.rng() * 22;
        found.push({ score, put: () => this.shelf(at, long, deep, { x: sx, z: sz }) });
      }
    }
    found.sort((a, b) => b.score - a.score);
    let n = 0;
    for (const f of found) {
      if (n >= want) break;
      if (f.put()) n++;
    }
  }

  private shelf(at: (s: number, f: number) => Tile, long: number, deep: number, up: Spot): boolean {
    const { style } = this;
    // (Others may have been built here since.)
    for (let s = 0; s < long; s++) for (let f = 0; f < deep + 3; f++) if (f < deep ? !this.free(...at(s, f)) : !this.ground(...at(s, f))) return false;
    const top = FOOT + RUN;
    const [deck, stair, foot]: [Tile[], Tile[], Tile[]] = [[], [], []];
    for (let s = 0; s < long; s++) for (let f = 0; f < deep; f++) (s < FOOT ? foot : s < top ? stair : deck).push(at(s, f));
    if (style.natural) {
      // The front bulges out here and there; hollows go into the rock behind.
      const [a, b] = [this.rng() * 6.3, this.rng() * 6.3];
      for (let s = top + 1; s < long; s++) {
        if (Math.sin(s * 1.1 + a) > 0.1 && this.free(...at(s, deep))) deck.push(at(s, deep));
        const [c, r] = at(s, -1);
        let rock = style.dig && s < long - 1 && Math.sin(s * 0.9 + b) > 0 && this.free(c, r);
        for (let dr = -2; dr <= 2 && rock; dr++) for (let dc = -2; dc <= 2; dc++) if (this.ground(c + dc, r + dr) && !deck.some(([x, y]) => x === c + dc && y === r + dr) && !stair.some(([x, y]) => x === c + dc && y === r + dr)) rock = false;
        if (rock) deck.push([c, r]);
      }
    }
    return this.build(deck, [{ tiles: stair, up }], at((top + long) >> 1, 1), foot);
  }

  /** Bluffs in the open: a rise with cliffs round it and a ramp or two, room to walk all round. */
  bluffs(): void {
    const { m, level, style } = this;
    const want = this.range(style.bluffs);
    for (let tries = 0, n = 0; n < want && tries < 5000; tries++) {
      const [cx, cy] = [6 + Math.floor(this.rng() * (m.cols - 12)), 6 + Math.floor(this.rng() * (m.rows - 12))];
      if (!this.ground(cx, cy) || !this.free(cx, cy)) continue;
      const [rx, ry] = [this.range([3, 6]), this.range([3, 5])];
      const [a, b] = [this.rng() * 6.3, this.rng() * 6.3];
      const inside = (dc: number, dr: number) => {
        if (!style.natural) return Math.abs(dc) <= rx - 1 && Math.abs(dr) <= ry - 1;
        const t = Math.atan2(dr, dc);
        return Math.hypot(dc / rx, dr / ry) <= 1 + 0.16 * Math.sin(2 * t + a) + 0.1 * Math.sin(3 * t + b);
      };
      const own = new Set<number>();
      for (let dr = -8; dr <= 8; dr++) for (let dc = -9; dc <= 9; dc++) if (inside(dc, dr)) own.add(this.i(cx + dc, cy + dr));
      // Ramps: three tiles wide, out of the side, the rise built out to meet them.
      const stairs: { tiles: Tile[]; up: Spot }[] = [];
      const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]].sort(() => this.rng() - 0.5).slice(0, rx + ry > 8 ? 2 : 1);
      const feet: Tile[] = [];
      for (const [dx, dy] of sides) {
        let far = 0;
        for (const w of [-1, 0, 1]) {
          let k = 0;
          while (own.has(this.i(cx + dx * (k + 1) + dy * w, cy + dy * (k + 1) + dx * w))) k++;
          far = Math.max(far, k);
        }
        const tiles: Tile[] = [];
        for (const w of [-1, 0, 1]) {
          for (let k = 0; k <= far; k++) own.add(this.i(cx + dx * k + dy * w, cy + dy * k + dx * w));
          for (let k = far + 1; k <= far + RUN; k++) tiles.push([cx + dx * k + dy * w, cy + dy * k + dx * w]);
          for (let k = far + RUN + 1; k <= far + RUN + FOOT; k++) feet.push([cx + dx * k + dy * w, cy + dy * k + dx * w]);
        }
        stairs.push({ tiles, up: { x: -dx, z: -dy } });
      }
      const deck = [...own].map((i): Tile => [i % m.cols, Math.floor(i / m.cols)]);
      const steps = stairs.flatMap((s) => s.tiles);
      const round = (t: Tile) => [-2, -1, 0, 1, 2].every((dr) => [-2, -1, 0, 1, 2].every((dc) => this.ground(t[0] + dc, t[1] + dr)));
      if (![...deck, ...steps].every((t) => this.free(...t) && round(t)) || !feet.every((t) => this.ground(...t))) continue;
      // (A ramp climbs to the rise only: not along its side.)
      if (steps.some(([c, r]) => own.has(this.i(c, r)))) continue;
      if (level.halls.some((h) => h.kind === 'treasure' && Math.hypot(m.centre(cx, cy).x - h.x, m.centre(cx, cy).z - h.z) < h.r)) continue;
      if (this.build(deck, stairs, [cx, cy])) n++;
    }
  }

  /** Passages through the rock, up there, from one part to another near it. */
  passages(): number {
    const { m, at, keep, hearts } = this;
    if (!this.style.dig) return 0;
    let made = 0;
    const joined = hearts.map((_, i) => i);
    const root = (i: number): number => (joined[i] === i ? i : root(joined[i]));
    const pairs = hearts.flatMap((a, i) => hearts.slice(i + 1).map((b, k) => ({ i, j: i + 1 + k, d: Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) }))).filter((p) => p.d < 46).sort((a, b) => a.d - b.d);
    for (const { i, j } of pairs) {
      if (root(i) === root(j)) continue;
      // Nothing on the ground within two tiles, so a wall stays between.
      const clear = new Int8Array(m.cols * m.rows);
      const passable = (c: number, r: number): boolean => {
        if (c < 5 || r < 5 || c >= m.cols - 5 || r >= m.rows - 5) return false;
        const k = this.i(c, r);
        if (!clear[k]) {
          clear[k] = 1;
          for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
            const n = this.i(c + dc, r + dr);
            const near = Math.max(Math.abs(dr), Math.abs(dc)) < 2;
            if ((m.tiles[n] && at[n] !== 1) || (near && keep[n])) clear[k] = -1;
          }
        }
        return clear[k] > 0;
      };
      const rock = (n: number) => !m.tiles[n];
      const begins = this.deckOf(hearts[i]).filter(([c, r]) => passable(c, r));
      const ends = new Set(this.deckOf(hearts[j]).map(([c, r]) => this.i(c, r)));
      const from = new Map<number, number>(begins.map(([c, r]) => [this.i(c, r), -1]));
      let edge = [...from.keys()];
      let end = -1;
      for (let step = 0; step < PASSAGE && edge.length && end < 0; step++) {
        const next: number[] = [];
        for (const k of edge) for (const [dc, dr] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
          const [c, r] = [(k % m.cols) + dc, Math.floor(k / m.cols) + dr];
          const n = this.i(c, r);
          if (from.has(n) || !passable(c, r)) continue;
          from.set(n, k);
          if (ends.has(n)) end = end < 0 ? n : end;
          next.push(n);
        }
        edge = next;
      }
      if (end < 0) continue;
      const path: number[] = [];
      for (let k = end; k >= 0; k = from.get(k)!) path.push(k);
      const cut = path.filter(rock);
      const [was, lay] = [new Uint8Array(m.tiles), new Uint8Array(at)];
      path.forEach((k) => {
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
          const n = k + dr * m.cols + dc;
          m.tiles[n] = FLOOR;
          at[n] = 1;
        }
      });
      // (It may be the new shortest way to the guardian: there must be another still.)
      m.storey = makeStorey(m, at, this.stairs);
      if (this.secondWay()) {
        m.tiles.set(was);
        at.set(lay);
        m.storey = makeStorey(m, at, this.stairs);
        continue;
      }
      cut.forEach((k, n) => {
        if (n % 7 !== 3) return;
        this.lamps.push(m.centre(k % m.cols, Math.floor(k / m.cols)));
      });
      joined[root(i)] = root(j);
      made++;
    }
    return made;
  }

  /** The gaps in its fences: in every straight stretch with room to land below, one about every twenty metres. */
  openGaps(): void {
    const { m, at } = this;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const falls = (c: number, r: number) => m.isFloor(c, r) && at[this.i(c, r)] === 1 && this.ground(c + dx, r + dz) && this.ground(c + 2 * dx, r + 2 * dz);
      const [lines, along] = dx ? [m.cols, m.rows] : [m.rows, m.cols];
      for (let a = 2; a < lines - 2; a++)
        for (let b = 2, from = -1; b < along - 1; b++) {
          const here = dx ? falls(a, b) : falls(b, a);
          if (here && from < 0) from = b;
          if (here || from < 0) continue;
          const long = b - from;
          const many = long < 4 ? 0 : Math.max(1, Math.round(long / 10));
          for (let k = 0; k < many; k++) {
            const t = from + Math.floor(((k + 0.5) * long) / many);
            const [p, q] = dx ? [m.centre(a, t - 1), m.centre(a, t)] : [m.centre(t - 1, a), m.centre(t, a)];
            this.gaps.push({ x: (p.x + q.x) / 2 + dx, z: (p.z + q.z) / 2 + dz, half: 2, dx, dz });
          }
          from = -1;
        }
    }
  }

  /** What the land must be fairly level under. */
  get pads(): Box[] {
    return [...this.stairs.slice(0, this.terraced), ...this.parts];
  }

  /** All of the deck that tile is on. */
  private deckOf([c, r]: Tile): Tile[] {
    const seen = new Set([this.i(c, r)]);
    const out: Tile[] = [];
    for (const k of seen) {
      out.push([k % this.m.cols, Math.floor(k / this.m.cols)]);
      for (const d of [1, -1, this.m.cols, -this.m.cols]) if (this.at[k + d] === 1 && this.m.tiles[k + d]) seen.add(k + d);
    }
    return out;
  }
}

/** The level with its upper storey: the ground, and what of its chests and packs is up there. */
export function withStorey(level: Level, layout: LevelTheme['layout']): Level {
  const style = STYLES[layout];
  if (!style) return level;
  const plan = new Planner(level, style, layout === 'fortress');
  if (style.rooms) plan.rooms();
  else plan.terraces();
  plan.shelves();
  plan.bluffs();
  if (!plan.hearts.length) return level;
  if (!style.rooms) plan.passages();
  if (!style.natural) plan.openGaps();
  const { m: map } = plan;
  const storey = (map.storey = makeStorey(map, plan.at, plan.stairs, { gaps: plan.gaps, pads: plan.pads, lamps: plan.lamps, fenced: !style.natural }));
  // Nothing stands on a stair, hangs over a cliff, or is in the way of a jump.
  const moved = new Map<number, number>();
  const props = level.props.filter((p, i) => {
    const stays = !byEdge(storey, p.x, p.z, p.r + (ROOM[p.kind] ?? 1.2)) && plan.gaps.every((g) => Math.hypot(p.x - g.x - g.dx * JUMP.far, p.z - g.z - g.dz * JUMP.far) > p.r + 2.4) && storey.stairs.every((s) => {
      const foot = { x: s.up.x ? (s.up.x > 0 ? s.x0 : s.x1) - s.up.x * 2 : (s.x0 + s.x1) / 2, z: s.up.z ? (s.up.z > 0 ? s.z0 : s.z1) - s.up.z * 2 : (s.z0 + s.z1) / 2 };
      return Math.hypot(p.x - foot.x, p.z - foot.z) > p.r + 3;
    });
    if (stays || p.kind === 'landmark') moved.set(i, moved.size);
    return stays || p.kind === 'landmark';
  });
  const hearts = plan.hearts.map(([c, r]) => map.centre(c, r)).filter((p) => !props.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < q.r + 2));
  // A chest on every third part or so: those that take longest to get to.
  const way = map.distanceField(level.start.x, level.start.z);
  const steps = (p: Spot) => way[map.row(p.z) * map.cols + map.col(p.x)];
  const off = (p: Spot) => Math.min(...level.halls.filter((h) => h.kind === 'treasure').map((h) => Math.hypot(h.x - p.x, h.z - p.z)), 60);
  const held = [...hearts].sort((a, b) => off(b) - off(a)).slice(0, 2);
  // Patrols already near go up there (so there are no more foes than before): one to each chest, and to every other part.
  const packs = [...level.packs];
  const quiet = (p: Spot) => (level.quests ?? []).every((q) => Math.hypot(q.x - p.x, q.z - p.z) > q.r + 4);
  hearts.forEach((h, i) => {
    const chest = held.includes(h);
    if (!chest && i % 2 && layout !== 'fortress') return;
    const post = chest ? beside(map, h) : h;
    if (packs.some((p) => raised(storey, p.x, p.z) === storey.high && Math.hypot(p.x - h.x, p.z - h.z) < 14)) return;
    const [pack] = packs.filter((p) => !p.boss && !p.deep && p.kinds.length >= 2 && !raised(storey, p.x, p.z) && quiet(p) && Math.hypot(p.x - h.x, p.z - h.z) < (chest ? 200 : 45)).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z));
    if (!pack) return;
    const kinds = layout === 'fortress' ? pack.kinds.slice(0, 4).map((_, k): EnemyKind => (k % 2 ? 'orcarcher' : 'orcwarrior')) : pack.kinds;
    packs[packs.indexOf(pack)] = { ...pack, ...post, kinds };
  });
  // The ghosts haunt the ledges they can float up to: they trade places with whoever is by one (no more foes than before).
  if (layout === 'crypt') {
    const caves = (level.annexes ?? []).map((a) => a.box);
    const plain = packs.map((p, i) => ({ p, i })).filter(({ p }) => !p.boss && !p.deep && !p.captain && !raised(storey, p.x, p.z) && !caves.some((b) => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1));
    const far = (p: Spot, g: Spot) => Math.hypot(p.x - g.x, p.z - g.z);
    const ghostly = (i: number) => packs[i].kinds.every((k) => k === 'ghost');
    for (const g of plan.gaps) {
      const [here] = plain.filter(({ p }) => far(p, g) < HAUNT).sort((a, b) => far(a.p, g) - far(b.p, g));
      if (!here || plain.some(({ p, i }) => far(p, g) < HAUNT && ghostly(i))) continue;
      const other = plain.find(({ p, i }) => ghostly(i) && plan.gaps.every((q) => far(p, q) >= HAUNT));
      if (!other) break;
      const kinds = packs[here.i].kinds;
      packs[here.i] = { ...packs[here.i], kinds: packs[other.i].kinds };
      packs[other.i] = { ...packs[other.i], kinds };
    }
  }
  return {
    ...level, map, props, packs, storey,
    ambushes: level.ambushes.flatMap((i) => (moved.has(i) ? [moved.get(i)!] : [])),
    chests: [...level.chests, ...held.map((h) => ({ ...h, detour: Math.max(30, steps(h) * 0.4) }))],
  };
}

/** A clear spot on the same floor, a few steps from `h`. */
function beside(map: WalkMap, h: Spot): Spot {
  for (const d of [4, 3, 2]) for (let a = 0; a < 8; a++) {
    const p = { x: h.x + Math.cos((a * Math.PI) / 4) * d * 1.2, z: h.z + Math.sin((a * Math.PI) / 4) * d * 1.2 };
    if (map.clear(p.x, p.z, 0.9) && raised(map.storey, p.x, p.z) === map.storey!.high) return p;
  }
  return h;
}
