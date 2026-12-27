import { TILE, WalkMap } from '../game/walkmap';
import { mulberry32 } from '../util/rng';
import { DEEP, FOOT, footprint, HIGH, JUMP, LONG, RAMP, type Box, type Ledge, type Spot } from './ledge';
import type { Level } from './levelgen';

/** Puts a ledge into the level, in the side of a courtyard on the way north (null: no room for one). */
export function planLedge(level: Level): Ledge | null {
  const m = level.map;
  const rng = mulberry32(level.seed ^ 0x1ed6e);
  const boss = level.halls.find((h) => h.kind === 'boss')!;
  const way = m.distanceField(level.start.x, level.start.z);
  const reached = way.reduce((n, d) => n + Number(d >= 0), 0);
  const far = (p: Spot, list: readonly Spot[] | undefined, d: number) => (list ?? []).every((q) => Math.hypot(p.x - q.x, p.z - q.z) > d);
  const tries: { ledge: Ledge; tiles: number[]; score: number }[] = [];
  for (const h of level.halls) {
    if (h.kind !== 'normal') continue;
    // `f`: from its back to its front, into the courtyard; `s`: along it, from the ramp's foot up.
    for (const [fx, fz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) for (const turn of [-1, 1]) {
      const [sx, sz] = [fz * turn, fx * turn];
      const [hc, hr] = [m.col(h.x), m.row(h.z)];
      const reach = Math.round(h.r / TILE);
      for (let shift = -reach - 2; shift <= reach + 2 - (FOOT + RAMP + LONG); shift++) for (let back = -reach - DEEP; back <= -reach + 1; back++) {
        const at = (s: number, f: number): [number, number] => [hc + sx * (shift + s) + fx * (back + f), hr + sz * (shift + s) + fz * (back + f)];
        const floor = (s: number, f: number) => m.isFloor(...at(s, f));
        const whole = FOOT + RAMP + LONG;
        let ok = true;
        let dug = 0;
        const tiles: number[] = [];
        for (let s = 0; s < whole && ok; s++) for (let f = 0; f < DEEP && ok; f++) {
          const [c, r] = at(s, f);
          if (c < 3 || r < 3 || c >= m.cols - 3 || r >= m.rows - 3) ok = false;
          else {
            if (!floor(s, f)) dug++;
            tiles.push(r * m.cols + c);
          }
        }
        // Open ground before its front (more below the gap); nothing left but slits behind it or beside it.
        for (let s = 0; s < whole && ok; s++) for (let f = 0; f < 3 && ok; f++) if (s < whole - 1 && !floor(s, DEEP + f)) ok = false;
        for (let s = -2; s < whole + 2 && ok; s++) if (floor(s, -1) || floor(s, -2)) ok = false;
        for (let f = 0; f < DEEP && ok; f++) if (floor(whole, f) || floor(whole + 1, f)) ok = false;
        if (!ok) continue;
        const box = (s0: number, s1: number): Box => {
          const [a, b] = [m.centre(...at(s0, 0)), m.centre(...at(s1 - 1, DEEP - 1))];
          return { x0: Math.min(a.x, b.x) - 1, x1: Math.max(a.x, b.x) + 1, z0: Math.min(a.z, b.z) - 1, z1: Math.max(a.z, b.z) + 1 };
        };
        const [deck, ramp, all] = [box(FOOT + RAMP, whole), box(FOOT, FOOT + RAMP), box(0, whole)];
        const mid = { x: (all.x0 + all.x1) / 2, z: (all.z0 + all.z1) / 2 };
        // Nearest point of it to `p`, for what must keep its distance.
        const gone = (p: Spot) => Math.hypot(Math.max(all.x0 - p.x, 0, p.x - all.x1), Math.max(all.z0 - p.z, 0, p.z - all.z1));
        const clear = (list: readonly Spot[] | undefined, d: number) => (list ?? []).every((p) => gone(p) > d);
        if (!clear(level.chests, 5) || !clear(level.landmarks, 12) || !clear([level.start], 30) || !clear(level.exit ? [level.exit] : [], 30) || gone(boss) < boss.r + 20) continue;
        if (!(level.quests ?? []).every((q) => gone(q) > q.r + 4 && clear(q.spots, 5) && clear(q.path, 4))) continue;
        if (level.outpost && gone(level.outpost) < level.outpost.r + 20) continue;
        if (!(level.annexes ?? []).every((a) => clear(a.doors.map((d) => d.out), 12) && (mid.x < a.box.x0 - 14 || mid.x > a.box.x1 + 14 || mid.z < a.box.z0 - 14 || mid.z > a.box.z1 + 14))) continue;
        if (!clear(level.packs, 4)) continue;
        // Its front corner by the ramp, and its middle, in metres.
        const p = (s: number, f: number): Spot => {
          const o = m.centre(...at(0, 0));
          return { x: o.x + sx * (s * TILE - 1) + fx * (f * TILE - 1), z: o.z + sz * (s * TILE - 1) + fz * (f * TILE - 1) };
        };
        const line = (a: Spot, b: Spot): [number, number, number, number] => [Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)];
        const [top, end] = [FOOT + RAMP, whole];
        const gap = p(end - 1.5, DEEP);
        const ledge: Ledge = {
          high: HIGH, deck, ramp, up: { x: sx, z: sz },
          edges: [line(p(FOOT, DEEP), p(end, DEEP)), line(p(FOOT, 0), p(end, 0)), line(p(end, 0), p(end, DEEP))],
          gap: { ...gap, half: 1.2, dx: fx, dz: fz },
          chest: p(end - 0.9, 0.9), guards: p(top + 2.6, 2),
        };
        // Early in the level, seen from the way north, dug into the wall more than standing in the yard, looking toward the south.
        const steps = way[m.row(mid.z + fz * 14) * m.cols + m.col(mid.x + fx * 14)] ?? 999;
        tries.push({ ledge, tiles, score: -Math.abs((steps < 0 ? 999 : steps) - 55) * 0.5 + (dug / tiles.length) * 14 + fz * 3 + rng() * 6 + (far(mid, level.landmarks, 25) ? 0 : -10) });
      }
    }
  }
  tries.sort((a, b) => b.score - a.score);
  for (const { ledge, tiles } of tries.slice(0, 40)) {
    // Everywhere can still be walked to.
    const trial = new WalkMap(m.cols, m.rows, m.originX, m.originZ, new Uint8Array(m.tiles));
    const fresh = tiles.filter((i) => !trial.tiles[i]).length;
    for (const i of tiles) trial.tiles[i] = 1;
    trial.ledge = ledge;
    const field = trial.distanceField(level.start.x, level.start.z);
    if (field.reduce((n, d) => n + Number(d >= 0), 0) >= reached + fresh) return ledge;
  }
  return null;
}

/** The level with a ledge in it: its ground, its chest and its guards (the same level if there's no room). */
export function withLedge(level: Level): Level {
  const ledge = planLedge(level);
  if (!ledge) return level;
  const old = level.map;
  const map = new WalkMap(old.cols, old.rows, old.originX, old.originZ, new Uint8Array(old.tiles));
  map.ledge = ledge;
  const f = footprint(ledge);
  for (let r = map.row(f.z0 + 1); r <= map.row(f.z1 - 1); r++) for (let c = map.col(f.x0 + 1); c <= map.col(f.x1 - 1); c++) map.tiles[r * map.cols + c] = 1;
  // Nothing stands on it, before its ramp, or where a jump lands.
  const { gap } = ledge;
  const moved = new Map<number, number>();
  const props = level.props.filter((p, i) => {
    const off = Math.hypot(Math.max(f.x0 - p.x, 0, p.x - f.x1), Math.max(f.z0 - p.z, 0, p.z - f.z1));
    const keep = off > p.r + 1.6 && Math.hypot(p.x - gap.x - gap.dx * JUMP.far, p.z - gap.z - gap.dz * JUMP.far) > p.r + 2;
    if (keep) moved.set(i, moved.size);
    return keep;
  });
  const way = map.distanceField(level.start.x, level.start.z);
  // The nearest patrol goes up there (so there are no more foes than before).
  const off = (p: Spot) => Math.hypot(p.x - ledge.guards.x, p.z - ledge.guards.z);
  const patrol = level.packs.filter((p) => !p.boss && !p.deep && p.kinds.length >= 3).sort((a, b) => off(a) - off(b))[0];
  return {
    ...level, map, props, ledge,
    ambushes: level.ambushes.flatMap((i) => (moved.has(i) ? [moved.get(i)!] : [])),
    chests: [...level.chests, { ...ledge.chest, detour: Math.max(30, way[map.row(ledge.chest.z) * map.cols + map.col(ledge.chest.x)] * 0.4) }],
    packs: level.packs.map((p) => (p === patrol ? { ...ledge.guards, kinds: p.kinds.slice(0, 4).map((_, i) => (i % 2 ? 'orcarcher' : 'orcwarrior')), boss: false } : p)),
  };
}
