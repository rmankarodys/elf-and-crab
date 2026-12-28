import { afterEach, describe, expect, it } from 'vitest';
import { DIFFICULTIES, foeHaste, foeSpeed, foeWits, scaledDamage, scaledHp, setDifficulty, setFoeLevel, toughened } from './difficulty';
import { tierOf } from './loot';

afterEach(() => {
  setDifficulty('normal');
  setFoeLevel(0);
});

describe('difficulty', () => {
  it('scales enemy HP and damage to the elf: easy, normal, hard', () => {
    const at = (d: 'easy' | 'normal' | 'hard') => (setDifficulty(d), [scaledHp(100), scaledDamage(20)]);
    expect(at('normal')).toEqual([135, 26]);
    const [easy, normal, hard] = [at('easy'), at('normal'), at('hard')];
    for (const i of [0, 1]) {
      expect(easy[i]).toBeLessThan(normal[i]);
      expect(normal[i]).toBeLessThan(hard[i]);
    }
    expect(scaledDamage(0.1)).toBe(1);
  });

  it('monsters grow with every level: health, damage, armour, resistance, haste, speed and wits', () => {
    for (const d of ['easy', 'normal', 'hard'] as const) {
      setDifficulty(d);
      let last: number[] = [];
      for (let room = 0; room < 7; room++) {
        setFoeLevel(room);
        const now = [scaledHp(1000), scaledDamage(1000), toughened(0, true), toughened(0.3, false), foeHaste(), foeSpeed()];
        if (room) now.forEach((v, i) => expect(v, `${d} ${room} ${i}`).toBeGreaterThan(last[i]));
        else expect(now).toEqual([1000 * DIFFICULTIES[d].enemyHp, 1000 * DIFFICULTIES[d].enemyDamage, 0, expect.closeTo(0.3), 1, 1]);
        expect(foeWits()).toBeLessThanOrEqual(1);
        last = now;
      }
      // Never faster than a hero who walks away can bear, and never past the most anything shrugs off.
      expect(foeSpeed()).toBeLessThan(1.2);
      expect(toughened(0.79, true)).toBeLessThanOrEqual(0.8);
    }
    setDifficulty('easy');
    expect(foeWits()).toBe(0);
  });

  it('an ordinary monster stays one for its loot, however much it has grown', () => {
    setDifficulty('hard');
    setFoeLevel(6);
    expect(tierOf({ bossName: null, maxHp: scaledHp(100) })).toBe('normal');
    expect(tierOf({ bossName: null, maxHp: scaledHp(150) })).toBe('elite');
  });
});
