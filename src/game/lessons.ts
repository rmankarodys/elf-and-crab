import type { SpellKey } from './spells';
import { SPELLBOOK } from './spells';
import { keyLabel } from './abilities';
import { profileKey } from './profiles';
import { loadProgress } from './progress';

/** What a new player is taught while playing, one thing at a time, in this order. */
export const LESSONS = ['walk', 'shoot', 'skill', 'spell', 'rush'] as const;
export type Lesson = (typeof LESSONS)[number];

/** How long one stays up, if nobody does it (s); then it waits for the next level. */
const PATIENCE = 40;
/** Metres walked, and shots loosed, until it's plain that they know. */
const WALKED = 6;
const SHOTS = 3;

export type Way = 'keys' | 'touch' | 'pad';

/** What's true now, for choosing what to teach. */
export interface Moment {
  /** The first level. */
  first: boolean;
  /** The hunt has begun. */
  fighting: boolean;
  /** He has a bow in hand (anyone else strikes). */
  bow: boolean;
  /** A skill learned that a button uses, and the button. */
  skill: { name: string; key: string } | null;
  /** The first spell that can be cast. */
  spell: SpellKey | null;
  /** The skill that carries him out of the way of a blow, and its button. */
  away: { name: string; key: string } | null;
}

export class Lessons {
  private readonly known: Set<Lesson>;
  private readonly keep: (known: Lesson[]) => void;
  private readonly late = new Set<Lesson>();
  private shown = 0;
  private walked = 0;
  private shots = 0;
  now: Lesson | null = null;

  constructor(known: readonly string[], keep: (known: Lesson[]) => void) {
    this.known = new Set(LESSONS.filter((l) => known.includes(l)));
    this.keep = keep;
  }

  /** A new level: what nobody did is brought up again. */
  again(): void {
    this.late.clear();
    this.now = null;
  }

  did(l: Lesson): void {
    if (this.known.has(l)) return;
    this.known.add(l);
    if (this.now === l) this.now = null;
    this.keep([...this.known]);
  }

  walk(metres: number): void {
    if (this.now === 'walk' && (this.walked += metres) >= WALKED) this.did('walk');
  }

  shot(): void {
    if (++this.shots >= SHOTS) this.did('shoot');
  }

  /** The first skill waits to be picked until walking and shooting are learned. */
  get busy(): boolean {
    return this.now === 'walk' || this.now === 'shoot';
  }

  update(dt: number, m: Moment): Lesson | null {
    const wanted = LESSONS.find((l) => !this.known.has(l) && !this.late.has(l) && this.fits(l, m)) ?? null;
    if (wanted !== this.now) {
      this.now = wanted;
      this.shown = 0;
    }
    if (this.now && (this.shown += dt) > PATIENCE) {
      this.late.add(this.now);
      this.now = null;
    }
    return this.now;
  }

  private fits(l: Lesson, m: Moment): boolean {
    switch (l) {
      case 'walk':
        return m.first;
      case 'shoot':
        return m.first && m.fighting;
      case 'skill':
        return m.fighting && !!m.skill;
      case 'spell':
        return m.fighting && !!m.spell;
      case 'rush':
        return m.fighting && !!m.away && this.known.has('skill');
    }
  }
}

const kbd = (...keys: string[]) => keys.map((k) => `<kbd>${k}</kbd>`).join(' ');

/** What a lesson says (HTML), for keys and mouse, a touch screen or a gamepad. */
export function lessonText(l: Lesson, way: Way, m: Moment): string {
  const by = <T>(keys: T, touch: T, pad: T): T => (way === 'touch' ? touch : way === 'pad' ? pad : keys);
  switch (l) {
    case 'walk':
      return by(`${kbd('W', 'A', 'S', 'D')} to walk, the mouse to look around`, 'Left thumb walks, right thumb looks around', 'Left stick walks, right stick looks around');
    case 'shoot':
      if (!m.bow) return by('Hold the left mouse button to strike', 'Hold the big button to strike', `Hold ${kbd('RT')} to strike`);
      return by('Hold the left mouse button to shoot', 'Hold the bow to shoot', `Hold ${kbd('RT')} to shoot`);
    case 'skill':
      return by(`${kbd(m.skill?.key ?? '')} ${m.skill?.name ?? ''}: try your skill`, `Tap ${m.skill?.name ?? ''} below: try your skill`, `${kbd(m.skill?.key ?? '')} ${m.skill?.name ?? ''}: try your skill`);
    case 'spell': {
      const s = m.spell && SPELLBOOK[m.spell];
      if (!s) return '';
      const letters = [...s.letters];
      return `${s.name}: ${way === 'touch' ? `tap ${kbd(...letters)}, then Cast` : `${kbd(...letters.map((c) => keyLabel(`Key${c}`)))}, then ${by('right click', '', kbd('LT'))}`}`;
    }
    case 'rush':
      return `${way === 'touch' ? '' : `${kbd(m.away?.key ?? '')} `}${m.away?.name ?? ''} just as a foe strikes: your next blow is a strong one`;
  }
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function store(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** What this profile knows. Whoever has been past the first level knows all but the newest. */
export function loadLessons(s: Store | null = store()): string[] {
  const played = loadProgress(s).furthest > 0 ? LESSONS.filter((l) => l !== 'rush') : [];
  try {
    const v = JSON.parse(s?.getItem(profileKey('learned')) ?? '[]') as unknown;
    return [...new Set([...played, ...(Array.isArray(v) ? v.filter((l): l is string => typeof l === 'string') : [])])];
  } catch {
    return played;
  }
}

export function saveLessons(known: readonly Lesson[], s: Store | null = store()): void {
  try {
    s?.setItem(profileKey('learned'), JSON.stringify(known));
  } catch {
    // not saved: they'll be told again
  }
}
