import { ico } from '../icons';
import { placeCampQuest, placeFoxQuest, placeKnightQuest } from '../game/quests';
import { FLOOR, TILE, WalkMap } from '../game/walkmap';
import { mulberry32 } from '../util/rng';
import type { Level, LevelTheme, Pack } from './levelgen';
import type { QuestKind, QuestPlot } from './plots';

/**
 * Places to go into off a level: caves and buildings. Each lies in the level's own map, far south of
 * it, so everything outside stays as it was left while the party is in, and the tablet, which
 * rebuilds the level from its seed, has them too. The only way between is through their doors.
 */
export type AnnexKind = 'oak' | 'mill' | 'den' | 'mine' | 'catacombs' | 'kitchen' | 'pumps' | 'workshop' | 'vault';
const WOODLAND: AnnexKind[] = ['oak', 'mill', 'den'];

export const ANNEX_NAMES: Record<AnnexKind, string> = { oak: 'Under the Great Oak', mill: 'The Old Mill', den: 'The Fox Den', mine: 'The Lost Mine', catacombs: 'The Catacombs', kitchen: 'The Orc Kitchen', pumps: 'The Pump House', workshop: 'The Golem Workshop', vault: 'The Dwarves’ Vault' };
export const ANNEX_ICONS: Record<AnnexKind, string> = { oak: ico('places/oak'), mill: ico('places/mill'), den: ico('places/den'), mine: ico('places/mine'), catacombs: ico('places/catacombs'), kitchen: ico('places/kitchen'), pumps: ico('places/pumps'), workshop: ico('places/workshop'), vault: ico('places/vault') };
/** The level each is in (rooms.ts: feature). */
export const ANNEX_HOMES: Record<AnnexKind, LevelTheme['feature']> = { oak: 'woodland', mill: 'woodland', den: 'woodland', mine: 'crystals', catacombs: 'brazier', kitchen: 'throne', pumps: 'puddles', workshop: 'lava', vault: 'dragonlair' };
/** Those with a chest of their own at the end (in the others, their side quest gives the reward). */
export const hasChest = (kind: AnnexKind): boolean => kind === 'oak' || kind === 'mill' || kind === 'mine';
/** Those whose doors stand open in the level, for all to see (the others are under a landmark). */
export const inSight = (kind: AnnexKind): boolean => kind !== 'oak' && kind !== 'den';

export interface Spot {
  x: number;
  z: number;
}

/** A doorway: where it stands outside and inside, and where you come out on either side. */
export interface AnnexDoor {
  out: Spot;
  outTo: Spot;
  /** Which way you look, come out by it (the way you came, if it isn't given). */
  yaw?: number;
  in: Spot;
  inTo: Spot;
}

export interface Annex {
  kind: AnnexKind;
  /** The ground it has to itself. */
  box: { x0: number; x1: number; z0: number; z1: number };
  /** Its rooms, from the first door on. */
  rooms: (Spot & { r: number })[];
  doors: AnnexDoor[];
  /** Who lives there (the mill's first pack prowls outside its door). */
  packs: Pack[];
  /** What it's all about: the chest, or the foxes' nest. */
  prize: Spot;
  /** The oak: clutches of beetle eggs. */
  eggs: Spot[];
  /** The mill: the foot of the ladder to the tower's window. */
  window: Spot | null;
  /** What can't be walked through in there. */
  blocks: (Spot & { r: number })[];
  /** The side quest played in there (src/quests). */
  quest?: QuestPlot;
}

/** Step this close to a doorway to go through. */
export const DOOR_REACH = 1.35;
/** Rows of tiles between the level and its places, and rows they take up. */
const GAP = 32;
const DEEP = 52;
/** The mill's walls: half its width and depth (m). It stands on the north bank. */
export const MILL = { w: 4, d: 3.2, bank: 2.1, door: 2 };

/** Its tower: from its door outside, how wide (half) and how high up its window is; and inside, how high the landing at the top of the ladder. */
export const TOWER = { fromDoor: { x: -MILL.door - 5.45, z: -MILL.d - 0.7 - 0.9 }, half: 1.5, window: 12, high: 5.6, lean: 0.4 };

/** Which of the level's places (x, z) is in (null: outside). */
export function annexAt(level: Level, x: number, z: number): Annex | null {
  for (const a of level.annexes ?? []) if (x >= a.box.x0 && x < a.box.x1 && z >= a.box.z0 && z < a.box.z1) return a;
  return null;
}

/** Both ends of the foxes' burrow, outside. */
export const foxDoors = (level: Level): Spot[] => level.annexes?.find((a) => a.kind === 'den')?.doors.map((d) => d.out) ?? [];

/** The part of the level (x, z) is in, for the map: one of its places, or all that's outside them. */
export function partAt(level: Level, x: number, z: number): Annex['box'] {
  return annexAt(level, x, z)?.box ?? { x0: -Infinity, x1: Infinity, z0: -Infinity, z1: level.annexes?.[0]?.box.z0 ?? Infinity };
}

/** The spot on the brook with the most room round it for a mill. */
function millSite(level: Level, foxPath: readonly Spot[]): Spot | null {
  const { brook, trails, halls, chests, packs, landmarks } = level;
  if (!brook || !trails) return null;
  const least = (list: readonly Spot[], p: Spot) => list.reduce((d, q) => Math.min(d, Math.hypot(q.x - p.x, q.z - p.z)), Infinity);
  let best: Spot | null = null;
  let room = 0;
  for (const p of brook) {
    if (Math.abs(p.x) > 0.68 * -level.map.originX) continue;
    const at = { x: p.x, z: p.z - MILL.bank - MILL.d };
    // (The bank must run about straight in front of it.)
    if (brook.some((q) => Math.abs(q.x - p.x) < MILL.w && Math.abs(q.z - p.z) > 1.3)) continue;
    if (!level.map.clear(at.x, at.z, 8) || !level.map.clear(p.x, p.z + 4, 5)) continue;
    const free = Math.min(
      least(trails.flat(), at) - 7, least(foxPath, at) - 9, least(chests, at) - 9, least(packs, at) - 9, least(landmarks, at) - 12,
      ...halls.filter((h) => h.kind === 'boss' || h.kind === 'start').map((h) => Math.hypot(h.x - at.x, h.z - at.z) - h.r - 12),
    );
    if (free > room) [room, best] = [free, p];
  }
  return best;
}

type Exit = Pick<AnnexDoor, 'out' | 'outTo' | 'yaw'>;

/** Where the foxes' burrow comes out: a little way from the mill (its middle) and turned to it, on its own bank, clear of the wolves and all else. */
function besideMill(level: Level, mill: Spot): Exit | null {
  const least = (list: readonly Spot[], p: Spot) => list.reduce((d, q) => Math.min(d, Math.hypot(q.x - p.x, q.z - p.z)), Infinity);
  let best: Exit | null = null;
  let most = -Infinity;
  for (let far = 13; far <= 24; far++)
    for (let i = 0; i < 48; i++) {
      const t = (i / 48) * Math.PI * 2;
      const [dx, dz] = [Math.sin(t), Math.cos(t)];
      const out = { x: mill.x + dx * far, z: mill.z + dz * far };
      const outTo = { x: out.x - dx * 2.6, z: out.z - dz * 2.6 };
      if (!level.map.clear(out.x, out.z, 2.5) || !level.map.clear(outTo.x, outTo.z, 1.5)) continue;
      // (Not over the brook from it: the wolves prowl there.)
      const by = level.brook!.reduce((a, b) => (Math.abs(b.x - out.x) < Math.abs(a.x - out.x) ? b : a));
      if (out.z > by.z - 4) continue;
      const free = Math.min(
        least(level.packs, out) - 17, least(level.chests, out) - 7, least(level.landmarks, out) - 14, least(level.trails!.flat(), out) - 3.5,
        ...(level.quests ?? []).map((q) => Math.hypot(q.x - out.x, q.z - out.z) - q.r - 5),
      );
      const score = Math.min(0, free) * 10 - far;
      if (score > most) [most, best] = [score, { out, outTo, yaw: Math.atan2(dx, dz) }];
    }
  return best;
}

/** …or, with no mill, just south of the guardian's glade. */
function besideGuardian(level: Level): Exit {
  const boss = level.halls.find((h) => h.kind === 'boss')!;
  const out = level.map.nearestFloor(boss.x, boss.z + boss.r + 5);
  return { out, outTo: { x: out.x, z: out.z - 2.6 } };
}

/** Lays the level's places out south of it. */
export function withAnnexes(level: Level, theme: Pick<LevelTheme, 'feature' | 'layout'>): Level {
  switch (theme.feature) {
    case 'crystals': return withMine(level);
    case 'brazier': return withCatacombs(level, theme);
    case 'throne': return withKitchen(level, theme);
    case 'puddles': return withPumps(level);
    case 'lava': return withWorkshop(level);
    case 'dragonlair': return withVault(level);
    default: return withWoodlandPlaces(level, theme);
  }
}

/** More ground south of `level`, all rock, and what to dig places out of it with. */
function ground(level: Level) {
  const old = level.map;
  const south = old.originZ + old.rows * TILE;
  const map = new WalkMap(old.cols, old.rows + GAP + DEEP, old.originX, old.originZ, new Uint8Array(old.cols * (old.rows + GAP + DEEP)));
  map.tiles.set(old.tiles);
  const rng = mulberry32(level.seed ^ 0xa44e);
  const jitter = (n: number) => (rng() - 0.5) * 2 * n;
  /** A plot of its own, `wide` m from `x0`; positions in it are given from the middle of its north edge. */
  const plot = (x0: number, wide: number) => {
    const z0 = south + GAP * TILE;
    // (In line with the tiles.)
    const cx = map.centre(map.col(x0 + wide / 2), 0).x;
    const box = { x0, x1: x0 + wide, z0, z1: z0 + DEEP * TILE };
    const at = (x: number, z: number): Spot => ({ x: cx + x, z: z0 + z });
    const dig = (p: Spot, r: number, rough = 0.12) => {
      const [a, b] = [rng() * 6.3, rng() * 6.3];
      for (let row = map.row(p.z - r - 2); row <= map.row(p.z + r + 2); row++)
        for (let c = map.col(p.x - r - 2); c <= map.col(p.x + r + 2); c++) {
          const q = map.centre(c, row);
          const t = Math.atan2(q.z - p.z, q.x - p.x);
          if (q.x < box.x0 + 6 || q.x > box.x1 - 6 || q.z < box.z0 + 6 || q.z > box.z1 - 6) continue;
          if (Math.hypot(q.x - p.x, q.z - p.z) <= r * (1 + rough * Math.sin(2 * t + a) + rough * 0.7 * Math.sin(5 * t + b))) map.tiles[row * map.cols + c] = FLOOR;
        }
    };
    /** A burrow from `p` to `q`, bending on the way. */
    const tunnel = (p: Spot, q: Spot, r = 2.7) => {
      const n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 1.2);
      const [bend, phase] = [1.6 + rng() * 1.2, rng() * 6.3];
      for (let k = 0; k <= n; k++) {
        const t = k / n;
        const off = Math.sin(t * Math.PI) * Math.sin(t * 5 + phase) * bend;
        dig({ x: p.x + (q.x - p.x) * t + off, z: p.z + (q.z - p.z) * t }, r + Math.sin(t * 9 + phase) * 0.35, 0);
      }
    };
    const hall = (x0m: number, z0m: number, x1m: number, z1m: number) => {
      const [a, b] = [at(x0m, z0m), at(x1m, z1m)];
      for (let row = map.row(a.z); row < map.row(b.z); row++) for (let c = map.col(a.x); c < map.col(b.x); c++) map.tiles[row * map.cols + c] = FLOOR;
    };
    return { box, at, dig, tunnel, hall };
  };
  const pack = (p: Spot, kinds: Pack['kinds'], deep = false): Pack => ({ x: p.x, z: p.z, kinds, boss: false, ...(deep ? { deep } : {}) });
  /** On the wall side of the southernmost floor by `x`: the way back out. */
  const mouth = (p: Spot): Spot => {
    const c = map.col(p.x);
    let r = map.row(p.z);
    while (map.isFloor(c, r + 1)) r++;
    return { x: map.centre(c, r).x, z: map.originZ + (r + 1) * TILE - 0.5 };
  };
  return { map, rng, jitter, plot, pack, mouth };
}

/** The Woodland's three, side by side. */
function withWoodlandPlaces(level: Level, theme: Pick<LevelTheme, 'feature' | 'layout'>): Level {
  const { map, rng, jitter, plot: stake, pack, mouth } = ground(level);
  const wide = (map.cols * TILE) / WOODLAND.length;
  const plot = (kind: AnnexKind) => stake(map.originX + WOODLAND.indexOf(kind) * wide, wide);
  const annexes: Annex[] = [];
  let props = level.props;

  // ── Under the Great Oak: a warren in the roots, and the queen of the beetles at the end of it.
  const oak = level.landmarks.find((l) => l.name === 'the Great Oak');
  if (oak) {
    const { box, at, dig, tunnel } = plot('oak');
    const s = rng() < 0.5 ? -1 : 1;
    const rooms = [
      { ...at(jitter(2), 88), r: 6 },
      { ...at(s * (8 + jitter(2)), 66 + jitter(2)), r: 8.5 },
      { ...at(-s * (9 + jitter(2)), 47 + jitter(2)), r: 8 },
      { ...at(jitter(3), 21), r: 13 },
      { ...at(-s * 20, 66 + jitter(3)), r: 5 }, // (a side burrow)
    ];
    rooms.forEach((r) => dig(r, r.r));
    tunnel(rooms[0], rooms[1]);
    tunnel(rooms[1], rooms[2]);
    tunnel(rooms[2], rooms[3], 3.1);
    tunnel(rooms[4], rooms[2]);
    const [first, a, b, queen, side] = rooms;
    const inside = mouth(first);
    const ring = (p: Spot, r: number, t: number): Spot => ({ x: p.x + Math.sin(t) * r, z: p.z + Math.cos(t) * r });
    annexes.push({
      kind: 'oak', box, rooms,
      doors: [{ out: { x: oak.x, z: oak.z + 3.5 }, outTo: { x: oak.x, z: oak.z + 6.6 }, in: inside, inTo: { x: inside.x, z: inside.z - 4 } }],
      packs: [
        pack(a, ['beetle', 'beetle', 'beetle', 'beetle']), pack(b, ['beetle', 'beetle', 'beetle']),
        { ...queen, kinds: ['beetlequeen', 'beetle', 'beetle'], boss: true, area: queen.r + 1 },
      ],
      prize: { x: queen.x, z: queen.z - 9 },
      eggs: [ring(b, 5, 1.2), ring(side, 1.4, 4), ring(queen, 8.6, 1.35), ring(queen, 8.6, 2.2), ring(queen, 8.6, -1.35), ring(queen, 8.6, -2.2)],
      window: null, blocks: [],
    });
  }

  // ── The Fox Den: a long dark burrow to the Old Mill, snakes asleep in it.
  const fox = placeFoxQuest(level, theme, level.seed);

  // ── The Old Mill on the brook, taken by wolves.
  const site = millSite(level, fox ? [fox.kit, ...fox.trail, fox.den] : []);
  let far: Exit | null = null;
  if (site) {
    const { box, at, hall } = plot('mill');
    // The same plan as outside, 2.75 times as large: the door to the right in the front, the stones behind the wheel, the tower off the west wall.
    hall(-11, 66, 11, 84);
    hall(-19, 70, -13, 76); // (the foot of the tower)
    hall(-13, 72, -11, 76);
    const [low, foot] = [{ ...at(0, 75), r: 9 }, { ...at(-16, 74), r: 2.8 }];
    const middle = { x: site.x, z: site.z - MILL.bank - MILL.d };
    const door = { x: middle.x + MILL.door, z: middle.z + MILL.d + 0.7 };
    // Room for it among the trees, and on the other bank to see it from.
    props = props.filter((p) => p.kind === 'landmark' || (Math.hypot(p.x - middle.x, p.z - middle.z) > 8.5 + p.r && Math.hypot(p.x - site.x, p.z - site.z - 5) > 6.5 + p.r));
    annexes.push({
      kind: 'mill', box, rooms: [low, foot],
      doors: [{ out: door, outTo: { x: door.x, z: door.z + 3.2 }, in: at(5, 83.5), inTo: at(5, 80) }],
      packs: [pack({ x: site.x - 3, z: site.z + 6 }, ['direwolf', 'direwolf']), pack(at(1, 70.5), ['direwolf', 'direwolf']), pack(at(-16, 74), ['direwolf', 'direwolf'])],
      prize: at(6.5, 68.4),
      eggs: [], window: at(-16, 72.2),
      blocks: [{ ...at(-4.7, 77), r: 2.1 }, { ...at(9.4, 76), r: 1.3 }, { ...at(9.4, 79), r: 1.1 }, { ...at(-9.6, 67.4), r: 1 }, { ...at(-6.6, 67.5), r: 1.1 }, { ...at(9.8, 73.2), r: 1 }, { ...at(1.5, 68.2), r: 1.1 }],
    });
    far = besideMill(level, middle);
  }

  if (fox) {
    far ??= besideGuardian(level);
    const { out: exit, outTo } = far;
    props = props.filter((p) => p.kind === 'landmark' || (Math.hypot(p.x - exit.x, p.z - exit.z) > 2.6 + p.r && Math.hypot(p.x - outTo.x, p.z - outTo.z) > 2.2 + p.r));
    const { box, at, dig, tunnel } = plot('den');
    const s = rng() < 0.5 ? -1 : 1;
    const rooms = [
      { ...at(jitter(2), 90), r: 5.5 },
      { ...at(-s * (11 + jitter(2)), 71 + jitter(2)), r: 7.5 },
      { ...at(s * (7 + jitter(2)), 53 + jitter(2)), r: 6.5 },
      { ...at(-s * (9 + jitter(2)), 33 + jitter(2)), r: 8 },
      { ...at(jitter(2), 13), r: 5.5 },
      { ...at(s * 21, 50 + jitter(2)), r: 5 }, // the nest
    ];
    rooms.forEach((r) => dig(r, r.r));
    for (let i = 0; i < 4; i++) tunnel(rooms[i], rooms[i + 1], 2.5);
    tunnel(rooms[2], rooms[5], 2.5);
    const [first, a, , b, last, nest] = rooms;
    const inside = mouth(first);
    let r = map.row(last.z);
    while (map.isFloor(map.col(last.x), r - 1)) r--;
    const end = { x: map.centre(map.col(last.x), r).x, z: map.originZ + r * TILE + 0.5 };
    /** Snakes round the sides of `p`, off the way through from room to room. */
    const asleep = (p: Spot & { r: number }, n: number, next: Spot[]) => {
      const ring = (turn: number) => Array.from({ length: n }, (_, i) => {
        const t = turn + (i / n) * Math.PI * 2;
        return { x: p.x + Math.sin(t) * p.r * 0.6, z: p.z + Math.cos(t) * p.r * 0.6 };
      });
      const off = (s: Spot) => Math.min(...next.map((q) => {
        const [dx, dz] = [q.x - p.x, q.z - p.z];
        const t = Math.max(0, ((s.x - p.x) * dx + (s.z - p.z) * dz) / (dx * dx + dz * dz));
        return Math.hypot(s.x - p.x - dx * t, s.z - p.z - dz * t);
      }));
      const turns = Array.from({ length: 24 }, (_, i) => ring((i / 24) * ((Math.PI * 2) / n)));
      return turns.reduce((a, b) => (Math.min(...b.map(off)) > Math.min(...a.map(off)) ? b : a)).map((s) => pack(s, ['snake'], true));
    };
    annexes.push({
      kind: 'den', box, rooms,
      doors: [
        { out: fox.den, outTo: { x: fox.den.x, z: fox.den.z + 2.6 }, in: inside, inTo: { x: inside.x, z: inside.z - 3.6 } },
        { ...far, in: end, inTo: { x: end.x, z: end.z + 3.6 } },
      ],
      packs: [...asleep(a, 3, [first, rooms[2]]), ...asleep(b, 4, [rooms[2], last])],
      prize: nest, eggs: [], window: null, blocks: [],
    });
  }
  return { ...level, map, props, annexes };
}

/** Points about `step` m apart on a smooth line through `points`. */
function winding(points: readonly Spot[], step: number): Spot[] {
  const dense: Spot[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [p, a, b, q] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    for (let k = 0; k < 40; k++) {
      const t = k / 40;
      const at = (u: number, v: number, w: number, x: number) => 0.5 * (2 * v + (w - u) * t + (2 * u - 5 * v + 4 * w - x) * t * t + (3 * v - u - 3 * w + x) * t * t * t);
      dense.push({ x: at(p.x, a.x, b.x, q.x), z: at(p.z, a.z, b.z, q.z) });
    }
  }
  const end = points[points.length - 1];
  const out: Spot[] = [dense[0]];
  for (const p of dense) if (Math.hypot(p.x - out[out.length - 1].x, p.z - out[out.length - 1].z) >= step) out.push(p);
  if (Math.hypot(end.x - out[out.length - 1].x, end.z - out[out.length - 1].z) < step / 2) out.pop();
  return [...out, end];
}

/** A rock face (or a wall) looking south with open ground before it, near `wanted` (z), far from `others` and clear of `avoid`: where a mine could open. */
function rockFace(level: Level, wanted: number, others: readonly Spot[], avoid: readonly Spot[] = []): Spot | null {
  const { map, start, chests, landmarks, halls } = level;
  const field = map.distanceField(start.x, start.z);
  const plots = level.quests ?? [];
  const least = (list: readonly Spot[], p: Spot) => list.reduce((d, q) => Math.min(d, Math.hypot(q.x - p.x, q.z - p.z)), Infinity);
  let best: Spot | null = null;
  let most = -Infinity;
  for (let r = 4; r < map.rows - 6; r++)
    for (let c = 4; c < map.cols - 4; c++) {
      if (!map.isFloor(c, r) || field[r * map.cols + c] < 0) continue;
      let fits = true;
      for (let i = -2; i <= 2 && fits; i++) {
        fits = !map.isFloor(c + i, r - 1) && !map.isFloor(c + i, r - 2);
        for (let k = 0; k < 4 && fits; k++) fits = Math.abs(i) > 1 || map.isFloor(c + i, r + k);
      }
      if (!fits) continue;
      const at = map.centre(c, r);
      const front = { x: at.x, z: at.z + 2.6 };
      const free = Math.min(
        least(others, at) - 45, least(avoid, front) - 7, least(chests, front) - 6, least(landmarks, front) - 9, least(level.packs, front) - 9,
        ...halls.filter((h) => h.kind === 'boss' || h.kind === 'start').map((h) => Math.hypot(h.x - at.x, h.z - at.z) - h.r - 8),
        ...(level.exit ? [Math.hypot(level.exit.x - at.x, level.exit.z - at.z) - 20] : []),
        ...plots.map((q) => Math.hypot(q.x - front.x, q.z - front.z) - q.r - 6),
      );
      const score = Math.min(0, free) * 25 - Math.abs(at.z - wanted) * 0.4;
      if (score > most) [most, best] = [score, { x: at.x, z: at.z - 0.6 }];
    }
  return best;
}

/**
 * The Lost Mine under the Crystal Cave: walked down from its first mouth, past the spiders that have
 * moved in, to the face where the miners stopped; ridden out again, on the rails, to a second mouth
 * further north.
 */
function withMine(level: Level): Level {
  const [middle, half] = [0, -level.map.originZ];
  const down = rockFace(level, middle + half * 0.42, []);
  const up = down && rockFace(level, middle - half * 0.2, [down]);
  if (!down || !up) return level;
  const { map, rng, jitter, plot, pack, mouth } = ground(level);
  const { box, at, dig, tunnel } = plot(-60, 120);
  const s = rng() < 0.5 ? -1 : 1;
  const rooms = [
    { ...at(s * (34 + jitter(2)), 89), r: 6 },
    { ...at(s * (29 + jitter(2)), 68 + jitter(1)), r: 9 },
    { ...at(s * (13 + jitter(1)), 50 + jitter(1)), r: 7.5 },
    { ...at(s * 16, 27), r: 10.5 }, // the face
    { ...at(-s * 32, 88), r: 6 }, // the way out
  ];
  rooms.forEach((r) => dig(r, r.r));
  for (let i = 0; i < 3; i++) tunnel(rooms[i], rooms[i + 1], 2.8);
  const [first, hall, gallery, face, last] = rooms;
  const path = winding([at(s * 9, 24), at(-s * 5, 13.5), at(-s * 28, 14), at(-s * 43, 31), at(-s * 29, 47), at(-s * 19, 60), at(-s * 36, 74), { x: last.x, z: last.z - 1 }], 1.2);
  for (const p of path) dig(p, 3.1, 0);
  const [inside, far] = [mouth(first), mouth(last)];
  const door = (out: Spot, into: Spot) => ({ out, outTo: { x: out.x, z: out.z + 3.6 }, in: into, inTo: { x: into.x, z: into.z - 4 } });
  const mine: Annex = {
    kind: 'mine', box, rooms,
    doors: [door(down, inside), door(up, far)],
    // (The last lie about on the rails.)
    packs: [pack(hall, ['spider', 'spider', 'spider', 'spider']), pack(gallery, ['spider', 'spider', 'spider']), pack(path[Math.round(path.length * 0.5)], ['ooze', 'ooze'], true)],
    prize: { x: face.x + s * 4.5, z: face.z - 5.5 },
    eggs: [], window: null, blocks: [],
    quest: { kind: 'minecart', x: path[0].x, z: path[0].z, r: 4.5, spots: [], path },
  };
  return withPlace(level, map, mine);
}

/** `level` with `a` in it, its quest last, and nothing standing in front of its doors. */
function withPlace(level: Level, map: WalkMap, a: Annex): Level {
  const moved = new Map<number, number>();
  const props = level.props.filter((p, i) => {
    const keep = p.kind === 'landmark' || a.doors.every((d) => Math.hypot(p.x - d.out.x, p.z - d.out.z - 1.8) > 3.6 + p.r);
    if (keep) moved.set(i, moved.size);
    return keep;
  });
  // (The dead that lie in wait are known by their coffin's place in the list.)
  const ambushes = level.ambushes.flatMap((i) => (moved.has(i) ? [moved.get(i)!] : []));
  return { ...level, map, props, ambushes, annexes: [a], quests: [...(level.quests ?? []), a.quest!] };
}

/** A door in the south of a place, from the rock face `out`. */
const southDoor = (out: Spot, into: Spot): AnnexDoor => ({ out, outTo: { x: out.x, z: out.z + 3.6 }, in: into, inTo: { x: into.x, z: into.z - 4 } });
/** One in its north wall. */
const northDoor = (out: Spot, into: Spot): AnnexDoor => ({ out, outTo: { x: out.x, z: out.z + 3.6 }, in: into, inTo: { x: into.x, z: into.z + 4 } });
const questAt = (kind: QuestKind, p: Spot, r: number, spots: Spot[] = [], path: Spot[] = []): QuestPlot => ({ kind, x: p.x, z: p.z, r, spots, path });

/**
 * The Catacombs, older than the Crypt above: one brazier burns in the chapel, and four lamps stand
 * cold in the burial chambers round it. There's no other light (src/quests/crypt.ts).
 */
function withCatacombs(level: Level, theme: Pick<LevelTheme, 'feature' | 'layout'>): Level {
  const knight = placeKnightQuest(level, theme, level.seed);
  const out = rockFace(level, -level.map.originZ * 0.25, [], knight ? [knight.tomb, ...knight.stones] : []);
  if (!out) return level;
  const { map, rng, plot, pack, mouth } = ground(level);
  const { box, at, hall } = plot(-60, 120);
  const s = rng() < 0.5 ? -1 : 1;
  const wing = (x0: number, z0: number, x1: number, z1: number) => (s > 0 ? hall(x0, z0, x1, z1) : hall(-x1, z0, -x0, z1));
  hall(-5, 84, 5, 92);
  hall(-3, 70, 3, 84);
  hall(-9, 54, 9, 70); // the chapel
  wing(-23, 60, -9, 64);
  wing(-39, 54, -23, 70);
  hall(-3, 44, 3, 54);
  hall(-9, 30, 9, 44);
  wing(-23, 34, -9, 38);
  wing(-39, 24, -23, 42);
  wing(9, 34, 23, 38);
  wing(23, 24, 39, 42);
  const rooms = [{ ...at(0, 88), r: 5 }, { ...at(0, 62), r: 8 }, { ...at(-s * 31, 62), r: 8 }, { ...at(0, 37), r: 7 }, { ...at(-s * 31, 33), r: 8 }, { ...at(s * 31, 33), r: 8 }];
  const lamps = [at(-s * 34, 62), at(0, 34), at(-s * 33, 30), at(s * 33, 30)];
  return withPlace(level, map, {
    kind: 'catacombs', box, rooms, doors: [southDoor(out, mouth(rooms[0]))],
    packs: [pack(at(-s * 28, 66), ['skeleton', 'skeleton']), pack(at(-s * 28, 38), ['zombie', 'zombie']), pack(at(s * 28, 38), ['ghost', 'ghost'])],
    prize: at(0, 62), eggs: [], window: null, blocks: [], quest: questAt('flame', at(0, 62), 5, lamps),
  });
}

/** The Orc Kitchen: the pot, a larder behind it, and a scullery on either side with pans hanging in it. The cook is in (src/quests/camp.ts). */
function withKitchen(level: Level, theme: Pick<LevelTheme, 'feature' | 'layout'>): Level {
  const camp = placeCampQuest(level, theme, level.seed);
  const out = rockFace(level, -level.map.originZ * 0.3, [], camp ? [...camp.cages, ...camp.horns] : []);
  if (!out) return level;
  const { map, plot, mouth } = ground(level);
  const { box, at, hall } = plot(-60, 120);
  hall(-5, 82, 5, 90);
  hall(-13, 62, 13, 82);
  hall(-3, 58, 3, 62);
  hall(-11, 42, 11, 58); // the larder
  for (const e of [0, 1]) {
    const [a, b] = e ? [13, 17] : [-17, -13];
    hall(a, 70, b, 76);
    hall(e ? 17 : -29, 66, e ? 29 : -17, 80);
    // (Out by the back, to the larder: whoever rings a pan needn't meet the cook in the door.)
    hall(e ? 19 : -25, 48, e ? 25 : -19, 66);
    hall(e ? 11 : -19, 48, e ? 19 : -11, 54);
  }
  const rooms = [{ ...at(0, 86), r: 5 }, { ...at(0, 72), r: 10 }, { ...at(0, 50), r: 8 }, { ...at(-23, 73), r: 6 }, { ...at(23, 73), r: 6 }];
  return withPlace(level, map, {
    kind: 'kitchen', box, rooms, doors: [southDoor(out, mouth(rooms[0]))], packs: [],
    prize: at(0, 72), eggs: [], window: null, blocks: [],
    // (Dreamcaps on the west shelves, peppers on the east; the pans.)
    quest: questAt('stew', at(0, 72), 6, [at(-8, 56), at(-8, 46), at(-4, 44), at(8, 56), at(8, 46), at(4, 44)], [at(-26, 73), at(26, 73), at(10.5, 64.5)]),
  });
}

/** Where the Pump House's three pools of pipes are, north of the first (m), and what each is made of. */
const POOLS = [{ z: 0, cols: 2, rows: 2 }, { z: -18, cols: 3, rows: 2 }, { z: -36, cols: 3, rows: 3 }] as const;

/** The Pump House: three rooms of pipes in a row, a sluice after each, and the great wheel at the end by the back door. */
function withPumps(level: Level): Level {
  const half = -level.map.originZ;
  const out = rockFace(level, half * 0.4, []);
  const back = out && rockFace(level, -half * 0.15, [out]);
  if (!out || !back) return level;
  const { map, plot, pack, mouth } = ground(level);
  const { box, at, hall } = plot(-60, 120);
  hall(-5, 86, 5, 94);
  for (const p of POOLS) {
    hall(-9, 72 + p.z, 9, 86 + p.z);
    hall(-3, 68 + p.z, 3, 72 + p.z);
  }
  hall(-9, 16, 9, 32);
  const rooms = [{ ...at(0, 90), r: 5 }, ...POOLS.map((p) => ({ ...at(0, 79 + p.z), r: 7 })), { ...at(0, 24), r: 7.5 }];
  const first = at(0, 79);
  return withPlace(level, map, {
    kind: 'pumps', box, rooms, doors: [southDoor(out, mouth(rooms[0])), northDoor(back, at(0, 16.5))],
    packs: [pack(at(0, 82), ['brawler', 'brawler'])],
    prize: at(0, 24), eggs: [], window: null, blocks: [],
    quest: questAt('pipes', first, 7, POOLS.map((p) => at(0, 79 + p.z)), [at(-6, 23)]),
  });
}

/** The Golem Workshop: benches round a ring of runes, and a back door buried under fallen rock. */
function withWorkshop(level: Level): Level {
  const half = -level.map.originZ;
  const out = rockFace(level, half * 0.35, []);
  const back = out && rockFace(level, -half * 0.2, [out]);
  if (!out || !back) return level;
  const { map, rng, jitter, plot, pack, mouth } = ground(level);
  const { box, at, dig, tunnel, hall } = plot(-60, 120);
  const s = rng() < 0.5 ? -1 : 1;
  const rooms = [{ ...at(s * (12 + jitter(2)), 90), r: 5.5 }, { ...at(s * 5, 74), r: 6 }, { ...at(0, 54), r: 13 }, { ...at(0, 22), r: 7 }];
  rooms.forEach((r) => dig(r, r.r, r.r > 12 ? 0.05 : 0.12));
  tunnel(rooms[0], rooms[1], 2.8);
  tunnel(rooms[1], rooms[2], 3);
  hall(-3, 22, 3, 46);
  const mid = rooms[2];
  const bench = (t: number, e: number): Spot => ({ x: mid.x + Math.sin(t) * 8.6 + Math.cos(t) * e, z: mid.z + Math.cos(t) * 8.6 - Math.sin(t) * e });
  let r = map.row(rooms[3].z);
  while (map.isFloor(map.col(rooms[3].x), r - 1)) r--;
  const north = { x: map.centre(map.col(rooms[3].x), r).x, z: map.originZ + r * TILE + 0.5 };
  return withPlace(level, map, {
    kind: 'workshop', box, rooms, doors: [southDoor(out, mouth(rooms[0])), northDoor(back, north)],
    packs: [pack(rooms[1], ['fire', 'fire'])],
    prize: at(0, 54), eggs: [], window: null, blocks: [],
    quest: questAt('golem', mid, 6, [Math.PI / 2, -Math.PI / 2, s * 2.3].flatMap((t) => [bench(t, -1), bench(t, 1)]), [at(0, 37)]),
  });
}

/** The Dwarves' Vault: the hall of the three plates, their door, and behind it what they left. */
function withVault(level: Level): Level {
  const out = rockFace(level, -level.map.originZ * 0.3, []);
  if (!out) return level;
  const { map, plot, mouth } = ground(level);
  const { box, at, hall } = plot(-Math.min(60, -level.map.originX), Math.min(120, -level.map.originX * 2));
  hall(-5, 84, 5, 92);
  hall(-3, 80, 3, 84);
  hall(-11, 62, 11, 80);
  hall(-3, 54, 3, 62);
  hall(-11, 34, 11, 54);
  const rooms = [{ ...at(0, 88), r: 5 }, { ...at(0, 70), r: 9 }, { ...at(0, 44), r: 9 }];
  return withPlace(level, map, {
    kind: 'vault', box, rooms, doors: [southDoor(out, mouth(rooms[0]))], packs: [],
    prize: at(0, 40), eggs: [], window: null, blocks: [],
    quest: questAt('plates', at(0, 67), 9, [at(-6, 42), at(0, 39), at(6, 42)]),
  });
}
