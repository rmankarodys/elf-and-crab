import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../util/rng';
import { ITEM_ART, ITEM_SLOTS, SLOT_INFO, STAT_INFO, UNIQUE_NOUNS, WEAPON_INFO, WEAPON_TYPES, itemScore, makeItem, statCount, type Item, type ItemSlot, type Rarity, type StatKey } from './items';
import { GEAR_RULES, UNIQUE_STATS, ruleOf } from './uniques';

const NAMES = [...Object.values(ITEM_ART).flatMap((a) => (a.unique ?? []).map((n) => a.names[n - 1])), ...Object.values(UNIQUE_NOUNS).flat()];

describe('one-of-a-kind gear', () => {
  it('has three different bonuses of its own, every piece of it, and nothing else does', () => {
    expect(Object.keys(UNIQUE_STATS).sort()).toEqual([...NAMES].sort());
    expect(new Set(NAMES).size).toBe(NAMES.length);
    const plain = [...Object.values(SLOT_INFO), ...Object.values(WEAPON_INFO)].flatMap((i) => i.nouns);
    for (const [name, stats] of Object.entries(UNIQUE_STATS)) {
      expect(new Set(stats).size, name).toBe(3);
      expect(plain).not.toContain(name);
    }
  });

  it('a few have a rule of their own, each a different one, found by the thing’s name', () => {
    for (const name of Object.keys(GEAR_RULES)) expect(NAMES, name).toContain(name);
    const rules = Object.values(GEAR_RULES).map((r) => r.rule);
    expect(new Set(rules).size).toBe(rules.length);
    expect(ruleOf('Snow Boots of Vigor')?.rule).toBe('sure');
    expect(ruleOf('Soft Boots')).toBeNull();
  });

  it('two of a kind are never good at the same things', () => {
    for (const names of [...Object.values(ITEM_ART).map((a) => (a.unique ?? []).map((n) => a.names[n - 1])), ...Object.values(UNIQUE_NOUNS)])
      expect(new Set(names.map((n) => UNIQUE_STATS[n].slice(0, 2).join())).size).toBe(names.length);
  });

  it('always gives them, as many as its rarity and level allow, and no more than the best ordinary piece', () => {
    const rng = mulberry32(4);
    for (const [rarity, level] of [['common', 1], ['common', 7], ['rare', 3], ['rare', 9], ['epic', 10]] as [Rarity, number][]) {
      const seen = new Map<string, Item>();
      let best = 0;
      for (let i = 0; i < 12000; i++) {
        const slot = ITEM_SLOTS[i % ITEM_SLOTS.length] as ItemSlot;
        const it = makeItem(rng, rarity, level, slot, WEAPON_TYPES[i % WEAPON_TYPES.length]);
        const name = NAMES.find((n) => it.name.startsWith(n));
        if (!name) {
          best = Math.max(best, itemScore(it));
          continue;
        }
        expect(Object.keys(it.stats), it.name).toEqual(UNIQUE_STATS[name].slice(0, statCount(rarity, level)));
        for (const [k, v] of Object.entries(it.stats) as [StatKey, number][]) expect(v, it.name).toBeGreaterThan(STAT_INFO[k].base * 0.5);
        if (seen.has(name)) expect(it.stats).toEqual(seen.get(name)!.stats);
        seen.set(name, it);
      }
      expect(seen.size).toBe(NAMES.length);
      for (const it of seen.values()) expect(itemScore(it), it.name).toBeLessThan(best * 1.12);
    }
  });
});
