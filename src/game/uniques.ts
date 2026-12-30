import type { StatKey } from './items';

/** What a few of them do besides: a rule of their own, whatever their rarity and level. */
export type GearRule = 'sip' | 'sure' | 'fireproof' | 'twice' | 'reap' | 'key' | 'light';
export const GEAR_RULES: Record<string, { rule: GearRule; words: string }> = {
  'Potion Belt': { rule: 'sip', words: 'Potions give half as much again' },
  'Snow Boots': { rule: 'sure', words: 'Nothing slows you: no web, no ice, no acid' },
  'Genie Slippers': { rule: 'light', words: 'Jumping and climbing cost no stamina' },
  'Magma Gauntlets': { rule: 'fireproof', words: 'Burning ground doesn’t hurt you' },
  'Dragon-Tooth Necklace': { rule: 'twice', words: 'After a close dodge, two strong blows instead of one' },
  'Little Gold Key': { rule: 'key', words: 'Twice the gold in every chest' },
  'Reaper’s Scythe': { rule: 'reap', words: 'Every foe you beat gives back 5 mana' },
};
/** The rule of the thing of this name (a finer one is called "… of Might" as well). */
export const ruleOf = (name: string): { rule: GearRule; words: string } | null => Object.entries(GEAR_RULES).find(([n]) => name.startsWith(n))?.[1] ?? null;
/** Mana for each foe beaten (`reap`), and how much more is in a potion (`sip`). */
export const REAP_MANA = 5;
export const SIP = 1.5;

/**
 * What everything one of a kind is good at (by name: `unique` and `UNIQUE_NOUNS` in items.ts), the main thing first.
 * How many of the three it has goes by its rarity and level like any other piece's, so a common one from the first
 * levels has only the first; and each is always as good as that rarity and level can be. They may be things its kind
 * never has otherwise: a shield that gives health, a scythe that gives mana.
 */
export const UNIQUE_STATS: Record<string, readonly [StatKey, StatKey, StatKey]> = {
  // Bows
  'Antler Bow': ['damage', 'maxHp', 'staminaRegen'],
  'Dragonwing Bow': ['crit', 'damage', 'moveSpeed'],
  'Bamboo Bow': ['attackSpeed', 'moveSpeed', 'crit'],
  'Thornwood Bow': ['damage', 'crit', 'armor'],
  // One-handed
  'Sharktooth Club': ['damage', 'crit', 'maxHp'],
  'Bronze Khopesh': ['damage', 'attackSpeed', 'armor'],
  'Duelist’s Rapier': ['attackSpeed', 'crit', 'moveSpeed'],
  'Morning Star': ['damage', 'armor', 'staminaRegen'],
  // Two-handed
  'Reaper’s Scythe': ['crit', 'damage', 'manaRegen'],
  'Sea-Green Trident': ['attackSpeed', 'damage', 'maxMana'],
  'Giant’s Jawbone': ['damage', 'maxHp', 'staminaRegen'],
  'Anvil Hammer': ['damage', 'armor', 'maxHp'],
  // Staffs
  'Raven-Skull Staff': ['crit', 'damage', 'manaRegen'],
  'Lantern Crook': ['manaRegen', 'damage', 'famPower'],
  'Coral Staff': ['maxMana', 'damage', 'maxHp'],
  'Sun-Disc Staff': ['damage', 'attackSpeed', 'maxMana'],
  // Off-hand
  'Trident Dagger': ['armor', 'attackSpeed', 'crit'],
  'Obsidian Knife': ['crit', 'damage', 'attackSpeed'],
  'Lion Shield': ['armor', 'maxHp', 'damage'],
  'Snakeskin Quiver': ['attackSpeed', 'crit', 'moveSpeed'],
  // Helmets
  'Raven Helm': ['crit', 'manaRegen', 'moveSpeed'],
  'Stag Helm': ['maxHp', 'staminaRegen', 'armor'],
  'Ram-Horn Helm': ['armor', 'damage', 'maxHp'],
  'Winged Helm': ['moveSpeed', 'attackSpeed', 'maxMana'],
  // Armour
  'Dragonscale Vest': ['armor', 'maxHp', 'damage'],
  'Living-Bark Cuirass': ['maxHp', 'armor', 'manaRegen'],
  'Rib-Bone Armor': ['armor', 'crit', 'damage'],
  'Harlequin Jerkin': ['moveSpeed', 'crit', 'maxHp'],
  // Pants
  'Starry Pantaloons': ['maxMana', 'manaRegen', 'armor'],
  'Patched Work Trousers': ['maxHp', 'staminaRegen', 'armor'],
  'Tiger-Stripe Leggings': ['attackSpeed', 'moveSpeed', 'maxHp'],
  'Shaggy Faun Breeches': ['staminaRegen', 'moveSpeed', 'maxHp'],
  // Capes
  'Peacock Cloak': ['maxMana', 'armor', 'crit'],
  'Batwing Cape': ['moveSpeed', 'crit', 'armor'],
  'Rose-Petal Cape': ['manaRegen', 'maxHp', 'moveSpeed'],
  'Wolf-Fur Mantle': ['armor', 'maxHp', 'famPower'],
  // Belts
  'Flowering Vine Belt': ['maxHp', 'manaRegen', 'staminaRegen'],
  'Sailor’s Rope Belt': ['staminaRegen', 'maxHp', 'moveSpeed'],
  'Champion’s Belt': ['damage', 'maxHp', 'armor'],
  'Potion Belt': ['maxMana', 'maxHp', 'manaRegen'],
  // Gloves
  'Candy-Stripe Gloves': ['attackSpeed', 'moveSpeed', 'crit'],
  'Sea-Glass Gauntlets': ['maxMana', 'attackSpeed', 'armor'],
  'Bumblebee Gloves': ['attackSpeed', 'damage', 'staminaRegen'],
  'Magma Gauntlets': ['damage', 'armor', 'crit'],
  // Boots
  'Yellow Rain Boots': ['armor', 'moveSpeed', 'maxHp'],
  'Genie Slippers': ['moveSpeed', 'manaRegen', 'maxMana'],
  'Snow Boots': ['maxHp', 'armor', 'moveSpeed'],
  'Crocodile Boots': ['moveSpeed', 'damage', 'armor'],
  // Amulets
  'Acorn Pendant': ['maxHp', 'manaRegen', 'staminaRegen'],
  'Seashell Necklace': ['maxMana', 'manaRegen', 'maxHp'],
  'Dragon-Tooth Necklace': ['damage', 'crit', 'maxHp'],
  'Little Gold Key': ['moveSpeed', 'crit', 'maxMana'],
  // Rings
  'Twig Ring': ['manaRegen', 'maxHp', 'staminaRegen'],
  'Serpent Ring': ['crit', 'attackSpeed', 'damage'],
  'Daisy Ring': ['maxHp', 'manaRegen', 'moveSpeed'],
  'Fallen-Star Ring': ['maxMana', 'damage', 'crit'],
  // The Hunter's set: all an archer needs
  'Hunter’s Circlet': ['crit', 'maxHp', 'manaRegen'],
  'Hunter’s Vest': ['maxHp', 'crit', 'armor'],
  'Hunter’s Cloak': ['moveSpeed', 'armor', 'crit'],
  'Hunter’s Belt': ['maxHp', 'damage', 'staminaRegen'],
  'Hunter’s Gloves': ['attackSpeed', 'crit', 'damage'],
  'Hunter’s Trousers': ['armor', 'staminaRegen', 'moveSpeed'],
  'Hunter’s Boots': ['moveSpeed', 'staminaRegen', 'crit'],
  'Hunter’s Amulet': ['damage', 'manaRegen', 'maxHp'],
  'Hunter’s Ring': ['crit', 'damage', 'attackSpeed'],
  'Hunter’s Quiver': ['damage', 'attackSpeed', 'crit'],
};
