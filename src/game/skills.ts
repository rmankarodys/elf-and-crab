/**
 * The heroes' skill kits: which skills each hero has, what every level of each does, and the
 * cooldowns. A hero starts knowing none; each level gives a point to learn or raise one
 * (progression.ts has the rules). Pure data and rules, unit tested; Game applies the effects.
 *
 * Damage is a share of a normal hit with the weapon in hand (1.5 = 150%), so skills keep up with gear.
 */
import type { HeroClass } from './heroes';

export type SkillId =
  | 'roll' | 'doubleshot' | 'headshot' | 'bagskytt'
  | 'sweep' | 'bash' | 'block' | 'shieldcharge'
  | 'leap' | 'roar' | 'wildblood' | 'rampage';

export const SKILL_IDS: SkillId[] = ['roll', 'doubleshot', 'headshot', 'bagskytt', 'sweep', 'bash', 'block', 'shieldcharge', 'leap', 'roar', 'wildblood', 'rampage']; // index = wire code: append only

export interface HeroSkill {
  id: SkillId;
  name: string;
  icon: string;
  /** active: a button · passive: always on · ultimate: a button, from ULTIMATE_LEVEL. */
  kind: 'active' | 'passive' | 'ultimate';
  /** Stamina charges per use (0 for passives). */
  cost: number;
  /** Seconds before it can be used again, per level (empty for passives). */
  cooldown: readonly number[];
  description: string;
  /** What each level does. */
  levels: readonly string[];
}

/** The hero level an ultimate opens at. */
export const ULTIMATE_LEVEL = 8;

/** The numbers behind each level (index = level − 1). */
export const SKILL_VALUES = {
  /** Dash: metres; at the last level the next shot comes `quick` × sooner. */
  roll: { distance: [4, 5.5, 5.5, 5.5], time: 0.3, quick: 0.5 },
  /** Double Shot: the next `shots` shots loose this many arrows, each this strong, fanned out by `spread` radians. */
  doubleshot: { shots: 3, arrows: [2, 2, 3, 3], power: [1, 1.2, 1.2, 1.2], spread: [0, 0, 0, 0.06] },
  /** Headshot: chance per arrow to kill outright (bosses: `boss` × damage). */
  headshot: { chance: [0.03, 0.06, 0.09, 0.13], boss: 2 },
  /** Bågskytt: arrows, seconds between them, and × Headshot's chance. */
  bagskytt: { arrows: 5, every: 0.13, chance: 2, range: 30 },
  sweep: { damage: [1.5, 1.75, 2, 2.25], arc: [Math.PI / 2, Math.PI / 2, Math.PI / 2, Math.PI], reach: 1 },
  bash: { damage: 1, stun: [1, 1.5, 2, 2.5], reach: 3.4, shove: [0, 0, 0, 3] },
  /** Chance to stop a hit from the front completely. */
  block: { chance: [0.3, 0.4, 0.5, 0.65] },
  shieldcharge: { distance: 10, time: 0.65, reach: 1.9, damage: 2, stun: 2, buff: 0.3, buffSeconds: 6 },
  leap: { distance: [5, 5, 7, 7], time: 0.42, height: 1.7, radius: 3, damage: [1.5, 1.75, 2, 2.25], stagger: [0, 0, 0, 0.7] },
  /** Battle Roar: radius, seconds scared; bosses instead deal `weaken` less for `weakSeconds`. */
  roar: { radius: [4, 5, 6, 7], seconds: [1.5, 2, 2.5, 3], push: 3, weaken: 0.3, weakSeconds: 6 },
  /** Wild Blood: share of max health back each second, at the brink of death (none at full health). */
  wildblood: { regen: [0.01, 0.02, 0.03, 0.05] },
  /** Rampage: how long; against a boss the leap is never more than `bossLeap` s away. */
  rampage: { seconds: 8, bossLeap: 2 },
} as const;

const V = SKILL_VALUES;
const pct = (v: number) => `${Math.round(v * 100)}%`;

export const SKILLS: Record<SkillId, HeroSkill> = {
  roll: {
    id: 'roll', name: 'Dash', icon: '💨', kind: 'active', cost: 1, cooldown: [5, 4, 3, 2],
    description: 'Roll out of trouble; nothing hits you on the way.',
    levels: ['A 4 m roll, every 5 s', 'A 5.5 m roll, every 4 s', 'Every 3 s', 'Every 2 s, and your next shot comes at once'],
  },
  doubleshot: {
    id: 'doubleshot', name: 'Double Shot', icon: '🏹', kind: 'active', cost: 1, cooldown: [10, 9, 8, 7],
    description: 'Your next 3 shots loose several arrows at once.',
    levels: ['2 arrows a shot', '2 arrows, 20% stronger', '3 arrows a shot', '3 arrows, fanned out to hit more foes'],
  },
  headshot: {
    id: 'headshot', name: 'Headshot', icon: '🎯', kind: 'passive', cost: 0, cooldown: [],
    description: 'Any arrow may kill a monster outright. Bosses take double damage instead.',
    levels: V.headshot.chance.map((c) => `${pct(c)} chance per arrow`),
  },
  bagskytt: {
    id: 'bagskytt', name: 'Bågskytt', icon: '🌠', kind: 'ultimate', cost: 3, cooldown: [30],
    description: 'Five arrows in a blink at one foe, moving on if it falls. Twice the chance of a headshot; Double Shot multiplies the arrows.',
    levels: ['5 arrows, double headshot chance'],
  },
  sweep: {
    id: 'sweep', name: 'Sword Sweep', icon: '⚔️', kind: 'active', cost: 2, cooldown: [10, 9, 8, 7],
    description: 'One great swing through every foe before you.',
    levels: ['Half circle, 150% damage', '175% damage', '200% damage', 'Full circle, 225% damage'],
  },
  bash: {
    id: 'bash', name: 'Shield Bash', icon: '💥', kind: 'active', cost: 1, cooldown: [8, 7, 6, 5],
    description: 'Slam the nearest foe in front and stun it.',
    levels: ['Stunned for 1 s', 'Stunned for 1.5 s', 'Stunned for 2 s', 'Stunned for 2.5 s and knocked back'],
  },
  block: {
    id: 'block', name: 'Shield Block', icon: '🛡️', kind: 'passive', cost: 0, cooldown: [],
    description: 'Your shield may stop a hit from the front completely. Mind your back.',
    levels: V.block.chance.map((c) => `${pct(c)} chance to block`),
  },
  shieldcharge: {
    id: 'shieldcharge', name: 'Shield Charge', icon: '🐏', kind: 'ultimate', cost: 3, cooldown: [35],
    description: 'Charge 10 m behind the shield, carrying every foe along: 200% damage and a 2 s stun at the end, then you hit 30% harder for 6 s.',
    levels: ['Carry them all, stun them all'],
  },
  leap: {
    id: 'leap', name: 'Leaping Chop', icon: '🪓', kind: 'active', cost: 1, cooldown: [9, 8, 7, 6],
    description: 'Leap in and bring the axe down on everyone where you land.',
    levels: ['5 m leap, 150% damage', '175% damage', '7 m leap, 200% damage', '225% damage, and they stagger'],
  },
  roar: {
    id: 'roar', name: 'Battle Roar', icon: '😤', kind: 'active', cost: 2, cooldown: [14, 13, 12, 10],
    description: 'Throw the foes around you back and scare them off. Bosses stand, but hit 30% weaker.',
    levels: ['4 m, scared for 1.5 s', '5 m, scared for 2 s', '6 m, scared for 2.5 s', '7 m, scared for 3 s'],
  },
  wildblood: {
    id: 'wildblood', name: 'Wild Blood', icon: '🩸', kind: 'passive', cost: 0, cooldown: [],
    description: 'The closer to death, the faster you heal.',
    levels: V.wildblood.regen.map((r) => `Up to ${pct(r)} of your health each second`),
  },
  rampage: {
    id: 'rampage', name: 'Rampage', icon: '😡', kind: 'ultimate', cost: 3, cooldown: [40],
    description: 'For 8 s, leaps are free and every kill readies the next one. Against a boss it is ready every 2 s.',
    levels: ['8 s of leaping from kill to kill'],
  },
};

/** Each hero's kit, in slot order: actives, then the passive, the ultimate last (heroes without one yet: their first skills, heroes.ts). */
export const KITS: Partial<Record<HeroClass, readonly SkillId[]>> = {
  elf: ['roll', 'doubleshot', 'headshot', 'bagskytt'],
  knight: ['sweep', 'bash', 'block', 'shieldcharge'],
  barbarian: ['leap', 'roar', 'wildblood', 'rampage'],
};

/** Wild Blood: health back per second at `health` of `max`. */
export function wildBloodRegen(level: number, health: number, max: number): number {
  if (!level) return 0;
  return V.wildblood.regen[level - 1] * max * Math.max(0, 1 - health / max);
}

/** Does a hit travelling along (dirX, dirZ) come at the front of a hero facing `yaw`? */
export function fromTheFront(yaw: number, dirX: number, dirZ: number): boolean {
  return Math.sin(yaw) * dirX + Math.cos(yaw) * dirZ < 0;
}

/** Seconds until each skill can be used again. */
export class Cooldowns {
  private readonly left = new Map<string, { t: number; of: number }>();

  start(id: string, seconds: number): void {
    if (seconds > 0) this.left.set(id, { t: seconds, of: seconds });
  }

  /** Seconds left (0: ready). */
  of(id: string): number {
    return this.left.get(id)?.t ?? 0;
  }

  /** Share left, 1 → 0. */
  share(id: string): number {
    const c = this.left.get(id);
    return c ? c.t / c.of : 0;
  }

  /** Ready within `seconds` at the latest (0: now). */
  cut(id: string, seconds = 0): void {
    const c = this.left.get(id);
    if (!c) return;
    if (seconds <= 0) this.left.delete(id);
    else c.t = Math.min(c.t, seconds);
  }

  tick(dt: number): void {
    for (const [id, c] of this.left) if ((c.t -= dt) <= 0) this.left.delete(id);
  }

  clear(): void {
    this.left.clear();
  }
}
