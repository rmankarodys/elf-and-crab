/**
 * The Barbarian: bare arms, a shaggy pelt, a pleated kilt, an iron plate on one shoulder, and lightning for his mark.
 * Metres, feet on y = 0, facing +Z; his face is in sculptedFace.ts.
 */
import * as T from 'three';
import { Sculpt, ball, block, drum, hew, limb, type V } from '../game/sculpt';
import { OWN, along, arm, drape, fist, lay, lock, mix, on, open, piping, plate, run, shell, suffix, type Dressed, type P2, type Pen } from './shapes';

const B = {
  skin: 0xf3b88a, tan: 0xe09c6c, leather: 0x7a4527, hide: 0x4a2a1b, dark: 0x2f1b13, iron: 0x8f9bb0, pale: 0xc6cfde, slate: 0x5d677c, bronze: 0xc9822f, brass: 0x8d541b,
  blue: 0x2f62a8, navy: 0x1f4279, sky: 0x8fb4dc, fur: 0xa8978a, fur2: 0xcdbfb0, fur3: 0x76675d, red: 0xb8431a, bright: 0xdc6424, deep: 0x7c2a10, stubble: 0xa85f3c, amber: 0xffc23c, ember: 0xf0952a, bone: 0xeadfc8, trousers: 0x3b2c28,
};
/** Three shaggy layers, one over the other, for `makeCloak`. */
export const BARBARIAN_PELT = [
  { outside: 0x8d7d71, fold: 0x6f6158, lining: 0x4a3f39, border: 0xb3a497, hem: [0, 90, -20, 130, -20, 150, -20, 130, -20, 90, 0], width: 1.2, length: 0.9 },
  { outside: 0xa8978a, fold: 0x85766b, lining: 0x4a3f39, border: 0xc6b8aa, hem: [100, -20, 120, -20, 140, -20, 140, -20, 120, -20, 100], width: 1.22, length: 0.6, lift: 28 },
  { outside: 0xbfb0a2, fold: 0x998a7d, lining: 0x4a3f39, border: 0xddd1c4, hem: [0, 90, -20, 120, -20, 130, -20, 120, -20, 90, 0], width: 1.24, length: 0.32, lift: 54 },
];
/** His mark, bottom at (x, y): two strokes of lightning. */
const BOLT: P2[][] = [[[0.17, 1], [-0.27, 0.4], [0.05, 0.43], [0.13, 0.62]], [[0.29, 0.63], [-0.02, 0.57], [-0.08, 0.38], [-0.15, 0]]];
const bolt = (x: number, y: number, size: number): P2[][] => BOLT.map((part) => part.map(([p, q]) => [x + p * size, y + q * size]));

/** One tuft of fur: hangs from `at` by `long`, leaning `out` of the way it faces. */
function tuft(at: V, face: V, long: number, wide: number, out = 0.35): T.BufferGeometry {
  const [x, y, z] = at, [fx, , fz] = face;
  return lock([[x - fx * 0.01, y + 0.03, z - fz * 0.01, wide * 0.7, 0.012], [x + fx * long * out * 0.62, y - long * 0.42, z + fz * long * out * 0.62, wide, 0.022], [x + fx * long * out, y - long, z + fz * long * out, 0.003, 0.003]], [fx, 0.25, fz]);
}
const FURS = [B.fur, B.fur2, B.fur3, B.fur, B.fur2];
/** Tufts side by side round an oval, from angle a to b (0 = front). */
function fringe(s: Pen, bone: string, [cx, y, cz]: V, rx: number, rz: number, a: number, b: number, n: number, long: number, wide: number, out = 0.35, shift = 0): void {
  for (let i = 0; i < n; i++) { const t = a + ((b - a) * i) / Math.max(1, n - 1), [sx, cs] = [Math.sin(t), Math.cos(t)]; s.put(bone, tuft([cx + sx * rx, y, cz + cs * rz], [sx, 0, cs], long * (1 + 0.24 * Math.sin((i + shift) * 2.7)), wide, out), FURS[(i + shift) % 5]); }
}

/** On the joints of `rig` (heroLooks.ts); what gear covers is left out. */
export const barbarian = (s: Sculpt, d: Dressed = OWN): Sculpt => hew(() => {
  const [armor, belt, pants, boots, gloves, cape] = (['armor', 'belt', 'pants', 'boots', 'gloves', 'cape'] as const).map((slot) => !d.worn(slot));
  const sx = 0.385;
  s.put('neck', limb([[0, 1.5, -0.01, 0.15, 0.12], [0, 1.6, 0, 0.112, 0.1], [0, 1.69, 0.01, 0.1, 0.092]], { radial: 9, steps: 1 }), B.skin);
  if (armor) {
  // A bare chest, cut in two planes a side, in an open leather vest.
  const chest = limb([[0, 1.215, 0, 0.184, 0.142], [0, 1.32, 0.012, 0.254, 0.18], [0, 1.44, 0.014, 0.322, 0.196], [0, 1.52, 0, 0.29, 0.162], [0, 1.565, -0.01, 0.17, 0.115]], { radial: 9, steps: 1, round: 0.1 });
  s.put('chest', chest, B.hide);
  s.put('chest', drape((u, t) => { const [y, w] = along([[1.555, 0.12], [1.49, 0.15], [1.4, 0.145], [1.3, 0.1], [1.205, 0.075]], t); return on(chest, u * w, y, 0.012); }, [-1, -0.5, 0, 0.5, 1], run(0, 1, 4), 0.02), B.skin, { ink: false });
  s.both((k) => {
    const pec = ([[0.008, 1.5], [0.135, 1.505], [0.165, 1.44], [0.12, 1.372], [0.012, 1.385]] as P2[]).map(([x, y]): P2 => [x * k, y]);
    s.put('chest', lay(chest, k > 0 ? pec.reverse() : pec, 0.022, 0.03, 0.02), k > 0 ? B.tan : B.skin);
    // The vest's edge, stitched in bronze.
    const edge = (d: number) => ([[0.13, 1.545], [0.176, 1.47], [0.172, 1.38], [0.125, 1.29], [0.098, 1.215]] as P2[]).map(([x, y]): P2 => [k * (x + d), y]);
    s.put('chest', piping(chest, edge(0.02), 0.058, 0.04), B.leather).put('chest', piping(chest, edge(-0.008), 0.012, 0.046), B.bronze, { ink: false });
  });
  // The strap that carries his pelt, from the right shoulder to the left hip, and its round clasp with the mark.
  const strap = (d: number) => ([[-0.245, 1.5], [-0.13, 1.43], [0, 1.36], [0.12, 1.29], [0.19, 1.235]] as P2[]).map(([x, y]): P2 => [x + d * 0.5, y + d]);
  s.put('chest', piping(chest, strap(0), 0.058, 0.062), B.leather).put('chest', piping(chest, strap(0.024), 0.008, 0.066), B.bronze, { ink: false }).put('chest', piping(chest, strap(-0.024), 0.008, 0.066), B.bronze, { ink: false });
  s.put('chest', ball(on(chest, 0.178, 1.243, 0.068), [0.03, 0.03, 0.016], [0, 0.8, 0], 7), B.bronze);
  const disc = (r: number, z0: number, z1: number, n = 9) => drum([0, 1.362, z0], [0, 1.362, z1], r, r * 0.94, n);
  s.put('chest', disc(0.066, 0.24, 0.268), B.bronze).put('chest', disc(0.052, 0.262, 0.276), B.slate, { ink: false });
  for (const part of bolt(0, 1.318, 0.088)) s.put('chest', plate(part.map(([x, y]): V => [x, y, 0.284]), 0.012, 0.004), B.amber, { ink: false });
  // Belly: bare, in two rows, laced leather at the sides.
  const belly = limb([[0, 1.02, 0, 0.178, 0.136], [0, 1.16, 0, 0.178, 0.138], [0, 1.255, 0, 0.19, 0.146]], { radial: 9, steps: 1, round: 0.1 });
  s.put('spine', belly, B.hide);
  for (const [y, w] of [[1.205, 0.068], [1.135, 0.062]]) s.both((k) => { const cell: P2[] = [[k * 0.004, y + 0.031], [k * w, y + 0.028], [k * (w - 0.006), y - 0.028], [k * 0.004, y - 0.033]]; s.put('spine', lay(belly, k > 0 ? cell.reverse() : cell, 0.016, 0.026, 0.01), k > 0 ? B.tan : B.skin, { ink: false }); });
  s.both((k) => s.put('spine', piping(belly, [[k * 0.09, 1.26], [k * 0.086, 1.16], [k * 0.088, 1.05]], 0.05, 0.022), B.leather));
  }
  s.put('pelvis', limb([[0, 0.84, 0, 0.16, 0.128], [0, 1.03, 0, 0.176, 0.135]], { radial: 9, steps: 1 }), B.trousers);
  if (belt) {
  // A belt as wide as a hand, studded; its buckle a great bronze square with the mark.
  s.put('pelvis', shell([[1.095, 0.2, 0.164, 0], [0.985, 0.21, 0.172, 0]], -Math.PI, Math.PI, 12, 0.024), B.leather);
  for (const y of [1.09, 0.992]) s.put('pelvis', shell([[y + 0.009, 0.21, 0.173, 0], [y - 0.009, 0.211, 0.174, 0]], -Math.PI, Math.PI, 12, 0.016), B.iron, { ink: false });
  for (const a of [-1.25, -0.85, 0.85, 1.25]) s.put('pelvis', ball([Math.sin(a) * 0.21, 1.04, Math.cos(a) * 0.173], [0.017, 0.017, 0.014], [0, a, 0], 6), B.bronze, { ink: false });
  s.put('pelvis', plate([[-0.085, 0.965, 0.194], [0.085, 0.965, 0.194], [0.1, 1.04, 0.194], [0.085, 1.115, 0.194], [-0.085, 1.115, 0.194], [-0.1, 1.04, 0.194]], 0.034), B.bronze);
  s.put('pelvis', plate([[-0.066, 0.983, 0.2], [0.066, 0.983, 0.2], [0.079, 1.04, 0.2], [0.066, 1.097, 0.2], [-0.066, 1.097, 0.2], [-0.079, 1.04, 0.2]], 0.012), B.slate, { ink: false });
  for (const part of bolt(0, 0.99, 0.1)) s.put('pelvis', plate(part.map(([x, y]): V => [x, y, 0.21]), 0.012, 0.005), B.amber, { ink: false });

  }
  if (pants) {
  // The kilt: box pleats, a paler stripe above the hem, and a strip of fur round the hips.
  const ROWS = [[1.0, 0], [0.8, 0.5], [0.57, 1]];
  const pleated = (bone: string, yaw: number, w: [number, number], z: [number, number], curve: number, cols: number) => {
    const turn = new T.Vector3(0, 1, 0), at = (u: number, t: number, up: number): V => { const [y, f] = along(ROWS, t), j = Math.round(((u + 1) / 2) * cols) % 2; const q = new T.Vector3(u * (w[0] + (w[1] - w[0]) * f), y - (t > 0.99 && j ? 0.022 : 0), z[0] + (z[1] - z[0]) * f - curve * u * u * (0.7 + f * 0.5) + (j ? 0.018 : -0.012) * f + up).applyAxisAngle(turn, yaw); return [q.x, q.y, q.z]; };
    const us = run(-1, 1, cols), shade = (a: number, b: number) => (_: T.Vector3, n: T.Vector3) => (n.x * Math.cos(yaw) - n.z * Math.sin(yaw) > 0.05 ? b : a);
    s.put(bone, drape((u, t) => at(u, t, 0), us, run(0, 1, 4), 0.016), shade(B.blue, B.navy));
    const stripe = (a: number, b: number, c: number) => s.put(bone, drape((u, t) => mix(at(u, 1, 0.008), at(u, 0.75, 0.008), a + (b - a) * t), us, [0, 1], 0.012), c, { ink: false });
    stripe(0.32, -0.03, B.sky); stripe(0.72, 0.56, B.sky);
  };
  pleated('skirtF', 0, [0.175, 0.225], [0.165, 0.265], 0.06, 6); pleated('skirtB', Math.PI, [0.175, 0.235], [0.155, 0.26], 0.07, 6);
  s.both((k) => pleated(`skirt${suffix(k)}`, (k * Math.PI) / 2, [0.15, 0.215], [0.212, 0.31], 0.05, 6));
  // Down the middle a leather apron with iron plates.
  const apron = (w: number, long: number, up: number) => drape((u, t) => [u * w * (1 + t * 0.12), 0.995 - t * long + (t > 0.95 ? Math.abs(u) * 0.05 : 0), 0.2 + up + t * long * 0.27 - 0.006 * Math.abs(u)], [-1, 0, 1], run(0, 1, 4), 0.014);
  s.put('skirtF', apron(0.062, 0.5, 0), B.brass).put('skirtF', apron(0.05, 0.485, 0.007), B.leather, { ink: false });
  for (const y of [0.87, 0.775, 0.68]) s.put('skirtF', plate([[-0.034, y, 0.212 + (0.995 - y) * 0.27], [0, y - 0.034, 0.222 + (0.995 - y) * 0.27], [0.034, y, 0.212 + (0.995 - y) * 0.27], [0, y + 0.034, 0.208 + (0.995 - y) * 0.27]], 0.012, 0.008), B.pale);
  fringe(s, 'pelvis', [0, 0.985, 0], 0.205, 0.17, 0.62, Math.PI * 2 - 0.62, 15, 0.125, 0.05, 0.5);
  }
  // A drinking horn at his right hip.
  if (belt)   s.put('pelvis', limb([[-0.225, 0.97, 0.07, 0.042], [-0.262, 0.885, 0.085, 0.034], [-0.29, 0.81, 0.13, 0.022], [-0.292, 0.775, 0.185, 0.005]], { radial: 7, steps: 1, round: 0.1 }), B.bone).put('pelvis', limb([[-0.22, 0.985, 0.069, 0.048], [-0.229, 0.958, 0.072, 0.047]], { radial: 7, steps: 1, round: 0.1 }), B.bronze);

  s.both((k) => {
    const [e, w] = arm(sx, k), S = `sh${suffix(k)}`, E = `el${suffix(k)}`, at = (t: number): V => mix(e, w, t);
    // Arms like tree trunks: the round of the shoulder, then the muscle in front and behind.
    s.put(S, limb([[k * (sx - 0.05), 1.475, 0, 0.12], [k * (sx + 0.022), 1.41, -0.004, 0.13], [k * (sx + 0.05), 1.3, -0.014, 0.114], [...e, 0.088]], { radial: 9, steps: 1 }), d.sleeves ?? B.skin);
    s.put(S, lock([[k * (sx + 0.03), 1.4, 0.112, 0.03, 0.006], [k * (sx + 0.045), 1.315, 0.088, 0.056, 0.032], [k * (sx + 0.066), 1.225, 0.052, 0.02, 0.006]], [k * 0.15, 0, 1]), d.sleeves ?? (k > 0 ? B.tan : B.skin), { ink: false });
    if (armor) s.put(S, limb([[k * (sx + 0.052), 1.292, -0.016, 0.123], [k * (sx + 0.058), 1.262, -0.02, 0.119]], { radial: 9, steps: 1, round: 0.05 }), B.bronze);
    s.put(E, limb([[...e, 0.09], [...at(0.35), 0.098], [...w, 0.058]], { radial: 9, steps: 1 }), B.skin);
    if (gloves) {
    // Bracers: leather, an iron plate on top, straps, fur at the elbow.
    s.put(E, limb([[...at(0.26), 0.112], [...at(0.9), 0.078]], { radial: 9, steps: 1, round: 0.05 }), B.leather);
    for (const [a, r] of [[0.36, 0.114], [0.6, 0.1], [0.84, 0.087]]) s.put(E, limb([[...at(a - 0.035), r + 0.003], [...at(a + 0.035), r]], { radial: 9, steps: 1, round: 0.05 }), a === 0.6 ? B.hide : B.iron);
    const dir = new T.Vector3(w[0] - e[0], w[1] - e[1], w[2] - e[2]).normalize(), out = new T.Vector3(k, 0, 0.35); out.addScaledVector(dir, -out.dot(dir)).normalize(); const side = dir.clone().cross(out);
    const p = (t: number, u: number, r: number): V => new T.Vector3(...at(t)).addScaledVector(out, r).addScaledVector(side, u).toArray();
    const shield = [p(0.3, 0, 0.122), p(0.46, 0.05, 0.106), p(0.78, 0.034, 0.088), p(0.94, 0, 0.086), p(0.78, -0.034, 0.088), p(0.46, -0.05, 0.106)];
    s.put(E, plate(shield, 0.02, 0.022), B.pale);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, q = out.clone().multiplyScalar(Math.cos(a)).addScaledVector(side, Math.sin(a)), f = new T.Vector3(...at(0.2)).addScaledVector(q, 0.09), g = f.clone().addScaledVector(q, 0.035).addScaledVector(dir, 0.045), h = f.clone().addScaledVector(q, 0.045).addScaledVector(dir, 0.1); s.put(E, lock([[...f.toArray(), 0.036, 0.012], [...g.toArray(), 0.044, 0.018], [...h.toArray(), 0.003, 0.003]] as never, q.toArray()), FURS[i % 5]); }

    }
    if (armor) {
    // Fur over the shoulders, in two layers.
    s.put(S, ball([k * (sx - 0.03), 1.55, -0.008], [0.17, 0.09, 0.172], [0, 0, -k * 0.38], 9), B.fur);
    const ring = (dy: number, r: number, n: number, long: number, wide: number, o: number, shift: number) => { for (let i = 0; i < n; i++) { const a = -1.75 + (3.5 * i) / (n - 1), [c, d] = [Math.cos(a), Math.sin(a)]; s.put(S, tuft([k * (sx - 0.02 + c * r), 1.55 + dy - 0.05 * c, -0.008 + d * (r + 0.01)], [k * c, 0, d], long * (1 + 0.22 * Math.sin((i + shift) * 2.7)), wide, o), FURS[(i + shift) % 5]); } };
    ring(-0.02, 0.15, 9, 0.2, 0.062, 0.34, k > 0 ? 0 : 2); ring(0.045, 0.1, 7, 0.17, 0.06, 0.6, k > 0 ? 1 : 3);

    }

    // Legs: trousers, knees bound in leather, boots with fur at the top and an iron toe.
    const H = `hip${suffix(k)}`, K = `knee${suffix(k)}`, A = `ankle${suffix(k)}`, x = k * 0.15;
    if (pants) {
    s.put(H, limb([[k * 0.11, 0.9, 0, 0.1], [k * 0.112, 0.76, 0.01, 0.106], [k * 0.138, 0.52, 0.026, 0.084]], { radial: 9, steps: 1 }), B.trousers);
    s.put(K, ball([k * 0.141, 0.51, 0.036], [0.09, 0.08, 0.088], [0, 0, 0], 9), B.trousers);
    s.put(K, plate([[k * 0.142 - 0.052, 0.522, 0.126], [k * 0.142, 0.462, 0.134], [k * 0.142 + 0.052, 0.522, 0.126], [k * 0.142, 0.578, 0.122]], 0.024, 0.02), B.iron);
    }
    if (boots) {
    const shin = limb([[k * 0.143, 0.45, 0.02, 0.092], [k * 0.146, 0.31, -0.002, 0.104], [x, 0.1, 0, 0.082]], { radial: 9, steps: 1, round: 0.1 });
    s.put(K, shin, B.leather);
    for (const [y, t] of [[0.27, 0.032], [0.2, -0.032], [0.135, 0.028]]) s.put(K, drape((u, v) => { const a = u * Math.PI, r = 0.119 - (0.27 - y) * 0.09; return [k * 0.148 + Math.sin(a) * r, y + t * Math.sin(a) + (0.5 - v) * 0.032, Math.cos(a) * r]; }, run(-1, 1, 9), [0, 1], 0.014), B.hide);
    s.put(K, limb([[k * 0.143, 0.445, 0.02, 0.1], [k * 0.144, 0.4, 0.012, 0.106]], { radial: 9, steps: 1, round: 0.3 }), B.fur);
    fringe(s, K, [k * 0.144, 0.425, 0.014], 0.1, 0.1, 0, (Math.PI * 2 * 9) / 10, 10, 0.135, 0.044, 0.36, k > 0 ? 0 : 3);
    s.put(A, limb([[x, 0.075, -0.06, 0.084, 0.075], [x + k * 0.008, 0.072, 0.07, 0.096, 0.07], [x + k * 0.024, 0.05, 0.2, 0.082, 0.046]], { radial: 9, steps: 1, round: 0.4 }), B.leather);
    s.put(A, limb([[x, 0.014, -0.07, 0.088, 0.015], [x + k * 0.01, 0.014, 0.08, 0.1, 0.015], [x + k * 0.025, 0.014, 0.225, 0.076, 0.014]], { radial: 9, steps: 1, round: 0.3 }), B.dark);
    s.put(A, limb([[x + k * 0.017, 0.054, 0.15, 0.094, 0.06], [x + k * 0.026, 0.045, 0.215, 0.076, 0.044], [x + k * 0.03, 0.036, 0.255, 0.04, 0.026]], { radial: 9, steps: 1, round: 0.2 }), B.iron);
    s.put(A, block([x + k * 0.01, 0.137, 0.066], [0.11, 0.026, 0.05], [0.42, 0, 0]), B.hide);
    }
  });
  if (armor) {
  // An iron plate over the fur of his left shoulder, with a spike and the mark.
  const guard = (r: number, up: number) => drape((u, t) => { const a = u * 1.25, q = 0.25 + t * 1.0; return [sx - 0.085 + Math.sin(q) * Math.cos(a) * (r + 0.035) + up * 0.7, 1.46 + Math.cos(q) * (r - 0.02) - Math.sin(q) * Math.cos(a) * 0.05 + up * 0.8, Math.sin(q) * Math.sin(a) * -r * 1.02 * 1]; }, run(1, -1, 6), run(0, 1, 3), 0.02);
  s.put('shL', guard(0.215, 0), B.bronze).put('shL', guard(0.205, 0.022), B.iron);
  for (const [x, y, z] of [[0.085, 1.61, 0.085], [0.105, 1.625, 0], [0.085, 1.61, -0.085]]) s.put('shL', limb([[sx + x - 0.03, y - 0.04, z, 0.03], [sx + x + 0.05, y + 0.06, z * 1.3, 0.002]], { radial: 5, steps: 1 }), B.pale);
  }
  if (cape) {
  // The mantle round his neck.
  s.put('chest', drape((u, t) => { const a = Math.PI + u * 2.45, r = 0.15 + t * 0.09; return [Math.sin(a) * r * 1.2, 1.625 - t * 0.075, -0.03 + Math.cos(a) * r * 0.95]; }, run(-1, 1, 10), [0, 0.5, 1], 0.03), B.fur);
  fringe(s, 'chest', [0, 1.6, -0.03], 0.235, 0.185, 0.72, Math.PI * 2 - 0.72, 15, 0.16, 0.058, 0.5);
  }

  const [, wr] = arm(sx, -1), [el, wl] = arm(sx, 1);
  const [palm, fingers] = d.hands ?? [B.skin, B.skin];
  fist(s, wr, palm, fingers, 1.2); open(s, el, wl, palm, fingers, 1.18);
  barbarianHead(s, !d.worn('helmet') || d.hair === 'free', d.hair !== 'hidden');
  return s;
});

/** Shaved sides, a mane swept up and back (not under a helmet; `tail`: what hangs down his neck), a beard with two ringed braids. */
export function barbarianHead(s: Pen, mane = true, tail = true): void {
  const tone = [B.red, B.bright, B.deep];
  s.put('head', shell([[1.91, 0.128, 0.137, 0.004], [1.86, 0.131, 0.139, 0.002], [1.79, 0.13, 0.134, 0.0]], 1.25, 2 * Math.PI - 1.25, 9, 0.02), B.stubble, { ink: false });
  s.put('head', shell([[1.935, 0.06, 0.07, 0.0], [1.925, 0.105, 0.116, 0.004], [1.9, 0.13, 0.139, 0.004]], -Math.PI, Math.PI, 12, 0.02), B.deep);
  // The mane: three combs of locks, the middle one highest.
  if (mane)
  for (const [i, [y, z, up, back]] of ([[1.915, 0.122, 0.075, 0.06], [1.93, 0.085, 0.115, 0.11], [1.94, 0.035, 0.135, 0.15], [1.94, -0.02, 0.135, 0.18], [1.92, -0.075, 0.11, 0.19], [1.87, -0.115, 0.07, 0.19], [1.8, -0.13, 0.0, 0.16]] as const).entries())
    for (const x of [-0.052, 0.052, 0]) {
      const h = up * (x ? 0.72 : 1), b = back * (x ? 0.85 : 1);
      s.put('head', lock([[x, y - Math.abs(x) * 0.3, z, 0.044, 0.026], [x * 1.25, y + h * 0.62, z - b * 0.35, 0.046, 0.032], [x * 1.15, y + h * 0.95, z - b * 0.78, 0.028, 0.02], [x * 0.9, y + h * 0.92, z - b * 1.25, 0.003, 0.003]], i < 1 ? [x * 6, 0.9, 0.8] : [x * 8, 1, 0.1]), x ? (i % 2 ? B.deep : B.red) : tone[(i + 1) % 2]);
    }
  // Down his neck, tied with a bronze ring.
  if (tail) {
  for (const [x, y, c] of [[-0.045, 1.44, B.deep], [0.045, 1.46, B.red], [0, 1.38, B.bright]] as const) s.put('head', lock([[x * 1.3, 1.84, -0.125, 0.045, 0.02], [x * 1.3, 1.7, -0.178, 0.05, 0.03], [x * 0.7, 1.6, -0.2, 0.034, 0.026], [x * 1.4, 1.52, -0.225, 0.044, 0.028], [x * 0.8, y, -0.235, 0.003, 0.003]], [x * 4, 0, -1]), c);
  s.put('head', limb([[0, 1.625, -0.194, 0.062, 0.04], [0, 1.59, -0.2, 0.06, 0.04]], { radial: 8, steps: 1, round: 0.1 }), B.bronze);
  }
  s.both((k) => {
    s.put('head', plate((k > 0 ? [[1.835, -0.016], [1.805, 0.026], [1.745, 0.018], [1.735, -0.01], [1.79, -0.036]] : [[1.79, -0.036], [1.735, -0.01], [1.745, 0.018], [1.805, 0.026], [1.835, -0.016]]).map(([y, z]): V => [k * 0.152, y, z]), 0.034), B.skin);
    s.put('head', drum([k * 0.152, 1.735, 0.01], [k * 0.166, 1.728, 0.012], 0.017, 0.017, 7), B.bronze);
    // Sideburns into the beard; the moustache over the mouth, its ends hanging.
    s.put('head', lock([[k * 0.128, 1.85, 0.05, 0.016, 0.006], [k * 0.134, 1.77, 0.052, 0.026, 0.014], [k * 0.136, 1.69, 0.06, 0.042, 0.024], [k * 0.11, 1.585, 0.085, 0.036, 0.02], [k * 0.075, 1.5, 0.1, 0.003, 0.003]], [k, 0, 0.55]), B.deep);
    s.put('head', lock([[k * 0.003, 1.737, 0.172, 0.011, 0.011], [k * 0.04, 1.731, 0.166, 0.019, 0.017], [k * 0.08, 1.7, 0.15, 0.02, 0.017], [k * 0.1, 1.645, 0.142, 0.015, 0.014], [k * 0.098, 1.585, 0.148, 0.002, 0.002]], [k * 0.4, 0.2, 1]), B.bright);
    // The jaw and the chin.
    s.put('head', lock([[k * 0.1, 1.69, 0.098, 0.034, 0.012], [k * 0.096, 1.635, 0.118, 0.045, 0.024], [k * 0.07, 1.56, 0.138, 0.036, 0.022], [k * 0.05, 1.47, 0.14, 0.003, 0.003]], [k * 0.7, 0, 1]), B.red);
    // A braid: three knots between bronze rings, and its tail.
    const z = 0.168; s.put('head', lock([[k * 0.045, 1.672, 0.138, 0.028, 0.012], [k * 0.05, 1.63, 0.156, 0.04, 0.026], [k * 0.052, 1.555, z, 0.022, 0.02]], [k * 0.3, 0, 1]), B.bright);
    for (const [y, r, c] of [[1.51, 0.031, B.red], [1.465, 0.029, B.bright], [1.422, 0.026, B.red]] as const) s.put('head', ball([k * 0.053, y, z + 0.004], [r, r * 0.98, r], [0, 0, k * 0.4], 7), c);
    for (const [y, r] of [[1.55, 0.029], [1.387, 0.025]]) s.put('head', drum([k * 0.053, y - 0.014, z + 0.003], [k * 0.053, y + 0.014, z + 0.001], r, r, 7), B.bronze);
    s.put('head', lock([[k * 0.053, 1.378, z + 0.004, 0.02, 0.018], [k * 0.054, 1.345, z + 0.006, 0.026, 0.02], [k * 0.05, 1.285, z + 0.002, 0.003, 0.003]], [0, 0, 1]), B.deep);
  });
  s.put('head', lock([[0, 1.672, 0.146, 0.026, 0.014], [0, 1.62, 0.164, 0.04, 0.026], [0, 1.55, 0.166, 0.03, 0.022], [0, 1.45, 0.16, 0.003, 0.003]], [0, 0, 1]), B.red);
}

/** The kilt's panels: the joint, which way it faces, where it hangs from, and how far out its inside is there and per metre down, and how far it opens. */
const PANELS = [
  { bone: 'skirtF', way: 'z', sign: 1, from: 0.1, out: 0.03, flare: 0.18, limit: 1.65 },
  { bone: 'skirtB', way: 'z', sign: -1, from: 0.1, out: 0.02, flare: 0.18, limit: 1.65 },
  { bone: 'skirtL', way: 'x', sign: 1, from: 0.18, out: 0.01, flare: 0.17, limit: 0.6 },
  { bone: 'skirtR', way: 'x', sign: -1, from: 0.18, out: 0.01, flare: 0.17, limit: 0.6 },
] as const;
/** Down his thigh from the hip joint: how far, how thick there, and how far ahead its middle is. */
const THIGH = [[0.12, 0.108, 0.008], [0.24, 0.102, 0.015], [0.34, 0.096, 0.024], [0.41, 0.108, 0.028]] as const;
const WAIST = 0.06; // the kilt hangs from this far above the hip joints
const HEM = 0.44;

/** How panel `p` hangs over his thighs, turned as `thighs` are (his right, his left), when it hung as `had`. */
function overThighs({ way, sign, from, out, flare, limit }: (typeof PANELS)[number], had: T.Quaternion, thighs: readonly [T.Quaternion, T.Quaternion]): T.Quaternion {
  const axis = way === 'z' ? new T.Vector3(-sign, 0, 0) : new T.Vector3(0, 0, sign);
  const now = 2 * Math.atan2(axis.x * had.x + axis.z * had.z, had.w);
  let most = now;
  for (const [i, k] of [[0, -1], [1, 1]] as const) {
    if (way === 'x' && k !== sign) continue;
    for (const [down, thick, ahead] of THIGH) {
      const p = new T.Vector3(k * 0.02 * (down / 0.41), -down, ahead).applyQuaternion(thighs[i]);
      p.x += k * 0.12;
      if (way === 'x' && Math.abs(p.z) > 0.2) continue; // (ahead of the side panel, or behind it)
      const [reach, drop] = [p[way] * sign + thick - from, WAIST - p.y];
      const r = Math.hypot(reach, drop);
      if (r < HEM) most = Math.max(most, Math.atan2(reach, drop) - Math.atan2(out + flare * r, r));
    }
  }
  return had.clone().premultiply(new T.Quaternion().setFromAxisAngle(axis, Math.min(most, limit) - now));
}

/** Lays the kilt over his thighs as they are now (climbing, when no clip has them). */
export function liftKilt(turnOf: (joint: string) => T.Quaternion | null, place: (joint: string, q: T.Quaternion) => void): void {
  const [right, left] = [turnOf('hipR'), turnOf('hipL')];
  if (!right || !left) return;
  for (const p of PANELS) {
    const had = turnOf(p.bone);
    if (had) place(p.bone, overThighs(p, had, [right, left]));
  }
}

/** The clip with his kilt lying over his thighs, wherever they push it: without this they come through the cloth. */
export function kiltOver(clip: T.AnimationClip): T.AnimationClip {
  const track = (name: string) => clip.tracks.find((t) => t.name === `${name}.quaternion`);
  if (!track('hipR') && !track('hipL')) return clip;
  const frames = Math.max(2, Math.ceil(clip.duration * 30) + 1);
  const times = Array.from({ length: frames }, (_, i) => (i / (frames - 1)) * clip.duration);
  const read = (t: T.KeyframeTrack | undefined) => {
    const at = t && (t as T.QuaternionKeyframeTrack).InterpolantFactoryMethodLinear(new Float32Array(4));
    return (time: number) => new T.Quaternion().fromArray(at ? at.evaluate(time) : [0, 0, 0, 1]);
  };
  const [right, left] = [read(track('hipR')), read(track('hipL'))];
  const made = PANELS.map((p) => {
    const had = read(track(p.bone));
    return new T.QuaternionKeyframeTrack(`${p.bone}.quaternion`, times, times.flatMap((time) => overThighs(p, had(time), [right(time), left(time)]).toArray()));
  });
  return new T.AnimationClip(clip.name, clip.duration, [...clip.tracks.filter((t) => !made.some((m) => m.name === t.name)), ...made]);
}
