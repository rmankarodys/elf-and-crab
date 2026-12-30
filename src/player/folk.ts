import * as THREE from 'three';
import { assemble, ball, block, drum, hoop, limb, spike, type Bone, type Paint, type Sculpt, type V } from '../game/sculpt';
import { solid } from '../world/hills';
import { arm, bareArms, beard, belt, boots, furCuffs, hand, rig, shaded, sheet, strap, strappedBoots, suffix, thighs, tufts } from './heroLooks';

/** The people of the outposts: ordinary folk, built like the heroes and going about their day. */
export type FolkLook = 'miner' | 'hauler' | 'foreman' | 'soldier' | 'guard' | 'huntress' | 'elder' | 'cook' | 'woodcutter' | 'monk' | 'fisher' | 'smith' | 'jeweller' | 'captain';
export type FolkTask = 'guard' | 'stand' | 'walk' | 'sit' | 'stir' | 'chop';

const [SKIN, SKIN_DARK] = [0xe9b388, 0xc07f56];
const flesh: Paint = (_, n) => (n.y < -0.45 ? SKIN_DARK : SKIN);
const [WOOD, STEEL] = [0x7c5638, 0xaab2c4];

/** A plain, friendly face. */
function face(s: Sculpt, brow: number): void {
  s.put('head', ball([0, 1.8, 0], [0.136, 0.158, 0.146], [0, 0, 0], 16), flesh);
  s.put('head', ball([0, 1.715, 0.035], [0.106, 0.084, 0.1], [0, 0, 0], 12), flesh);
  s.put('head', limb([[0, 1.815, 0.138, 0.015], [0, 1.77, 0.162, 0.024], [0, 1.756, 0.15, 0.018]], { radial: 8 }), flesh);
  s.put('head', limb([[-0.036, 1.697, 0.124, 0.007], [0, 1.69, 0.133, 0.01], [0.036, 1.697, 0.124, 0.007]], { radial: 6 }), 0x8c4a38, { ink: false });
  s.both((k) => {
    s.put('head', ball([k * 0.052, 1.808, 0.13], [0.027, 0.03, 0.014], [0, k * 0.3, 0], 10), 0xfffaf0, { ink: false });
    s.put('head', ball([k * 0.05, 1.806, 0.139], [0.016, 0.021, 0.01], [0, k * 0.3, 0], 9), 0x2a1a12, { ink: false });
    s.put('head', limb([[k * 0.022, 1.853, 0.138, 0.009], [k * 0.055, 1.863, 0.131, 0.011], [k * 0.092, 1.848, 0.108, 0.005]], { radial: 6 }), brow, { ink: false });
    s.put('head', ball([k * 0.137, 1.79, -0.005], [0.02, 0.036, 0.026], [0, 0, 0], 8), flesh);
  });
}

/** Sleeves to the wrist, a cuff, and hands. */
function sleeves(s: Sculpt, sx: number, r: number, cloth: Paint, cuff: number): void {
  s.both((k) => {
    const [L, [e, w]] = [suffix(k), arm(sx, k)];
    s.put(`sh${L}`, limb([[k * (sx - 0.02), 1.485, 0, r * 1.12], [k * (sx + 0.035), 1.36, 0, r], [...e, r * 0.86]], { radial: 10, steps: 3 }), cloth);
    s.put(`el${L}`, limb([[...e, r * 0.88], [w[0], w[1] + 0.05, w[2] - 0.02, r * 0.66]], { radial: 10 }), cloth);
    s.put(`el${L}`, limb([[w[0], w[1] + 0.085, w[2] - 0.03, r * 0.82], [w[0], w[1] + 0.035, w[2] - 0.01, r * 0.78]], { radial: 10, steps: 1, round: 0.3 }), cuff);
    hand(s, k, w, 0.058, flesh);
  });
}

/** Chest, waist and skirts of a coat, belted. */
function coat(s: Sculpt, wide: number, light: number, dark: number, long: number, buckle = STEEL): void {
  const cloth = shaded(light, dark);
  s.put('neck', limb([[0, 1.53, 0, 0.1, 0.09], [0, 1.68, 0.01, 0.078]], { radial: 10 }), flesh);
  s.put('chest', limb([[0, 1.22, 0, wide * 0.76, wide * 0.6], [0, 1.34, 0.01, wide * 0.98, wide * 0.72], [0, 1.46, 0.004, wide * 1.12, wide * 0.7], [0, 1.555, -0.008, wide * 0.7, wide * 0.5]], { radial: 14, round: 0.3 }), cloth);
  s.put('spine', limb([[0, 1.03, 0, wide * 0.76, wide * 0.6], [0, 1.26, 0, wide * 0.78, wide * 0.62]], { radial: 14 }), cloth);
  s.put('pelvis', limb([[0, 0.87, 0, wide * 0.72, wide * 0.58], [0, 1.02, 0, wide * 0.76, wide * 0.6]], { radial: 12 }), dark);
  belt(s, 1.045, wide * 0.86, buckle, 0.07);
  const hem: Paint = (_, n) => (n.y < -0.4 ? dark : light);
  const tail = (yaw: number, w: number, z: number) => sheet([[1.03, w * 0.76, z], [1.03 - long * 0.5, w, z + 0.045], [1.03 - long, w * 1.18, z + 0.08]], { yaw, curve: 0.055, hem: [0, 0.02, 0.01, 0.025, 0], thick: 0.018 });
  s.put('skirtF', tail(0, wide * 0.8, wide * 0.6), hem).put('skirtB', tail(Math.PI, wide * 0.86, wide * 0.6), hem);
  s.put('skirtL', tail(Math.PI / 2, wide * 0.64, wide * 0.78), hem).put('skirtR', tail(-Math.PI / 2, wide * 0.64, wide * 0.78), hem);
}

/** Something held in the right hand, upright. */
const pole = (s: Sculpt, low: number, high: number, r = 0.017): V => {
  const [x, , z] = arm(0.31, -1)[1];
  s.put('wrR', drum([x, low, z + 0.03], [x, high, z + 0.03], r, r, 8), WOOD);
  return [x, high, z + 0.03];
};

/** A miner: a leather helmet with a candle lamp, braces over a work shirt, dust to the knees. `pick`: with a pickaxe, else a sack on the back. */
function miner(pick: boolean): Sculpt {
  const s = rig(0.33);
  const [light, dark] = pick ? [0x4f7d86, 0x385b63] : [0xb08a4a, 0x866632];
  coat(s, 0.262, light, dark, 0.18, 0xc99a3e);
  thighs(s, 0.108, 0x5a4a3e);
  boots(s, { shin: 0x4a3a30, foot: 0x38291f, wide: 0.086 });
  s.both((k) => bareArms(s, 0.33, k, 0.094, flesh, SKIN, dark));
  s.both((k) => s.put('chest', limb([[k * 0.13, 1.545, 0.09, 0.026, 0.012], [k * 0.14, 1.4, 0.19, 0.026, 0.012], [k * 0.12, 1.2, 0.165, 0.026, 0.012]], { radial: 6, steps: 3, round: 0.3 }), 0x5b3d28));
  s.put('chest', hoop([0, 1.555, 0], 0.15, 0.045, { turn: [0.16, 0, 0], squash: 0.88 }), 0xb6362b);
  face(s, pick ? 0x3b251a : 0x7c4a20);
  if (pick) beard(s, [0x4a3022, 0x614030, 0x33201a], 0.07);
  else s.both((k) => s.put('head', limb([[k * 0.008, 1.738, 0.156, 0.016], [k * 0.055, 1.728, 0.148, 0.02], [k * 0.1, 1.745, 0.115, 0.006]], { radial: 6, steps: 3 }), 0x8a5426));
  // The helmet, with a lamp on its brow.
  s.put('head', ball([0, 1.875, -0.01], [0.168, 0.14, 0.175], [-0.08, 0, 0], 16), (_, n) => (n.y > 0.55 ? 0xc78f4c : 0x9a6a36));
  s.put('head', limb([[0, 1.862, 0, 0.175, 0.185], [0, 1.85, 0.012, 0.205, 0.222]], { radial: 16, steps: 1, round: 0.1 }), 0x7d5229);
  s.put('head', drum([0, 1.925, 0.15], [0, 1.935, 0.215], 0.05, 0.058, 10), 0xc99a3e).put('head', ball([0, 1.936, 0.215], [0.044, 0.044, 0.02], [0, 0, 0], 10), 0xfff2b0, { ink: false });
  const [x, y, z] = arm(0.33, -1)[1];
  if (pick) {
    // (Along the arm's forward line, so it swings over the head.)
    s.put('wrR', drum([x, y - 0.03, z - 0.2], [x, y + 0.02, z + 0.74], 0.021, 0.019, 8), WOOD);
    s.put('wrR', limb([[x, y + 0.36, z + 0.6, 0.008], [x, y + 0.18, z + 0.69, 0.026], [x, y + 0.02, z + 0.71, 0.034], [x, y - 0.16, z + 0.69, 0.026], [x, y - 0.36, z + 0.58, 0.008]], { radial: 6, steps: 3 }), (q) => (Math.abs(q.y - y) > 0.2 ? 0xd8dde6 : 0x6a707e), { flat: true });
  } else {
    s.put('chest', ball([-0.04, 1.42, -0.29], [0.25, 0.29, 0.19], [0.2, 0, 0.15], 12), shaded(0xcbb58a, 0x9c8659)).put('chest', ball([-0.09, 1.7, -0.24], [0.08, 0.07, 0.07], [0, 0, 0], 8), 0xb59f74);
    strap(s, [0.2, 1.52, 0.1], [0, 1.36, 0.2], [-0.17, 1.22, 0.15]);
  }
  return s;
}

/** A dwarf: leather apron, bare arms, a beard to the belt with two gold rings in it. */
function dwarf(coatOf: [number, number], apron: [number, number], hair: [number, number, number]): Sculpt {
  const s = rig(0.36);
  coat(s, 0.3, coatOf[0], coatOf[1], 0.2, 0xe0b04a);
  thighs(s, 0.122, 0x4a4650);
  boots(s, { shin: 0x55402f, foot: 0x38291f, wide: 0.1 });
  s.both((k) => bareArms(s, 0.36, k, 0.115, flesh, 0x5a3a26, 0xe0b04a));
  s.put('chest', sheet([[1.45, 0.14, 0.23], [1.28, 0.2, 0.245], [1.1, 0.22, 0.245]], { curve: 0.05, thick: 0.022 }), apron[0]);
  s.put('skirtF', sheet([[1.08, 0.21, 0.25], [0.84, 0.24, 0.28], [0.6, 0.25, 0.31]], { curve: 0.06, thick: 0.022 }), apron[1]);
  face(s, hair[2]);
  beard(s, [hair[0], hair[1], hair[2]], 0.3);
  for (const y of [1.36, 1.24]) s.put('head', hoop([0, y, 0.2], 0.05, 0.016, { turn: [0.1, 0, 0] }), 0xe0b04a, { ink: false });
  s.put('head', ball([0, 1.872, -0.02], [0.16, 0.115, 0.165], [-0.12, 0, 0], 14), hair[0]);
  return s;
}

const LOOKS: Record<FolkLook, () => Sculpt> = {
  miner: () => miner(true),
  hauler: () => miner(false),
  // Runs the post: a long ochre coat, grey whiskers, a brass-buckled hat, a lantern on a staff.
  foreman: () => {
    const s = rig(0.32);
    coat(s, 0.262, 0x8a5f2c, 0x65441e, 0.44, 0xe0b04a);
    thighs(s, 0.106, 0x3f4350);
    boots(s, { shin: 0x55402f, foot: 0x38291f, wide: 0.084 });
    sleeves(s, 0.32, 0.09, shaded(0x8a5f2c, 0x65441e), 0x1f6f78);
    s.put('chest', sheet([[1.5, 0.08, 0.2], [1.32, 0.12, 0.215], [1.12, 0.12, 0.205]], { curve: 0.05, thick: 0.02 }), 0x1f6f78);
    for (const y of [1.44, 1.32, 1.2]) s.put('chest', ball([0, y, 0.24], 0.016, [0, 0, 0], 7), 0xe0b04a, { ink: false });
    face(s, 0x9a958c);
    s.both((k) => {
      s.put('head', limb([[k * 0.006, 1.738, 0.158, 0.018], [k * 0.065, 1.73, 0.15, 0.026], [k * 0.13, 1.765, 0.11, 0.006]], { radial: 6, steps: 3 }), 0xcfc8bd);
      s.put('head', limb([[k * 0.135, 1.84, 0.02, 0.026, 0.045], [k * 0.13, 1.74, 0.045, 0.03, 0.04], [k * 0.1, 1.68, 0.07, 0.012, 0.02]], { radial: 7, steps: 3 }), 0xb9b2a6);
    });
    s.put('head', limb([[0, 1.86, 0, 0.165, 0.17], [0, 2.02, -0.02, 0.14, 0.145]], { radial: 14, steps: 1, round: 0.25 }), 0x4b3a2c);
    s.put('head', limb([[0, 1.866, 0, 0.17, 0.175], [0, 1.852, 0.005, 0.26, 0.275]], { radial: 16, steps: 1, round: 0.1 }), 0x3a2c21);
    s.put('head', hoop([0, 1.895, -0.004], 0.158, 0.024, { squash: 1.04 }), 0x1f6f78).put('head', block([0, 1.898, 0.166], [0.05, 0.045, 0.02]), 0xe0b04a, { ink: false });
    const top = pole(s, 0.02, 2.25, 0.02);
    s.put('wrR', drum([top[0], top[1] - 0.05, top[2]], [top[0] - 0.2, top[1] - 0.03, top[2]], 0.012, 0.012, 6), 0x3b3a40);
    s.put('wrR', drum([top[0] - 0.19, top[1] - 0.36, top[2]], [top[0] - 0.19, top[1] - 0.16, top[2]], 0.065, 0.055, 7), 0xffe08a, { ink: false }).put('wrR', spike([top[0] - 0.19, top[1] - 0.17, top[2]], [top[0] - 0.19, top[1] - 0.05, top[2]], 0.08, [0, 0, 0], 1, 7), 0x3b3a40).put('wrR', drum([top[0] - 0.19, top[1] - 0.39, top[2]], [top[0] - 0.19, top[1] - 0.36, top[2]], 0.075, 0.075, 7), 0x3b3a40);
    return s;
  },
  // Stands guard at the gates: mail and a red tabard, a kettle helm, a spear and a tall shield.
  soldier: () => {
    const s = rig(0.33);
    const [mail, mailDark, red, redDark, gold] = [0x7f8796, 0x565d6b, 0xb23a2e, 0x84281f, 0xe0b04a];
    coat(s, 0.255, mail, mailDark, 0.2, gold);
    thighs(s, 0.106, 0x4a3b32);
    boots(s, { shin: STEEL, foot: 0x4a3222, wide: 0.084 });
    sleeves(s, 0.33, 0.09, shaded(mail, mailDark), 0x5e4230);
    s.both((k) => s.put(`sh${suffix(k)}`, ball([k * 0.335, 1.5, 0], [0.135, 0.095, 0.14], [0, 0, -k * 0.4], 12), (_, n) => (n.y > 0.35 ? 0xd6dcea : STEEL)));
    // The tabard, gold at the hem, a pine on the chest.
    const cloth: Paint = (q, n) => (q.y < 0.63 ? gold : n.y < -0.4 ? redDark : red);
    s.put('chest', sheet([[1.55, 0.13, 0.15], [1.4, 0.17, 0.215], [1.2, 0.17, 0.205], [1.09, 0.17, 0.2]], { curve: 0.06, thick: 0.02 }), red);
    s.put('chest', sheet([[1.55, 0.14, 0.15], [1.35, 0.18, 0.2], [1.09, 0.17, 0.19]], { yaw: Math.PI, curve: 0.06, thick: 0.02 }), redDark);
    s.put('skirtF', sheet([[1.02, 0.15, 0.2], [0.8, 0.19, 0.24], [0.58, 0.21, 0.27]], { curve: 0.05, thick: 0.02 }), cloth).put('skirtB', sheet([[1.02, 0.16, 0.2], [0.8, 0.2, 0.24], [0.58, 0.22, 0.27]], { yaw: Math.PI, curve: 0.05, thick: 0.02 }), cloth);
    for (const [y, w] of [[1.42, 0.035], [1.375, 0.052], [1.325, 0.07]]) s.put('chest', spike([0, y - 0.025, 0.222], [0, y + 0.045, 0.222], w, [0, 0, 0], 0.16, 4), gold, { ink: false });
    s.put('neck', limb([[0, 1.52, 0, 0.15, 0.13], [0, 1.6, 0, 0.125, 0.12], [0, 1.68, -0.01, 0.13, 0.13]], { radial: 12 }), mailDark);
    face(s, 0x4a3020);
    s.both((k) => s.put('head', limb([[k * 0.125, 1.87, 0.02, 0.03, 0.07], [k * 0.138, 1.76, 0.0, 0.028, 0.075], [k * 0.12, 1.66, 0.01, 0.028, 0.07]], { radial: 8 }), mailDark));
    s.put('head', limb([[0, 1.84, -0.13, 0.12, 0.05], [0, 1.68, -0.11, 0.13, 0.06]], { radial: 10 }), mailDark);
    // The helm: a round bowl with a wide brim and a ridge.
    s.put('head', ball([0, 1.885, -0.01], [0.165, 0.145, 0.172], [0, 0, 0], 16), (_, n) => (n.y > 0.55 ? 0xd6dcea : n.z < -0.5 ? 0x737b90 : STEEL));
    s.put('head', limb([[0, 1.868, -0.005, 0.168, 0.175], [0, 1.852, 0, 0.245, 0.255], [0, 1.84, 0, 0.25, 0.26]], { radial: 18, steps: 1, round: 0.1 }), (_, n) => (n.y > 0.2 ? 0xc4cbdb : 0x737b90));
    s.put('head', limb([[0, 1.9, 0.165, 0.014], [0, 2.02, 0.07, 0.018], [0, 2.045, -0.03, 0.018], [0, 1.99, -0.13, 0.014]], { radial: 6, steps: 3 }), 0xd6dcea);
    const top = pole(s, -0.1, 2.45, 0.02);
    s.put('wrR', spike([top[0], top[1] - 0.02, top[2]], [top[0], top[1] + 0.4, top[2]], 0.075, [0, 0, 0], 0.28, 4), 0xd6dcea, { flat: true });
    s.put('wrR', limb([[top[0] - 0.02, top[1] - 0.12, top[2], 0.03, 0.012], [top[0] - 0.17, top[1] - 0.16, top[2] - 0.01, 0.075, 0.01], [top[0] - 0.34, top[1] - 0.22, top[2], 0.012, 0.006]], { radial: 6, steps: 3, round: 0.3 }), red);
    // The shield on his left arm, turned to the front.
    const lay = (g: THREE.BufferGeometry) => g.rotateY(0.5).translate(0.42, 0, 0.13);
    const board = (w: number, z: number, y: number) => lay(sheet([[1.3 + y, 0.215 * w, 0.02 + z], [1.12 + y, 0.235 * w, 0.045 + z], [0.86 + y, 0.2 * w, 0.045 + z], [0.62 - y * 0.6, 0.02, 0.01 + z]], { curve: 0.075, thick: 0.035 }));
    s.put('elL', board(1, 0, 0), STEEL).put('elL', board(0.84, 0.018, -0.035), red);
    for (const [y, w] of [[1.12, 0.055], [1.04, 0.08], [0.95, 0.105]]) s.put('elL', lay(spike([0, y - 0.04, 0.085], [0, y + 0.075, 0.085], w, [0, 0, 0], 0.14, 4)), gold, { ink: false });
    return s;
  },
  // The look-out: a leather cap, a green cloak, a boar spear.
  guard: () => {
    const s = rig(0.31);
    coat(s, 0.24, 0x5f6b3c, 0x434c2a, 0.3);
    thighs(s, 0.1, 0x54412f);
    strappedBoots(s);
    sleeves(s, 0.31, 0.084, shaded(0x8a6a44, 0x674c2f), 0x4c3423);
    strap(s, [0.2, 1.52, 0.1], [0, 1.36, 0.186], [-0.17, 1.22, 0.13]);
    face(s, 0x4a3020);
    beard(s, [0x5f3f28, 0x76523a, 0x432a1a], 0.05);
    s.put('head', ball([0, 1.858, -0.012], [0.158, 0.128, 0.168], [-0.1, 0, 0], 14), 0x6a4a30).put('head', hoop([0, 1.862, -0.01], 0.157, 0.02, { turn: [-0.1, 0, 0], squash: 1.06 }), 0x4a3222);
    s.put('chest', sheet([[1.58, 0.2, 0.12], [1.4, 0.27, 0.18], [1.05, 0.29, 0.22], [0.62, 0.32, 0.3]], { yaw: Math.PI, curve: 0.08, thick: 0.024, hem: [-0.02, 0.03, 0, 0.04, -0.02] }), 0x39502c);
    s.put('chest', hoop([0, 1.555, -0.01], 0.17, 0.048, { turn: [0.16, 0, 0], squash: 0.86 }), 0x4a6538);
    const top = pole(s, 0.02, 2.0, 0.02);
    s.put('wrR', spike([top[0], top[1] - 0.02, top[2]], [top[0], top[1] + 0.34, top[2]], 0.06, [0, 0, 0], 0.3, 4), STEEL, { flat: true }).put('wrR', drum([top[0] - 0.1, top[1] - 0.03, top[2]], [top[0] + 0.1, top[1] - 0.03, top[2]], 0.014, 0.014, 6), STEEL);
    return s;
  },
  // Back from the woods: a russet hood down on her shoulders, a long braid, a quiver.
  huntress: () => {
    const s = rig(0.285);
    coat(s, 0.21, 0x9a5a34, 0x733f22, 0.26);
    thighs(s, 0.092, 0x4d4a3a);
    boots(s, { shin: 0x6b4532, foot: 0x5a3828, wide: 0.076 });
    sleeves(s, 0.285, 0.074, shaded(0xcdb98c, 0xa18f66), 0x5e4230);
    strap(s, [-0.19, 1.52, 0.09], [0, 1.36, 0.165], [0.16, 1.22, 0.12]);
    face(s, 0x7c4a20);
    s.put('chest', hoop([0, 1.56, -0.03], 0.165, 0.055, { turn: [0.24, 0, 0], squash: 0.92 }), 0x7d3f22);
    const [hair, light] = [0xb5702e, 0xcf8a40];
    const sweep: Paint = (_, n) => (n.y > 0.5 ? light : hair);
    s.put('head', ball([0, 1.852, -0.034], [0.152, 0.132, 0.15], [-0.3, 0, 0], 14), sweep);
    s.both((k) => s.put('head', limb([[k * 0.02, 1.95, 0.075, 0.03], [k * 0.1, 1.915, 0.085, 0.038], [k * 0.148, 1.82, 0.03, 0.03], [k * 0.13, 1.74, -0.06, 0.012]], { radial: 8, steps: 3 }), sweep));
    for (let i = 0; i < 5; i++) s.put('head', ball([0.012 * (i % 2 ? 1 : -1), 1.76 - i * 0.085, -0.155 - i * 0.012], [0.05 - i * 0.004, 0.058, 0.045 - i * 0.003], [0, 0, i % 2 ? 0.4 : -0.4], 8), i % 2 ? light : hair);
    s.put('chest', drum([0.15, 1.16, -0.2], [-0.12, 1.6, -0.17], 0.062, 0.075, 9), 0x6a4730).put('chest', hoop([-0.115, 1.59, -0.17], 0.074, 0.013, { turn: [0, 0, 0.55] }), 0x3d2a20);
    for (const [x, z] of [[-0.03, 0], [0.02, 0.03], [0.03, -0.03]]) {
      s.put('chest', drum([-0.12 + x, 1.6, -0.17 + z], [-0.2 + x, 1.76, -0.17 + z], 0.007, 0.007, 5), 0xe0cda0, { ink: false }).put('chest', spike([-0.18 + x, 1.7, -0.17 + z], [-0.215 + x, 1.81, -0.17 + z], 0.03, [0, 0, 0], 0.3, 4), 0xc8402e);
    }
    return s;
  },
  // The old hunter by the fire: white beard, a wolf's pelt round him, a pipe.
  elder: () => {
    const s = rig(0.3);
    coat(s, 0.235, 0x6c5a48, 0x4d3f33, 0.34, 0xc79a45);
    thighs(s, 0.1, 0x574a3c);
    strappedBoots(s);
    furCuffs(s);
    sleeves(s, 0.3, 0.084, shaded(0x7c6a55, 0x5b4c3c), 0x3d3228);
    s.put('chest', hoop([0, 1.55, -0.03], 0.19, 0.07, { turn: [0.2, 0, 0], squash: 0.88 }), 0x8d837a);
    tufts(s, 'chest', [0, 1.575, -0.03], 0.22, 0.18, 14, 0.17, { r: 0.064, out: 1.4, colors: [0x8d837a, 0xb4aaa0, 0x6d645d] });
    face(s, 0xe6e0d6);
    beard(s, [0xd9d3c9, 0xf1ece4, 0xb0a89c], 0.2);
    // Bald on top, white round the back.
    s.put('head', limb([[-0.135, 1.82, 0.01, 0.028, 0.05], [-0.1, 1.82, -0.1, 0.05, 0.07], [0, 1.82, -0.14, 0.05, 0.08], [0.1, 1.82, -0.1, 0.05, 0.07], [0.135, 1.82, 0.01, 0.028, 0.05]], { radial: 8, steps: 3 }), (_, n) => (n.y > 0.3 ? 0xf1ece4 : 0xcfc8bd));
    s.put('head', limb([[0.03, 1.69, 0.14, 0.009], [0.06, 1.672, 0.23, 0.009]], { radial: 6, steps: 1 }), 0x5a3a24).put('head', drum([0.062, 1.655, 0.235], [0.062, 1.71, 0.24], 0.019, 0.026, 8), 0x5a3a24);
    return s;
  },
  // Round and busy, sleeves up, an apron and a red kerchief.
  cook: () => {
    const s = rig(0.32);
    coat(s, 0.275, 0xb98f52, 0x8d6936, 0.3, 0x8a6a40);
    thighs(s, 0.11, 0x5b4534);
    boots(s, { shin: 0x55402f, foot: 0x46331f, wide: 0.084 });
    s.both((k) => bareArms(s, 0.32, k, 0.098, flesh, SKIN, 0xc69a5c));
    s.put('chest', sheet([[1.47, 0.12, 0.215], [1.3, 0.17, 0.225], [1.12, 0.2, 0.225]], { curve: 0.05, thick: 0.02 }), 0xeee3cc);
    s.put('skirtF', sheet([[1.09, 0.2, 0.232], [0.85, 0.235, 0.262], [0.62, 0.25, 0.29]], { curve: 0.06, thick: 0.02, hem: [0, 0.01, 0.02, 0.01, 0] }), (q, n) => (n.y < -0.4 || q.y < 0.68 ? 0xd3c5a8 : 0xeee3cc));
    face(s, 0x3b251a);
    s.put('head', ball([0, 1.72, 0.05], [0.115, 0.07, 0.095], [0, 0, 0], 12), flesh);
    s.both((k) => s.put('head', limb([[k * 0.008, 1.738, 0.156, 0.016], [k * 0.055, 1.73, 0.148, 0.02], [k * 0.11, 1.755, 0.11, 0.005]], { radial: 6, steps: 3 }), 0x3b251a));
    s.put('head', ball([0, 1.862, -0.018], [0.156, 0.118, 0.163], [-0.14, 0, 0], 14), (_, n) => (n.y > 0.6 ? 0xd8493a : 0xb6362b));
    s.both((k) => s.put('head', spike([k * 0.02, 1.8, -0.17], [k * 0.09, 1.7, -0.23], 0.04, [0, 0, 0], 0.4, 5), 0xb6362b));
    const [x, , z] = arm(0.32, -1)[1];
    s.put('wrR', drum([x, 0.56, z + 0.12], [x, 1.12, z], 0.014, 0.016, 7), WOOD).put('wrR', ball([x, 0.54, z + 0.125], [0.05, 0.026, 0.06], [0.5, 0, 0], 9), WOOD);
    return s;
  },
  // Broad and red-bearded, with a long axe.
  woodcutter: () => {
    const s = rig(0.35);
    coat(s, 0.28, 0x9c3d32, 0x722a24, 0.22);
    thighs(s, 0.112, 0x3f4757);
    strappedBoots(s);
    sleeves(s, 0.35, 0.098, shaded(0x9c3d32, 0x722a24), 0x5a2420);
    // Braces, and a chequer of darker bands.
    s.both((k) => s.put('chest', limb([[k * 0.13, 1.545, 0.09, 0.024, 0.012], [k * 0.14, 1.4, 0.2, 0.024, 0.012], [k * 0.12, 1.2, 0.172, 0.024, 0.012]], { radial: 6, steps: 3, round: 0.3 }), 0x4a3222));
    face(s, 0x8a3a18);
    beard(s, [0xa9501f, 0xc5692e, 0x7c3514], 0.12);
    s.put('head', ball([0, 1.868, -0.02], [0.155, 0.115, 0.16], [-0.12, 0, 0], 14), 0x44607c).put('head', hoop([0, 1.862, -0.012], 0.152, 0.026, { turn: [-0.12, 0, 0], squash: 1.05 }), 0x5d7c99).put('head', ball([0, 1.985, -0.04], 0.036, [0, 0, 0], 8), 0xd8d2c4);
    const [x, y, z] = arm(0.35, -1)[1];
    // (Lies along the arm's forward line, so it swings over the head.)
    s.put('wrR', drum([x, y - 0.03, z - 0.2], [x, y + 0.02, z + 0.72], 0.02, 0.018, 8), WOOD);
    s.put('wrR', limb([[x, y + 0.08, z + 0.68, 0.035, 0.05], [x, y - 0.06, z + 0.68, 0.022, 0.07], [x, y - 0.2, z + 0.68, 0.006, 0.11]], { radial: 6, round: 0.1 }), (q) => (q.y < y - 0.12 ? 0xd8dde6 : 0x747a88), { flat: true });
    s.put('wrR', block([x, y + 0.1, z + 0.68], [0.05, 0.05, 0.09]), 0x5d626e, { flat: true });
    return s;
  },
  // Keeps the candles: a grey-blue habit to the ground, a rope round it, the hood up, a lantern on a staff.
  monk: () => {
    const s = rig(0.3);
    const [light, dark] = [0x66758a, 0x47536a];
    coat(s, 0.245, light, dark, 0.86, 0xd9c79a);
    thighs(s, 0.1, dark);
    boots(s, { shin: 0x4a3a30, foot: 0x38291f, wide: 0.076 });
    sleeves(s, 0.3, 0.1, shaded(light, dark), dark);
    face(s, 0x8a7a66);
    beard(s, [0xb0a594, 0xcabfae, 0x8f8576], 0.07);
    // The hood, open at the face, lying on the shoulders.
    s.put('head', ball([0, 1.86, -0.045], [0.185, 0.165, 0.175], [-0.25, 0, 0], 16), shaded(light, dark));
    s.both((k) => s.put('head', limb([[k * 0.05, 1.985, 0.06, 0.05], [k * 0.155, 1.88, 0.05, 0.05], [k * 0.16, 1.74, 0.03, 0.05], [k * 0.1, 1.62, 0.03, 0.045]], { radial: 8, steps: 3 }), light));
    s.put('head', limb([[-0.06, 1.99, 0.05, 0.045], [0.06, 1.99, 0.05, 0.045]], { radial: 8 }), light);
    s.put('chest', hoop([0, 1.55, -0.02], 0.19, 0.07, { turn: [0.2, 0, 0], squash: 0.88 }), dark);
    // A gold ring on a cord: the chapel's sign.
    s.put('chest', hoop([0, 1.3, 0.222], 0.055, 0.013, { turn: [Math.PI / 2, 0, 0] }), 0xe0b04a, { ink: false });
    strap(s, [0.1, 1.54, 0.12], [0.05, 1.42, 0.205], [0.01, 1.34, 0.215]);
    const top = pole(s, 0.02, 2.15, 0.018);
    s.put('wrR', hoop([top[0], top[1] + 0.12, top[2]], 0.12, 0.016, { turn: [Math.PI / 2, 0, 0] }), 0xe0b04a);
    s.put('wrR', drum([top[0], top[1] + 0.03, top[2]], [top[0], top[1] + 0.19, top[2]], 0.055, 0.045, 7), 0xffe08a, { ink: false });
    return s;
  },
  // Works on the river: an oilskin coat, a striped jersey, a brimmed hat, a boat hook.
  fisher: () => {
    const s = rig(0.32);
    coat(s, 0.255, 0xd0a03c, 0xa07626, 0.4, 0x8a6a40);
    thighs(s, 0.106, 0x3f5468);
    boots(s, { shin: 0x3a4650, foot: 0x2c363e, wide: 0.088 });
    sleeves(s, 0.32, 0.09, shaded(0xd0a03c, 0xa07626), 0xe8e0cc);
    [1.5, 1.42, 1.34, 1.26, 1.18].forEach((y, i) => s.put('chest', sheet([[y + 0.04, 0.085, 0.2], [y - 0.04, 0.09, 0.212]], { curve: 0.05, thick: 0.016 }), i % 2 ? 0x2f6a88 : 0xe8e0cc, { ink: false }));
    face(s, 0x7c5a38);
    beard(s, [0x9a6a3c, 0xb8824c, 0x74502c], 0.06);
    s.put('head', ball([0, 1.88, -0.01], [0.165, 0.13, 0.17], [-0.06, 0, 0], 16), 0xd0a03c);
    s.put('head', limb([[0, 1.868, -0.02, 0.168, 0.175], [0, 1.835, -0.035, 0.25, 0.28]], { radial: 16, steps: 1, round: 0.1 }), 0xa07626);
    const top = pole(s, 0.0, 2.3, 0.018);
    s.put('wrR', limb([[top[0], top[1] - 0.03, top[2], 0.018], [top[0], top[1] + 0.14, top[2], 0.016], [top[0] - 0.08, top[1] + 0.18, top[2], 0.015], [top[0] - 0.12, top[1] + 0.08, top[2], 0.006]], { radial: 6, steps: 3 }), STEEL);
    return s;
  },
  // Works the forge: goggles pushed up, a hammer.
  smith: () => {
    const s = dwarf([0x6a4a3a, 0x4a3228], [0x8a5a34, 0x7a4c2a], [0xb5501f, 0xd06a2c, 0x9a3f18]);
    s.put('head', hoop([0, 1.885, -0.012], 0.158, 0.02, { turn: [-0.12, 0, 0], squash: 1.05 }), 0x3a2a20);
    s.both((k) => s.put('head', drum([k * 0.062, 1.905, 0.13], [k * 0.066, 1.912, 0.185], 0.046, 0.05, 10), 0xc99a3e).put('head', ball([k * 0.066, 1.912, 0.185], [0.036, 0.036, 0.012], [0, 0, 0], 8), 0x7fe0e8, { ink: false }));
    // (Along the arm's forward line, so it swings over the head.)
    const [x, y, z] = arm(0.36, -1)[1];
    s.put('wrR', drum([x, y - 0.03, z - 0.14], [x, y + 0.02, z + 0.5], 0.024, 0.022, 8), WOOD);
    s.put('wrR', block([x, y + 0.01, z + 0.5], [0.075, 0.15, 0.085]), 0x747a88, { flat: true }).put('wrR', block([x, y - 0.13, z + 0.5], [0.085, 0.025, 0.095]), 0xe0b04a, { flat: true });
    return s;
  },
  // The smith's cousin, who sets stones: silver beard, plum coat, a glass before one eye, a ring held up to the light.
  jeweller: () => {
    const s = dwarf([0x6a3a7a, 0x46264f], [0x3f4c5e, 0x323c4b], [0xb9b4ae, 0xd8d4cc, 0x8c8780]);
    s.put('head', hoop([0, 1.885, -0.012], 0.158, 0.02, { turn: [-0.12, 0, 0], squash: 1.05 }), 0xe0b04a);
    s.put('head', drum([0.052, 1.808, 0.14], [0.056, 1.808, 0.2], 0.036, 0.046, 10), 0xe0b04a).put('head', ball([0.056, 1.808, 0.2], [0.036, 0.036, 0.012], [0, 0, 0], 8), 0xbfefff, { ink: false });
    const [x, y, z] = arm(0.36, -1)[1];
    s.put('wrR', hoop([x, y + 0.02, z + 0.13], 0.055, 0.016, { turn: [Math.PI / 2, 0, 0] }), 0xe0b04a, { ink: false });
    s.put('wrR', ball([x, y + 0.02, z + 0.205], [0.034, 0.034, 0.034], [0, 0, 0], 6), 0xd8323a, { ink: false });
    return s;
  },
  // Holds the last tower: scarred steel, a long red cloak, a circlet, grey at the temples, a tall banner.
  captain: () => {
    const s = rig(0.325);
    const [steel, steelDark, red, redDark, gold] = [0x8a90a0, 0x5c6272, 0xa8301f, 0x741e14, 0xe0b04a];
    coat(s, 0.258, steel, steelDark, 0.34, gold);
    thighs(s, 0.106, 0x3a3440);
    boots(s, { shin: STEEL, foot: 0x3a2c24, wide: 0.084 });
    sleeves(s, 0.325, 0.09, shaded(steel, steelDark), gold);
    s.both((k) => {
      s.put(`sh${suffix(k)}`, ball([k * 0.335, 1.51, 0], [0.15, 0.105, 0.155], [0, 0, -k * 0.4], 12), (_, n) => (n.y > 0.35 ? 0xd6dcea : STEEL));
      s.put(`sh${suffix(k)}`, hoop([k * 0.35, 1.455, 0], 0.13, 0.016, { turn: [0, 0, -k * 0.4] }), gold, { ink: false });
    });
    s.put('chest', sheet([[1.5, 0.14, 0.2], [1.34, 0.19, 0.225], [1.14, 0.17, 0.215]], { curve: 0.06, thick: 0.024 }), 0xb8bfd0);
    s.put('chest', spike([0, 1.22, 0.24], [0, 1.44, 0.24], 0.07, [0, 0, 0], 0.2, 4), gold, { ink: false });
    s.put('chest', sheet([[1.58, 0.22, 0.12], [1.35, 0.3, 0.2], [0.95, 0.34, 0.26], [0.35, 0.4, 0.36]], { yaw: Math.PI, curve: 0.09, thick: 0.024, hem: [-0.05, 0.05, 0, 0.06, -0.03] }), (_, n) => (n.z > 0.2 ? redDark : red));
    s.put('chest', hoop([0, 1.555, -0.01], 0.175, 0.045, { turn: [0.16, 0, 0], squash: 0.86 }), red);
    face(s, 0x5a4a44);
    s.put('head', ball([0, 1.856, -0.03], [0.153, 0.125, 0.152], [-0.25, 0, 0], 14), (_, n) => (Math.abs(n.x) > 0.7 ? 0xb8b0a8 : 0x4a3c38));
    s.put('head', limb([[0, 1.84, -0.12, 0.12, 0.05], [0, 1.68, -0.12, 0.11, 0.05]], { radial: 10 }), 0x4a3c38);
    s.put('head', hoop([0, 1.875, -0.01], 0.156, 0.016, { turn: [-0.12, 0, 0], squash: 1.04 }), gold, { ink: false });
    s.put('head', limb([[0.045, 1.86, 0.142, 0.005], [0.062, 1.78, 0.14, 0.008], [0.058, 1.73, 0.13, 0.004]], { radial: 5 }), 0xa8583c, { ink: false });
    const top = pole(s, 0.02, 2.75, 0.02);
    s.put('wrR', spike([top[0], top[1] - 0.02, top[2]], [top[0], top[1] + 0.26, top[2]], 0.05, [0, 0, 0], 0.3, 4), gold, { flat: true });
    [0.62, 0.7, 0.58, 0.44].forEach((h, i) => s.put('wrR', block([top[0] - 0.07 - i * 0.13, top[1] - 0.1 - h / 2, top[2] + Math.sin(i) * 0.02], [0.068, h / 2, 0.012]), i % 2 ? redDark : red));
    return s;
  },
};

/** How big they are (the dwarves are short and broad). */
const SIZES: Partial<Record<FolkLook, readonly [wide: number, high: number]>> = { smith: [0.98, 0.76], jeweller: [0.98, 0.76] };

/** What each joint hangs from. */
const PARENT: Record<string, string> = { pelvis: 'body', spine: 'pelvis', chest: 'spine', neck: 'chest', head: 'chest', skirtF: 'pelvis', skirtB: 'pelvis', skirtL: 'pelvis', skirtR: 'pelvis' };
for (const L of ['L', 'R']) Object.assign(PARENT, { [`sh${L}`]: 'chest', [`el${L}`]: `sh${L}`, [`wr${L}`]: `el${L}`, [`hip${L}`]: 'pelvis', [`knee${L}`]: `hip${L}`, [`ankle${L}`]: `knee${L}` });

const made = new Map<FolkLook, Bone[]>();
function model(look: FolkLook): Bone[] {
  let bones = made.get(look);
  if (!bones) made.set(look, (bones = LOOKS[look]().build().map((b) => ({ ...b, parent: PARENT[b.name] ?? null }))));
  // (Copies: a level frees its shapes when it goes.)
  return bones.map((b) => ({ ...b, paint: b.paint?.clone() ?? null, ink: b.ink?.clone() ?? null }));
}

export interface FolkPlan {
  look: FolkLook;
  task: FolkTask;
  x: number;
  z: number;
  /** Which way they face (radians, 0: south). */
  turn: number;
  /** Where they stroll to and fro (with a rest at each end). */
  to?: { x: number; z: number };
  /** How high up they stand (m). */
  up?: number;
}

const PACE = 1.15; // m/s
const REST = 5; // s

export class Folk {
  readonly group = solid(new THREE.Group());
  private readonly joints: Map<string, THREE.Group>;
  private readonly plan: FolkPlan;
  private readonly seed: number;
  private look = 0;
  private salute = 0;

  constructor(plan: FolkPlan) {
    this.plan = plan;
    this.seed = Math.abs(plan.x * 1.7 + plan.z); // (never before the start of their round)
    this.group.position.set(plan.x, 0, plan.z);
    this.group.rotation.y = plan.turn;
    const [wide, high] = SIZES[plan.look] ?? [1, 1];
    this.group.scale.set(wide, high, wide);
    this.joints = assemble(model(plan.look), this.group).joints;
    this.update(0, 0, null);
  }

  private turn(name: string, x: number, y = 0, z = 0): void {
    this.joints.get(name)?.rotation.set(x, y, z);
  }

  /** `near`: the hero, who gets a look (and a nod) when close. */
  update(time: number, dt: number, near: { x: number; z: number } | null): void {
    const { task, x, z, to } = this.plan;
    const t = time + this.seed;
    const breath = Math.sin(t * 1.7);
    const body = this.joints.get('body')!;
    let facing = this.plan.turn;
    let stride = 0;
    if (task === 'walk' && to) {
      const long = Math.hypot(to.x - x, to.z - z);
      const leg = long / PACE + REST;
      const [k, back] = [t % leg, Math.floor(t / leg) % 2 !== 0];
      const f = Math.min(1, (k * PACE) / long);
      const g = back ? 1 - f : f;
      this.group.position.set(x + (to.x - x) * g, 0, z + (to.z - z) * g);
      const ahead = Math.atan2(to.x - x, to.z - z) + (back ? Math.PI : 0);
      stride = f < 1 ? 1 : 0;
      // At each end they turn round before setting off again.
      facing = ahead + (f < 1 ? 0 : THREE.MathUtils.smoothstep(k - long / PACE, REST - 1.2, REST) * Math.PI);
    }
    this.group.rotation.y = facing;
    const at = this.group.position;
    const [dx, dz] = near ? [near.x - at.x, near.z - at.z] : [0, 0];
    const close = !!near && Math.hypot(dx, dz) < 7;
    let aim = close ? Math.atan2(dx, dz) - facing : 0;
    aim = Math.atan2(Math.sin(aim), Math.cos(aim));
    this.look = THREE.MathUtils.damp(this.look, Math.abs(aim) < 1.7 ? THREE.MathUtils.clamp(aim, -1, 1) : 0, 4, dt);
    this.turn('head', task === 'stir' || task === 'chop' ? (this.look ? 0 : 0.18) : 0, this.look, Math.sin(t * 0.6) * 0.03);
    this.turn('chest', breath * 0.012);
    const up = this.plan.up ?? 0;
    body.position.y = up;

    const s = Math.sin(t * 6.2) * stride;
    if (task !== 'sit') {
      for (const [L, k] of [['L', 1], ['R', -1]] as const) {
        this.turn(`hip${L}`, -s * k * 0.55, 0, stride ? 0 : k * 0.06);
        this.turn(`knee${L}`, stride ? Math.max(0, Math.cos(t * 6.2) * k) * 0.85 : 0);
        this.turn(`ankle${L}`, 0, 0, stride ? 0 : -k * 0.06);
      }
      body.position.y = up + (stride ? Math.abs(Math.cos(t * 6.2)) * 0.03 : 0);
      this.turn('skirtF', -Math.abs(s) * 0.35);
      this.turn('skirtB', Math.abs(s) * 0.3);
    }
    switch (task) {
      case 'guard': {
        // At attention: the spear upright, its butt lifted and set down again as the hero comes by.
        this.salute = THREE.MathUtils.damp(this.salute, close && Math.hypot(dx, dz) < 5 ? 1 : 0, 7, dt);
        const k = this.salute;
        this.turn('shR', -0.32 - k * 0.55, 0, -0.16);
        this.turn('elR', -0.55 - k * 0.55);
        this.turn('wrR', 0.87 + k * 1.1);
        this.turn('shL', 0.03, 0, 0.1 + breath * 0.008);
        this.turn('elL', -0.12);
        break;
      }
      case 'stand':
        this.turn('shR', -0.32, 0, -0.18);
        this.turn('elR', -0.55);
        this.turn('wrR', 0.87);
        this.turn('shL', 0.05, 0, 0.12 + breath * 0.01);
        this.turn('elL', -0.2);
        break;
      case 'walk':
        this.turn('shR', s * 0.45, 0, -0.1);
        this.turn('elR', -0.3 - Math.max(0, -s) * 0.3);
        this.turn('shL', -s * 0.45, 0, 0.1);
        this.turn('elL', -0.3 - Math.max(0, s) * 0.3);
        break;
      case 'sit':
        body.position.y = -0.47;
        for (const [L, k] of [['L', 1], ['R', -1]] as const) {
          this.turn(`hip${L}`, -1.45, k * 0.16, 0);
          this.turn(`knee${L}`, 1.42);
          // Elbows on his knees, hands to the fire.
          this.turn(`sh${L}`, -0.75 + breath * 0.02, 0, k * 0.06);
          this.turn(`el${L}`, -0.75 + Math.sin(t * 2.1 + k) * 0.05);
        }
        this.turn('spine', 0.2);
        this.turn('skirtF', -1.35);
        break;
      case 'stir': {
        const [a, b] = [Math.sin(t * 2.4), Math.cos(t * 2.4)];
        this.turn('spine', 0.14);
        this.turn('shR', -0.75 + a * 0.12, b * 0.14, -0.05);
        this.turn('elR', -0.6 - a * 0.1);
        this.turn('wrR', 0.6);
        this.turn('shL', 0.15, 0, 0.5);
        this.turn('elL', -1.5, 0, -0.5);
        break;
      }
      case 'chop': {
        // Up slowly, down hard, a breath.
        const k = (t % 2.6) / 2.6;
        const up = k < 0.45 ? THREE.MathUtils.smoothstep(k, 0, 0.45) : k < 0.55 ? 1 - ((k - 0.45) / 0.1) ** 2 : 0;
        const bend = k > 0.52 ? 1 - THREE.MathUtils.smoothstep(k, 0.62, 1) : 0;
        this.turn('spine', 0.1 - up * 0.22 + bend * 0.38);
        for (const [L, side] of [['L', 1], ['R', -1]] as const) {
          this.turn(`sh${L}`, -0.55 - up * 2.1, 0, -side * 0.28);
          this.turn(`el${L}`, -0.35 - up * 0.75, 0, -side * 0.25);
        }
        this.turn('wrR', 0.45 - up * 0.3);
        break;
      }
    }
  }
}
