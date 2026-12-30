import { describe, expect, it } from 'vitest';
import { Adrenaline, RUSH } from './adrenaline';

describe('Adrenaline', () => {
  it('comes from a blow that lands where a roll has just begun, once a roll', () => {
    const a = new Adrenaline();
    expect(a.missed(0, 0, 2)).toBe(false); // (no roll)
    a.dodge(0, 0);
    a.tick(0.2);
    expect(a.missed(9, 0, 2)).toBe(false); // (it was never meant for him)
    expect(a.missed(1, 0, 2)).toBe(true);
    expect(a.missed(1, 0, 2)).toBe(false);
  });

  it('comes from a bolt that goes by close, but not long after the roll', () => {
    const a = new Adrenaline();
    a.dodge(0, 0);
    expect(a.passed(3, 0.5)).toBe(false);
    a.tick(RUSH.window + 0.1);
    expect(a.passed(0.6, 0.5)).toBe(false);
    a.dodge(0, 0);
    expect(a.passed(0.6, 0.5)).toBe(true);
  });

  it('is for one shot, and runs out', () => {
    const a = new Adrenaline();
    a.dodge(0, 0);
    a.missed(0, 0, 1);
    expect([a.use(), a.use()]).toEqual([true, false]);
    a.dodge(0, 0);
    a.missed(0, 0, 1);
    a.tick(RUSH.seconds);
    expect(a.use()).toBe(false);
  });

  it('is for two with the right necklace', () => {
    const a = new Adrenaline();
    a.blows = 2;
    a.dodge(0, 0);
    a.missed(0, 0, 1);
    expect([a.use(), a.use(), a.use()]).toEqual([true, true, false]);
  });
});
