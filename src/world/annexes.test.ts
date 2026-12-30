import { describe, expect, it } from 'vitest';
import { raised } from './storey';
import { placeCampQuest, placeFoxQuest, placeKnightQuest } from '../game/quests';
import { ANNEX_HOMES, annexAt, DOOR_REACH, foxDoors, partAt, hasChest, MILL, TOWER, type AnnexKind } from './annexes';
import { generateLevel } from './levelgen';
import { ROOMS } from './rooms';

const wood = ROOMS[0];
const SEEDS = [1, 2, 3, 5, 42, 77, 1234, 99991, 3141592, 4000000000];
const levels = SEEDS.map((seed) => generateLevel(wood, seed));
const many = [...levels, ...Array.from({ length: 30 }, (_, i) => generateLevel(wood, 700 + i * 7919))];

describe('the Woodland’s places', () => {
  it('has all three in every level', () => {
    for (const l of levels) expect(l.annexes!.map((a) => a.kind)).toEqual(['oak', 'mill', 'den']);
  });

  it('leaves the forest where it was', () => {
    for (const seed of [1, 42]) {
      const plain = generateLevel({ ...wood, annexes: false, flat: true }, seed);
      const l = generateLevel({ ...wood, flat: true }, seed);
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

  it('lets you out of the foxes’ burrow by the mill, looking at it, away from its wolves and the footpaths', () => {
    for (const l of many) {
      const mill = l.annexes!.find((a) => a.kind === 'mill')!;
      const { out, outTo, yaw } = l.annexes!.find((a) => a.kind === 'den')!.doors[1];
      const middle = { x: mill.doors[0].out.x - MILL.door, z: mill.doors[0].out.z - MILL.d - 0.7 };
      const near = (list: readonly { x: number; z: number }[], p = out) => Math.min(...list.map((q) => Math.hypot(q.x - p.x, q.z - p.z)));
      expect(near([middle]), `${l.seed}`).toBeLessThan(25);
      expect(near([middle]) - near([middle], outTo), `${l.seed}`).toBeCloseTo(2.6);
      expect(-Math.sin(yaw!) * (middle.x - outTo.x) - Math.cos(yaw!) * (middle.z - outTo.z), `${l.seed}`).toBeGreaterThan(5);
      expect(near([...l.packs, ...mill.packs]), `${l.seed}`).toBeGreaterThan(12);
      expect(near(l.trails!.flat()), `${l.seed}`).toBeGreaterThan(2);
      expect(near(l.brook!), `${l.seed}`).toBeGreaterThan(3);
      expect(raised(l.storey, out.x, out.z)).toBe(0);
      expect(foxDoors(l)[1]).toEqual(out);
    }
  });

  it('keeps the beetles’ tree for the last third of the way', () => {
    for (const l of many) {
      const field = l.map.distanceField(l.start.x, l.start.z);
      const way = (name: string) => { const p = l.landmarks.find((q) => q.name === name)!; return field[l.map.row(p.z + 6) * l.map.cols + l.map.col(p.x)]; };
      expect(way('the Great Oak'), `${l.seed}`).toBeGreaterThan(way('the Hollow Oak'));
      expect(way('the Hollow Oak'), `${l.seed}`).toBeGreaterThan(way('the Ember Oak'));
    }
  });

  it('shows on the map only the place you are in', () => {
    const l = levels[0];
    for (const a of l.annexes!) expect(partAt(l, a.prize.x, a.prize.z)).toBe(a.box);
    const out = partAt(l, l.start.x, l.start.z);
    for (const a of l.annexes!) expect(a.box.z0).toBeGreaterThanOrEqual(out.z1);
  });

  it('has room for the mill’s tower, and floor before its ladder', () => {
    for (const l of levels) {
      const mill = l.annexes!.find((a) => a.kind === 'mill')!;
      const at = { x: mill.doors[0].out.x + TOWER.fromDoor.x, z: mill.doors[0].out.z + TOWER.fromDoor.z };
      const near = (list: readonly { x: number; z: number }[]) => Math.min(Infinity, ...list.map((p) => Math.hypot(p.x - at.x, p.z - at.z)));
      expect(l.map.clear(at.x, at.z, TOWER.half + 0.5), `${l.seed}`).toBe(true);
      expect(near(l.brook!), `${l.seed}`).toBeGreaterThan(TOWER.half + 1);
      expect(near(l.logs ?? []), `${l.seed}`).toBeGreaterThan(4);
      for (const p of l.props) expect(Math.hypot(p.x - at.x, p.z - at.z), `${l.seed} ${p.kind}`).toBeGreaterThan(p.r + TOWER.half);
      expect(l.map.clear(mill.window!.x, mill.window!.z, 0.6)).toBe(true);
      // (No bank under a corner of it: that would pull it out of shape.)
      for (const dx of [-3, 0, 3]) for (const dz of [-3, 0, 3]) expect(raised(l.storey, at.x + dx, at.z + dz), `${l.seed}`).toBe(0);
    }
  });

  it('has the mill laid out inside as it stands outside: the door to the right, the tower on the left', () => {
    for (const l of levels) {
      const mill = l.annexes!.find((a) => a.kind === 'mill')!;
      const [d, room] = [mill.doors[0], mill.rooms[0]];
      const scale = 2.75;
      expect(Math.abs(d.in.x - room.x - MILL.door * scale)).toBeLessThan(1);
      const out = { x: MILL.door + TOWER.fromDoor.x, z: MILL.d + 0.7 + TOWER.fromDoor.z };
      expect(Math.abs(mill.rooms[1].x - room.x - out.x * scale)).toBeLessThan(2);
      expect(Math.abs(mill.rooms[1].z - room.z - out.z * scale)).toBeLessThan(2);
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

describe('the Lost Mine', () => {
  const cave = ROOMS[1];
  const caves = [...SEEDS, ...Array.from({ length: 20 }, (_, i) => 500 + i * 7919)].map((seed) => generateLevel(cave, seed));
  const dist = (p: { x: number; z: number }, q: { x: number; z: number }) => Math.hypot(p.x - q.x, p.z - q.z);

  it('lies under every Crystal Cave, the same for the same seed', () => {
    for (const l of caves) expect(l.annexes?.map((a) => a.kind), `${l.seed}`).toEqual(['mine']);
    expect(generateLevel(cave, 77).annexes).toEqual(generateLevel(cave, 77).annexes);
  });

  it('is walked from its first mouth to the chest, the cart and the second mouth, and only entered by them', () => {
    for (const l of caves) {
      const m = l.map;
      const a = l.annexes![0];
      const from = (p: { x: number; z: number }) => {
        const f = m.distanceField(p.x, p.z);
        return (q: { x: number; z: number }) => f[m.row(q.z) * m.cols + m.col(q.x)];
      };
      const [outside, inside] = [from(l.start), from(a.doors[0].inTo)];
      for (const p of [...a.rooms, a.prize, ...a.quest!.path, ...a.doors.flatMap((d) => [d.in, d.inTo])]) {
        expect(inside(p), `${l.seed}`).toBeGreaterThanOrEqual(0);
        expect(outside(p), `${l.seed}`).toBe(-1);
        expect(annexAt(l, p.x, p.z)).toBe(a);
      }
      for (const p of a.packs) expect(m.clear(p.x, p.z, 0.8), `${l.seed} ${p.kinds}`).toBe(true);
      for (const p of a.quest!.path) expect(m.clear(p.x, p.z, 1.5), `${l.seed} rails`).toBe(true);
    }
  });

  it('opens in a rock face, clear of the level’s own business, and lets out further north', () => {
    for (const l of caves) {
      const m = l.map;
      const field = m.distanceField(l.start.x, l.start.z);
      const [down, up] = l.annexes![0].doors;
      expect(down.out.z - up.out.z, `${l.seed}`).toBeGreaterThan(40);
      for (const d of [down, up]) {
        expect(field[m.row(d.outTo.z) * m.cols + m.col(d.outTo.x)], `${l.seed}`).toBeGreaterThan(0);
        expect(m.isFloor(m.col(d.out.x), m.row(d.out.z) - 1), `${l.seed}`).toBe(false);
        for (const [door, to] of [[d.out, d.outTo], [d.in, d.inTo]]) expect(dist(door, to)).toBeGreaterThan(DOOR_REACH + 0.6);
        for (const p of l.props) expect(dist(p, d.outTo), `${l.seed} ${p.kind}`).toBeGreaterThan(p.r + 0.6);
        for (const c of l.chests) expect(dist(c, d.outTo), `${l.seed} chest`).toBeGreaterThan(3);
        for (const q of l.quests!) if (q.kind !== 'minecart') expect(dist(q, d.outTo), `${l.seed} ${q.kind}`).toBeGreaterThan(q.r);
      }
    }
  });
});

describe('the places of levels 3 to 7', () => {
  const dist = (p: { x: number; z: number }, q: { x: number; z: number }) => Math.hypot(p.x - q.x, p.z - q.z);
  const seeds = [...SEEDS, ...Array.from({ length: 20 }, (_, i) => 500 + i * 7919)];
  const places: [AnnexKind, string, number][] = [['catacombs', 'flame', 1], ['kitchen', 'stew', 1], ['pumps', 'pipes', 2], ['workshop', 'golem', 2], ['vault', 'plates', 1]];
  for (const [kind, quest, doors] of places)
    it(`${kind}: in every level, with its quest; walked end to end, entered only by its doors, clear of all else`, () => {
      const room = ROOMS.find((r) => r.feature === ANNEX_HOMES[kind])!;
      expect(generateLevel(room, 77).annexes).toEqual(generateLevel(room, 77).annexes);
      expect(hasChest(kind)).toBe(false);
      for (const seed of seeds) {
        const l = generateLevel(room, seed);
        const m = l.map;
        expect(l.annexes?.map((a) => a.kind), `${seed}`).toEqual([kind]);
        const a = l.annexes![0];
        expect(a.quest!.kind).toBe(quest);
        expect(l.quests).toContain(a.quest);
        expect(a.doors).toHaveLength(doors);
        const from = (p: { x: number; z: number }) => {
          const f = m.distanceField(p.x, p.z);
          return (q: { x: number; z: number }) => f[m.row(q.z) * m.cols + m.col(q.x)];
        };
        const [outside, inside] = [from(l.start), from(a.doors[0].inTo)];
        for (const p of [...a.rooms, a.prize, a.quest!, ...a.quest!.spots, ...a.quest!.path, ...a.doors.flatMap((d) => [d.in, d.inTo])]) {
          expect(inside(p), `${seed} ${JSON.stringify(p)}`).toBeGreaterThanOrEqual(0);
          expect(outside(p), `${seed}`).toBe(-1);
          expect(annexAt(l, p.x, p.z)).toBe(a);
        }
        for (const p of a.packs) expect(m.clear(p.x, p.z, 0.8), `${seed} ${p.kinds}`).toBe(true);
        const knight = placeKnightQuest(l, room, seed);
        const camp = placeCampQuest(l, room, seed);
        const others = [...(knight ? [knight.tomb, ...knight.stones] : []), ...(camp ? [...camp.cages, ...camp.horns] : []), ...l.chests];
        for (const d of a.doors) {
          expect(outside(d.outTo), `${seed}`).toBeGreaterThan(0);
          expect(m.clear(d.outTo.x, d.outTo.z, 0.8), `${seed}`).toBe(true);
          expect(m.isFloor(m.col(d.out.x), m.row(d.out.z) - 1), `${seed}`).toBe(false);
          for (const [door, to] of [[d.out, d.outTo], [d.in, d.inTo]]) expect(dist(door, to)).toBeGreaterThan(DOOR_REACH + 0.6);
          for (const p of l.props) expect(dist(p, d.outTo), `${seed} ${p.kind}`).toBeGreaterThan(p.r + 0.6);
          for (const p of others) expect(dist(p, d.outTo), `${seed}`).toBeGreaterThan(3);
          for (const q of l.quests!) if (q !== a.quest) expect(dist(q, d.outTo), `${seed} ${q.kind}`).toBeGreaterThan(q.r);
        }
        if (doors > 1) expect(a.doors[0].out.z - a.doors[1].out.z, `${seed}`).toBeGreaterThan(40);
        // (The dead in the Crypt still lie in coffins.)
        for (const i of l.ambushes) expect(l.props[i]?.kind, `${seed}`).toBe('sarcophagus');
      }
    });
});
