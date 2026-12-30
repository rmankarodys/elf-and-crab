import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { HERO_CLASSES, PLAYED } from './heroes';
import { ITEM_ART, RARITIES, itemScore, makeItem, sellPrice } from './items';
import { mulberry32 } from '../util/rng';
import { starterClothes } from './starters';

describe('The starting clothes', () => {
  it('are for the heroes who can be played, each their own', () => {
    expect(HERO_CLASSES.filter((h) => starterClothes(h).length)).toEqual([...PLAYED]);
    expect(starterClothes('elf').map((i) => i.name)).toEqual(['Trail Jerkin', 'Trail Trousers', 'Leather Belt', 'Leather Gloves', 'Soft Boots']);
    expect(starterClothes('knight').map((i) => i.name)).toEqual(['Squire’s Jerkin', 'Squire’s Trousers', 'Adventurer’s Pouch Belt', 'Padded Gloves', 'Laced Boots']);
    expect(starterClothes('barbarian').map((i) => i.name)).toEqual(['Hillfolk Vest', 'Hillfolk Trousers', 'Leather Belt', 'Cuffed Boots']);
    for (const h of PLAYED) for (const i of starterClothes(h)) expect(existsSync(`public/art/items/${i.slot}-${i.art}.webp`), i.name).toBe(true);
  });

  it('are weaker than anything found, and sell for one coin', () => {
    const rng = mulberry32(3);
    for (const h of PLAYED)
      for (const i of starterClothes(h)) {
        expect(sellPrice(i)).toBe(1);
        for (let k = 0; k < 40; k++) expect(itemScore(makeItem(rng, 'common', 1, i.slot)), i.name).toBeGreaterThan(itemScore(i));
      }
  });

  it('are never found', () => {
    for (const slot of ['armor', 'pants'] as const) {
      const { names, byRarity, unique } = ITEM_ART[slot]!;
      expect(names).toHaveLength(22);
      expect(Math.max(...RARITIES.flatMap((r) => byRarity[r]), ...unique!)).toBeLessThan(16);
    }
  });
});
