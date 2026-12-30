import { Sculpt, hew, ball, block, crystal, drum, hoop, limb, skirt, spike, type V } from './sculpt';
import { LEATHER, LEATHER_DARK, STEEL, STEEL_DARK, WOOD, arms, axe, belt, bow, cape, hammer, hood, legs, mace, quiver, sword, type Limbs } from './figures';

/** The Orc Fort's orcs, sculpted after the "Orcs" art sheet: heavy jaws, plum cloth, brown leather. */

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

/** A necklace of teeth across the chest at height `y`, `r` wide. */
const teeth = (s: Sculpt, y: number, r: number, z: number, n = 5) => {
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * 2 - 1;
    s.put('body', spike([t * r, y + t * t * r * 0.5, z - t * t * 0.09], [t * r * 1.05, y + t * t * r * 0.5 - 0.12, z + 0.05 - t * t * 0.09], 0.035, [0, 0, 0], 1, 3), IVORY);
  }
};
/** A shaggy pelt over a shoulder. */
const pelt = (s: Sculpt, k: number, x: number, y: number, size: number, color: number, dark: number) => {
  s.put(`arm_${k}`, ball([k * x, y, 0], [0.26 * size, 0.17 * size, 0.27 * size], [0, 0, -k * 0.35], 8), dark);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    s.put(`arm_${k}`, spike([k * x + Math.sin(a) * 0.17 * size, y + 0.02, Math.cos(a) * 0.19 * size], [k * (x + 0.05) + Math.sin(a) * 0.3 * size, y - 0.2 * size, Math.cos(a) * 0.31 * size], 0.09 * size, [0, 0.04, 0], 0.7, 4), i % 2 ? color : dark);
  }
};
const PAINT = 0xb8382c;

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
  // War paint, a topknot, teeth round his neck, a pelt on the bare shoulder and a hatchet across his back.
  pelt(s, -1, 0.52, 1.52, 1, 0x7a5a3c, 0x553c28);
  teeth(s, 1.34, 0.24, 0.37);
  s.both((k) => s.put('head', limb([[k * 0.07, 1.98, 0.36, 0.022], [k * 0.2, 1.78, 0.37, 0.026], [k * 0.23, 1.68, 0.33, 0.012]], { radial: 5 }), PAINT, { ink: false }));
  s.put('head', limb([[0, 2.04, -0.02, 0.09], [0, 2.18, -0.14, 0.07], [0, 2.1, -0.34, 0.075], [0, 1.86, -0.42, 0.01]], { radial: 7 }), INK).put('head', hoop([0, 2.11, -0.06], 0.085, 0.025, { turn: [0.6, 0, 0] }), LEATHER);
  s.put('body', limb([[0.34, 0.98, -0.34, 0.03], [-0.3, 1.66, -0.38, 0.03]], { radial: 6, steps: 1 }), WOOD).put('body', limb([[-0.3, 1.66, -0.38, 0.05, 0.13], [-0.48, 1.52, -0.38, 0.02, 0.2]], { radial: 6, steps: 1 }), STEEL);
  return s;
}

/** The one who beats the war drum (quests/fights.ts): broad, bare-chested, a stick in each fist, pointing on from the forearm. */
export function drummer(): Sculpt {
  const s = new Sculpt();
  const o = frame(1.02, 1.25);
  orcBody(s, o, 1.02, 1.25, { cloth: SKIN, dark: SHADE, collar: false });
  s.put('body', skirt(0.92, 0.42, 0.5, 0.55, 7, 0.1), (q) => (Math.floor(Math.atan2(q.x, q.z) * 1.9 + 9) % 2 ? PLUM : PLUM_DARK));
  strap(s, 1.02, 1.25, 1);
  strap(s, 1.02, 1.25, -1);
  s.put('body', drum([0, 1.26, 0.36], [0, 1.27, 0.45], 0.11, 0.1, 8), 0xc79a3a);
  s.both((k) => pelt(s, k, 0.56, 1.5, 0.95, 0x7a5a3c, 0x553c28));
  s.bone('head', [0, 1.56, 0.06]);
  orcHead(s, [0, 1.84, 0.1], 0.28);
  // A studded cap with horns, and a stripe of war paint down each cheek.
  s.put('head', limb([[0, 1.97, 0.07, 0.29, 0.29], [0, 2.1, 0.05, 0.25, 0.25], [0, 2.2, 0.03, 0.1, 0.1]], { radial: 10 }), STEEL_DARK);
  s.put('head', hoop([0, 1.98, 0.07], 0.29, 0.035, { turn: [0, 0, 0] }), LEATHER);
  s.both((k) => {
    s.put('head', limb([[k * 0.24, 2.05, 0.05, 0.085], [k * 0.46, 2.12, 0.05, 0.07], [k * 0.58, 2.36, 0.08, 0.01]], { radial: 7 }), IVORY);
    s.put('head', limb([[k * 0.21, 1.8, 0.37, 0.024], [k * 0.24, 1.69, 0.34, 0.012]], { radial: 5 }), PAINT, { ink: false });
    const [x, y, z] = [k * o.hand[0], o.hand[1], o.hand[2]];
    s.put(`forearm_${k}`, drum([x, y + 0.16, z - 0.02], [x * 0.9, y - 0.62, z + 0.05], 0.04, 0.035, 7), WOOD);
    s.put(`forearm_${k}`, ball([x * 0.89, y - 0.66, z + 0.05], 0.12, [0, 0, 0], 9), 0xe8dcc0);
  });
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
  // A long knife in the other hand, a bola at his belt, feathers in the hood, a horn to call the camp.
  const l: V = [o.hand[0], o.hand[1], o.hand[2]];
  s.bone('off', l, 'forearm_1');
  sword(s, 'off', l, 0.46, 0.07);
  for (const [x, y] of [[-0.3, 0.56], [-0.38, 0.62], [-0.25, 0.46]]) s.put('body', ball([x, y, 0.2], 0.075, [0, 0, 0], 8), 0x5b5f68).put('body', limb([[-0.24, 0.8, 0.2, 0.014], [x, y, 0.2, 0.014]], { radial: 4, steps: 1 }), 0xcbb78c);
  for (const [x, c] of [[0.1, PAINT], [0.2, 0xe8dcc0], [0.28, PAINT]] as const) s.put('head', spike([x, 1.9, -0.06], [x * 2.1, 2.24 - x * 0.4, -0.34], 0.055, [0, 0.03, 0], 0.3, 4), c);
  s.put('body', limb([[-0.12, 1.16, -0.27, 0.03], [0.06, 1.08, -0.33, 0.055], [0.22, 1.18, -0.32, 0.09]], { radial: 8 }), IVORY).put('body', hoop([0.2, 1.165, -0.32], 0.09, 0.02, { turn: [0, 0, 1.0] }), 0xc79a3a);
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
  // A band and braid, one tusked shoulder plate, an eye of paint and spare arrows at the hip.
  s.put('head', hoop([0, 1.93, 0.05], 0.235, 0.032), PAINT);
  s.put('head', limb([[0, 1.96, -0.16, 0.07], [0.05, 1.72, -0.28, 0.06], [0.1, 1.42, -0.3, 0.05], [0.12, 1.2, -0.3, 0.01]], { radial: 6 }), INK);
  s.put('arm_-1', ball([-0.4, 1.5, 0], [0.24, 0.17, 0.25], [0, 0, 0.4], 8), LEATHER_DARK);
  for (const z of [-0.12, 0.1]) s.put('arm_-1', spike([-0.46, 1.58, z], [-0.68, 1.82, z], 0.07, [-0.03, 0, 0], 1, 5), IVORY);
  s.both((k) => s.put('head', limb([[k * 0.12, 1.72, 0.32, 0.016], [k * 0.2, 1.6, 0.29, 0.02]], { radial: 5, steps: 1 }), PAINT, { ink: false }));
  teeth(s, 1.3, 0.15, 0.36, 3);
  for (const x of [0.2, 0.27, 0.34]) s.put('body', limb([[x, 0.92, 0.12, 0.012], [x + 0.06, 0.5, 0.2, 0.012]], { radial: 4, steps: 1 }), 0xd8c49a).put('body', spike([x, 0.88, 0.12], [x - 0.02, 1.02, 0.1], 0.03, [0, 0, 0], 0.4, 3), PAINT);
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
  // A beast's skull for a hat, with its horns; bones and feathers on the staff; stones that circle his hand.
  s.put('head', limb([[0, 2.02, -0.12, 0.25, 0.2], [0, 2.09, 0.1, 0.25, 0.18], [0, 2.02, 0.36, 0.13, 0.1]], { radial: 10 }), IVORY);
  s.both((k) => {
    s.put('head', ball([k * 0.12, 2.11, 0.25], [0.06, 0.045, 0.05], [0, 0, 0], 6), INK, { ink: false });
    s.put('head', limb([[k * 0.2, 2.1, -0.04, 0.075], [k * 0.46, 2.2, -0.08, 0.06], [k * 0.52, 2.48, 0, 0.008]], { radial: 7 }), 0xcdbb92);
    s.put('tool', limb([[r[0] + k * 0.08, 1.74, r[2], 0.012], [r[0] + k * 0.14, 1.5, r[2], 0.012]], { radial: 4, steps: 1 }), LEATHER_DARK).put('tool', spike([r[0] + k * 0.14, 1.52, r[2]], [r[0] + k * 0.17, 1.24, r[2]], 0.045, [0, 0, 0], 0.4, 4), k > 0 ? PAINT : 0xe8dcc0);
  });
  teeth(s, 1.32, 0.22, 0.44);
  // Over the beard, the amulet that keeps fire and lightning off him: a disc of bone with a violet stone, and three feathers (part-shaman-charm.webp).
  s.both((k) => s.put('body', limb([[k * 0.27, 1.6, 0.16, 0.022], [k * 0.23, 1.45, 0.45, 0.022], [0, 1.33, 0.55, 0.022]], { radial: 5 }), INK));
  s.put('body', block([0, 1.31, 0.55], [0.09, 0.09, 0.06]), 0xc98a3c, { flat: true });
  s.put('body', drum([0, 1.13, 0.5], [0, 1.13, 0.58], 0.17, 0.17, 9), IVORY, { flat: true });
  s.put('body', ball([0, 1.13, 0.58], [0.05, 0.1, 0.035], [0, 0, 0], 8), 0x8f4df0, { ink: false });
  [[-0.1, PAINT], [0, 0xe8b030], [0.1, 0x4f9a5a]].forEach(([x, color]) => s.put('body', spike([x, 1.0, 0.54], [x * 1.7, 0.76, 0.56], 0.05, [0, 0, 0], 0.4, 4), color));
  [[0.95, 1.36, 0.36], [1.12, 1.12, 0.1], [0.74, 1.5, 0.5]].forEach(([x, y, z], i) => s.bone(`bob_${i}`, [x, y, z]).put(`bob_${i}`, crystal([x, y - 0.09, z], [x, y + 0.13, z], 0.06), 0xb98cff, { flat: true }));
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
  // An iron pot of a helmet, plates on both shoulders, spikes and old scratches on the shield, a chain for a belt.
  s.put('head', limb([[0, 2.1, 0.06, 0.31, 0.3], [0, 2.26, 0.02, 0.26, 0.26], [0, 2.36, 0, 0.1, 0.1]], { radial: 10, round: 0.15 }), (_, n) => (n.y > 0.7 ? STEEL : STEEL_DARK));
  s.put('head', hoop([0, 2.1, 0.06], 0.31, 0.04), STEEL).put('head', block([0, 2.0, 0.37], [0.07, 0.26, 0.05]), STEEL);
  s.both((k) => {
    s.put('head', limb([[k * 0.27, 2.18, 0.02, 0.075], [k * 0.48, 2.24, 0.02, 0.06], [k * 0.52, 2.46, 0.08, 0.008]], { radial: 7 }), IVORY);
    for (const [x, y, q] of [[0.6, 1.62, 0.27], [0.72, 1.46, 0.23]]) s.put(`arm_${k}`, ball([k * x, y, 0], [q, q * 0.62, q * 1.1], [0, 0, -k * 0.5], 8), q > 0.25 ? STEEL : STEEL_DARK, { flat: true });
    s.put(`arm_${k}`, spike([k * 0.66, 1.72, 0], [k * 0.82, 1.98, 0], 0.07, [0, 0, 0], 1, 5), 0xb9bec9);
    for (const v of [-0.42, 0.42]) s.put('off', spike([c[0] + k * 0.22, c[1] + v, c[2] + 0.06 - k * 0.03], [c[0] + k * 0.24, c[1] + v, c[2] + 0.28 - k * 0.03], 0.06, [0, 0, 0], 1, 5), 0xb9bec9);
  });
  s.put('off', limb([[c[0] - 0.2, c[1] + 0.3, c[2] + 0.1, 0.016], [c[0] + 0.12, c[1] - 0.24, c[2] + 0.07, 0.016]], { radial: 4, steps: 1 }), PAINT, { ink: false });
  return s;
}

export const chieftain = (): Sculpt => hew(() => {
  const s = new Sculpt();
  const [k0, bulk] = [1.52, 1.26];
  const [red, redDark, fur, furDark, gold] = [0x7c2340, 0x4a1429, 0x7a5638, 0x4a3324, 0xd09c34];
  const o = { ...frame(k0, bulk), thigh: SKIN };
  orcBody(s, o, k0, bulk, { cloth: 0x6b2a44, dark: redDark, collar: false });
  // A great cloak, wide enough to frame him from the front.
  cape(s, 2.3, -0.32, 0.98, 2.05, red, redDark);
  // A bear's pelt over both shoulders, its tufts hanging all round, and the clasp that holds it.
  s.put('body', limb([[-0.96, 2.04, 0, 0.25, 0.36], [-0.5, 2.3, 0.02, 0.25, 0.44], [0, 2.32, 0.08, 0.2, 0.42], [0.5, 2.3, 0.02, 0.25, 0.44], [0.96, 2.04, 0, 0.25, 0.36]], { radial: 8, steps: 2 }), (_, n) => (n.y < 0 ? furDark : fur));
  for (let i = 0; i < 14; i++) {
    const a = ((i + 0.5) / 14) * Math.PI * 2;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    const y = 2.26 - Math.abs(x) * 0.24;
    s.put('body', spike([x * 0.98, y, 0.04 + z * 0.4], [x * 1.3, y - 0.4 - (i % 2) * 0.12, 0.04 + z * 0.64], 0.25, [x * 0.06, 0.07, z * 0.06], 0.6, 3), i % 2 ? fur : furDark);
  }
  s.put('body', ball([0, 2.08, 0.62], [0.2, 0.2, 0.08], [0, 0, 0], 8), gold).put('body', ball([0, 2.08, 0.68], [0.12, 0.12, 0.06], [0, 0, 0], 6), 0x8e2438, { ink: false });
  s.both((k) => {
    // The pelt runs on over each shoulder, and moves with the arm.
    s.put(`arm_${k}`, ball([k * 0.94, 2.08, 0], [0.5, 0.4, 0.5], [0, 0, -k * 0.5], 9), (_, n) => (n.y < 0 ? furDark : fur));
    for (let i = 0; i < 6; i++) {
      const a = (i / 5) * Math.PI;
      const [x, z] = [Math.sin(a), Math.cos(a)];
      s.put(`arm_${k}`, spike([k * (0.98 + x * 0.34), 2.06 - x * 0.1, z * 0.42], [k * (1.04 + x * 0.5), 1.62 - (i % 2) * 0.12, z * 0.56], 0.24, [k * x * 0.08, 0.07, z * 0.06], 0.6, 3), i % 2 ? fur : furDark);
    }
    // One big tusk standing out of the pelt on each side.
    s.put(`arm_${k}`, limb([[k * 1.0, 2.26, 0, 0.16], [k * 1.32, 2.5, 0, 0.13], [k * 1.42, 2.98, 0.05, 0.01]], { radial: 7 }), IVORY);
    // Iron plates on his bracers, a skull at each hip.
    const [e, h] = [o.elbow, o.hand];
    s.put(`forearm_${k}`, ball([k * (e[0] + h[0]) * 0.54, (e[1] + h[1]) / 2 + 0.03, (e[2] + h[2]) / 2 - 0.02], [0.14, 0.3, 0.26], [-0.45, 0, k * 0.1], 8), STEEL_DARK, { flat: true });
    s.put('body', ball([k * 0.52, 1.2, 0.46], [0.15, 0.16, 0.14], [0, 0, 0], 7), IVORY);
    for (const x of [-0.055, 0.055]) s.put('body', ball([k * 0.52 + x, 1.21, 0.59], 0.036, [0, 0, 0], 5), INK, { ink: false });
  });
  s.bone('head', [0, 2.34, 0.12]);
  const [hy, hz, r0] = [2.76, 0.22, 0.45];
  orcHead(s, [0, hy, hz], r0, { brow: 0x2f3d1c });
  // The crown sits on his brow; his hair is tied up through it.
  s.put('head', hoop([0, hy + r0 * 0.88, hz - 0.08], 0.4, 0.07), gold);
  for (const i of [-3, -2, -1, 0, 1, 2, 3]) {
    const a = i * 0.7;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    s.put('head', spike([x * 0.4, hy + r0 * 0.9, hz - 0.08 + z * 0.4], [x * 0.52, hy + r0 * 0.9 + (i % 2 ? 0.24 : 0.36), hz - 0.08 + z * 0.52], 0.1, [0, 0, 0], 0.6, 3), gold);
  }
  s.put('head', ball([0, hy + r0 * 0.99, hz - 0.1], [0.34, 0.16, 0.34], [0, 0, 0], 8), INK);
  s.put('head', drum([0, 3.26, 0.08], [0, 3.46, 0.03], 0.14, 0.12, 8), red);
  s.put('head', limb([[0, 3.42, 0.04, 0.13], [0, 3.56, -0.12, 0.17], [0, 3.5, -0.42, 0.19], [0, 3.2, -0.66, 0.13], [0, 2.86, -0.72, 0.01]], { radial: 6 }), INK);
  const r: V = [-o.hand[0], o.hand[1], o.hand[2]];
  s.bone('tool', r, 'forearm_-1');
  hammer(s, 'tool', r, 1.55, 0.62);
  teeth(s, 1.72, 0.36, 0.62, 5);
  return s;
});
