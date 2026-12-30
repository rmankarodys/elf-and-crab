import type { PropKind } from './levelgen';

/** The things in a level that answer a shot or a blow (what each does: game/parts/reacts.ts; how it looks: reactVisual.ts). */
export const REACTING = ['brazier', 'candles', 'boiler', 'tent', 'rack', 'sarcophagus', 'stalagmite', 'crystal'] as const satisfies readonly PropKind[];
export type ReactingKind = (typeof REACTING)[number];
export const isReacting = (k: PropKind): k is ReactingKind => (REACTING as readonly PropKind[]).includes(k);

/** A tent burns this long, and a boiler hisses this long before it bursts (s). */
export const TENT_BURNS = 5;
export const FUSE = 0.9;
/** So many tents burn at once: one more, and the oldest is burnt out at once. (Fires and lights are what cost.) */
export const BLAZES = 6;

/** Which prop (its place in the level's list) was struck, and which way the blow went (eighths of a turn), as one number. */
export const strikeCode = (i: number, dirX: number, dirZ: number): number => i * 8 + (Math.round(Math.atan2(dirX, dirZ) / (Math.PI / 4)) & 7);
export function readStrike(code: number): { i: number; x: number; z: number } {
  const a = (code & 7) * (Math.PI / 4);
  return { i: code >> 3, x: Math.sin(a), z: Math.cos(a) };
}
