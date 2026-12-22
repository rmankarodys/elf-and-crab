import { describe, expect, it } from 'vitest';
import { gripAt, reachAt } from './archer';

describe('the bow shot', () => {
  it('lets go of the string at once, takes it again at rest, and draws it back', () => {
    expect(gripAt(0)).toBe(1);
    expect(gripAt(0.05)).toBe(0);
    expect(reachAt(0.119)).toBeCloseTo(1, 2); // fingers at the string as they take it
    expect(gripAt(0.12)).toBe(1);
    expect(reachAt(0.3)).toBe(0); // full draw again before the next shot (0.36 s)
    expect(gripAt(0.3)).toBe(1);
  });
  it('ends with the string straight', () => {
    expect(gripAt(0.75)).toBe(0);
  });
});
