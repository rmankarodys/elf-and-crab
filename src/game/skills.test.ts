import { describe, expect, it } from 'vitest';
import { RACES, HEROES } from './heroes';
import { RESOURCES } from './abilities';
import { Cooldowns, KITS, SKILLS, SKILL_IDS, SKILL_VALUES, fromTheFront, wildBloodRegen } from './skills';

describe('hero skills', () => {
  it('a kit is two actives, a passive and an ultimate, in that order, with 13 levels between them', () => {
    for (const kit of Object.values(KITS)) {
      expect(kit.map((id) => SKILLS[id].kind)).toEqual(['active', 'active', 'passive', 'ultimate']);
      expect(kit.map((id) => SKILLS[id].levels.length)).toEqual([4, 4, 4, 1]);
    }
    expect(new Set(Object.values(KITS).flat()).size).toBe(SKILL_IDS.length);
  });

  it('actives have a cooldown for every level, never longer than the last, and are affordable', () => {
    for (const [hero, kit] of Object.entries(KITS)) {
      const stamina = RESOURCES.maxStamina + RACES[HEROES[hero as keyof typeof HEROES].race].stamina;
      for (const id of kit) {
        const s = SKILLS[id];
        if (s.kind === 'passive') {
          expect(s.cost).toBe(0);
          continue;
        }
        expect(s.cooldown).toHaveLength(s.levels.length);
        for (let i = 1; i < s.cooldown.length; i++) expect(s.cooldown[i]).toBeLessThan(s.cooldown[i - 1]);
        expect(s.cost).toBeGreaterThan(0);
        expect(s.cost).toBeLessThanOrEqual(stamina);
      }
    }
  });

  it('has the agreed numbers', () => {
    expect(SKILLS.roll.cooldown).toEqual([5, 4, 3, 2]);
    expect(SKILL_VALUES.headshot.chance).toEqual([0.03, 0.06, 0.09, 0.13]);
    expect(SKILL_VALUES.block.chance).toEqual([0.3, 0.4, 0.5, 0.65]);
    expect(SKILL_VALUES.wildblood.regen).toEqual([0.01, 0.02, 0.03, 0.05]);
    expect([SKILLS.bagskytt, SKILLS.shieldcharge, SKILLS.rampage].map((s) => [s.cost, s.cooldown[0]])).toEqual([[3, 30], [3, 35], [3, 40]]);
  });

  it('Wild Blood heals more the lower the health, and not at all when unhurt or unlearned', () => {
    expect(wildBloodRegen(0, 1, 100)).toBe(0);
    expect(wildBloodRegen(4, 100, 100)).toBe(0);
    expect(wildBloodRegen(4, 50, 100)).toBeCloseTo(2.5);
    expect(wildBloodRegen(4, 10, 100)).toBeCloseTo(4.5);
  });

  it('the shield only covers the front', () => {
    expect(fromTheFront(0, 0, -1)).toBe(true); // facing +z, the blow travelling −z
    expect(fromTheFront(0, 0, 1)).toBe(false); // from behind
    expect(fromTheFront(Math.PI / 2, -1, 0)).toBe(true);
  });

  it('cooldowns run down, can be cut short and cleared', () => {
    const c = new Cooldowns();
    c.start('leap', 8);
    c.tick(2);
    expect(c.of('leap')).toBeCloseTo(6);
    expect(c.share('leap')).toBeCloseTo(0.75);
    c.cut('leap', 2);
    expect(c.of('leap')).toBe(2);
    c.cut('leap', 5); // never longer
    expect(c.of('leap')).toBe(2);
    c.cut('leap');
    expect(c.of('leap')).toBe(0);
    c.start('roar', 1);
    c.tick(1);
    expect(c.of('roar')).toBe(0);
  });
});
