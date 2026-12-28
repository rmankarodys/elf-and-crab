/**
 * What monsters and chests drop: a part of the monster now and then (spoils.ts), gold from orcs, goblins and chests
 * (more in later levels and from tougher foes), sometimes a piece of gear or a potion; and the two spell finds of each level. Pure rules, unit tested; Game spawns the pickups.
 */
import { scaledHp } from './difficulty';
import { rollRarity, type PotionKind, type Rarity } from './items';
import type { BookLevel } from './spells';
import type { EnemyKind } from './enemies';
import type { PartKind } from './spoils';

export type Tier = 'normal' | 'elite' | 'guardian';

/** A scroll of one spell, or a book to pick one of three from; `book`: how long its spells are (spells.ts, BookLevel). */
export type SpellFind = { kind: 'scroll'; book: BookLevel } | { kind: 'book'; book: BookLevel };
export type Drop = { kind: 'gold'; amount: number } | { kind: 'part'; part: PartKind } | SpellFind | { kind: 'item'; rarity: Rarity } | { kind: 'potion'; potion: PotionKind };

/** All the spells found in each level (user, 2026-12-27): one in the first chest that's opened, one from the guardian. The last level has none. */
export const SPELL_FINDS: readonly { chest: SpellFind; guardian: SpellFind }[] = [
  { chest: { kind: 'scroll', book: 1 }, guardian: { kind: 'scroll', book: 1 } },
  { chest: { kind: 'scroll', book: 1 }, guardian: { kind: 'book', book: 1 } },
  { chest: { kind: 'scroll', book: 1 }, guardian: { kind: 'scroll', book: 2 } },
  { chest: { kind: 'scroll', book: 2 }, guardian: { kind: 'book', book: 2 } },
  { chest: { kind: 'scroll', book: 2 }, guardian: { kind: 'scroll', book: 3 } },
  { chest: { kind: 'scroll', book: 3 }, guardian: { kind: 'book', book: 3 } },
];
/** What `from` holds for the hero in level `level` (1-based). */
export const spellFind = (level: number, from: 'chest' | 'guardian'): SpellFind[] => (SPELL_FINDS[level - 1] ? [SPELL_FINDS[level - 1][from]] : []);

/** Whose part is whose. (The Ash King guards a hoard: gold, and nobody's left to sell to.) */
export const PART_OF: Partial<Record<EnemyKind, PartKind>> = {
  beetle: 'beetle-horn', snake: 'snake-fang', direwolf: 'wolf-fang', boar: 'boar-tusk', vine: 'thorn', treant: 'heartwood', bear: 'bear-crystal', beetlequeen: 'queen-horn',
  spider: 'spider-silk', ooze: 'slime-jelly', sporecrawler: 'spore-cap', mushroom: 'spore-cap', mold: 'mold-clump', caveworm: 'worm-tooth',
  skeleton: 'old-bone', skelarcher: 'old-bone', ghost: 'ghost-dust', zombie: 'zombie-tooth', knight: 'knight-crest', necromancer: 'soul-gem',
  orcscout: 'orc-tusk', orcwarrior: 'orc-tusk', orcarcher: 'orc-tusk', shaman: 'shaman-charm', shieldguard: 'broken-shield', chieftain: 'chieftain-tusk',
  brawler: 'cog', tinkerer: 'cog', riveter: 'rivets', lobber: 'rivets', rotor: 'rotor-blade', water: 'water-pearl', scrapboss: 'golden-cog',
  fire: 'ember', wind: 'wind-feather', golem: 'golem-stone', inferno: 'inferno-heart',
};

/** Those with pockets: orcs and goblins. */
export const CARRIES_GOLD: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['orcscout', 'orcwarrior', 'orcarcher', 'shaman', 'shieldguard', 'chieftain', 'brawler', 'rotor', 'riveter', 'lobber', 'tinkerer', 'scrapboss']);

export const LOOT = {
  /** Chance of the monster's part. With what the merchant pays, it comes to about the gold they once dropped. */
  part: { normal: 0.4, elite: 0.4, guardian: 1 } as Record<Tier, number>,
  /** Chance that one who carries gold has some on them (a guardian always has, but half as much). */
  goldOdds: 0.5,
  /** Gold they carry: [min, max] at level 1, plus `perLevel` × (level − 1) on each end. */
  gold: { normal: [2, 5], elite: [8, 14], guardian: [45, 60] } as Record<Tier, [number, number]>,
  goldPerLevel: { normal: 1, elite: 3, guardian: 20 } as Record<Tier, number>,
  /** Chance of a piece of gear, and the odds of [common, rare, epic]. */
  item: { normal: 0.04, elite: 0.12, guardian: 1 } as Record<Tier, number>,
  rarity: { normal: [75, 22, 3], elite: [50, 40, 10], guardian: [0, 65, 35] } as Record<Tier, [number, number, number]>,
  /** Chance of a potion (health or mana, evenly). */
  potion: { normal: 0.06, elite: 0.12, guardian: 0.5 } as Record<Tier, number>,
  /** A chest: gold (plus per level), and a chance of gear. */
  chestGold: [30, 45] as [number, number],
  chestGoldPerLevel: 10,
  chestItem: 0.6,
  chestRarity: [40, 45, 15] as [number, number, number],
};

/** Monsters this tough (max HP, before they grow with the difficulty and the level) count as elites. */
export const ELITE_HP = 140;

export function tierOf(enemy: { bossName: string | null; maxHp: number; captain?: boolean }): Tier {
  if (enemy.bossName) return 'guardian';
  if (enemy.captain) return 'normal'; // (a bigger orc has more health, and nothing more)
  return enemy.maxHp >= scaledHp(ELITE_HP) ? 'elite' : 'normal';
}

const between = (rng: () => number, lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));

/** Loot from a kill of a `kind` on level `level` (1-based). */
export function rollLoot(kind: EnemyKind, tier: Tier, level: number, rng: () => number): Drop[] {
  const [lo, hi] = LOOT.gold[tier];
  const extra = LOOT.goldPerLevel[tier] * Math.max(0, level - 1);
  const drops: Drop[] = [];
  const part = PART_OF[kind];
  const amount = between(rng, lo + extra, hi + extra);
  if (!part) drops.push({ kind: 'gold', amount }); // (the dragon's hoard)
  else {
    if (rng() < LOOT.part[tier]) drops.push({ kind: 'part', part });
    if (CARRIES_GOLD.has(kind) && (tier === 'guardian' || rng() < LOOT.goldOdds)) drops.push({ kind: 'gold', amount: tier === 'guardian' ? Math.round(amount / 2) : amount });
  }
  if (rng() < LOOT.item[tier]) drops.push({ kind: 'item', rarity: rollRarity(rng, LOOT.rarity[tier]) });
  if (rng() < LOOT.potion[tier]) drops.push({ kind: 'potion', potion: rng() < 0.5 ? 'health' : 'mana' });
  return drops;
}

/**
 * Loot from a chest on level `level`. `detour`: how far (m) off the shortest way to the guardian
 * it lies — the further out of the way, the richer (more gold, likelier and rarer gear).
 */
export function chestLoot(level: number, rng: () => number, detour = 0): Drop[] {
  const extra = LOOT.chestGoldPerLevel * Math.max(0, level - 1);
  const far = Math.min(1, detour / 150); // 0 on the way … 1 at 150 m or more out of the way
  const gold = between(rng, LOOT.chestGold[0] + extra, LOOT.chestGold[1] + extra);
  const drops: Drop[] = [{ kind: 'gold', amount: Math.round(gold * (1 + far)) }];
  const [c, r, e] = LOOT.chestRarity;
  if (rng() < LOOT.chestItem + far * 0.4) drops.push({ kind: 'item', rarity: rollRarity(rng, [c * (1 - far), r, e * (1 + far * 2)]) });
  return drops;
}
