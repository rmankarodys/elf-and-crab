/**
 * The heroes you can play: how tough each is, its skills (action slots 1–4) and the weapon
 * type it's best with — and the weapon types themselves: the weapon in hand decides how a hero
 * attacks. Pure data, unit tested; Game and the rig apply it.
 */
import { ico } from '../icons';
import { profileKey } from './profiles';
import type { WeaponType } from './items';

export type HeroClass = 'elf' | 'knight' | 'mage' | 'barbarian' | 'beastmaster' | 'gnomewarrior' | 'gnomemechanic';
export const HERO_CLASSES: HeroClass[] = ['elf', 'knight', 'mage', 'barbarian', 'beastmaster', 'gnomewarrior', 'gnomemechanic']; // index = wire code: append only
/** Who can be chosen now. The others are on the shelf: all of theirs is kept, add them here to bring them back. */
export const PLAYED: readonly HeroClass[] = ['elf', 'knight', 'barbarian'];

/** arrow / bolt / spear: projectiles · melee: a swing that hits everything in an arc in front. */
export type AttackKind = 'arrow' | 'bolt' | 'spear' | 'melee';


export interface Attack {
  kind: AttackKind;
  damage: number;
  /** Seconds between attacks. */
  interval: number;
  /** Melee: reach (m) and the arc's half-angle (radians). */
  range?: number;
  arc?: number;
  /** Projectiles fly through foes. */
  pierce?: boolean;
}

/** How each weapon type attacks. */
export const WEAPON_ATTACKS: Record<WeaponType, Attack> = {
  onehand: { kind: 'melee', damage: 18, interval: 0.45, range: 3.0, arc: 1.0 },
  twohand: { kind: 'melee', damage: 26, interval: 0.62, range: 3.4, arc: 1.2 },
  bow: { kind: 'arrow', damage: 10, interval: 0.36 },
  staff: { kind: 'bolt', damage: 12, interval: 0.42, pierce: true },
};

/** No weapon in hand: fists. */
export const FISTS: Attack = { kind: 'melee', damage: 6, interval: 0.45, range: 2.2, arc: 0.9 };

/** Damage bonus with the hero's preferred weapon type. */
export const PREFERRED_BONUS = 0.15;

export type Race = 'human' | 'elf' | 'gnome';

/** What each people brings: humans last longer, elves are hard to hit, gnomes find more gold (`gold`: the extra share), but are too short for a cliff. */
export const RACES: Record<Race, { stamina: number; evasion: number; gold: number; cliffs: boolean; perk: string }> = {
  human: { stamina: 1, evasion: 0, gold: 0, cliffs: true, perk: 'Human: +1 stamina' },
  elf: { stamina: 0, evasion: 0.1, gold: 0, cliffs: true, perk: 'Elf: dodges 1 hit in 10' },
  gnome: { stamina: 0, evasion: 0, gold: 0.15, cliffs: false, perk: 'Gnome: finds 15% more gold, can’t climb cliffs' },
};

export interface HeroDef {
  name: string;
  icon: string;
  blurb: string;
  /** Max health (before gear) and the share of damage armour takes away. */
  hp: number;
  armor: number;
  /** Extra mana per second. */
  mana: number;
  race: Race;
  /** The weapon type it starts with and fights best with (+15% damage). */
  preferred: WeaponType;
  /** Placeholder colours: main (vest, cloak), second (shirt, sleeves). */
  colors: [number, number];
}

export const HEROES: Record<HeroClass, HeroDef> = {
  elf: {
    name: 'Elf Archer',
    race: 'elf',
    icon: ico('heroes/elf'),
    blurb: 'Quick and deadly with a bow.',
    hp: 100,
    armor: 0,
    mana: 0,
    preferred: 'bow',
    colors: [0, 0],
  },
  knight: {
    name: 'Knight',
    race: 'human',
    icon: ico('heroes/knight'),
    blurb: 'The toughest; best with one-handed blades.',
    hp: 150,
    armor: 0.25,
    mana: 0,
    preferred: 'onehand',
    colors: [0x8a95a8, 0x2f4f8f],
  },
  mage: {
    name: 'Mage',
    race: 'human',
    icon: ico('heroes/mage'),
    blurb: 'Fragile, more mana; best with a staff.',
    hp: 85,
    armor: 0,
    mana: 1,
    preferred: 'staff',
    colors: [0x3b4fb8, 0xd8c8f0],
  },
  barbarian: {
    name: 'Barbarian',
    race: 'human',
    icon: ico('heroes/barbarian'),
    blurb: 'Tough; best with two-handed weapons.',
    hp: 125,
    armor: 0.1,
    mana: 0,
    preferred: 'twohand',
    colors: [0x9a2a24, 0x6a4a30],
  },
  beastmaster: {
    name: 'Beast Master',
    race: 'elf',
    icon: ico('heroes/beastmaster'),
    blurb: 'Wolves and a bear fight beside you; best with two-handed weapons.',
    hp: 105,
    armor: 0.05,
    mana: 0,
    preferred: 'twohand',
    colors: [0x6a5030, 0x4a7a3a],
  },
  gnomewarrior: {
    name: 'Gnome Warrior',
    race: 'gnome',
    icon: ico('heroes/gnomewarrior'),
    blurb: 'Small, armoured and stubborn; swings a two-handed axe in one hand.',
    hp: 140,
    armor: 0.2,
    mana: 0,
    preferred: 'twohand',
    colors: [0x6e1f38, 0x8a8794],
  },
  gnomemechanic: {
    name: 'Gnome Mechanic',
    race: 'gnome',
    icon: ico('heroes/gnomemechanic'),
    blurb: 'Builds things that fight for him; best with one-handed weapons, like his wrench.',
    hp: 110,
    armor: 0.05,
    mana: 0,
    preferred: 'onehand',
    colors: [0x1b5565, 0xe2a22f],
  },
};

export function loadHero(): HeroClass {
  try {
    const v = localStorage.getItem(profileKey('hero'));
    if (v && (PLAYED as string[]).includes(v)) return v as HeroClass; // (a hero on the shelf stays saved, for when they're back)
  } catch {
    // no storage: the elf
  }
  return 'elf';
}

export function saveHero(h: HeroClass): void {
  try {
    localStorage.setItem(profileKey('hero'), h);
  } catch {
    // private mode etc.
  }
}

/** Which foes a melee swing from (x, z) facing (dx, dz) hits: within reach (plus their size) and the arc. */
export function inSwing(x: number, z: number, dx: number, dz: number, range: number, arc: number, foe: { x: number; z: number; radius: number }): boolean {
  const fx = foe.x - x;
  const fz = foe.z - z;
  const d = Math.hypot(fx, fz);
  if (d > range + foe.radius) return false;
  if (d < foe.radius + 0.6) return true; // right on top of you
  const len = Math.hypot(dx, dz) || 1;
  const cos = (fx * dx + fz * dz) / (d * len);
  return Math.acos(Math.max(-1, Math.min(1, cos))) <= arc;
}
