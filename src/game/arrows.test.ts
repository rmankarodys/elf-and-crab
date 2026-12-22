import { describe, expect, it } from 'vitest';
import { afterFirstHit, ENCHANT_CHAIN, ENCHANT_FIRE, ENCHANT_FROST } from './arrows';

describe('enchanted attacks', () => {
  it('lightning leaps once, from the first foe; fire and frost take everyone hit', () => {
    expect(afterFirstHit(ENCHANT_CHAIN)).toBe(0);
    expect(afterFirstHit(ENCHANT_FIRE | ENCHANT_CHAIN)).toBe(ENCHANT_FIRE);
    expect(afterFirstHit(ENCHANT_FROST)).toBe(ENCHANT_FROST);
    expect(afterFirstHit(0)).toBe(0);
  });
});
