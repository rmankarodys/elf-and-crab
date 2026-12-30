import { describe, expect, it } from 'vitest';
import { generateLevel } from './levelgen';
import { magicTrail, TRAIL_LONG, trailWay } from './magicTrail';
import { ROOMS } from './rooms';

describe('the glowing trail', () => {
  it('leads from the hero’s feet a short way along the Woodland’s footpath, over ground he can walk', () => {
    for (const seed of [1, 7, 77]) {
      const level = generateLevel(ROOMS[0], seed);
      const way = trailWay(level);
      expect(way[0]).toEqual({ x: level.start.x, z: level.start.z });
      expect(way.slice(1).reduce((d, p, i) => d + Math.hypot(p.x - way[i].x, p.z - way[i].z), 0)).toBeCloseTo(TRAIL_LONG);
      for (const p of way) expect(level.map.isFloor(level.map.col(p.x), level.map.row(p.z)), `${seed}: ${p.x}, ${p.z}`).toBe(true);
      expect(magicTrail(level, { value: 0 })).not.toBeNull();
    }
  });

  it('is only in the Woodland', () => {
    expect(trailWay(generateLevel(ROOMS[1], 1))).toEqual([]);
  });
});
