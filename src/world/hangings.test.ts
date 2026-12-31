import { describe, expect, it } from 'vitest';
import { generateLevel } from './levelgen';
import { BOUGH, postOf } from './hangings';
import { ROOMS } from './rooms';

describe('what hangs in a level', () => {
  it('hangs near foes, from a great tree in the woods and by a wall elsewhere, with bells beside what falls; none in the lair', () => {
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
        expect(all.some((h) => h.kind === 'bell'), at).toBe(room.layout !== 'forest');
        expect(all.length, at).toBeLessThan(31); // (bits in the snapshot)
        for (const h of all) {
          const post = postOf(h);
          expect(level.map.clear(h.x, h.z, 2), at).toBe(true);
          if (room.layout === 'forest') {
            expect(h.kind, at).toBe('stones');
            expect(level.props.some((p) => p.kind === 'ancient' && Math.abs(Math.hypot(p.x - h.x, p.z - h.z) - BOUGH) < 0.01), at).toBe(true);
          } else {
            expect(level.map.clear(post.x, post.z, 0.4), at).toBe(true);
            expect(level.map.clear(post.x, post.z, 2.2), at).toBe(false); // (a wall right behind it)
          }
          const near = (list: readonly { x: number; z: number }[]) => Math.min(...list.map((o) => Math.hypot(o.x - h.x, o.z - h.z)));
          expect(near(h.kind === 'bell' ? all.filter((o) => o.kind !== 'bell') : level.packs), at).toBeLessThan(room.layout === 'forest' ? 11.1 : 6);
        }
        expect(generateLevel(room, seed).hangings).toEqual(all);
      }
  });
});
