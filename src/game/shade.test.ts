import { describe, expect, it } from 'vitest';
import { SHADE, Shade } from './shade';
import { FLOOR, WalkMap } from './walkmap';

const open = () => new WalkMap(50, 50, -50, -50, new Uint8Array(2500).fill(FLOOR));
const run = (s: Shade, hero: { x: number; z: number }, seconds: number) => {
  for (let t = 0; t < seconds; t += 1 / 60) s.update(1 / 60, hero, t);
};

describe('the shadow creature', () => {
  it('stands ahead of the hero, at a distance, looks, and is gone', () => {
    const s = new Shade();
    expect(s.appear({ x: 0, z: 0 }, 0, -1, open(), () => true)).toBe(true);
    run(s, { x: 0, z: 0 }, 2);
    const [x, z, , up] = s.tuple()!;
    expect(up).toBe(1);
    expect(z).toBeLessThan(-SHADE.near);
    expect(Math.hypot(x, z)).toBeGreaterThanOrEqual(SHADE.from - 0.1);
    run(s, { x: 0, z: 0 }, SHADE.stays);
    expect(s.tuple()).toBeNull();
    expect(s.seen).toBe(true);
  });

  it('goes as soon as somebody comes near, and never comes up where there’s no room', () => {
    const s = new Shade();
    s.appear({ x: 0, z: 0 }, 0, -1, open(), () => true);
    run(s, { x: 0, z: 0 }, 1.5);
    const [x, z] = s.tuple()!;
    run(s, { x: x + 2, z }, SHADE.sink + 0.1);
    expect(s.tuple()).toBeNull();
    s.reset();
    expect(s.appear({ x: 0, z: 0 }, 0, -1, open(), () => false)).toBe(false);
    expect(s.seen).toBe(false);
  });
});
