/**
 * How a hero holds on: hand over hand up a rope, rung by rung up a ladder, and over a log or a low
 * wall on foot. Where the hands and feet are comes from how far along he is and nothing else, so they
 * stay where they took hold while the body goes by, up or down, fast or slow, and however long he
 * stops. (No three.js: unit tested. alive.ts bends the arms and legs to fit.)
 */
export const CLIMBS = ['rope', 'ladder', 'over', 'vault', 'wall', 'door', 'hatch'] as const; // index = wire code: append only
export type ClimbKind = (typeof CLIMBS)[number];

/** A ladder he can climb: this far between rungs, this wide between the rails, and this far ahead of him (m); the rails go on `rails` above its top. The first rung is one gap off the ground. */
export const LADDER = { rung: 0.28, wide: 0.6, out: 0.44, rails: 1.3 };
/** The rope hangs this far ahead of him (m). */
export const ROPE_AHEAD = 0.38;
/** Every hand goes up this much at a time on a rope (m). */
export const ROPE_PULL = 1;

/** Metres, from between his feet: [to his left, up, ahead]. */
export type Spot = [x: number, y: number, z: number];
export interface Hold {
  /** Where the fists close (left, right); null: the arms are free. */
  hands: [Spot, Spot] | null;
  /** How far each fist is turned to lie round a rung (1), not upright round a rope or a rail (0). */
  flat: [number, number];
  /** A vault: how much of him goes with it, how the hips are tipped (back is negative, turned, to his right; radians), and his left palm: where it goes, and how far it's down (0 … 1). */
  vault?: { tip: Spot; palm: Spot; down: number };
  /** Up a wall: how the hips are tipped (forward, turned, to his right; radians), his palms (left, right) on its edge and how far each is down (0 … 1), how far the arms are thrown back for the jump (0 … 1), and how far he's hanging below them, his knees apart (0 … 1). */
  wall?: { tip: Spot; palms: [Spot, Spot]; down: [number, number]; back: number; hang: number };
  /** The soles, under the ball of the foot (left, right), and how far each foot points down (radians). */
  feet: [Spot, Spot];
  toes: [number, number];
  /** The hips: to the left, up and ahead of where they are when he stands. */
  hips: Spot;
  /** How far he bends forward and to his left (radians). */
  bend: number;
  sway: number;
}

const smooth = (k: number) => {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Steps up by 1 for every 1 of `u`: still at first, then up in the last `quick` of it. `air`: how far through that it is (0: holding). */
function step(u: number, quick: number): { at: number; air: number } {
  const n = Math.floor(u);
  const k = Math.max(0, (u - n - (1 - quick)) / quick);
  return { at: n + smooth(k), air: k };
}
const arc = (air: number) => Math.sin(air * Math.PI);

/** `up` m up a ladder `high` m high. One hand and the other foot go together, two rungs at a time; near the top the hands take the rails. */
export function onLadder(up: number, high = Infinity): Hold {
  const { rung, wide, out, rails } = LADDER;
  const gap = 2 * rung;
  const [a, b] = [step(up / gap, 0.4), step(up / gap + 0.5, 0.4)];
  const hand = (side: number, s: typeof a, start: number): [Spot, number] => {
    const y = s.at * gap + start;
    const rail = smooth((y - high) / rung);
    return [[side * (wide / 2 - 0.09 * (1 - rail)), Math.min(y, high + rails - 0.12) - up + arc(s.air) * 0.05, out - arc(s.air) * 0.1], 1 - rail];
  };
  const foot = (side: number, s: typeof a, start: number): Spot => [side * 0.13, s.at * gap + start - up + arc(s.air) * 0.05, out - arc(s.air) * 0.15];
  const side = Math.sin((up / gap) * Math.PI * 2);
  const [[left, flatL], [right, flatR]] = [hand(1, b, 6 * rung), hand(-1, a, 7 * rung)];
  return {
    hands: [left, right],
    flat: [flatL, flatR],
    feet: [foot(1, a, rung), foot(-1, b, 0)],
    toes: [arc(a.air) * 0.35 - 0.12, arc(b.air) * 0.35 - 0.12],
    hips: [side * 0.035, -0.12, 0.09],
    bend: 0.1,
    sway: -side * 0.05,
  };
}

/** `up` m up the rope: hand over hand, the feet gripping it between them and drawn up as the arms pull. */
export function onRope(up: number): Hold {
  const [a, b] = [step(up / ROPE_PULL, 0.42), step(up / ROPE_PULL + 0.5, 0.42)];
  const f = step((up / ROPE_PULL) * 2 + 0.3, 0.5);
  const hand = (side: number, s: typeof a, start: number): Spot => [side * arc(s.air) * 0.13, (s.at - start) * ROPE_PULL - up + 2.06, ROPE_AHEAD - arc(s.air) * 0.05];
  const knees = (f.at - 0.3) * ROPE_PULL * 0.5 - up + 0.36;
  const side = Math.sin((up / ROPE_PULL) * Math.PI * 2);
  return {
    hands: [hand(1, b, 0.5), hand(-1, a, 0)],
    flat: [0, 0],
    feet: [[0.055, knees + 0.07, ROPE_AHEAD + 0.03], [-0.055, knees - 0.03, ROPE_AHEAD - 0.01]],
    toes: [0.5, 0.35],
    hips: [side * 0.03, -0.05, -0.02],
    bend: 0.06,
    sway: side * 0.09,
  };
}

/** Over an obstacle on foot: how long it takes (s), how far (m), and how high and deep the obstacle may be (m). */
export const OVER = { time: 1.15, far: 1.9, high: 0.65, deep: 0.7 };

/** Where he is, `k` (0 … 1) of the way over something `high` m high: this far ahead of its middle, and this high up. */
export function overAt(k: number, high: number): { ahead: number; up: number } {
  // (A little slower on top, where he finds his balance.)
  const c = Math.min(1, Math.max(0, k));
  return { ahead: (c - 0.5 + Math.sin(c * Math.PI * 2) * 0.035) * OVER.far, up: high * 0.92 * smooth((c - 0.22) / 0.27) * (1 - smooth((c - 0.55) / 0.25)) };
}

/** One foot up on top, the other swung over and down on the far side. */
export function overIt(k: number, high: number): Hold {
  const at = overAt(k, high);
  const half = OVER.far / 2;
  /** A foot from one spot to the next, lifted by `lift` over the straight way, between `from` and `to`. */
  const go = (from: Spot, to: Spot, start: number, end: number, lift: number): [Spot, number] => {
    const t = Math.min(1, Math.max(0, (k - start) / (end - start)));
    const s = smooth(t);
    // (Up first, then across; down last.)
    const rise = to[1] > from[1] ? smooth(t * 1.5) : to[1] < from[1] ? smooth(t * 1.5 - 0.5) : s;
    return [[mix(from[0], to[0], s), mix(from[1], to[1], rise) + arc(t) * lift, mix(from[2], to[2], s)], t > 0 && t < 1 ? arc(t) : 0];
  };
  const X = 0.12;
  const [left, leftAir] = go([X, 0, -half * 0.62], [X, 0, half * 0.62], 0.25, 0.75, high + 0.12);
  const [right, rightAir] = k < 0.5 ? go([-X, 0, -half - 0.1], [-X * 0.7, high, 0.05], 0.01, 0.25, 0.14) : go([-X * 0.7, high, 0.05], [-X, 0, half + 0.12], 0.75, 1, 0.08);
  const here = ([x, y, z]: Spot): Spot => [x, y - at.up, z - at.ahead];
  const up = high > 0 ? at.up / (high * 0.92) : 0;
  return {
    hands: null,
    flat: [0, 0],
    feet: [here(left), here(right)],
    toes: [leftAir * 0.5, rightAir * 0.35],
    hips: [-0.05 * up, -0.05, 0.02],
    bend: 0.1 + 0.16 * smooth(k / 0.25) * (1 - smooth((k - 0.35) / 0.3)),
    sway: -0.07 * up,
  };
}

/** Over a table on one hand: how long it takes (s), how far (m), and how high and deep the table may be (m). */
export const VAULT = { time: 0.95, far: 3.4, high: [0.7, 1], deep: 1 } as const;

export type Key = readonly [at: number, ...values: number[]];
/** A smooth way through `keys`; it rests wherever two in a row are the same, and never swings past one. */
export function through(keys: readonly Key[], k: number): number[] {
  const next = keys.findIndex(([at]) => at > k);
  const i = next < 0 ? keys.length - 1 : Math.max(1, next);
  const [a, b] = [keys[i - 1], keys[i]];
  const span = b[0] - a[0];
  const t = Math.min(1, Math.max(0, (k - a[0]) / span));
  const slope = (j: number, n: number) => {
    const [was, here, then] = [keys[j - 1], keys[j], keys[j + 1]];
    if (!was || !then || (here[n] - was[n]) * (then[n] - here[n]) <= 0) return 0;
    return (then[n] - was[n]) / (then[0] - was[0]);
  };
  return a.slice(1).map((from, j) => {
    const n = j + 1;
    const [p, q] = [slope(i - 1, n) * span, slope(i, n) * span];
    return from + p * t + (3 * (b[n] - from) - 2 * p - q) * t * t + (2 * (from - b[n]) + p + q) * t * t * t;
  });
}

/** Where he is, `k` (0 … 1) of the way over a table `high` m high: this far ahead of its middle, and this high up. */
export function vaultAt(k: number, high: number): { ahead: number; up: number } {
  const c = Math.min(1, Math.max(0, k));
  // (Slower at the top, where he hangs in the air over his hand.)
  const [up] = through([[0, 0], [0.2, 0], [0.34, high - 0.56], [0.47, high - 0.45], [0.58, high - 0.53], [0.82, 0], [1, 0]], c);
  return { ahead: (c - 0.5 + Math.sin(c * Math.PI * 2) * 0.06) * VAULT.far, up };
}

/** The left hand down on the table, the arm straight, and the whole of him flung out flat over it, his legs kicked out to the right and ahead; down on one foot, then the other, and on. */
export function vaultIt(k: number, high: number): Hold {
  const at = vaultAt(k, high);
  const here = ([x, y, z]: number[]): Spot => [x, y - at.up, z - at.ahead];
  const right = through([[0, -0.12, 0, -1.5], [0.06, -0.12, 0, -1.5], [0.2, -0.36, 0.5, -1.1], [0.3, -0.84, high + 0.52, -0.35], [0.4, -0.86, high + 0.92, 0.36], [0.52, -0.68, high + 0.76, 0.84], [0.66, -0.4, high * 0.85, 1.18], [0.79, -0.13, 0, 1.25], [1, -0.13, 0, 1.25]], k);
  // (The lower leg is tucked, and snaps out after the other.)
  const left = through([[0, 0.12, 0, -1.2], [0.2, 0.12, 0, -1.2], [0.29, -0.26, high * 0.8, -0.85], [0.36, -0.5, high + 0.24, -0.38], [0.44, -0.56, high + 0.4, 0.12], [0.56, -0.6, high + 0.38, 0.8], [0.69, -0.24, high * 0.72, 1.3], [0.86, 0.12, 0, 1.6], [1, 0.12, 0, 1.6]], k);
  const [pitch, yaw, roll, sink] = through([[0, 0.12, 0, 0, -0.03], [0.17, 0.26, -0.3, 0.08, -0.18], [0.31, 0, 0.2, -0.95, 0], [0.42, -0.2, 0.55, -1.3, 0], [0.55, -0.26, 0.62, -1.14, 0], [0.69, 0, 0.3, -0.4, -0.02], [0.85, 0.42, -0.1, 0, -0.28], [1, 0.14, 0, 0, -0.05]], k);
  const off = through([[0, 0], [0.2, 0], [0.4, 1], [0.57, 1], [0.8, 0], [1, 0]], k)[0];
  return {
    hands: null,
    flat: [0, 0],
    vault: { tip: [pitch, yaw, roll], palm: here([0.35, high, -0.17]), down: smooth((k - 0.18) / 0.19) * (1 - smooth((k - 0.54) / 0.13)) },
    feet: [here(left), here(right)],
    toes: [0.6 * off, 0.75 * off],
    hips: [-0.2 * off, sink, 0],
    bend: 0,
    sway: 0,
  };
}

/** Up a wall taller than he is: how long it takes (s), how high it may be (m), and how far before its face he starts and beyond it he ends (m). */
export const WALL = { time: 1.75, high: [2.2, 3], from: 0.8, to: 0.85 } as const;

/** Where he is, `k` (0 … 1) of the way up a wall `high` m high: this far ahead of its face, and this high up. */
export function wallAt(k: number, high: number): { ahead: number; up: number } {
  const c = Math.min(1, Math.max(0, k));
  const [ahead, up] = through([
    [0, -WALL.from, 0], [0.12, -0.6, 0], [0.21, -0.42, high - 2.06], [0.3, -0.4, high - 2.2], [0.38, -0.4, high - 2.17], [0.53, -0.37, high - 1.5], [0.65, -0.27, high - 1.04],
    [0.72, -0.21, high - 1.0], [0.8, -0.1, high - 0.8], [0.88, 0.14, high - 0.34], [0.94, 0.46, high - 0.03], [1, WALL.to, high],
  ], c);
  return { ahead, up };
}

/** A jump off one foot, a kick against the wall, both hands on its edge; he hangs, pulls himself up with his feet walking, pushes down until his arms are straight, sets a foot on top, and stands. */
export function wallIt(k: number, high: number): Hold {
  const at = wallAt(k, high);
  const here = ([x, y, z]: number[]): Spot => [x, y - at.up, z - at.ahead];
  const right = through([
    [0, -0.12, 0, -0.75], [0.09, -0.12, 0, -0.75], [0.155, -0.15, high - 1.82, -0.08], [0.195, -0.15, high - 1.82, -0.08], [0.3, -0.17, high - 1.95, -0.07], [0.4, -0.17, high - 1.95, -0.07], [0.47, -0.17, high - 1.42, -0.07],
    [0.51, -0.17, high - 1.42, -0.07], [0.62, -0.2, high - 1.1, -0.34], [0.68, -0.26, high - 0.5, -0.3], [0.735, -0.3, high + 0.13, -0.07], [0.785, -0.22, high, 0.2], [0.91, -0.22, high, 0.2], [0.95, -0.18, high + 0.08, 0.5], [0.99, -0.14, high, 0.8], [1, -0.14, high, 0.8],
  ], k);
  const left = through([
    [0, 0.12, 0, -0.52], [0.13, 0.12, 0, -0.52], [0.2, 0.14, high - 1.93, -0.4], [0.29, 0.16, high - 1.8, -0.07], [0.42, 0.16, high - 1.8, -0.07], [0.53, 0.16, high - 1.2, -0.07], [0.57, 0.16, high - 1.2, -0.07],
    [0.7, 0.13, high - 0.86, -0.42], [0.82, 0.13, high - 0.6, -0.34], [0.87, 0.13, high + 0.14, 0.02], [0.92, 0.12, high, 0.56], [1, 0.12, high, 0.56],
  ], k);
  const [pitch, roll, sink] = through([
    [0, 0.08, 0, -0.03], [0.1, 0.3, 0, -0.3], [0.2, -0.1, 0.06, 0], [0.3, 0.02, 0, 0], [0.42, 0.06, -0.09, 0], [0.52, 0.16, 0.08, 0], [0.64, 0.3, 0, 0], [0.72, 0.42, 0, 0], [0.8, 0.52, -0.08, -0.02], [0.91, 0.26, 0, -0.1], [1, 0.05, 0, -0.03],
  ], k);
  // (Toes up against the wall, trailing in the air, flat on top.)
  const [toeR] = through([[0, 0], [0.09, 0.3], [0.15, -0.9], [0.52, -0.9], [0.62, 0.7], [0.74, 0.35], [0.785, 0], [1, 0]], k);
  const [toeL] = through([[0, 0], [0.14, 0.1], [0.19, 0.8], [0.29, -0.9], [0.58, -0.9], [0.68, 0.8], [0.84, 0.8], [0.89, 0.2], [0.92, 0], [1, 0]], k);
  const grab = smooth((k - 0.11) / 0.09);
  return {
    hands: null,
    flat: [0, 0],
    wall: {
      tip: [pitch, 0, roll],
      palms: [here([0.25, high, 0.06]), here([-0.25, high, 0.06])],
      down: [grab * (1 - smooth((k - 0.8) / 0.08)), grab * (1 - smooth((k - 0.76) / 0.08))],
      back: smooth(k / 0.08) * (1 - smooth((k - 0.1) / 0.06)),
      hang: smooth((k - 0.14) / 0.06) * (1 - smooth((k - 0.6) / 0.1)),
    },
    feet: [here(left), here(right)],
    toes: [toeL, toeR],
    hips: [0, sink, 0],
    bend: 0,
    sway: 0,
  };
}

/** How long it takes to climb onto a ladder, off its top, and each metre between (s). */
export const LADDER_PACE = { on: 0.35, off: 0.55, metre: 0.62 };

/** Going up a ladder `high` m high, `t` s after taking hold: how far up, how far ahead of where he took hold, and how much he holds on. `t` past `time`: he's up. */
export function upLadder(high: number, t: number): { up: number; ahead: number; hold: number; time: number } {
  const { on, off, metre } = LADDER_PACE;
  const time = on + high * metre + off;
  const top = time - off;
  const k = Math.min(1, Math.max(0, (t - on) / (top - on)));
  const over = smooth((t - top) / off);
  return { up: high * k, ahead: over * (LADDER.out + 0.45), hold: smooth(t / on) * (1 - smooth((t - top) / (off * 0.7))), time };
}
/** The same way down, backwards: he takes hold from the top, facing the ladder. */
export function downLadder(high: number, t: number): ReturnType<typeof upLadder> {
  const { time } = upLadder(high, 0);
  return upLadder(high, time - t);
}
