import type { HeroClass } from './heroes';
import { ITEM_ART, newId, type Item, type ItemSlot, type Stats } from './items';

type Piece = 'armor' | 'pants' | 'belt' | 'gloves' | 'boots';

/**
 * What each hero has on as a run starts (user, 2026-12-30): the picture's number for each place. The Mage's (armor and pants 18),
 * Wildkeeper's (20), Gnome Warrior's (21) and Gnome Mechanic's (22) are drawn, and come once those heroes can wear gear.
 */
const STARTERS: Partial<Record<HeroClass, Partial<Record<Piece, number>>>> = {
  elf: { armor: 16, pants: 16, belt: 1, gloves: 1, boots: 1 },
  knight: { armor: 17, pants: 17, belt: 6, gloves: 4, boots: 4 },
  barbarian: { armor: 19, pants: 19, belt: 1, boots: 2 },
};

/** Weaker than anything found: about half of the plainest armor, and a touch from the rest. */
const GIVES: Record<Piece, Stats> = { armor: { armor: 0.02 }, pants: { armor: 0.01 }, belt: { maxHp: 3 }, gloves: { damage: 0.01 }, boots: { moveSpeed: 0.01 } };

/** The starting clothes of `hero`, new. (The merchant gives a single coin for each.) */
export function starterClothes(hero: HeroClass): Item[] {
  return (Object.entries(STARTERS[hero] ?? {}) as [Piece & ItemSlot, number][]).map(([slot, art]) => ({
    kind: 'item', id: newId(), slot, rarity: 'common', level: 1, name: ITEM_ART[slot]!.names[art - 1], stats: { ...GIVES[slot] }, value: 1, art,
  }));
}
