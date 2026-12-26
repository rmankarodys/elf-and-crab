import { FLOOR, TILE, WALL, WalkMap } from '../game/walkmap';
import { walkPath } from '../game/quests';
import { mulberry32 } from '../util/rng';
import type { Level, LevelTheme } from './levelgen';

/**
 * Where each level's side quests happen (src/quests): a round plot of level, open ground each, kept
 * free of props, chests and packs, spread from the south of the level to the north; and the places
 * out in the level that belong to some of them. All from the seed, so both screens lay out the same.
 */
export type QuestKind =
  | 'chimes' | 'minecart' | 'glow' // the Crystal Cave
  | 'flame' | 'cups' // the Crypt
  | 'stew' | 'catapult' // the Throne Room
  | 'race' | 'fishing' | 'pipes' // the Flooded Hall
  | 'stones' | 'golem' | 'embers' // the Lava Chamber
  | 'watcher' | 'stars' | 'plates'; // the Ash King's Lair

interface Spot {
  x: number;
  z: number;
}

export interface QuestPlot extends Spot {
  kind: QuestKind;
  r: number;
  /** Places out in the level (candle stands, herbs, targets…). */
  spots: Spot[];
  /** A way through the level (rails, a race course). */
  path: Spot[];
}

interface Want {
  kind: QuestKind;
  r: number;
  /** So many places, this far off on foot (tiles) and from each other (m). */
  spots?: { n: number; near: number; far: number; apart: number };
  /** A way this long (tiles). */
  path?: [number, number];
}

const WANTS: Record<string, Want[]> = {
  crystals: [{ kind: 'glow', r: 7 }, { kind: 'chimes', r: 8 }, { kind: 'minecart', r: 4.5, path: [38, 52] }],
  brazier: [{ kind: 'cups', r: 6 }, { kind: 'flame', r: 5, spots: { n: 4, near: 12, far: 27, apart: 18 } }],
  throne: [{ kind: 'stew', r: 6, spots: { n: 6, near: 5, far: 15, apart: 5 } }, { kind: 'catapult', r: 5, spots: { n: 3, near: 8, far: 17, apart: 9 } }],
  puddles: [{ kind: 'fishing', r: 7 }, { kind: 'race', r: 5, path: [48, 62] }, { kind: 'pipes', r: 7.5 }],
  lava: [{ kind: 'golem', r: 6, spots: { n: 6, near: 5, far: 15, apart: 6 } }, { kind: 'embers', r: 10 }, { kind: 'stones', r: 9 }],
  dragonlair: [{ kind: 'stars', r: 9 }, { kind: 'plates', r: 9 }, { kind: 'watcher', r: 13 }],
};

const dist = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

export function withPlots(level: Level, theme: Pick<LevelTheme, 'feature' | 'layout'>): Level {
  const wants = WANTS[theme.feature];
  if (!wants || theme.layout === 'practice') return level;
  const old = level.map;
  const map = new WalkMap(old.cols, old.rows, old.originX, old.originZ, new Uint8Array(old.tiles));
  const rng = mulberry32(level.seed ^ 0x9075);
  const boss = level.halls.find((h) => h.kind === 'boss')!;
  const [halfW, halfH] = [-map.originX, -map.originZ];
  const lair = theme.layout === 'lair';
  const plots: QuestPlot[] = [];
  /** How much room a plot of `r` has there beyond what it needs (m; below 0: none). */
  const room = (p: Spot, r: number) => Math.min(
    halfW - 8 - r - Math.abs(p.x), halfH - 8 - r - Math.abs(p.z),
    dist(p, level.start) - r - (lair ? 8 : 16), dist(p, boss) - r - boss.r - (lair ? 3 : 10),
    ...(level.exit ? [dist(p, level.exit) - r - 16] : []),
    ...level.chests.map((c) => dist(p, c) - r - 6), ...level.landmarks.map((l) => dist(p, l) - r - 13),
    ...plots.map((q) => dist(p, q) - r - q.r - (lair ? 3 : 14)), ...plots.flatMap((q) => [...q.spots, ...q.path].map((s) => dist(p, s) - r - 3)),
  );
  const claimed: { at: Spot; r: number }[] = [];
  wants.forEach((want, i) => {
    const { r } = want;
    // South to north, a band each.
    const [from, to] = [halfH - 40, boss.z + boss.r];
    const want_z = from + ((to - from) * (i + 0.5)) / wants.length;
    const halls = level.halls.filter((h) => h.kind === 'normal' && (!lair || h.r >= r - 0.5)).map((h) => ({ x: h.x, z: h.z }));
    const spots = [...halls, ...(lair ? [] : Array.from({ length: 160 }, () => map.randomFloor(rng, 1.5)))];
    const score = (p: Spot, hall: boolean) => Math.min(0, room(p, r)) * 20 - Math.abs(p.z - want_z) * 0.3 + (hall ? 12 : 0) + rng() * 14;
    let at = spots[0];
    let best = -Infinity;
    spots.forEach((p, k) => {
      const s = score(p, k < halls.length);
      if (s > best) [best, at] = [s, p];
    });
    // (In the middle of a tile.)
    at = map.centre(map.col(at.x), map.row(at.z));
    for (let row = map.row(at.z - r - 2); row <= map.row(at.z + r + 2); row++)
      for (let c = map.col(at.x - r - 2); c <= map.col(at.x + r + 2); c++)
        if (dist(map.centre(c, row), at) <= r + 0.7) map.tiles[row * map.cols + c] = FLOOR;
    const plot: QuestPlot = { kind: want.kind, x: at.x, z: at.z, r, spots: [], path: [] };
    plots.push(plot);
    claimed.push({ at, r });
  });
  // (The ground is as it will be now: what lies out in the level next.)
  const quiet = (p: Spot, gap: number) => dist(p, boss) > boss.r + 8 && (!level.exit || dist(p, level.exit) > 12) && plots.every((q) => dist(p, q) > q.r + gap) && level.chests.every((c) => dist(p, c) > 4) && level.landmarks.every((l) => dist(p, l) > 6);
  plots.forEach((plot, i) => {
    const { spots, path } = wants[i];
    if (!spots && !path) return;
    const field = map.distanceField(plot.x, plot.z);
    const steps = (p: Spot) => field[map.row(p.z) * map.cols + map.col(p.x)];
    if (spots) {
      // (A little further off, or closer together, if there's no other way.)
      for (let loose = 1; plot.spots.length < spots.n && loose < 9; loose += 0.5)
        for (let k = 0; k < 500 && plot.spots.length < spots.n; k++) {
          const p = map.randomFloor(rng, 1.4);
          const d = steps(p);
          if (d < spots.near / loose || d > spots.far * loose || !quiet(p, 1.5) || plots.some((q) => q.spots.some((s) => dist(s, p) < spots.apart / loose))) continue;
          plot.spots.push(p);
          claimed.push({ at: p, r: 1.2 });
        }
    }
    if (path) {
      // (Round whatever stays where it is.)
      const open = new WalkMap(map.cols, map.rows, map.originX, map.originZ, new Uint8Array(map.tiles));
      const stays = [...level.landmarks.map((l) => ({ at: l, r: 4.4 })), ...level.chests.map((c) => ({ at: c, r: 2.4 })), ...plots.filter((q) => q !== plot).map((q) => ({ at: q, r: q.r + 1 }))];
      for (const { at, r } of stays)
        for (let row = open.row(at.z - r); row <= open.row(at.z + r); row++) for (let c = open.col(at.x - r); c <= open.col(at.x + r); c++) if (dist(open.centre(c, row), at) < r) open.tiles[row * open.cols + c] = WALL;
      const round = open.distanceField(plot.x, plot.z);
      let to: Spot | null = null;
      let best = -Infinity;
      for (let k = 0; k < 400; k++) {
        const p = open.randomFloor(rng, 2);
        const d = round[open.row(p.z) * open.cols + open.col(p.x)];
        if (d < 0) continue;
        const off = d < path[0] ? path[0] - d : d > path[1] ? d - path[1] : 0;
        const s = -off * 6 - (p.z - plot.z) * 0.25 + (quiet(p, 5) ? 0 : -60);
        if (s > best) [best, to] = [s, p];
      }
      if (to) plot.path = smooth(walkPath(open, plot, to), open);
      for (const p of plot.path) claimed.push({ at: p, r: 1.3 });
    }
  });
  // Nothing stands in the way, and no pack lies in wait there.
  const moved = new Map<number, number>();
  const props = level.props.filter((p, i) => {
    const keep = p.kind === 'landmark' || p.kind === 'throne' || dist(p, boss) < boss.r || !claimed.some((c) => dist(c.at, p) < c.r + p.r + 0.3);
    if (keep) moved.set(i, moved.size);
    return keep;
  });
  const packs = level.packs.map((p) => {
    if (p.boss || !plots.some((q) => dist(p, q) < q.r + 9)) return p;
    for (let k = 0; k < 400; k++) {
      const to = map.randomFloor(rng, 2);
      if (dist(to, level.start) < 34 || dist(to, boss) < boss.r + 14 || plots.some((q) => dist(to, q) < q.r + 12) || level.packs.some((o) => dist(to, o) < 10) || props.some((o) => dist(to, o) < o.r + 2.5)) continue;
      return { ...p, x: to.x, z: to.z };
    }
    return null;
  }).filter((p) => p !== null);
  return { ...level, map, props, packs, ambushes: level.ambushes.flatMap((i) => (moved.has(i) ? [moved.get(i)!] : [])), quests: plots };
}

/** A walked way without its corners: a point about every 1.2 m. */
function smooth(path: Spot[], map: WalkMap): Spot[] {
  let pts = path;
  for (let pass = 0; pass < 3; pass++)
    pts = pts.map((p, i) => {
      if (!i || i === pts.length - 1) return p;
      const q = { x: (pts[i - 1].x + p.x * 2 + pts[i + 1].x) / 4, z: (pts[i - 1].z + p.z * 2 + pts[i + 1].z) / 4 };
      return map.clear(q.x, q.z, 0.6) ? q : p;
    });
  const out: Spot[] = [];
  let left = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    const len = dist(a, b);
    let d = left;
    for (; d < len; d += TILE * 0.6) out.push({ x: a.x + ((b.x - a.x) * d) / len, z: a.z + ((b.z - a.z) * d) / len });
    left = d - len;
  }
  if (pts.length) out.push(pts[pts.length - 1]);
  return out;
}
