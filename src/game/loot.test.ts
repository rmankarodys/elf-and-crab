import { describe, expect, it } from 'vitest';
import { scaledHp } from './difficulty';
import { existsSync } from 'node:fs';
import { ELITE_HP, LOOT, PART_OF, SPELL_FINDS, chestLoot, rollLoot, spellFind, tierOf, type Drop, type Tier } from './loot';
import { PARTS, PART_KINDS } from './spoils';
import { ENEMY_KIND_LIST } from './enemyKinds';
import type { EnemyKind } from './enemies';
import { mulberry32 } from '../util/rng';
import { generateLevel } from '../world/levelgen';
import { ROOMS } from '../world/rooms';

const gold = (d: Drop[]) => d.reduce((s, x) => s + (x.kind === 'gold' ? x.amount : 0), 0);
const magic = (runs: Drop[][]) => runs.filter((d) => d.some((x) => x.kind === 'book' || x.kind === 'scroll')).length / runs.length;

describe('loot', () => {
  it('sorts monsters into tiers', () => {
    expect(tierOf({ bossName: 'The Crystal Bear', maxHp: scaledHp(450) })).toBe('guardian');
    expect(tierOf({ bossName: null, maxHp: scaledHp(ELITE_HP) + 10 })).toBe('elite');
    expect(tierOf({ bossName: null, maxHp: 30 })).toBe('normal');
  });

  it('every monster leaves its own part, but not every time; the guardians always do', () => {
    const rng = mulberry32(1);
    for (const kind of ENEMY_KIND_LIST) {
      const part = PART_OF[kind];
      if (!part) continue;
      const got = Array.from({ length: 2000 }, () => rollLoot(kind, 'normal', 2, rng).filter((d) => d.kind === 'part'));
      expect(got.every((d) => d.every((p) => p.kind === 'part' && p.part === part)), kind).toBe(true);
      expect(got.filter((d) => d.length).length / 2000, kind).toBeCloseTo(LOOT.part.normal, 1);
      expect(rollLoot(kind, 'guardian', 2, rng).some((d) => d.kind === 'part'), kind).toBe(true);
    }
    // Each has a picture, and all of them come from somebody.
    expect(new Set(Object.values(PART_OF)).size).toBe(PART_KINDS.length);
    for (const k of PART_KINDS) expect(existsSync(`public/art/items/part-${k}.webp`), k).toBe(true);
  });

  it('only orcs and goblins carry gold, now and then (and the dragon has his hoard)', () => {
    const rng = mulberry32(4);
    const share = (kind: EnemyKind) => Array.from({ length: 1000 }, () => gold(rollLoot(kind, 'normal', 4, rng))).filter((g) => g > 0).length / 1000;
    for (const kind of ['direwolf', 'spider', 'skeleton', 'ghost', 'water', 'golem'] as const) expect(share(kind), kind).toBe(0);
    for (const kind of ['orcscout', 'shieldguard', 'brawler', 'tinkerer'] as const) expect(share(kind), kind).toBeCloseTo(LOOT.goldOdds, 1);
    for (const kind of ['chieftain', 'scrapboss', 'ashking'] as const) expect(gold(rollLoot(kind, 'guardian', 5, rng))).toBeGreaterThan(0);
  });

  it('is worth about what the gold was, sold to the merchant', () => {
    const rng = mulberry32(6);
    const worth = (kind: EnemyKind, tier: Tier, level: number) => {
      let s = 0;
      for (let i = 0; i < 4000; i++) for (const d of rollLoot(kind, tier, level, rng)) s += d.kind === 'gold' ? d.amount : d.kind === 'part' ? PARTS[d.part].value : 0;
      return s / 4000;
    };
    const once = (tier: Tier, level: number) => (LOOT.gold[tier][0] + LOOT.gold[tier][1]) / 2 + LOOT.goldPerLevel[tier] * (level - 1);
    const foes: [EnemyKind, Tier, number][] = [
      ['beetle', 'normal', 1], ['direwolf', 'normal', 1], ['boar', 'normal', 1], ['bear', 'guardian', 1], ['spider', 'normal', 2], ['caveworm', 'guardian', 2], ['skeleton', 'normal', 3], ['knight', 'elite', 3], ['necromancer', 'guardian', 3],
      ['orcwarrior', 'normal', 4], ['shieldguard', 'elite', 4], ['chieftain', 'guardian', 4], ['brawler', 'normal', 5], ['water', 'normal', 5], ['scrapboss', 'guardian', 5], ['fire', 'normal', 6], ['golem', 'elite', 6], ['inferno', 'guardian', 6],
    ];
    for (const [kind, tier, level] of foes) {
      expect(worth(kind, tier, level) / once(tier, level), kind).toBeGreaterThan(0.7);
      expect(worth(kind, tier, level) / once(tier, level), kind).toBeLessThan(1.6);
    }
  });

  it('holds two spells a level, ever longer ones, and none in the last', () => {
    const said = (level: number) => (['chest', 'guardian'] as const).flatMap((from) => spellFind(level, from).map((f) => `${f.kind} ${f.book}`));
    expect([1, 2, 3, 4, 5, 6, 7].map(said)).toEqual([
      ['scroll 1', 'scroll 1'], ['scroll 1', 'book 1'], ['scroll 1', 'scroll 2'], ['scroll 2', 'book 2'], ['scroll 2', 'scroll 3'], ['scroll 3', 'book 3'], [],
    ]);
    // There's a chest to find it in.
    for (let i = 0; i < SPELL_FINDS.length; i++) for (let seed = 1; seed <= 12; seed++) expect(generateLevel({ ...ROOMS[i], flat: true }, seed * 7919).chests.length).toBeGreaterThan(0);
  });

  it('drops no other spells: not from monsters, guardians or the other chests', () => {
    const rng = mulberry32(2);
    const runs = (f: () => Drop[]) => Array.from({ length: 2000 }, f);
    for (const tier of ['normal', 'elite', 'guardian'] as const) expect(magic(runs(() => rollLoot('orcwarrior', tier, 3, rng)))).toBe(0);
    expect(magic(runs(() => chestLoot(2, rng, 150)))).toBe(0);
  });

  it('drops gear now and then (guardians always, never common), and potions', () => {
    const rng = mulberry32(5);
    const runs = (f: () => Drop[]) => Array.from({ length: 4000 }, f);
    const rate = (r: Drop[][], kind: string) => r.filter((d) => d.some((x) => x.kind === kind)).length / r.length;
    const normal = runs(() => rollLoot('beetle', 'normal', 1, rng));
    expect(rate(normal, 'item')).toBeGreaterThan(0.02);
    expect(rate(normal, 'item')).toBeLessThan(0.07);
    expect(rate(normal, 'potion')).toBeGreaterThan(0.03);
    const guardian = runs(() => rollLoot('bear', 'guardian', 2, rng));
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
