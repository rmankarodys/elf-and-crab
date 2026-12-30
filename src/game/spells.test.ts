import { describe, expect, it } from 'vitest';
import { Burns, Charge, chargeTime, HERO_MAGIC, MAX_LETTERS, MAX_SPELL_LEVEL, SPELLBOOK, SPELL_KEYS, SPELL_VALUES, Spellbook, manaCost, liftHeight, topLevel, wallRocks, wetFactor, rollSpell, bookLevel } from './spells';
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
    const places = (h: (typeof HERO_CLASSES)[number]) => [HERO_MAGIC[h].active, HERO_MAGIC[h].touch];
    expect(HERO_CLASSES.map(places)).toEqual((['elf', 'knight', 'mage', 'barbarian', 'beastmaster', 'gnomewarrior', 'gnomemechanic'] as const).map((h) => ({ elf: [2, 1], knight: [1, 2], mage: [4, 3], barbarian: [1, 1], beastmaster: [3, 1], gnomewarrior: [2, 1], gnomemechanic: [1, 2] })[h]));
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

  it('only the four-letter spells charge, and never slower for being raised', () => {
    for (const k of SPELL_KEYS) for (let l = 1; l <= MAX_SPELL_LEVEL; l++) {
      expect(chargeTime(k, l) > 0, k).toBe(SPELLBOOK[k].letters.length === 4);
      if (l > 1) expect(chargeTime(k, l), k).toBeLessThanOrEqual(chargeTime(k, l - 1));
    }
  });

  it('a charge takes exactly its cost, evenly, and is ready once; without mana it breaks', () => {
    for (const k of SPELL_KEYS.filter((k) => chargeTime(k, 1))) for (const l of [1, 5]) {
      let mana = 100;
      const c = new Charge(k, l);
      const spend = (m: number) => (m > mana ? false : ((mana -= m), true));
      let [t, state] = [0, 'charging'];
      while (state === 'charging' && t < 5) {
        state = c.step(1 / 60, spend);
        t += 1 / 60;
        if (state === 'charging') expect(100 - mana).toBeCloseTo((manaCost(k, l) * t) / chargeTime(k, l), 5);
      }
      expect(state).toBe('ready');
      expect(Math.abs(t - chargeTime(k, l))).toBeLessThan(0.02);
      expect(mana).toBeCloseTo(100 - manaCost(k, l), 6);
    }
    let left = 10;
    const c = new Charge('storm', 1);
    const states = Array.from({ length: 60 }, () => c.step(1 / 60, (m) => (m > left ? false : ((left -= m), true))));
    expect(states).toContain('dry');
  });

  it('artifact spells have places of their own, and are cast at the level they were copied', () => {
    const b = book('elf'); // two to type, one to touch
    b.learn('stoneSkin');
    b.learn('flash');
    b.setWorn([{ k: 'gust', l: 3 }, { k: 'haste', l: 1 }, { k: 'gust', l: 2 }]);
    expect(b.castable).toEqual(['stoneSkin', 'flash', 'gust']);
    expect([b.power('stoneSkin'), b.power('gust'), b.match('V'), b.match('C')]).toEqual([1, 3, 'stoneSkin', null]); // (an artifact's spell has no use for letters)
    expect([b.touchable, b.ahead('C')]).toEqual([['gust'], []]);
    expect(b.toggleAwake('haste')).toBe(true); // no room: the one awake makes way
    expect(b.castable).toEqual(['stoneSkin', 'flash', 'haste']);
    b.toggleActive('stoneSkin'); // a free place to type doesn't wake another
    expect(b.castable).toEqual(['flash', 'haste']);
    b.setWorn([]);
    expect(b.castable).toEqual(['flash']);
    // One that's active anyway takes no second place.
    b.setWorn([{ k: 'flash', l: 1 }, { k: 'gust', l: 1 }]);
    expect(b.castable).toEqual(['flash', 'gust']);
    expect([b.toggleAwake('flash'), b.touchable, b.match('N')]).toEqual([false, ['flash', 'gust'], 'flash']);
    const k = book('knight'); // one to type, two to touch
    k.setWorn([{ k: 'gust', l: 1 }, { k: 'haste', l: 1 }, { k: 'fireball', l: 1 }]);
    expect(k.awake).toEqual(['gust', 'haste']);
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

  it('there are six spells for each level of magic book', () => {
    for (const n of [1, 2, 3]) expect(SPELL_KEYS.filter((k) => bookLevel(k) === n)).toHaveLength(6);
  });

  it('a book offers three different spells of its level that can still grow, or what is left', () => {
    const rng = mulberry32(4);
    const m = book('mage');
    for (const n of [1, 2, 3] as const) for (let i = 0; i < 40; i++) {
      const pages = m.offer(rng, n);
      expect(new Set(pages).size).toBe(3);
      expect(pages.every((k) => bookLevel(k) === n)).toBe(true);
    }
    const k = book('knight');
    for (const s of SPELL_KEYS.slice(1)) while (k.learn(s) !== 'mastered');
    expect(k.offer(rng, 1)).toEqual(['fireEnchant']);
    expect(k.offer(rng, 2)).toEqual([]);
    k.learn('fireEnchant');
    expect(k.offer(rng, 1)).toEqual([]);
  });

  it('a book found always holds a speciality spell the hero knows, if there is one of its level', () => {
    const rng = mulberry32(6);
    const e = book('elf');
    e.learn('gust'); // air: the elf can raise it
    e.learn('flash'); // light: it can't
    const at = new Set<number>();
    for (let i = 0; i < 60; i++) {
      const pages = e.offer(rng, 1);
      expect(pages).toContain('gust');
      expect(pages).not.toContain('flash');
      at.add(pages.indexOf('gust'));
      expect(e.offer(rng, 1, true)).not.toContain('gust'); // (nor in one that's bought)
    }
    expect(at.size).toBe(3); // (not always in the same place)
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

  it('a bought book holds only spells the hero doesn’t know', () => {
    const b = new Spellbook();
    b.reset('mage');
    const rng = mulberry32(3);
    for (const n of [1, 2, 3] as const) {
      const left = () => SPELL_KEYS.filter((k) => bookLevel(k) === n && !b.level(k)).length;
      while (left()) {
        const pages = b.offer(rng, n, true);
        expect(pages.length).toBe(Math.min(3, left()));
        for (const k of pages) expect(b.level(k)).toBe(0);
        b.learn(pages[0]);
      }
      expect(b.offer(rng, n, true)).toEqual([]);
      expect(b.offer(rng, n).length).toBe(3); // (a book that was found can still raise them)
    }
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
