import { describe, expect, it } from 'vitest';
import { setWalkMap, walkMap } from '../game/combat';
import { steerMove } from '../game/steer';
import { WalkMap } from '../game/walkmap';
import { generateLevel } from './levelgen';
import { fromLog, logAhead, logBlocks, type Log } from './logs';
import { ROOMS } from './rooms';
import { raised } from './storey';

const log: Log = { x: 0, z: 0, yaw: 0.4, long: 4.4, high: 0.58, birch: false };

describe('fallen trees', () => {
  const counts = new Set<number>();
  it.each([1, 5, 9, 13, 17, 21])('three to five in every wood, with a way round each (layouts from %i on)', (first) => {
    for (let seed = first; seed < first + 4; seed++) {
      const { logs, map, storey, start } = generateLevel(ROOMS[0], seed);
      counts.add(logs!.length);
      expect(logs!.length, `seed ${seed}`).toBeGreaterThanOrEqual(3);
      expect(logs!.length).toBeLessThanOrEqual(5);
      const way = map.distanceField(start.x, start.z);
      for (const l of logs!) {
        expect(map.clear(l.x, l.z, 5.9)).toBe(true);
        expect(raised(storey, l.x, l.z)).toBe(0);
        expect(way[map.row(l.z) * map.cols + map.col(l.x)]).toBeGreaterThan(0);
      }
    }
  }, 40_000);

  it('not always as many; the same on both screens; none in other levels', () => {
    expect(counts.size).toBeGreaterThan(1);
    expect(generateLevel(ROOMS[0], 7).logs).toEqual(generateLevel(ROOMS[0], 7).logs);
    for (const room of ROOMS.slice(1)) expect(generateLevel(room, 3).logs).toBeUndefined();
  }, 40_000);

  it('is before him only when he walks at it', () => {
    const [x, z] = [Math.sin(log.yaw), Math.cos(log.yaw)]; // straight across
    const p = { x: x * 1.1, z: z * 1.1 };
    expect(logAhead([log], p, -x, -z, 1.25)?.log).toBe(log);
    expect(logAhead([log], p, x, z, 1.25)).toBeNull(); // walking away
    expect(logAhead([log], p, z, -x, 1.25)).toBeNull(); // along it
    expect(logAhead([log], { x: x * 2, z: z * 2 }, -x, -z, 1.25)).toBeNull(); // too far off
  });

  it('the small go round it, from wherever they come', () => {
    const was = walkMap();
    setWalkMap(WalkMap.fromShape('square', 28));
    const blocks = logBlocks(log);
    for (const radius of [0.6, 0.8]) for (let i = -4; i <= 4; i++) {
      const at = (off: number, along: number) => ({ x: Math.sin(log.yaw) * off + Math.cos(log.yaw) * along, z: Math.cos(log.yaw) * off - Math.sin(log.yaw) * along });
      const p = at(6, i * 0.55);
      const goal = at(-6, i * 0.3);
      let near = Infinity;
      let t = 0;
      for (; t < 8 && Math.hypot(goal.x - p.x, goal.z - p.z) > 0.6; t += 1 / 60) {
        const d = Math.hypot(goal.x - p.x, goal.z - p.z);
        steerMove(p, (goal.x - p.x) / d, (goal.z - p.z) / d, 4, 1 / 60, radius, null, [], blocks, 1);
        near = Math.min(near, ...blocks.map((o) => Math.hypot(o.x - p.x, o.z - p.z) - o.radius - radius));
      }
      expect(t, `from ${i}`).toBeLessThan(6);
      expect(near).toBeGreaterThan(-0.25);
      expect(fromLog(log, p).off).toBeLessThan(0);
    }
    setWalkMap(was);
  });
});
