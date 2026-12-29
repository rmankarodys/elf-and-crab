import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GEAR_KEYS, gearCode, gearCount, gearFromCode, gearModel, gearName, lookOf, pictureOf, wornShapes, byTier, tiered, type GearKey } from './gearModels';
import { ITEM_ART, ITEM_SLOTS, RARITIES, UNIQUE_NOUNS, WEAPON_TYPES, makeItem, type ItemSlot, type Rarity } from './items';
import { mulberry32 } from '../util/rng';

describe('gear models', () => {
  it('every piece has a sound model, about its size', () => {
    for (const key of GEAR_KEYS)
      for (let n = 1; n <= gearCount(key); n++) {
        const g = gearModel({ key, n }, 'epic');
        const size = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
        expect(Math.max(size.x, size.y, size.z), `${key} ${n}`).toBeGreaterThan(0.6);
        expect(Math.max(size.x, size.y, size.z), `${key} ${n}`).toBeLessThan(2.4);
      }
  });

  it('every piece has a picture of its own model in the bag', () => {
    for (const key of GEAR_KEYS)
      for (const rarity of RARITIES)
        for (let n = 1; n <= gearCount(key); n++) {
          const weapon = WEAPON_TYPES.find((w) => w === key);
          const art = ITEM_ART[key] ? { art: n } : {};
          const picture = pictureOf({ slot: weapon ? 'weapon' : (key as ItemSlot), weapon, rarity, name: `${gearName({ key, n })} of Haste`, ...art });
          expect(picture).toBe(`${key}-${n}${tiered({ key, n }) ? `-${rarity}` : ''}`);
          expect(existsSync(`public/art/items/${picture}.webp`), picture).toBe(true);
        }
  });

  it('each rarity of a thing has a shape of its own', () => {
    const points = (key: GearKey, n: number, rarity: Rarity) => {
      const { paint, glow } = wornShapes({ key, n }, rarity);
      return [paint, glow].map((g) => g?.getAttribute('position').count ?? 0).join();
    };
    for (const key of GEAR_KEYS.filter(byTier))
      for (let n = 1; n <= gearCount(key); n++)
        if (tiered({ key, n }) && gearName({ key, n }) !== 'Lantern Charm') expect(new Set(RARITIES.map((r) => points(key, n, r))).size, `${key} ${n}`).toBe(3);
  });

  it('now and then a find is one of a kind, and everything one of a kind can be found', () => {
    const rng = mulberry32(9);
    for (const [slot, { unique }] of Object.entries(ITEM_ART)) {
      if (!unique) continue;
      const weapon = WEAPON_TYPES.find((w) => w === slot);
      const found = Array.from({ length: 600 }, () => makeItem(rng, 'common', 1, weapon ? 'weapon' : (slot as ItemSlot), weapon).art!).filter((n) => unique.includes(n));
      expect(new Set(found).size, slot).toBe(unique.length);
      expect(found.length / 600, slot).toBeGreaterThan(0.08);
      expect(found.length / 600, slot).toBeLessThan(0.22);
    }
    for (const [key, names] of Object.entries(UNIQUE_NOUNS)) {
      const weapon = WEAPON_TYPES.find((w) => w === key);
      const found = Array.from({ length: 600 }, () => makeItem(rng, 'common', 1, weapon ? 'weapon' : (key as ItemSlot), weapon).name).filter((n) => names.includes(n));
      expect(new Set(found).size, key).toBe(names.length);
      expect(found.length / 600, key).toBeLessThan(0.22);
    }
  });

  it('what drops is what the tablet shows', () => {
    const rng = mulberry32(5);
    for (const slot of ITEM_SLOTS)
      for (const rarity of RARITIES)
        for (const w of slot === 'weapon' ? WEAPON_TYPES : [undefined])
          for (let i = 0; i < 12; i++) {
            const it = makeItem(rng, rarity, 3, slot, w);
            const look = lookOf(it);
            expect(it.name.startsWith(gearName(look)), it.name).toBe(true);
            expect(gearFromCode(gearCode(look))).toEqual(look);
          }
    expect(gearName(lookOf({ slot: 'charm', name: 'Lantern Charm' }))).toBe('Lantern Charm');
    expect(gearFromCode(0)).toBeNull();
  });
});
