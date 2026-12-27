import { describe, expect, it } from 'vitest';
import { ANNEX_ICONS } from './world/annexes';
import { FAMILIARS, SPELLS } from './game/familiars';
import { HEROES } from './game/heroes';
import { POWER_UPS } from './game/powerups';
import { PINGS, ULTIMATES } from './game/teamplay';
import { SCHOOLS, SPELLBOOK } from './game/spells';
import { SKILLS } from './game/skills';
import { QUESTS } from './quests';
import { ICON_NAMES } from './iconNames';
import { ico, iconIndex } from './icons';

describe('the painted icons', () => {
  it('each has its own character', () => {
    ICON_NAMES.forEach((n, i) => expect(iconIndex(ico(n))).toBe(i));
    expect(iconIndex('🔥')).toBe(-1);
  });

  it('every skill, spell, school, power-up, signal, hero, quest and place has one, and no two share', () => {
    expect(Object.keys(FAMILIARS)).toHaveLength(5);
    const all = [SKILLS, SPELLBOOK, SCHOOLS, SPELLS, ULTIMATES, POWER_UPS, PINGS, HEROES, QUESTS].flatMap((o) => Object.values(o as Record<string, { icon: string }>).map((x) => x.icon)).concat(Object.values(ANNEX_ICONS));
    for (const ch of all) expect(iconIndex(ch)).toBeGreaterThanOrEqual(0);
    expect(new Set(all).size).toBe(all.length);
  });
});
