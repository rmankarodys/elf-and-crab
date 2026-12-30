import { describe, expect, it } from 'vitest';
import type { Circle } from './combat';
import { afterFirstHit, Arrows, ENCHANT_CHAIN, ENCHANT_FIRE, ENCHANT_FROST } from './arrows';

describe('enchanted attacks', () => {
  it('lightning leaps once, from the first foe; fire and frost take everyone hit', () => {
    expect(afterFirstHit(ENCHANT_CHAIN)).toBe(0);
    expect(afterFirstHit(ENCHANT_FIRE | ENCHANT_CHAIN)).toBe(ENCHANT_FIRE);
    expect(afterFirstHit(ENCHANT_FROST)).toBe(ENCHANT_FROST);
    expect(afterFirstHit(0)).toBe(0);
  });
});

describe('a world that answers arrows', () => {
  const shoot = (setUp: (a: Arrows) => void) => {
    const a = new Arrows();
    setUp(a);
    a.update(0, [], []);
    a.fire(0, 0, { x: 0, z: -1 });
    const struck: number[] = [];
    for (let i = 0; i < 40; i++) {
      a.update(1 / 60, [], []);
      struck.push(...a.struck);
    }
    return { a, struck };
  };

  it('strikes what hangs in its way, once, and goes no further', () => {
    const { a, struck } = shoot((a) => (a.hung = [{ i: 4, x: 0.3, z: -8, radius: 0.7 }]));
    expect(struck).toEqual([4]);
    expect(a.flying()).toHaveLength(0);
    expect(shoot((a) => (a.hung = [{ i: 4, x: 3, z: -8, radius: 0.7 }])).struck).toEqual([]);
  });

  it('catches fire over an open fire, if it wasn’t magic already', () => {
    const fires = [{ x: 0, z: -5, radius: 1 }];
    const a = new Arrows();
    a.fires = fires;
    a.fire(0, 0, { x: 0, z: -1 });
    a.fire(0, 0, { x: 0, z: -1 }, { enchant: ENCHANT_FROST });
    a.fire(0, 0, { x: 1, z: 0 });
    for (let i = 0; i < 15; i++) a.update(1 / 60, [], []);
    expect(a.snapshot().map((t) => (t[4] >> 1) & 7)).toEqual([ENCHANT_FIRE, ENCHANT_FROST, 0]);
  });

  const flight = (obstacles: Circle[], leap?: Arrows['leap']) => {
    const a = new Arrows();
    if (leap) a.leap = leap;
    a.update(0, [], []);
    a.fire(0, 0, { x: 0, z: -1 });
    const knocked: number[] = [];
    let leapt = false;
    for (let i = 0; i < 40; i++) {
      a.update(1 / 60, [], obstacles);
      knocked.push(...a.knocked.map((k) => k.prop));
      leapt ||= a.flying().some((f) => f.dirX > 0.9);
    }
    return { knocked, leapt };
  };

  it('knocks on what stands in its way, but not on a low fire or an empty tomb', () => {
    const at = { x: 0, z: -8, radius: 1, prop: 7 };
    expect(flight([at]).knocked).toEqual([7]);
    expect(flight([{ ...at, low: true }]).knocked).toEqual([]);
    expect(flight([{ ...at, vault: { high: 0.9 } }]).knocked).toEqual([]);
    expect(flight([{ ...at, vault: { high: 0.9 }, shot: true }]).knocked).toEqual([7]);
  });

  it('leaps off a crystal once, if there is somebody to go for', () => {
    const crystals = [{ x: 0, z: -8, radius: 1, prop: 7, leaps: true }, { x: 6, z: -7, radius: 1, prop: 8, leaps: true }];
    let asked = 0;
    const there = flight(crystals, (_, z) => (asked++, { x: 20, z }));
    expect(there).toEqual({ knocked: [8], leapt: true });
    expect(asked).toBe(1);
    expect(flight(crystals).knocked).toEqual([7]);
  });
});
