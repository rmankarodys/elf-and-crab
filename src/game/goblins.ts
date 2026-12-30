import * as THREE from 'three';
import { Sculpt, hew, ball, block, drum, hoop, limb, skirt, spike, type Paint, type V } from './sculpt';
import { LEATHER, LEATHER_DARK, STEEL, STEEL_DARK, arms, belt, fist, legs, type Limbs } from './figures';

/** The Flooded Hall's goblins and their gadgets, sculpted after the "Goblins" art sheet. */

const SKIN = 0x93ab3c;
const SHADE = 0x6c832a;
const MUSTARD = 0xcb962c;
const MUSTARD_DARK = 0x9a6c1c;
const COPPER = 0xb0714a;
const COPPER_DARK = 0x7a4a30;
const COPPER_LIGHT = 0xd49a6c;
const INK = 0x1b1714;
const PAINTED = 0xb0402c;

type Hat = 'cap' | 'goggles' | 'hood';

/** A goblin's head: a long sharp nose, sail ears, and something on top. */
function goblinHead(s: Sculpt, bone: string, at: V, r: number, hat: Hat): void {
  const [x, y, z] = at;
  const p = (a: number, b: number, c: number): V => [x + a * r, y + b * r, z + c * r];
  const head = limb([[...p(0, -0.6, 0.12), r * 0.5, r * 0.5], [...p(0, -0.1, 0.02), r * 0.9, r * 0.84], [...p(0, 0.45, -0.05), r * 0.9, r * 0.88], [...p(0, 0.8, -0.1), r * 0.5, r * 0.5]], { radial: 12 });
  s.put(bone, head, (_, n) => (n.y < -0.4 ? SHADE : SKIN));
  s.put(bone, limb([[...p(0, 0.2, 0.7), r * 0.2], [...p(0, 0.02, 1.2), r * 0.19], [...p(0, -0.24, 1.95), r * 0.03]], { radial: 7 }), SKIN);
  s.put(bone, limb([[...p(-0.4, -0.52, 0.62), r * 0.05], [...p(0, -0.42, 0.78), r * 0.055], [...p(0.4, -0.52, 0.62), r * 0.05]], { radial: 5 }), INK, { ink: false });
  s.both((k) => {
    if (hat !== 'hood') s.eye(bone, head, k, p(k * 0.38, 0.2, 0), [k * 0.2, 0.2, 1], r * 0.28, { lid: hat === 'cap' ? LEATHER_DARK : SHADE, slant: 0.65 });
    s.put(bone, limb([[...p(k * 0.8, 0.08, -0.05), r * 0.12, r * 0.3], [...p(k * 1.35, 0.35, -0.2), r * 0.1, r * 0.36], [...p(k * 2.1, 0.85, -0.45), 0.006]], { radial: 7 }), SKIN);
    s.put(bone, limb([[...p(k * 1.0, 0.18, 0.1), r * 0.05, r * 0.14], [...p(k * 1.7, 0.6, -0.22), 0.006]], { radial: 5 }), SHADE, { ink: false });
  });
  if (hat === 'hood') {
    s.put(bone, limb([[...p(0, 0.02, 0.36), r * 1.04, r * 1.08], [...p(0, 0.1, -0.25), r * 1.16, r * 1.18], [...p(0, 0.3, -0.85), r * 0.7, r * 0.74], [...p(0, 0.75, -1.5), r * 0.1]], { radial: 12, round: 0.05 }), (_, n) => (n.z > 0.75 ? 0x2a1c10 : n.y < -0.4 ? MUSTARD_DARK : MUSTARD));
    s.put(bone, limb([[...p(0, -0.4, 0.4), r * 0.62, r * 0.5], [...p(0, -0.3, 0.5), r * 0.6, r * 0.5]], { radial: 10, steps: 1 }), SKIN);
  } else {
    // A leather flying cap.
    s.put(bone, limb([[...p(0, 0.42, -0.06), r * 0.98, r * 0.96], [...p(0, 0.72, -0.1), r * 0.86, r * 0.84], [...p(0, 0.98, -0.12), r * 0.4, r * 0.4]], { radial: 12, round: 0.3 }), hat === 'cap' ? LEATHER : LEATHER_DARK);
    s.both((k) => s.put(bone, limb([[...p(k * 0.86, 0.4, 0), r * 0.16, r * 0.4], [...p(k * 0.8, -0.35, 0.08), r * 0.13, r * 0.28]], { radial: 7 }), LEATHER_DARK).put(bone, drum(p(k * 0.9, 0.12, 0.1), p(k * 1.1, 0.12, 0.1), r * 0.27, r * 0.24, 9), COPPER));
  }
  if (hat !== 'cap') {
    const [gy, gz] = hat === 'hood' ? [0.22, 0.86] : [0.72, 0.72];
    s.both((k) => {
      s.put(bone, drum(p(k * 0.4, gy, gz - 0.12), p(k * 0.44, gy + 0.08, gz + 0.3), r * 0.36, r * 0.38, 11), COPPER);
      s.put(bone, drum(p(k * 0.44, gy + 0.075, gz + 0.27), p(k * 0.445, gy + 0.09, gz + 0.33), r * 0.27, r * 0.27, 11), hat === 'hood' ? 0x9fd6ea : 0x3b4a5a, { ink: false });
    });
    s.put(bone, limb([[...p(-0.86, gy, gz - 0.6), r * 0.1], [...p(0, gy, gz + 0.06), r * 0.1], [...p(0.86, gy, gz - 0.6), r * 0.1]], { radial: 6 }), LEATHER_DARK);
  }
}

const frame = (o: Partial<Limbs> = {}): Limbs => ({
  hip: [0.13, 0.48, 0], knee: [0.2, 0.3, 0.05], foot: [0.24, 0, 0.02], shoulder: [0.24, 0.86, 0], elbow: [0.42, 0.7, 0], hand: [0.47, 0.5, 0.16],
  leg: [0.1, 0.075, 0.075], arm: [0.075, 0.075, 0.07], fist: 0.1, boot: [0.105, 0.25], thigh: LEATHER_DARK, shin: SKIN, shoe: LEATHER, sleeve: SKIN, forearm: SKIN, glove: SKIN, ...o,
});

function goblinBody(s: Sculpt, o: Limbs, { apron = false, sides = [-1, 1] as readonly number[], cloth = MUSTARD } = {}): void {
  legs(s, o);
  arms(s, o, sides);
  s.put('body', limb([[0, 0.5, 0, 0.18, 0.15], [0, 0.68, 0.01, 0.23, 0.19], [0, 0.88, 0, 0.23, 0.17], [0, 0.96, 0, 0.13, 0.11]], { radial: 12 }), apron ? LEATHER : cloth);
  s.put('body', skirt(0.6, 0.2, 0.36, 0.28, 6, 0.09), apron ? LEATHER : cloth);
  belt(s, 0.6, 0.215, 0.07, { color: LEATHER_DARK });
  s.both((k) => {
    s.put(`shin_${k}`, drum([k * 0.22, 0.12, 0.03], [k * 0.212, 0.24, 0.04], 0.095, 0.115, 9), LEATHER_DARK);
    if (sides.includes(k)) s.put(`forearm_${k}`, drum([k * 0.43, 0.67, 0.03], [k * 0.462, 0.55, 0.12], 0.092, 0.105, 9), LEATHER);
  });
}

const straps = (s: Sculpt, color = LEATHER) => s.both((k) => s.put('body', limb([[k * 0.18, 0.95, 0.05, 0.032, 0.02], [0, 0.78, 0.2, 0.035, 0.02], [-k * 0.18, 0.62, 0.14, 0.032, 0.02]], { radial: 5 }), color));
const scarf = (s: Sculpt) => s.put('body', skirt(1.0, 0.12, 0.84, 0.25, 6, 0.06), MUSTARD).put('body', spike([0, 0.92, 0.17], [0, 0.66, 0.25], 0.12, [0, 0, 0.03], 0.35), MUSTARD_DARK);
/** Steel knuckles: four blocks on the face of a mechanical fist. */
const knuckles = (s: Sculpt, bone: string, at: V, size: number) => {
  for (const i of [-1, 1]) for (const j of [-1, 1]) s.put(bone, block([at[0] + i * size * 0.26, at[1] + j * size * 0.26, at[2]], [size * 0.49, size * 0.49, size * 0.42]), i * j > 0 ? STEEL : 0x82879a, { flat: true });
};

/** The one with somebody else's gold (quests/fights.ts): dark clothes, a red kerchief, and a sack bigger than he is. His rotor is fixed on above it. */
export function thief(): Sculpt {
  const s = new Sculpt();
  goblinBody(s, frame({ thigh: 0x2a2734 }), { cloth: 0x39466b });
  s.put('body', skirt(1.0, 0.12, 0.82, 0.26, 6, 0.06), PAINTED).put('body', spike([0, 0.92, 0.17], [0, 0.64, 0.26], 0.12, [0, 0, 0.03], 0.35), 0x8a2c20);
  s.bone('head', [0, 0.94, 0.03]);
  goblinHead(s, 'head', [0, 1.18, 0.05], 0.225, 'cap');
  // A dark cloth tied over his cap, its ends flying.
  s.put('head', limb([[0, 1.3, 0.03, 0.232, 0.228], [0, 1.37, 0.02, 0.21, 0.206], [0, 1.43, 0.01, 0.1, 0.1]], { radial: 12, round: 0.3 }), 0x2a2734);
  for (const k of [-1, 1]) s.put('head', spike([0.03 * k, 1.3, -0.19], [0.13 * k, 1.16, -0.44], 0.055, [0, 0.03, 0], 0.35, 4), 0x2a2734);
  // The sack, patched, tied, with coins showing at the neck, and its rope over his shoulders.
  s.put('body', limb([[0, 0.5, -0.4, 0.2, 0.18], [0, 0.72, -0.46, 0.38, 0.32], [0, 1.0, -0.44, 0.34, 0.29], [0, 1.22, -0.4, 0.13, 0.12]], { radial: 12 }), (_, n) => (n.y < -0.4 ? 0x86683c : 0xb08a52));
  s.put('body', hoop([0, 1.22, -0.4], 0.13, 0.03), LEATHER_DARK).put('body', limb([[0, 1.22, -0.4, 0.11, 0.1], [0, 1.36, -0.4, 0.2, 0.18]], { radial: 9 }), 0xb08a52);
  for (const [x, z] of [[-0.08, -0.36], [0.07, -0.42], [0, -0.32]]) s.put('body', drum([x, 1.36, z], [x + 0.02, 1.385, z + 0.02], 0.075, 0.075, 9), 0xffd34d, { flat: true });
  s.put('body', block([0.2, 0.74, -0.73], [0.17, 0.17, 0.05], [0, -0.35, 0.3]), 0xc9a46a, { flat: true });
  s.both((k) => s.put('body', limb([[k * 0.2, 0.68, 0.14, 0.028], [k * 0.19, 0.95, 0.08, 0.028], [k * 0.16, 0.97, -0.16, 0.028]], { radial: 5 }), LEATHER));
  // The pole his rotor turns on.
  s.put('body', drum([0, 0.9, -0.2], [0, 1.78, -0.2], 0.03, 0.026, 7), STEEL_DARK);
  return s;
}

/** The one who'll race you (quests/flood.ts): red shirt, a white bib with a stripe, his goggles pushed up. */
export function racer(): Sculpt {
  const s = new Sculpt();
  goblinBody(s, frame({ thigh: 0x3a3a44, shoe: 0xe8dcc0 }), { cloth: 0xc0482c });
  s.put('body', block([0, 0.8, 0.185], [0.26, 0.22, 0.04], [-0.12, 0, 0]), 0xf3e8cc, { flat: true }).put('body', block([0, 0.8, 0.21], [0.05, 0.15, 0.03], [-0.12, 0, 0]), INK, { flat: true, ink: false });
  s.bone('head', [0, 0.94, 0.03]);
  goblinHead(s, 'head', [0, 1.18, 0.05], 0.225, 'goggles');
  s.both((k) => s.put('head', spike([k * 0.04, 1.4, -0.02], [k * 0.1, 1.66, -0.2], 0.05, [0, 0.03, 0], 0.4, 4), k > 0 ? 0xc0482c : 0xffd34d));
  return s;
}

export function brawler(): Sculpt {
  const s = new Sculpt();
  goblinBody(s, frame());
  straps(s);
  s.bone('head', [0, 0.94, 0.03]);
  goblinHead(s, 'head', [0, 1.18, 0.05], 0.225, 'cap');
  // The fist that's bigger than he is.
  const F = 'forearm_-1';
  s.put(F, block([-0.55, 0.5, 0.26], [0.44, 0.42, 0.42]), COPPER, { flat: true });
  s.put(F, block([-0.55, 0.5, 0.06], [0.32, 0.32, 0.14]), COPPER_DARK, { flat: true });
  s.put(F, hoop([-0.55, 0.5, 0.42], 0.27, 0.035, { turn: [Math.PI / 2, 0, 0] }), COPPER_DARK);
  knuckles(s, F, [-0.55, 0.5, 0.54], 0.4);
  s.put(F, drum([-0.76, 0.52, 0.24], [-0.84, 0.52, 0.24], 0.13, 0.11, 10), COPPER_LIGHT).put(F, block([-0.55, 0.74, 0.2], [0.18, 0.1, 0.24]), STEEL_DARK, { flat: true });
  // Its exhaust and gauge, pipes to a tank on his back, one shoulder plate and a rag round his neck.
  s.put(F, drum([-0.66, 0.72, 0.1], [-0.72, 1.0, 0.02], 0.05, 0.065, 8), STEEL_DARK).put(F, spike([-0.72, 0.98, 0.02], [-0.76, 1.2, -0.02], 0.055, [0.02, 0, 0], 1, 5), 0xff9a3c);
  s.put(F, drum([-0.55, 0.62, 0.46], [-0.55, 0.635, 0.5], 0.07, 0.07, 9), 0xf3e8cc);
  s.put('body', drum([0, 0.56, -0.26], [0, 0.92, -0.26], 0.13, 0.13, 10), COPPER).put('body', ball([0, 0.93, -0.26], [0.13, 0.08, 0.13], [0, 0, 0], 8), COPPER_LIGHT);
  s.put('body', limb([[-0.08, 0.9, -0.28, 0.03], [-0.28, 1.0, -0.26, 0.03], [-0.36, 0.84, -0.1, 0.03]], { radial: 6 }), STEEL_DARK);
  s.put('arm_1', ball([0.27, 0.89, 0], [0.15, 0.11, 0.15], [0, 0, -0.4], 8), COPPER, { flat: true });
  scarf(s);
  return s;
}

export function riveter(): Sculpt {
  const s = new Sculpt();
  goblinBody(s, frame({ hand: [0.36, 0.58, 0.3], glove: LEATHER }));
  scarf(s);
  s.bone('head', [0, 0.94, 0.03]);
  goblinHead(s, 'head', [0, 1.18, 0.05], 0.22, 'goggles');
  s.both((k) => s.put('body', drum([k * 0.11, 0.5, -0.27], [k * 0.11, 0.98, -0.27], 0.105, 0.105, 9), COPPER).put('body', drum([k * 0.11, 0.98, -0.27], [k * 0.11, 1.08, -0.27], 0.06, 0.05, 8), STEEL_DARK));
  // The cannon, slung at the hip in both hands, on a joint of its own to kick.
  s.bone('gun', [0.06, 0.6, 0.2]);
  s.put('gun', drum([0.06, 0.64, 0.12], [0.06, 0.66, 0.6], 0.13, 0.13, 10), STEEL_DARK);
  s.put('gun', drum([0.06, 0.66, 0.56], [0.06, 0.68, 0.92], 0.17, 0.2, 12), COPPER).put('gun', hoop([0.06, 0.68, 0.92], 0.18, 0.035, { turn: [Math.PI / 2, 0, 0] }), COPPER_LIGHT);
  s.put('gun', drum([0.06, 0.68, 0.9], [0.06, 0.68, 0.935], 0.155, 0.155, 12), INK, { ink: false });
  s.put('gun', hoop([0.06, 0.645, 0.3], 0.135, 0.03, { turn: [Math.PI / 2, 0, 0] }), COPPER).put('gun', block([0.06, 0.5, 0.36], [0.14, 0.14, 0.2]), COPPER_DARK, { flat: true });
  s.put('gun', limb([[0.18, 0.52, 0.42, 0.022], [0.28, 0.42, 0.42, 0.022], [0.38, 0.42, 0.42, 0.04]], { radial: 6, steps: 1 }), STEEL);
  // A drum of rivets, a sight, a belt feeding in from his back, and a lamp on his cap.
  s.put('gun', drum([-0.1, 0.52, 0.34], [-0.1, 0.52, 0.52], 0.13, 0.13, 10), COPPER_LIGHT).put('gun', limb([[0.06, 0.84, 0.3, 0.02], [0.06, 0.9, 0.34, 0.03]], { radial: 5, steps: 1 }), STEEL);
  for (const t of [0, 0.33, 0.66, 1]) s.put('body', drum([-0.2 - Math.sin(t * 3) * 0.1, 0.5 + t * 0.32, 0.2 - t * 0.36], [-0.25 - Math.sin(t * 3) * 0.1, 0.52 + t * 0.32, 0.23 - t * 0.36], 0.04, 0.03, 6), COPPER_LIGHT);
  s.put('head', drum([0, 1.42, 0.12], [0, 1.44, 0.24], 0.06, 0.08, 9), COPPER).put('head', drum([0, 1.44, 0.235], [0, 1.443, 0.25], 0.06, 0.06, 9), 0xffe9a0, { ink: false });
  return s;
}

export function lobber(): Sculpt {
  const s = new Sculpt();
  const o = frame();
  goblinBody(s, o, { sides: [1] });
  // The right arm holds the bomb up over the shoulder.
  s.bone('arm_-1', [-0.24, 0.86, 0]).bone('forearm_-1', [-0.46, 0.84, 0.02], 'arm_-1');
  s.put('arm_-1', limb([[-0.24, 0.86, 0, 0.075], [-0.46, 0.84, 0.02, 0.075]], { radial: 7 }), SKIN);
  s.put('forearm_-1', limb([[-0.46, 0.84, 0.02, 0.075], [-0.52, 1.04, 0.05, 0.07]], { radial: 7 }), SKIN).put('forearm_-1', drum([-0.475, 0.88, 0.025], [-0.505, 0.99, 0.04], 0.1, 0.095, 9), LEATHER);
  fist(s, 'forearm_-1', [-0.53, 1.09, 0.05], 0.1, -1, SKIN);
  straps(s);
  s.put('body', skirt(1.0, 0.13, 0.76, 0.3, 7, 0.09), MUSTARD_DARK).put('body', block([0.2, 0.5, 0.15], [0.14, 0.13, 0.1], [0, 0.5, 0]), LEATHER, { flat: true });
  s.bone('head', [0, 0.94, 0.03]);
  goblinHead(s, 'head', [0, 1.18, 0.05], 0.22, 'hood');
  s.bone('tool', [-0.53, 1.18, 0.05], 'forearm_-1');
  s.put('tool', ball([-0.55, 1.4, 0.05], 0.26, [0, 0, 0], 14), 0x33323c);
  s.put('tool', drum([-0.58, 1.62, 0.02], [-0.6, 1.73, 0], 0.095, 0.085, 9), COPPER).put('tool', limb([[-0.6, 1.72, 0, 0.018], [-0.55, 1.82, 0.02, 0.018], [-0.47, 1.83, 0.02, 0.014]], { radial: 5 }), 0xd8c49a).put('tool', ball([-0.46, 1.83, 0.02], 0.04, [0, 0, 0], 6), 0xffb03a, { ink: false });
  // Its clock face, ticking toward you.
  s.put('tool', drum([-0.54, 1.41, 0.26], [-0.54, 1.41, 0.325], 0.135, 0.13, 12), COPPER).put('tool', drum([-0.54, 1.41, 0.32], [-0.54, 1.41, 0.335], 0.1, 0.1, 12), 0xf3e8cc, { ink: false });
  s.put('tool', limb([[-0.54, 1.41, 0.345, 0.012], [-0.54, 1.48, 0.345, 0.012]], { radial: 4, steps: 1 }), INK, { ink: false }).put('tool', limb([[-0.54, 1.41, 0.345, 0.012], [-0.495, 1.43, 0.345, 0.012]], { radial: 4, steps: 1 }), 0xb02a20, { ink: false });
  // A basket of more of the same on his back, two at his belt, fuses sticking out; singed gloves.
  s.put('body', drum([0, 0.5, -0.28], [0, 0.88, -0.32], 0.17, 0.23, 9), LEATHER_DARK, { flat: true }).put('body', hoop([0, 0.88, -0.32], 0.23, 0.03), LEATHER);
  for (const [x, y, z, q] of [[-0.1, 0.96, -0.36, 0.12], [0.11, 0.97, -0.3, 0.13], [0, 1.06, -0.42, 0.11]]) s.put('body', ball([x, y, z], q, [0, 0, 0], 9), 0x33323c).put('body', limb([[x, y + q, z, 0.012], [x + 0.04, y + q + 0.1, z, 0.012]], { radial: 4, steps: 1 }), 0xd8c49a);
  for (const x of [-0.18, 0.05]) s.put('body', ball([x, 0.5, 0.22], 0.07, [0, 0, 0], 8), 0x33323c).put('body', drum([x, 0.56, 0.22], [x, 0.6, 0.22], 0.03, 0.03, 6), COPPER);
  return s;
}

export function tinkerer(): Sculpt {
  const s = new Sculpt();
  const o = frame({ glove: LEATHER_DARK });
  goblinBody(s, o, { apron: true });
  scarf(s);
  s.put('body', block([0, 0.48, 0.25], [0.16, 0.12, 0.03], [-0.25, 0, 0]), LEATHER_DARK, { flat: true });
  s.bone('head', [0, 0.96, 0.03]);
  goblinHead(s, 'head', [0, 1.2, 0.06], 0.23, 'goggles');
  // The boiler on his back, puffing.
  const boiler = ball([0, 0.92, -0.42], [0.42, 0.42, 0.34], [0, 0, 0], 14);
  s.put('body', boiler, (q, n) => (n.y > 0.7 ? COPPER_LIGHT : Math.abs(q.y - 0.92) < 0.05 ? COPPER_DARK : COPPER));
  s.both((k) => s.put('body', drum([k * 0.36, 0.92, -0.42], [k * 0.46, 0.92, -0.42], 0.17, 0.14, 10), COPPER_LIGHT));
  s.put('body', limb([[0.18, 1.22, -0.46, 0.085], [0.22, 1.5, -0.5, 0.085], [0.24, 1.62, -0.48, 0.09], [0.32, 1.7, -0.42, 0.095]], { radial: 9 }), COPPER_DARK).put('body', hoop([0.21, 1.42, -0.49], 0.09, 0.03), COPPER_LIGHT);
  s.put('body', drum([-0.16, 1.28, -0.42], [-0.16, 1.4, -0.42], 0.06, 0.05, 8), STEEL);
  const r: V = [-0.47, 0.5, 0.18];
  s.bone('tool', r, 'forearm_-1');
  s.put('tool', limb([[-0.47, 0.36, 0.1, 0.045, 0.03], [-0.47, 0.98, 0.46, 0.05, 0.03]], { radial: 6, steps: 1 }), STEEL);
  s.both((k) => s.put('tool', limb([[-0.47, 0.96, 0.44, 0.08, 0.04], [-0.47 + k * 0.13, 1.08, 0.52, 0.055, 0.04], [-0.47 + k * 0.08, 1.21, 0.6, 0.035, 0.03]], { radial: 6 }), 0xb4b9c6));
  // Its gauge, its firebox door glowing, pipes over his shoulders, plates on both arms and a heavy glove.
  s.put('body', drum([0, 1.02, -0.74], [0, 1.03, -0.79], 0.12, 0.12, 10), COPPER_DARK).put('body', drum([0, 1.03, -0.785], [0, 1.033, -0.8], 0.09, 0.09, 10), 0xf3e8cc, { ink: false });
  s.put('body', block([0, 0.74, -0.73], [0.24, 0.16, 0.05], [0.35, 0, 0]), 0xff8a2c, { flat: true });
  for (const x of [-0.07, 0, 0.07]) s.put('body', block([x, 0.74, -0.76], [0.025, 0.17, 0.04], [0.35, 0, 0]), STEEL_DARK, { flat: true });
  s.both((k) => {
    s.put('body', limb([[k * 0.22, 1.16, -0.34, 0.045], [k * 0.27, 1.16, -0.08, 0.045], [k * 0.2, 0.92, 0.14, 0.04], [k * 0.12, 0.72, 0.2, 0.04]], { radial: 7 }), COPPER_LIGHT);
    s.put(`arm_${k}`, ball([k * 0.28, 0.9, 0], [0.16, 0.12, 0.16], [0, 0, -k * 0.4], 8), COPPER_DARK, { flat: true });
  });
  s.put('body', drum([-0.26, 1.2, -0.5], [-0.3, 1.46, -0.54], 0.055, 0.06, 8), STEEL_DARK).put('forearm_1', ball([0.47, 0.5, 0.16], [0.14, 0.14, 0.14], [0, 0, 0], 8), LEATHER_DARK);
  return s;
}

export function rotor(): Sculpt {
  const s = new Sculpt();
  goblinBody(s, frame({ knee: [0.16, 0.27, 0.1], foot: [0.17, 0, -0.08] }));
  straps(s);
  s.bone('head', [0, 0.94, 0.03]);
  goblinHead(s, 'head', [0, 1.16, 0.06], 0.215, 'goggles');
  s.put('body', drum([-0.24, 0.78, -0.26], [0.24, 0.78, -0.26], 0.19, 0.19, 12), COPPER);
  s.both((k) => s.put('body', hoop([k * 0.15, 0.78, -0.26], 0.195, 0.028, { turn: [0, 0, Math.PI / 2] }), COPPER_DARK).put('body', drum([k * 0.24, 0.78, -0.26], [k * 0.29, 0.78, -0.26], 0.1, 0.08, 10), COPPER_LIGHT));
  s.put('body', drum([0, 0.94, -0.26], [0, 1.6, -0.22], 0.04, 0.035, 7), STEEL_DARK);
  s.bone('spin', [0, 1.62, -0.22]);
  s.put('spin', drum([0, 1.56, -0.22], [0, 1.68, -0.22], 0.08, 0.06, 9), COPPER);
  s.both((k) => s.put('spin', limb([[k * 0.05, 1.63, -0.22, 0.03, 0.05], [k * 0.4, 1.64, -0.22, 0.022, 0.1], [k * 0.86, 1.65, -0.22, 0.012, 0.05]], { radial: 7 }), 0x8a5b3c));
  // Stub wings and a tail fin of canvas, a bomb slung underneath and a scarf in the wind.
  s.both((k) => {
    s.put('body', limb([[k * 0.24, 0.82, -0.3, 0.05, 0.02], [k * 0.5, 0.92, -0.36, 0.13, 0.018], [k * 0.78, 1.0, -0.46, 0.07, 0.012]], { radial: 6 }), MUSTARD);
    s.put('body', limb([[k * 0.22, 0.82, -0.2, 0.016], [k * 0.78, 1.0, -0.4, 0.014]], { radial: 5, steps: 1 }), LEATHER_DARK);
  });
  s.put('body', limb([[0, 0.76, -0.42, 0.03, 0.05], [0, 0.78, -0.82, 0.025, 0.04]], { radial: 6, steps: 1 }), STEEL_DARK).put('body', spike([0, 0.8, -0.68], [0, 1.1, -0.98], 0.13, [0, 0, 0], 0.2, 4), MUSTARD_DARK);
  s.put('body', ball([0, 0.46, -0.2], [0.11, 0.11, 0.16], [0, 0, 0], 9), 0x33323c).put('body', spike([0, 0.46, -0.32], [0, 0.46, -0.48], 0.1, [0, 0, 0], 0.3, 4), PAINTED);
  s.put('body', limb([[0, 0.96, -0.06, 0.12, 0.1], [0, 1.0, -0.06, 0.12, 0.1]], { radial: 9, steps: 1 }), 0xb0402c).put('body', spike([0.06, 0.98, -0.12], [0.24, 1.04, -0.56], 0.08, [0, 0.08, 0], 0.3, 4), 0xb0402c);
  return s;
}

/** A plated box with its corners cut off, `w` × `d` (half sizes) at `y1` widening to the other pair at `y2`. */
function hull(at: V, y1: number, [w1, d1]: readonly [number, number], y2: number, [w2, d2]: readonly [number, number], cut: number): THREE.BufferGeometry {
  const ring = (y: number, w: number, d: number) => [[w, d - cut], [w - cut, d], [cut - w, d], [-w, d - cut], [-w, cut - d], [cut - w, -d], [w - cut, -d], [w, cut - d]].map(([x, z]) => new THREE.Vector3(at[0] + x, at[1] + y, at[2] + z));
  const [a, b] = [ring(y1, w1, d1), ring(y2, w2, d2)];
  const pos: number[] = [];
  const tri = (...v: THREE.Vector3[]) => v.forEach((q) => pos.push(q.x, q.y, q.z));
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8;
    tri(a[i], b[i], a[j]);
    tri(a[j], b[i], b[j]);
    if (i > 0 && i < 7) {
      tri(b[0], b[j], b[i]);
      tri(a[0], a[i], a[j]);
    }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}

export const scrapboss = (): Sculpt => hew(() => {
  const s = new Sculpt();
  const steps: Limbs = {
    hip: [0.46, 1.02, 0], knee: [0.58, 0.68, 0.06], foot: [0.62, 0, 0.04], shoulder: [1.12, 2.14, 0], elbow: [1.52, 1.7, 0.02], hand: [1.56, 1.2, 0.3],
    leg: [0.22, 0.2, 0.17], arm: [0.18, 0.2, 0.17], fist: 0.01, boot: [0.1, 0.1], thigh: LEATHER_DARK, shin: STEEL_DARK, shoe: STEEL_DARK, sleeve: STEEL_DARK, forearm: STEEL_DARK, glove: STEEL_DARK,
  };
  legs(s, steps);
  arms(s, steps);
  const copper: Paint = (_, n) => (n.y > 0.5 ? COPPER_LIGHT : n.y < -0.4 ? COPPER_DARK : Math.abs(n.x) > 0.4 && n.z > 0.3 ? COPPER_LIGHT : Math.abs(n.x) > 0.7 ? 0x99603e : COPPER);
  // The body: a square boiler, wider at the top, banded with darker iron.
  s.put('body', hull([0, 0, 0], 1.24, [0.88, 0.66], 2.42, [1.06, 0.82], 0.24), copper, { flat: true });
  s.put('body', hull([0, 0, 0], 0.92, [0.5, 0.42], 1.3, [0.68, 0.5], 0.16), COPPER_DARK, { flat: true });
  s.put('body', hull([0, 0, 0], 1.22, [0.95, 0.72], 1.38, [0.97, 0.74], 0.26), COPPER_DARK, { flat: true });
  s.put('body', hull([0, 0, 0], 2.34, [1.12, 0.88], 2.52, [1.12, 0.88], 0.28), COPPER_DARK, { flat: true });
  // The hatch he sits in.
  s.put('body', hoop([0, 2.55, 0.02], 0.62, 0.09, { squash: 0.95 }), STEEL_DARK).put('body', drum([0, 2.5, 0.02], [0, 2.54, 0.02], 0.58, 0.58, 14), INK, { ink: false });
  // The furnace: a big round window full of fire, bolted on, with a grate under it.
  s.put('body', drum([0, 1.96, 0.66], [0, 1.99, 0.94], 0.46, 0.42, 16), COPPER_LIGHT).put('body', drum([0, 1.99, 0.9], [0, 1.995, 0.97], 0.35, 0.33, 16), COPPER_DARK, { ink: false });
  s.put('body', drum([0, 1.99, 0.93], [0, 1.996, 0.99], 0.29, 0.28, 16), 0xff8a1e, { ink: false }).put('body', ball([0, 1.95, 0.97], [0.18, 0.17, 0.05], [0, 0, 0], 10), 0xffd24a, { ink: false });
  s.put('body', limb([[-0.17, 2.1, 1.0, 0.03], [-0.05, 2.17, 1.0, 0.04]], { radial: 5, steps: 1 }), 0xfff6d8, { ink: false });
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    s.put('body', ball([Math.sin(a) * 0.4, 1.98 + Math.cos(a) * 0.4, 0.92], 0.05, [0, 0, 0], 5), STEEL_DARK, { ink: false });
  }
  s.put('body', block([0, 1.46, 0.75], [0.8, 0.22, 0.1], [-0.12, 0, 0]), INK, { flat: true });
  for (const i of [-2, -1, 0, 1, 2]) s.put('body', block([i * 0.16, 1.46, 0.79], [0.06, 0.24, 0.08], [-0.12, 0, 0]), STEEL, { ink: false, flat: true });
  // Rivets along the bands.
  for (const [y, w, z] of [[2.43, 0.82, 0.88], [1.3, 0.66, 0.735]]) for (const x of [-1, 0, 1]) s.put('body', ball([x * w, y, z], 0.045, [0, 0, 0], 5), COPPER_LIGHT, { ink: false });
  s.both((k) => {
    // Chimneys, each with its own flame.
    s.put('body', drum([k * 0.62, 2.3, -0.8], [k * 0.7, 3.14, -0.9], 0.15, 0.17, 9), STEEL_DARK).put('body', hoop([k * 0.7, 3.12, -0.9], 0.18, 0.055), COPPER);
    const i = k > 0 ? 1 : 0;
    s.bone(`bob_${i}`, [k * 0.7, 3.1, -0.9]);
    s.put(`bob_${i}`, limb([[k * 0.7, 3.1, -0.9, 0.14], [k * 0.74, 3.3, -0.92, 0.13], [k * 0.68, 3.5, -0.98, 0.07], [k * 0.74, 3.7, -1.04, 0.006]], { radial: 5 }), (q) => (q.y < 3.28 ? 0xffc83a : 0xff7a1c));
    // Round shoulders with a cap, one iron spike on each.
    s.put(`arm_${k}`, ball([k * 1.18, 2.18, 0], [0.4, 0.42, 0.42], [0, 0, 0], 10), copper).put(`arm_${k}`, drum([k * 1.46, 2.16, 0], [k * 1.6, 2.14, 0], 0.24, 0.18, 10), COPPER_DARK);
    s.put(`arm_${k}`, spike([k * 1.22, 2.5, 0], [k * 1.42, 3.0, 0], 0.15, [0, 0, 0], 1, 6), STEEL);
    s.put(`forearm_${k}`, ball([k * 1.52, 1.7, 0.02], 0.26, [0, 0, 0], 8), COPPER_DARK);
    // The rod each fist slides on (monsterVisual.ts, 'pistons').
    s.put(`forearm_${k}`, drum([k * 1.52, 1.72, 0], [k * 1.52, 1.72, -0.62], 0.13, 0.13, 6), STEEL, { flat: true }).put(`forearm_${k}`, drum([k * 1.52, 1.72, -0.58], [k * 1.52, 1.72, -0.7], 0.19, 0.19, 6), COPPER_DARK, { flat: true });
    // Fists like anvils: a copper sleeve with steel knuckles.
    s.put(`forearm_${k}`, hull([k * 1.6, 0, 0.28], 0.74, [0.44, 0.44], 1.52, [0.4, 0.38], 0.12), copper, { flat: true });
    s.put(`forearm_${k}`, hull([k * 1.6, 0, 0.28], 1.4, [0.46, 0.44], 1.54, [0.46, 0.44], 0.14), COPPER_DARK, { flat: true });
    knuckles(s, `forearm_${k}`, [k * 1.6, 1.08, 0.82], 0.76);
    s.put(`shin_${k}`, ball([k * 0.58, 0.7, 0.08], 0.26, [0, 0, 0], 8), COPPER);
    s.put(`shin_${k}`, hull([k * 0.64, 0, 0.14], 0, [0.36, 0.5], 0.4, [0.24, 0.3], 0.1), copper, { flat: true });
    s.put(`shin_${k}`, hull([k * 0.64, 0, 0.14], 0, [0.38, 0.52], 0.1, [0.37, 0.51], 0.1), COPPER_DARK, { flat: true });
  });
  // Behind: a pressure tank with a red valve.
  s.put('body', drum([-0.4, 1.78, -0.92], [0.4, 1.78, -0.92], 0.3, 0.3, 12), copper, { flat: true });
  for (const x of [-0.42, 0.42]) s.put('body', ball([x, 1.78, -0.92], [0.12, 0.3, 0.3], [0, 0, 0], 8), COPPER_DARK);
  s.put('body', hoop([0, 1.8, -1.28], 0.18, 0.045, { turn: [Math.PI / 2, 0, 0] }), PAINTED);
  // The boss himself, standing in the hatch and holding on to the rim.
  s.bone('head', [0, 2.5, 0.1]);
  goblinHead(s, 'head', [0, 2.96, 0.18], 0.4, 'goggles');
  s.put('head', limb([[0, 2.42, 0.06, 0.32, 0.26], [0, 2.7, 0.12, 0.24, 0.2]], { radial: 9, steps: 1 }), MUSTARD);
  s.both((k) => fist(s, 'body', [k * 0.5, 2.68, 0.54], 0.14, k, SKIN));
  // A saw on the left fist.
  s.put('forearm_1', drum([2.02, 1.12, 0.36], [2.14, 1.12, 0.36], 0.24, 0.2, 8), COPPER_DARK, { flat: true });
  s.bone('saw', [2.165, 1.12, 0.36], 'forearm_1').put('saw', drum([2.13, 1.12, 0.36], [2.2, 1.12, 0.36], 0.52, 0.52, 14), STEEL, { flat: true });
  s.put('saw', drum([2.19, 1.12, 0.36], [2.25, 1.12, 0.36], 0.16, 0.13, 8), COPPER);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    s.put('saw', spike([2.165, 1.12 + Math.sin(a) * 0.46, 0.36 + Math.cos(a) * 0.46], [2.165, 1.12 + Math.sin(a + 0.24) * 0.74, 0.36 + Math.cos(a + 0.24) * 0.74], 0.14, [0, 0, 0], 0.35, 3), 0xc9ced8);
  }
  return s;
});
