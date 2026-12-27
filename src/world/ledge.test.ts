import { describe, expect, it } from 'vitest';
import { insideArena, setWalkMap } from '../game/combat';
import { TILE } from '../game/walkmap';
import { aloft, apart, crosses, footprint, raised, stepsOff } from './ledge';
import { generateLevel } from './levelgen';
import { ROOMS } from './rooms';

const room = ROOMS.find((r) => r.layout === 'fortress')!;
const seeds = [1, 2, 3, 5, 8, 71, 77, 1234, 4242, 99991, 31337, 500];
const levels = seeds.map((s) => generateLevel(room, s));

describe('the ledge in the Orc Fort', () => {
  it('is there in every fort, the same on both screens, and nowhere else', () => {
    for (const [i, l] of levels.entries()) {
      expect(l.ledge, `seed ${seeds[i]}`).toBeTruthy();
      expect(generateLevel(room, seeds[i]).ledge).toEqual(l.ledge);
    }
    for (const r of ROOMS) if (r !== room) expect(generateLevel(r, 3).ledge).toBeUndefined();
  });

  it('is walked onto by its ramp only, and nothing is cut off by it', () => {
    for (const { map: m, ledge, start, chests } of levels) {
      const l = ledge!;
      const field = m.distanceField(start.x, start.z);
      const at = (p: { x: number; z: number }) => field[m.row(p.z) * m.cols + m.col(p.x)];
      for (const c of chests) expect(at(c)).toBeGreaterThan(0);
      // Follow the way back down from the chest: never over an edge, and over the ramp.
      let p = m.centre(m.col(l.chest.x), m.row(l.chest.z));
      let ramp = 0;
      for (let k = 0; k < 400 && at(p) > 0; k++) {
        const to = m.nextWaypoint(field, p.x, p.z, 0.8)!;
        expect(crosses(l, p, to)).toBe(false);
        const [a, b] = [raised(l, p.x, p.z), raised(l, to.x, to.z)];
        if ((a > 0.1 && a < 2.9) || (b > 0.1 && b < 2.9)) ramp++;
        p = to;
      }
      expect(at(p)).toBe(0);
      expect(ramp).toBeGreaterThan(0);
    }
  });

  it('keeps those above above and those below below, but lets them see each other', () => {
    for (const { map: m, ledge } of levels) {
      const { gap } = ledge!;
      const [top, below] = [-1, 1].map((e) => ({ x: gap.x + gap.dx * e * 0.2, z: gap.z + gap.dz * e * 0.2 }));
      expect(m.lineOfSight(top, below)).toBe(true);
      expect(m.raycast(top.x - gap.dx, top.z - gap.dz, below.x + gap.dx, below.z + gap.dz, 0.4)).not.toBeNull();
      for (const p of [top, below]) {
        const was = raised(ledge, p.x, p.z);
        m.clampCircle(p, 0.5);
        expect(raised(ledge, p.x, p.z)).toBe(was);
        expect(m.clear(p.x, p.z, 0.49)).toBe(true);
      }
      expect(apart(ledge, top, below)).toBe(true);
      // (Nor do the edges stop a bolt or the camera, as a wall would.)
      setWalkMap(m);
      expect(insideArena(gap.x, gap.z, 0.3)).toBe(true);
    }
  });

  it('can be left by the gap, outwards, and by nothing else', () => {
    for (const { map: m, ledge } of levels) {
      const l = ledge!;
      const { gap } = l;
      const p = { x: gap.x - gap.dx * 0.55, z: gap.z - gap.dz * 0.55 };
      expect(stepsOff(l, p, gap.dx * 5, gap.dz * 5, 0.5)).toBe(true);
      expect(stepsOff(l, p, -gap.dx * 5, -gap.dz * 5, 0.5)).toBe(false);
      expect(stepsOff(l, p, gap.dz * 5, gap.dx * 5, 0.5)).toBe(false);
      expect(stepsOff(l, { x: p.x + l.up.x * -5, z: p.z + l.up.z * -5 }, gap.dx * 5, gap.dz * 5, 0.5)).toBe(false);
      expect(stepsOff(l, { x: p.x + gap.dx * 1.2, z: p.z + gap.dz * 1.2 }, -gap.dx * 5, -gap.dz * 5, 0.5)).toBe(false);
      expect(m.clear(gap.x + gap.dx * 3, gap.z + gap.dz * 3, 1)).toBe(true);
      expect(aloft(l, 0, l.high, 0, 0.7, p.x, p.z)).toBeCloseTo(0);
      expect(aloft(l, 1, l.high, 0, 0.7, gap.x + gap.dx * 3, gap.z + gap.dz * 3)).toBeCloseTo(0);
    }
  });

  it('has a guarded chest, and nothing standing in the way', () => {
    for (const { ledge, chests, packs, props } of levels) {
      const l = ledge!;
      expect(chests.filter((c) => raised(l, c.x, c.z) === l.high)).toHaveLength(1);
      expect(packs.filter((p) => raised(l, p.x, p.z) === l.high)).toHaveLength(1);
      const f = footprint(l);
      for (const p of props) expect(p.x + p.r < f.x0 || p.x - p.r > f.x1 || p.z + p.r < f.z0 || p.z - p.r > f.z1).toBe(true);
      expect((l.ramp.x1 - l.ramp.x0) % TILE).toBe(0);
    }
  });
});
