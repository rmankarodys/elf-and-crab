import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { GEAR_KEYS, gearCode, gearCount, gearFromCode, gearModel, gearName, lookOf } from './gearModels';
import { ITEM_SLOTS, RARITIES, WEAPON_TYPES, makeItem } from './items';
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
