import type { HeroClass } from '../game/heroes';
import { ball as hewnBall, limb, smooth, spike, type Paint, type Sculpt, type V } from '../game/sculpt';
import { beard } from './heroLooks';
import type { Geared } from './heroGear';
import { lock, plate, shell } from './shapes';

/**
 * Heads without their hats, helmets or goggles, for those whose own look is never without (linen.ts). The Knight's and the Barbarian's
 * are in their own files; the Elf's is a piece of its own (`plainElf` in archerPortrait.ts). Faces stay as they are (archerPortrait.ts).
 */

/** Noses, ears and heads of hair stay round. */
const ball: typeof hewnBall = (...a) => smooth(() => hewnBall(...a));
const GNOMES = 0xfbb68c;
const M = { grey: 0xc3c7d8, skin: 0xf4c69c, white: 0xf0f1f8 };

/** Hair, eyebrows, moustache and beard. */
function mageHead(s: Sculpt): void {
  // ── His head. Hair to the shoulders, eyebrows like wings, a moustache and a beard in locks down to the belt.
  s.put('head', shell([[1.93, 0.13, 0.14, -0.01], [1.84, 0.136, 0.146, -0.02], [1.74, 0.134, 0.15, -0.03], [1.62, 0.125, 0.15, -0.04]], 1.75, 2 * Math.PI - 1.75, 8, 0.02), M.grey);
  for (const [a, y, c, w] of [[Math.PI, 1.38, M.white, 0.062], [2.62, 1.41, M.grey, 0.058], [-2.62, 1.41, M.grey, 0.058], [2.12, 1.45, M.white, 0.05], [-2.12, 1.45, M.white, 0.05]] as const) {
    const at = (r: number, h: number): V => [Math.sin(a) * r, h, -0.03 + Math.cos(a) * r];
    s.put('head', lock([[...at(0.13, 1.93), w * 0.7, 0.012], [...at(0.158, 1.78), w, 0.026], [...at(0.166, 1.62), w * 1.05, 0.03], [...at(0.205, 1.52), w * 0.8, 0.024], [...at(0.19, y), 0.004, 0.004]], [Math.sin(a), 0, Math.cos(a)]), c);
  }
  const front = headTop();
  s.both((k) => {
    // Beside the face, from under the hat.
    s.put('head', lock([[k * 0.122, 1.925, 0.05, 0.028, 0.012], [k * 0.138, 1.82, 0.045, 0.034, 0.018], [k * 0.146, 1.69, 0.04, 0.036, 0.022], [k * 0.165, 1.56, 0.075, 0.03, 0.018], [k * 0.14, 1.44, 0.1, 0.003, 0.003]], [k, 0, 0.6]), M.white);
    s.put('head', plate((k > 0 ? [[1.83, -0.012], [1.8, 0.022], [1.745, 0.016], [1.735, -0.008], [1.79, -0.032]] : [[1.79, -0.032], [1.735, -0.008], [1.745, 0.016], [1.8, 0.022], [1.83, -0.012]]).map(([y, z]): V => [k * 0.15, y, z]), 0.03), M.skin);
    // Eyebrows.
    s.put('head', lock([[k * 0.016, 1.826, front(0.014, 186) + 0.004, 0.008, 0.008], [k * 0.05, 1.846, front(0.05, 196) + 0.004, 0.013, 0.013], [k * 0.096, 1.838, front(0.096, 190) + 0.01, 0.011, 0.012], [k * 0.146, 1.806, 0.1, 0.002, 0.002]], [k * 0.3, 0.1, 1]), M.white);
    // Moustache: two sweeps, turned up at the ends.
    s.put('head', lock([[k * 0.004, 1.727, 0.168, 0.012, 0.012], [k * 0.04, 1.716, 0.166, 0.021, 0.018], [k * 0.088, 1.676, 0.146, 0.018, 0.016], [k * 0.126, 1.655, 0.12, 0.011, 0.01], [k * 0.158, 1.684, 0.1, 0.002, 0.002]], [k * 0.4, 0.2, 1]), M.white);
  });
  const beard = (x: number, x1: number, y0: number, y1: number, w: number, z: number, c: number, lift = 0) => s.put('head', lock([[x, y0, z, w * 0.62, 0.014], [x * 1.06, y0 - (y0 - y1) * 0.25, z + 0.036 + lift, w, 0.024], [(x + x1) / 2, y0 - (y0 - y1) * 0.6, z + 0.062 + lift, w * 0.86, 0.024], [x1, y1, z + 0.062 + lift, 0.004, 0.004]], [x * 3, 0.1, 1]), c);
  beard(0.106, 0.07, 1.72, 1.47, 0.04, 0.066, M.grey); beard(-0.106, -0.07, 1.72, 1.45, 0.04, 0.066, M.grey);
  beard(0.07, 0.055, 1.69, 1.36, 0.046, 0.1, M.white); beard(-0.07, -0.05, 1.69, 1.38, 0.046, 0.1, M.white);
  beard(0.034, 0.03, 1.672, 1.24, 0.04, 0.122, M.grey, 0.004); beard(-0.034, -0.026, 1.672, 1.27, 0.04, 0.122, M.grey, 0.004);
  beard(0, 0.004, 1.668, 1.17, 0.046, 0.134, M.white, 0.012);
}
/** How far out his brow is (m) at a given x (m) and height (mm on the joint). */
function headTop() { return (x: number, y: number) => 0.139 + (y > 175 ? 0.008 : 0.0) - Math.max(0, Math.abs(x) - 0.04) ** 1.6 * 1.6; }

export const HEADS: Record<Exclude<HeroClass, Geared>, (s: Sculpt) => void> = {
  mage(s) {
    mageHead(s);
    // Under the hat: a high forehead, white hair combed back over the crown.
    s.put('head', shell([[1.968, 0.004, 0.004, -0.03], [1.96, 0.066, 0.07, -0.026], [1.935, 0.112, 0.112, -0.02], [1.89, 0.134, 0.132, -0.016]], 0.95, 2 * Math.PI - 0.95, 10, 0.016), 0xc3c7d8);
    for (const [x, z, c] of [[-0.1, 0.05, 0xc3c7d8], [0.1, 0.05, 0xc3c7d8], [-0.055, 0.075, 0xf0f1f8], [0.055, 0.075, 0xf0f1f8], [0, 0.082, 0xc3c7d8]] as const) s.put('head', lock([[x * 0.95, 1.94 - Math.abs(x) * 0.45, z, 0.022, 0.01], [x * 1.12, 1.982 - Math.abs(x) * 0.5, z - 0.075, 0.034, 0.018], [x * 1.25, 1.945 - Math.abs(x) * 0.5, z - 0.175, 0.034, 0.018], [x * 1.3, 1.83, z - 0.235 + Math.abs(x) * 0.35, 0.004, 0.004]], [x * 6, 1, -0.2]), c);
  },
  beastmaster(s) {
    const [hair, light, dark, skin] = [0x4b3029, 0x61433a, 0x35211c, 0xf8bd84], sweep: Paint = (_, n) => (n.y > 0.72 ? light : n.z < -0.55 || n.y < -0.3 ? dark : hair);
    s.put('head', ball([0, 1.868, -0.042], [0.16, 0.128, 0.15], [-0.34, 0, 0], 14), sweep);
    s.put('head', limb([[0, 1.9, -0.09, 0.14, 0.1], [0, 1.76, -0.12, 0.142, 0.085], [0, 1.62, -0.16, 0.135, 0.065], [0, 1.5, -0.215, 0.1, 0.045]], { radial: 12, steps: 2, round: 0.4 }), sweep);
    s.both((k) => {
      s.put('head', limb([[k * 0.012, 1.945, 0.088, 0.022, 0.026], [k * 0.07, 1.972, 0.074, 0.05, 0.04], [k * 0.135, 1.93, 0.02, 0.054, 0.04], [k * 0.158, 1.86, -0.07, 0.046, 0.036], [k * 0.146, 1.77, -0.15, 0.02]], { radial: 8, steps: 3 }), k > 0 ? light : hair);
      s.put('head', limb([[k * 0.02, 1.95, 0.06, 0.03], [k * 0.07, 1.995, 0.0, 0.05, 0.04], [k * 0.09, 1.96, -0.1, 0.055, 0.045], [k * 0.08, 1.86, -0.18, 0.03]], { radial: 8, steps: 3 }), hair);
      s.put('head', limb([[k * 0.112, 1.93, 0.075, 0.018, 0.026], [k * 0.142, 1.86, 0.062, 0.016, 0.03], [k * 0.146, 1.785, 0.058, 0.012, 0.024], [k * 0.134, 1.715, 0.07, 0.003]], { radial: 7, steps: 2 }), dark);
      s.put('head', limb([[k * 0.13, 1.78, -0.09, 0.045, 0.04], [k * 0.142, 1.66, -0.12, 0.05, 0.04], [k * 0.15, 1.57, -0.15, 0.042, 0.034], [k * 0.215, 1.5, -0.17, 0.004]], { radial: 8, steps: 3 }), hair);
      s.put('head', spike([k * 0.07, 1.64, -0.19], [k * 0.12, 1.43, -0.26], 0.05, [0, 0, -0.012], 0.7, 6), light);
      s.put('head', limb([[k * 0.125, 1.768, 0.012, 0.026, 0.046], [k * 0.178, 1.79, 0.0, 0.021, 0.05], [k * 0.25, 1.832, -0.026, 0.014, 0.032], [k * 0.335, 1.89, -0.06, 0.003]], { radial: 8, steps: 3, round: 0.5 }), skin);
      s.put('head', limb([[k * 0.158, 1.782, 0.028, 0.008, 0.02], [k * 0.2, 1.802, 0.018, 0.008, 0.026], [k * 0.272, 1.848, -0.018, 0.003]], { radial: 6, steps: 2 }), 0xcf8650, { ink: false });
    });
    s.put('head', limb([[0, 1.955, 0.05, 0.05, 0.03], [0, 1.985, -0.03, 0.066, 0.04], [0, 1.945, -0.135, 0.07, 0.045], [0, 1.83, -0.19, 0.05, 0.035]], { radial: 8, steps: 3 }), sweep);
    s.put('head', spike([0, 1.66, -0.18], [0.01, 1.4, -0.265], 0.062, [0, 0, -0.02], 0.7, 6), dark);
  },
  gnomewarrior(s) {
    const [red, bright, deep] = [0xb8411c, 0xd4571f, 0x86290f];
    s.put('head', limb([[0, 1.8, -0.06, 0.155, 0.125], [0, 1.66, -0.07, 0.15, 0.1], [0, 1.57, -0.08, 0.1, 0.06]], { radial: 9, steps: 1 }), deep);
    // What the helmet hides: a wild red shock, flattened a little by it.
    s.put('head', shell([[1.985, 0.004, 0.004, -0.02], [1.972, 0.075, 0.08, -0.018], [1.935, 0.128, 0.132, -0.012], [1.87, 0.158, 0.155, -0.012]], -Math.PI, Math.PI, 12, 0.02), deep);
    for (const [i, a] of [-2.75, -2.1, -1.5, -0.95, -0.45, 0, 0.45, 0.95, 1.5, 2.1, 2.75, 3.4].entries()) { const [x, z] = [Math.sin(a), Math.cos(a)], q = i % 2 ? 0.02 : 0; s.put('head', lock([[x * 0.03, 2.005, -0.02 + z * 0.03, 0.035, 0.014], [x * 0.12, 1.985 - q, -0.016 + z * 0.115, 0.062, 0.032], [x * 0.178, 1.905 - q, -0.014 + z * 0.17, 0.058, 0.024], [x * (z > 0.5 ? 0.19 : 0.225), z > 0.5 ? 1.862 - q : 1.815 - q, -0.01 + z * (z > 0.5 ? 0.18 : 0.21), 0.004, 0.004]], [x, 0.8, z]), [red, bright, red, deep][i % 4]); }
    s.both((k) => {
      s.put('head', spike([k * 0.12, 1.8, -0.05], [k * 0.275, 1.82, -0.1], 0.06, [0, 0.02, 0], 0.7, 6), red).put('head', spike([k * 0.12, 1.75, -0.07], [k * 0.26, 1.71, -0.13], 0.055, [0, 0, 0], 0.7, 6), deep);
      gnomeEar(s, k);
    });
    s.put('head', ball([0, 1.768, 0.175], [0.048, 0.04, 0.05], [0, 0, 0], 12), GNOMES);
    beard(s, [red, bright, deep], 0.17);
    s.put('head', ball([0, 1.683, 0.17], [0.05, 0.03, 0.022], [0.2, 0, 0], 12), 0x4a1218);
    // (His beard leans forward the lower it hangs, clear of his chest.)
    s.put('head', limb([[0, 1.665, 0.09, 0.15, 0.07], [0, 1.6, 0.143, 0.17, 0.066], [0, 1.52, 0.195, 0.125, 0.05], [0, 1.45, 0.223, 0.05, 0.03]], { radial: 9, steps: 1 }), (q, n) => (n.y < -0.45 ? deep : Math.abs(q.x) < 0.05 ? bright : red));
    s.both((k) => {
      s.put('head', spike([k * 0.12, 1.66, 0.09], [k * 0.215, 1.6, 0.113], 0.055, [0, 0.01, 0], 0.6, 6), red);
      s.put('head', limb([[k * 0.085, 1.58, 0.185, 0.046, 0.036], [k * 0.088, 1.51, 0.223, 0.04, 0.034], [k * 0.088, 1.47, 0.238, 0.03]], { radial: 7, steps: 1 }), bright).put('head', limb([[k * 0.088, 1.485, 0.233, 0.034], [k * 0.088, 1.46, 0.242, 0.034]], { radial: 7, steps: 1, round: 0.1 }), 0x5a3226);
      s.put('head', limb([[k * 0.088, 1.45, 0.246, 0.032], [k * 0.09, 1.415, 0.257, 0.042, 0.034], [k * 0.088, 1.37, 0.269, 0.006]], { radial: 7, steps: 1 }), red);
    });
  },
  gnomemechanic(s) {
    const [white, pale, grey] = [0xf5f1ea, 0xe3ddd3, 0xc4bcb1], hair: Paint = (_, n) => (n.y < -0.4 || n.z < -0.75 ? grey : white);
    s.put('head', ball([0, 1.875, -0.04], [0.168, 0.145, 0.168], [-0.14, 0, 0], 16), hair);
    s.put('head', limb([[0, 1.8, -0.07, 0.152, 0.12], [0, 1.67, -0.075, 0.13, 0.09], [0, 1.6, -0.075, 0.08, 0.05]], { radial: 9, steps: 1 }), grey);
    for (const l of [
      [[0.11, 1.95, -0.02, 0.06, 0.07], [0.06, 2.06, -0.03, 0.075, 0.075], [-0.06, 2.15, -0.05, 0.055, 0.055], [-0.2, 2.17, -0.08, 0.005]],
      [[0.03, 1.96, 0.03, 0.08, 0.06], [-0.07, 2.05, 0.02, 0.085, 0.07], [-0.21, 2.09, -0.02, 0.055, 0.05], [-0.35, 2.06, -0.06, 0.005]],
      [[-0.07, 1.92, 0.03, 0.07, 0.07], [-0.18, 1.97, 0.0, 0.075, 0.07], [-0.3, 1.97, -0.05, 0.05, 0.045], [-0.42, 1.92, -0.1, 0.005]],
      [[-0.1, 1.86, -0.03, 0.06, 0.08], [-0.2, 1.86, -0.07, 0.06, 0.065], [-0.3, 1.83, -0.12, 0.035, 0.035], [-0.38, 1.77, -0.16, 0.005]],
      [[0.03, 1.95, -0.12, 0.08, 0.07], [-0.05, 2.02, -0.21, 0.075, 0.065], [-0.17, 2.03, -0.3, 0.04, 0.04], [-0.27, 1.98, -0.36, 0.005]],
      [[0.05, 1.83, -0.14, 0.08, 0.06], [0.0, 1.83, -0.24, 0.06, 0.05], [-0.08, 1.79, -0.33, 0.005]],
    ] as const) s.put('head', limb(l, { radial: 7, steps: 2 }), hair);
    s.both((k) => {
      gnomeEar(s, k);
      s.put('head', limb([[k * 0.146, 1.83, 0.045, 0.014, 0.03], [k * 0.15, 1.75, 0.05, 0.018, 0.036], [k * 0.132, 1.675, 0.065, 0.02, 0.04]], { radial: 6 }), pale);
      s.put('head', limb([[k * 0.008, 1.735, 0.19, 0.024], [k * 0.075, 1.716, 0.18, 0.036, 0.03], [k * 0.16, 1.705, 0.135, 0.03, 0.026], [k * 0.225, 1.765, 0.09, 0.004]], { radial: 8, steps: 4 }), white);
    });
    s.put('head', ball([0, 1.775, 0.182], [0.054, 0.044, 0.056], [0, 0, 0], 12), GNOMES);
    s.put('head', limb([[0, 1.69, 0.03, 0.142, 0.112], [0, 1.63, 0.066, 0.128, 0.1], [0, 1.565, 0.086, 0.105, 0.072], [0, 1.53, 0.09, 0.08, 0.05]], { radial: 9, steps: 1, round: 0.25 }), (_, n) => (n.y < -0.4 ? grey : white));
    for (const x of [-0.07, 0, 0.07]) s.put('head', spike([x, 1.57, 0.115 - Math.abs(x) * 0.3], [x * 1.1, 1.485, 0.11], 0.04, [0, 0, 0], 0.7, 6), x ? pale : white);
    s.put('head', ball([0, 1.678, 0.158], [0.054, 0.034, 0.026], [0.3, 0, 0], 12), 0x4a1218).put('head', ball([0.004, 1.664, 0.172], [0.032, 0.014, 0.016], [0.3, 0, 0], 8), 0xe57564, { ink: false });
  },
};
const gnomeEar = (s: Sculpt, k: number) => s.put('head', ball([k * 0.17, 1.765, 0.01], [0.035, 0.061, 0.045], [0, 0, -k * 0.25], 10), GNOMES).put('head', ball([k * 0.181, 1.76, 0.032], [0.016, 0.035, 0.024], [0, 0, -k * 0.25], 8), 0xdd8a60, { ink: false });
