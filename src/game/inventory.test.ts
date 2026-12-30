import { UNIQUE_STATS } from './uniques';
import { describe, expect, it } from 'vitest';
import { BAG_SIZE, BUYBACK, Inventory, isMagic, makeStock } from './inventory';
import { SPELL_KEYS, bookLevel, type SpellKey } from './spells';
import { ITEM_SLOTS, ITEM_ART, spellLetters, isJewel, STACK, countOf, itemScore, GEAR_LEVELS, MAX_GEAR_LEVEL, SLOT_INFO, artifact, artifactLevel, gearLevel, statCount, STAT_INFO, makeItem, makePotion, rollRarity, sellPrice, statLines, totalStats, type StatKey } from './items';
import { PARTS } from './spoils';
import { mulberry32 } from '../util/rng';

describe('items', () => {
  it('rolls stats that fit the slot, more and bigger for rarer items and later levels', () => {
    const rng = mulberry32(4);
    for (let i = 0; i < 300; i++) {
      const slot = ITEM_SLOTS[i % ITEM_SLOTS.length];
      const rarity = (['common', 'rare', 'epic'] as const)[i % 3];
      const it = makeItem(rng, rarity, 1 + (i % 7), slot);
      const keys = Object.keys(it.stats) as StatKey[];
      const unique = Object.keys(UNIQUE_STATS).some((n) => it.name.startsWith(n)); // (has its own: uniques.test.ts)
      expect(it.slot).toBe(slot);
      expect(keys.length).toBe(Math.min(statCount(rarity, 1 + (i % 7)), SLOT_INFO[slot].stats.length));
      for (const k of keys) {
        if (!unique) expect(SLOT_INFO[slot].stats).toContain(k);
        expect(it.stats[k]).toBeGreaterThan(0);
      }
      expect(it.name.length).toBeGreaterThan(3);
      expect(statLines(it.stats)).toHaveLength(keys.length);
    }
    const avg = (rarity: 'common' | 'epic', level: number) => {
      let s = 0;
      for (let i = 0; i < 200; i++) s += makeItem(rng, rarity, level, 'weapon').stats.damage ?? 0;
      return s / 200;
    };
    expect(avg('epic', 1)).toBeGreaterThan(avg('common', 1) * 1.5);
    expect(avg('common', 6)).toBeGreaterThan(avg('common', 1));
  });

  it('comes in three groups: gear of the last levels beats any of the first two, whatever its rarity', () => {
    const rng = mulberry32(9);
    expect(GEAR_LEVELS).toHaveLength(7);
    const group = (room: number) => (GEAR_LEVELS[room][1] <= 3 ? 'A' : GEAR_LEVELS[room][1] <= 6 && GEAR_LEVELS[room][0] >= 4 ? 'B' : GEAR_LEVELS[room][0] >= 7 ? 'C' : '?');
    expect(GEAR_LEVELS.map((_, i) => group(i)).join('')).toBe('AABBCCC');
    for (let room = 0; room < 7; room++) for (let i = 0; i < 40; i++) {
      const l = gearLevel(room, rng);
      expect(l).toBeGreaterThanOrEqual(GEAR_LEVELS[room][0]);
      expect(l).toBeLessThanOrEqual(GEAR_LEVELS[room][1]);
    }
    // (Slots with big enough numbers for rounding not to blur it.)
    const score = (r: 'common' | 'epic', level: number) => Array.from({ length: 200 }, () => itemScore(makeItem(rng, r, level, 'helmet')));
    expect(Math.min(...score('common', 7))).toBeGreaterThan(Math.max(...score('epic', 3)) * 0.95);
  });

  it('a quest’s artifact is one level better than anything else there, up to ten', () => {
    for (let room = 0; room < 7; room++) expect(artifactLevel(room)).toBe(Math.min(MAX_GEAR_LEVEL, GEAR_LEVELS[room][1] + 1));
    const at = (level: number) => artifact({ slot: 'ring', rarity: 'rare', name: 'Test', stats: { crit: 0.08, attackSpeed: 0.04 } }, level);
    expect(Object.keys(at(4).stats)).toEqual(['crit', 'attackSpeed']);
    expect(itemScore(at(10))).toBeGreaterThan(itemScore(at(4)) * 1.8);
  });

  it('adds up worn stats, capped', () => {
    const rng = mulberry32(1);
    const bows = Array.from({ length: 60 }, () => makeItem(rng, 'epic', 7, 'ring'));
    const t = totalStats(bows);
    for (const k of Object.keys(STAT_INFO) as StatKey[]) expect(t[k]).toBeLessThanOrEqual(STAT_INFO[k].cap);
    expect(totalStats([null, null]).damage).toBe(0);
  });

  it('rolls rarities by the odds', () => {
    const rng = mulberry32(2);
    const n = { common: 0, rare: 0, epic: 0 };
    for (let i = 0; i < 3000; i++) n[rollRarity(rng, [70, 25, 5])]++;
    expect(n.common).toBeGreaterThan(n.rare);
    expect(n.rare).toBeGreaterThan(n.epic);
    expect(n.epic).toBeGreaterThan(50);
  });
});

describe('inventory', () => {
  it('equips from the bag, swapping what was worn back into that bag slot', () => {
    const inv = new Inventory();
    const rng = mulberry32(3);
    const a = makeItem(rng, 'common', 1, 'weapon');
    const b = makeItem(rng, 'rare', 1, 'weapon');
    inv.add(a);
    inv.add(b);
    expect(inv.apply({ op: 'equip', i: 0 }, null)).not.toBeNull();
    expect(inv.gear.weapon).toBe(a);
    expect(inv.bag[0]).toBeNull();
    inv.apply({ op: 'equip', i: 1 }, null);
    expect(inv.gear.weapon).toBe(b);
    expect(inv.bag[1]).toBe(a);
    expect(inv.heroStats().damage).toBe(b.stats.damage ?? 0);
  });

  it('puts familiar gear on the familiar', () => {
    const inv = new Inventory();
    const collar = makeItem(mulberry32(5), 'epic', 3, 'collar');
    inv.add(collar);
    inv.apply({ op: 'equip', i: 0 }, null);
    expect(inv.gear.collar).toBe(collar);
    expect(inv.familiarStats().famPower + inv.familiarStats().famSpeed + inv.familiarStats().famCooldown).toBeGreaterThan(0);
    expect(inv.heroStats().damage).toBe(0);
  });

  it('unequips into the bag, drinks potions, drops, refuses nonsense', () => {
    const inv = new Inventory();
    const ring = makeItem(mulberry32(6), 'common', 1, 'ring');
    inv.add(ring);
    inv.apply({ op: 'equip', i: 0 }, null);
    inv.apply({ op: 'unequip', slot: 'ring' }, null);
    expect(inv.gear.ring).toBeNull();
    expect(inv.bag[0]).toBe(ring);
    inv.add(makePotion('health'));
    const r = inv.apply({ op: 'use', i: 1 }, null);
    expect(r?.used?.kind).toBe('potion');
    expect(inv.bag[1]).toBeNull();
    expect(inv.apply({ op: 'use', i: 0 }, null)).toBeNull(); // not a potion
    expect(inv.apply({ op: 'equip', i: 5 }, null)).toBeNull(); // empty
    inv.apply({ op: 'drop', i: 0 }, null);
    expect(inv.bag.every((e) => e === null)).toBe(true);
  });

  it('moves things round the bag, and takes gear off into a chosen slot', () => {
    const inv = new Inventory();
    const rng = mulberry32(11);
    const bow = makeItem(rng, 'rare', 1, 'weapon');
    const bow2 = makeItem(rng, 'common', 1, 'weapon');
    inv.add(bow);
    inv.add(makePotion('health'));
    expect(inv.apply({ op: 'move', i: 0, j: 9 }, null)).not.toBeNull();
    expect(inv.bag[9]).toBe(bow);
    expect(inv.bag[0]).toBeNull();
    expect(inv.apply({ op: 'move', i: 0, j: 3 }, null)).toBeNull(); // nothing there
    inv.apply({ op: 'equip', i: 9 }, null);
    inv.apply({ op: 'unequip', slot: 'weapon', to: 5 }, null);
    expect(inv.bag[5]).toBe(bow);
    inv.add(bow2);
    inv.apply({ op: 'equip', i: 5 }, null); // the rare bow on again
    const at = inv.bag.indexOf(bow2);
    inv.apply({ op: 'unequip', slot: 'weapon', to: at }, null); // dropped onto the other bow: swap
    expect(inv.gear.weapon).toBe(bow2);
    expect(inv.bag[at]).toBe(bow);
  });

  it('wears two rings, a helmet, gloves and an off-hand weapon', () => {
    const inv = new Inventory();
    const rng = mulberry32(21);
    const [r1, r2, r3] = [0, 1, 2].map(() => makeItem(rng, 'common', 1, 'ring'));
    for (const it of [r1, r2, r3, makeItem(rng, 'rare', 1, 'helmet'), makeItem(rng, 'rare', 1, 'gloves'), makeItem(rng, 'rare', 1, 'offhand')]) inv.add(it);
    inv.apply({ op: 'equip', i: 0 }, null);
    inv.apply({ op: 'equip', i: 1 }, null);
    expect(inv.gear.ring).toBe(r1);
    expect(inv.gear.ring2).toBe(r2); // the second ring goes on the free finger
    inv.apply({ op: 'equip', i: 2, to: 'ring2' }, null);
    expect(inv.gear.ring2).toBe(r3);
    expect(inv.bag[2]).toBe(r2);
    expect(inv.apply({ op: 'equip', i: 3, to: 'boots' }, null)).toBeNull(); // a helmet isn't boots
    for (const i of [3, 4, 5]) inv.apply({ op: 'equip', i }, null);
    expect(inv.gear.helmet && inv.gear.gloves && inv.gear.offhand).toBeTruthy();
  });

  it('sorts the bag: gear by kind, the best first, potions last, gaps at the end', () => {
    const inv = new Inventory();
    const rng = mulberry32(31);
    inv.add(makePotion('mana'));
    inv.add(makeItem(rng, 'common', 1, 'boots'));
    inv.add(makePotion('health'));
    inv.add(makeItem(rng, 'common', 1, 'weapon'));
    inv.add(makeItem(rng, 'epic', 1, 'weapon'));
    inv.apply({ op: 'drop', i: 1 }, null);
    inv.add(makeItem(rng, 'rare', 1, 'boots'));
    inv.apply({ op: 'sort' }, null);
    const order = inv.bag.map((e) => (e ? (e.kind === 'item' ? `${e.rarity} ${e.slot}` : e.potion) : '-'));
    expect(order.slice(0, 5)).toEqual(['epic weapon', 'common weapon', 'rare boots', 'health', 'mana']);
    expect(order.slice(5).every((x) => x === '-')).toBe(true);
  });

  it('scores gear: rarer and later is better', () => {
    const rng = mulberry32(32);
    let epic = 0;
    let common = 0;
    for (let i = 0; i < 100; i++) {
      epic += itemScore(makeItem(rng, 'epic', 3, 'weapon'));
      common += itemScore(makeItem(rng, 'common', 3, 'weapon'));
    }
    expect(epic).toBeGreaterThan(common * 2);
    expect(itemScore(null)).toBe(0);
  });

  it('holds 16 things; a full bag takes no more', () => {
    const inv = new Inventory();
    const rng = mulberry32(41);
    for (let i = 0; i < BAG_SIZE; i++) expect(inv.add(makeItem(rng, 'common', 1))).toBe(true);
    expect(inv.full).toBe(true);
    expect(inv.add(makeItem(rng, 'common', 1))).toBe(false);
    expect(inv.add(makePotion('mana'))).toBe(false);
  });

  it('ten potions of a kind share a square', () => {
    const inv = new Inventory();
    const n = () => inv.bag.map((e) => (e ? countOf(e) : 0)).filter(Boolean);
    for (let i = 0; i < 12; i++) inv.add(makePotion('health'));
    inv.add(makePotion('mana', 3));
    expect(n()).toEqual([10, 2, 3]);
    inv.apply({ op: 'use', i: 0 }, null);
    expect(n()).toEqual([9, 2, 3]);
    inv.apply({ op: 'move', i: 1, j: 0 }, null); // onto its own kind: as many as go in
    expect(n()).toEqual([10, 1, 3]);
    inv.apply({ op: 'move', i: 2, j: 1 }, null); // onto the other kind: they change places
    expect(n()).toEqual([10, 3, 1]);
    inv.apply({ op: 'use', i: 0 }, null);
    inv.apply({ op: 'sort' }, null);
    expect(n()).toEqual([10, 3]);
    // A full bag still takes a potion where its stack has room, and all of them or none.
    while (!inv.full) inv.add(makeItem(mulberry32(3), 'common', 1));
    expect(inv.add(makePotion('health'))).toBe(false);
    expect(inv.add(makePotion('mana', 8))).toBe(false);
    expect(inv.add(makePotion('mana', 7))).toBe(true);
    expect(inv.room(makePotion('mana'))).toBe(0);
  });

  it('the merchant shows twelve things: magic, potions, one weapon of each type and gear', () => {
    for (const spells of [[], ['iceEnchant', 'electricEnchant'] as const]) {
      const stock = makeStock(2, mulberry32(8), spells);
      expect(stock).toHaveLength(12);
      expect(stock.filter((s) => s.what.kind === 'book' || s.what.kind === 'scroll')).toHaveLength(spells.length ? 2 : 0);
      expect(stock.filter((s) => s.what.kind === 'potion').map((s) => countOf(s.what))).toEqual([STACK, STACK]);
      const gear = stock.flatMap((s) => (s.what.kind === 'item' ? [s.what] : []));
      expect(new Set(gear.flatMap((e) => e.weapon ?? [])).size).toBe(4);
      const worn = gear.filter((e) => !e.weapon).map((e) => e.slot);
      expect(new Set(worn).size).toBe(worn.length); // no kind twice
    }
  });

  it('buys and sells only at the merchant, within the purse', () => {
    const inv = new Inventory();
    const stock = makeStock(2, mulberry32(8));
    expect(inv.apply({ op: 'buy', i: 0 }, stock)).toBeNull(); // no gold
    inv.addGold(1000);
    const before = inv.gold;
    expect(inv.apply({ op: 'buy', i: 0 }, stock)?.bought).toBe(stock[0].what);
    expect(inv.gold).toBe(before - stock[0].price);
    expect(inv.apply({ op: 'buy', i: 0 }, stock)).toBeNull(); // sold out
    expect(inv.apply({ op: 'sell', i: 0 }, null)).toBeNull(); // no merchant here
    const worth = sellPrice(inv.bag[0]!);
    inv.apply({ op: 'sell', i: 0 }, stock);
    expect(inv.gold).toBe(before - stock[0].price + worth);
  });

  it('potions are bought one or more at a time, till he has no more', () => {
    const inv = new Inventory();
    const stock = makeStock(1, mulberry32(8));
    const i = stock.findIndex((s) => s.what.kind === 'potion');
    inv.addGold(stock[i].price * STACK);
    expect(inv.apply({ op: 'buy', i, n: 11 }, stock)).toBeNull();
    inv.apply({ op: 'buy', i }, stock);
    inv.apply({ op: 'buy', i, n: 4 }, stock);
    expect([countOf(inv.bag[0]!), countOf(stock[i].what), stock[i].sold]).toEqual([5, 5, false]);
    inv.apply({ op: 'buy', i, n: 5 }, stock);
    expect([countOf(inv.bag[0]!), stock[i].sold, inv.gold]).toEqual([10, true, 0]);
  });

  it('buy and equip: on at once, and what was worn goes in the bag, if it fits', () => {
    const inv = new Inventory();
    const rng = mulberry32(12);
    const ware = () => ({ what: makeItem(rng, 'rare', 1, 'helmet'), price: 10, sold: false });
    const stock = [ware(), ware(), ware()];
    inv.addGold(100);
    expect(inv.apply({ op: 'buy', i: 0, wear: 'boots' }, stock)).toBeNull();
    inv.apply({ op: 'buy', i: 0, wear: 'helmet' }, stock);
    expect([inv.gear.helmet, inv.bag[0]]).toEqual([stock[0].what, null]);
    inv.apply({ op: 'buy', i: 1, wear: 'helmet' }, stock);
    expect([inv.gear.helmet, inv.bag[0]]).toEqual([stock[1].what, stock[0].what]);
    while (!inv.full) inv.add(makeItem(rng, 'common', 1));
    expect(inv.apply({ op: 'buy', i: 2, wear: 'helmet' }, stock)).toBeNull();
    expect([inv.gear.helmet, inv.gold, stock[2].sold]).toEqual([stock[1].what, 80, false]);
  });

  it('what was sold can be had back for what he paid', () => {
    const inv = new Inventory();
    const ring = makeItem(mulberry32(6), 'epic', 1, 'ring');
    inv.add(ring);
    inv.add(makePotion('health', 6));
    inv.apply({ op: 'sell', i: 0 }, []);
    inv.apply({ op: 'sell', i: 1, n: 2 }, []);
    const gold = sellPrice(ring) + 2 * sellPrice(makePotion('health'));
    expect([inv.gold, countOf(inv.bag[1]!), inv.back.length]).toEqual([gold, 4, 2]);
    expect(inv.apply({ op: 'buyback', i: 1 }, null)).toBeNull(); // only at the merchant
    inv.apply({ op: 'buyback', i: 1 }, []);
    inv.apply({ op: 'buyback', i: 0 }, []);
    expect([inv.bag[0], countOf(inv.bag[1]!), inv.gold, inv.back.length]).toEqual([ring, 6, 0, 0]);
    for (let i = 0; i < 20; i++) {
      inv.add(makeItem(mulberry32(i), 'common', 1));
      inv.apply({ op: 'sell', i: 2 }, []);
    }
    expect(inv.back).toHaveLength(BUYBACK);
  });

  it('keeps monsters’ parts in a pouch of their own, only for selling', () => {
    const inv = new Inventory();
    for (let i = 0; i < 23; i++) inv.addPart('wolf-fang');
    inv.addPart('soul-gem');
    expect([inv.parts, inv.bag.every((e) => !e)]).toEqual([{ 'wolf-fang': 23, 'soul-gem': 1 }, true]);
    expect(inv.apply({ op: 'sellparts' }, null)).toBeNull(); // not at the merchant's
    expect(inv.apply({ op: 'sellparts', part: 'ember' }, [])).toBeNull(); // none of those
    inv.apply({ op: 'sellparts', part: 'wolf-fang', n: 1 }, []);
    expect([inv.parts['wolf-fang'], inv.gold]).toEqual([22, PARTS['wolf-fang'].value]);
    inv.apply({ op: 'sellparts', part: 'wolf-fang', n: 99 }, []); // (no more than there are)
    expect([inv.parts, inv.gold]).toEqual([{ 'soul-gem': 1 }, 23 * PARTS['wolf-fang'].value]);
    inv.addPart('cog');
    inv.apply({ op: 'sellparts' }, []);
    expect([inv.parts, inv.gold]).toEqual([{}, 23 * PARTS['wolf-fang'].value + PARTS['soul-gem'].value + PARTS.cog.value]);
    inv.addPart('cog');
    inv.clear();
    expect(inv.encode().parts).toEqual({});
  });

  it('longer spells are sold only further on', () => {
    for (const [level, most] of [[1, 1], [2, 1], [3, 2], [4, 2], [5, 3], [6, 3]])
      for (let seed = 0; seed < 20; seed++)
        for (const { what } of makeStock(level, mulberry32(seed), SPELL_KEYS)) {
          if (what.kind === 'scroll') expect(bookLevel(what.spell)).toBeLessThanOrEqual(most);
          if (what.kind === 'book') expect(what.book).toBe(most);
        }
    // Only longer ones left to learn: nothing yet. Only shorter ones: the book is of those.
    const magic = (level: number, spells: SpellKey[]) => makeStock(level, mulberry32(1), spells).map((e) => e.what).filter(isMagic);
    expect(magic(1, ['meteor'])).toEqual([]);
    expect(makeStock(1, mulberry32(1), ['meteor'])).toHaveLength(12);
    expect(magic(6, ['gust'])).toEqual([{ kind: 'book', book: 1 }, { kind: 'scroll', spell: 'gust' }]);
  });

  it('counts versions so the tablet can tell when it changed', () => {
    const inv = new Inventory();
    const v = inv.version;
    inv.addGold(5);
    expect(inv.version).toBeGreaterThan(v);
    expect(inv.encode().g).toBe(5);
  });
});

describe('spells in artifacts', () => {
  const rng = mulberry32(8);

  const named = (slot: 'armor' | 'helmet' | 'gloves' | 'boots' | 'cape' | 'pants' | 'belt', art: number, level: number) => spellLetters({ slot, art, level, name: ITEM_ART[slot]!.names[art - 1] });

  it('what is hard holds a spell, the bigger the longer; cloth and leather only with gold thread', () => {
    expect((['onehand', 'bow', 'twohand', 'staff'] as const).map((w) => spellLetters(makeItem(rng, 'common', 1, 'weapon', w)))).toEqual([2, 2, 4, 4]);
    expect([named('armor', 1, 1), named('armor', 7, 4), named('helmet', 1, 1), named('helmet', 3, 3), named('gloves', 1, 1), named('gloves', 9, 9), named('boots', 8, 8)]).toEqual([4, 0, 0, 2, 0, 1, 1]);
    expect([named('cape', 8, 8), named('cape', 9, 9), named('pants', 9, 9), named('belt', 10, 10), named('boots', 11, 9)]).toEqual([0, 2, 2, 2, 1]);
    expect([named('belt', 1, 1), named('belt', 8, 8), named('belt', 13, 1), named('armor', 13, 1)]).toEqual([0, 2, 2, 4]); // bronze, gold, bone
    const other = (name: string) => spellLetters({ slot: 'offhand', level: 1, name });
    expect([other('Wooden Buckler'), other('Fletcher’s Quiver of Might')]).toEqual([2, 0]);
    for (const slot of ['ring', 'amulet', 'collar', 'charm'] as const) {
      const it = makeItem(rng, 'epic', 10, slot);
      expect([spellLetters(it), isJewel(it)]).toEqual(slot === 'ring' || slot === 'amulet' ? [1, true] : [0, false]);
    }
  });

  it('each thing holds one, for good, no longer than it has room for, and only what is worn counts', () => {
    const inv = new Inventory();
    const [ring, sword, cloak] = [makeItem(rng, 'common', 1, 'ring'), makeItem(rng, 'common', 1, 'weapon', 'onehand'), makeItem(rng, 'common', 1, 'cape')];
    for (const it of [ring, sword, cloak]) inv.add(it);
    expect([inv.inscribe(ring.id, 'fireball', 1), inv.inscribe(cloak.id, 'gust', 1), inv.inscribe(sword.id, 'meteor', 1)]).toEqual([false, false, false]);
    // The jeweller wants his gold first.
    inv.addGold(100);
    expect([inv.inscribe(ring.id, 'gust', 1, 101), inv.gold]).toEqual([false, 100]);
    expect([inv.inscribe(ring.id, 'gust', 1, 100), inv.gold]).toEqual([true, 0]);
    expect([inv.inscribe(sword.id, 'fireball', 2), inv.inscribe(sword.id, 'gust', 1)]).toEqual([true, false]);
    expect(sword.spells).toEqual([{ k: 'fireball', l: 2 }]);
    expect(inv.wornSpells).toEqual([]);
    inv.apply({ op: 'equip', i: 1 }, null);
    expect(inv.wornSpells.map((s) => s.k)).toEqual(['fireball']);
    expect(inv.encode().gear.weapon?.spells).toHaveLength(1); // (the tablet sees them too)
  });
});
