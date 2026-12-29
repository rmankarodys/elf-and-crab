/**
 * The heroes' magic: schools, spells and what each level does, the letters that cast them, and the
 * spellbook a run fills from scrolls and books. Pure data and rules, unit tested; Game applies the
 * effects.
 *
 * A spell is cast by typing its letters (one letter per element), then a right
 * click. Every hero can learn every spell, but only raises those of its own schools above level 1.
 * A hero may know more spells than it can have active; the active ones are changed at the god of
 * magic's statue.
 */
import { ico } from '../icons';
import type { HeroClass } from './heroes';

export type School = 'fire' | 'water' | 'air' | 'lightning' | 'earth' | 'light';
export const SCHOOLS: Record<School, { name: string; icon: string }> = {
  fire: { name: 'Fire', icon: ico('schools/fire') },
  water: { name: 'Water', icon: ico('schools/water') },
  air: { name: 'Air', icon: ico('schools/air') },
  lightning: { name: 'Lightning', icon: ico('schools/lightning') },
  earth: { name: 'Earth', icon: ico('schools/earth') },
  light: { name: 'Light', icon: ico('schools/light') },
};

/** Kinds of damage: weapon hits and skills are physical, magic is one of the elements. */
export type Element = 'fire' | 'ice' | 'electric' | 'earth' | 'light' | 'air';
export type DamageType = 'physical' | 'pure' | Element; // pure magic: nothing resists it
export const ELEMENTS: Element[] = ['fire', 'ice', 'electric', 'earth', 'light', 'air']; // index = wire code: append only
export const ELEMENT_COLOR: Record<Element, number> = { fire: 0xff6a2a, ice: 0x8fe0ff, electric: 0xfff06a, earth: 0xd0a060, light: 0xfff4c8, air: 0xb8f0dc };

/** The letters: one for each element. */
export type Letter = 'Z' | 'X' | 'C' | 'V' | 'B' | 'N';
export const LETTERS: Letter[] = ['Z', 'X', 'C', 'V', 'B', 'N'];
export const LETTER_COLOR: Record<Letter, number> = { Z: ELEMENT_COLOR.fire, X: ELEMENT_COLOR.ice, C: ELEMENT_COLOR.air, V: ELEMENT_COLOR.earth, B: ELEMENT_COLOR.electric, N: ELEMENT_COLOR.light };

export type EnchantKey = 'fireEnchant' | 'iceEnchant' | 'electricEnchant';
export type SpellKey = EnchantKey | 'fireball' | 'meteor' | 'tidalWave' | 'storm' | 'haste' | 'overcharge' | 'thunderbolt' | 'gust' | 'skyDrop' | 'stoneSkin' | 'rockWall' | 'petrify' | 'flash' | 'healingCircle' | 'secondChance';
export const SPELL_KEYS: SpellKey[] = ['fireEnchant', 'iceEnchant', 'electricEnchant', 'fireball', 'meteor', 'tidalWave', 'storm', 'haste', 'overcharge', 'thunderbolt', 'gust', 'skyDrop', 'stoneSkin', 'rockWall', 'petrify', 'flash', 'healingCircle', 'secondChance']; // index = wire code: append only
export const ENCHANT_KEYS: EnchantKey[] = ['fireEnchant', 'iceEnchant', 'electricEnchant'];

export const MAX_SPELL_LEVEL = 5;

/** What each level does (index: level − 1). Shares are of the attack that set it off. */
export const SPELL_VALUES = {
  /** Burns for `seconds`, `share` of the hit every second. */
  fireEnchant: { seconds: [1, 2, 3, 4, 5], share: 0.3 },
  /** Leaps to `foes` others within `reach` metres. */
  electricEnchant: { foes: [1, 2, 2, 3, 3], share: [0.4, 0.4, 0.5, 0.5, 0.6], reach: 6 },
  /** Slows by `slow` for `seconds`, and adds `damage` of the hit as ice. */
  iceEnchant: { slow: [0.1, 0.2, 0.3, 0.4, 0.5], damage: [0.15, 0.15, 0.2, 0.2, 0.25], seconds: 2 },
  /** Flies like an arrow; `splash` of its damage to foes within `radius`. */
  fireball: { damage: [1.5, 1.75, 2, 2.25, 2.5], radius: 2, splash: 0.5 },
  /** Lands `delay` seconds after the cast, up to `reach` metres away. */
  meteor: { damage: [2, 2.5, 3, 3.5, 4], radius: [3, 3.5, 4, 4.5, 5], delay: 1.5, reach: [3, 18] as [number, number] },
  /** Rolls `length` metres ahead, `width` wide, and throws foes `push` metres on (off their feet for `stagger` seconds, or `slam` if it's into a wall). From level 2 it's ice water. */
  tidalWave: { damage: [1, 1.15, 1.3, 1.45, 1.6], width: [5, 5.5, 6, 6.5, 7], push: [4, 5, 6, 7, 8], length: 10, seconds: 0.8, stagger: 0.8, slam: 1.6, slow: [0, 0.2, 0.3, 0.3, 0.3], slowSeconds: 3, freeze: [0, 0, 0, 1, 2] },
  /** A blast ahead, `reach` metres, `arc` to either side of the aim (rad): throws foes `push` metres back; those who hit something take `slam` more. Off their feet for `stagger` s. */
  gust: { damage: [0.4, 0.5, 0.6, 0.7, 0.8], slam: [0.8, 1, 1.2, 1.4, 1.6], push: [4, 5, 6, 7, 8], reach: [5, 5.5, 6, 6.5, 7], arc: 0.8, stagger: 0.4 },
  /** Lifts everyone in sight within `radius` for `seconds`, `height` metres up, then slams them down. Bosses stay put, and take `heavy` of it. */
  skyDrop: { damage: [1.8, 2.2, 2.6, 3, 3.4], radius: [6, 7, 8, 9, 10], seconds: [1.5, 1.75, 2, 2.25, 2.5], height: 3, heavy: 0.5 },
  /** Soaks up `soak` damage, for `seconds` at most. */
  stoneSkin: { soak: [20, 30, 40, 50, 60], seconds: 30 },
  /** Bursts up `ahead` metres before the hero, `width` wide, for `seconds`: hurts foes within `reach` of it. Bosses smash it after pushing against it for `hold` s. */
  rockWall: { damage: [0.8, 1, 1.2, 1.4, 1.6], width: [4, 5, 6, 7, 8], seconds: [4, 5, 6, 7, 8], ahead: 3, reach: 2, hold: 0.8 },
  /** Everyone in sight within `radius` turns to stone for `seconds`; the next hit on each shatters it for `shatter` more. Bosses: `heavy` of both. */
  petrify: { shatter: [2, 2.5, 3, 3.5, 4], seconds: [2, 2.5, 3, 3.5, 4], radius: [6, 7, 8, 9, 10], heavy: 0.5 },
  /** Blinds everyone in sight within `radius` for `seconds`: they stumble about and hit nothing. Bosses: `heavy` of the time. */
  flash: { seconds: [2, 2.5, 3, 3.5, 4], radius: [5, 5.5, 6, 6.5, 7], heavy: 0.5 },
  /** A circle on the ground for `seconds`: `heal` of full health back every second in it, and the familiar's spells recharge `recharge` faster in it. */
  healingCircle: { heal: [0.03, 0.04, 0.05, 0.06, 0.07], radius: [3, 3.5, 4, 4.5, 5], seconds: 8, recharge: 0.5 },
  /** Whoever would die within `seconds` comes back with `health` of it: `damage` to foes in sight within `radius`, thrown `push` metres back, and nothing can hurt the hero for `safe` s. */
  secondChance: { health: [0.3, 0.4, 0.5, 0.6, 0.7], damage: [1.5, 2, 2.5, 3, 3.5], seconds: 20, radius: 6, push: 4, safe: 2 },
  /** The hero runs and attacks faster by `speed` for `seconds`. */
  haste: { speed: [0.15, 0.2, 0.25, 0.3, 0.35], seconds: 8 },
  /** For `seconds`, every weapon hit and skill also calls a bolt on the foe it struck: `share` of the hit. */
  overcharge: { share: [0.3, 0.35, 0.4, 0.45, 0.5], seconds: 8 },
  /** One bolt, `delay` seconds after the cast, on the strongest foe in sight within `reach`. */
  thunderbolt: { damage: [5, 6, 7, 8, 9], reach: 18, delay: 0.3 },
  /** Rages for `seconds` around the hero, wherever it goes: `damage` every second to everyone in sight within `radius`. From level 2 the rain is hail; from 4 it freezes each foe once. */
  storm: { damage: [0.5, 0.6, 0.7, 0.8, 0.9], radius: [9, 10, 11, 12, 13], seconds: 5, slow: [0, 0.2, 0.3, 0.3, 0.3], slowSeconds: 1.5, freeze: [0, 0, 0, 1, 2] },
};

/** The rocks of a Rock Wall `width` wide, centred on (x, z), across the direction (dx, dz). */
export function wallRocks(x: number, z: number, dx: number, dz: number, width: number): { x: number; z: number; radius: number }[] {
  const radius = 0.55;
  const n = Math.max(2, Math.ceil((width - radius * 2) / 0.85) + 1);
  return Array.from({ length: n }, (_, i) => {
    const off = (i / (n - 1) - 0.5) * (width - radius * 2);
    return { x: x + dz * off, z: z - dx * off, radius };
  });
}

/** How high Sky Drop holds a foe, `t` seconds in of `total`: up in a rush, hanging there, then down hard. */
export function liftHeight(t: number, total: number): number {
  const up = Math.min(1, t / 0.4);
  const down = Math.min(1, Math.max(0, total - t) / 0.16);
  return SPELL_VALUES.skyDrop.height * (1 - (1 - up) ** 3) * (1 - (1 - down) ** 2);
}

/** Water magic leaves a foe wet for `seconds`: lightning hits it harder, fire less. */
export const WET = { seconds: 5, electric: 1.3, fire: 0.7 };
export function wetFactor(type: DamageType): number {
  return type === 'electric' ? WET.electric : type === 'fire' ? WET.fire : 1;
}

/** An enchantment blocks this share of the mana pool while it's on, per level. */
export const ENCHANT_BLOCK = 0.1;
/** Several can be on together, as long as their levels add up to no more than the whole pool. */
export const MAX_ENCHANT_LEVELS = 10;

/** The colours of the enchantments in `bits` (bit i: ENCHANT_KEYS[i]). */
export function enchantColors(bits: number): number[] {
  return ENCHANT_KEYS.filter((_, i) => bits & (1 << i)).map((k) => ELEMENT_COLOR[SPELLBOOK[k].element]);
}

export interface SpellDef {
  name: string;
  icon: string;
  school: School;
  element: Element;
  /** What to type. */
  letters: string;
  /** Aimed at a spot: one click brings up its circle, the next sends it there. */
  area?: boolean;
  /** Mana per cast (enchantments cost none: they block a share of the pool). */
  mana: number;
  /** And this much more for every level above the first. */
  manaGrows?: number;
  description: string;
  describe: (level: number) => string;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
const V = SPELL_VALUES;
/** What the ice in a water spell does at level `l`. */
const chill = (v: { slow: number[]; freeze: number[] }, l: number) => (v.slow[l - 1] ? ` · slows ${pct(v.slow[l - 1])}` : '') + (v.freeze[l - 1] ? ` · freezes ${v.freeze[l - 1]} s` : '');

export const SPELLBOOK: Record<SpellKey, SpellDef> = {
  fireEnchant: {
    name: 'Fire Enchant',
    icon: ico('spells/fireEnchant'),
    school: 'fire',
    element: 'fire',
    letters: 'Z',
    mana: 0,
    description: 'On or off. Your weapon and your fire spells set foes burning, 30% of the hit every second.',
    describe: (l) => `Burns ${V.fireEnchant.seconds[l - 1]} s · blocks ${pct(l * ENCHANT_BLOCK)} mana`,
  },
  iceEnchant: {
    name: 'Ice Enchant',
    icon: ico('spells/iceEnchant'),
    school: 'water',
    element: 'ice',
    letters: 'X',
    mana: 0,
    description: 'On or off. Your weapon slows foes and adds ice damage.',
    describe: (l) => `Slows ${pct(V.iceEnchant.slow[l - 1])}, +${pct(V.iceEnchant.damage[l - 1])} ice · blocks ${pct(l * ENCHANT_BLOCK)} mana`,
  },
  electricEnchant: {
    name: 'Electric Enchant',
    icon: ico('spells/electricEnchant'),
    school: 'lightning',
    element: 'electric',
    letters: 'B',
    mana: 0,
    description: 'On or off. Lightning leaps from the foe you hit to others nearby.',
    describe: (l) => `${V.electricEnchant.foes[l - 1]} nearby at ${pct(V.electricEnchant.share[l - 1])} · blocks ${pct(l * ENCHANT_BLOCK)} mana`,
  },
  fireball: {
    name: 'Fireball',
    icon: ico('spells/fireball'),
    school: 'fire',
    element: 'fire',
    letters: 'ZZ',
    mana: 20,
    description: 'Flies straight like an arrow and bursts on the first foe: half damage to others within 2 m.',
    describe: (l) => `${pct(V.fireball.damage[l - 1])} damage`,
  },
  meteor: {
    name: 'Meteor',
    icon: ico('spells/meteor'),
    school: 'fire',
    element: 'fire',
    letters: 'ZZZZ',
    area: true,
    mana: 40,
    description: 'Aim the circle on the ground: a meteor comes down from the sky and crashes into it.',
    describe: (l) => `${pct(V.meteor.damage[l - 1])} damage, ${V.meteor.radius[l - 1]} m circle`,
  },
  tidalWave: {
    name: 'Tidal Wave',
    icon: ico('spells/tidalWave'),
    school: 'water',
    element: 'ice',
    letters: 'XX',
    mana: 25,
    description: 'A wave rolls ahead and carries foes away, off their feet; thrown against a wall, they stay down longer. They stay wet for 5 s: +30% lightning damage, −30% fire damage.',
    describe: (l) => `${pct(V.tidalWave.damage[l - 1])}, pushes ${V.tidalWave.push[l - 1]} m${chill(V.tidalWave, l)}`,
  },
  overcharge: {
    name: 'Overcharge',
    icon: ico('spells/overcharge'),
    school: 'lightning',
    element: 'electric',
    letters: 'BB',
    mana: 25,
    description: 'For 8 s, every hit of your weapon and skills calls a small bolt on that foe too.',
    describe: (l) => `Bolts of ${pct(V.overcharge.share[l - 1])} of the hit`,
  },
  thunderbolt: {
    name: 'Thunderbolt',
    icon: ico('spells/thunderbolt'),
    school: 'lightning',
    element: 'electric',
    letters: 'BBBB',
    mana: 50,
    description: 'One huge bolt from the sky on the strongest foe in sight, within 18 m. No need to aim.',
    describe: (l) => `${pct(V.thunderbolt.damage[l - 1])} damage to one foe`,
  },
  haste: {
    name: 'Haste',
    icon: ico('spells/haste'),
    school: 'air',
    element: 'air',
    letters: 'CC',
    mana: 25,
    description: 'The wind carries you: you run and attack faster for 8 s.',
    describe: (l) => `+${pct(V.haste.speed[l - 1])} running and attack speed`,
  },
  gust: {
    name: 'Gust',
    icon: ico('spells/gust'),
    school: 'air',
    element: 'air',
    letters: 'C',
    mana: 15,
    description: 'A blast of wind ahead throws foes back. Thrown against something, they take a lot more. Bosses stand firm.',
    describe: (l) => `${pct(V.gust.damage[l - 1])}, throws ${V.gust.push[l - 1]} m · into a wall +${pct(V.gust.slam[l - 1])}`,
  },
  skyDrop: {
    name: 'Sky Drop',
    icon: ico('spells/skyDrop'),
    school: 'air',
    element: 'air',
    letters: 'CCCC',
    mana: 50,
    description: 'The wind lifts every foe around you off the ground, helpless, and slams them down. Bosses are too heavy: they take half.',
    describe: (l) => `${pct(V.skyDrop.damage[l - 1])}, ${V.skyDrop.radius[l - 1]} m around you, ${V.skyDrop.seconds[l - 1]} s in the air`,
  },
  stoneSkin: {
    name: 'Stone Skin',
    icon: ico('spells/stoneSkin'),
    school: 'earth',
    element: 'earth',
    letters: 'V',
    mana: 20,
    description: 'Slabs of rock take the damage for you until they break, or for 30 s. Cast again to renew them.',
    describe: (l) => `Soaks up ${V.stoneSkin.soak[l - 1]} damage`,
  },
  rockWall: {
    name: 'Rock Wall',
    icon: ico('spells/rockWall'),
    school: 'earth',
    element: 'earth',
    letters: 'VV',
    mana: 25,
    description: 'A wall bursts out of the ground ahead and hurts the foes around it. It stops them and their shots, not yours. Bosses smash it.',
    describe: (l) => `${pct(V.rockWall.damage[l - 1])}, ${V.rockWall.width[l - 1]} m wide, stands ${V.rockWall.seconds[l - 1]} s`,
  },
  petrify: {
    name: 'Petrify',
    icon: ico('spells/petrify'),
    school: 'earth',
    element: 'earth',
    letters: 'VVVV',
    mana: 50,
    description: 'Every foe around you turns to stone. Your next hit on each one shatters the stone. Bosses: half as long, and half the damage.',
    describe: (l) => `Shatters for +${pct(V.petrify.shatter[l - 1])}, ${V.petrify.radius[l - 1]} m around you, ${V.petrify.seconds[l - 1]} s`,
  },
  flash: {
    name: 'Flash',
    icon: ico('spells/flash'),
    school: 'light',
    element: 'light',
    letters: 'N',
    mana: 15,
    description: 'A burst of light blinds every foe around you: they stumble about, and all their attacks miss. Bosses: half as long.',
    describe: (l) => `Blinds for ${V.flash.seconds[l - 1]} s, ${V.flash.radius[l - 1]} m around you`,
  },
  healingCircle: {
    name: 'Healing Circle',
    icon: ico('spells/healingCircle'),
    school: 'light',
    element: 'light',
    letters: 'NN',
    mana: 30,
    description: 'A glowing circle where you stand, for 8 s: it heals you while you stay in it. Your familiar’s spells recharge 50% faster in it.',
    describe: (l) => `${pct(V.healingCircle.heal[l - 1])} of your health a second, ${V.healingCircle.radius[l - 1]} m`,
  },
  secondChance: {
    name: 'Second Chance',
    icon: ico('spells/secondChance'),
    school: 'light',
    element: 'light',
    letters: 'NNNN',
    mana: 50,
    description: 'If you would die within 20 s, you come back in a blast of light, and nothing can hurt you for 2 s. Once per cast.',
    describe: (l) => `Back with ${pct(V.secondChance.health[l - 1])} health, blast ${pct(V.secondChance.damage[l - 1])} within ${V.secondChance.radius} m`,
  },
  storm: {
    name: 'Storm',
    icon: ico('spells/storm'),
    school: 'water',
    element: 'ice',
    letters: 'XXXX',
    mana: 50,
    manaGrows: 5,
    description: 'A huge storm rages around you for 5 s and moves with you. Every foe in it stays wet: +30% lightning damage, −30% fire damage.',
    describe: (l) => `${pct(V.storm.damage[l - 1])} a second, ${V.storm.radius[l - 1]} m${chill(V.storm, l)} · ${manaCost('storm', l)} mana`,
  },
};

/** A hero's specialities (the schools whose spells it can raise; of others it only learns level 1), how many spells it can have active, and what it starts with. */
export const HERO_MAGIC: Record<HeroClass, { schools: School[]; active: number; start: SpellKey[] }> = {
  mage: { schools: ['fire', 'water', 'air', 'lightning', 'earth'], active: 5, start: ['fireball'] },
  beastmaster: { schools: ['earth', 'water'], active: 3, start: [] },
  elf: { schools: ['air', 'lightning', 'water'], active: 2, start: [] },
  knight: { schools: ['light', 'earth'], active: 2, start: [] },
  barbarian: { schools: ['fire', 'air', 'lightning'], active: 1, start: [] },
  gnomewarrior: { schools: ['earth', 'fire'], active: 2, start: [] },
  gnomemechanic: { schools: ['fire', 'lightning'], active: 2, start: [] },
};

/** How far a hero can take a spell: all the way in its specialities, else only learn it. */
export function topLevel(hero: HeroClass, k: SpellKey): number {
  return HERO_MAGIC[hero].schools.includes(SPELLBOOK[k].school) ? MAX_SPELL_LEVEL : 1;
}

export const isEnchant = (k: SpellKey): k is EnchantKey => (ENCHANT_KEYS as SpellKey[]).includes(k);

/** What a cast costs at level `l`. */
export function manaCost(k: SpellKey, l: number): number {
  return SPELLBOOK[k].mana + (SPELLBOOK[k].manaGrows ?? 0) * (l - 1);
}

/** The big spells take this long to charge, per level (seconds); the others go off at once. Their mana flows in meanwhile. */
const CHARGE: Partial<Record<SpellKey, number[]>> = {
  meteor: [1, 0.9, 0.8, 0.7, 0.6],
  skyDrop: [1.2, 1.1, 1, 0.9, 0.8],
  petrify: [1.2, 1.1, 1, 0.9, 0.8],
  storm: [1.5, 1.5, 1.5, 1.5, 1.5], // (it grows in size and cost instead)
  thunderbolt: [1.6, 1.45, 1.3, 1.15, 1],
  secondChance: [2, 1.8, 1.6, 1.4, 1.2],
};
export const chargeTime = (k: SpellKey, l: number): number => CHARGE[k]?.[l - 1] ?? 0;

/** A blow that throws the hero back this hard breaks a charge (golems, charging beasts, most of the bosses' blows); lighter ones don't. */
export const HEAVY_BLOW = 20;

/** A spell being charged: its mana flows in evenly, and it's released once, when all of it is there. */
export class Charge {
  readonly key: SpellKey;
  readonly cost: number;
  readonly time: number;
  /** Mana delivered so far. */
  paid = 0;
  private t = 0;

  constructor(key: SpellKey, level: number) {
    this.key = key;
    this.cost = manaCost(key, level);
    this.time = chargeTime(key, level);
  }

  /** 0 … 1 */
  get share(): number {
    return Math.min(1, this.t / this.time);
  }

  /** `dt` seconds on; `spend` takes mana from the hero, if it's there. */
  step(dt: number, spend: (mana: number) => boolean): 'charging' | 'ready' | 'dry' {
    this.t = Math.min(this.time, this.t + dt);
    const done = this.t >= this.time - 1e-6;
    const due = (done ? this.cost : this.cost * this.share) - this.paid;
    if (!spend(due)) return 'dry';
    this.paid += due;
    return done ? 'ready' : 'charging';
  }
}

/** The most letters any spell takes. */
export const MAX_LETTERS = Math.max(...SPELL_KEYS.map((k) => SPELLBOOK[k].letters.length));

/** Magic books come in three levels: 1 holds spells of one letter, 2 of two, 3 of four. */
export type BookLevel = 1 | 2 | 3;
export const bookLevel = (k: SpellKey): BookLevel => (SPELLBOOK[k].letters.length === 1 ? 1 : SPELLBOOK[k].letters.length === 2 ? 2 : 3);
export const BOOK_LETTERS: Record<BookLevel, string> = { 1: 'one-letter', 2: 'two-letter', 3: 'four-letter' };

/** How likely a spell is to turn up: the longer (and stronger) it is, the rarer. One letter 1, two ½, four ¼. */
export const spellWeight = (k: SpellKey): number => 1 / SPELLBOOK[k].letters.length;

/** One of `from`, simple spells likelier than complicated ones. */
export function rollSpell(rng: () => number, from: readonly SpellKey[]): SpellKey {
  let x = rng() * from.reduce((sum, k) => sum + spellWeight(k), 0);
  return from.find((k) => (x -= spellWeight(k)) < 0) ?? from[from.length - 1];
}

/** A spell copied onto something, at the level it had then. */
export interface Inscribed {
  k: SpellKey;
  l: number;
}

export type LearnResult = 'learned' | 'raised' | 'mastered';

/** The spells a run has taught the hero: their levels, and which are active. */
export class Spellbook {
  private readonly levels = new Map<SpellKey, number>();
  private actives: SpellKey[] = [];
  /** Spells in the artifacts worn (the best copy of each), which of them are awake, and which were put to sleep. */
  private worn = new Map<SpellKey, number>();
  private woken: SpellKey[] = [];
  private readonly asleep = new Set<SpellKey>();
  hero: HeroClass = 'elf';

  /** A new run (or another hero): only what the hero starts with. */
  reset(hero: HeroClass): void {
    this.hero = hero;
    this.all = false;
    this.levels.clear();
    this.actives = [];
    this.worn.clear();
    this.woken = [];
    this.asleep.clear();
    for (const k of HERO_MAGIC[hero].start) this.learn(k);
  }

  /** For a save. */
  encode(): { levels: [SpellKey, number][]; active: SpellKey[]; awake: SpellKey[]; asleep: SpellKey[] } {
    return { levels: [...this.levels], active: [...this.actives], awake: [...this.woken], asleep: [...this.asleep] };
  }

  /** From a save (what's worn is told by `setWorn`, after this). */
  decode(s: ReturnType<Spellbook['encode']>): void {
    this.reset(this.hero);
    const real = ([k]: readonly [SpellKey, number]) => SPELL_KEYS.includes(k);
    this.levels.clear();
    for (const [k, l] of s.levels.filter(real)) this.levels.set(k, l);
    this.actives = s.active.filter((k) => this.level(k)).slice(0, this.limit);
    for (const k of [...s.awake, ...s.asleep]) this.worn.set(k, 1); // (or they'd be forgotten before the gear is on)
    this.woken = [...s.awake];
    for (const k of s.asleep) this.asleep.add(k);
  }

  /** 0: not known. */
  level(k: SpellKey): number {
    return this.levels.get(k) ?? 0;
  }

  get known(): SpellKey[] {
    return SPELL_KEYS.filter((k) => this.level(k) > 0);
  }

  get active(): readonly SpellKey[] {
    return this.actives;
  }

  /** (Trying things out: every spell known, and with `active` all of them active too.) */
  private all = false;
  learnAll(level: number, active = true): void {
    this.all = active;
    for (const k of SPELL_KEYS) {
      if (!this.level(k)) this.learn(k);
      this.levels.set(k, active ? level : Math.min(level, topLevel(this.hero, k)));
    }
  }

  // Artifacts: worn (touching them), the spells they carry can be cast too, in the places the active ones leave.

  /** Places left for artifact spells: a hero has only so many spells ready, wherever they come from. */
  get artifactRoom(): number {
    return Math.max(0, this.limit - this.actives.length);
  }

  /** The spells in what's worn now. New ones wake up while there's room. */
  setWorn(spells: readonly Inscribed[]): void {
    this.worn = new Map();
    for (const { k, l } of spells) this.worn.set(k, Math.max(l, this.worn.get(k) ?? 0));
    for (const k of this.asleep) if (!this.worn.has(k)) this.asleep.delete(k);
    this.settle();
  }

  private settle(): void {
    this.woken = this.woken.filter((k) => this.worn.has(k) && !this.isActive(k));
    this.woken.splice(0, this.woken.length - this.artifactRoom); // (a spell just lit takes the place of the one longest awake)
    for (const k of this.worn.keys()) if (this.woken.length < this.artifactRoom && !this.isActive(k) && !this.woken.includes(k) && !this.asleep.has(k)) this.woken.push(k);
  }

  /** What the artifacts worn hold. (One that's among the active spells anyway takes no room.) */
  get wornSpells(): { key: SpellKey; level: number; awake: boolean; active: boolean }[] {
    return [...this.worn].map(([key, level]) => ({ key, level, awake: this.woken.includes(key), active: this.isActive(key) }));
  }

  get awake(): readonly SpellKey[] {
    return this.woken;
  }

  /** Wakes an artifact's spell (with no room left, the one longest awake makes way), or puts it to sleep. False if the active spells take every place. */
  toggleAwake(k: SpellKey): boolean {
    if (!this.worn.has(k) || this.isActive(k)) return false;
    if (this.woken.includes(k)) {
      this.woken = this.woken.filter((o) => o !== k);
      this.asleep.add(k);
      return true;
    }
    if (!this.artifactRoom) return false;
    if (this.woken.length >= this.artifactRoom) this.asleep.add(this.woken.shift()!);
    this.asleep.delete(k);
    this.woken.push(k);
    return true;
  }

  /** Everything that can be cast now. */
  get castable(): SpellKey[] {
    return [...this.actives, ...this.woken];
  }

  /** The level `k` is cast at: the hero's own, or its artifact's. */
  power(k: SpellKey): number {
    return this.isActive(k) ? this.level(k) : (this.worn.get(k) ?? this.level(k));
  }

  get limit(): number {
    return this.all ? SPELL_KEYS.length : HERO_MAGIC[this.hero].active;
  }

  isActive(k: SpellKey): boolean {
    return this.actives.includes(k);
  }

  /** What scrolls and books can still teach: those that aren't as good as the hero can get them. */
  get learnable(): SpellKey[] {
    return SPELL_KEYS.filter((k) => this.level(k) < topLevel(this.hero, k));
  }

  /** Learns a spell, or raises it a level. A new one becomes active while there's room. */
  learn(k: SpellKey): LearnResult {
    const l = this.level(k);
    if (l >= topLevel(this.hero, k)) return 'mastered';
    this.levels.set(k, l + 1);
    if (l) return 'raised';
    if (this.actives.length < this.limit) this.actives.push(k);
    this.settle();
    return 'learned';
  }

  /** Makes a known spell active, or puts it away; false if it can't (no room). */
  toggleActive(k: SpellKey): boolean {
    if (!this.level(k)) return false;
    if (this.isActive(k)) this.actives = this.actives.filter((a) => a !== k);
    else if (this.actives.length < this.limit) this.actives.push(k);
    else return false;
    this.settle();
    return true;
  }

  /** Puts known spell `k` in the place of active one `out`. */
  swap(out: SpellKey, k: SpellKey): boolean {
    if (!this.isActive(out) || this.isActive(k) || !this.level(k)) return false;
    this.actives = this.actives.map((a) => (a === out ? k : a));
    this.settle();
    return true;
  }

  /**
   * The pages of a book of level `book`: up to `n` different spells to pick from (`fresh`: only ones the hero
   * doesn't know). Otherwise one of them is a spell the hero knows and can raise, if there is one that long.
   */
  offer(rng: () => number, book: BookLevel, fresh = false, n = 3): SpellKey[] {
    const from = this.learnable.filter((k) => bookLevel(k) === book && (!fresh || !this.level(k)));
    const out: SpellKey[] = [];
    const known = from.filter((k) => this.level(k));
    if (known.length) out.push(...from.splice(from.indexOf(known[Math.floor(rng() * known.length)]), 1));
    while (out.length < n && from.length) out.push(from.splice(from.indexOf(rollSpell(rng, from)), 1)[0]);
    // (Not always the first of them.)
    if (known.length) out.splice(Math.floor(rng() * out.length), 0, out.shift()!);
    return out;
  }

  /** Those cast by touching the artifact they're in (one that's lit too can be cast either way). */
  get touchable(): SpellKey[] {
    return this.castable.filter((k) => this.worn.has(k));
  }

  /** The lit spell these letters cast. (An artifact's own needs none: it's touched.) */
  match(letters: string): SpellKey | null {
    return this.actives.find((k) => SPELLBOOK[k].letters === letters) ?? null;
  }

  /** The letters after one more: past the longest spell they start over. */
  static type(letters: string, l: Letter): string {
    return letters.length >= MAX_LETTERS ? l : letters + l;
  }

  /** Spells these letters could still become. */
  ahead(letters: string): SpellKey[] {
    return this.actives.filter((k) => SPELLBOOK[k].letters !== letters && SPELLBOOK[k].letters.startsWith(letters));
  }
}

/** The spells aimed at a spot on the ground. */
export type AreaKey = 'meteor';
export const isArea = (k: SpellKey | null): k is AreaKey => !!k && !!SPELLBOOK[k].area;

/** Foes on fire: the newest hit counts (it doesn't add up), a tick every second. */
export class Burns<T> {
  private readonly on = new Map<T, { left: number; next: number; damage: number }>();

  light(foe: T, seconds: number, damage: number): void {
    const b = this.on.get(foe);
    // Struck again: the burn starts over, but its next tick isn't put off (or quick hits would never let it burn).
    this.on.set(foe, { left: seconds, next: b?.next ?? 1, damage });
  }

  /** Moves the burns on; returns this step's ticks. */
  tick(dt: number, alive: (foe: T) => boolean): { foe: T; damage: number }[] {
    const out: { foe: T; damage: number }[] = [];
    for (const [foe, b] of this.on) {
      if (!alive(foe)) {
        this.on.delete(foe);
        continue;
      }
      b.left -= dt;
      b.next -= dt;
      if (b.next <= 1e-6) {
        out.push({ foe, damage: b.damage });
        b.next += 1;
      }
      if (b.left <= 1e-6) this.on.delete(foe);
    }
    return out;
  }

  get foes(): T[] {
    return [...this.on.keys()];
  }

  clear(): void {
    this.on.clear();
  }
}
