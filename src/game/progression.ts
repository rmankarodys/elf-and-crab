/**
 * The party's level and what the hero's points go into. Every kill gives its score as experience,
 * shared by the hero and the familiar (one party level, 1–12, starting over each run); every level,
 * the first included, gives a point to learn or raise one of the hero's skills (skills.ts). Pure
 * rules, unit tested; Game applies the effects.
 */
import type { HeroClass } from './heroes';
import { KITS, SKILLS, SKILL_IDS, ULTIMATE_LEVEL, type SkillId } from './skills';

export const MAX_LEVEL = 12;

/**
 * Total experience to reach each level (index = level − 1). Tuned so clearing about half of each
 * dungeon level's foes reaches level ~4 after the Woodland and 12 by the Ash King (a full clear of
 * all seven holds ~27,000).
 */
export const XP_FOR_LEVEL = [0, 500, 1050, 1750, 2550, 3500, 4600, 5900, 7450, 9300, 11450, 14000];

/** The level reached with `xp` experience. */
export function levelFor(xp: number): number {
  let level = 1;
  while (level < MAX_LEVEL && xp >= XP_FOR_LEVEL[level]) level++;
  return level;
}

/** Experience a run starting at dungeon level `room` (0-based; "continue") begins with: about what half-clearing the ones before gives. */
export const XP_AT_ROOM = [0, 1500, 3000, 4700, 7000, 10000, 13300];

/** How far through the current level (0..1; 1 at the cap). */
export function levelProgress(xp: number): number {
  const level = levelFor(xp);
  if (level >= MAX_LEVEL) return 1;
  const from = XP_FOR_LEVEL[level - 1];
  return (xp - from) / (XP_FOR_LEVEL[level] - from);
}

// ── Spending levels on skills ───────────────────────────────────────────────────────────────────

/** Why a skill can't take a point now (null: it can). */
export type LearnBlock = 'no-points' | 'maxed' | 'too-early' | 'in-a-row' | 'not-in-kit';

/** A run's experience, level, and the points spent on the hero's skills. */
export class Leveling {
  xp = 0;
  private readonly ranks = new Map<SkillId, number>();
  /** The skill raised last: the same one can't go up twice in a row. */
  private last: SkillId | null = null;

  get level(): number {
    return levelFor(this.xp);
  }

  /** Points earned (one per level, the first included) and not yet spent. */
  get points(): number {
    let spent = 0;
    for (const r of this.ranks.values()) spent += r;
    return this.level - spent;
  }

  rank(id: SkillId): number {
    return this.ranks.get(id) ?? 0;
  }

  get lastRaised(): SkillId | null {
    return this.last;
  }
  set lastRaised(id: SkillId | null) {
    this.last = id;
  }

  /** Adds experience; returns how many levels that gained. */
  addXp(amount: number): number {
    const before = this.level;
    this.xp = Math.min(XP_FOR_LEVEL[MAX_LEVEL - 1], this.xp + Math.max(0, amount));
    return this.level - before;
  }

  /** Has room to grow at this hero level (points and the last pick aside). */
  private open(id: SkillId): boolean {
    return this.rank(id) < SKILLS[id].levels.length && (SKILLS[id].kind !== 'ultimate' || this.level >= ULTIMATE_LEVEL);
  }

  /** Can `id` take a point now? */
  block(hero: HeroClass, id: SkillId): LearnBlock | null {
    const kit = KITS[hero];
    if (!kit?.includes(id)) return 'not-in-kit';
    if (this.rank(id) >= SKILLS[id].levels.length) return 'maxed';
    if (!this.open(id)) return 'too-early';
    if (this.points <= 0) return 'no-points';
    // Never the same skill twice in a row, unless it's the only one left to raise.
    if (this.last === id && kit.some((o) => o !== id && this.open(o))) return 'in-a-row';
    return null;
  }

  /** Is there a point to spend, and something to spend it on? */
  canLearn(hero: HeroClass): boolean {
    return KITS[hero].some((id) => !this.block(hero, id));
  }

  /** Spends a point on `id`; returns its new level, or null if it can't. */
  learn(hero: HeroClass, id: SkillId): number | null {
    if (this.block(hero, id)) return null;
    const r = this.rank(id) + 1;
    this.ranks.set(id, r);
    this.last = id;
    return r;
  }

  /** Takes back every point spent (the merchant's respec). */
  respec(): void {
    this.ranks.clear();
    this.last = null;
  }

  reset(): void {
    this.xp = 0;
    this.respec();
  }

  /** Network form: [xp, level of each skill in SKILL_IDS order]. */
  encode(): number[] {
    return [Math.round(this.xp), ...SKILL_IDS.map((id) => this.rank(id))];
  }

  /** From the network form (the familiar's tablet). */
  decode(t: readonly number[]): void {
    this.xp = t[0] ?? 0;
    this.respec();
    SKILL_IDS.forEach((id, i) => {
      const r = t[i + 1] ?? 0;
      if (r) this.ranks.set(id, r);
    });
  }
}

/** Gold to reset the skills at the merchant's camp. */
export function respecCost(level: number): number {
  return 40 * level;
}
