/**
 * What monsters leave behind (user, 2026-12-28): a part of themselves, good only for selling to the merchant.
 * Beasts and spirits carry no gold; orcs and goblins do, now and then. Pure rules, unit tested; loot.ts says who drops what.
 * (The server reads this too: nothing here may lead to the browser's code.)
 */

/** Each part: what it's called, whose it is, what the merchant pays for one, and its colour. Pictures: public/art/items/part-<key>.webp (scripts/part-pictures.mjs). (Their order is their code on the wire: append only.) */
export const PARTS = {
  'beetle-horn': { name: 'Beetle Horn', from: 'armored beetles', value: 7, color: 0x7f93c4 },
  'snake-fang': { name: 'Snake Fang', from: 'venomous snakes', value: 9, color: 0x9be05c },
  'wolf-fang': { name: 'Wolf Fang', from: 'dire wolves', value: 10, color: 0xf0e4cc },
  'boar-tusk': { name: 'Boar Tusk', from: 'thorn boars', value: 13, color: 0xe8d3a4 },
  thorn: { name: 'Vine Thorn', from: 'thorn vines', value: 7, color: 0x8cc65c },
  heartwood: { name: 'Heartwood', from: 'treants', value: 14, color: 0xd99a4e },
  'spider-silk': { name: 'Spider Silk', from: 'cave spiders', value: 10, color: 0xdfe5f2 },
  'slime-jelly': { name: 'Slime Jelly', from: 'cave slimes', value: 8, color: 0x7fe07a },
  'spore-cap': { name: 'Spore Cap', from: 'mushroom monsters and spore crawlers', value: 11, color: 0xd283c6 },
  'mold-clump': { name: 'Mold Clump', from: 'living mold', value: 14, color: 0xb2c46a },
  'old-bone': { name: 'Old Bone', from: 'skeletons', value: 12, color: 0xf2ead2 },
  'ghost-dust': { name: 'Ghost Dust', from: 'ghosts', value: 15, color: 0xa8fff0 },
  'zombie-tooth': { name: 'Zombie Tooth', from: 'zombie brutes', value: 18, color: 0xe0d68a },
  'knight-crest': { name: 'Fallen Crest', from: 'undead knights', value: 40, color: 0xaab4e0 },
  'orc-tusk': { name: 'Orc Tusk', from: 'orcs', value: 8, color: 0xf0e2bc },
  'shaman-charm': { name: 'Shaman’s Amulet', from: 'orc shamans', value: 14, color: 0xd6a2ff },
  'broken-shield': { name: 'Broken Shield', from: 'orc shield guards', value: 25, color: 0xc0c9da },
  cog: { name: 'Brass Cog', from: 'scrap brawlers and boiler tinkerers', value: 10, color: 0xeab968 },
  rivets: { name: 'Rivets', from: 'rivet shooters and bomb lobbers', value: 10, color: 0xd5dcea },
  'rotor-blade': { name: 'Rotor Blade', from: 'rotor scouts', value: 11, color: 0xced7e6 },
  'water-pearl': { name: 'Water Pearl', from: 'water elementals', value: 20, color: 0xa8dcff },
  ember: { name: 'Living Ember', from: 'fire elementals', value: 22, color: 0xff9a4c },
  'wind-feather': { name: 'Wind Feather', from: 'wind elementals', value: 18, color: 0xc4fff2 },
  'golem-stone': { name: 'Golem Stone', from: 'rock golems', value: 60, color: 0xffb870 },
  // The guardians' trophies.
  'bear-crystal': { name: 'Bear’s Crystal', from: 'the Crystal Bear', value: 55, color: 0x9fecff },
  'queen-horn': { name: 'Queen’s Horn', from: 'the Beetle Queen', value: 55, color: 0xe08ac0 },
  'worm-tooth': { name: 'Worm’s Tooth', from: 'the Giant Cave Worm', value: 75, color: 0xfbe0cc },
  'soul-gem': { name: 'Soul Gem', from: 'the Necromancer', value: 95, color: 0x7ff0c0 },
  'chieftain-tusk': { name: 'Chieftain’s Tusk', from: 'the Orc Chieftain', value: 60, color: 0xffd880 },
  'golden-cog': { name: 'Golden Cog', from: 'the Scrap Boss', value: 70, color: 0xffd860 },
  'inferno-heart': { name: 'Inferno’s Heart', from: 'the Inferno', value: 155, color: 0xff7a4c },
} as const satisfies Record<string, { name: string; from: string; value: number; color: number }>;

export type PartKind = keyof typeof PARTS;
export const PART_KINDS = Object.keys(PARTS) as PartKind[];
export const isPart = (k: unknown): k is PartKind => typeof k === 'string' && Object.hasOwn(PARTS, k);

/** A pouch of parts: how many of each. It has no bottom; they're shown ten to a square, like potions. */
export type Pouch = Partial<Record<PartKind, number>>;
export const pouchCount = (p: Pouch): number => Object.values(p).reduce((n, k) => n + k, 0);
export const pouchWorth = (p: Pouch): number => PART_KINDS.reduce((n, k) => n + (p[k] ?? 0) * PARTS[k].value, 0);
