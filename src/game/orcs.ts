import { Sculpt, ball, block, crystal, drum, hoop, limb, skirt, spike, type V } from './sculpt';
import { LEATHER, LEATHER_DARK, STEEL, STEEL_DARK, WOOD, arms, axe, belt, bow, cape, hammer, hood, legs, mace, quiver, sword, type Limbs } from './figures';

/** The Throne Room's orcs, sculpted after the "Orcs" art sheet: heavy jaws, plum cloth, brown leather. */

const SKIN = 0x7d9a45;
const SHADE = 0x5a7432;
const PLUM = 0x5f3050;
const PLUM_DARK = 0x431f39;
const PANTS = 0x45403a;
const IVORY = 0xf0e4c4;
const INK = 0x1b1714;

/** An orc's head: low brow, great underbite with tusks, long ears. `r` is about half its width. */
function orcHead(s: Sculpt, at: V, r: number, { ears = true, brow = INK }: { ears?: boolean; brow?: number } = {}): void {
  const [x, y, z] = at;
  const head = limb([[x, y - r * 0.45, z, r * 0.8, r * 0.78], [x, y, z + r * 0.04, r * 0.94, r * 0.92], [x, y + r * 0.5, z - r * 0.06, r * 0.88, r * 0.88], [x, y + r * 0.85, z - r * 0.14, r * 0.55, r * 0.6]], { radial: 12, steps: 2, round: 0.5 });
  s.put('head', head, (_, n) => (n.y < -0.5 ? SHADE : SKIN));
  // The jaw juts out past the brow.
  s.put('head', limb([[x - r * 0.66, y - r * 0.5, z + r * 0.45, r * 0.34, r * 0.36], [x, y - r * 0.52, z + r * 0.85, r * 0.38, r * 0.38], [x + r * 0.66, y - r * 0.5, z + r * 0.45, r * 0.34, r * 0.36]], { radial: 8, steps: 3 }), (_, n) => (n.y < -0.5 ? SHADE : SKIN));
  s.put('head', limb([[x - r * 0.56, y - r * 0.27, z + r * 0.86, r * 0.05], [x, y - r * 0.2, z + r * 1.14, r * 0.055], [x + r * 0.56, y - r * 0.27, z + r * 0.86, r * 0.05]], { radial: 5 }), INK, { ink: false });
  s.put('head', limb([[x, y + r * 0.24, z + r * 0.82, r * 0.16], [x, y - r * 0.02, z + r * 1.08, r * 0.23, r * 0.17]], { radial: 7 }), SKIN);
  s.both((k) => {
    s.eye('head', head, k, [x + k * r * 0.38, y + r * 0.22, z], [k * 0.18, 0.2, 1], r * 0.27, { lid: SHADE, slant: 0.62 });
    s.put('head', limb([[x + k * r * 0.12, y + r * 0.38, z + r * 0.98, r * 0.09], [x + k * r * 0.7, y + r * 0.66, z + r * 0.68, r * 0.1]], { radial: 6, steps: 1 }), brow);
    s.put('head', spike([x + k * r * 0.44, y - r * 0.36, z + r * 0.98], [x + k * r * 0.52, y + r * 0.16, z + r * 1.12], r * 0.13), IVORY);
    if (ears) {
      s.put('head', limb([[x + k * r * 0.8, y + r * 0.1, z - r * 0.05, r * 0.14, r * 0.28], [x + k * r * 1.2, y + r * 0.32, z - r * 0.16, r * 0.1, r * 0.24], [x + k * r * 1.7, y + r * 0.66, z - r * 0.3, 0.008]], { radial: 7 }), SKIN);
      s.put('head', limb([[x + k * r * 0.95, y + r * 0.2, z + r * 0.06, r * 0.06, r * 0.13], [x + k * r * 1.4, y + r * 0.46, z - r * 0.08, 0.008]], { radial: 5 }), SHADE, { ink: false });
    }
  });
}

/** An orc's build at `size` (1: a warrior), `bulk` across the shoulders. */
function frame(size: number, bulk: number): Limbs {
  const m = (x: number, y: number, z: number): V => [x * size * bulk, y * size, z * size];
  return {
    hip: m(0.2, 0.74, 0), knee: m(0.29, 0.44, 0.06), foot: m(0.33, 0, 0.02), shoulder: m(0.44, 1.42, 0), elbow: m(0.7, 1.08, 0.02), hand: m(0.76, 0.76, 0.22),
    leg: [0.17 * size * bulk, 0.15 * size * bulk, 0.13 * size], arm: [0.19 * size * bulk, 0.165 * size * bulk, 0.15 * size * bulk], fist: 0.165 * size * Math.sqrt(bulk), boot: [0.15 * size * bulk, 0.36 * size],
    thigh: PANTS, shin: LEATHER, shoe: LEATHER_DARK, sleeve: SKIN, forearm: SKIN, glove: SKIN,
  };
}

function orcBody(s: Sculpt, o: Limbs, size: number, bulk: number, { cloth = PLUM, dark = PLUM_DARK, collar = true }: { cloth?: number; dark?: number; collar?: boolean } = {}): void {
  legs(s, o);
  arms(s, o);
  const m = (x: number, y: number, z: number, r: number, r2: number) => [x * size * bulk, y * size, z * size, r * size * bulk, r2 * size * Math.sqrt(bulk)] as const;
  s.put('body', limb([m(0, 0.78, 0, 0.29, 0.24), m(0, 1.05, 0.02, 0.37, 0.31), m(0, 1.36, 0, 0.44, 0.31), m(0, 1.54, 0, 0.27, 0.22)], { radial: 14 }), (q, n) => (n.y < -0.3 ? dark : collar && n.z > 0.45 && q.y > (1.3 + Math.abs(q.x) / bulk * 0.6) * size ? SKIN : cloth));
  s.put('body', skirt(0.9 * size, 0.32 * size * bulk, 0.52 * size, 0.41 * size * bulk, 6, 0.09 * size), (q) => (Math.floor(Math.atan2(q.x, q.z) * 1.9 + 9) % 2 ? cloth : dark));
  belt(s, 0.9 * size, 0.345 * size * bulk, 0.12 * size);
  s.both((k) => {
    const [n, e, h] = [o.knee, o.elbow, o.hand];
    // Boot cuffs and bracers.
    s.put(`shin_${k}`, drum([k * n[0], n[1] - 0.14 * size, n[2]], [k * n[0], n[1] - 0.02 * size, n[2]], o.leg[1] * 1.12, o.leg[1] * 1.3, 10), LEATHER_DARK);
    const at = (t: number): V => [k * (e[0] + (h[0] - e[0]) * t), e[1] + (h[1] - e[1]) * t, e[2] + (h[2] - e[2]) * t];
    s.put(`forearm_${k}`, drum(at(0.22), at(0.78), o.arm[1] * 1.12, o.arm[2] * 1.14, 10), LEATHER);
  });
}

/** A strap across the chest from the left shoulder (k = 1) to the right hip. */
const strap = (s: Sculpt, size: number, bulk: number, k: number) =>
  s.put('body', limb([[k * 0.3 * size * bulk, 1.52 * size, 0.12 * size, 0.045 * size, 0.03], [k * 0.05 * size * bulk, 1.24 * size, 0.33 * size * Math.sqrt(bulk), 0.05 * size, 0.03], [-k * 0.27 * size * bulk, 0.96 * size, 0.24 * size * Math.sqrt(bulk), 0.045 * size, 0.03]], { radial: 6 }), LEATHER);

export function orcwarrior(): Sculpt {
  const s = new Sculpt();
  const o = frame(1.02, 1.1);
  orcBody(s, o, 1.02, 1.1);
  strap(s, 1.02, 1.1, -1);
  // The one great pauldron.
  for (const [x, y, r, c] of [[0.7, 1.28, 0.25, STEEL_DARK], [0.64, 1.42, 0.29, STEEL], [0.53, 1.56, 0.24, 0xb9bec9]] as const) s.put('arm_1', ball([x, y, 0], [r, r * 0.62, r * 1.15], [0, 0, -0.5], 8), c, { flat: true });
  s.bone('head', [0, 1.56, 0.06]);
  orcHead(s, [0, 1.84, 0.1], 0.27);
  const r: V = [-o.hand[0], o.hand[1], o.hand[2]];
  s.bone('tool', r, 'forearm_-1');
  axe(s, 'tool', r, 1.0, 0.42);
  return s;
}

export function orcscout(): Sculpt {
  const s = new Sculpt();
  const o = frame(0.9, 0.85);
  orcBody(s, o, 0.9, 0.85, { collar: false });
  strap(s, 0.9, 0.85, 1);
  s.put('body', block([0.27, 0.7, 0.2], [0.17, 0.17, 0.12], [0, 0.4, 0]), LEATHER, { flat: true });
  s.put('body', skirt(1.5, 0.17, 1.2, 0.36, 7, 0.1), PLUM_DARK);
  s.bone('head', [0, 1.42, 0.04]);
  hood(s, [0, 1.7, 0.02], 0.27, PLUM, PLUM_DARK);
  orcHead(s, [0, 1.67, 0.13], 0.235);
  const r: V = [-o.hand[0], o.hand[1], o.hand[2]];
  s.bone('tool', r, 'forearm_-1');
  sword(s, 'tool', r, 0.6, 0.085);
  return s;
}

export function orcarcher(): Sculpt {
  const s = new Sculpt();
  const o = frame(0.98, 0.84);
  orcBody(s, o, 0.98, 0.84, { collar: false });
  strap(s, 0.98, 0.84, -1);
  s.put('body', skirt(1.6, 0.19, 1.34, 0.36, 5, 0.12), PLUM_DARK);
  quiver(s, [-0.18, 1.62, -0.24], 0.095, 0xb9bcc6);
  s.bone('head', [0, 1.52, 0.04]);
  orcHead(s, [0, 1.8, 0.07], 0.24);
  const l: V = [o.hand[0], o.hand[1], o.hand[2]];
  s.bone('off', l, 'forearm_1');
  bow(s, 'off', l, 0.74);
  return s;
}

export function shaman(): Sculpt {
  const s = new Sculpt();
  const o = { ...frame(0.98, 1.05), sleeve: PLUM, forearm: PLUM, thigh: PLUM_DARK };
  arms(s, o);
  legs(s, o);
  s.put('body', limb([[0, 0.7, 0, 0.34, 0.3], [0, 1.05, 0.02, 0.4, 0.34], [0, 1.36, 0, 0.44, 0.31], [0, 1.54, 0, 0.27, 0.22]], { radial: 14 }), PLUM);
  s.put('body', skirt(0.92, 0.36, 0.14, 0.56, 8, 0.08, { squash: 0.88 }), (q) => (Math.floor(Math.atan2(q.x, q.z) * 2.546 + 8) % 2 ? PLUM : PLUM_DARK));
  belt(s, 0.92, 0.41, 0.12, { squash: 0.86 });
  s.both((k) => s.put(`forearm_${k}`, limb([[k * o.elbow[0], o.elbow[1], o.elbow[2], 0.17], [k * 0.76, 0.96, 0.12, 0.2, 0.24], [k * 0.78, 0.84, 0.18, 0.22, 0.29]], { radial: 10, round: 0.05 }), (_, n) => (n.y < -0.5 ? PLUM_DARK : PLUM)));
  s.put('body', skirt(1.62, 0.2, 1.32, 0.46, 7, 0.08), PLUM_DARK);
  s.bone('head', [0, 1.5, 0.06]);
  orcHead(s, [0, 1.8, 0.1], 0.25, { brow: 0xe8e2d6 });
  // The long white beard.
  s.put('head', limb([[0, 1.66, 0.3, 0.24, 0.1], [0, 1.4, 0.38, 0.22, 0.09], [0, 1.16, 0.4, 0.12, 0.06], [0, 0.92, 0.42, 0.01]], { radial: 10 }), 0xe8e2d6);
  s.both((k) => s.put('head', spike([k * 0.17, 1.62, 0.28], [k * 0.21, 1.14, 0.36], 0.13, [k * 0.04, 0, 0.03], 0.6), 0xcfc7b8).put('head', limb([[k * 0.04, 1.71, 0.39, 0.05], [k * 0.22, 1.62, 0.34, 0.03]], { radial: 5, steps: 1 }), 0xe8e2d6));
  const r: V = [-o.hand[0], o.hand[1], o.hand[2]];
  s.bone('tool', r, 'forearm_-1');
  s.put('tool', drum([r[0], 0.06, r[2]], [r[0], 1.84, r[2]], 0.045, 0.055, 7), WOOD);
  s.both((k) => s.put('tool', limb([[r[0], 1.8, r[2], 0.06], [r[0] + k * 0.17, 1.96, r[2], 0.05], [r[0] + k * 0.14, 2.2, r[2], 0.012]], { radial: 6 }), WOOD));
  s.put('tool', crystal([r[0], 1.86, r[2]], [r[0], 2.32, r[2]], 0.13), (_, n) => (n.y > 0.4 ? 0xb98cff : n.x > 0 ? 0x6a2fd0 : 0x8f4df0), { flat: true });
  return s;
}

export function shieldguard(): Sculpt {
  const s = new Sculpt();
  const o = frame(1.08, 1.22);
  orcBody(s, o, 1.08, 1.22);
  s.bone('head', [0, 1.64, 0.06]);
  orcHead(s, [0, 1.93, 0.12], 0.28);
  const r: V = [-o.hand[0], o.hand[1], o.hand[2]];
  s.bone('tool', r, 'forearm_-1');
  mace(s, 'tool', r, 0.82, 0.2);
  // A door of a shield, on its own joint so it can stay upright.
  const l: V = [o.hand[0], o.hand[1], o.hand[2]];
  s.bone('off', l, 'forearm_1');
  const c: V = [l[0] - 0.12, l[1] + 0.2, l[2] + 0.22];
  s.put('off', block(c, [0.8, 1.42, 0.09], [0, 0.12, 0]), STEEL, { flat: true });
  s.put('off', block([c[0] + 0.006, c[1], c[2] + 0.045], [0.62, 1.24, 0.06], [0, 0.12, 0]), STEEL_DARK, { flat: true });
  s.put('off', ball([c[0] + 0.01, c[1], c[2] + 0.09], [0.14, 0.14, 0.08], [0, 0.12, 0], 8), 0xb9bec9);
  s.both((k) => [-1, 1].forEach((v) => s.put('off', ball([c[0] + k * 0.35, c[1] + v * 0.65, c[2] + 0.06 - k * 0.04], 0.035, [0, 0, 0], 6), 0xd3d7df, { ink: false })));
  return s;
}

export function chieftain(): Sculpt {
  const s = new Sculpt();
  const [k0, bulk] = [1.52, 1.18];
  const [red, redDark] = [0x74243c, 0x4c1628];
  const o = { ...frame(k0, bulk), thigh: SKIN };
  orcBody(s, o, k0, bulk, { cloth: 0x6b2a44, dark: redDark });
  cape(s, 2.3, -0.3, 0.72, 1.95, red, redDark);
  // The mantle over both shoulders, its clasp, and iron at the shoulder.
  s.put('body', limb([[-0.86, 2.06, 0.02, 0.24, 0.3], [-0.45, 2.3, 0.06, 0.24, 0.36], [0, 2.3, 0.14, 0.2, 0.36], [0.45, 2.3, 0.06, 0.24, 0.36], [0.86, 2.06, 0.02, 0.24, 0.3]], { radial: 10, steps: 2 }), (_, n) => (n.y < -0.1 ? redDark : red));
  s.put('body', ball([0, 2.2, 0.55], [0.15, 0.15, 0.08], [0, 0, 0], 10), 0xc4c8d2);
  s.both((k) => {
    for (const z of [-0.2, 0.18]) s.put(`arm_${k}`, spike([k * 0.86, 2.18, z], [k * 1.2, 2.56, z], 0.12), IVORY);
  });
  s.bone('head', [0, 2.34, 0.12]);
  orcHead(s, [0, 2.76, 0.18], 0.4);
  s.put('head', limb([[0, 2.98, 0.34, 0.17, 0.1], [0, 3.14, 0.06, 0.2, 0.1], [0, 3.0, -0.2, 0.16, 0.1]], { radial: 7 }), INK);
  s.put('head', drum([0, 3.1, 0], [0, 3.32, -0.04], 0.12, 0.1, 8), red);
  for (const [x, y, z] of [[0, 3.5, -0.62], [0.16, 3.28, -0.66], [-0.16, 3.26, -0.68], [0, 3.02, -0.72]]) s.put('head', spike([0, 3.32, -0.05], [x, y, z], 0.16, [0, 0.14, 0]), INK);
  s.put('head', hoop([-0.62, 2.9, 0.06], 0.08, 0.02, { turn: [0, 0, Math.PI / 2] }), 0xd8a83a);
  const r: V = [-o.hand[0], o.hand[1], o.hand[2]];
  s.bone('tool', r, 'forearm_-1');
  hammer(s, 'tool', r, 1.5, 0.5);
  return s;
}
