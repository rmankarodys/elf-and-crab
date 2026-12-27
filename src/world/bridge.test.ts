import { describe, expect, it } from 'vitest';
import { across, COURT_HALF, edge, HALF, inRavine, keepOn, offEdge } from './bridge';
import { generateLevel } from './levelgen';
import { setFloor } from './outposts';
import { ROOMS } from './rooms';

const SEEDS = [1, 2, 3, 77, 1234, 99991];
const chapel = (seed: number) => {
  const { map, outpost } = generateLevel(ROOMS[2], seed);
  setFloor(map, outpost!.floor, true);
  return { map, o: outpost!, b: outpost!.bridge! };
};

describe('the Great Bridge', () => {
  it('is only at the Old Chapel', () => {
    for (const r of ROOMS) expect(!!generateLevel(r, 5).outpost?.bridge).toBe(r.outpost === 'chapel');
  });

  it('is about 20 s of walking, in line with the fire and the gate', () => {
    for (const s of SEEDS) {
      const { o, b } = chapel(s);
      expect(b.x).toBeCloseTo(o.x);
      expect(o.gate.z).toBeLessThan(b.to);
      const seconds = (o.z - o.gate.z) / 7.5;
      expect(seconds).toBeGreaterThan(17);
      expect(seconds).toBeLessThan(25);
    }
  });

  it('can be crossed without stepping over an edge, all down the middle', () => {
    for (const s of SEEDS) {
      const { map, o, b } = chapel(s);
      for (let z = o.z - 5; z > o.gate.z + 1; z -= 0.5) for (const x of [-2.4, 0, 2.4]) {
        expect(map.floorAt(b.x + x, z)).toBe(true);
        expect(offEdge(b, { x: b.x + x, z })).toBe(false);
      }
    }
  });

  it('has a drop beyond each gap, and walls everywhere else', () => {
    for (const s of SEEDS) {
      const { map, b } = chapel(s);
      for (let z = b.to + 1; z < b.from; z += 2) for (const side of [-1, 1] as const) {
        const gap = b.gaps.some((g) => g.side === side && z > g.z0 && z < g.z1);
        const p = { x: b.x + side * (edge(b, side, z) + 0.6), z };
        expect(map.floorAt(p.x, p.z)).toBe(gap);
        if (gap) expect(offEdge(b, p)).toBe(true);
      }
      expect(b.gaps.some((g) => g.z0 < b.court.z1 && g.z1 > b.court.z0)).toBe(false);
      expect(COURT_HALF).toBeGreaterThan(HALF);
    }
  });

  it('never drops those who look after themselves', () => {
    const { b } = chapel(1);
    for (const g of b.gaps) {
      const p = { x: b.x + g.side * 4.6, z: g.z1 + 1 };
      let off = 0;
      for (; p.z > g.z0 - 1; p.z -= 0.13) {
        keepOn(b, p);
        if (offEdge(b, p)) off++;
      }
      expect(off).toBeLessThan(14); // (a step or two into the bite, then along its edge)
      expect(Math.abs(p.x - b.x)).toBeLessThan(HALF);
    }
  });

  it('knows who is over', () => {
    const { o, b } = chapel(1);
    expect(across(b, o)).toBe(false);
    expect(across(b, { x: b.x, z: (b.from + b.to) / 2 })).toBe(false);
    expect(across(b, { x: b.x, z: o.gate.z + 2 })).toBe(true);
    expect(inRavine(undefined, 0)).toBe(false);
  });
});
