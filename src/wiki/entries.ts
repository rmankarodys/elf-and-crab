import { GEAR_KEYS, gearCount, gearName, pictureOf, type GearKey } from '../game/gearModels';
import { GEAR_LEVELS, ITEM_ART, SLOT_INFO, UNIQUE_NOUNS, WEAPON_INFO, artKey, isJewel, materialOf, spellLetters, type Item, type ItemSlot, type StatKey, type WeaponType } from '../game/items';
import type { Material } from '../game/materials';
import { heartroot } from '../game/places';
import { UNIQUE_STATS } from '../game/uniques';
import { QUESTS } from '../quests';
import { TREASURES } from '../quests/lair';

/** What the wiki tells of each piece of gear, read from the game's own lists. */
export interface Entry {
  key: GearKey;
  name: string;
  picture: string;
  material: Material;
  /** The longest spell it holds (letters), and who puts it in. */
  letters: number;
  jeweller: boolean;
  /** Its gear level (0: any), where it's found, or whose reward it is. */
  level: number;
  from: string;
  stats: readonly StatKey[];
}

const weaponOf = (key: GearKey): WeaponType | undefined => (key in WEAPON_INFO ? (key as WeaponType) : undefined);
export const kindName = (key: GearKey): string => (weaponOf(key) ? WEAPON_INFO[key as WeaponType].label : SLOT_INFO[key as ItemSlot].label);

/** The levels of the game (from 1) where gear of level `l` lies about. */
const foundOn = (l: number): number[] => GEAR_LEVELS.flatMap(([lo, hi], i) => (l >= lo && l <= hi ? [i + 1] : []));

function entry(key: GearKey, n: number): Entry {
  const [weapon, name] = [weaponOf(key), gearName({ key, n })];
  const slot: ItemSlot = weapon ? 'weapon' : (key as ItemSlot);
  const art = ITEM_ART[key];
  const ladder = art ? [...new Set([...art.byRarity.common, ...art.byRarity.rare, ...art.byRarity.epic])] : [];
  const level = art && !art.unique?.includes(n) ? ladder.indexOf(n) + 1 : 0;
  const unique = !!art?.unique?.includes(n) || !!UNIQUE_NOUNS[key]?.includes(name);
  const starting = (key === 'armor' || key === 'pants') && n >= 16;
  const thing = { slot, weapon, name, art: art ? n : undefined, level: level || 1 };
  const from = name === 'Lantern Charm' ? 'The fox’s present' : starting ? 'Starting clothes, never found' : unique ? 'One of a kind, on any level' : level ? `Gear level ${level} · found on level ${foundOn(level).join(' and ')}` : 'Any level, in three finishes';
  return { key, name, picture: pictureOf({ ...thing, rarity: 'common' }), material: materialOf(thing), letters: spellLetters(thing), jeweller: isJewel(thing), level, from, stats: UNIQUE_STATS[name] ?? (weapon ? SLOT_INFO.weapon.stats : SLOT_INFO[slot].stats) };
}

function reward(it: Pick<Item, 'slot' | 'weapon' | 'name' | 'art' | 'rarity' | 'stats'>, level: number, from: string): Entry {
  const thing = { ...it, level };
  return { key: artKey(it) as GearKey, name: it.name, picture: pictureOf(it), material: materialOf(it), letters: spellLetters(thing), jeweller: isJewel(it), level: 0, from, stats: Object.keys(it.stats) as StatKey[] };
}

/** Every piece of gear there is, kind by kind; what quests give comes last in its kind. */
export function gear(): Entry[] {
  const rewards = [
    ...Object.values(QUESTS).flatMap((q) => (q.item ? [reward(q.item, 1, `Quest: ${q.name}`)] : [])),
    ...TREASURES.map((t) => reward(t, 1, 'The Dwarves’ Vault: one of three')),
    reward(heartroot(), 1, 'The chest under the Great Oak'),
    reward({ slot: 'weapon', weapon: 'onehand', name: 'Aldric’s Oath', rarity: 'epic', stats: { damage: 1, crit: 1 } }, 1, 'Sir Aldric’s tomb'),
  ];
  return GEAR_KEYS.flatMap((key) => [...Array.from({ length: gearCount(key) }, (_, i) => entry(key, i + 1)), ...rewards.filter((r) => r.key === key)]);
}
