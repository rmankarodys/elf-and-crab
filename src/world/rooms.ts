import { GROUPS, mixOf } from './groups';
import type { LevelTheme } from './levelgen';
import { OUTPOST_ICONS, OUTPOST_NAMES } from './outposts';
import type { Ground } from './surface';

/** The levels of the dungeon run, as data: each is generated afresh every run from its theme (levelgen.ts). */

export type RoomFeature = 'woodland' | 'brazier' | 'puddles' | 'lava' | 'crystals' | 'throne' | 'dragonlair';

export interface Hsl {
  h: number;
  s: number;
  l: number;
}

export interface RoomDef extends LevelTheme {
  name: string;
  feature: RoomFeature;
  /** Outdoors: hedges and woods instead of brick and torches, daylight and open sky. */
  outdoor?: boolean;
  /** Height of the level's walls (m). */
  wallHeight: number;
  /** Who lives here, for the level's intro card (with their illustration, public/art/<art>.jpg). */
  group: string;
  art: string;
  /** A painted scene of the level (public/art/<scene>.jpg), shown instead of the group sheet when there is one. */
  scene?: string;
  torchLight: number;
  torchFlame: number;
  /** What the ground is made of, and its colour. */
  ground: Ground;
  floor: Hsl;
  wall: Hsl;
  stone: number;
  fog: number;
  moon: number;
  moonIntensity: number;
  hemiSky: number;
  hemiGround: number;
  /** The last level has no exit door: beat the boss to win. */
  hasExit: boolean;
}

export const ROOMS: RoomDef[] = [
  {
    name: 'The Woodland',
    group: 'Forest beasts and living plants',
    art: 'beasts',
    scene: 'scene-woodland',
    feature: 'woodland',
    outdoor: true,
    torchLight: 0xffe7b0,
    torchFlame: 0xfff3c0,
    ground: 'grass',
    floor: { h: 0.27, s: 0.42, l: 0.3 },
    wall: { h: 0.3, s: 0.45, l: 0.22 },
    stone: 0x6b4a2b,
    fog: 0xa8cfd0,
    moon: 0xffe0a8,
    moonIntensity: 3,
    hemiSky: 0xbfe3ff,
    hemiGround: 0x4a5f34,
    hasExit: true,
    layout: 'forest',
    shapes: ['circle'],
    wallHeight: 4,
    groups: GROUPS.woodland,
    pool: mixOf(GROUPS.woodland),
    boss: 'bear',
    escort: { beetle: 3 },
    foes: 155,
    size: [140, 260],
    outpost: 'hunters',
    annexes: true,
  },
  {
    name: 'The Crystal Cave',
    group: 'Underworld dwellers',
    art: 'underworld',
    scene: 'scene-crystal-cave',
    feature: 'crystals',
    torchLight: 0xb070ff,
    torchFlame: 0xd0a0ff,
    ground: 'rock',
    floor: { h: 0.7, s: 0.2, l: 0.27 },
    wall: { h: 0.7, s: 0.24, l: 0.27 },
    stone: 0x3a3248,
    fog: 0x120f26,
    moon: 0xa9b6ff,
    moonIntensity: 1.35,
    hemiSky: 0x6f86c8,
    hemiGround: 0x241a3a,
    hasExit: true,
    layout: 'cavern',
    shapes: ['circle'],
    wallHeight: 6,
    groups: GROUPS.cave,
    pool: mixOf(GROUPS.cave),
    boss: 'caveworm',
    escort: { spider: 3 },
    foes: 152,
    size: [120, 236],
    outpost: 'miners',
    annexes: true,
  },
  {
    name: 'The Crypt',
    group: 'The undead',
    art: 'undead',
    scene: 'scene-crypt',
    feature: 'brazier',
    torchLight: 0xffb45a,
    torchFlame: 0xffc070,
    ground: 'flagstone',
    floor: { h: 0.1, s: 0.09, l: 0.42 },
    wall: { h: 0.1, s: 0.1, l: 0.44 },
    stone: 0x9a8f80,
    fog: 0x101a1c,
    moon: 0x8fd8c8,
    moonIntensity: 1.5,
    hemiSky: 0x7a8a88,
    hemiGround: 0x1a1410,
    hasExit: true,
    layout: 'crypt',
    shapes: ['square'],
    wallHeight: 6,
    groups: GROUPS.crypt,
    pool: mixOf(GROUPS.crypt),
    boss: 'necromancer',
    escort: { skeleton: 2, skelarcher: 1 },
    foes: 138,
    outpost: 'chapel',
    size: [120, 236],
    annexes: true,
  },
  {
    name: 'The Orc Fort',
    group: 'Orcs',
    art: 'orcs',
    scene: 'scene-throne-room',
    feature: 'throne',
    torchLight: 0xffc060,
    torchFlame: 0xffd080,
    ground: 'earth',
    floor: { h: 0.075, s: 0.33, l: 0.33 },
    wall: { h: 0.07, s: 0.42, l: 0.26 },
    stone: 0x94796a,
    fog: 0x3c2a28,
    moon: 0xffc496,
    moonIntensity: 1.9,
    hemiSky: 0xc09a86,
    hemiGround: 0x2a1a12,
    hasExit: true,
    layout: 'fortress',
    alarm: 16,
    shapes: ['square'],
    wallHeight: 4.5,
    groups: GROUPS.camp,
    pool: mixOf(GROUPS.camp),
    boss: 'chieftain',
    escort: { orcwarrior: 2, orcarcher: 1 },
    foes: 144,
    outpost: 'dock',
    size: [120, 236],
    annexes: true,
  },
  {
    name: 'The Flooded Hall',
    group: 'Goblins and water elementals',
    art: 'goblins',
    scene: 'scene-flooded-hall',
    feature: 'puddles',
    torchLight: 0xffb050,
    torchFlame: 0xffc878,
    ground: 'flooded',
    floor: { h: 0.5, s: 0.1, l: 0.36 },
    wall: { h: 0.55, s: 0.09, l: 0.36 },
    stone: 0x5a6976,
    fog: 0x191d23,
    moon: 0x9fc8ff,
    moonIntensity: 2.1,
    hemiSky: 0x778fa7,
    hemiGround: 0x0a1016,
    hasExit: true,
    layout: 'open',
    shapes: ['octagon', 'square'],
    wallHeight: 5,
    groups: GROUPS.workshop,
    pool: mixOf(GROUPS.workshop),
    boss: 'scrapboss',
    escort: { brawler: 2, riveter: 1, water: 1 },
    foes: 176,
    outpost: 'forge',
    size: [120, 236],
    annexes: true,
  },
  {
    name: 'The Lava Chamber',
    group: 'Fire, wind and stone elementals',
    art: 'elementals',
    scene: 'scene-lava-chamber',
    feature: 'lava',
    torchLight: 0xff5a20,
    torchFlame: 0xff7a30,
    ground: 'basalt',
    floor: { h: 0.66, s: 0.08, l: 0.24 },
    wall: { h: 0.7, s: 0.07, l: 0.27 },
    stone: 0x4a4246,
    fog: 0x241918,
    moon: 0xffc0a0,
    moonIntensity: 1.2,
    hemiSky: 0x84707a,
    hemiGround: 0x2a100a,
    hasExit: true,
    layout: 'halls',
    shapes: ['circle', 'octagon'],
    wallHeight: 5.5,
    groups: GROUPS.forge,
    pool: mixOf(GROUPS.forge),
    boss: 'inferno',
    escort: { fire: 2, wind: 1 },
    foes: 131,
    outpost: 'watch',
    size: [120, 236],
    annexes: true,
  },
  {
    name: "The Ash King's Lair",
    group: 'The Ash King',
    art: 'elementals',
    scene: 'scene-ash-king',
    feature: 'dragonlair',
    torchLight: 0xff7a38,
    torchFlame: 0xff6a20,
    ground: 'basalt',
    floor: { h: 0.7, s: 0.07, l: 0.2 },
    wall: { h: 0.75, s: 0.07, l: 0.24 },
    stone: 0x4a3634,
    fog: 0x1c1010,
    moon: 0xffb090,
    moonIntensity: 1.3,
    hemiSky: 0x7a626c,
    hemiGround: 0x2a0c08,
    hasExit: false, // the final room: the Ash King waits here
    layout: 'lair',
    shapes: ['circle'],
    wallHeight: 8,
    pool: {},
    boss: 'ashking',
    escort: {},
    foes: 0,
    annexes: true,
  },
];


/** ready: in the first level, waiting for the hero to start · fight · cleared (exit open) · shop (trading at the merchant's tent) · transition (walking through). */
export type RunPhase = 'ready' | 'fight' | 'cleared' | 'shop' | 'transition';

/** Top-of-screen label for where the run is. `foes`: monsters still alive in the level; `rope`: the party has seen that the Great Bridge is broken. */
export function runLabel(room: number, foes: number, phase: RunPhase, bossName: string | null, outpost = false, rope = false, hidden = false): string {
  const name = ROOMS[room]?.name ?? '';
  const camp = ROOMS[room]?.outpost;
  if (camp && outpost && rope && phase === 'cleared') return `${OUTPOST_ICONS[camp]} ${OUTPOST_NAMES[camp]} · the bridge is broken: climb down the rope by the lantern`;
  if (camp && outpost && phase === 'cleared') return `${OUTPOST_ICONS[camp]} ${OUTPOST_NAMES[camp]} · rest and trade, then ${camp === 'chapel' ? 'cross the Great Bridge' : 'take the road'} north ↑`;
  if (hidden && phase === 'cleared') return `${name} cleared, but no gate opened. Search the throne room for a hidden way out`;
  if (camp && phase === 'cleared') return camp === 'dock' ? `${name} cleared — a secret passage climbs north ↑` : `${name} cleared — the gate north is open ↑`;
  if (phase === 'cleared') return ROOMS[room]?.hasExit ? `${name} cleared — the exit door is open ↑` : '👑 The Ash King flies away! Gather the spoils, then step through the golden gate';
  if (phase === 'transition') return 'Onward…';
  if (phase === 'shop') return '🛒 The merchant’s tent';
  if (phase === 'ready') return `${name} · ready when you are`;
  if (bossName) return `${name} · ${bossName}`;
  const guard = ROOMS[room]?.hasExit ? 'its guardian waits by the exit, to the north' : 'the Ash King waits to the north';
  return `${name} · ${foes} ${foes === 1 ? 'foe' : 'foes'} about · ${guard}`;
}
