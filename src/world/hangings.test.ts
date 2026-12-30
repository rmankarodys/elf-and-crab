import { describe, expect, it } from 'vitest';
import { generateLevel } from './levelgen';
import { postOf } from './hangings';
import { ROOMS } from './rooms';

describe('what hangs in a level', () => {
  it('hangs near foes, on open ground, with bells beside what falls; none in the lair', () => {
    for (const [n, room] of ROOMS.entries())
      for (const seed of [3, 7, 21]) {
        const level = generateLevel(room, seed);
        const all = level.hangings ?? [];
        const at = `level ${n + 1}, seed ${seed}`;
        if (!level.exit) {
          expect(all, at).toEqual([]);
          continue;
        }
        expect(all.filter((h) => h.kind !== 'bell').length, at).toBeGreaterThanOrEqual(3);
        expect(all.some((h) => h.kind === 'bell'), at).toBe(true);
        expect(all.length, at).toBeLessThan(31); // (bits in the snapshot)
        for (const h of all) {
          const post = postOf(h);
          expect(level.map.clear(h.x, h.z, 2), at).toBe(true);
          expect(level.map.clear(post.x, post.z, 1.5), at).toBe(true);
          const near = (list: readonly { x: number; z: number }[]) => Math.min(...list.map((o) => Math.hypot(o.x - h.x, o.z - h.z)));
          expect(near(h.kind === 'bell' ? all.filter((o) => o.kind !== 'bell') : level.packs), at).toBeLessThan(6);
        }
        expect(generateLevel(room, seed).hangings).toEqual(all);
      }
  });
});
