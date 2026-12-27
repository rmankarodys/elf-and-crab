import { describe, expect, it } from 'vitest';
import { ELITE_HP, SPELL_FINDS, chestLoot, rollLoot, spellFind, tierOf, type Drop } from './loot';
import { mulberry32 } from '../util/rng';
import { generateLevel } from '../world/levelgen';
import { ROOMS } from '../world/rooms';

const gold = (d: Drop[]) => d.reduce((s, x) => s + (x.kind === 'gold' ? x.amount : 0), 0);
const magic = (runs: Drop[][]) => runs.filter((d) => d.some((x) => x.kind === 'book' || x.kind === 'scroll')).length / runs.length;

describe('loot', () => {
  it('sorts monsters into tiers', () => {
    expect(tierOf({ bossName: 'The Crystal Bear', maxHp: 450 })).toBe('guardian');
    expect(tierOf({ bossName: null, maxHp: ELITE_HP + 10 })).toBe('elite');
    expect(tierOf({ bossName: null, maxHp: 30 })).toBe('normal');
  });

  it('always drops some gold, more from tougher foes and in later levels', () => {
    const rng = mulberry32(1);
    const avg = (tier: 'normal' | 'elite' | 'guardian', level: number) => {
      let s = 0;
      for (let i = 0; i < 500; i++) s += gold(rollLoot(tier, level, rng));
      return s / 500;
    };
    for (let i = 0; i < 100; i++) expect(gold(rollLoot('normal', 1, rng))).toBeGreaterThan(0);
    expect(avg('elite', 1)).toBeGreaterThan(avg('normal', 1) * 2);
    expect(avg('guardian', 1)).toBeGreaterThan(avg('elite', 1) * 3);
    expect(avg('normal', 5)).toBeGreaterThan(avg('normal', 1));
  });

  it('holds two spells a level, ever longer ones, and none in the last', () => {
    const said = (level: number) => (['chest', 'guardian'] as const).flatMap((from) => spellFind(level, from).map((f) => `${f.kind} ${f.book}`));
    expect([1, 2, 3, 4, 5, 6, 7].map(said)).toEqual([
      ['scroll 1', 'scroll 1'], ['scroll 1', 'book 1'], ['scroll 1', 'scroll 2'], ['scroll 2', 'book 2'], ['scroll 2', 'scroll 3'], ['scroll 3', 'book 3'], [],
    ]);
    // There's a chest to find it in.
    for (let i = 0; i < SPELL_FINDS.length; i++) for (let seed = 1; seed <= 12; seed++) expect(generateLevel(ROOMS[i], seed * 7919).chests.length).toBeGreaterThan(0);
  });

  it('drops no other spells: not from monsters, guardians or the other chests', () => {
    const rng = mulberry32(2);
    const runs = (f: () => Drop[]) => Array.from({ length: 2000 }, f);
    for (const tier of ['normal', 'elite', 'guardian'] as const) expect(magic(runs(() => rollLoot(tier, 3, rng)))).toBe(0);
    expect(magic(runs(() => chestLoot(2, rng, 150)))).toBe(0);
  });

  it('drops gear now and then (guardians always, never common), and potions', () => {
    const rng = mulberry32(5);
    const runs = (f: () => Drop[]) => Array.from({ length: 4000 }, f);
    const rate = (r: Drop[][], kind: string) => r.filter((d) => d.some((x) => x.kind === kind)).length / r.length;
    const normal = runs(() => rollLoot('normal', 1, rng));
    expect(rate(normal, 'item')).toBeGreaterThan(0.02);
    expect(rate(normal, 'item')).toBeLessThan(0.07);
    expect(rate(normal, 'potion')).toBeGreaterThan(0.03);
    const guardian = runs(() => rollLoot('guardian', 2, rng));
    expect(rate(guardian, 'item')).toBe(1);
    expect(guardian.flat().some((x) => x.kind === 'item' && x.rarity === 'common')).toBe(false);
  });

  it('pays more for chests far off the way to the guardian', () => {
    const rng = mulberry32(8);
    const value = (detour: number) => {
      let s = 0;
      for (let i = 0; i < 2000; i++)
        for (const d of chestLoot(3, rng, detour)) s += d.kind === 'gold' ? d.amount : d.kind === 'item' ? (d.rarity === 'epic' ? 150 : d.rarity === 'rare' ? 60 : 20) : 40;
      return s / 2000;
    };
    expect(value(150)).toBeGreaterThan(value(0) * 1.6);
  });
});
