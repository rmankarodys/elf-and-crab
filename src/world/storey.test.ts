import { describe, expect, it } from 'vitest';
import { insideArena, setWalkMap } from '../game/combat';
import { TILE } from '../game/walkmap';
import { generateLevel, type Level } from './levelgen';
import { ROOMS } from './rooms';
import { aloft, apart, byEdge, climbsUp, crosses, HIGH, JUMP, raised, SIDES, stepsOff, type Spot } from './storey';

const seeds = [1, 2, 3, 77, 1234, 99991, 31337, 500, 8, 4242];
const share = ({ map: m, storey: s }: Level) => {
  const up = s!.at.reduce((n, k, i) => n + Number(k === 1 && m.tiles[i] > 0), 0);
  return up / m.tiles.reduce((n, t) => n + Number(t > 0), 0);
};

for (const room of ROOMS.filter((r) => r.hasExit)) describe(`the upper storey of ${room.name}`, () => {
  const levels = seeds.map((s) => generateLevel(room, s));
  const floors = ({ map: m, storey: s }: Level): { i: number; c: number; r: number; p: Spot }[] => {
    const out = [];
    for (let i = 0; i < m.tiles.length; i++) if (m.tiles[i] && s!.at[i] === 1) out.push({ i, c: i % m.cols, r: Math.floor(i / m.cols), p: m.centre(i % m.cols, Math.floor(i / m.cols)) });
    return out;
  };

  it('is a good part of every level, never quite the same, and alike on both screens', () => {
    for (const [i, l] of levels.entries()) {
      expect(share(l), `seed ${seeds[i]}`).toBeGreaterThan(0.08);
      expect(share(l), `seed ${seeds[i]}`).toBeLessThan(0.6);
    }
    expect(new Set(levels.map((l) => l.storey!.stairs.length)).size).toBeGreaterThan(2);
    expect(generateLevel(room, seeds[0]).storey).toEqual(levels[0].storey);
  });

  it('can be climbed from below: over any natural cliff, or through the gaps of a fence, and never from above', () => {
    for (const [i, l] of levels.entries()) {
      const { map: m, storey: s } = l;
      let ways = 0;
      for (const f of floors(l))
        for (const [dc, dr, bit] of SIDES) {
          expect(climbsUp(s, f.p, dc, dr, 3)).toBeNull();
          const below = { x: f.p.x + dc * TILE, z: f.p.z + dr * TILE };
          if (!m.floorAt(below.x, below.z) || raised(s, below.x, below.z) || s!.at[(f.r + dr) * m.cols + f.c + dc]) continue;
          const up = climbsUp(s, below, -dc, -dr, 1.5);
          const open = !s!.fenced || (s!.drop[f.i] & bit) !== 0;
          expect(up !== null, `seed ${seeds[i]}`).toBe(open);
          if (!up) continue;
          ways++;
          expect(up.far).toBeCloseTo(TILE / 2);
          expect(raised(s, below.x + up.x * (up.far + 0.55), below.z + up.z * (up.far + 0.55))).toBe(HIGH);
          // (Turned away from it there's nothing to climb, but in a gully with another bank right behind.)
          if (s!.at[(f.r + 2 * dr) * m.cols + f.c + 2 * dc] !== 1) expect(climbsUp(s, below, dc, dr, 1.5)).toBeNull();
          expect(climbsUp(s, below, -dc, -dr, 0.5)).toBeNull();
        }
      // (The Crypt's rooms have walls all round their upper floor: only its few ledges can be climbed.)
      expect(ways, `seed ${seeds[i]}`).toBeGreaterThan(room.layout === 'crypt' ? 1 : 20);
    }
  });

  it('cuts nothing off: everything can be walked to, and from', () => {
    for (const [i, l] of levels.entries()) {
      const { map: m, storey: s } = l;
      const plain = generateLevel({ ...room, flat: true }, seeds[i]);
      const before = plain.map.distanceField(l.start.x, l.start.z);
      const now = m.distanceField(l.start.x, l.start.z);
      const at = (p: Spot) => now[m.row(p.z) * m.cols + m.col(p.x)];
      for (const p of [...l.chests, ...l.packs, ...l.landmarks.map((k) => m.nearestFloor(k.x, k.z)), ...l.halls.filter((h) => h.kind === 'boss')]) expect(at(p)).toBeGreaterThan(0);
      // (A burial niche or a nook may have been filled in, but nothing bigger.)
      let lost = 0;
      before.forEach((d, k) => (lost += Number(d >= 0 && now[k] < 0)));
      expect(lost / before.filter((d) => d >= 0).length).toBeLessThan(0.03);
      for (const f of floors(l)) expect(now[f.i]).toBeGreaterThan(0);
      expect(s!.stairs.length).toBeGreaterThan(1);
    }
  });

  it('leaves the ways in and out, the guardian, the landmarks and the quests as they were', () => {
    for (const [i, l] of levels.entries()) {
      const plain = generateLevel({ ...room, flat: true }, seeds[i]);
      const boss = l.halls.find((h) => h.kind === 'boss')!;
      for (const p of [l.start, l.exit!, boss, ...(l.quests ?? []).flatMap((q) => [q, ...(q.spots ?? []), ...(q.path ?? [])])]) expect(raised(l.storey, p.x, p.z)).toBe(0);
      expect(l.landmarks).toEqual(plain.landmarks);
      expect(l.props.filter((p) => p.kind === 'landmark')).toHaveLength(plain.props.filter((p) => p.kind === 'landmark').length);
      expect(l.packs).toHaveLength(plain.packs.length); // (no more foes than before)
      expect(l.chests.length - plain.chests.length).toBeLessThanOrEqual(2);
      for (const p of [...l.trails?.flat() ?? [], ...l.brook ?? []]) if (l.map.floorAt(p.x, p.z)) expect(raised(l.storey, p.x, p.z)).toBe(0);
      for (const p of l.props) expect(byEdge(l.storey, p.x, p.z, p.r), p.kind).toBe(false);
    }
  });

  it('is left by its stairs only, whoever walks', () => {
    for (const l of levels.slice(0, 4)) {
      const { map: m, storey: s, start } = l;
      const field = m.distanceField(start.x, start.z);
      for (const c of l.chests.filter((k) => raised(s, k.x, k.z) === HIGH)) {
        let p: Spot = m.centre(m.col(c.x), m.row(c.z));
        for (let k = 0; k < 600 && field[m.row(p.z) * m.cols + m.col(p.x)] > 0; k++) {
          const to = m.nextWaypoint(field, p.x, p.z, 0.8)!;
          expect(crosses(s, p, to)).toBe(false);
          p = to;
        }
        expect(field[m.row(p.z) * m.cols + m.col(p.x)]).toBe(0);
      }
    }
  });

  it('keeps those above above and those below below, but lets them see each other; and it can be jumped down from', () => {
    for (const l of levels) {
      const { map: m, storey: s } = l;
      setWalkMap(m);
      let jumps = 0;
      for (const f of floors(l)) for (const [dx, dz, bit] of SIDES) {
        if (!(s!.edge[f.i] & bit) || s!.at[f.i + dx + dz * m.cols]) continue;
        const edge = { x: f.p.x + dx * (TILE / 2), z: f.p.z + dz * (TILE / 2) };
        const [top, below] = [-1, 1].map((e) => ({ x: edge.x + dx * e * 0.2, z: edge.z + dz * e * 0.2 }));
        expect(m.lineOfSight(top, below)).toBe(true);
        expect(crosses(s, top, below)).toBe(true);
        expect(apart(s, top, below)).toBe(true);
        expect(insideArena(edge.x, edge.z, 0.3)).toBe(true);
        const p = { ...top };
        m.clampCircle(p, 0.5);
        expect(raised(s, p.x, p.z)).toBeGreaterThan(1.4);
        const near = { x: edge.x - dx * 0.55, z: edge.z - dz * 0.55 };
        expect(stepsOff(s, near, -dx * 5, -dz * 5, 0.5)).toBeNull();
        const off = stepsOff(s, near, dx * 5, dz * 5, 0.5);
        expect(!!off).toBe((s!.drop[f.i] & bit) !== 0);
        if (!off) continue;
        jumps++;
        expect(off).toEqual({ x: dx, z: dz });
        const land = { x: near.x + dx * JUMP.far, z: near.z + dz * JUMP.far };
        expect(m.floorAt(land.x, land.z)).toBe(true);
        expect(raised(s, land.x, land.z)).toBe(0);
        expect(aloft(s, 0, HIGH, 0, 0.7, near.x, near.z)).toBeCloseTo(0);
        expect(aloft(s, 1, HIGH, 0, 0.7, land.x, land.z)).toBeCloseTo(0);
      }
      // (The crypt has only a few ledges.)
      expect(jumps).toBeGreaterThan(room.layout === 'crypt' ? 1 : 5);
    }
  });

  it('can be jumped off from half way up its ramps, unless they are fenced', () => {
    let jumps = 0;
    for (const l of levels) {
      const { map: m, storey: s } = l;
      for (let i = 0; i < m.tiles.length; i++) {
        if (!m.tiles[i] || s!.at[i] < 2) continue;
        const p = m.centre(i % m.cols, Math.floor(i / m.cols));
        const { up } = s!.stairs[s!.at[i] - 2];
        for (const [dx, dz, bit] of SIDES) {
          const near = { x: p.x + dx * 0.45, z: p.z + dz * 0.45 };
          const off = stepsOff(s, near, dx * 5, dz * 5, 0.5);
          expect(!!off).toBe((s!.drop[i] & bit) !== 0);
          if (!off) continue;
          jumps++;
          expect(s!.fenced).toBe(false);
          expect(Math.abs(dx * up.x + dz * up.z)).toBe(0); // (over its sides)
          expect(stepsOff(s, near, dx * 3 + up.x * 5, dz * 3 + up.z * 5, 0.5)).toBeNull(); // (not just for brushing along)
          const land = { x: near.x + dx * JUMP.far, z: near.z + dz * JUMP.far };
          expect(m.floorAt(land.x, land.z)).toBe(true);
          expect(raised(s, land.x, land.z)).toBe(0);
        }
      }
    }
    if (['woodland', 'crystals', 'lava'].includes(room.feature)) expect(jumps).toBeGreaterThan(5);
  });

  it('has ramps that run from the ground to the floor above', () => {
    for (const { storey: s, map: m } of levels) for (const t of s!.stairs) {
      const [mx, mz] = [(t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2];
      const half = (t.up.x ? t.x1 - t.x0 : t.z1 - t.z0) / 2;
      const y = (d: number) => raised(s, mx + t.up.x * d, mz + t.up.z * d);
      expect([y(-half - 0.5), y(half + 0.5)]).toEqual([0, HIGH]);
      expect(y(0)).toBeCloseTo(HIGH / 2);
      expect(m.raycast(mx - t.up.x * (half + 1), mz - t.up.z * (half + 1), mx + t.up.x * (half + 1), mz + t.up.z * (half + 1), 0.5)).toBeNull();
    }
  });
});

it('ghosts wait by the Crypt\u2019s ledges, and nobody is added for it', () => {
  const crypt = ROOMS.find((r) => r.layout === 'crypt')!;
  let by = 0;
  for (const seed of seeds) {
    const [l, plain] = [generateLevel(crypt, seed), generateLevel({ ...crypt, flat: true }, seed)];
    const count = (x: Level) => x.packs.flatMap((p) => p.kinds).sort().join();
    expect(count(l), `seed ${seed}`).toBe(count(plain));
    by += Number(l.storey!.gaps.some((g) => l.packs.some((p) => p.kinds.includes('ghost') && Math.hypot(p.x - g.x, p.z - g.z) < 26)));
  }
  expect(by).toBeGreaterThan(seeds.length * 0.7);
});

it('the lair has one floor', () => {
  expect(generateLevel(ROOMS[ROOMS.length - 1], 3).storey).toBeUndefined();
});
