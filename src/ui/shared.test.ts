import { expect, it } from 'vitest';
import { bannerTime } from './shared';

it('a big message stays as long as it takes to read', () => {
  expect(bannerTime('The way is open!')).toBe(3);
  const long = bannerTime('A lost fox kit! Lead it home to the Hollow Oak');
  expect(long).toBeGreaterThan(4);
  expect(bannerTime('x'.repeat(300))).toBe(6);
});
