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
    version: '1.7.4',
    date: '2026-12-31',
    news: ['The Wolf, the Goldfish and the Iguana have their painted portraits back'],
  },
  {
    version: '1.7.3',
    date: '2026-12-31',
    news: [
      'Caves and buildings have doors. Press F, and your hero pushes the door open and goes in. Nothing can hurt him while he does, but he can’t start with a monster awake right beside him',
      'Something whimpers in the Woodland soon after you set out: an arrow, a mark on the map and a golden light show you the way',
      'New flames on burning ground, and bubbling poison',
      'The map shows places you only know of in black and white, and colours them in when you go there',
      'Climb a tower, and the game tells you what you’ve seen from up there',
      'The broken amulet from the story is in your bag',
      'A dash no longer goes through monsters',
      'The Old Mill stands straight',
      'No more lamps, nets and bells hanging in the middle of the woods',
      'The music is quieter while the story is told',
    ],
  },
  {
    version: '1.7.2',
    date: '2026-12-31',
    news: [
      'The story at the start is told aloud, in Ukrainian. Each picture waits until its words have been spoken',
      'By the campfire, the other heroes stand on either side of the one you choose',
    ],
  },
  {
    version: '1.7.1',
    date: '2026-12-31',
    news: [
      'Smoother on tablets: about half as much to draw in a big fight in the Woodland',
      'A tablet remembers what suits it, so the game starts smooth. If it still struggles, it keeps a steady pace instead of jerking',
      'A new level no longer stops the tablet for long while it’s made',
      'A speed meter in the settings shows how smoothly the game runs',
      'Whoever is watching you wears a hood now, and only comes once the guardian has fallen',
    ],
  },
  {
    version: '1.7.0',
    date: '2026-12-30',
    news: [
      'A jeweller has set up his bench in the camps from the Old Chapel on: he engraves spells on rings and amulets, for gold',
      'Hard things hold spells, and the bigger the thing, the longer the spell: a breastplate or a staff can carry a Meteor. Cloth and leather bend too much, but the finest have gold thread',
      'Spells in the things you wear have places of their own, beside the ones you type',
      'The Knight types one spell and carries two in his gear',
      'The Orc Shaman wears the bone amulet that keeps fire and lightning off him',
      'The Crypt, the Orc Fort and the Flooded Hall have their own music: for walking about, for a fight, and for the guardian',
      'Lamps, nets of stones and bells hang near the monsters: shoot them! A lamp burns, stones fall, and a bell calls everyone to come and look',
      'Shoot over a fire, a brazier or a candle, and your arrow burns',
      'New looks for the orc drummer, the goblin thief and the goblin who races you',
      'No more walking through cages, powder barrels, the drummer and the cook',
      'More of the world answers your shots: boilers burst, tents burn, spear racks fall, stalagmites crumble, and arrows leap off crystals',
      'The story begins anew, with paintings of its own: the village of Udech, a hero called Triphonus, a strange visitor at midnight, a broken amulet and a glowing trail you can follow into the Woodland',
      'Triphonus starts out in simple clothes of his own: a trail jerkin for the Elf, a squire’s for the Knight, a hide vest for the Barbarian',
      'The merchant’s stall shows the monsters’ parts you have to sell as soon as you come up, so you don’t have to remember them',
      'The Beast Master is now called the Wildkeeper',
      'A new ending: the Ash King flies away, the ash stops, and you see what became of those you helped',
      'Beaten? The little fox you brought home has a tip for you',
      'The game saves by itself on the road too, about once a minute when all is quiet',
      'Potions are worth drinking in a fight: they give stamina as well, and a health potion heals at least a third and cures poison',
      'Seven one-of-a-kind things have a rule of their own: Snow Boots that nothing slows, a key that doubles the gold in chests…',
      'Unplug the gamepad, and the game waits for you',
      'The nearer the Ash King, the more ash falls in the camps',
      'Somebody is watching you…',
    ],
  },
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
