import type { Circle } from '../game/combat';
import { mulberry32 } from '../util/rng';
import { annexAt } from './annexes';
import type { Level, Pack } from './levelgen';
import { pastBank } from './river';
import { byEdge, raised } from './storey';

/**
 * What hangs and answers a shot: a lamp (falls and burns), a net of stones (falls on whoever is under it), a
 * bell (rings, and foes come to see). They hang where foes are, and each bell beside something that falls. Part of the
 * level, so the tablet has the same ones. (No three.js: unit tested.)
 * They belong where they are, never in the middle of nowhere: in the woods only hunters' nets, from the boughs of the great
 * old trees; elsewhere from a post against a wall.
 */
export type HangingKind = 'lamp' | 'stones' | 'bell';
export interface Hanging {
  kind: HangingKind;
  /** Where it hangs. */
  x: number;
  z: number;
  /** Which way its post stands from there (radians), `POST` m off; or the tree, `BOUGH` m off. */
  yaw: number;
  /** It hangs from a great old tree, and has no post. */
  tree?: true;
}

export const POST = 1.5;
export const BOUGH = 3.1;
/** How wide a mark it is for a shot (m). */
export const MARK = 0.7;
/** Open ground round it (m), and from one place to the next. */
const [ROOM, APART] = [2.2, 22]; // (in the woods 14: there are fewer places)
/** How far from a hunters' net its foes may sleep (m): they can be led under it. */
const LURE = 11;
/** How far behind its post the wall may be (m). */
const WALL = 1.5;
/** So many places in a level; every third has a bell besides. */
const MOST = 8;

export const postOf = (h: Hanging): Circle => ({ x: h.x + Math.sin(h.yaw) * POST, z: h.z + Math.cos(h.yaw) * POST, radius: 0.25 });

export function withHangings(level: Level): Level {
  if (!level.exit) return level;
  const woods = !!level.trails;
  const rng = mulberry32(level.seed ^ 0x4a29f);
  const { map, storey } = level;
  const keepOff: { x: number; z: number; r: number }[] = [
    { ...level.start, r: 14 },
    { ...level.exit, r: 14 },
    ...level.halls.filter((h) => h.kind === 'boss').map((h) => ({ x: h.x, z: h.z, r: h.r + 4 })),
    ...level.chests.map((c) => ({ x: c.x, z: c.z, r: 4 })),
    ...level.landmarks.map((l) => ({ x: l.x, z: l.z, r: 7 })),
    ...level.props.map((p) => ({ x: p.x, z: p.z, r: p.r + (woods ? 1 : 2.2) })),
    ...(level.logs ?? []).map((l) => ({ x: l.x, z: l.z, r: 6 })),
    ...(level.watch ? [{ ...level.watch, r: 7 }] : []),
    ...(level.outpost ? [{ x: level.outpost.x, z: level.outpost.z, r: level.outpost.r + 8 }] : []),
    ...(level.quests ?? []).flatMap((q) => [{ x: q.x, z: q.z, r: q.r + 4 }, ...[...q.spots, ...q.path].map((s) => ({ x: s.x, z: s.z, r: 4 }))]),
    ...(level.annexes ?? []).flatMap((a) => a.doors.map((d) => ({ x: d.out.x, z: d.out.z, r: 8 }))),
    ...(level.brook ?? []).map((b) => ({ x: b.x, z: b.z, r: 4 })),
  ];
  const free = (x: number, z: number) =>
    map.clear(x, z, ROOM) && !raised(storey, x, z) && !byEdge(storey, x, z, ROOM) && pastBank(level.river, x, z) < -ROOM && !keepOff.some((k) => Math.hypot(k.x - x, k.z - z) < k.r);
  const out: Hanging[] = [];
  /** From a bough of a great old tree by the foes at `at`. */
  const snare = (at: { x: number; z: number }): Hanging | null => {
    const trees = level.props.filter((p) => p.kind === 'ancient' && Math.hypot(p.x - at.x, p.z - at.z) < BOUGH + LURE).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));
    for (const t of trees) {
      // (On the foes' side of the trunk, if there's room.)
      const to = Math.atan2(at.x - t.x, at.z - t.z);
      for (const turn of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6]) {
        const h: Hanging = { kind: 'stones', x: t.x + Math.sin(to + turn) * BOUGH, z: t.z + Math.cos(to + turn) * BOUGH, yaw: to + turn + Math.PI, tree: true };
        if (!free(h.x, h.z) || !map.lineOfSight(h, at) || Math.hypot(h.x - at.x, h.z - at.z) > LURE) continue;
        out.push(h);
        return h;
      }
    }
    return null;
  };
  /** Somewhere `near`–`far` m from `at`, with its post against a wall. */
  const place = (kind: HangingKind, at: { x: number; z: number }, near: number, far: number): Hanging | null => {
    for (let i = 0; i < 160; i++) {
      const a = rng() * Math.PI * 2;
      const d = near + rng() * (far - near);
      const [x, z] = [at.x + Math.sin(a) * d, at.z + Math.cos(a) * d];
      const yaw = [0, 1, 2, 3].map((k) => (k * Math.PI) / 2).find((y) => map.clear(x + Math.sin(y) * POST, z + Math.cos(y) * POST, 0.4) && !map.floorAt(x + Math.sin(y) * (POST + WALL), z + Math.cos(y) * (POST + WALL)));
      if (yaw === undefined) continue;
      const h: Hanging = { kind, x, z, yaw };
      const post = postOf(h);
      if (!free(h.x, h.z) || !map.lineOfSight(h, at) || level.packs.some((p) => Math.hypot(p.x - post.x, p.z - post.z) < 1.6)) continue;
      out.push(h);
      return h;
    }
    return null;
  };
  // (Mixed up, so they aren't all in the south.)
  const packs: Pack[] = level.packs.filter((p) => !p.boss && !p.deep && !p.area && !annexAt(level, p.x, p.z)).map((p) => ({ p, k: rng() })).sort((a, b) => a.k - b.k).map(({ p }) => p);
  let places = 0;
  for (const p of packs) {
    if (places >= MOST) break;
    if (out.some((h) => Math.hypot(h.x - p.x, h.z - p.z) < (woods ? 14 : APART))) continue;
    const first = woods ? snare(p) : place(places % 2 ? 'stones' : 'lamp', p, 1.8, 5.9);
    if (!first) continue;
    if (!woods && places % 3 === 0) place('bell', first, 2.6, 4.2);
    places++;
  }
  return { ...level, hangings: out };
}
