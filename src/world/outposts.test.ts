import { describe, expect, it } from 'vitest';
import { huntersCamp } from './huntersCamp';
import { generateLevel } from './levelgen';
import { setFloor } from './outposts';
import { ROOMS, runLabel } from './rooms';

const room = ROOMS[0];
const SEEDS = [1, 2, 3, 77, 1234, 99991];

describe('the outpost beyond the exit gate', () => {
  it('is solid ground until the gate opens, and leaves the level itself as it was', () => {
    for (const seed of SEEDS) {
      const [l, plain] = [generateLevel(room, seed), generateLevel({ ...room, outpost: undefined }, seed)];
      const o = l.outpost!;
      expect(l.map.floorAt(o.x, o.z)).toBe(false);
      expect([l.start, l.exit, l.packs, l.props, l.chests]).toEqual([plain.start, plain.exit, plain.packs, plain.props, plain.chests]);
      for (let z = -198; z < 200; z += 7) for (let x = -98; x < 100; x += 7) expect(l.map.floorAt(x, z)).toBe(plain.map.floorAt(x, z));
    }
  });

  it('can be walked through, past everything that stands in it, from the gate to the fire, the stalls and the way on', () => {
    for (const seed of SEEDS) {
      const l = generateLevel(room, seed);
      const o = l.outpost!;
      setFloor(l.map, o.floor, true);
      // What blocks the way counts as wall, with room for the hero's shoulders.
      const { blocks } = huntersCamp(o, seed);
      for (const b of [...blocks, { ...o.merchant, radius: 2.1 }, { ...o.shrine, radius: 1.9 }])
        for (let r = 0; r < l.map.rows; r++) for (let c = 0; c < l.map.cols; c++) {
          const p = l.map.centre(c, r);
          if (Math.hypot(p.x - b.x, p.z - b.z) < b.radius + 0.5) l.map.tiles[r * l.map.cols + c] = 0;
        }
      const field = l.map.distanceField(l.exit!.x, l.exit!.z + 1);
      const way = (x: number, z: number) => field[l.map.row(z) * l.map.cols + l.map.col(x)];
      for (const [x, z] of [[o.gate.x, o.gate.z + 1], [o.x, o.z + 6], [o.merchant.x, o.merchant.z + 4], [o.shrine.x, o.shrine.z + 4]]) expect(way(x, z)).toBeGreaterThan(0);
    }
  });

  it('is told of at the top of the screen', () => {
    expect(runLabel(0, 0, 'cleared', null)).toContain('gate north is open');
    expect(runLabel(0, 0, 'cleared', null, true)).toContain('Hunters’ Camp');
    expect(runLabel(1, 0, 'cleared', null)).toContain('exit door is open');
  });
});
