import { describe, expect, it } from 'vitest';
import { RACES, HEROES } from './heroes';
import { RESOURCES } from './abilities';
import { Cooldowns, KITS, SKILLS, SKILL_IDS, SKILL_VALUES, blastRadius, blinkDistance, fromTheFront, wildBloodRegen } from './skills';

describe('hero skills', () => {
  it('a kit is two actives, a passive and an ultimate, in that order, with 13 levels between them (the Mage and the Gnome Warrior: two skills and an ultimate that grows: 12, one for each hero level)', () => {
    expect(KITS.mage!.map((id) => [SKILLS[id].kind, SKILLS[id].levels.length])).toEqual([['active', 4], ['active', 4], ['ultimate', 4]]);
    expect(KITS.gnomewarrior.map((id) => [SKILLS[id].kind, SKILLS[id].levels.length])).toEqual([['active', 4], ['passive', 4], ['ultimate', 4]]);
    for (const [hero, kit] of Object.entries(KITS)) {
      if (hero === 'mage' || hero === 'gnomewarrior') continue;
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
        for (let i = 1; i < s.cooldown.length; i++) expect(s.cooldown[i]).toBeLessThan(s.cooldown[i - 1] + (s.kind === 'ultimate' ? 0.01 : 0)); // (an ultimate's may stay the same)
        expect(s.cost).toBeGreaterThan(0);
        expect(s.cost).toBeLessThanOrEqual(stamina);
      }
    }
  });

  it('has the Mechanic’s numbers', () => {
    expect(SKILL_VALUES.turret).toMatchObject({ seconds: 20, health: [60, 80, 100, 120], damage: [0.35, 0.45, 0.55, 0.6], most: [1, 1, 1, 2] });
    expect(SKILL_VALUES.steamblast).toMatchObject({ reach: [5, 5.5, 6, 7], damage: [1, 1.25, 1.5, 1.75] });
    expect(SKILL_VALUES.steamrobot).toMatchObject({ seconds: 12, health: 250, damage: 2 });
  });

  it('has the agreed numbers', () => {
    expect(SKILLS.roll.cooldown).toEqual([5, 4, 3, 2]);
    expect(SKILL_VALUES.headshot.chance).toEqual([0.03, 0.06, 0.09, 0.13]);
    expect(SKILL_VALUES.block.chance).toEqual([0.3, 0.4, 0.5, 0.65]);
    expect(SKILL_VALUES.wildblood.regen).toEqual([0.01, 0.02, 0.03, 0.05]);
    expect(SKILL_VALUES.wolfpack).toMatchObject({ wolves: [1, 2, 3, 4], health: [40, 50, 60, 70], bite: 0.25, back: 15 });
    expect(SKILL_VALUES.bear).toMatchObject({ health: [150, 200, 250, 300], damage: [1, 1.25, 1.5, 1.75], seconds: 20 });
    expect([SKILLS.bear.cooldown, SKILLS.wildroar.cooldown, SKILLS.werebear.cooldown]).toEqual([[40, 36, 32, 28], [20, 18, 16, 14], [45]]);
    expect(SKILL_VALUES.werebear).toMatchObject({ seconds: 12, damage: 2, tough: 0.4 });
    expect(SKILLS.blink.cooldown).toEqual([8, 7, 6, 5]);
    expect(SKILL_VALUES.blink.distance).toEqual([5, 6, 7, 8]);
    expect(SKILLS.reserve.cooldown).toEqual([12, 10, 8, 6]);
    expect(SKILL_VALUES.reserve).toEqual({ saves: [0, 0.15, 0.3, 0.3], holds: [1, 1, 1, 2] });
    expect([SKILLS.bagskytt, SKILLS.shieldcharge, SKILLS.rampage].map((s) => [s.cost, s.cooldown[0]])).toEqual([[3, 30], [3, 35], [3, 40]]);
  });

  it('Wild Blood heals more the lower the health, and not at all when unhurt or unlearned', () => {
    expect(wildBloodRegen(0, 1, 100)).toBe(0);
    expect(wildBloodRegen(4, 100, 100)).toBe(0);
    expect(wildBloodRegen(4, 50, 100)).toBeCloseTo(2.5);
    expect(wildBloodRegen(4, 10, 100)).toBeCloseTo(4.5);
  });

  it('Mana Blast: 1 to 2.5 damage a point, further the more mana there was', () => {
    expect(SKILL_VALUES.manablast.damage).toEqual([1, 1.5, 2, 2.5]);
    expect([25, 50, 75, 100, 125, 400].map(blastRadius)).toEqual([5, 6, 7, 8, 9, 10]);
    expect([SKILLS.manablast.cost, SKILLS.manablast.cooldown[0]]).toEqual([3, 35]);
  });

  it('a Blink stops short of walls, and never ends inside a rock', () => {
    const any = () => true;
    expect(blinkDistance(5, any, any)).toBe(5);
    expect(blinkDistance(5, (d) => d < 3.2, any)).toBe(3); // a wall 3.2 m off
    expect(blinkDistance(5, any, (d) => d < 4.4 || d > 5.6)).toBe(6); // a Rock Wall right there: just past it
    expect(blinkDistance(5, (d) => d <= 5, (d) => d < 4.4 || d > 5.6)).toBe(4);
    expect(blinkDistance(5, () => false, any)).toBe(0);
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
