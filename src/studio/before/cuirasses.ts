/** The armour table as it was, for the studio's "before" (the game's own is in game/cuirasses.ts). */
export interface Cuirass {
  main: number;
  /** Bands across it: their colour, and how tall each is. */
  bands?: [color: number, size: number];
  /** The cloth worn under it, and the leggings. */
  cloth: number;
  hose: number;
  trim: number;
  collar?: number;
  /** Shoulder plates: how many over each other, and their colour. */
  pauldrons?: [number, number];
  /** Plates hanging at the hips. */
  tassets?: number;
  belt?: [number, number];
  straps?: number;
  /** A stripe down the front. */
  stripe?: number;
  gem?: number;
  sleeves?: number;
}

const AMBER = 0xffa628, BLACK = 0x34313c, BLUE = 0x2f6bdc, BLUE_GEM = 0x3f8cff, BRONZE = 0xc98a3a, BROWN = 0x8a5230, COPPER = 0xdf7c40, CREAM = 0xe6d6b0, CRIMSON = 0xa02838, GOLD = 0xf2b83c, GREEN = 0x3a7d48, IRON = 0x737d92, NAVY = 0x33509a, PLUM = 0x7d3058, STEEL = 0xb4bfd4;

export const CUIRASSES: Cuirass[] = [
  { cloth: 0x26593b, hose: 0x474d29, main: STEEL, trim: IRON, straps: BROWN },
  { cloth: 0x6b3f26, hose: 0x4a3524, main: BRONZE, trim: 0x8f5a22, belt: [BROWN, STEEL] },
  { cloth: CRIMSON, hose: 0x3a2a30, main: 0x5a5f6c, trim: CRIMSON, collar: CRIMSON, sleeves: CRIMSON, belt: [BROWN, GOLD] },
  { cloth: 0xc9b98f, hose: 0x7a6a4c, main: CREAM, trim: GOLD, collar: CREAM, stripe: GOLD, gem: AMBER },
  { cloth: 0x27407c, hose: 0x2a3350, main: NAVY, bands: [STEEL, 0.12], trim: STEEL, pauldrons: [2, STEEL], stripe: 0 },
  { cloth: 0x7a3a1c, hose: 0x5a3322, main: COPPER, bands: [0xb85c2a, 0.1], trim: 0x8f4420, pauldrons: [3, COPPER], tassets: COPPER, belt: [BROWN, GOLD], stripe: 0 },
  { cloth: 0x2c6238, hose: 0x474d29, main: GREEN, bands: [0x2c6238, 0.11], trim: BROWN, straps: BROWN, tassets: GREEN, belt: [BROWN, GOLD], stripe: 0 },
  { cloth: PLUM, hose: 0x3d2436, main: STEEL, trim: PLUM, collar: PLUM, pauldrons: [2, PLUM], tassets: PLUM, stripe: PLUM },
  { cloth: BLUE, hose: 0x2a3a66, main: STEEL, trim: BLUE, collar: STEEL, pauldrons: [3, STEEL], tassets: STEEL, belt: [BROWN, GOLD], stripe: BLUE, gem: BLUE_GEM },
  { cloth: 0x2a2731, hose: 0x26232c, main: BLACK, bands: [0x4a4654, 0.1], trim: GOLD, collar: BLACK, pauldrons: [3, BLACK], tassets: BLACK, belt: [GOLD, GOLD], stripe: GOLD, gem: AMBER },
];
