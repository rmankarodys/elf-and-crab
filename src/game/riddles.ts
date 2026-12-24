/**
 * Rune Seal riddles for the familiar to solve between rooms: pictures to match (little), or counting,
 * rows of pictures and small sums (grown). In a sum both numbers are single
 * digits (1–9, never 0); a sum is at most 15 and a difference at least 1, so no step involves 0.
 * Pure logic, unit tested.
 */
export interface Riddle {
  a: number;
  op: '+' | '−';
  b: number;
  answer: number;
  /** Four choices (the answer among them), shuffled. */
  choices: number[];
  /** A picture riddle instead of a sum: what to look at, in a row (❓: what's missing). */
  look?: string[];
  /** The pictures to choose from (`choices` are then their places in this list). */
  faces?: string[];
}

/** Riddles to solve to break a seal. */
export const SEAL_RIDDLES = 3;
/** Largest answer a riddle (or a wrong choice) can have. */
export const MAX_ANSWER = 15;

/** A new riddle; never the same question as `avoid` (used after a wrong answer). */
export function makeRiddle(rng: () => number = Math.random, avoid?: Pick<Riddle, 'a' | 'op' | 'b'> | null): Riddle {
  const int = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
  let a: number;
  let b: number;
  let op: Riddle['op'];
  for (let guard = 0; ; guard++) {
    if (rng() < 0.5) {
      op = '+';
      a = int(1, 9);
      b = int(1, Math.min(9, MAX_ANSWER - a));
    } else {
      op = '−';
      a = int(2, 9);
      b = int(1, a - 1);
    }
    if (!avoid || guard > 50 || avoid.a !== a || avoid.op !== op || avoid.b !== b) break;
  }
  const answer = op === '+' ? a + b : a - b;
  // Three wrong choices near the answer (still 1..MAX_ANSWER), no repeats.
  const wrong = new Set<number>();
  for (let guard = 0; wrong.size < 3 && guard < 100; guard++) {
    const w = answer + int(-3, 3);
    if (w !== answer && w >= 1 && w <= MAX_ANSWER) wrong.add(w);
  }
  for (let w = 1; wrong.size < 3; w++) if (w !== answer) wrong.add(w);
  const choices = [answer, ...wrong];
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return { a, op, b, answer, choices };
}

// ── Riddles for each way to play ────────────────────────────────────────────────────────────────

/** Pictures (and colours) that can't be mistaken for one another. */
const PICTURES = [
  ['🐶', '🐱', '🐸', '🐷', '🐥'],
  ['🍎', '🍌', '🍇', '🥕', '🍓'],
  ['🔴', '🔵', '🟡', '🟢', '🟣'],
  ['⭐', '🌙', '🌸', '🍄', '🔥'],
];

function shuffled<T>(list: readonly T[], rng: () => number): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const pictures = (rng: () => number) => shuffled(PICTURES[Math.floor(rng() * PICTURES.length)], rng);

function picked(look: string[], right: string, wrong: string[], rng: () => number): Riddle {
  const faces = shuffled([right, ...wrong], rng);
  return { a: 0, op: '+', b: 0, answer: faces.indexOf(right), choices: faces.map((_, i) => i), look, faces };
}

/** Which one is the same? (No reading, no numbers.) */
export function sameRiddle(rng: () => number = Math.random): Riddle {
  const [right, ...others] = pictures(rng);
  return picked([right], right, others.slice(0, 2), rng);
}

/** What comes next in the row? */
export function nextRiddle(rng: () => number = Math.random): Riddle {
  const [x, y, z] = pictures(rng);
  const beat = [[x, y], [x, x, y], [x, y, z]][Math.floor(rng() * 3)];
  const length = beat.length * 2 + Math.floor(rng() * beat.length);
  const row = Array.from({ length }, (_, i) => beat[i % beat.length]);
  const right = beat[length % beat.length];
  return picked([...row, '❓'], right, [x, y, z].filter((p) => p !== right), rng);
}

/** How many are there? */
export function countRiddle(rng: () => number = Math.random): Riddle {
  const n = 3 + Math.floor(rng() * 7);
  const near = shuffled([n - 2, n - 1, n + 1, n + 2], rng).slice(0, 3);
  return { a: 0, op: '+', b: 0, answer: n, choices: shuffled([n, ...near], rng), look: new Array<string>(n).fill(pictures(rng)[0]) };
}

/** What makes two riddles the same question. */
function asked(r: Riddle): string {
  return r.look ? r.look.join('') : `${r.a}${r.op}${r.b}`;
}

/** The next riddle for a little or a grown familiar; never the question just missed. */
export function riddleFor(little: boolean, rng: () => number = Math.random, avoid?: Riddle | null): Riddle {
  for (;;) {
    const roll = rng();
    const r = little ? sameRiddle(rng) : roll < 0.34 ? countRiddle(rng) : roll < 0.67 ? nextRiddle(rng) : makeRiddle(rng);
    if (!avoid || asked(r) !== asked(avoid)) return r;
  }
}
