import { describe, expect, it } from 'vitest';
import { placeFoxQuest } from '../game/quests';
import { annexAt, DOOR_REACH } from './annexes';
import { generateLevel } from './levelgen';
import { ROOMS } from './rooms';

const wood = ROOMS[0];
const SEEDS = [1, 2, 3, 5, 42, 77, 1234, 99991, 3141592, 4000000000];
const levels = SEEDS.map((seed) => generateLevel(wood, seed));

describe('the Woodland’s places', () => {
  it('has all three in every level, and none anywhere else', () => {
    for (const l of levels) expect(l.annexes!.map((a) => a.kind)).toEqual(['oak', 'mill', 'den']);
    for (const r of ROOMS.slice(1)) expect(generateLevel(r, 5).annexes).toBeUndefined();
  });

  it('leaves the forest where it was', () => {
    for (const seed of [1, 42]) {
      const plain = generateLevel({ ...wood, annexes: false }, seed);
      const l = generateLevel(wood, seed);
      expect(l.packs).toEqual(plain.packs);
      expect(l.start).toEqual(plain.start);
      expect(Array.from(l.map.tiles.slice(0, plain.map.tiles.length))).toEqual(Array.from(plain.map.tiles));
      expect(placeFoxQuest(l, wood, seed)).toEqual(placeFoxQuest(plain, wood, seed));
      expect(plain.props.length - l.props.length).toBeLessThan(14); // (what stood where the mill is)
    }
  });

  it('can be walked end to end inside, and only through the doors', () => {
    for (const l of levels) {
      const m = l.map;
      const from = (p: { x: number; z: number }) => {
        const f = m.distanceField(p.x, p.z);
        return (q: { x: number; z: number }) => f[m.row(q.z) * m.cols + m.col(q.x)];
      };
      const outside = from(l.start);
      for (const a of l.annexes!) {
        const inside = from(a.doors[0].inTo);
        const all = [...a.rooms, a.prize, ...a.eggs, ...(a.window ? [a.window] : []), ...a.doors.flatMap((d) => [d.in, d.inTo])];
        for (const p of all) {
          expect(m.floorAt(p.x, p.z), `${a.kind} ${l.seed}`).toBe(true);
          expect(inside(p), `${a.kind} ${l.seed}`).toBeGreaterThanOrEqual(0);
          expect(outside(p)).toBe(-1);
          expect(annexAt(l, p.x, p.z)).toBe(a);
        }
        for (const d of a.doors) {
          expect(outside(d.outTo), `${a.kind} ${l.seed}`).toBeGreaterThanOrEqual(0);
          expect(annexAt(l, d.out.x, d.out.z)).toBeNull();
          // You come out clear of the doorway, and of anything standing there.
          for (const [door, to] of [[d.out, d.outTo], [d.in, d.inTo]]) expect(Math.hypot(door.x - to.x, door.z - to.z)).toBeGreaterThan(DOOR_REACH + 0.6);
          for (const p of l.props) expect(Math.hypot(p.x - d.outTo.x, p.z - d.outTo.z), `${a.kind} ${l.seed} ${p.kind}`).toBeGreaterThan(p.r + 0.6);
        }
        for (const p of a.packs) expect(m.clear(p.x, p.z, 0.8), `${a.kind} ${l.seed}`).toBe(true);
        for (const b of a.blocks) for (const p of [a.prize, a.window ?? a.prize, ...a.doors.map((d) => d.inTo)]) expect(Math.hypot(b.x - p.x, b.z - p.z)).toBeGreaterThan(b.r + 1);
        // Nothing of the forest shows from in there.
        expect(a.box.z0 - Math.max(...l.trails!.slice(0, 2).flat().map((p) => p.z))).toBeGreaterThan(70);
      }
    }
  });

  it('puts the mill on the brook, off the footpaths and away from every pack', () => {
    for (const l of levels) {
      const mill = l.annexes!.find((a) => a.kind === 'mill')!;
      const at = mill.doors[0].out;
      const near = (list: readonly { x: number; z: number }[]) => Math.min(...list.map((p) => Math.hypot(p.x - at.x, p.z - at.z)));
      expect(near(l.brook!)).toBeLessThan(4);
      expect(near(l.packs)).toBeGreaterThan(8);
      expect(near(l.trails!.slice(0, 2).flat())).toBeGreaterThan(5);
    }
  });

  it('lets you tiptoe through the den: the middle of its burrows is out of the snakes’ reach', () => {
    for (const l of levels) {
      const den = l.annexes!.find((a) => a.kind === 'den')!;
      expect(den.packs.every((p) => p.deep && p.kinds.length === 1 && p.kinds[0] === 'snake')).toBe(true);
      for (const r of den.rooms) for (const p of den.packs) expect(Math.hypot(p.x - r.x, p.z - r.z)).toBeGreaterThan(3.5);
      expect(den.doors).toHaveLength(2);
      expect(den.doors[0].in.z - den.doors[1].in.z).toBeGreaterThan(60);
    }
  });
});
