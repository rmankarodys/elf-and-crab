import { describe, expect, it } from 'vitest';
import { SKILL_VALUES } from './skills';
import { Turrets } from './turrets';

const V = SKILL_VALUES.turret;
const foe = (x: number, z: number, bossName: string | null = null) => ({ x, z, radius: 0.5, bossName });
const open = () => true;

describe('turrets', () => {
  it('shoot the nearest monster they can see, and go when their time is up', () => {
    const t = new Turrets();
    t.build(0, { x: 0, z: 0 }, 0);
    const shots: { x: number; z: number }[] = [];
    const ends: boolean[] = [];
    const [near, far] = [foe(5, 0), foe(0, 9)];
    for (let i = 0; i < 120; i++) t.update(1 / 60, [far, near], open, (_, d) => shots.push(d), (_, b) => ends.push(b));
    expect(shots.length).toBeGreaterThanOrEqual(3);
    expect(shots.length).toBeLessThanOrEqual(4);
    expect(shots[0].x).toBeCloseTo(1);
    const before = shots.length;
    for (let i = 0; i < 60; i++) t.update(1 / 60, [foe(V.range + 2, 0)], open, (_, d) => shots.push(d), () => {});
    expect(shots.length).toBe(before); // out of reach
    for (let i = 0; i < V.seconds * 60; i++) t.update(1 / 60, [], open, () => {}, (_, b) => ends.push(b));
    expect(t.all).toHaveLength(0);
    expect(ends).toEqual([false]);
  });

  it('two stand at the last level only; monsters near turn on them, bosses never do', () => {
    const t = new Turrets();
    for (let i = 0; i < 3; i++) t.build(2, { x: i * 3, z: 0 }, 0);
    expect(t.all).toHaveLength(1);
    t.build(3, { x: 0, z: 3 }, 0);
    expect(t.all).toHaveLength(2);
    expect(t.lure(foe(0, 4), open)).toBe(t.all[1]);
    expect(t.lure(foe(0, 4, 'Boss'), open)).toBeNull();
    expect(t.lure(foe(0, 20), open)).toBeNull();
  });

  it('break, are mended by scrap, and look the same on the tablet', () => {
    const t = new Turrets();
    const one = t.build(0, { x: 1, z: 2 }, 0.5);
    one.hurt(40);
    one.hurt(40); // too soon after the first
    expect(one.health).toBe(20);
    t.mend(0.5, 3);
    expect([one.health, one.left]).toEqual([50, V.seconds + 3]);
    const tablet = new Turrets();
    expect(tablet.show(t.tuples(), 1 / 60)).toBe(false);
    one.aim(1, null);
    expect(one.aim(0.1, foe(1, 6))).toBe(true);
    expect(tablet.show(t.tuples(), 1 / 60)).toBe(true);
    one.hurt(99);
    tablet.show(t.tuples(), 1 / 60);
    expect(tablet.all).toHaveLength(0);
  });
});
