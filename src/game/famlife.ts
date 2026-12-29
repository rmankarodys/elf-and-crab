import { ico } from '../icons';
import { FAMILIARS, SPELLS, type FamiliarKind } from './familiars';

/**
 * The familiar's two ways to play, its health, and how it grows. Pure data + logic; unit tested.
 * - **little** (about 4–5 years): follows the hero by itself, its spells aim themselves, and it grows
 *   by itself. Out of health it is only dizzy for a moment.
 * - **grown** (about 6–7): steers and aims itself, and picks one of two cards for each level. Out of
 *   health it's knocked out until the hero helps it up.
 */
export type FamiliarMode = 'little' | 'grown';
export const FAMILIAR_MODES: FamiliarMode[] = ['little', 'grown']; // index = wire code: append only

export const MODES: Record<FamiliarMode, { icon: string; name: string; blurb: string }> = {
  little: { icon: '🐣', name: 'Little', blurb: '4–5 years: it follows the hero, and its spells aim themselves' },
  grown: { icon: '🐾', name: 'Grown', blurb: '6–7 years: steer, aim, and choose how it grows' },
};

interface LifeDef {
  /** Health at level 1 (the hero has 100). */
  health: number;
  /** Heals by itself after this long unhurt (s), by this share of its health a second. */
  restAfter: number;
  rest: number;
  /** Down for this long (s) if nobody helps, then up with this share of its health. */
  down: number;
  wake: number;
  /** Can the hero help it up? */
  helped: boolean;
}

export const LIFE: Record<FamiliarMode, LifeDef> = {
  little: { health: 400, restAfter: 3, rest: 0.12, down: 4, wake: 1, helped: false },
  grown: { health: 250, restAfter: 5, rest: 0.05, down: 15, wake: 0.5, helped: true },
};
/** More health for each level past the first. */
export const HEALTH_PER_LEVEL = 0.05;
/** How a fast wolf and a sturdy crab differ. */
export const TOUGHNESS: Record<FamiliarKind, number> = { crab: 1.15, capybara: 1.2, wolf: 0.85, goldfish: 1, iguana: 1 };
/** The hero this near (m), for this long (s), helps it up. */
export const HELP = { reach: 2.4, seconds: 2 };
/** A blow taken: safe from the next one for this long (s); longer just after getting up. */
const SAFE = 1;
const SAFE_UP = 2;

export class FamiliarLife {
  mode: FamiliarMode = 'grown';
  health = LIFE.grown.health;
  max = LIFE.grown.health;
  /** Seconds left down (0: it's up), and how far the hero is with helping (s). */
  down = 0;
  help = 0;
  private safe = 0;
  private unhurt = 0;

  get up(): boolean {
    return this.down <= 0;
  }

  get share(): number {
    return this.health / this.max;
  }

  /** How near it is to getting up, 0..1. */
  get waking(): number {
    return this.up ? 1 : Math.max(1 - this.down / LIFE[this.mode].down, this.help / HELP.seconds);
  }

  /** The most health it can have now; what it has grows along. */
  setMax(kind: FamiliarKind, level: number, bonus: number): void {
    const max = Math.round(LIFE[this.mode].health * TOUGHNESS[kind] * (1 + HEALTH_PER_LEVEL * (level - 1)) * (1 + bonus));
    if (max === this.max) return;
    this.health = Math.min(max, Math.max(1, this.health + Math.max(0, max - this.max)));
    if (!this.up) this.health = 0;
    this.max = max;
  }

  /** Up and well (a new level, a new creature). */
  restore(): void {
    this.health = this.max;
    this.down = this.help = this.safe = this.unhurt = 0;
  }

  /** What a hit did. */
  hurt(amount: number): 'missed' | 'hurt' | 'down' {
    if (!this.up || this.safe > 0) return 'missed';
    this.health = Math.max(0, this.health - amount);
    this.safe = SAFE;
    this.unhurt = 0;
    if (this.health > 0) return 'hurt';
    this.down = LIFE[this.mode].down;
    this.help = 0;
    return 'down';
  }

  /** `heroNear`: the hero stands beside it. Returns how it got up, on the step it does. */
  update(dt: number, heroNear: boolean): 'woke' | 'helped' | null {
    const def = LIFE[this.mode];
    if (this.up) {
      this.safe = Math.max(0, this.safe - dt);
      this.unhurt += dt;
      if (this.unhurt >= def.restAfter) this.health = Math.min(this.max, this.health + this.max * def.rest * dt);
      return null;
    }
    this.down = Math.max(0, this.down - dt);
    this.help = def.helped && heroNear ? this.help + dt : 0;
    const helped = this.help >= HELP.seconds;
    if (this.down > 0 && !helped) return null;
    this.down = this.help = 0;
    this.health = this.max * def.wake;
    this.safe = SAFE_UP;
    this.unhurt = 0;
    return helped ? 'helped' : 'woke';
  }
}

// ── Growing ─────────────────────────────────────────────────────────────────────────────────────

export type CardId = 'bite' | 'first' | 'second' | 'health' | 'speed' | 'ultimate';
export const CARD_IDS: CardId[] = ['bite', 'first', 'second', 'health', 'speed', 'ultimate']; // index = wire code: append only
/** Each card can be taken this often. */
export const CARD_RANKS = 3;
/** What each card adds, every time it's taken. */
export const CARD_STEP: Record<CardId, number> = { bite: 0.15, first: 0.1, second: 0.1, health: 0.12, speed: 0.05, ultimate: 0.12 };
/** The little one grows by itself: this much more damage and shorter waits for each level. */
export const LITTLE_STEP = { power: 0.04, wait: 0.02 };

/** A card's face for this creature. */
export function cardFace(id: CardId, kind: FamiliarKind): { icon: string; name: string; text: string } {
  const pct = Math.round(CARD_STEP[id] * 100);
  const spell = SPELLS[FAMILIARS[kind].spells[id === 'second' ? 1 : 0]];
  switch (id) {
    case 'bite':
      return { icon: ico('cards/bite'), name: 'Stronger', text: `+${pct}% damage` };
    case 'first':
    case 'second':
      return { icon: spell.icon, name: spell.name, text: `Ready ${pct}% sooner` };
    case 'health':
      return { icon: ico('cards/health'), name: 'Tougher', text: `+${pct}% health` };
    case 'speed':
      return { icon: ico('cards/speed'), name: 'Faster', text: `+${pct}% speed` };
    case 'ultimate':
      return { icon: ico('cards/ultimate'), name: 'Power', text: `Ultimate fills ${pct}% faster` };
  }
}

/** The cards taken this run. */
export class Growth {
  private readonly ranks = new Map<CardId, number>();
  private offer: [CardId, CardId] | null = null;

  rank(id: CardId): number {
    return this.ranks.get(id) ?? 0;
  }

  bonus(id: CardId): number {
    return this.rank(id) * CARD_STEP[id];
  }

  get taken(): number {
    return [...this.ranks.values()].reduce((a, b) => a + b, 0);
  }

  /** The two cards to choose from, while there's a level to spend (the same two until one is taken). */
  offered(level: number, rng: () => number = Math.random): [CardId, CardId] | null {
    if (this.taken >= level - 1) return (this.offer = null);
    if (this.offer) return this.offer;
    const left = CARD_IDS.filter((id) => this.rank(id) < CARD_RANKS);
    const first = left.splice(Math.floor(rng() * left.length), 1)[0];
    const second = left[Math.floor(rng() * left.length)];
    return (this.offer = first && second ? [first, second] : null);
  }

  /** Takes offered card `i`; false if there is none. */
  take(i: number): boolean {
    const id = this.offer?.[i];
    if (!id) return false;
    this.ranks.set(id, this.rank(id) + 1);
    this.offer = null;
    return true;
  }

  /** For a save: the cards taken, and how often. */
  encode(): [CardId, number][] {
    return [...this.ranks];
  }

  decode(cards: readonly (readonly [string, number])[]): void {
    this.reset();
    for (const [id, n] of cards) if ((CARD_IDS as string[]).includes(id)) this.ranks.set(id as CardId, n);
  }

  reset(): void {
    this.ranks.clear();
    this.offer = null;
  }
}
