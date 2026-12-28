import { afterEach, describe, expect, it } from 'vitest';
import { setHills, type Hills } from '../world/hills';
import { Arrows } from './arrows';
import { setWalkMap } from './combat';
import type { Enemy } from './enemies';
import { above, letFly } from './flight';
import { WalkMap } from './walkmap';

/** Land 200 m square whose height is `y(x, z)`. */
const land = (y: (x: number, z: number) => number): Hills => {
  const [cols, rows] = [101, 101];
  const at = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) at[r * cols + c] = y(-100 + c * 2, -100 + r * 2);
  return { cols, rows, originX: -100, originZ: -100, at };
};
const foe = (x: number, z: number) => ({ x, z, radius: 0.7, alive: true, hidden: false }) as unknown as Enemy;
const open = () => setWalkMap(new WalkMap(100, 100, -100, -100, new Uint8Array(10000).fill(1)));
/** Shoots along +x from the origin; the heights it flew at (over the level's zero), and whom it hit. */
const shoot = (y: (x: number) => number, foes: Enemy[]) => {
  open();
  setHills(land((x) => y(x)));
  const arrows = new Arrows();
  arrows.update(0, foes, []);
  arrows.fire(0, 0, { x: 1, z: 0 });
  const [path, hit]: [[number, number][], Enemy[]] = [[], []];
  for (let i = 0; i < 90; i++) {
    hit.push(...arrows.update(1 / 60, foes, []).map((h) => h.slime));
    const a = arrows.snapshot()[0];
    if (a) path.push([a[1], a[5] + y(a[1])]);
  }
  return { path, hit };
};
afterEach(() => setHills(null));

describe('shots over hills and valleys', () => {
  it('fly straight across a valley, whatever the ground does below', () => {
    const y = (x: number) => -4 * Math.sin((Math.max(0, Math.min(30, x)) / 30) * Math.PI);
    const target = foe(30, 0);
    const { path, hit } = shoot(y, [target]);
    expect(hit).toEqual([target]);
    for (const [, h] of path) expect(h).toBeCloseTo(1.3, 1);
  });

  it('climb straight to a foe uphill, and down to one below', () => {
    for (const k of [0.3, -0.3]) {
      const target = foe(24, 0);
      const { path, hit } = shoot((x) => Math.max(0, x) * k, [target]);
      expect(hit).toEqual([target]);
      for (const [x, h] of path) expect(h).toBeCloseTo(1.3 + x * k, 0);
    }
  });

  it('are shot over a rise between them and their mark', () => {
    const y = (x: number) => 3 * Math.exp(-(((x - 15) / 6) ** 2));
    const target = foe(30, 0);
    const { path, hit } = shoot(y, [target]);
    expect(hit).toEqual([target]);
    for (const [x, h] of path) expect(h).toBeGreaterThan(y(x));
  });

  it('stick in a hillside when there is nobody to aim at, and pass over heads far below', () => {
    const { path } = shoot((x) => Math.max(0, Math.min(x - 28, 12)) * 0.42, []);
    expect(path[path.length - 1][0]).toBeLessThan(40);
    // (Shot at the far one: the near one, down in the pit, is well under it.)
    const y = (x: number) => (x > 4 && x < 20 ? -7 : 0);
    open();
    setHills(land((x) => y(x)));
    const far = foe(30, 0);
    const arrows = new Arrows();
    arrows.update(0, [far], []);
    arrows.fire(0, 0, { x: 1, z: 0 });
    const hit: Enemy[] = [];
    for (let i = 0; i < 90; i++) hit.push(...arrows.update(1 / 60, [foe(12, 0), far], []).map((h) => h.slime));
    expect(hit).toEqual([far]);
  });

  it('stop at a wall, but fly on where there is only open air past the edge', () => {
    const last = (openAir: boolean) => {
      setWalkMap(new WalkMap(100, 100, -100, -100, new Uint8Array(10000).map((_, i) => (i % 100 < 55 ? 1 : 0)))); // (floor up to x = 10)
      const arrows = new Arrows();
      arrows.openAir = () => openAir;
      arrows.fire(0, 0, { x: 1, z: 0 });
      let x = 0;
      for (let i = 0; i < 90; i++) {
        arrows.update(1 / 60, [], []);
        x = arrows.snapshot()[0]?.[1] ?? x;
      }
      return { x, there: arrows.snapshot().length };
    };
    expect(last(false).x).toBeLessThan(11);
    expect(last(true).x).toBeGreaterThan(40);
    expect(last(true).there).toBe(0); // (gone, not hanging there)
  });

  it('on flat land fly level', () => {
    const f = letFly(3, 4, 0, -1, 1.3, []);
    expect(above(f, 3, -30)).toBeCloseTo(1.3);
  });
});
