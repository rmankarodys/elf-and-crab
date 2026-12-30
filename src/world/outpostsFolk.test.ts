import { describe, expect, it } from 'vitest';
import { generateLevel } from './levelgen';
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
});
