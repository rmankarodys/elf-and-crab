import { Sculpt, ball, block, drum, hoop, limb, spike, type Paint, type V } from './sculpt';

/**
 * Two-legged monsters: bodies share one set of joints, so one animation (monsterVisual.ts) fits all:
 * head, arm_<side> → forearm_<side>, leg_<side> → shin_<side>, `tool` (in the right hand, side −1),
 * `off` (in the left hand), and `cape`, `jaw`, `spin` or `bob_<n>` where a monster has them.
 */

export interface Limbs {
  /** Right-hand side positions; x is mirrored for the other side. */
  hip: V;
  knee: V;
  foot: V;
  shoulder: V;
  elbow: V;
  hand: V;
  /** Radii: thigh, knee, ankle. */
  leg: V;
  /** Radii: shoulder, elbow, wrist. */
  arm: V;
  fist: number;
  /** Boot: half-width and length. */
  boot: readonly [number, number];
  thigh: Paint;
  shin: Paint;
  shoe: Paint;
  sleeve: Paint;
  forearm: Paint;
  glove: Paint;
}

export const flip = (v: V, side: number): V => [v[0] * side, v[1], v[2]];

export function legs(s: Sculpt, o: Limbs): void {
  s.both((k) => {
    const [h, n, f] = [flip(o.hip, k), flip(o.knee, k), flip(o.foot, k)];
    const [w, long] = o.boot;
    s.bone(`leg_${k}`, h).bone(`shin_${k}`, n, `leg_${k}`);
    s.put(`leg_${k}`, limb([[...h, o.leg[0]], [...n, o.leg[1]]], { radial: 8 }), o.thigh);
    s.put(`shin_${k}`, limb([[...n, o.leg[1] * 0.98], [f[0], w * 0.8, f[2], o.leg[2]]], { radial: 8 }), o.shin);
    s.put(`shin_${k}`, limb([[f[0], w * 0.62, f[2] - long * 0.22, w * 0.85, w * 0.62], [f[0] + k * long * 0.06, w * 0.55, f[2] + long * 0.6, w, w * 0.55]], { radial: 8 }), o.shoe);
  });
}

export function arms(s: Sculpt, o: Limbs, sides: readonly number[] = [-1, 1]): void {
  for (const k of sides) {
    const [a, e, h] = [flip(o.shoulder, k), flip(o.elbow, k), flip(o.hand, k)];
    s.bone(`arm_${k}`, a).bone(`forearm_${k}`, e, `arm_${k}`);
    s.put(`arm_${k}`, limb([[...a, o.arm[0]], [...e, o.arm[1]]], { radial: 8 }), o.sleeve);
    s.put(`forearm_${k}`, limb([[...e, o.arm[1] * 0.98], [...h, o.arm[2]]], { radial: 8 }), o.forearm);
    fist(s, `forearm_${k}`, h, o.fist, k, o.glove);
  }
}

export function fist(s: Sculpt, bone: string, at: V, r: number, side: number, paint: Paint): void {
  s.put(bone, ball(at, [r * 0.9, r, r * 1.05], [0.2, 0, 0], 9), paint);
  s.put(bone, limb([[at[0] - side * r * 0.5, at[1] + r * 0.1, at[2] + r * 0.6, r * 0.36], [at[0] + side * r * 0.25, at[1] - r * 0.05, at[2] + r * 0.98, r * 0.32]], { radial: 6, steps: 1 }), paint);
}

// ── Arms and gear ───────────────────────────────────────────────────────────────────────────────

export const STEEL = 0x9a9faa;
export const STEEL_DARK = 0x5d626e;
export const LEATHER = 0x65452f;
export const LEATHER_DARK = 0x45301f;
export const WOOD = 0x7c5638;

/** Which way a weapon points from a hand hanging at rest. */
const UP: V = [0, 0.86, 0.5];
const along = (at: V, d: number, side = 0, dir: V = UP): V => [at[0] + dir[0] * d + side, at[1] + dir[1] * d, at[2] + dir[2] * d];

export function sword(s: Sculpt, bone: string, hand: V, long: number, wide: number, steel = STEEL): void {
  s.put(bone, drum(along(hand, -long * 0.17), along(hand, long * 0.1), wide * 0.3), LEATHER_DARK);
  s.put(bone, ball(along(hand, -long * 0.19), wide * 0.42, [0, 0, 0], 7), LEATHER);
  s.put(bone, limb([[...along(hand, long * 0.12, -wide * 1.5), wide * 0.32], [...along(hand, long * 0.12, wide * 1.5), wide * 0.32]], { radial: 6, steps: 1 }), LEATHER);
  s.put(bone, limb([[...along(hand, long * 0.14), wide * 0.75, wide * 0.2], [...along(hand, long * 0.72), wide * 1.05, wide * 0.22], [...along(hand, long), 0.008]], { radial: 4, round: 0.2 }), (q) => (q.x > hand[0] ? steel : 0xc9ced8));
}

export function shaft(s: Sculpt, bone: string, hand: V, down: number, up: number, r: number, color = WOOD, dir: V = UP): V {
  s.put(bone, drum(along(hand, -down, 0, dir), along(hand, up, 0, dir), r, r, 7), color);
  return along(hand, up, 0, dir);
}

export function axe(s: Sculpt, bone: string, hand: V, long: number, size: number): void {
  const top = shaft(s, bone, hand, long * 0.3, long * 0.75, size * 0.13);
  const p = (y: number, z: number): V => [top[0], top[1] + y * size, top[2] + z * size];
  s.put(bone, limb([[...p(-0.2, 0.05), size * 0.1, size * 0.24], [...p(-0.32, 0.5), size * 0.07, size * 0.42], [...p(-0.42, 0.85), size * 0.02, size * 0.62]], { radial: 6, round: 0.1 }), (q) => (q.z > top[2] + size * 0.6 ? 0xcfd4dd : STEEL_DARK + 0x101010));
  s.put(bone, block(p(-0.18, -0.06), [size * 0.3, size * 0.4, size * 0.36], [0.5, 0, 0]), STEEL_DARK, { flat: true });
}

export function hammer(s: Sculpt, bone: string, hand: V, long: number, size: number): void {
  const top = shaft(s, bone, hand, long * 0.3, long * 0.8, size * 0.14);
  s.put(bone, drum([top[0], top[1] + size * 0.32, top[2] - size * 0.72], [top[0], top[1] - size * 0.36, top[2] + size * 0.72], size * 0.52, size * 0.52, 6), (_, n) => (n.y > 0.3 ? 0x888d9c : 0x656a7a), { flat: true });
  for (const d of [-0.6, 0.6]) s.put(bone, drum([top[0], top[1] - d * 0.47 * size, top[2] + d * size], [top[0], top[1] - d * 0.6 * size, top[2] + d * 1.28 * size], size * 0.56, size * 0.56, 6), 0x9ba0ad, { flat: true });
}

export function mace(s: Sculpt, bone: string, hand: V, long: number, size: number): void {
  const top = shaft(s, bone, hand, long * 0.25, long * 0.75, size * 0.24);
  s.put(bone, ball(top, size * 0.75, [0, 0, 0], 6), STEEL, { flat: true });
  for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1], [0.6, 0.6, 0.5], [-0.6, 0.6, 0.5]]) s.put(bone, spike([top[0] + x * size * 0.55, top[1] + y * size * 0.55, top[2] + z * size * 0.55], [top[0] + x * size * 1.2, top[1] + y * size * 1.2, top[2] + z * size * 1.2], size * 0.28, [0, 0, 0], 1, 4), STEEL_DARK, { flat: true });
}

/** A bow standing in the hand, its belly toward −z (the archer); drawn forward of the arm once raised. */
export function bow(s: Sculpt, bone: string, hand: V, size: number, wood = WOOD): void {
  // Built for an arm held straight out: it lies along z here, so raising the arm by a quarter turn stands it up.
  const p = (u: number, v: number): V => [hand[0], hand[1] + v, hand[2] + u];
  s.put(bone, limb([[...p(-size, size * 0.34), 0.012], [...p(-size * 0.86, size * 0.2), size * 0.035], [...p(-size * 0.4, -size * 0.1), size * 0.06], [...p(0, 0), size * 0.055], [...p(size * 0.4, -size * 0.1), size * 0.06], [...p(size * 0.86, size * 0.2), size * 0.035], [...p(size, size * 0.34), 0.012]], { radial: 6 }), wood);
  s.put(bone, limb([[...p(-size * 0.93, size * 0.27), 0.008], [...p(size * 0.93, size * 0.27), 0.008]], { radial: 4, steps: 1 }), 0xe8e2d0, { ink: false });
  // The nocked arrow.
  s.put(bone, limb([[...p(0, size * 0.34), 0.014], [...p(0, -size * 0.4), 0.014]], { radial: 4, steps: 1 }), 0xd8c49a, { ink: false });
  s.put(bone, spike(p(0, -size * 0.36), p(0, -size * 0.56), 0.045, [0, 0, 0], 1, 4), STEEL);
}

export function quiver(s: Sculpt, at: V, r: number, feather: number): void {
  const [x, y, z] = at;
  s.put('body', drum([x + r * 1.4, y - r * 4, z], [x - r * 0.6, y, z - r * 0.4], r * 0.8, r, 8), LEATHER);
  s.put('body', hoop([x - r * 0.5, y - r * 0.2, z - r * 0.4], r, r * 0.16, { turn: [-0.1, 0, 0.45] }), LEATHER_DARK);
  for (const i of [-1, 0, 1]) {
    const f: V = [x - r * 1.1 + i * r * 0.5, y + r * 1.5, z - r * 0.4 + (i % 2) * r * 0.4];
    s.put('body', limb([[x - r * 0.6 + i * r * 0.3, y, z - r * 0.4, 0.012], [...f, 0.012]], { radial: 4, steps: 1 }), 0xd8c49a, { ink: false });
    s.put('body', spike([f[0], f[1] - r * 0.7, f[2]], [f[0] - r * 0.3, f[1] + r * 0.5, f[2]], r * 0.36, [0, 0, 0], 0.25, 4), feather);
  }
}

export function belt(s: Sculpt, y: number, r: number, thick: number, { squash = 0.8, color = LEATHER, buckle = 0xb79a5a, z = 0 }: { squash?: number; color?: number; buckle?: number; z?: number } = {}): void {
  s.put('body', skirtBand(y, r, thick, squash, z), color);
  s.put('body', block([0, y, z + r * squash + thick * 0.12], [thick * 1.5, thick * 1.25, thick * 0.4]), buckle, { flat: true });
}
const skirtBand = (y: number, r: number, thick: number, squash: number, z: number) => limb([[0, y - thick * 0.5, z, r, r * squash], [0, y + thick * 0.5, z, r, r * squash]], { radial: 14, steps: 1, round: 0.12 });

/** A cloak down the back on its own joint. */
export function cape(s: Sculpt, y: number, z: number, wide: number, long: number, color: number, dark: number): void {
  s.bone('cape', [0, y, z]);
  s.put('cape', limb([[0, y, z, wide * 0.75, 0.05], [0, y - long * 0.4, z - long * 0.14, wide * 1.02, 0.045], [0, y - long * 0.85, z - long * 0.26, wide * 1.2, 0.04]], { radial: 12 }), (_, n) => (n.z > 0 ? dark : color));
  for (const i of [-2, -1, 0, 1, 2]) s.put('cape', spike([i * wide * 0.46, y - long * 0.82, z - long * 0.255], [i * wide * 0.52, y - long * (i % 2 ? 1 : 1.1), z - long * 0.3], wide * 0.3, [0, 0, 0], 0.16, 6), i % 2 ? dark : color);
}

/** A hood round a head at `at` of radius `r`: open in front, peaked behind. */
export function hood(s: Sculpt, at: V, r: number, color: number, dark: number, trim = color): void {
  const [x, y, z] = at;
  s.put('head', limb([[x, y - r * 0.05, z + r * 0.42, r * 1.12, r * 1.16], [x, y + r * 0.02, z - r * 0.25, r * 1.24, r * 1.26], [x, y + r * 0.12, z - r * 0.85, r * 0.8, r * 0.85], [x, y + r * 0.3, z - r * 1.6, r * 0.12]], { radial: 14, round: 0.05 }), (q, n) => (n.z > 0.75 ? 0x15131a : q.y < y - r * 0.7 ? dark : color));
  s.put('head', hoop([x, y - r * 0.03, z + r * 0.48], r * 1.14, r * 0.13, { turn: [Math.PI / 2, 0, 0], squash: 1.04 }), trim);
}
