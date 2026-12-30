import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ENEMY_KIND_LIST } from '../game/enemyKinds';
import { GEAR_KEYS, gearCount } from '../game/gearModels';
import { MADE_OF, MATERIALS, MATERIAL_LIST } from '../game/materials';
import { RESISTS } from '../game/resists';
import { ROOMS } from '../world/rooms';
import { gear } from './entries';
import { NOTES, WHERE, type WikiMonster } from './monsterNotes';

describe('the wiki', () => {
  it('says what every piece of gear is made of, and has its picture', () => {
    for (const k of GEAR_KEYS) expect(MADE_OF[k], k).toHaveLength(gearCount(k));
    const all = gear();
    for (const e of all) {
      expect(MATERIALS[e.material], e.name).toBeDefined();
      expect(existsSync(`public/art/items/${e.picture}.webp`), e.picture).toBe(true);
    }
    for (const m of MATERIAL_LIST) expect(all.some((e) => e.material === m), m).toBe(true);
  });

  it('has every monster once, on its own level, with a reason for whatever it resists', () => {
    const kinds = ENEMY_KIND_LIST.filter((k) => !['horntotem', 'runestone', 'mark'].includes(k)) as WikiMonster[];
    expect([...WHERE.flat()].sort()).toEqual([...kinds].sort());
    WHERE.forEach((here, i) => {
      for (const k of [...Object.keys(ROOMS[i].pool), ROOMS[i].boss] as WikiMonster[]) if (!WHERE.slice(0, i).flat().includes(k)) expect(here, `${k} in ${ROOMS[i].name}`).toContain(k);
    });
    for (const k of kinds) if (Object.keys(RESISTS[k]).length) expect(NOTES[k].why, k).toBeTruthy();
  });
});
