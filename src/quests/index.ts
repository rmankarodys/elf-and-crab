import { ico } from '../icons';
import type { Level } from '../world/levelgen';
import type { QuestKind, QuestPlot } from '../world/plots';
import { Catapult, Stew } from './camp';
import { Chimes, MineCart, ShyLight } from './cave';
import { Gambler, LastFlame } from './crypt';
import { Fishing, Pipes, Race } from './flood';
import type { Line, QuestInfo, SideQuest } from './kit';
import { Bellows, Drummer, Fawn, GhostLantern, Nest, Thief } from './fights';
import { DwarfDoor, StarBeast, TREASURES, Watcher } from './lair';
import { Embers, Golem, LavaFloor } from './lava';

/** Every side quest: what it's called, what is said, and what it gives (the same every run). */
export const QUESTS: Record<QuestKind, QuestInfo & { make: new (p: QuestPlot) => SideQuest }> = {
  // Fights with a goal (fights.ts), one on each level but the last.
  fawn: { make: Fawn, icon: ico('quests/fawn'), name: 'The Fawn', found: 'Wolves are after a fawn! Keep them off until its herd is back', won: 'The herd is back. The fawn is safe!', xp: 150, gold: 30 },
  nest: { make: Nest, icon: ico('quests/nest'), name: 'The Spiders’ Nest', found: 'Egg sacs on the roof, full of spiders. Shoot them down!', won: 'The nest is closed!', xp: 180, gold: 40 },
  lantern: { make: GhostLantern, icon: ico('quests/lantern'), name: 'The Ghost’s Lantern', found: 'In that green light the dead get up again. Take the ghost’s lantern!', won: 'The lantern is yours: in your light the dead lie down', xp: 210, gold: 50 },
  drum: { make: Drummer, icon: ico('quests/drum'), name: 'The Drummer', found: 'The orcs move in time with a great drum', won: 'The drum is silent. What now?', xp: 240, gold: 60 },
  thief: { make: Thief, icon: ico('quests/thief'), name: 'Stop, Thief!', found: 'A goblin is off with a sack of gold', won: 'Got him! And his sack', xp: 230, gold: 120 },
  bellows: { make: Bellows, icon: ico('quests/bellows'), name: 'The Great Bellows', found: 'The bellows blow life into the fires. Turn the wheel to shut them', won: 'Shut! The fires gasp for air', xp: 290, gold: 70 },
  chimes: { make: Chimes, icon: ico('quests/chimes'), name: 'The Singing Crystals', found: 'The crystals are humming a tune', won: 'The whole cave sings along!', xp: 180, item: { slot: 'amulet', rarity: 'rare', name: 'Singing Crystal', art: 7, stats: { maxMana: 14, manaRegen: 1 } } },
  minecart: { make: MineCart, icon: ico('quests/minecart'), name: 'The Runaway Cart', found: 'An old mine, and rails into the dark', won: 'What a ride!', xp: 140 },
  glow: { make: ShyLight, icon: ico('quests/glow'), name: 'The Shy Light', found: 'Something small is hiding behind that rock', won: 'It likes you! It knows where treasure lies', xp: 160 },
  cups: { make: Gambler, icon: ico('quests/cups'), name: 'The Gambler', found: '“Psst! Fancy a little game?”', won: 'Caught him cheating!', xp: 200, gold: 90, item: { slot: 'ring', rarity: 'rare', name: 'The Gambler’s Coin', art: 8, stats: { crit: 0.08, attackSpeed: 0.04 } } },
  flame: { make: LastFlame, icon: ico('quests/flame'), name: 'The Last Flame', found: 'Pitch dark. One brazier still burns; four old lamps stand cold', won: 'Light in the catacombs. The dead lie down again', xp: 230, item: { slot: 'cape', rarity: 'rare', name: 'Lamplighter’s Cloak', art: 8, stats: { armor: 0.05, moveSpeed: 0.05 } } },
  stew: { make: Stew, icon: ico('quests/stew'), name: 'What’s for Dinner', found: 'The orcs’ dinner is on the boil. Mind the cook!', won: 'Dinner is served!', xp: 240, gold: 60 },
  catapult: { make: Catapult, icon: ico('quests/catapult'), name: 'Their Own Catapult', found: 'A loaded catapult, and three powder stores in reach', won: 'Three out of three!', xp: 260, item: { slot: 'gloves', rarity: 'rare', name: 'Gunner’s Gloves', art: 6, stats: { damage: 0.08, crit: 0.04 } } },
  race: { make: Race, icon: ico('quests/race'), name: 'The Goblin’s Race', found: '“You look slow. Race me!”', won: 'You won the race!', xp: 260, item: { slot: 'boots', rarity: 'epic', name: 'The Goblin’s Lucky Shoes', art: 5, stats: { moveSpeed: 0.12, staminaRegen: 0.2 } } },
  fishing: { make: Fishing, icon: ico('quests/fishing'), name: 'Gone Fishing', found: 'A quiet pool. Something big is circling in it', won: 'That’s dinner sorted', xp: 220, gold: 80 },
  pipes: { make: Pipes, icon: ico('quests/pipes'), name: 'The Old Waterworks', found: 'The pump house is flooded: its pipes are turned the wrong way', won: 'The great wheel turns!', xp: 280, gold: 70, item: { slot: 'belt', rarity: 'rare', name: 'Plumber’s Belt', art: 6, stats: { maxHp: 15, staminaRegen: 0.15 } } },
  golem: { make: Golem, icon: ico('quests/golem'), name: 'Build a Golem', found: 'A ring of runes, and pieces left on the benches', won: 'Out of the way! Your golem comes with you', xp: 300 },
  embers: { make: Embers, icon: ico('quests/embers'), name: 'Runaway Embers', found: 'Little fires have jumped out of the hearth', won: 'All five are home and warm', xp: 280, item: { slot: 'ring', rarity: 'epic', name: 'Hearth Ring', art: 10, stats: { maxHp: 18, manaRegen: 1.2, damage: 0.05 } } },
  stones: { make: LavaFloor, icon: ico('quests/stones'), name: 'The Floor Is Lava', found: 'Some of these stones hold. Watch which!', won: 'Across, with both feet!', xp: 320, gold: 120, item: { slot: 'boots', rarity: 'epic', name: 'Lavawalker Boots', art: 8, stats: { armor: 0.07, moveSpeed: 0.08, maxHp: 12 } } },
  stars: { make: StarBeast, icon: ico('quests/stars'), name: 'Draw a Star Beast', found: 'Stars on the floor. They want to be joined up', won: 'The stars are awake', xp: 360 },
  plates: { make: DwarfDoor, icon: ico('quests/plates'), name: 'The Dwarves’ Door', found: 'A dwarf door. Three plates, all at once', won: 'The dwarves’ gift is yours', xp: 380 },
  watcher: { make: Watcher, icon: ico('quests/watcher'), name: 'The Stone Watcher', found: 'A great stone eye. It only sees what moves', won: 'Its fire is out: the Ash King feels the cold', xp: 400 },
};

/** What it gives, in words, besides experience. */
export const rewardWords = (kind: QuestKind): string[] => {
  const i = QUESTS[kind];
  return [
    ...(i.gold ? [`${ico('items/gold')} ${i.gold} gold`] : []), ...(i.item ? [i.item.name] : []),
    ...(kind === 'minecart' ? ['The gems you catch', 'A miner’s chest'] : kind === 'plates' ? [`One of ${TREASURES.length} dwarf treasures`] : kind === 'golem' ? ['A golem at your side'] : []),
  ];
};

export const makeQuests = (level: Level, forFamiliar = false): SideQuest[] =>
  (level.quests ?? []).map((p) => {
    const s = new QUESTS[p.kind].make(p);
    s.forFamiliar = forFamiliar;
    return s;
  });

/** Nothing of a quest is shown from further off than this (m). */
const FAR = 75;

/** How far (m) `at` is from anything of the quest. */
export function away(s: SideQuest, at: { x: number; z: number }): number {
  const middle = Math.hypot(s.plot.x - at.x, s.plot.z - at.z);
  if (middle > s.extent + FAR || !(s.plot.spots.length + s.plot.path.length)) return middle; // (nowhere near: no need to look closer)
  let d = Infinity;
  for (const p of [s.plot, ...s.plot.spots, ...s.plot.path]) d = Math.min(d, Math.hypot(p.x - at.x, p.z - at.z));
  return d;
}

/** Friends that come along once their quest is won. */
const FOLLOWS: QuestKind[] = ['glow', 'golem', 'lantern'];

/** Is there anything of it to draw from `at`? */
export const inView = (s: SideQuest, at: { x: number; z: number }): boolean => (s.stage === 2 && FOLLOWS.includes(s.plot.kind)) || away(s, at) < FAR;

/** Its line on the tracker, while the party is about it (won, only while they're still there). */
export function questLine(s: SideQuest, at: { x: number; z: number }): Line | null {
  if (!s.stage || (s.stage === 2 ? Math.hypot(s.plot.x - at.x, s.plot.z - at.z) > s.plot.r + 6 : away(s, at) > s.plot.r + 14)) return null;
  return { text: `${QUESTS[s.plot.kind].icon} ${s.line()}`, done: s.stage === 2 };
}
export { rewardItem } from './kit';
export type { Foe, QuestEvent, SideQuest, Step } from './kit';
