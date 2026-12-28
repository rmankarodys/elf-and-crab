import { describe, expect, it } from 'vitest';
import { chestShape, isWild } from './chestShapes';
import { ROOMS } from './rooms';

describe('chests', () => {
  const shapes = ROOMS.filter((r) => r.hasExit).flatMap((r) => [false, true].map((wild) => chestShape(r.feature, wild)));

  it('are of two kinds in every level, none like another', () => {
    expect(shapes).toHaveLength(12);
    expect(new Set(shapes.map((s) => s.name)).size).toBe(12);
  });

  it('fit where chests stand, on the ground, and hide what shines in them until they open', () => {
    for (const s of shapes) {
      for (const g of [s.body, s.lid, s.lit]) g.computeBoundingBox();
      const [body, lid, lit] = [s.body.boundingBox!, s.lid.boundingBox!, s.lit.boundingBox!];
      expect(body.min.y, s.name).toBeGreaterThan(-0.4);
      expect(body.min.y, s.name).toBeLessThan(0.12);
      for (const e of [body.max.x, -body.min.x, body.max.z, -body.min.z]) expect(e, s.name).toBeLessThan(1.35);
      expect(lid.max.y + s.hinge[0], s.name).toBeLessThan(1.7);
      expect(lit.max.y, s.name).toBeLessThan(lid.max.y + s.hinge[0]);
    }
  });

  it('come in turns', () => {
    for (const seed of [0, 5, -3, 4242]) expect(isWild(seed, 0)).not.toBe(isWild(seed, 1));
  });
});
