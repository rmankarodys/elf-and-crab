import { describe, expect, it } from 'vitest';
import { generateLevel } from './levelgen';
import { tentSpot } from './merchant';
import { ROOMS } from './rooms';

describe('the merchant’s tent', () => {
  it.each(ROOMS.slice(0, -1).map((r, i) => [r.name, i] as const))('%s always has room for it near the exit, reachable and off the way to the door', (_, i) => {
    for (let seed = 1; seed <= 12; seed++) {
      const level = generateLevel(ROOMS[i], seed * 7919);
      const props = level.props.map((p) => ({ x: p.x, z: p.z, radius: p.r }));
      const exit = level.exit!;
      const at = tentSpot(level.map, exit, props);
      expect(at, `seed ${seed}`).not.toBeNull();
      expect(Math.hypot(at!.x - exit.x, at!.z - exit.z)).toBeLessThan(32);
      expect(Math.abs(at!.x - exit.x)).toBeGreaterThanOrEqual(5);
      for (const p of props) expect(Math.hypot(p.x - at!.x, p.z - at!.z)).toBeGreaterThan(p.radius + 3);
      const field = level.map.distanceField(level.start.x, level.start.z);
      expect(field[level.map.row(at!.z + 3.4) * level.map.cols + level.map.col(at!.x)]).toBeGreaterThanOrEqual(0);
    }
  });
});
