import { profileKey } from './profiles';

/**
 * Difficulty levels: how tough enemies are, how hard they hit the elf, how much they grow from level
 * to level (GROWTH), how clever they are, and how score counts.
 * Chosen on the title screen and remembered in the browser; applied when enemies are created
 * and when the elf takes damage.
 */
export type Difficulty = 'easy' | 'normal' | 'hard';

export const DIFFICULTIES: Record<Difficulty, { label: string; icon: string; enemyHp: number; enemyDamage: number; growth: number; wits: [number, number]; score: number; blurb: string }> = {
  easy: { label: 'Easy', icon: '🌱', enemyHp: 0.75, enemyDamage: 0.65, growth: 0.4, wits: [0, 0], score: 0.5, blurb: 'Weaker, simpler monsters that hit softer: see all seven levels.' },
  normal: { label: 'Normal', icon: '⚔️', enemyHp: 1.35, enemyDamage: 1.3, growth: 1, wits: [0.15, 0.12], score: 1, blurb: 'The intended challenge: monsters grow with every level.' },
  hard: { label: 'Hard', icon: '🔥', enemyHp: 1.7, enemyDamage: 1.6, growth: 1.4, wits: [0.4, 0.12], score: 1.5, blurb: 'Tougher, faster, cleverer monsters, and more score.' },
};
/** What monsters gain with every level after the first (× the difficulty's `growth`). Armour and resistance: the share of a blow that's left which they shrug off as well. */
export const GROWTH = { health: 0.11, damage: 0.13, armor: 0.025, resist: 0.025, haste: 0.04, speed: 0.02 };
/** Nothing shrugs off more than this through growing. */
const MOST_ARMOR = 0.8;

/** The monsters of the level being played (0-based), as set by `setFoeLevel`. */
let foeLevel = 0;

/** Level `index` (0-based) begins: its monsters are this strong. */
export function setFoeLevel(index: number): void {
  foeLevel = Math.max(0, index);
}

/** One of the things that grow, now: 1 on the first level. */
const grown = (k: 'health' | 'damage' | 'haste' | 'speed') => 1 + GROWTH[k] * DIFFICULTIES[current].growth * foeLevel;

/** How fast foes attack again (their pauses only: the warning before a blow never gets shorter), and how fast they move. */
export const foeHaste = (): number => grown('haste');
export const foeSpeed = (): number => grown('speed');

/** How clever foes are, 0 … 1: how often they sidestep, how well they aim ahead (enemies.ts). */
export function foeWits(): number {
  const [first, more] = DIFFICULTIES[current].wits;
  return Math.min(1, first + more * foeLevel);
}

/** The share of a blow a foe shrugs off, `own` by nature, with what it gained since the first level. */
export function toughened(own: number, physical: boolean): number {
  const more = (physical ? GROWTH.armor : GROWTH.resist) * DIFFICULTIES[current].growth * foeLevel;
  return Math.max(own, Math.min(MOST_ARMOR, 1 - (1 - own) * (1 - more)));
}

export const DIFFICULTY_LIST: Difficulty[] = ['easy', 'normal', 'hard'];

let current: Difficulty = load();

function load(): Difficulty {
  try {
    const v = localStorage.getItem(profileKey('difficulty'));
    return v === 'easy' || v === 'hard' ? v : 'normal';
  } catch {
    return 'normal';
  }
}

/** Another profile plays: its own choice. */
export function reloadDifficulty(): void {
  current = load();
}

export function difficulty(): Difficulty {
  return current;
}

/** `keep`: remembered for whoever is playing. */
export function setDifficulty(d: Difficulty, keep = true): void {
  current = d;
  if (!keep) return;
  try {
    localStorage.setItem(profileKey('difficulty'), d);
  } catch {
    // not remembered, still applies to this session
  }
}

/** Enemy HP for this difficulty and level. */
export function scaledHp(hp: number): number {
  return Math.max(1, Math.round(hp * DIFFICULTIES[current].enemyHp * grown('health')));
}

/** Damage to the elf for this difficulty and level (at least 1). */
export function scaledDamage(amount: number): number {
  return Math.max(1, Math.round(amount * DIFFICULTIES[current].enemyDamage * grown('damage')));
}
