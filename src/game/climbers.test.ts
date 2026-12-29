import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { interpolate, type Snapshot } from '../net/snapshot';
import { makeStorey, raised, type Storey } from '../world/storey';
import { climbAt, CLIMB_COST, climbSides, CLIMBERS } from './climbers';
import { setWalkMap, type Circle } from './combat';
import { Enemies, type Enemy, type EnemyKind } from './enemies';
import { WalkMap } from './walkmap';

/** Open ground 40 m across with a terrace over its north end (z < −4), its cliff right across: no stairs, unless `ramp`: up at the west end. */
function terrace(ramp = false): { map: WalkMap; storey: Storey } {
  const map = WalkMap.fromShape('square', 20);
  const at = new Uint8Array(map.cols * map.rows);
  for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) if (map.isFloor(c, r) && map.centre(c, r).z < -4) at[r * map.cols + c] = 1;
  const stair = { x0: -20, x1: -16, z0: -4, z1: 6, up: { x: 0, z: -1 } };
  if (ramp) for (let r = 0; r < map.rows; r++) for (let c = 0; c < map.cols; c++) {
    const p = map.centre(c, r);
    if (p.x > stair.x0 && p.x < stair.x1 && p.z > stair.z0 && p.z < stair.z1) at[r * map.cols + c] = 2;
  }
  const storey = makeStorey(map, at, ramp ? [stair] : []);
  map.storey = storey;
  setWalkMap(map);
  return { map, storey };
}
const hero = new THREE.Vector3(1, 0, -13);
function hunt(kinds: EnemyKind[], x: number, z: number) {
  const e = new Enemies();
  const pack = e.spawnPacks([{ x, z, kinds, boss: false }], []);
  for (const s of pack) e.wake(s);
  const run = (seconds: number, each?: () => void, obstacles: Circle[] = []) => {
    for (let i = 0; i < seconds * 60; i++) {
      e.update(1 / 60, hero, obstacles);
      each?.();
    }
  };
  return { e, pack, run };
}
const y = (s: Enemy) => s.tuple()[5];
afterEach(() => setWalkMap(WalkMap.fromShape('square', 60)));

describe('monsters up a cliff', () => {
  for (const kind of Object.keys(CLIMBERS) as EnemyKind[])
    it(`a ${kind} climbs up to the hero, smoothly, in the time it takes`, () => {
      const { storey } = terrace();
      const { pack: [s], run } = hunt([kind], 1, 5);
      let [on, last, most] = [0, 0, 0];
      run(9, () => {
        const high = raised(storey, s.x, s.z) + y(s);
        most = Math.max(most, Math.abs(high - last));
        last = high;
        if (s.climbing) on++;
      });
      expect(raised(storey, s.x, s.z)).toBe(storey.high);
      expect(most).toBeLessThan(0.15);
      expect(on / 60).toBeCloseTo(CLIMBERS[kind]!.time, 0);
      expect(s.climbing).toBeNull();
      expect(y(s)).toBe(0);
    });

  it('the others stay below', () => {
    const { storey } = terrace();
    for (const kind of ['direwolf', 'boar', 'skeleton', 'snake'] as const) {
      const { pack: [s], run } = hunt([kind], 1, 5);
      run(8);
      expect(raised(storey, s.x, s.z), kind).toBe(0);
    }
  });

  it('a whole swarm gets up, never two on one bit of wall', () => {
    const { storey } = terrace();
    const { pack, run } = hunt(Array<EnemyKind>(6).fill('beetle'), 1, 5);
    let close = Infinity;
    run(24, () => {
      const up = pack.filter((s) => s.climbing);
      for (const a of up) for (const b of up) if (a !== b) close = Math.min(close, Math.hypot(a.x - b.x, a.z - b.z));
    });
    expect(pack.filter((s) => raised(storey, s.x, s.z) === storey.high)).toHaveLength(6);
    expect(close).toBeGreaterThan(0.5);
  });

  it('pushed, stunned or killed on the wall it falls to the foot', () => {
    for (const how of ['push', 'stun', 'kill'] as const) {
      const { storey } = terrace();
      const { pack: [s], run } = hunt(['spider'], 1, 3);
      for (let i = 0; i < 600 && !(s.climbing && y(s) > 1.4); i++) run(1 / 60);
      expect(y(s), how).toBeGreaterThan(1.4);
      if (how === 'push') s.shove(0, 1, 2);
      else if (how === 'stun') s.stun(1.5);
      else s.hurt(1000, 0, 0);
      run(0.7);
      expect(s.climbing, how).toBeNull();
      expect(y(s), how).toBe(0);
      expect(raised(storey, s.x, s.z), how).toBe(0);
    }
  });

  it('takes a ramp that is near, and a cliff when it is not; never where something stands', () => {
    const { map } = terrace(true);
    const sides = climbSides(map, []);
    const way = map.climbField(-15, -9, sides, CLIMB_COST);
    const walk = map.distanceField(-15, -9);
    const at = (f: Int32Array, x: number, z: number) => f[map.row(z) * map.cols + map.col(x)];
    expect(at(way, -17, 7)).toBe(at(walk, -17, 7)); // (at the ramp's foot)
    expect(at(way, 15, -3)).toBeLessThan(at(walk, 15, -3));
    expect(map.climbFrom(way, 15, -3, sides, CLIMB_COST)).toEqual({ x: 0, z: -1 });
    const rock = climbSides(map, [{ x: 15, z: -5, radius: 1 }]);
    expect(rock[map.row(-3) * map.cols + map.col(15)]).toBe(0);
  });

  it('ends on the ground above, turned back to its feet', () => {
    const { storey } = terrace();
    const [from, foot] = [{ x: 0.4, z: -2.6 }, { x: 1, z: -3 }];
    expect(climbAt(storey, 0, from, foot, 0, -1)).toMatchObject({ x: 0.4, z: -2.6, y: 0, tilt: 0 });
    expect(climbAt(storey, 0.5, from, foot, 0, -1).tilt).toBe(1);
    const top = climbAt(storey, 1, from, foot, 0, -1);
    expect([top.x, top.z, top.tilt]).toEqual([1, -5, 0]);
    expect(top.y).toBeCloseTo(0);
  });

  it('on the tablet it goes over the edge without a jump', () => {
    const { storey } = terrace();
    const [from, foot] = [{ x: 1, z: -3 }, { x: 1, z: -3 }];
    const snap = (k: number) => {
      const c = climbAt(storey, k, from, foot, 0, -1);
      return { t: k, slimes: [[1, 0, c.x, c.z, c.yaw, c.y, 1, c.tilt, 4, 0, 0, 0, 0, 0]], arrows: [], globs: [], hero: { x: 0, z: 0, f: 0, s: 0, m: 0 }, fam: null, pickups: [], powers: [], ev: [] } as unknown as Snapshot;
    };
    let last = NaN;
    for (let k = 0.7; k < 0.98; k += 0.025)
      for (let t = 0; t < 1; t += 0.1) {
        const s = interpolate(snap(k), snap(k + 0.025), t).slimes[0];
        const high = raised(storey, s[2], s[3]) + s[5];
        if (!Number.isNaN(last)) expect(Math.abs(high - last), `${k} ${t}`).toBeLessThan(0.1);
        last = high;
      }
  });
});
