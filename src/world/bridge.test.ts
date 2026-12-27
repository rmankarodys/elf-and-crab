import { describe, expect, it } from 'vitest';
import { COURT_HALF, edge, HALF, inRavine, keepOn, offEdge } from './bridge';
import { generateLevel } from './levelgen';
import { setFloor } from './outposts';
import { climbing, DROP_IN, hopOn, onBack, ROPE_DOWN, ROPE_OUT, ROPE_REACH, ROPE_TIME, ropeSpot } from './rope';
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

  it('can be walked without stepping over an edge, all down the middle, as far as the break', () => {
    for (const s of SEEDS) {
      const { map, o, b } = chapel(s);
      for (let z = o.z - 5; z > b.broken.z1 + 0.2; z -= 0.5) for (const x of [-2.4, 0, 2.4]) {
        expect(map.floorAt(b.x + x, z)).toBe(true);
        expect(offEdge(b, { x: b.x + x, z })).toBe(false);
      }
    }
  });

  it('has a drop beyond each gap, and walls everywhere else', () => {
    for (const s of SEEDS) {
      const { map, b } = chapel(s);
      for (let z = b.broken.z1 + 1; z < b.from; z += 2) for (const side of [-1, 1] as const) {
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

  it('is broken right across near its far end: nobody gets to the gate', () => {
    for (const s of SEEDS) {
      const { map, o, b } = chapel(s);
      expect(b.broken.z1 - b.broken.z0).toBeGreaterThan(11);
      expect(b.broken.z0).toBeGreaterThan(b.to);
      // Step off and you fall...
      for (const x of [-4, 0, 4]) expect(map.floorAt(b.x + x, b.broken.z1 - 1) && offEdge(b, { x: b.x + x, z: b.broken.z1 - 1 })).toBe(true);
      // ... and no leap carries anyone over.
      for (let x = -8; x <= 8; x++) expect(map.floorAt(b.x + x, b.broken.z0 + 2)).toBe(false);
      const field = map.distanceField(o.x, o.z + 6);
      expect(field[map.row(o.gate.z + 1) * map.cols + map.col(o.gate.x)]).toBeLessThan(0);
    }
    const { b } = chapel(1);
    const p = { x: b.x, z: b.broken.z1 + 2 };
    for (let i = 0; i < 100; i++) {
      p.z -= 0.13;
      keepOn(b, p);
    }
    expect(offEdge(b, p)).toBe(false);
  });

  it('has a rope a little way back, where the wall stands, clear of the drops', () => {
    for (const s of SEEDS) {
      const { map, b } = chapel(s);
      const at = ropeSpot(b);
      expect(at.z - b.broken.z1).toBeGreaterThan(12);
      expect(at.z - b.broken.z1).toBeLessThan(28);
      expect(map.floorAt(at.x, at.z)).toBe(true);
      expect(b.gaps.some((g) => g.side === b.rope.side && at.z > g.z0 - ROPE_REACH && at.z < g.z1 + ROPE_REACH)).toBe(false);
    }
  });

  it('is climbed down without a jolt, the familiar on his back, and let go of at the end', () => {
    const { b } = chapel(77);
    const from = { x: b.x + b.rope.side * 2.4, z: b.rope.z + 1.5 };
    let was = climbing(b, from, 0);
    expect([was.x, was.y, was.z]).toEqual([from.x, expect.closeTo(0), from.z]);
    for (let t = 0.02; t < ROPE_TIME; t += 0.02) {
      const c = climbing(b, from, t);
      expect(Math.hypot(c.x - was.x, c.z - was.z)).toBeLessThan(0.16);
      if (t < 5.3) expect(was.y - c.y).toBeLessThan(0.13);
      if (t > 1.5 && t < 5) {
        expect(c.hold).toBe(1);
        expect(Math.abs(c.x - b.x)).toBeGreaterThan(ROPE_OUT);
      }
      was = c;
    }
    expect(climbing(b, from, 5.1).y).toBeCloseTo(-ROPE_DOWN);
    expect(was.y).toBeLessThan(-18); // (lost in the mist)
    expect(was.hold).toBe(0);
    const back = onBack(climbing(b, from, 3), 0.7);
    expect(Math.abs(back.x - b.x)).toBeGreaterThan(Math.abs(climbing(b, from, 3).x - b.x)); // (on the outside)
    expect(hopOn({ x: 3, z: 4 }, back, 0)).toMatchObject({ x: 3, y: 0, z: 4 });
    expect(hopOn({ x: 3, z: 4 }, back, 3)).toEqual(back);
    expect(DROP_IN.high).toBeGreaterThan(4);
  });

  it('knows where the ravine is', () => {
    const { b } = chapel(1);
    expect(inRavine(b, (b.from + b.to) / 2)).toBe(true);
    expect(inRavine(undefined, 0)).toBe(false);
  });
});
