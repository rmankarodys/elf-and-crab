import { describe, expect, it } from 'vitest';
import { generateLevel } from './levelgen';
import { JEWELLER_REACH } from './outpostKit';
import { setFloor } from './outposts';
import { OUTPOSTS, SEEDS } from './testOutposts';

describe('the outpost beyond the exit gate', () => {
  it('has people whose rounds lead past everything, not through it', () => {
    for (const [room, works] of OUTPOSTS) for (const seed of SEEDS) {
      const o = generateLevel(room, seed).outpost!;
      const { blocks, folk } = works(o, seed);
      for (const f of folk) if (f.to) for (let k = 0; k <= 1; k += 0.02) {
        const [x, z] = [f.x + (f.to.x - f.x) * k, f.z + (f.to.z - f.z) * k];
        for (const b of [...blocks, { ...o.merchant, radius: 2.1 }, { ...o.shrine, radius: 1.9 }]) expect(Math.hypot(x - b.x, z - b.z)).toBeGreaterThan(b.radius + 0.3);
      }
    }
  });

  it('has a jeweller from the Old Chapel on, with room before his bench', () => {
    for (const [room, works] of OUTPOSTS) for (const seed of SEEDS) {
      const l = generateLevel(room, seed);
      const o = l.outpost!;
      const { blocks, jeweller } = works(o, seed);
      expect(!!jeweller, o.kind).toBe(o.kind !== 'hunters' && o.kind !== 'miners');
      if (!jeweller) continue;
      setFloor(l.map, o.floor, true);
      expect(l.map.floorAt(jeweller.x, jeweller.z)).toBe(true);
      const before = { x: jeweller.x, z: jeweller.z + 2.4 };
      expect(l.map.clear(before.x, before.z, 0.6)).toBe(true);
      expect(Math.hypot(before.x - jeweller.x, before.z - jeweller.z - 0.8)).toBeLessThan(JEWELLER_REACH);
      for (const b of [...blocks, { ...o.merchant, radius: 2.1 }, { ...o.shrine, radius: 1.9 }]) expect(Math.hypot(b.x - before.x, b.z - before.z)).toBeGreaterThan(b.radius + 0.45);
    }
  });
});
