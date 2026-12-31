import { describe, expect, it } from 'vitest';
import { DOOR_SIZE, DOOR_TIMES, DOORS, doorSwing, standOff } from '../player/doors';
import { DOOR_REACH } from './annexes';
import { doorBlocks, doorPlans } from './annexDoors';
import { generateLevel } from './levelgen';
import { ROOMS } from './rooms';

const HERO = 0.5;
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe('doors of the caves and buildings', () => {
  it('shut every way in and out, can be reached, and leave room to stand on both sides', () => {
    const kinds = new Set<string>();
    ROOMS.forEach((room) => {
      for (const seed of [3, 9]) {
        const level = generateLevel(room, seed);
        const plans = doorPlans(level.annexes);
        expect(plans).toHaveLength((level.annexes ?? []).reduce((n, a) => n + a.doors.length * 2, 0));
        for (const p of plans) {
          kinds.add(p.annex.kind);
          const [at, to] = p.inside ? [p.door.in, p.door.inTo] : [p.door.out, p.door.outTo];
          const what = `${p.annex.kind} ${seed} ${p.inside ? 'inside' : 'outside'}`;
          for (const b of doorBlocks(p)) expect(dist(b, to) - b.radius - HERO, `${what}: comes out clear of it`).toBeGreaterThan(0.3);
          // Walking straight at it, he's stopped where F works.
          const stop = Math.max(...doorBlocks(p).map((b) => b.radius + HERO)) - 0.35;
          const stands = { x: p.x - Math.sin(p.yaw) * stop, z: p.z - Math.cos(p.yaw) * stop };
          expect(dist(stands, at), `${what}: within reach`).toBeLessThan(DOOR_REACH + 0.35);
          for (const leg of [0.5, 0.9]) {
            const off = standOff(p.kind, { arm: 0.64, leg });
            const [x, z] = [p.x - Math.sin(p.yaw) * off, p.z - Math.cos(p.yaw) * off];
            expect(level.map.isFloor(level.map.col(x), level.map.row(z)), `${what}: ground to open it from`).toBe(true);
          }
        }
      }
    });
    expect(kinds.size).toBe(9);
  });

  it('swing from shut to open, and are wide enough to go through when he does', () => {
    for (const kind of DOORS) {
      expect(doorSwing(kind, 'open', 0)).toBeCloseTo(0);
      expect((doorSwing(kind, 'open', 1) * 180) / Math.PI).toBeCloseTo(DOOR_SIZE[kind].open);
      expect(Math.abs(doorSwing(kind, 'open', DOOR_TIMES[kind].open.free))).toBeGreaterThan(1);
    }
  });
});
