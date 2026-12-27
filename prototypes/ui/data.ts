/** A run in the middle of the game, on the game's own rules: its bag, merchant, levels and spells. The numbers are made up. */
import { DEFAULT_KEYS } from '../../src/game/abilities';
import { HEROES, type HeroClass } from '../../src/game/heroes';
import { Inventory, makeStock } from '../../src/game/inventory';
import { makeItem, makePotion, type GearSlot, type ItemSlot, type Rarity } from '../../src/game/items';
import { Leveling } from '../../src/game/progression';
import { KITS, type SkillId } from '../../src/game/skills';
import { HERO_MAGIC, type SpellKey } from '../../src/game/spells';
import { mulberry32 } from '../../src/util/rng';

const rng = mulberry32(11);
export const inv = new Inventory();
const gear = (slot: ItemSlot, rarity: Rarity, level = 4) => makeItem(rng, rarity, level, slot, slot === 'weapon' ? 'bow' : undefined);
for (const [slot, rarity] of [['weapon', 'rare'], ['armor', 'common'], ['boots', 'common'], ['cape', 'common'], ['ring', 'common'], ['ring', 'rare'], ['collar', 'common']] as [ItemSlot, Rarity][]) {
  inv.add(gear(slot, rarity, 2));
  inv.apply({ op: 'equip', i: 0 }, null);
}
for (const e of [makePotion('health'), makePotion('mana'), gear('boots', 'rare'), gear('ring', 'epic'), gear('helmet', 'rare'), gear('gloves', 'common'), gear('charm', 'rare'), gear('weapon', 'common')]) inv.add(e);
inv.addGold(500);
export const stock = makeStock(4, mulberry32(5));

export const lv = new Leveling();
lv.xp = 8300;
for (const s of ['roll', 'doubleshot', 'headshot', 'roll', 'doubleshot', 'roll', 'bagskytt', 'headshot'] as SkillId[]) lv.learn('elf', s);

export const hero: HeroClass = 'elf';
export const kit = KITS[hero];
export const magic = { room: HERO_MAGIC[hero].active, schools: HERO_MAGIC[hero].schools, ready: ['gust', 'skyDrop'] as SpellKey[], known: { gust: 3, haste: 1, skyDrop: 2, fireball: 1, tidalWave: 2, flash: 1 } as Partial<Record<SpellKey, number>> };
export const run = { hp: 90, max: HEROES[hero].hp, mana: 100, stam: 4, keys: [...DEFAULT_KEYS], hero: hero as HeroClass, cd: {} as Partial<Record<SkillId, number>>, volley: 0 };
export const players = [{ name: 'Mia', at: 'Elf Archer · reached the Crystal Cave', keeps: 'the levels Mia has reached and Mia’s best score' }, { name: 'Leo', at: 'Knight · reached the Throne Room', keeps: 'the levels Leo has reached and Leo’s best score' }];
export const slots = { left: ['helmet', 'armor', 'gloves', 'belt', 'boots'] as GearSlot[], right: ['amulet', 'cape', 'ring', 'ring2', 'offhand'] as GearSlot[], under: ['weapon', 'collar', 'charm'] as GearSlot[] };
