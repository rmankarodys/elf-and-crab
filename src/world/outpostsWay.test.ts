import { describe, expect, it } from 'vitest';
import { generateLevel } from './levelgen';
import { setFloor } from './outposts';
import { ropeSpot } from './rope';
import { OUTPOSTS, SEEDS } from './testOutposts';

describe('the outpost beyond the exit gate', () => {
  it('can be walked through, past everything that stands in it, from the gate to the fire, the stalls and the way on', () => {
    for (const [room, works] of OUTPOSTS) for (const seed of SEEDS) {
      const l = generateLevel(room, seed);
      const o = l.outpost!;
      setFloor(l.map, o.floor, true);
      // What blocks the way counts as wall, with room for the hero's shoulders.
      const { blocks } = works(o, seed);
      for (const b of [...blocks, { ...o.merchant, radius: 2.1 }, { ...o.shrine, radius: 1.9 }])
        for (let r = 0; r < l.map.rows; r++) for (let c = 0; c < l.map.cols; c++) {
          const p = l.map.centre(c, r);
          if (Math.hypot(p.x - b.x, p.z - b.z) < b.radius + 0.5) l.map.tiles[r * l.map.cols + c] = 0;
        }
      const field = l.map.distanceField(l.exit!.x, l.exit!.z + 1);
      const way = (x: number, z: number) => field[l.map.row(z) * l.map.cols + l.map.col(x)];
      const on = o.bridge ? ropeSpot(o.bridge) : { x: o.gate.x, z: o.gate.z + 1 };
      for (const [x, z] of [[on.x, on.z], [o.x, o.z + 6], [o.merchant.x, o.merchant.z + 4], [o.shrine.x, o.shrine.z + 4]]) expect(way(x, z)).toBeGreaterThan(0);
    }
  });
});
