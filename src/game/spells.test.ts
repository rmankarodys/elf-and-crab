import { describe, expect, it } from 'vitest';
import { Burns, HERO_MAGIC, MAX_LETTERS, MAX_SPELL_LEVEL, SPELLBOOK, SPELL_KEYS, SPELL_VALUES, Spellbook, manaCost, liftHeight, topLevel, wallRocks, wetFactor, raisePrice, rollSpell } from './spells';
import { HERO_CLASSES } from './heroes';
import { mulberry32 } from '../util/rng';

const book = (hero: Parameters<Spellbook['reset']>[0]) => {
  const b = new Spellbook();
  b.reset(hero);
  return b;
};

describe('spells', () => {
  it('every hero can learn every spell, but only raises its specialities', () => {
    const raised = (h: Parameters<typeof topLevel>[0]) => SPELL_KEYS.filter((k) => topLevel(h, k) === MAX_SPELL_LEVEL);
    expect(HERO_MAGIC.mage.schools).toEqual(['fire', 'water', 'air', 'lightning', 'earth']); // light is the knight's
    expect(raised('mage')).toEqual(SPELL_KEYS.filter((k) => SPELLBOOK[k].school !== 'light'));
    expect(raised('elf')).toEqual(['iceEnchant', 'electricEnchant', 'tidalWave', 'storm', 'haste', 'overcharge', 'thunderbolt', 'gust', 'skyDrop']);
    expect(raised('barbarian')).toEqual(['fireEnchant', 'electricEnchant', 'fireball', 'meteor', 'haste', 'overcharge', 'thunderbolt', 'gust', 'skyDrop']);
    expect(raised('beastmaster')).toEqual(['iceEnchant', 'tidalWave', 'storm', 'stoneSkin', 'rockWall', 'petrify']);
    expect(raised('knight')).toEqual(['stoneSkin', 'rockWall', 'petrify', 'flash', 'healingCircle', 'secondChance']);
    for (const h of HERO_CLASSES) for (const k of SPELL_KEYS) expect(topLevel(h, k)).toBeGreaterThanOrEqual(1);
    expect(HERO_CLASSES.map((h) => HERO_MAGIC[h].active)).toEqual([2, 2, 5, 1, 3, 2, 2]);
  });

  it('every spell has its own letters and says what each level does', () => {
    expect(new Set(SPELL_KEYS.map((k) => SPELLBOOK[k].letters)).size).toBe(SPELL_KEYS.length);
    for (const k of SPELL_KEYS) {
      expect(SPELLBOOK[k].letters).toMatch(/^[ZXCVBN]+$/);
      const lines = Array.from({ length: MAX_SPELL_LEVEL }, (_, i) => SPELLBOOK[k].describe(i + 1));
      expect(new Set(lines).size).toBe(MAX_SPELL_LEVEL);
      expect(lines.join()).not.toMatch(/undefined|NaN/);
    }
    expect(MAX_LETTERS).toBe(4);
    expect(Spellbook.type('ZZZ', 'Z')).toBe('ZZZZ');
    expect(Spellbook.type('ZZZZ', 'X')).toBe('X'); // a fifth starts over
  });

  it('wet foes take more from lightning, less from fire', () => {
    expect([wetFactor('electric'), wetFactor('fire'), wetFactor('ice'), wetFactor('physical')]).toEqual([1.3, 0.7, 1, 1]);
  });

  it('Sky Drop takes foes up, holds them there and brings them down', () => {
    for (const total of [1.5, 2.5]) {
      expect(liftHeight(0, total)).toBe(0);
      expect(liftHeight(0.5, total)).toBeCloseTo(3, 5);
      expect(liftHeight(total - 0.2, total)).toBeCloseTo(3, 5);
      expect(liftHeight(total, total)).toBe(0);
    }
  });

  it('a Rock Wall stands across the aim, as wide as it says, with no gap to slip through', () => {
    for (const width of SPELL_VALUES.rockWall.width) {
      const r = wallRocks(0, 3, 0, 1, width);
      expect(r.every((c) => Math.abs(c.z - 3) < 1e-9)).toBe(true);
      const xs = r.map((c) => c.x).sort((a, b) => a - b);
      expect(xs.at(-1)! - xs[0] + 1.1).toBeCloseTo(width, 5);
      for (let i = 1; i < xs.length; i++) expect(xs[i] - xs[i - 1]).toBeLessThan(1.1);
    }
  });

  it('only the storm costs more as it grows', () => {
    expect([1, 2, 3, 4, 5].map((l) => manaCost('storm', l))).toEqual([50, 55, 60, 65, 70]);
    expect(manaCost('meteor', 5)).toBe(40);
  });

  it('water magic turns to ice as it grows', () => {
    for (const k of ['tidalWave', 'storm'] as const) {
      expect(SPELLBOOK[k].describe(1)).not.toMatch(/slows|freezes/);
      expect(SPELLBOOK[k].describe(3)).toMatch(/slows/);
      expect(SPELLBOOK[k].describe(5)).toMatch(/slows .*freezes/);
    }
  });

  it('learns, levels up to 5, then no further', () => {
    const b = book('elf');
    expect(b.learn('iceEnchant')).toBe('learned');
    for (let i = 2; i <= MAX_SPELL_LEVEL; i++) expect(b.learn('iceEnchant')).toBe('raised');
    expect(b.learn('iceEnchant')).toBe('mastered');
    expect(b.level('iceEnchant')).toBe(5);
    // Not an archer's school: learned, but never raised.
    expect(b.learn('meteor')).toBe('learned');
    expect(b.learn('meteor')).toBe('mastered');
    expect(b.level('meteor')).toBe(1);
    expect(b.learnable).toEqual(['fireEnchant', 'electricEnchant', 'fireball', 'tidalWave', 'storm', 'haste', 'overcharge', 'thunderbolt', 'gust', 'skyDrop', 'stoneSkin', 'rockWall', 'petrify', 'flash', 'healingCircle', 'secondChance']);
  });

  it('keeps to the active limit, and swaps', () => {
    const b = book('barbarian');
    b.learn('fireEnchant');
    b.learn('meteor');
    expect(b.known).toEqual(['fireEnchant', 'meteor']);
    expect(b.active).toEqual(['fireEnchant']);
    expect(b.toggleActive('meteor')).toBe(false); // no room
    expect(b.match('ZZZZ')).toBeNull();
    b.toggleActive('fireEnchant');
    expect(b.toggleActive('meteor')).toBe(true);
    expect(b.match('ZZZZ')).toBe('meteor');
    expect(b.toggleActive('fireball')).toBe(false); // not known
    expect(b.swap('meteor', 'fireball')).toBe(false);
    expect(b.swap('meteor', 'fireEnchant')).toBe(true);
    expect(b.active).toEqual(['fireEnchant']);
  });

  it('reads letters: a match, and what they could still become', () => {
    const b = book('mage');
    expect(b.known).toEqual(['fireball']);
    b.learn('meteor');
    b.learn('fireEnchant');
    expect(b.match('Z')).toBe('fireEnchant');
    expect(b.match('ZZ')).toBe('fireball');
    expect(b.match('ZZZ')).toBeNull();
    expect(b.ahead('ZZ')).toEqual(['meteor']);
    expect(b.match('X')).toBeNull();
    expect(b.ahead('X')).toEqual([]);
  });

  it('a book offers three different spells that can still grow, or what is left', () => {
    const rng = mulberry32(4);
    const m = book('mage');
    for (let i = 0; i < 40; i++) expect(new Set(m.offer(rng)).size).toBe(3);
    const k = book('knight');
    expect(k.offer(rng)).toHaveLength(3);
    for (const s of SPELL_KEYS.slice(1)) while (k.learn(s) !== 'mastered');
    expect(k.offer(rng)).toEqual(['fireEnchant']);
    k.learn('fireEnchant');
    expect(k.offer(rng)).toEqual([]);
  });
});

describe('how rare a spell is', () => {
  it('the more letters, the seldomer it turns up', () => {
    const rng = mulberry32(9);
    const n = { fireEnchant: 0, fireball: 0, meteor: 0 };
    for (let i = 0; i < 7000; i++) n[rollSpell(rng, ['fireEnchant', 'fireball', 'meteor']) as keyof typeof n]++;
    expect(n.fireEnchant / 4000).toBeCloseTo(1, 1);
    expect(n.fireball / 2000).toBeCloseTo(1, 1);
    expect(n.meteor / 1000).toBeCloseTo(1, 0);
  });

  it('raising costs more with every level and letter', () => {
    expect([1, 2, 3, 4].map((l) => raisePrice('fireEnchant', l))).toEqual([100, 150, 200, 250]);
    expect(raisePrice('fireball', 1)).toBe(120);
    expect(raisePrice('meteor', 4)).toBe(400);
  });
});

describe('burning', () => {
  const run = (b: Burns<string>, seconds: number) => {
    let n = 0;
    for (let i = 0; i < Math.round(seconds * 60); i++) n += b.tick(1 / 60, () => true).length;
    return n;
  };

  it('ticks once a second for as long as it lasts', () => {
    for (const s of [1, 3, 5]) {
      const b = new Burns<string>();
      b.light('a', s, 3);
      expect(run(b, 10)).toBe(s);
      expect(b.foes).toEqual([]);
    }
  });

  it('starts over instead of adding up, and quick hits do not hold it back', () => {
    const b = new Burns<string>();
    let n = 0;
    for (let i = 0; i < 12; i++) {
      b.light('a', 2, 3);
      n += run(b, 0.25);
    }
    expect(n).toBe(3); // three seconds of hits: a tick each
    expect(run(b, 5)).toBeLessThanOrEqual(2);
  });

  it('goes out with its foe', () => {
    const b = new Burns<string>();
    b.light('a', 5, 3);
    expect(b.tick(1, () => false)).toEqual([]);
    expect(b.foes).toEqual([]);
  });
});
