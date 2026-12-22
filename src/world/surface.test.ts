import { describe, expect, it } from 'vitest';
import { WalkMap } from '../game/walkmap';
import { distances } from './surface';

describe('the ground’s distance map', () => {
  const map = WalkMap.fromShape('square', 10);
  const at = (d: Float32Array, c: number, r: number) => d[r * map.cols + c];
  it('grows from the walls inward, and is zero in them', () => {
    const d = distances(map, 'wall');
    const mid = Math.floor(map.rows / 2);
    expect(at(d, 0, mid)).toBe(0);
    expect(at(d, 1, mid)).toBe(1);
    expect(at(d, 3, mid)).toBe(3);
  });
  it('grows from the floor outward', () => {
    const d = distances(map, 'floor');
    expect(at(d, 3, 3)).toBe(0);
    expect(at(d, 0, 3)).toBe(1);
  });
});
