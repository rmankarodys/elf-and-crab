/**
 * What's new in each version, the newest first: the main screen shows the first one's number, and all of them under
 * "What's New". Written for players. Add to the top before every update that goes live; package.json has the same number.
 */
export interface Version {
  version: string;
  date: string;
  news: string[];
}

export const CHANGELOG: Version[] = [
  {
    version: '1.6.0',
    date: '2026-12-30',
    news: [
      'Two more heroes to play: the Knight with sword and shield, and the Barbarian with a great two-handed weapon, both with new looks',
      'All the gear they wear shows on them, on the tablet too',
      'Monsters are solid: nobody walks through anybody. Dash, jump or leap to get past them',
      'Wolves bite, spring back and come again, instead of running off',
      'The Beetle Queen’s tree stands much further into the Woodland',
      'The foxes’ tunnel comes out by the Old Mill',
      'In a cave or a building, the map shows only that place',
      'In the Woodland the music plays on through small fights',
    ],
  },
  {
    version: '1.5.0',
    date: '2026-12-30',
    news: [
      'The story begins: four pictures of why the Elf goes north. New players see them first, and “The story” on the main screen shows them again',
      'A new kind of fight on every level but the last: you win it by doing something',
      'The Woodland: keep the wolves off a fawn until its herd is back',
      'The Crystal Cave: shoot down the egg sacs before the spiders are all over you',
      'The Crypt: take the ghost’s lantern, and the dead lie down in your light',
      'The Orc Fort: stop the drummer who drives the orcs on',
      'The Flooded Hall: catch a goblin with a sack of gold',
      'The Lava Chamber: shut the great bellows that blow fires into life',
      'The familiar can help in each of them, in its own way',
    ],
  },
  {
    version: '1.4.0',
    date: '2026-12-30',
    news: [
      'Adrenaline: dodge a blow at the last moment, and you get stamina back and a strong next shot',
      'Play with a gamepad, menus too',
      'New players learn as they play, one line at a time',
      'Climb the watchtower in the Orc Fort and look out over the camp',
      'The Woodland mill’s tower is the same from outside, inside and its window',
      'Strong blows feel heavier: the monster holds its flinch',
      'Gear on the ground shows ▲ Better if it beats what you wear',
      'Easier to read: bigger text in Settings, map marks with shapes of their own, diamonds on rare gear',
      'The big map, the card before a level, the highlights and the tablet’s rune seal have the new look',
    ],
  },
  {
    version: '1.3.0',
    date: '2026-12-29',
    news: [
      'Twenty one-of-a-kind weapons and off-hand things, like a Reaper’s Scythe, a Dragonwing Bow and a Lion Shield',
      'One-of-a-kind gear now has bonuses of its own, always as good as they get',
      'The Hunter’s set: ten pieces for an archer, from circlet to quiver',
      'Four war helms (raven, stag, ram and winged) in place of the four funny hats',
      'Big messages and the card before a level stay long enough to read',
      'The Crystal Cave has its own music: for walking about, for a fight, and for the Giant Cave Worm',
    ],
  },
  {
    version: '1.2.0',
    date: '2026-12-29',
    news: [
      'The game saves by itself: at the start of every level, and whenever you go into a building or come out',
      'Continue on the main screen: go on from any of your last three saves',
      'Every player has their own saves',
      'Pants to find and wear: ten pairs, one to go with each armour',
      'Swords, axes, staffs, shields, collars and charms look different when they are common, rare or epic',
      'A new Copper Helm',
      'One-of-a-kind finds, like a Frog Hat, a Potion Belt or a Serpent Ring',
      'The version of the game, and this list',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-29',
    news: [
      'Beetles and spiders climb cliffs after you, and ghosts float up',
      'Ledges to climb and jump from in the Crypt',
      'Stepping off the Great Bridge is a real fall',
      'Every weapon has its own picture in the bag',
      'Logs to jump over and low things to vault in every outpost',
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-28',
    news: [
      'Levels on two floors: climb up, and jump down',
      'Monsters leave parts of themselves behind, to sell to the merchant',
      'A new Orc Fort, and guardians who keep to their own halls',
      'The Old Mill has a tower to look out from',
      'Full screen',
    ],
  },
];

export const VERSION = CHANGELOG[0].version;
