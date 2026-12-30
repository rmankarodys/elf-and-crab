import type { EnemyKind } from './enemies';

/**
 * How each kind lives and fights with its group. Whoever isn't listed notices the hero at the usual
 * distance, and comes straight on.
 *
 * pack: a few circle the hero while one or two go in; the last one left runs away (wolves)
 * swarm: spread out and come from all sides at once
 * shield: stands between the hero and the archers and shamans of its group
 * line: keep abreast, so they arrive together
 */
export interface Habit {
  tactic?: 'pack' | 'swarm' | 'line' | 'shield';
  /** The last one left runs for help: it wakes whoever sleeps this near (m) to where it gets to. */
  fetch?: number;
  /** Notices the hero only this close (m). */
  wake?: number;
  /** Lies in wait: doesn't stroll about. */
  still?: boolean;
  /** Quick on its feet: jumps out of the way of a shot now and then (the cleverer, the more often). */
  nimble?: boolean;
  /** Goes back once the hero is this far (m) from its spot (unless it's being shot at). */
  leash?: number;
}

export const HABITS: Partial<Record<EnemyKind, Habit>> = {
  beetle: { tactic: 'swarm' },
  direwolf: { tactic: 'pack', nimble: true },
  snake: { wake: 5.5, still: true, leash: 13 },
  boar: { wake: 8 },
  vine: { wake: 13, still: true, leash: 18 },
  treant: { wake: 13, still: true, leash: 18 },
  spider: { tactic: 'swarm', wake: 12, still: true, nimble: true },
  sporecrawler: { leash: 28 },
  mushroom: { leash: 24 },
  skeleton: { tactic: 'line' },
  skelarcher: { nimble: true },
  knight: { tactic: 'line' },
  ghost: { tactic: 'swarm' },
  orcscout: { tactic: 'pack', fetch: 26, nimble: true },
  orcwarrior: { tactic: 'line' },
  orcarcher: { nimble: true },
  shieldguard: { tactic: 'shield' },
  brawler: { tactic: 'swarm' },
  rotor: { tactic: 'swarm', nimble: true },
  riveter: { nimble: true },
  wind: { tactic: 'swarm', nimble: true },
};

/** Wolves: how far off they circle, how long they all do as they please first (to howl), how long one's turn lasts, how long the last one shies away before it fights on, and how long one runs who goes for help. */
export const PACK = { ring: 6.5, greet: 2.2, turn: 5, shy: 1.2, flee: 7, away: 32 };
/** A swarm: how near its own side of the hero one must be to go in (radians), and how long it tries (s). */
export const SWARM = { near: 0.4, tries: 5 };
/** A leashed one hurt this lately (s) comes after the hero all the same. */
export const ANGRY = 6;

/**
 * What foes learn as they get cleverer (foeWits, difficulty.ts: 0 … 1, more with every level).
 * `dodge`: a nimble one jumps `far` m aside from a shot that would hit it, seen from `sees` m off; after a jump it
 * can't again for `every` s, after a missed chance for `missed` s. `flank`: from here on the two ends of a line go round
 * the sides. `ahead`: runners cut the hero off, aiming at most this long (s) ahead, from `from` m away. `help`: from here
 * on a pack that's attacked wakes the next one within `call` m.
 */
export const CLEVER = { dodge: { far: 1.9, sees: 9, every: 3, missed: 0.9, time: 0.28 }, flank: 0.35, ahead: { most: 0.8, from: 7 }, help: 0.5, call: 14 };
