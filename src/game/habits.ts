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
  /** Goes back once the hero is this far (m) from its spot (unless it's being shot at). */
  leash?: number;
}

export const HABITS: Partial<Record<EnemyKind, Habit>> = {
  beetle: { tactic: 'swarm' },
  direwolf: { tactic: 'pack' },
  snake: { wake: 5.5, still: true, leash: 13 },
  boar: { wake: 8 },
  vine: { wake: 13, still: true, leash: 18 },
  treant: { wake: 13, still: true, leash: 18 },
  spider: { tactic: 'swarm', wake: 12, still: true },
  sporecrawler: { leash: 28 },
  mushroom: { leash: 24 },
  skeleton: { tactic: 'line' },
  knight: { tactic: 'line' },
  ghost: { tactic: 'swarm' },
  orcscout: { tactic: 'pack', fetch: 26 },
  orcwarrior: { tactic: 'line' },
  shieldguard: { tactic: 'shield' },
  brawler: { tactic: 'swarm' },
  rotor: { tactic: 'swarm' },
  wind: { tactic: 'swarm' },
};

/** Wolves: how far off they circle, how long they all do as they please first (to howl), how long one's turn lasts, and how long the last one runs. */
export const PACK = { ring: 8.5, greet: 2.2, turn: 5, flee: 7, away: 32 };
/** A swarm: how near its own side of the hero one must be to go in (radians), and how long it tries (s). */
export const SWARM = { near: 0.4, tries: 5 };
/** A leashed one hurt this lately (s) comes after the hero all the same. */
export const ANGRY = 6;
