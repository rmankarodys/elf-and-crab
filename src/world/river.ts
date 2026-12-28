/**
 * The river along the Woodland's east side: where its bank runs, how far you can wade in, and how wide it is.
 * It flows south, down from the mountains and past the River Dock. Everything that needs to know asks here: the level, the land, the ground's paint, the map.
 */

interface Spot {
  x: number;
  z: number;
}

export interface River {
  /** The near bank, from north to south, `STEP` m apart. */
  bank: Spot[];
  /** Where the trees stand back from it (z), for a view over the water. */
  views: number[];
}

const STEP = 2;
/** From bank to bank (m). */
export const RIVER_WIDTH = 26;
/** You can wade this far in (m); then it's too deep. */
export const WADE = 4;
/** The king's hammer lies this far from the near bank (m): out of reach, in plain sight. */
const HAMMER_OUT = 13;
/** Half the width of a view between the trees (m). */
export const VIEW = 11;

/** A river whose near bank bends round x = `x`, from z = `from` south to `to`. */
export function makeRiver(x: number, from: number, to: number, [a, b]: readonly number[]): River {
  const bank: Spot[] = [];
  for (let z = from; z <= to; z += STEP) bank.push({ x: x + 4.5 * Math.sin(z / 41 + a) + 1.8 * Math.sin(z / 17 + b), z });
  return { bank, views: [] };
}

/** How far (m) past the near bank (x, z) is: below 0 on land, −Infinity where there is no river. */
export function pastBank(river: River | undefined, x: number, z: number): number {
  if (!river) return -Infinity;
  const { bank } = river;
  const at = (z - bank[0].z) / STEP;
  if (at < 0 || at > bank.length - 1) return -Infinity;
  const i = Math.min(bank.length - 2, Math.floor(at));
  return x - (bank[i].x + (bank[i + 1].x - bank[i].x) * (at - i));
}

/** In the water between its banks? */
export function inRiver(river: River | undefined, x: number, z: number): boolean {
  const off = pastBank(river, x, z);
  return off >= 0 && off < RIVER_WIDTH;
}

/** Where the Fallen King's hammer lies (fallenKing.ts): in mid-river, before the view where the brook comes in. */
export function hammerSpot(river: River): Spot | null {
  const [z] = river.views;
  if (z === undefined) return null;
  return { x: HAMMER_OUT - pastBank(river, 0, z), z };
}

/** How deep in someone at (x, z) stands: 0 on land … 1 as far as they can wade. */
export function wading(river: River | undefined, x: number, z: number): number {
  return Math.min(1, Math.max(0, pastBank(river, x, z) / WADE));
}
