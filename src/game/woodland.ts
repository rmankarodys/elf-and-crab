import { Sculpt, hew, ball, crystal, drum, limb, marking, spike, surface, type Bone, type LimbPoint, type Paint, type V } from './sculpt';

/**
 * The Woodland's monsters, sculpted after the "Beasts" and "Nature Elements" art sheets. Joints:
 * four-legged beasts have head, jaw, tail, leg_<side>_<0 back | 1 front> and shin_…; the beetle
 * leg_<side>_<0-2> and wing_<side>; the snake neck, head, jaw, tail; the plants leg_, arm_ and head.
 */

export type WoodlandKind = 'beetle' | 'snake' | 'direwolf' | 'boar' | 'bear' | 'vine' | 'treant' | 'beetlequeen';
/** The wolf's model also plays the foxes, the Beast Master's wolves and the spirit wolf; the bear's, the Beast Master's bear. */
export type Coat = 'wild' | 'fox' | 'pet' | 'spirit';

const IVORY = 0xefdfb8;
const INK = 0x1c181c;

// ── Shared bits ─────────────────────────────────────────────────────────────────────────────────

/** A leg in two pieces (hip to knee, knee to paw) with a toed paw. `x` is the hip's distance from the middle. */
export function leg(s: Sculpt, side: number, i: number, hip: V, knee: V, foot: V, r: [hip: number, knee: number, foot: number], fur: Paint, paw: { r: number; long: number; color: number; claws?: number }): void {
  const [L, S] = [`leg_${side}_${i}`, `shin_${side}_${i}`];
  const m = (v: V): V => [v[0] * side, v[1], v[2]];
  const [h, k, f] = [m(hip), m(knee), m(foot)];
  s.bone(L, h).bone(S, k, L);
  s.put(L, limb([[...h, r[0] * 0.8, r[0] * 1.1], [(h[0] * 2 + k[0]) / 3, (h[1] * 2 + k[1]) / 3, (h[2] * 2 + k[2]) / 3, r[0] * 0.85, r[0] * 1.1], [...k, r[1]]], { radial: 8, steps: 2 }), fur);
  s.put(S, limb([[...k, r[1] * 0.98], [(k[0] + f[0]) / 2, (k[1] + f[1]) / 2, (k[2] + f[2]) / 2, (r[1] + r[2]) / 2], [f[0], paw.r * 0.8, f[2], r[2]]], { radial: 8, steps: 1 }), fur);
  const toe = f[2] + paw.long * 0.45;
  s.put(S, ball([f[0], paw.r * 0.62, toe - paw.long * 0.2], [paw.r * 1.12, paw.r * 0.7, paw.long * 0.75]), paw.color);
  for (const t of [-1, 0, 1]) {
    const x = f[0] + t * paw.r * 0.62;
    if (paw.claws) s.put(S, spike([x, paw.r * 0.5, toe + paw.long * 0.4], [x, 0.02, toe + paw.long * 0.75], paw.r * 0.22, [0, 0, 0], 1, 3), paw.claws, { ink: false });
    else if (t) s.put(S, limb([[x * 1 - t * paw.r * 0.3, paw.r * 0.95, toe + paw.long * 0.25, 0.014], [x - t * paw.r * 0.3, paw.r * 0.4, toe + paw.long * 0.55, 0.014]], { radial: 4, steps: 1 }), INK, { ink: false });
  }
}

// ── Beetle: 1 m ─────────────────────────────────────────────────────────────────────────────────

function beetle(): Sculpt {
  const s = new Sculpt();
  const [shell, dark, legs] = [0x17807f, 0x0f5a5e, 0x42566a];
  const sheen = 0x4fb9b2;
  // Underneath: soft, pale, banded.
  s.put('body', ball([0, 0.4, -0.12], [0.42, 0.24, 0.52], [0, 0, 0], 16), (q) => (q.y > 0.36 ? 0x1c3540 : Math.floor(q.z * 9 + 20) % 2 ? 0xc9a878 : 0x9a7a54));
  s.both((k) => {
    s.bone(`wing_${k}`, [k * 0.1, 0.6, 0.34]);
    // Half a dome; the two meet along the back.
    const half = limb([[0, 0.45, -0.72, 0.1, 0.08], [0, 0.48, -0.55, 0.36, 0.26], [0, 0.5, -0.2, 0.52, 0.4], [0, 0.5, 0.12, 0.47, 0.36], [0, 0.48, 0.34, 0.3, 0.24]], { radial: 16, steps: 2 });
    const p = half.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setXYZ(i, k * Math.max(0.006, k * p.getX(i)), Math.max(0.34, p.getY(i)), p.getZ(i));
    // A light sheen on each side, a dark hem along the bottom.
    s.put(`wing_${k}`, half, (q) => (q.y < 0.42 || Math.abs(q.z + 0.3) < 0.035 || Math.abs(q.z - 0.02) < 0.035 ? dark : q.y > 0.68 && Math.abs(q.x) > 0.14 && Math.abs(q.x) < 0.34 && q.z > -0.46 && q.z < 0.0 ? sheen : shell));
  });
  // A plate over the shoulders, and spines along the rim of the shell.
  s.put('body', limb([[0, 0.5, 0.2, 0.36, 0.24], [0, 0.5, 0.36, 0.38, 0.27], [0, 0.47, 0.5, 0.26, 0.2]], { radial: 16, steps: 2 }), (q) => (q.y < 0.46 ? dark : Math.abs(q.x) < 0.04 ? sheen : shell));
  s.both((k) => {
    for (const [z, x] of [[-0.6, 0.3], [-0.34, 0.45], [-0.06, 0.48]]) s.put(`wing_${k}`, spike([k * x, 0.5, z], [k * (x + 0.16), 0.56, z - 0.14], 0.065, [0, 0.02, 0], 0.7), IVORY);
    s.put('body', spike([k * 0.3, 0.56, 0.36], [k * 0.52, 0.72, 0.42], 0.07, [0, 0.02, 0]), IVORY);
  });
  s.bone('head', [0, 0.45, 0.32]);
  const head = ball([0, 0.44, 0.5], [0.31, 0.27, 0.28], [0, 0, 0], 16);
  s.put('head', head, (q) => (q.y > 0.56 ? shell : dark));
  s.put('head', limb([[0, 0.5, 0.68, 0.12], [0, 0.62, 0.9, 0.105], [0, 0.86, 0.99, 0.07], [0, 1.1, 0.93, 0.01]], { radial: 9 }), IVORY);
  // The horn forks; a smaller one behind it.
  s.both((k) => s.put('head', limb([[0, 0.8, 0.98, 0.05], [k * 0.13, 0.96, 1.02, 0.045], [k * 0.2, 1.12, 0.96, 0.008]], { radial: 7 }), IVORY));
  s.put('head', spike([0, 0.66, 0.46], [0, 0.88, 0.5], 0.06, [0, 0, 0.03]), IVORY);
  s.both((k) => {
    s.eye('head', head, k, [k * 0.15, 0.5, 0.52], [k * 0.62, 0.55, 1], 0.13, { lid: 0x0b4448, slant: 0.65 });
    s.put('head', limb([[k * 0.12, 0.66, 0.46, 0.022], [k * 0.2, 0.86, 0.42, 0.02], [k * 0.26, 0.98, 0.5, 0.02]], { radial: 5 }), dark);
    s.put('head', ball([k * 0.27, 1.0, 0.52], 0.06, [0, 0, 0], 8), shell);
    s.put('head', spike([k * 0.12, 0.3, 0.7], [k * 0.03, 0.24, 0.86], 0.05, [k * 0.06, 0, 0.02]), INK, { ink: false });
    for (const i of [0, 1, 2]) {
      const z = (i - 1) * 0.32 - 0.02;
      const out = (i - 1) * 0.2;
      s.bone(`leg_${k}_${i}`, [k * 0.32, 0.38, z]);
      s.put(`leg_${k}_${i}`, limb([[k * 0.3, 0.36, z, 0.085], [k * 0.6, 0.46, z + out * 0.6, 0.075]], { radial: 8, steps: 2 }), legs);
      s.put(`leg_${k}_${i}`, limb([[k * 0.6, 0.45, z + out * 0.6, 0.07], [k * 0.75, 0.24, z + out, 0.065], [k * 0.8, 0.07, z + out * 1.2, 0.09]], { radial: 8, steps: 2 }), (q) => (q.y < 0.13 ? 0x1b2530 : legs));
      s.put(`leg_${k}_${i}`, spike([k * 0.6, 0.48, z + out * 0.6], [k * 0.7, 0.62, z + out * 0.6 - 0.06], 0.045), legs);
    }
  });
  return s;
}

/** The queen: amber and nearly black, a forked horn, a crown of spines over her shoulders, great pincers, and a swollen, ringed tail end (drawn over twice the size). */
const beetlequeen = (): Sculpt => hew(() => {
  const s = new Sculpt();
  const [shell, dark, sheen, chitin, pale, ring] = [0xcf7d1a, 0x5a2a12, 0xf6bf4c, 0x3d241f, 0xf4dca4, 0xc98238];
  s.put('body', ball([0, 0.4, -0.12], [0.44, 0.24, 0.54], [0, 0, 0], 16), (q) => (q.y > 0.36 ? dark : Math.floor(q.z * 9 + 20) % 2 ? 0xc9a878 : 0x9a7a54));
  s.both((k) => {
    s.bone(`wing_${k}`, [k * 0.1, 0.62, 0.34]);
    const half = limb([[0, 0.46, -0.74, 0.12, 0.1], [0, 0.5, -0.56, 0.4, 0.34], [0, 0.53, -0.2, 0.56, 0.49], [0, 0.52, 0.12, 0.5, 0.43], [0, 0.49, 0.34, 0.32, 0.27]], { radial: 16, steps: 4 });
    const p = half.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setXYZ(i, k * Math.max(0.006, k * p.getX(i)), Math.max(0.34, p.getY(i)), p.getZ(i));
    // Two broad dark bands and a dark hem.
    s.put(`wing_${k}`, half, (q) => (q.y < 0.43 || (q.z < -0.36 && q.z > -0.56) || (q.z > -0.19 && q.z < -0.05) ? dark : shell));
    for (const [z, x, l] of [[-0.5, 0.4, 0.2], [-0.22, 0.52, 0.24], [0.08, 0.48, 0.22]]) s.put(`wing_${k}`, spike([k * x, 0.52, z], [k * (x + l), 0.62, z - 0.16], 0.075, [0, 0.03, 0], 0.7, 6), IVORY);
  });
  // The plate over her shoulders, and the crown standing up from it.
  s.put('body', limb([[0, 0.52, 0.18, 0.39, 0.3], [0, 0.53, 0.36, 0.42, 0.33], [0, 0.48, 0.5, 0.28, 0.23]], { radial: 18, steps: 3 }), (q) => (q.y < 0.47 ? dark : q.z > 0.42 ? sheen : shell));
  for (const i of [-2, -1, 0, 1, 2]) {
    const a = i * 0.5;
    const l = 0.46 - Math.abs(i) * 0.05;
    s.put('body', spike([Math.sin(a) * 0.36, 0.52 + Math.cos(a) * 0.27, 0.34], [Math.sin(a) * (0.36 + l), 0.52 + Math.cos(a) * (0.27 + l), 0.12], 0.085, [0, 0, 0.07], 0.8, 6), IVORY);
  }
  // Ring behind ring, heavy with eggs.
  for (const [i, [y, z, r]] of [[0.44, -0.66, 0.4], [0.44, -0.86, 0.43], [0.41, -1.07, 0.38], [0.36, -1.25, 0.29], [0.3, -1.39, 0.17]].entries()) s.put('body', ball([0, y, z], [r, r * 0.84, 0.19], [0.14 * i, 0, 0], 13), i % 2 ? ring : pale);
  s.bone('head', [0, 0.45, 0.32]);
  const head = ball([0, 0.44, 0.52], [0.33, 0.28, 0.29], [0, 0, 0], 18);
  s.put('head', head, (q) => (q.y > 0.6 ? shell : dark));
  // One great horn, forked at the end.
  s.put('head', limb([[0, 0.52, 0.68, 0.14], [0, 0.62, 0.94, 0.12], [0, 0.86, 1.08, 0.095]], { radial: 10, steps: 3 }), IVORY);
  s.both((k) => {
    s.put('head', limb([[0, 0.83, 1.07, 0.085], [k * 0.16, 1.0, 1.08, 0.065], [k * 0.21, 1.22, 0.96, 0.006]], { radial: 8, steps: 3 }), IVORY);
    // Pincers.
    s.put('head', limb([[k * 0.2, 0.32, 0.68, 0.09], [k * 0.4, 0.28, 0.9, 0.085], [k * 0.36, 0.25, 1.14, 0.06], [k * 0.08, 0.24, 1.28, 0.006]], { radial: 8, steps: 3 }), chitin);
    s.put('head', spike([k * 0.37, 0.27, 1.04], [k * 0.2, 0.26, 1.08], 0.05, [0, 0, 0], 1, 4), chitin);
    s.eye('head', head, k, [k * 0.18, 0.5, 0.54], [k * 0.7, 0.5, 1], 0.14, { lid: dark, slant: 0.72, white: 0xffd84a });
    // Feelers swept back.
    s.put('head', limb([[k * 0.14, 0.66, 0.5, 0.026], [k * 0.36, 0.92, 0.5, 0.024], [k * 0.62, 0.98, 0.3, 0.022]], { radial: 5, steps: 3 }), chitin);
    s.put('head', ball([k * 0.64, 0.98, 0.28], [0.075, 0.055, 0.075], [0, 0, 0], 8), sheen);
    for (const i of [0, 1, 2]) {
      const z = (i - 1) * 0.32 - 0.02;
      const out = (i - 1) * 0.2;
      const L = `leg_${k}_${i}`;
      s.bone(L, [k * 0.32, 0.38, z]);
      s.put(L, limb([[k * 0.3, 0.36, z, 0.1], [k * 0.62, 0.48, z + out * 0.6, 0.09]], { radial: 8, steps: 2 }), chitin);
      s.put(L, ball([k * 0.62, 0.48, z + out * 0.6], 0.1, [0, 0, 0], 8), shell);
      s.put(L, limb([[k * 0.62, 0.46, z + out * 0.6, 0.08], [k * 0.77, 0.24, z + out, 0.07], [k * 0.82, 0.08, z + out * 1.2, 0.1]], { radial: 8, steps: 2 }), (q) => (q.y < 0.14 ? 0x1f1416 : chitin));
    }
  });
  return s;
});

// ── Snake: 1.5 m ────────────────────────────────────────────────────────────────────────────────

function snake(): Sculpt {
  const s = new Sculpt();
  const [skin, dark, belly] = [0x46a03c, 0x2a742e, 0xf0dc58];
  // Two loops on the ground, the upper one smaller.
  const coil: LimbPoint[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    const a = Math.PI * 0.5 - t * Math.PI * 3.6;
    const r = 0.56 - t * 0.26;
    coil.push([Math.cos(a) * r, 0.17 + Math.max(0, t - 0.42) * 0.42, Math.sin(a) * r - 0.12, 0.17 + Math.sin(t * Math.PI) * 0.025]);
  }
  s.put('body', limb(coil, { radial: 12, steps: 3 }), (q) => (q.y < 0.1 ? dark : Math.floor(Math.atan2(q.x, q.z + 0.12) * 2.2 + 20) % 3 === 0 && q.y > 0.2 ? dark : skin));
  // A ridge of scales along the upper loop.
  for (let i = 5; i < 14; i++) {
    const [x, y, z, r] = coil[i];
    s.put('body', spike([x, y + r * 0.8, z], [x * 1.12, y + r + 0.09, z * 1.12 + 0.02], 0.05, [0, 0, 0], 0.6), dark);
  }
  s.bone('tail', [0, 0.17, 0.44]);
  s.put('tail', limb([[0, 0.17, 0.44, 0.165], [-0.3, 0.16, 0.5, 0.14], [-0.6, 0.18, 0.36, 0.1], [-0.76, 0.34, 0.2, 0.06], [-0.74, 0.52, 0.16, 0.03]], { radial: 10 }), skin);
  // The rattle.
  for (const [i, r] of [0.07, 0.06, 0.048, 0.034].entries()) s.put('tail', ball([-0.74 + i * 0.012, 0.52 + i * 0.075, 0.16 - i * 0.004], [r, 0.045, r], [0, 0, 0], 8), i % 2 ? 0xb58a4a : 0xe6cf94);
  // The raised neck, widening into the hood: yellow down the front.
  s.bone('neck', [0, 0.32, 0.0]);
  const neck = limb([[0, 0.26, 0.12, 0.2, 0.18], [0, 0.52, 0.16, 0.21, 0.17], [0, 0.8, 0.02, 0.38, 0.14], [0, 1.04, -0.12, 0.53, 0.12], [0, 1.26, -0.06, 0.33, 0.14]], { radial: 20, steps: 4 });
  s.put('neck', neck, (q, n) => (n.z > 0.5 && Math.abs(q.x) < 0.24 ? (Math.floor(q.y * 9) % 2 ? belly : 0xd3b235) : n.z < -0.3 && Math.abs(q.x) < 0.1 ? dark : q.y > 0.86 && Math.abs(q.x) > 0.36 ? dark : skin));
  // Eyes painted on the back of the hood, and spines down it.
  s.both((k) => s.patch('neck', neck, [k * 0.22, 1.02, -0.1], [k * 0.15, 0, -1], [0.1, 0.13], 0xf0dc58, { turn: k * 0.3 }).patch('neck', neck, [k * 0.22, 1.02, -0.13], [k * 0.15, 0, -1], [0.05, 0.075], INK, { turn: k * 0.3 }));
  for (const [y, z] of [[0.62, 0.0], [0.82, -0.13], [1.02, -0.24], [1.2, -0.21]]) s.put('neck', spike([0, y, z + 0.03], [0, y + 0.08, z - 0.13], 0.06, [0, 0, 0], 0.6), dark);
  s.bone('head', [0, 1.24, 0.06], 'neck');
  const head = limb([[0, 1.28, -0.12, 0.2, 0.13], [0, 1.33, 0.08, 0.27, 0.17], [0, 1.31, 0.3, 0.22, 0.14], [0, 1.27, 0.46, 0.13, 0.085]], { radial: 16, steps: 3 });
  s.put('head', head, (q, n) => (n.y < -0.35 ? belly : q.y > 1.42 && Math.abs(q.x) < 0.09 ? dark : skin));
  s.bone('jaw', [0, 1.2, 0.08], 'head');
  s.put('jaw', limb([[0, 1.19, 0.06, 0.17, 0.05], [0, 1.15, 0.26, 0.15, 0.045], [0, 1.15, 0.4, 0.08, 0.035]], { radial: 12, steps: 3 }), (_, n) => (n.y > 0.3 ? 0x8e2430 : belly));
  s.put('jaw', limb([[0, 1.2, 0.3, 0.025, 0.01], [0, 1.19, 0.56, 0.02, 0.01], [0.05, 1.16, 0.66, 0.006]], { radial: 5, steps: 2 }), 0xc22d3e, { ink: false });
  s.both((k) => {
    s.eye('head', head, k, [k * 0.13, 1.36, 0.22], [k * 0.55, 0.85, 0.8], 0.125, { white: 0xffe04a, lid: dark, slant: 0.7 });
    s.put('head', spike([k * 0.08, 1.24, 0.42], [k * 0.08, 1.05, 0.45], 0.034), 0xfffbe8, { ink: false });
    // Horns over the eyes.
    s.put('head', spike([k * 0.17, 1.44, 0.16], [k * 0.28, 1.62, 0.0], 0.06, [k * 0.02, 0.03, 0]), 0xe6cf94);
    s.put('head', ball([k * 0.045, 1.31, 0.54], 0.016, [0, 0, 0], 6), INK, { ink: false });
  });
  s.put('head', ball([0.08, 1.0, 0.45], [0.026, 0.045, 0.026], [0, 0, 0], 8), 0x9bf03c, { ink: false });
  return s;
}

// ── Dire wolf: 1.6 m ────────────────────────────────────────────────────────────────────────────

const COATS: Record<Coat, { fur: number; dark: number; light: number; paw: number; mark: number | null; eye: number }> = {
  wild: { fur: 0x666b86, dark: 0x44475e, light: 0xc4beb8, paw: 0x4c4f68, mark: 0x4cc4ff, eye: 0xfffdf2 },
  fox: { fur: 0xd9641a, dark: 0xa8430f, light: 0xf5e2c4, paw: 0x3a2018, mark: null, eye: 0xfff3c8 },
  pet: { fur: 0x6b84a8, dark: 0x445a7c, light: 0xdfe6ea, paw: 0x506888, mark: 0xffc94a, eye: 0xfffdf2 },
  spirit: { fur: 0xc4d4ea, dark: 0x9fb4d4, light: 0xf2f7ff, paw: 0xb4c6e0, mark: 0xffffff, eye: 0xffffff },
};

function direwolf(coat: Coat): Sculpt {
  const s = new Sculpt();
  const { fur, dark, light, paw, mark, eye } = COATS[coat];
  const gentle = coat === 'fox' || coat === 'pet'; // friends don't scowl
  const trunk = limb([[0, 0.88, -0.74, 0.2, 0.22], [0, 0.9, -0.5, 0.31, 0.31], [0, 0.89, -0.12, 0.29, 0.29], [0, 0.95, 0.25, 0.38, 0.4], [0, 1.02, 0.48, 0.34, 0.37], [0, 1.14, 0.66, 0.26, 0.28]], { radial: 16, steps: 3 });
  s.put('body', trunk, (q, n) => (n.y < -0.55 ? light : n.y > 0.72 && q.z < 0.4 ? dark : fur));
  // Shaggy back and chest.
  for (let i = 0; i < (coat === 'wild' ? 0 : 6); i++) {
    const z = 0.52 - i * 0.2;
    s.put('body', spike([0, 1.19 - i * 0.03, z], [0, 1.36 - i * 0.05, z - 0.3], 0.13 - i * 0.012, [0, 0.05, 0], 0.8), dark);
  }
  s.put('body', spike([0, 0.9, 0.66], [0, 0.52, 0.62], 0.16, [0, 0, 0.06], 0.6), light);
  s.both((k) => {
    s.put('body', spike([k * 0.12, 0.98, 0.62], [k * 0.17, 0.62, 0.58], 0.13, [k * 0.03, 0, 0.05], 0.6), light);
    s.put('body', spike([k * 0.2, 1.16, 0.5], [k * 0.36, 0.94, 0.2], 0.15, [k * 0.05, 0.03, 0], 0.6), fur);
    s.put('body', spike([k * 0.2, 1.02, 0.56], [k * 0.36, 0.72, 0.34], 0.14, [k * 0.05, 0, 0], 0.6), fur);
    if (mark !== null) {
      s.put('body', marking([[-0.02, 1.02], [0.12, 1.24], [0.1, 1.05], [0.24, 1.08], [0.02, 0.66], [0.06, 0.9], [-0.1, 0.88]], trunk, k, 0.05), mark, { ink: false });
      s.put('body', marking([[-0.64, 0.98], [-0.42, 1.14], [-0.48, 1.0], [-0.34, 1.02], [-0.62, 0.72], [-0.54, 0.89], [-0.7, 0.87]], trunk, k, 0.085), mark, { ink: false });
    }
    leg(s, k, 1, [0.19, 0.88, 0.38], [0.23, 0.48, 0.32], [0.23, 0, 0.42], [0.2, 0.125, 0.105], fur, { r: 0.135, long: 0.24, color: paw });
    leg(s, k, 0, [0.18, 0.86, -0.56], [0.23, 0.46, -0.72], [0.23, 0, -0.6], [0.21, 0.125, 0.105], fur, { r: 0.135, long: 0.24, color: paw });
  });
  if (coat === 'wild') {
    // The wild ones are shaggier: hackles up, ruffs on the haunches and elbows, claws.
    for (let i = 0; i < 7; i++) s.put('body', spike([0, 1.24 - i * 0.02, 0.6 - i * 0.19], [0, 1.6 - i * 0.075, 0.34 - i * 0.21], 0.14 - i * 0.008, [0, 0.05, 0.03], 0.6, 4), dark);
    s.both((k) => {
      for (const [x, y, z, l] of [[0.27, 0.86, -0.6, 0.36], [0.29, 0.66, -0.7, 0.3], [0.27, 0.74, 0.3, 0.3], [0.26, 0.56, 0.26, 0.24]]) s.put(z < 0 ? `leg_${k}_0` : `leg_${k}_1`, spike([k * x, y, z], [k * (x + 0.08), y - l * 0.75, z - l * 0.75], 0.12, [k * 0.04, 0, 0], 0.55, 4), y > 0.7 ? fur : dark);
      for (const [i, z] of [[1, 0.42], [0, -0.6]]) for (const t of [-1, 0, 1]) s.put(`shin_${k}_${i}`, spike([k * 0.23 + t * 0.075, 0.07, z + 0.2], [k * 0.23 + t * 0.085, 0.01, z + 0.34], 0.034, [0, 0, 0], 1, 3), IVORY, { ink: false });
    });
  }
  s.bone('tail', [0, 0.98, -0.8]);
  s.put('tail', limb([[0, 0.96, -0.76, 0.08], [0, 0.98, -1.0, 0.18], [0, 1.14, -1.24, 0.22], [0, 1.4, -1.36, 0.12], [0, 1.62, -1.3, 0.01]], { radial: 10 }), (q) => (q.z < -1.12 && q.y < 1.12 ? light : fur));
  s.put('tail', spike([0, 1.05, -1.2], [0, 1.1, -1.54], 0.12, [0, -0.03, 0], 0.7), light).put('tail', spike([0, 1.24, -1.3], [0, 1.4, -1.6], 0.11, [0, -0.02, 0], 0.7), fur);
  // Head: broad skull, long pale muzzle, cheek ruffs, tall ears.
  s.bone('head', [0, 1.14, 0.68]);
  const skull = limb([[0, 1.24, 0.66, 0.29, 0.28], [0, 1.33, 0.86, 0.37, 0.31], [0, 1.29, 1.06, 0.3, 0.24], [0, 1.2, 1.2, 0.18, 0.15], [0, 1.18, 1.36, 0.13, 0.11]], { radial: 16, steps: 3 });
  s.put('head', skull, (q, n) => (q.z > 1.1 && n.y > 0.6 ? dark : q.y < 1.24 && q.z > 0.92 ? light : n.y > 0.86 ? dark : fur));
  s.put('head', ball([0, 1.26, 1.45], [0.095, 0.075, 0.07], [0, 0, 0], 10), INK);
  s.bone('jaw', [0, 1.12, 1.04], 'head');
  s.put('jaw', limb([[0, 1.09, 1.02, 0.13, 0.06], [0, 1.07, 1.22, 0.1, 0.045], [0, 1.08, 1.38, 0.07, 0.035]], { radial: 10, steps: 3 }), (_, n) => (n.y > 0.4 ? 0x8a2a34 : light));
  s.both((k) => {
    s.eye('head', skull, k, [k * 0.155, 1.34, 1.0], [k * 0.45, 0.5, 1], 0.125, { white: eye, lid: dark, slant: gentle ? -0.15 : 0.7, tall: gentle ? 1.2 : 1, wide: coat === 'pet' ? 0.38 : 0 });
    s.put('head', spike([k * 0.21, 1.54, 0.8], [k * 0.31, 1.98, 0.74], 0.155, [k * 0.03, 0, 0], 0.5), dark);
    s.put('head', spike([k * 0.215, 1.58, 0.86], [k * 0.3, 1.86, 0.8], 0.095, [k * 0.03, 0, 0.012], 0.4), light, { ink: false });
    s.put('head', spike([k * 0.25, 1.26, 0.86], [k * 0.56, 1.06, 0.72], 0.16, [0, 0, 0], 0.55), light);
    s.put('head', spike([k * 0.27, 1.38, 0.78], [k * 0.56, 1.3, 0.54], 0.16, [0, 0.02, 0], 0.55), fur);
    if (!gentle) s.put('head', spike([k * 0.07, 1.13, 1.38], [k * 0.07, 1.02, 1.39], 0.026, [0, 0, 0], 1, 3), 0xfffbe8, { ink: false });
  });
  return s;
}

// ── Thorn boar: 1.7 m ───────────────────────────────────────────────────────────────────────────

function boar(): Sculpt {
  const s = new Sculpt();
  const [hide, dark, mane, snout, hoof] = [0x94663c, 0x6d4828, 0x6b2a48, 0x9c4c64, 0x3a3436];
  const trunk = limb([[0, 0.84, -0.92, 0.3, 0.32], [0, 0.88, -0.6, 0.48, 0.48], [0, 0.92, -0.1, 0.52, 0.54], [0, 0.96, 0.35, 0.5, 0.52], [0, 0.95, 0.62, 0.38, 0.42]], { radial: 16, steps: 2 });
  s.put('body', trunk, (_, n) => (n.y > 0.5 ? mane : n.y < -0.5 ? dark : hide));
  // The mane's ragged hem and crest.
  for (let i = 0; i < 6; i++) {
    const z = 0.52 - i * 0.26;
    s.both((k) => {
      const at = surface(trunk, [0, 0.95, z], [k, 0.75, 0]);
      s.put('body', spike([at.x * 0.96, at.y, at.z], [at.x * 1.18, at.y - 0.3, at.z - 0.16], 0.17, [k * 0.05, 0.02, 0], 0.4, 4), mane);
    });
    if (i < 5) s.put('body', spike([0, 1.36 + Math.sin(i * 0.8) * 0.05, z], [0, 1.66 - i * 0.03, z - 0.26], 0.17, [0, 0.04, 0.04], 0.7, 4), mane);
  }
  // Great thorns, down the middle and either side: on a joint of their own, as they can be broken off (their stumps stay).
  s.bone('thorns', [0, 1.2, 0]);
  for (const [z, h, r] of [[0.3, 0.52, 0.15], [-0.18, 0.46, 0.14], [-0.62, 0.36, 0.12]]) {
    s.put('thorns', spike([0, 1.34, z], [0, 1.5 + h, z - 0.32], r * 1.1, [0, 0.03, 0.08], 1, 6), (q) => (q.y > 1.42 + h * 0.75 ? 0xc85a6a : IVORY));
    s.put('body', drum([0, 1.32, z + 0.01], [0, 1.46, z - 0.03], r * 0.95, r * 0.6, 7), 0xcbb88c);
  }
  s.both((k) => {
    for (const [z, l] of [[0.12, 0.42], [-0.36, 0.38], [-0.76, 0.3]]) {
      const at = surface(trunk, [0, 0.95, z], [k, 1.1, 0]);
      s.put('thorns', spike([at.x * 0.9, at.y * 0.97, at.z], [at.x + k * l * 0.85, at.y + l * 0.9, at.z - 0.2], 0.12, [0, 0.02, 0.05], 1, 6), (q) => (q.y > at.y + l * 0.62 ? 0xc85a6a : IVORY));
      s.put('body', drum([at.x * 0.92, at.y * 0.98, at.z], [at.x + k * l * 0.16, at.y + l * 0.17, at.z - 0.03], 0.105, 0.07, 7), 0xcbb88c);
    }
    leg(s, k, 1, [0.32, 0.72, 0.4], [0.35, 0.4, 0.4], [0.35, 0, 0.44], [0.22, 0.16, 0.14], hide, { r: 0.17, long: 0.24, color: hoof });
    leg(s, k, 0, [0.32, 0.74, -0.64], [0.36, 0.4, -0.72], [0.36, 0, -0.66], [0.26, 0.16, 0.14], hide, { r: 0.17, long: 0.24, color: hoof });
    // Shaggy knees.
    s.put(`leg_${k}_1`, spike([k * 0.44, 0.74, 0.34], [k * 0.52, 0.36, 0.14], 0.17, [k * 0.05, 0, 0], 0.5, 4), dark);
    s.put(`leg_${k}_0`, spike([k * 0.46, 0.76, -0.76], [k * 0.52, 0.36, -0.98], 0.18, [k * 0.05, 0, 0], 0.5, 4), dark);
  });
  s.bone('tail', [0, 1.02, -1.18]);
  s.put('tail', limb([[0, 1.0, -1.14, 0.05], [0, 1.06, -1.32, 0.045], [0.08, 1.2, -1.36, 0.04], [0.02, 1.26, -1.26, 0.035]], { radial: 5 }), hide).put('tail', spike([0.02, 1.25, -1.27], [0.0, 1.46, -1.36], 0.07), mane);
  s.bone('head', [0, 0.96, 0.66]);
  const skull = limb([[0, 0.98, 0.56, 0.38, 0.4], [0, 0.98, 0.84, 0.4, 0.38], [0, 0.88, 1.1, 0.28, 0.27], [0, 0.8, 1.3, 0.2, 0.18]], { radial: 16, steps: 3 });
  s.put('head', skull, (q, n) => (n.y > 0.62 && q.z < 0.98 ? mane : hide));
  s.put('head', limb([[0, 0.79, 1.28, 0.21, 0.19], [0, 0.78, 1.44, 0.235, 0.205]], { radial: 12, steps: 2, round: 0.35 }), snout);
  s.put('head', spike([0, 1.3, 0.86], [0, 1.4, 1.14], 0.17, [0, 0.06, 0], 0.7), mane);
  s.bone('jaw', [0, 0.66, 0.98], 'head');
  s.put('jaw', limb([[0, 0.67, 0.96, 0.2, 0.1], [0, 0.6, 1.28, 0.14, 0.06]], { radial: 10, steps: 3 }), dark);
  // A ragged beard.
  for (const [x, z, l] of [[0, 1.12, 0.32], [0.1, 1.0, 0.28], [-0.1, 1.0, 0.28]]) s.put('jaw', spike([x, 0.62, z], [x * 1.3, 0.62 - l, z - 0.1], 0.1, [0, 0, 0.03], 0.6, 4), mane);
  s.both((k) => {
    // A second, smaller pair of tusks.
    s.put('head', limb([[k * 0.17, 0.72, 1.3, 0.05], [k * 0.27, 0.7, 1.42, 0.045], [k * 0.29, 0.86, 1.5, 0.006]], { radial: 4 }), IVORY);
    s.put('head', ball([k * 0.085, 0.8, 1.515], [0.036, 0.065, 0.02], [0, 0, k * 0.15], 8), 0x35101c, { ink: false });
    s.eye('head', skull, k, [k * 0.19, 1.06, 0.94], [k * 0.45, 0.6, 1], 0.155, { lid: mane, slant: 0.68 });
    s.put('head', spike([k * 0.3, 1.2, 0.74], [k * 0.56, 1.5, 0.66], 0.15, [k * 0.05, 0, 0], 0.5), hide).put('head', spike([k * 0.32, 1.22, 0.79], [k * 0.53, 1.42, 0.71], 0.09, [k * 0.05, 0, 0], 0.4), snout, { ink: false });
    s.put('head', limb([[k * 0.2, 0.68, 1.16, 0.09], [k * 0.38, 0.62, 1.3, 0.085], [k * 0.5, 0.84, 1.44, 0.065], [k * 0.42, 1.16, 1.46, 0.008]], { radial: 7 }), IVORY);
  });
  return s;
}

// ── Crystal Bear: 3.3 m ─────────────────────────────────────────────────────────────────────────

/** `pet`: the Beast Master's, without the crystals and the scowl. */
function bear(coat: Coat): Sculpt {
  const s = new Sculpt();
  const tame = coat === 'pet';
  const [fur, dark, tan, paw] = tame ? [0x7c4e36, 0x573424, 0xd9a878, 0x5f3a28] : [0x8a4f2c, 0x5a301c, 0xe0b27c, 0x2e272c];
  const trunk = limb([[0, 1.45, -1.45, 0.6, 0.62], [0, 1.6, -0.95, 0.92, 0.9], [0, 1.72, -0.15, 0.94, 0.92], [0, 1.86, 0.6, 1.0, 1.0], [0, 1.8, 1.05, 0.76, 0.8]], { radial: 20, steps: 4 });
  s.put('body', trunk, (_, n) => (n.y < -0.5 ? dark : fur));
  const [violet, light, deep] = [0x8238ec, 0xc48aff, 0x561ab0];
  const facet: Paint = (_, n) => (n.y > 0.45 ? light : n.x > 0.25 ? deep : violet);
  // Its armour, in three clusters that break off one after the other (tail end first).
  if (!tame) for (const i of [0, 1, 2]) s.bone(`gems_${i}`, [0, 2, i - 1]);
  const gem = (a: V, b: V, r: number) => tame || s.put(`gems_${a[2] < -0.9 ? 0 : a[2] < 0 ? 1 : 2}`, crystal(a, b, r), facet, { flat: true });
  if (tame) {
    // Shaggy where the crystals would be: a crest down the neck, a deep ruff round the head and chest.
    for (let i = 0; i < 6; i++) s.put('body', spike([0, 2.6 - i * 0.05, 0.75 - i * 0.36], [0, 2.78 - i * 0.07, 0.3 - i * 0.36], 0.3, [0, 0.08, 0], 0.8), fur);
    for (const [x, y, z] of [[0, 1.12, 1.2], [0.3, 1.18, 1.12], [-0.3, 1.18, 1.12]]) s.put('body', spike([x, y + 0.35, z], [x * 1.1, y - 0.4, z + 0.05], 0.3, [0, 0, 0.12], 0.6), x ? fur : dark);
  }
  // (A hump of muscle carries the biggest one.)
  if (!tame) s.put('body', ball([0, 2.35, 0.5], [0.78, 0.5, 0.72], [0, 0, 0], 10), fur);
  gem([0, 2.55, 0.4], [0, 4.0, 0.0], 0.56);
  gem([0, 2.2, -0.55], [0, 3.55, -1.1], 0.5);
  gem([0, 1.9, -1.3], [0, 2.85, -2.0], 0.37);
  s.both((k) => {
    gem([k * 0.56, 2.4, 0.5], [k * 1.2, 3.36, 0.3], 0.36);
    gem([k * 0.56, 2.1, -0.3], [k * 1.34, 2.98, -0.62], 0.38);
    gem([k * 0.5, 1.9, -1.02], [k * 1.06, 2.55, -1.55], 0.29);
    // Little ones round the roots of the big ones.
    for (const [x, y, z, l] of [[0.3, 2.72, 0.86, 0.36], [0.84, 2.2, 0.12, 0.38], [0.8, 1.95, -0.72, 0.34]]) gem([k * x, y - 0.1, z], [k * (x + l * 0.7), y + l, z + 0.06], 0.17);
    // Shaggy elbows and haunches.
    for (const [y, z] of [[1.42, 0.35], [1.22, -1.2]]) s.put('body', spike([k * 0.78, y, z], [k * 0.98, y - 0.55, z - 0.32], 0.26, [k * 0.08, 0, 0], 0.5), fur);
    leg(s, k, 1, [0.62, 1.55, 0.72], [0.74, 0.8, 0.78], [0.76, 0, 0.9], [0.46, 0.35, 0.33], (q) => (q.y < 0.45 ? dark : fur), { r: 0.38, long: 0.52, color: paw, claws: IVORY });
    leg(s, k, 0, [0.58, 1.35, -0.98], [0.7, 0.72, -0.92], [0.72, 0, -0.98], [0.5, 0.35, 0.32], (q) => (q.y < 0.4 ? dark : fur), { r: 0.37, long: 0.5, color: paw, claws: IVORY });
    if (!tame) {
      // The same stone breaks out at its elbows; a ruff hangs from the neck and chest.
      s.put(`shin_${k}_1`, crystal([k * 0.96, 0.6, 0.7], [k * 1.5, 1.24, 0.46], 0.23), facet, { flat: true }).put(`shin_${k}_1`, crystal([k * 0.98, 0.5, 0.9], [k * 1.26, 0.72, 0.98], 0.1), facet, { flat: true });
      for (const [x, y, z, l] of [[0.62, 1.75, 1.05, 0.6], [0.36, 1.42, 1.3, 0.6], [0.85, 2.05, 0.75, 0.5]]) s.put('body', spike([k * x, y, z], [k * (x + 0.14), y - l, z - 0.12], 0.3, [k * 0.05, 0, 0.08], 0.55), y > 1.6 ? fur : dark);
    }
  });
  s.bone('tail', [0, 1.7, -1.95]);
  s.put('tail', ball([0, 1.7, -2.0], [0.2, 0.2, 0.2]), fur);
  s.bone('head', [0, 1.9, 1.2]);
  const skull = limb([[0, 1.9, 1.05, 0.62, 0.62], [0, 1.95, 1.5, 0.66, 0.6], [0, 1.88, 1.85, 0.5, 0.46]], { radial: 18, steps: 5 });
  s.put('head', skull, fur);
  s.put('head', tame ? limb([[0, 1.72, 1.9, 0.43, 0.36], [0, 1.68, 2.22, 0.36, 0.28]], { radial: 16, steps: 4 }) : limb([[0, 1.74, 1.95, 0.36, 0.29], [0, 1.68, 2.3, 0.28, 0.22]], { radial: 14, steps: 4 }), tan);
  s.put('head', ball([0, 1.84, 2.46], [0.18, 0.125, 0.12]), INK);
  s.bone('jaw', [0, 1.5, 1.75], 'head');
  s.put('jaw', limb([[0, 1.5, 1.72, 0.32, 0.14], [0, 1.43, 2.22, 0.21, 0.09]], { radial: 12, steps: 4 }), (_, n) => (n.y > 0.4 ? 0x7a2028 : tan));
  s.both((k) => {
if (tame) {
      // Wide, kind eyes under raised brows, a smile, and a ruff of cheek fur.
      s.eye('head', skull, k, [k * 0.25, 2.1, 1.62], [k * 0.36, 0.5, 1], 0.2, { lid: fur, slant: -0.3, tall: 1.28, wide: 0.42 });
      s.put('head', limb([[k * 0.13, 2.53, 1.68, 0.025], [k * 0.29, 2.53, 1.62, 0.045, 0.035], [k * 0.46, 2.38, 1.56, 0.02]], { radial: 7 }), dark, { ink: false });
      s.put('head', limb([[k * 0.02, 1.52, 2.5, 0.014], [k * 0.22, 1.56, 2.4, 0.026], [k * 0.4, 1.72, 2.16, 0.03], [k * 0.44, 1.79, 2.08, 0.01]], { radial: 6 }), INK, { ink: false });
      for (const [y, x2, y2, z2] of [[2.12, 1.0, 1.96, 1.2], [1.88, 1.02, 1.56, 1.28], [1.64, 0.8, 1.2, 1.42]]) s.put('head', spike([k * 0.5, y, 1.42], [k * x2, y2, z2], 0.27, [k * 0.05, 0.03, 0], 0.6), fur);
    } else {
      // Heavy brows, and a scar over one eye.
      s.put('head', limb([[k * 0.08, 2.24, 1.86, 0.06], [k * 0.3, 2.42, 1.72, 0.1], [k * 0.52, 2.42, 1.5, 0.05]], { radial: 7 }), dark);
      if (k > 0) s.put('head', limb([[0.2, 2.5, 1.7, 0.012], [0.36, 2.2, 1.84, 0.03], [0.44, 1.86, 1.78, 0.012]], { radial: 5 }), 0xe8b9a0, { ink: false });
    }
    if (!tame) s.eye('head', skull, k, [k * 0.27, 2.03, 1.65], [k * 0.42, 0.5, 1], 0.2, { lid: dark, slant: 0.8, white: 0xffe3a0 });
    s.put('head', ball([k * 0.52, 2.46, 1.24], [0.24, 0.24, 0.13], [0, k * 0.3, 0]), fur).put('head', ball([k * 0.53, 2.45, 1.32], [0.14, 0.14, 0.08], [0, k * 0.3, 0]), tan, { ink: false });
    if (!tame) s.put('head', spike([k * 0.52, 1.8, 1.4], [k * 0.86, 1.42, 1.18], 0.26, [k * 0.04, 0, 0], 0.55), fur);
    if (!tame) s.put('head', spike([k * 0.16, 1.56, 2.28], [k * 0.16, 1.32, 2.32], 0.05), 0xfffbe8, { ink: false });
  });
  return s;
}

// ── Thorn vine: 2.1 m ───────────────────────────────────────────────────────────────────────────

function vine(): Sculpt {
  const s = new Sculpt();
  const [stem, dark, petal, deep, leaf] = [0x757c42, 0x525a2c, 0xcc4468, 0x97284a, 0x3f9440];
  const bark: Paint = (_, n) => (n.y < -0.3 ? dark : stem);
  // Two stems wound round each other.
  for (const [turn, color] of [[0, stem], [Math.PI, dark]] as const) {
    const pts: LimbPoint[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      const a = turn + t * Math.PI * 1.7;
      pts.push([Math.cos(a) * (0.13 - t * 0.02), 0.62 + t * 0.72, Math.sin(a) * 0.11, 0.13 + t * 0.045]);
    }
    s.put('body', limb(pts, { radial: 10, steps: 3 }), color);
  }
  s.both((k) => {
    s.bone(`leg_${k}`, [k * 0.13, 0.72, 0]);
    const L = `leg_${k}`;
    s.put(L, limb([[k * 0.1, 0.76, 0, 0.14], [k * 0.27, 0.46, 0.04, 0.125], [k * 0.34, 0.14, 0, 0.14]], { radial: 10 }), bark);
    for (const [x, z] of [[0.62, 0.12], [0.44, 0.34], [0.2, 0.3], [0.42, -0.28]]) s.put(L, spike([k * 0.33, 0.14, 0], [k * x, 0.02, z], 0.12, [0, 0.05, 0]), bark);
    const A = `arm_${k}`;
    s.bone(A, [k * 0.2, 1.3, 0]);
    s.put(A, limb([[k * 0.12, 1.32, 0, 0.12], [k * 0.45, 1.3, 0.02, 0.1], [k * 0.66, 1.05, 0.08, 0.1], [k * 0.7, 0.8, 0.18, 0.14]], { radial: 10 }), bark);
    s.put(A, ball([k * 0.7, 0.74, 0.2], [0.17, 0.18, 0.17]), stem);
    for (const [x, z] of [[-0.12, 0.12], [0.02, 0.18], [0.14, 0.08]]) s.put(A, limb([[k * 0.7 + x * k * 0.7, 0.68, 0.22 + z * 0.6, 0.065], [k * 0.7 + x * k * 1.3, 0.5, 0.26 + z * 1.4, 0.05], [k * 0.7 + x * k, 0.36, 0.2 + z * 1.2, 0.008]], { radial: 7 }), dark);
    s.put(A, spike([k * 0.66, 1.12, 0.06], [k * 0.92, 1.3, 0.06], 0.08), petal);
    for (const [x, y, z, dx, dy, dz] of [[0.42, 1.34, 0.02, 0.05, 0.22, 0], [0.7, 0.92, 0.16, 0.22, 0.06, 0], [0.62, 1.16, 0.1, 0, 0.08, 0.2]]) s.put(A, spike([k * x, y, z], [k * (x + dx), y + dy, z + dz], 0.06, [0, 0, 0], 1, 3), petal);
    // A tendril winds down each arm, and curls at the wrist.
    s.put(A, limb([[k * 0.4, 1.4, 0.06, 0.035], [k * 0.68, 1.24, 0.2, 0.035], [k * 0.84, 1.0, 0.06, 0.035], [k * 0.66, 0.86, 0.36, 0.03], [k * 0.86, 0.98, 0.46, 0.026], [k * 0.9, 1.1, 0.36, 0.008]], { radial: 6 }), leaf);
    s.put('body', spike([k * 0.12, 0.98, 0.1], [k * 0.26, 1.06, 0.34], 0.06), petal).put('body', spike([k * 0.1, 1.2, -0.1], [k * 0.2, 1.3, -0.36], 0.07), petal);
    s.put(L, spike([k * 0.28, 0.46, 0.1], [k * 0.44, 0.58, 0.32], 0.075), petal);
    // The collar's big leaves.
    s.put('body', limb([[k * 0.1, 1.42, 0.02, 0.05, 0.02], [k * 0.36, 1.52, 0.08, 0.17, 0.03], [k * 0.7, 1.7, 0.04, 0.01]], { radial: 8 }), leaf);
    s.put('body', limb([[k * 0.08, 1.42, -0.05, 0.05, 0.02], [k * 0.26, 1.46, -0.26, 0.14, 0.03], [k * 0.4, 1.56, -0.5, 0.01]], { radial: 8 }), 0x23702b);
  });
  s.bone('head', [0, 1.42, 0]);
  const bud = limb([[0, 1.46, 0, 0.18, 0.17], [0, 1.64, 0, 0.31, 0.29], [0, 1.82, 0, 0.29, 0.27], [0, 2.02, 0, 0.16, 0.15], [0, 2.2, 0, 0.012]], { radial: 16, steps: 3 });
  s.put('head', bud, (q) => (Math.abs(((Math.atan2(q.x, q.z) + 9) % 1.257) - 0.63) < 0.12 && q.y > 1.78 ? deep : petal));
  // Outer petals, open wide round the bud.
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    s.put('head', limb([[x * 0.14, 1.5, z * 0.14, 0.08, 0.04], [x * 0.42, 1.56, z * 0.42, 0.16, 0.04], [x * 0.6, 1.74 - (z > 0.3 ? 0.14 : 0), z * 0.6, 0.012]], { radial: 7 }), i % 2 ? petal : deep);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + Math.PI;
    if (Math.cos(a) > 0.5) continue;
    s.put('head', spike([Math.sin(a) * 0.27, 1.72, Math.cos(a) * 0.25], [Math.sin(a) * 0.36, 2.12, Math.cos(a) * 0.34], 0.15, [Math.sin(a) * 0.05, 0, Math.cos(a) * 0.05], 0.7), deep);
  }
  s.both((k) => s.eye('head', bud, k, [k * 0.115, 1.7, 0.04], [k * 0.42, 0.35, 1], 0.12, { white: 0xffe9a8, lid: deep, slant: 0.7 }));
  return s;
}

// ── Treant: 3.1 m ───────────────────────────────────────────────────────────────────────────────

function treant(): Sculpt {
  const s = new Sculpt();
  const [bark, dark, leaf, leafDark] = [0x7d5f45, 0x553c2a, 0x4c9a40, 0x357a38];
  const grain: Paint = (q, n) => (n.y < -0.35 || Math.sin(Math.atan2(q.x, q.z) * 7 + q.y * 1.3) > 0.86 ? dark : bark);
  const plain: Paint = (_, n) => (n.y < -0.35 ? dark : bark);
  const sprig = (bone: string, at: V, size: number, turn: number) => {
    for (const [i, a] of [-0.95, 0, 0.95].entries()) {
      const [dx, dy] = [Math.sin(a + turn), Math.cos(a + turn)];
      s.put(bone, limb([[at[0], at[1], at[2], 0.05, 0.03], [at[0] + dx * size * 0.5, at[1] + dy * size * 0.5, at[2] + 0.1, size * 0.33, 0.07], [at[0] + dx * size, at[1] + dy * size, at[2] + (i - 1) * 0.08, 0.012]], { radial: 5 }), i === 1 ? leaf : leafDark);
    }
  };
  const trunk = limb([[0, 0.78, 0, 0.4, 0.34], [0, 1.15, 0, 0.42, 0.36], [0, 1.6, 0, 0.45, 0.38], [0, 1.85, 0, 0.42, 0.35]], { radial: 20, steps: 4 });
  s.put('body', trunk, grain);
  s.bone('head', [0, 1.8, 0]);
  const head = limb([[0, 1.8, 0, 0.42, 0.35], [0, 2.1, 0.02, 0.37, 0.33], [0, 2.4, 0, 0.31, 0.27]], { radial: 20, steps: 5, round: 0.5 });
  s.put('head', head, grain);
  s.put('head', spike([0, 2.12, 0.28], [0, 1.94, 0.52], 0.09, [0, 0, 0.04]), bark);
  s.put('head', limb([[-0.17, 1.84, 0.35, 0.035], [0, 1.88, 0.385, 0.045], [0.17, 1.84, 0.35, 0.035]], { radial: 6 }), 0x22130a, { ink: false });
  s.both((k) => {
    s.eye('head', head, k, [k * 0.165, 2.17, 0.05], [k * 0.4, 0.35, 1], 0.14, { white: 0xffc648, lid: dark, slant: 0.7 });
    // Antler branches with their leaves.
    s.put('head', limb([[k * 0.18, 2.4, 0, 0.14], [k * 0.36, 2.66, 0, 0.1], [k * 0.66, 2.84, 0.02, 0.07], [k * 0.86, 3.04, 0, 0.035]], { radial: 8 }), plain);
    s.put('head', limb([[k * 0.38, 2.66, 0, 0.07], [k * 0.36, 2.9, 0.04, 0.03]], { radial: 7 }), plain);
    sprig('head', [k * 0.82, 2.98, 0], 0.5, k * 0.35);
    sprig('head', [k * 0.36, 2.86, 0.04], 0.26, -k * 0.2);
    const A = `arm_${k}`;
    s.bone(A, [k * 0.4, 1.72, 0]);
    s.put(A, limb([[k * 0.3, 1.66, 0, 0.2], [k * 0.72, 1.62, 0.02, 0.15], [k * 1.02, 1.3, 0.08, 0.15], [k * 1.1, 0.98, 0.18, 0.2]], { radial: 10 }), plain);
    s.put(A, ball([k * 1.1, 0.88, 0.2], [0.25, 0.26, 0.23]), bark);
    s.put(A, limb([[k * 1.22, 0.8, 0.22, 0.13], [k * 1.24, 0.56, 0.3, 0.1], [k * 1.1, 0.44, 0.34, 0.04]], { radial: 8 }), plain);
    s.put(A, limb([[k * 0.98, 0.8, 0.26, 0.11], [k * 0.88, 0.62, 0.34, 0.085], [k * 0.94, 0.5, 0.36, 0.04]], { radial: 8 }), plain);
    s.put(A, spike([k * 0.98, 1.42, 0.05], [k * 1.24, 1.66, 0.02], 0.1), bark);
    const L = `leg_${k}`;
    s.bone(L, [k * 0.2, 0.9, 0]);
    s.put(L, limb([[k * 0.2, 0.92, 0, 0.27], [k * 0.36, 0.5, 0.02, 0.21], [k * 0.44, 0.2, 0.02, 0.24]], { radial: 10 }), plain);
    for (const [x, z] of [[0.88, 0.1], [0.66, 0.46], [0.3, 0.46], [0.56, -0.4]]) s.put(L, spike([k * 0.44, 0.2, 0.02], [k * x, 0.03, z], 0.2, [0, 0.07, 0]), bark);
  });
  // One more branch from the shoulder, and moss.
  s.put('body', limb([[-0.3, 1.78, -0.05, 0.1], [-0.58, 1.98, -0.08, 0.065], [-0.72, 2.12, -0.08, 0.03]], { radial: 7 }), plain);
  sprig('body', [-0.7, 2.08, -0.08], 0.34, -0.6);
  s.put('body', ball([0.3, 1.86, 0.02], [0.2, 0.08, 0.22]), leaf);
  // A crown of leaves, a beard of moss, a hollow in the trunk, and mushrooms on the bark.
  for (const [x, y, z, r, c] of [[0, 2.78, -0.12, 0.42, leaf], [0.46, 2.92, -0.16, 0.33, leafDark], [-0.46, 2.94, -0.14, 0.34, leaf], [0.14, 3.08, -0.08, 0.32, leaf], [-0.2, 2.62, -0.3, 0.32, leafDark], [0.3, 2.62, -0.28, 0.3, leafDark]]) s.put('head', ball([x, y, z], [r, r * 0.8, r * 0.9], [0.3, x * 3, 0.2], 6), c, { flat: true });
  for (const [x, l] of [[0, 0.5], [0.13, 0.4], [-0.13, 0.42], [0.24, 0.26], [-0.24, 0.28]]) s.put('head', spike([x, 1.86, 0.36 - Math.abs(x) * 0.25], [x * 1.1, 1.84 - l, 0.46 - Math.abs(x) * 0.3], 0.085, [0, 0, 0.05], 0.6, 4), Math.abs(x) > 0.2 ? leafDark : 0x6fae4c);
  s.patch('body', trunk, [0.1, 1.12, 0], [0.2, 0, 1], [0.1, 0.15], 0x1e120a, { lift: 0.12 });
  for (const [x, y, z, r] of [[-0.42, 1.28, 0.14, 0.12], [-0.46, 1.1, 0.06, 0.09], [0.45, 1.44, -0.08, 0.1]]) s.put('body', ball([x, y, z], [r, r * 0.45, r], [0, 0, 0], 7), 0xd9774a);
  return s;
}

// ────────────────────────────────────────────────────────────────────────────────────────────────

const MAKERS: Record<WoodlandKind, (coat: Coat) => Sculpt> = { beetle, snake, direwolf, boar, bear: (coat) => (coat === 'pet' ? bear(coat) : hew(() => bear(coat))), vine, treant, beetlequeen };
const made = new Map<string, Bone[]>();

/** A monster's shapes and joints (made once, then shared). */
export function woodlandModel(kind: WoodlandKind, coat: Coat = 'wild'): Bone[] {
  const key = `${kind}-${coat}`;
  let model = made.get(key);
  if (!model) made.set(key, (model = MAKERS[kind](coat).build()));
  return model;
}
