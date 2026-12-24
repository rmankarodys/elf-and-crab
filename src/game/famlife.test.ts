import { describe, expect, it } from 'vitest';
import { CARD_IDS, CARD_RANKS, FamiliarLife, Growth, HELP, LIFE, cardFace } from './famlife';
import { FAMILIAR_KINDS } from './familiars';

const life = (mode: 'little' | 'grown') => {
  const l = new FamiliarLife();
  l.mode = mode;
  l.setMax('iguana', 1, 0);
  l.restore();
  return l;
};
const run = (l: FamiliarLife, seconds: number, near = false) => {
  for (let t = 0; t < seconds; t += 0.05) {
    const r = l.update(0.05, near);
    if (r) return { how: r, at: t + 0.05 };
  }
  return null;
};

describe('the familiar’s health', () => {
  it('has a lot more of it than the hero, and more each level', () => {
    expect(life('little').max).toBe(400);
    expect(life('grown').max).toBe(250);
    const l = life('grown');
    l.setMax('iguana', 5, 0.12);
    expect(l.max).toBe(Math.round(250 * 1.2 * 1.12));
    expect(l.health).toBe(l.max);
  });

  it('takes one blow a second at most, and rests back to full', () => {
    const l = life('grown');
    expect(l.hurt(50)).toBe('hurt');
    expect(l.hurt(50)).toBe('missed');
    run(l, LIFE.grown.restAfter - 0.2);
    expect(l.health).toBe(200);
    run(l, 6);
    expect(l.health).toBe(l.max);
  });

  it('little: dizzy for a moment, then up with all its health, hero near or not', () => {
    const l = life('little');
    expect(l.hurt(9999)).toBe('down');
    const up = run(l, 10, true)!;
    expect(up.how).toBe('woke');
    expect(up.at).toBeCloseTo(4, 0);
    expect(l.health).toBe(l.max);
  });

  it('grown: the hero helps it up with half its health; alone it takes a good while', () => {
    const l = life('grown');
    l.hurt(9999);
    expect(run(l, HELP.seconds - 0.2, true)).toBeNull();
    l.update(0.05, false); // stepped away: start again
    expect(l.help).toBe(0);
    expect(run(l, 3, true)!.how).toBe('helped');
    expect(l.health).toBe(l.max / 2);
    run(l, 3);
    l.hurt(9999);
    const up = run(l, 20)!;
    expect(up.how).toBe('woke');
    expect(up.at).toBeCloseTo(15, 0);
  });
});

describe('growing', () => {
  it('offers two different cards for each level, the same two until one is taken', () => {
    const g = new Growth();
    expect(g.offered(1)).toBeNull();
    const two = g.offered(2)!;
    expect(two[0]).not.toBe(two[1]);
    expect(g.offered(2)).toBe(two);
    expect(g.take(1)).toBe(true);
    expect(g.rank(two[1])).toBe(1);
    expect(g.offered(2)).toBeNull();
    expect(g.take(0)).toBe(false);
  });

  it('has cards enough for all twelve levels', () => {
    for (let n = 0; n < 50; n++) {
      const g = new Growth();
      while (g.offered(12)) g.take(Math.random() < 0.5 ? 0 : 1);
      expect(g.taken).toBe(11);
      for (const id of CARD_IDS) expect(g.rank(id)).toBeLessThanOrEqual(CARD_RANKS);
    }
  });

  it('every card has a face for every creature', () => {
    for (const k of FAMILIAR_KINDS) for (const id of CARD_IDS) expect(cardFace(id, k).icon).toBeTruthy();
  });
});
