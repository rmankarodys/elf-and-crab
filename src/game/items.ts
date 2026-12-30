/**
 * Gear and potions: what each equipment slot can roll, rarities, generated names and prices, and
 * the totals the elf and the familiar get from what they wear. Pure rules, unit tested.
 */

import { MADE_OF, MATERIALS, type Material } from './materials';
import { ico } from '../icons';
import type { Inscribed } from './spells';
import { UNIQUE_STATS } from './uniques';

/** What a piece of gear is (where it can be worn). */
export type ItemSlot = 'weapon' | 'offhand' | 'helmet' | 'armor' | 'cape' | 'belt' | 'gloves' | 'pants' | 'boots' | 'amulet' | 'ring' | 'collar' | 'charm';
/** Places to wear gear: one per kind, except two rings. */
export type HeroSlot = 'weapon' | 'offhand' | 'helmet' | 'armor' | 'cape' | 'belt' | 'gloves' | 'pants' | 'boots' | 'amulet' | 'ring' | 'ring2';
export type FamSlot = 'collar' | 'charm';
export type GearSlot = HeroSlot | FamSlot;
export const HERO_SLOTS: HeroSlot[] = ['weapon', 'offhand', 'helmet', 'armor', 'cape', 'belt', 'gloves', 'pants', 'boots', 'amulet', 'ring', 'ring2'];
export const FAM_SLOTS: FamSlot[] = ['collar', 'charm'];
export const GEAR_SLOTS: GearSlot[] = [...HERO_SLOTS, ...FAM_SLOTS];
/** Every kind of gear that can drop. */
export const ITEM_SLOTS: ItemSlot[] = ['weapon', 'offhand', 'helmet', 'armor', 'cape', 'belt', 'gloves', 'pants', 'boots', 'amulet', 'ring', 'collar', 'charm'];

/**
 * Weapons by how they're used — the one in hand decides how the hero attacks:
 * onehand (sword, axe, mace: quick melee), twohand (greataxe, greatsword, warhammer: heavy melee),
 * bow (arrows), staff (magic bolts).
 */
export type WeaponType = 'onehand' | 'twohand' | 'bow' | 'staff';
export const WEAPON_TYPES: WeaponType[] = ['onehand', 'twohand', 'bow', 'staff'];

export const WEAPON_INFO: Record<WeaponType, { label: string; icon: string; nouns: string[] }> = {
  onehand: { label: 'One-handed', icon: ico('items/onehand'), nouns: ['Arming Sword', 'Hand Axe', 'Flanged Mace', 'Broadsword', 'War Pick', 'Falchion'] },
  twohand: { label: 'Two-handed', icon: ico('items/twohand'), nouns: ['Greataxe', 'Greatsword', 'Warhammer', 'Halberd', 'Maul', 'Spear-Staff'] },
  bow: { label: 'Bow', icon: '🏹', nouns: ['Elmwood Bow', 'Yew Longbow', 'Moonwood Bow', 'Hunter’s Recurve'] },
  staff: { label: 'Staff', icon: ico('items/staff'), nouns: ['Oak Staff', 'Crystal Staff', 'Rune Staff', 'Gnarled Staff', 'Star Rod', 'Ember Wand'] },
};

/** Cloth and leather of this level on have the circle stitched in with gold thread. */
export const GOLD_THREAD = 9;

/**
 * The longest spell a thing can hold (letters; 0: none). A circle needs a surface that keeps its shape, and a
 * bigger spell a bigger circle. Each thing holds one; the familiar's hold none.
 */
export function spellLetters(it: Pick<Item, 'slot' | 'weapon' | 'art' | 'level' | 'name'>): 0 | 1 | 2 | 4 {
  const { hard } = MATERIALS[materialOf(it)];
  if (it.slot === 'collar' || it.slot === 'charm' || (!hard && it.level < GOLD_THREAD)) return 0;
  if (isJewel(it) || it.slot === 'gloves' || it.slot === 'boots') return 1;
  return it.weapon === 'staff' || it.weapon === 'twohand' || (hard && it.slot === 'armor') ? 4 : 2;
}
/** Too small for anyone but the jeweller to put a circle on. */
export const isJewel = (it: { slot: ItemSlot }): boolean => it.slot === 'ring' || it.slot === 'amulet';

/** Can gear of kind `item` be worn in place `place`? (A ring fits either ring finger.) */
export function fits(item: ItemSlot, place: GearSlot): boolean {
  return item === place || (item === 'ring' && place === 'ring2');
}

/** The kind of gear a place takes. */
export function kindFor(place: GearSlot): ItemSlot {
  return place === 'ring2' ? 'ring' : place;
}

export type Rarity = 'common' | 'rare' | 'epic';
export const RARITIES: Rarity[] = ['common', 'rare', 'epic'];

export type StatKey =
  | 'damage' // of the weapon, +%
  | 'attackSpeed' // shots per second, +%
  | 'crit' // chance of a double-damage shot, %
  | 'maxHp' // flat
  | 'armor' // damage taken, −%
  | 'moveSpeed' // +%
  | 'maxMana' // flat
  | 'manaRegen' // mana per second, flat
  | 'staminaRegen' // faster stamina, +%
  | 'famPower' // familiar damage (bites, pounces, spells), +%
  | 'famCooldown' // familiar spell cooldowns, −%
  | 'famSpeed'; // familiar move speed, +%

export type Stats = Partial<Record<StatKey, number>>;

export interface Item {
  kind: 'item';
  id: number;
  slot: ItemSlot;
  /** Weapons: how it's used. */
  weapon?: WeaponType;
  rarity: Rarity;
  /** How good its kind of work is, 1 … 10 (GEAR_LEVELS says where each is found). */
  level: number;
  name: string;
  stats: Stats;
  /** Painted icon (1–10, public/art/items/<slot>-<art>.webp) for kinds that have them. */
  art?: number;
  /** The spells copied onto it, for good (one; things from older saves may have two). */
  spells?: Inscribed[];
  /** Gold it's worth (the merchant's price; sells for a share of it). */
  value: number;
}

export type PotionKind = 'health' | 'mana';
export interface Potion {
  kind: 'potion';
  id: number;
  potion: PotionKind;
  /** How many stand in this square (one, if not said; at most STACK). */
  n?: number;
  /** What one is worth. */
  value: number;
}

/** Potions of a kind share a square of the bag, up to this many. */
export const STACK = 10;

export type BagEntry = Item | Potion;

/** How many things are in a square. */
export const countOf = (e: { kind: string; n?: number }): number => (e.kind === 'potion' || e.kind === 'part' ? (e.n ?? 1) : 1);

export const POTIONS: Record<PotionKind, { name: string; icon: string; amount: number; value: number; color: number }> = {
  health: { name: 'Health Potion', icon: ico('items/potion-health'), amount: 40, value: 18, color: 0xff2436 },
  mana: { name: 'Mana Potion', icon: ico('items/potion-mana'), amount: 50, value: 18, color: 0x3a78ff },
};

/** A health potion gives at least this share of the hero's health: it still counts on the last levels. */
export const POTION_SHARE = 1 / 3;

export const SLOT_INFO: Record<ItemSlot | 'ring2', { label: string; icon: string; nouns: string[]; stats: StatKey[]; familiar: boolean }> = {
  weapon: { label: 'Weapon', icon: '⚔️', nouns: [], stats: ['damage', 'attackSpeed', 'crit'], familiar: false },
  offhand: { label: 'Off-hand', icon: ico('items/offhand'), nouns: ['Hunting Knife', 'Elven Dagger', 'Fletcher’s Quiver', 'Wooden Buckler'], stats: ['damage', 'crit', 'armor', 'attackSpeed'], familiar: false },
  helmet: { label: 'Helmet', icon: '🪖', nouns: ['Leather Cap', 'Ranger’s Hood', 'Leaf Circlet', 'Horned Helm'], stats: ['maxHp', 'armor', 'manaRegen', 'maxMana'], familiar: false },
  cape: { label: 'Cape', icon: '🧣', nouns: ['Woolen Cloak', 'Ranger’s Cape', 'Leafweave Mantle', 'Shadow Cloak'], stats: ['armor', 'moveSpeed', 'manaRegen'], familiar: false },
  belt: { label: 'Belt', icon: '🪢', nouns: ['Leather Belt', 'Hunter’s Girdle', 'Studded Belt', 'Rune Sash'], stats: ['maxHp', 'staminaRegen', 'damage'], familiar: false },
  gloves: { label: 'Gloves', icon: '🧤', nouns: ['Archer’s Gloves', 'Leather Bracers', 'Silk Gloves', 'Hawk Grips'], stats: ['attackSpeed', 'crit', 'damage'], familiar: false },
  armor: { label: 'Armor', icon: '🦺', nouns: ['Leather Jerkin', 'Ranger’s Coat', 'Leafweave Vest', 'Scale Tunic'], stats: ['maxHp', 'armor', 'moveSpeed'], familiar: false },
  pants: { label: 'Pants', icon: '👖', nouns: [], stats: ['armor', 'maxHp', 'staminaRegen'], familiar: false },
  boots: { label: 'Boots', icon: '👢', nouns: ['Soft Boots', 'Trail Boots', 'Wind Treads', 'Elven Boots'], stats: ['moveSpeed', 'staminaRegen', 'maxHp'], familiar: false },
  amulet: { label: 'Amulet', icon: '📿', nouns: ['Acorn Amulet', 'Moonstone Pendant', 'Rune Locket', 'Star Charm'], stats: ['manaRegen', 'maxMana', 'maxHp', 'damage', 'crit'], familiar: false },
  ring: { label: 'Ring', icon: '💍', nouns: ['Silver Ring', 'Jade Band', 'Signet Ring', 'Ember Ring'], stats: ['crit', 'attackSpeed', 'manaRegen', 'maxMana', 'damage'], familiar: false },
  ring2: { label: 'Ring', icon: '💍', nouns: [], stats: [], familiar: false },
  collar: { label: 'Collar', icon: ico('items/collar'), nouns: ['Leaf Collar', 'Braided Collar', 'Bell Collar', 'Shell Collar'], stats: ['famPower', 'famSpeed', 'famCooldown'], familiar: true },
  charm: { label: 'Charm', icon: ico('items/charm'), nouns: ['Lucky Charm', 'Clover Token', 'Tide Pebble', 'Spirit Feather'], stats: ['famCooldown', 'famPower', 'famSpeed'], familiar: true },
};

/**
 * Gear with one picture for each model (painted, or for the pants photographed): each one's name, and the pictures from plain to gilded (common, rare,
 * epic): one after the other, they are the ten levels of gear. `unique`: one of a kind, no part of a set; now and then
 * (`UNIQUE_ODDS`) a find of any level is one of these instead, with stats of its own (uniques.ts).
 */
export const ITEM_ART: Partial<Record<ItemSlot | WeaponType, { names: string[]; byRarity: Record<Rarity, number[]>; unique?: number[] }>> = {
  bow: {
    names: ['Elmwood Bow', 'Hunter’s Recurve', 'Oaken Warbow', 'Ivory Bow', 'Moonsteel Bow', 'Short Hunting Bow', 'Sylvan Bow', 'Plumwood Bow', 'Crystal-Grip Bow', 'Nightgold Bow', 'Antler Bow', 'Dragonwing Bow', 'Bamboo Bow', 'Thornwood Bow'],
    byRarity: { common: [1, 2, 3, 6], rare: [4, 7, 8, 9], epic: [5, 9, 10] },
    unique: [11, 12, 13, 14],
  },
  armor: {
    names: ['Steel Breastplate', 'Bronze Cuirass', 'Ironclad Vest', 'Gilded White Plate', 'Banded Bluemail', 'Copper Lamellar', 'Riveted Ranger Coat', 'Plum Knight Plate', 'Sky Knight Armor', 'Black-and-Gold Armor', 'Dragonscale Vest', 'Living-Bark Cuirass', 'Rib-Bone Armor', 'Harlequin Jerkin', 'Hunter’s Vest',
      // Starting clothes, one for each hero (never found: in neither list below).
      'Trail Jerkin', 'Squire’s Jerkin', 'Apprentice’s Robe', 'Hillfolk Vest', 'Drover’s Jerkin', 'Burrow Jerkin', 'Tinker’s Apron'],
    byRarity: { common: [1, 2, 6, 7], rare: [3, 4, 5, 8], epic: [9, 10] },
    unique: [11, 12, 13, 14, 15],
  },
  // (A pair for each armour, in the same order and of the same level.)
  pants: {
    names: ['Steel-Knee Breeches', 'Bronze-Laced Trousers', 'Crimson Breeches', 'Gilded White Leggings', 'Banded Blue Hose', 'Copper Lamellar Leggings', 'Riveted Ranger Trousers', 'Plum Quilted Leggings', 'Sky Knight Cuisses', 'Black-and-Gold Legplates', 'Starry Pantaloons', 'Patched Work Trousers', 'Tiger-Stripe Leggings', 'Shaggy Faun Breeches', 'Hunter’s Trousers',
      'Trail Trousers', 'Squire’s Trousers', 'Apprentice’s Trousers', 'Hillfolk Trousers', 'Drover’s Trousers', 'Burrow Trousers', 'Tinker’s Trousers'],
    byRarity: { common: [1, 2, 6, 7], rare: [3, 4, 5, 8], epic: [9, 10] },
    unique: [11, 12, 13, 14, 15],
  },
  helmet: {
    names: ['Wool Cap', 'Ranger’s Hood', 'Kettle Helm', 'Adventurer’s Hat', 'Wizard’s Hat', 'Aviator Cap', 'Plum Hood', 'Knight’s Helm', 'Golden Circlet', 'Black-and-Gold Helm', 'Copper Helm', 'Raven Helm', 'Stag Helm', 'Ram-Horn Helm', 'Winged Helm', 'Hunter’s Circlet'],
    // (The circlet is only a quest's now: lair.ts.)
    byRarity: { common: [1, 2, 3, 4], rare: [5, 6, 7, 11], epic: [8, 10] },
    unique: [12, 13, 14, 15, 16],
  },
  boots: {
    names: ['Soft Boots', 'Cuffed Boots', 'Riding Boots', 'Laced Boots', 'Elven Boots', 'Buckled Bluesteel Boots', 'Wrapped Boots', 'Copper Greaves', 'Knight’s Sabatons', 'Black-and-Gold Boots', 'Yellow Rain Boots', 'Genie Slippers', 'Snow Boots', 'Crocodile Boots', 'Hunter’s Boots'],
    byRarity: { common: [1, 2, 4, 7], rare: [3, 5, 6, 8], epic: [9, 10] },
    unique: [11, 12, 13, 14, 15],
  },
  gloves: {
    names: ['Leather Gloves', 'Silk Gloves', 'Fingerless Grips', 'Padded Gloves', 'Forest Gauntlets', 'Studded Bluesteel Gloves', 'Wrapped Gloves', 'Copper Gauntlets', 'Knight’s Gauntlets', 'Black-and-Gold Gauntlets', 'Candy-Stripe Gloves', 'Sea-Glass Gauntlets', 'Bumblebee Gloves', 'Magma Gauntlets', 'Hunter’s Gloves'],
    byRarity: { common: [1, 2, 3, 4], rare: [5, 6, 7, 8], epic: [9, 10] },
    unique: [11, 12, 13, 14, 15],
  },
  cape: {
    names: ['Hooded Capelet', 'Traveler’s Cloak', 'Crimson Wrap', 'Gilded White Mantle', 'Ranger’s Hooded Cloak', 'Midnight Capelet', 'Plum Shawl Cloak', 'Ember Mantle', 'Frost Cloak', 'Black-and-Gold Cloak', 'Peacock Cloak', 'Batwing Cape', 'Rose-Petal Cape', 'Wolf-Fur Mantle', 'Hunter’s Cloak'],
    byRarity: { common: [1, 2, 3, 6], rare: [4, 5, 7, 8], epic: [9, 10] },
    unique: [11, 12, 13, 14, 15],
  },
  amulet: {
    names: ['Pebble Pendant', 'Copper Medallion', 'Silver Bar Charm', 'Sky Pendant', 'Jade Bead Necklace', 'Emerald Chain', 'Moonstone Choker', 'Amber Collar Necklace', 'Starsapphire Necklace', 'Black-and-Gold Necklace', 'Acorn Pendant', 'Seashell Necklace', 'Dragon-Tooth Necklace', 'Little Gold Key', 'Hunter’s Amulet'],
    byRarity: { common: [1, 2, 3, 4], rare: [5, 6, 7, 8], epic: [9, 10] },
    unique: [11, 12, 13, 14, 15],
  },
  ring: {
    names: ['Silver Band', 'Copper Band', 'Ruby Signet', 'Sapphire Ring', 'Twin Bands', 'Emerald Ring', 'Moonstone Ring', 'Amber Ring', 'Starsapphire Ring', 'Black-and-Gold Ring', 'Twig Ring', 'Serpent Ring', 'Daisy Ring', 'Fallen-Star Ring', 'Hunter’s Ring'],
    byRarity: { common: [1, 2, 4, 5], rare: [3, 6, 7, 8], epic: [9, 10] },
    unique: [11, 12, 13, 14, 15],
  },
  belt: {
    names: ['Leather Belt', 'Sand Sash', 'Ring-Buckle Belt', 'Ivory Gem Belt', 'Ranger’s Double Belt', 'Adventurer’s Pouch Belt', 'Laced Corset Belt', 'Bronze Plate Belt', 'Knight’s Girdle', 'Black-and-Gold Girdle', 'Flowering Vine Belt', 'Sailor’s Rope Belt', 'Champion’s Belt', 'Potion Belt', 'Hunter’s Belt'],
    byRarity: { common: [1, 2, 3, 6], rare: [4, 5, 7, 8], epic: [9, 10] },
    unique: [11, 12, 13, 14, 15],
  },
};

/** Each stat: its size on a common level-1 item, a cap on the total, and how it reads. */
export const STAT_INFO: Record<StatKey, { base: number; cap: number; label: (v: number) => string }> = {
  damage: { base: 0.08, cap: 1.5, label: (v) => `+${pct(v)} damage` },
  attackSpeed: { base: 0.08, cap: 0.6, label: (v) => `+${pct(v)} attack speed` },
  crit: { base: 0.05, cap: 0.5, label: (v) => `${pct(v)} critical shots` },
  maxHp: { base: 15, cap: 150, label: (v) => `+${Math.round(v)} max health` },
  armor: { base: 0.06, cap: 0.5, label: (v) => `−${pct(v)} damage taken` },
  moveSpeed: { base: 0.06, cap: 0.4, label: (v) => `+${pct(v)} move speed` },
  maxMana: { base: 10, cap: 100, label: (v) => `+${Math.round(v)} max mana` },
  manaRegen: { base: 0.3, cap: 3, label: (v) => `+${v.toFixed(1)} mana / s` },
  staminaRegen: { base: 0.12, cap: 1, label: (v) => `+${pct(v)} stamina regen` },
  famPower: { base: 0.12, cap: 1.5, label: (v) => `+${pct(v)} familiar damage` },
  famCooldown: { base: 0.1, cap: 0.5, label: (v) => `−${pct(v)} familiar cooldowns` },
  famSpeed: { base: 0.08, cap: 0.5, label: (v) => `+${pct(v)} familiar speed` },
};

/** Each stat's short name, and a value of it on its own (the merchant's comparison). */
export const STAT_NAME: Record<StatKey, string> = {
  damage: 'Damage',
  attackSpeed: 'Attack speed',
  crit: 'Critical hits',
  maxHp: 'Health',
  armor: 'Armor',
  moveSpeed: 'Speed',
  maxMana: 'Mana',
  manaRegen: 'Mana a second',
  staminaRegen: 'Stamina',
  famPower: 'Familiar damage',
  famCooldown: 'Quicker spells',
  famSpeed: 'Familiar speed',
};
export const statValue = (k: StatKey, v: number): string => (k === 'maxHp' || k === 'maxMana' ? `${Math.round(v)}` : k === 'manaRegen' ? v.toFixed(1) : pct(v));

const SUFFIX: Record<StatKey, string> = {
  damage: 'of Might',
  attackSpeed: 'of Swiftness',
  crit: 'of the Hawk',
  maxHp: 'of Vigor',
  armor: 'of Stone',
  moveSpeed: 'of the Wind',
  maxMana: 'of the Moon',
  manaRegen: 'of Stars',
  staminaRegen: 'of the Spring',
  famPower: 'of the Pack',
  famCooldown: 'of Patience',
  famSpeed: 'of the Fox',
};

export const RARITY_INFO: Record<Rarity, { label: string; color: string; stats: number; power: number; value: number }> = {
  common: { label: 'Common', color: '#e8e2d4', stats: 1, power: 1, value: 20 },
  rare: { label: 'Rare', color: '#5ea8ff', stats: 2, power: 1.2, value: 60 },
  epic: { label: 'Epic', color: '#c77dff', stats: 2, power: 1.4, value: 150 },
};

function pct(v: number): string {
  return `${Math.round(v * 100)}%`;
}

let nextId = 1;
/** A fresh id for anything put in the bag. */
/** Things from a saved run have numbers already: new ones come after them. */
export function idsAfter(list: readonly ({ id: number } | null | undefined)[]): void {
  for (const it of list) if (it && it.id >= nextId) nextId = it.id + 1;
}

export function newId(): number {
  return nextId++;
}

/** Which art set an item uses (weapons: by type). */
export function artKey(it: { slot: ItemSlot; weapon?: WeaponType }): ItemSlot | WeaponType {
  return it.slot === 'weapon' ? (it.weapon ?? 'onehand') : it.slot;
}

/** The names of a kind's models, in order. */
export function modelNames(key: Exclude<ItemSlot, 'weapon'> | WeaponType): string[] {
  if (key === 'charm') return [...SLOT_INFO.charm.nouns, 'Lantern Charm']; // (the fox's present)
  return ITEM_ART[key]?.names ?? [...(key in WEAPON_INFO ? WEAPON_INFO[key as WeaponType].nouns : SLOT_INFO[key as ItemSlot].nouns), ...(UNIQUE_NOUNS[key] ?? [])];
}
/** Which of its kind's models a thing is (from 1): its picture's number, or its name's place among them. */
export function modelNumber(it: Pick<Item, 'slot' | 'weapon' | 'art' | 'name'>): number {
  if (it.art) return it.art;
  // (The longest name that fits: "Leather Belt" isn't "Belt".)
  const names = modelNames(artKey(it) as Exclude<ItemSlot, 'weapon'> | WeaponType);
  const best = names.reduce((b, name, i) => (it.name.startsWith(name) && (b < 0 || name.length > names[b].length) ? i : b), -1);
  return best + 1 || 1;
}
/** What it's made of. */
export const materialOf = (it: Pick<Item, 'slot' | 'weapon' | 'art' | 'name'>): Material => MADE_OF[artKey(it) as Exclude<ItemSlot, 'weapon'> | WeaponType][modelNumber(it) - 1];

/** The icon and label an item shows for its kind (weapons: by type). */
export function kindInfo(it: { slot: ItemSlot; weapon?: WeaponType }): { label: string; icon: string } {
  return it.slot === 'weapon' ? WEAPON_INFO[it.weapon ?? 'onehand'] : SLOT_INFO[it.slot];
}

/**
 * The levels of gear (1 … 10) found on each game level, lowest and highest. Three groups: 1–3 on the first two
 * levels, 4–6 on the next two, 7–10 on the last three. Whatever its rarity, gear of a later group beats the first's.
 */
export const GEAR_LEVELS: readonly [number, number][] = [[1, 2], [2, 3], [4, 5], [5, 6], [7, 8], [8, 9], [9, 10]];
export const MAX_GEAR_LEVEL = 10;
const gearRange = (room: number) => GEAR_LEVELS[Math.max(0, Math.min(GEAR_LEVELS.length - 1, room))];
/** The level of a piece found on game level `room` (0-based). */
export function gearLevel(room: number, rng: () => number): number {
  const [lo, hi] = gearRange(room);
  return lo + Math.floor(rng() * (hi - lo + 1));
}
/** A quest's artifact: one better than anything else on its level. */
export const artifactLevel = (room: number): number => Math.min(MAX_GEAR_LEVEL, gearRange(room)[1] + 1);

/** How big a stat is on gear of this level, against STAT_INFO's base. */
const levelPower = (level: number): number => 0.6 + 0.2 * (level - 1);
/** How many stats a piece has, by rarity: more from the second group on, and again from the third. */
export function statCount(rarity: Rarity, level: number): number {
  return RARITY_INFO[rarity].stats + (rarity === 'epic' ? (level > 3 ? 1 : 0) : rarity === 'rare' ? (level > 6 ? 1 : 0) : level > 3 ? 1 : 0);
}
const gearValue = (rarity: Rarity, level: number): number => Math.round(RARITY_INFO[rarity].value * (1 + 0.15 * (level - 1)));
const rounded = (key: StatKey, v: number): number => (key === 'maxHp' || key === 'maxMana' ? Math.round(v) : Math.round(v * 100) / 100);

/** An artifact as good as an average piece of its rarity on `level`, keeping what it's good at. */
export function artifact(it: Omit<Item, 'kind' | 'id' | 'value' | 'level'>, level: number): Item {
  const has = (Object.entries(it.stats) as [StatKey, number][]).reduce((sum, [k, v]) => sum + v / STAT_INFO[k].base, 0);
  const k = (statCount(it.rarity, level) * RARITY_INFO[it.rarity].power * levelPower(level)) / has;
  const stats = Object.fromEntries((Object.entries(it.stats) as [StatKey, number][]).map(([s, v]) => [s, rounded(s, v * k)])) as Stats;
  return { kind: 'item', id: newId(), ...it, level, stats, value: gearValue(it.rarity, level) };
}

/** A kind's ten pictures from the plainest to the finest: one for each level of gear. */
const ladder = (byRarity: Record<Rarity, number[]>): number[] => [...new Set([...byRarity.common, ...byRarity.rare, ...byRarity.epic])];

/** What is one of a kind among the things without `ITEM_ART`: they come after the kind's nouns, and look the same in every rarity. */
export const UNIQUE_NOUNS: Partial<Record<ItemSlot | WeaponType, readonly string[]>> = {
  onehand: ['Sharktooth Club', 'Bronze Khopesh', 'Duelist’s Rapier', 'Morning Star'],
  twohand: ['Reaper’s Scythe', 'Sea-Green Trident', 'Giant’s Jawbone', 'Anvil Hammer'],
  staff: ['Raven-Skull Staff', 'Lantern Crook', 'Coral Staff', 'Sun-Disc Staff'],
  offhand: ['Trident Dagger', 'Obsidian Knife', 'Lion Shield', 'Snakeskin Quiver', 'Hunter’s Quiver'],
};

/** How often a find is one of a kind. */
const UNIQUE_ODDS = 0.15;
/** A bonus is 0.9 to this many times what its rarity and level say. */
const BEST_ROLL = 1.1;

/** Rolls a piece of gear of `rarity` and `level` (1 … 10) for `slot` (random if not given). */
export function makeItem(rng: () => number, rarity: Rarity, level: number, slot?: ItemSlot, weaponType?: WeaponType): Item {
  const s = slot ?? ITEM_SLOTS[Math.floor(rng() * ITEM_SLOTS.length)];
  const weapon = s === 'weapon' ? (weaponType ?? WEAPON_TYPES[Math.floor(rng() * WEAPON_TYPES.length)]) : undefined;
  const info = weapon ? { ...SLOT_INFO.weapon, nouns: WEAPON_INFO[weapon].nouns } : SLOT_INFO[s];
  const r = RARITY_INFO[rarity];
  // A painted picture (and the name that goes with it), where this kind has them.
  const artSet = ITEM_ART[weapon ?? s];
  const odd = artSet?.unique && rng() < UNIQUE_ODDS ? artSet.unique : null;
  const art = odd ? odd[Math.floor(rng() * odd.length)] : artSet ? ladder(artSet.byRarity)[level - 1] : undefined;
  const own = UNIQUE_NOUNS[weapon ?? s];
  const nouns = own && rng() < UNIQUE_ODDS ? own : info.nouns;
  const noun = art && artSet ? artSet.names[art - 1] : nouns[Math.floor(rng() * nouns.length)];
  // What's one of a kind has bonuses of its own, always at their best; the others roll theirs.
  const set: readonly StatKey[] | undefined = UNIQUE_STATS[noun];
  const pool = [...(set ?? info.stats)];
  const stats: Stats = {};
  const scale = r.power * levelPower(level);
  const count = Math.min(statCount(rarity, level), pool.length);
  for (let i = 0; i < count; i++) {
    const key = pool.splice(set ? 0 : Math.floor(rng() * pool.length), 1)[0];
    stats[key] = rounded(key, STAT_INFO[key].base * scale * (set ? BEST_ROLL : 0.9 + rng() * (BEST_ROLL - 0.9)));
  }
  const top = (Object.keys(stats) as StatKey[])[0];
  const name = rarity === 'common' ? noun : `${noun} ${SUFFIX[top]}`;
  return { kind: 'item', id: newId(), slot: s, ...(weapon ? { weapon } : {}), rarity, level, name, stats, value: gearValue(rarity, level), ...(art ? { art } : {}) };
}

export function makePotion(potion: PotionKind, n = 1): Potion {
  return { kind: 'potion', id: newId(), potion, value: POTIONS[potion].value, ...(n > 1 ? { n } : {}) };
}

/** Rarity for a drop: `odds` are the chances of [common, rare, epic]. */
export function rollRarity(rng: () => number, odds: [number, number, number]): Rarity {
  let x = rng() * (odds[0] + odds[1] + odds[2]);
  for (let i = 0; i < 3; i++) if ((x -= odds[i]) < 0) return RARITIES[i];
  return 'common';
}

/** Totals from everything worn (each stat capped). */
export function totalStats(items: readonly (Item | null)[]): Required<Stats> {
  const out = Object.fromEntries((Object.keys(STAT_INFO) as StatKey[]).map((k) => [k, 0])) as Required<Stats>;
  for (const it of items) if (it) for (const [k, v] of Object.entries(it.stats) as [StatKey, number][]) out[k] += v;
  for (const k of Object.keys(out) as StatKey[]) out[k] = Math.min(out[k], STAT_INFO[k].cap);
  return out;
}

/** Lines describing an item's stats. */
export function statLines(stats: Stats): string[] {
  return (Object.entries(stats) as [StatKey, number][]).map(([k, v]) => STAT_INFO[k].label(v));
}

/** One number for how good a piece of gear is: each stat against a common level-1 roll, added up. */
export function itemScore(it: Item | null): number {
  if (!it) return 0;
  return (Object.entries(it.stats) as [StatKey, number][]).reduce((sum, [k, v]) => sum + v / STAT_INFO[k].base, 0);
}

/** Would wearing `it` beat what's worn now (an empty place counts as worse)? */
export function beats(it: Item, g: Record<GearSlot, Item | null>): boolean {
  const worn = it.slot === 'ring' ? (g.ring && g.ring2 ? (itemScore(g.ring) < itemScore(g.ring2) ? g.ring : g.ring2) : null) : g[it.slot];
  return itemScore(it) > itemScore(worn) + 0.01;
}

/** What the merchant pays for something (a share of its worth; for one potion of a stack). */
export function sellPrice(e: BagEntry): number {
  return Math.max(1, Math.floor(e.value * 0.3));
}
