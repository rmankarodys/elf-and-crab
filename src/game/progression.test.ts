import { describe, expect, it } from 'vitest';
import { MAX_LEVEL, Leveling, XP_FOR_LEVEL, levelFor, levelProgress } from './progression';
import { ULTIMATE_LEVEL } from './skills';

describe('progression', () => {
  it('climbs from level 1 to the cap of 12, each level costing more than the last', () => {
    expect(XP_FOR_LEVEL).toHaveLength(MAX_LEVEL);
    expect(levelFor(0)).toBe(1);
    expect(levelFor(XP_FOR_LEVEL[1] - 1)).toBe(1);
    expect(levelFor(XP_FOR_LEVEL[1])).toBe(2);
    expect(levelFor(1e9)).toBe(MAX_LEVEL);
    for (let l = 2; l < MAX_LEVEL; l++) expect(XP_FOR_LEVEL[l] - XP_FOR_LEVEL[l - 1]).toBeGreaterThan(XP_FOR_LEVEL[l - 1] - XP_FOR_LEVEL[l - 2]);
    expect(levelProgress(XP_FOR_LEVEL[1] + (XP_FOR_LEVEL[2] - XP_FOR_LEVEL[1]) / 2)).toBeCloseTo(0.5);
    expect(levelProgress(1e9)).toBe(1);
  });

  it('reports levels gained, and stops at the cap', () => {
    const p = new Leveling();
    expect(p.addXp(XP_FOR_LEVEL[3])).toBe(3);
    expect(p.level).toBe(4);
    expect(p.points).toBe(4); // one per level, the first included
    p.addXp(1e9);
    expect(p.level).toBe(MAX_LEVEL);
    expect(p.points).toBe(MAX_LEVEL);
    expect(p.addXp(500)).toBe(0);
  });

  it('starts with one point and no skills', () => {
    const p = new Leveling();
    expect(p.points).toBe(1);
    expect(p.canLearn('elf')).toBe(true);
    expect(p.learn('elf', 'doubleshot')).toBe(1);
    expect(p.block('elf', 'roll')).toBe('no-points');
    expect(p.canLearn('elf')).toBe(false);
    expect(p.block('knight', 'roll')).toBe('not-in-kit');
    expect(p.block('beastmaster', 'werebear')).not.toBeNull(); // (from level 8)
  });

  it('never raises the same skill twice in a row', () => {
    const p = new Leveling();
    p.addXp(XP_FOR_LEVEL[4]);
    p.learn('elf', 'roll');
    expect(p.block('elf', 'roll')).toBe('in-a-row');
    expect(p.learn('elf', 'roll')).toBeNull();
    expect(p.learn('elf', 'headshot')).toBe(1);
    expect(p.learn('elf', 'roll')).toBe(2);
  });

  it('opens the ultimate at level 8, once', () => {
    const p = new Leveling();
    p.addXp(XP_FOR_LEVEL[ULTIMATE_LEVEL - 2]);
    expect(p.level).toBe(ULTIMATE_LEVEL - 1);
    expect(p.block('knight', 'shieldcharge')).toBe('too-early');
    p.addXp(XP_FOR_LEVEL[ULTIMATE_LEVEL - 1]);
    expect(p.learn('knight', 'shieldcharge')).toBe(1);
    expect(p.block('knight', 'shieldcharge')).toBe('maxed');
  });

  it('every point can be spent, whichever is picked first', () => {
    for (const first of ['leap', 'roar', 'wildblood'] as const) {
      const p = new Leveling();
      p.addXp(1e9);
      const kit = [first, 'leap', 'roar', 'wildblood', 'rampage'] as const;
      for (let i = 0; i < MAX_LEVEL; i++) {
        const next = kit.find((id) => !p.block('barbarian', id));
        expect(next, `${first} ${i}`).toBeTruthy();
        p.learn('barbarian', next!);
      }
      expect(p.points).toBe(0);
    }
  });

  it('the Mage has a use for all 12 points, and is never stuck with one on the way', () => {
    for (const order of [['blink', 'reserve', 'manablast'], ['manablast', 'reserve', 'blink'], ['reserve', 'manablast', 'blink']] as const) {
      const p = new Leveling();
      for (let l = 1; l <= MAX_LEVEL; l++) {
        if (l > 1) p.addXp(XP_FOR_LEVEL[l - 1] - p.xp);
        const next = order.find((id) => !p.block('mage', id));
        expect(next, `${order[0]} first, level ${l}`).toBeTruthy();
        p.learn('mage', next!);
      }
      expect(p.points).toBe(0);
      expect(p.rank('manablast')).toBe(4);
    }
  });

  it('a respec gives every point back', () => {
    const p = new Leveling();
    p.addXp(XP_FOR_LEVEL[5]);
    p.learn('elf', 'roll');
    p.learn('elf', 'headshot');
    p.respec();
    expect(p.points).toBe(6);
    expect(p.rank('headshot')).toBe(0);
  });

  it('survives the trip over the network', () => {
    const p = new Leveling();
    p.addXp(4000);
    p.learn('elf', 'roll');
    p.learn('elf', 'headshot');
    const q = new Leveling();
    q.decode(p.encode());
    expect(q.level).toBe(p.level);
    expect(q.rank('headshot')).toBe(1);
    expect(q.points).toBe(p.points);
  });
});
