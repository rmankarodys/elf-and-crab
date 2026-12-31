import { describe, expect, it } from 'vitest';
import { grey } from './minimap';

describe('the map', () => {
  it('has a black and white version of every colour, as light as it was', () => {
    expect(grey('rgba(118, 156, 84, 0.88)')).toBe('rgba(137, 137, 137, 0.88)');
    expect(grey('rgba(206.5, 176, 120, 0.95)')).toBe('rgba(179, 179, 179, 0.95)');
  });
});
