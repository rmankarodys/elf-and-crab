import { Sculpt, hew, ball, crystal, hoop, limb, skirt, spike, surface, type LimbPoint, type Paint, type V } from './sculpt';
import { arms, legs, type Limbs } from './figures';

/** The Crystal Cave's monsters, sculpted after the "Underworld Dwellers" art sheet. */

const IVORY = 0xf2e6c6;
const INK = 0x17131a;

export function spider(): Sculpt {
  const s = new Sculpt();
  const [fur, dark, pale] = [0xa0508c, 0x6a2f62, 0xd488b4]; // (warmer than the art: violet vanishes on the cave's floor)
  const facet: Paint = (_, n) => (n.y > 0.75 ? pale : n.y < -0.2 ? dark : fur);
  s.put('body', ball([0, 0.74, -0.56], [0.55, 0.52, 0.66], [0.25, 0, 0], 10), facet, { flat: true });
  s.put('body', ball([0, 0.52, 0.04], [0.32, 0.25, 0.32], [0, 0, 0], 8), dark, { flat: true });
  // Crystals grown into its back, a pale mark, bristles, and the spinneret.
  for (const [x, y, z, l, r] of [[0, 1.16, -0.6, 0.4, 0.12], [-0.2, 1.08, -0.42, 0.24, 0.08], [0.22, 1.08, -0.74, 0.28, 0.085], [0.05, 1.04, -0.95, 0.22, 0.075]]) s.put('body', crystal([x, y - 0.06, z], [x * 1.7, y + l, z - 0.12], r), (_, n) => (n.y > 0.3 ? 0xffc2ea : 0xff6fc4), { flat: true });
  for (const [x, y, z] of [[-0.42, 1.02, -0.5], [0.42, 1.02, -0.5], [-0.46, 0.92, -0.82], [0.46, 0.92, -0.82], [-0.28, 1.0, -1.02], [0.3, 0.98, -1.02]]) s.put('body', spike([x * 0.9, y - 0.08, z], [x * 1.35, y + 0.16, z - 0.06], 0.045, [0, 0, 0], 1, 3), dark);
  s.put('body', spike([0, 0.62, -1.1], [0, 0.55, -1.36], 0.1), pale);
  s.bone('head', [0, 0.5, 0.18]);
  const head = ball([0, 0.52, 0.38], [0.31, 0.27, 0.28], [0, 0, 0], 12);
  s.put('head', head, facet);
  s.both((k) => {
    s.eye('head', head, k, [k * 0.13, 0.55, 0.38], [k * 0.45, 0.45, 1], 0.115, { white: 0xff4fa8, lid: dark, slant: 0.65 });
    for (const [x, y] of [[0.07, 0.7], [0.2, 0.68]]) s.patch('head', head, [k * x, y, 0.38], [k * 0.4, 1, 0.8], [0.035, 0.035], 0xff7ac0, { lift: 0.8, sides: 6 });
    s.put('head', spike([k * 0.09, 0.38, 0.6], [k * 0.07, 0.16, 0.68], 0.055, [0, 0, 0.03]), IVORY);
    s.put('head', limb([[k * 0.2, 0.42, 0.52, 0.05], [k * 0.26, 0.36, 0.74, 0.045], [k * 0.16, 0.2, 0.86, 0.012]], { radial: 5 }), pale);
    // Tall, jointed legs: a pale knee above the back, a dark claw on the ground.
    [[-0.95, -0.24], [-0.4, -0.08], [0.28, 0.08], [0.86, 0.2]].forEach(([z, root], i) => {
      const name = `leg_${k}_${i}`;
      const out = i === 0 || i === 3 ? 0.82 : 1.0;
      s.bone(name, [k * 0.22, 0.52, root]);
      s.put(name, limb([[k * 0.2, 0.5, root, 0.075], [k * out * 0.62, 1.0, (z + root) * 0.55, 0.085]], { radial: 6, steps: 1 }), fur);
      s.put(name, limb([[k * out * 0.6, 1.0, (z + root) * 0.55, 0.09], [k * out * 0.9, 0.5, z * 0.88, 0.07], [k * out, 0, z, 0.008]], { radial: 6 }), (q) => (q.y > 0.85 ? pale : q.y < 0.3 ? dark : fur));
    });
  });
  return s;
}

export function ooze(): Sculpt {
  const s = new Sculpt();
  const [slime, light, dark] = [0x8fc83a, 0xc4ea72, 0x629a26];
  const body = limb([[0, 0.1, 0, 0.84, 0.76], [0, 0.26, 0, 0.72, 0.64], [0, 0.6, 0, 0.5, 0.45], [0.02, 0.98, -0.02, 0.41, 0.37], [0.1, 1.28, -0.05, 0.28, 0.27], [0.27, 1.46, -0.07, 0.13, 0.13]], { radial: 20, steps: 3, round: 0.6 });
  s.put('body', body, (q, n) => (q.y < 0.14 || n.y < -0.3 ? dark : n.x < -0.35 && n.z > 0.2 && q.y > 0.95 ? light : slime));
  for (const [a, r] of [[0.4, 0.16], [1.7, 0.13], [2.9, 0.18], [4.1, 0.14], [5.3, 0.17]]) s.put('body', ball([Math.sin(a) * 0.8, 0.08, Math.cos(a) * 0.72], [r * 1.5, r * 0.6, r * 1.3], [0, a, 0], 8), slime);
  s.put('body', limb([[-0.2, 0.52, 0.5, 0.045], [0.18, 0.3, 0.66, 0.05]], { radial: 6, steps: 1 }), 0x7c5638).put('body', limb([[0, 0.41, 0.6, 0.035], [0.02, 0.56, 0.58, 0.03]], { radial: 5, steps: 1 }), 0x7c5638);
  for (const [x, y, z, r] of [[-0.42, 0.42, 0.5, 0.06], [0.4, 0.56, 0.42, 0.05], [-0.3, 0.9, 0.5, 0.04], [0.2, 1.2, 0.5, 0.05]]) s.patch('body', body, [0, y, 0], [x, 0, z], [r, r * 1.2], dark, { sides: 8 });
  s.both((k) => s.eye('body', body, k, [k * 0.15, 0.98, 0], [k * 0.3, 0.35, 1], 0.115, { lid: dark, slant: 0.65 }));
  // A wicked grin.
  const lip = (x: number, y: number, r: number, out: number): readonly [number, number, number, number, number] => {
    const at = surface(body, [x, y, 0], [x * 0.7, 0.15, 1]);
    return [at.x, at.y, at.z + out, r, r * 0.5];
  };
  s.put('body', limb([lip(-0.21, 0.82, 0.02, 0), lip(-0.12, 0.73, 0.055, 0), lip(0, 0.7, 0.065, 0), lip(0.12, 0.73, 0.055, 0), lip(0.21, 0.82, 0.02, 0)], { radial: 6 }), INK, { ink: false });
  s.put('body', limb([lip(-0.15, 0.765, 0.02, 0.025), lip(0, 0.715, 0.036, 0.03), lip(0.15, 0.765, 0.02, 0.025)], { radial: 6 }), 0xfffdf2, { ink: false });
  // What it has swallowed: a rib cage of bones and a glinting crystal; and bubbles on its skin.
  s.put('body', limb([[-0.5, 0.36, 0.42, 0.05], [-0.62, 0.62, 0.3, 0.035], [-0.6, 0.82, 0.12, 0.05]], { radial: 6 }), IVORY);
  s.put('body', crystal([0.36, 0.7, -0.24], [0.66, 1.02, -0.36], 0.12), (_, n) => (n.y > 0.2 ? 0xb8f4ff : 0x5cc4e0), { flat: true });
  for (const [x, y, z, r] of [[0.56, 0.38, 0.36, 0.1], [-0.4, 0.76, -0.3, 0.09], [0.1, 0.56, -0.5, 0.12], [-0.66, 0.24, -0.2, 0.1], [0.34, 1.02, 0.18, 0.06]]) s.put('body', ball([x, y, z], r, [0, 0, 0], 7), light);
  s.bone('bob_0', [0.62, 1.24, 0]);
  s.put('bob_0', limb([[0.62, 1.16, 0, 0.09], [0.62, 1.28, 0, 0.065], [0.63, 1.42, 0, 0.008]], { radial: 8 }), slime);
  return s;
}

/** A toadstool: stalk from `at`, cap of radius `r` on its joint. */
function toadstool(s: Sculpt, bone: string, at: V, tall: number, r: number, lean: number, cap: number, under: number, spot: number): void {
  const top: V = [at[0] + lean, at[1] + tall, at[2]];
  s.put(bone, limb([[...at, r * 0.36], [...top, r * 0.3]], { radial: 8, steps: 1 }), IVORY);
  const hat = limb([[top[0], top[1] - r * 0.1, top[2], r, r], [top[0], top[1] + r * 0.18, top[2], r * 0.95, r * 0.95], [top[0], top[1] + r * 0.6, top[2], r * 0.6, r * 0.6], [top[0], top[1] + r * 0.78, top[2], r * 0.2, r * 0.2]], { radial: 14, round: 0.3 });
  s.put(bone, hat, (q, n) => (n.y < -0.4 ? under : q.y < top[1] ? under : cap));
  for (const [x, z] of [[0.5, 0.7], [-0.7, 0.4], [0.1, -0.8]]) s.patch(bone, hat, [top[0], top[1] + r * 0.1, top[2]], [x, 0.9, z], [r * 0.2, r * 0.17], spot, { lift: 0.3, sides: 8 });
}

export function sporecrawler(): Sculpt {
  const s = new Sculpt();
  const [shell, dark, light, legC] = [0x9c8038, 0x6f5a26, 0xbb9f50, 0x76553a];
  const [teal, tealDark, mint] = [0x4fb8a2, 0x2f8676, 0xa6ecd8];
  s.put('body', limb([[0, 0.46, -0.6, 0.28, 0.22], [0, 0.5, -0.2, 0.47, 0.34], [0, 0.48, 0.14, 0.42, 0.32]], { radial: 14 }), (_, n) => (n.y < -0.3 ? dark : n.y > 0.8 ? light : shell));
  toadstool(s, 'body', [0, 0.74, -0.2], 0.2, 0.36, 0, teal, tealDark, mint);
  toadstool(s, 'body', [-0.3, 0.68, -0.3], 0.12, 0.2, -0.12, teal, tealDark, mint);
  toadstool(s, 'body', [0.3, 0.68, -0.12], 0.12, 0.19, 0.12, teal, tealDark, mint);
  s.bone('head', [0, 0.46, 0.2]);
  const head = ball([0, 0.46, 0.34], [0.36, 0.29, 0.3], [0, 0, 0], 14);
  s.put('head', head, (_, n) => (n.y < -0.4 ? dark : shell));
  s.both((k) => {
    s.eye('head', head, k, [k * 0.16, 0.48, 0.34], [k * 0.4, 0.5, 1], 0.135, { white: 0x5cf0e2, lid: dark, slant: 0.65, tall: 1.15 });
    s.put('head', spike([k * 0.12, 0.28, 0.54], [k * 0.05, 0.2, 0.68], 0.05, [k * 0.04, 0, 0]), dark);
    [[-0.66, -0.36], [-0.08, -0.12], [0.5, 0.1]].forEach(([z, root], i) => {
      const name = `leg_${k}_${i}`;
      s.bone(name, [k * 0.32, 0.44, root]);
      s.put(name, limb([[k * 0.3, 0.44, root, 0.1], [k * 0.66, 0.6, (z + root) * 0.6, 0.12]], { radial: 7, steps: 1 }), legC);
      s.put(name, limb([[k * 0.65, 0.6, (z + root) * 0.6, 0.12], [k * 0.86, 0.32, z * 0.9, 0.1], [k * 0.88, 0, z, 0.01]], { radial: 7 }), (q) => (q.y < 0.25 ? 0x4c3524 : legC));
    });
  });
  // A swollen spore sac behind, ready to burst, ridges on its shell, and feelers.
  s.put('body', ball([0, 0.52, -0.82], [0.3, 0.27, 0.3], [0, 0, 0], 11), (_, n) => (n.y > 0.55 ? 0xe6f59a : 0xb6d24e));
  for (const [x, y, z] of [[0, 0.78, -0.86], [-0.2, 0.68, -0.96], [0.2, 0.68, -0.96], [0, 0.56, -1.12]]) s.put('body', ball([x, y, z], 0.06, [0, 0, 0], 6), 0x7e9a2c);
  for (const z of [0.12, -0.08, -0.5]) s.put('body', limb([[-0.38, 0.52, z, 0.03], [0, 0.82 - Math.abs(z) * 0.12, z, 0.045], [0.38, 0.52, z, 0.03]], { radial: 5 }), light);
  s.both((k) => s.put('head', limb([[k * 0.12, 0.7, 0.42, 0.035], [k * 0.24, 0.94, 0.56, 0.025], [k * 0.36, 0.98, 0.76, 0.02]], { radial: 5 }), legC).put('head', ball([k * 0.36, 0.98, 0.76], 0.06, [0, 0, 0], 7), mint));
  s.bone('bob_0', [0.5, 1.3, 0.1]).put('bob_0', ball([0.5, 1.3, 0.1], 0.075, [0, 0, 0], 8), teal);
  s.bone('bob_1', [-0.5, 1.12, -0.25]).put('bob_1', ball([-0.5, 1.12, -0.25], 0.05, [0, 0, 0], 8), mint);
  return s;
}

export function mushroom(): Sculpt {
  const s = new Sculpt();
  const [flesh, shade, cap, under, boot] = [0xead2a8, 0xc9a97c, 0xcf3526, 0x8f2018, 0x6d4a33];
  const o: Limbs = {
    hip: [0.24, 0.46, 0], knee: [0.3, 0.28, 0.02], foot: [0.34, 0, 0.02], shoulder: [0.42, 1.0, 0.02], elbow: [0.74, 0.86, 0.06], hand: [0.8, 0.6, 0.18],
    leg: [0.18, 0.16, 0.17], arm: [0.14, 0.17, 0.2], fist: 0.25, boot: [0.19, 0.34], thigh: boot, shin: boot, shoe: boot, sleeve: flesh, forearm: flesh, glove: flesh,
  };
  legs(s, o);
  arms(s, o);
  const body = limb([[0, 0.5, 0, 0.44, 0.38], [0, 0.72, 0.02, 0.52, 0.46], [0, 1.1, 0, 0.46, 0.42], [0, 1.44, 0, 0.4, 0.36]], { radial: 16, steps: 3 });
  s.put('body', body, (_, n) => (n.y < -0.3 ? shade : flesh));
  s.both((k) => s.eye('body', body, k, [k * 0.17, 1.06, 0], [k * 0.24, 0.3, 1], 0.145, { lid: shade, slant: 0.7 }));
  s.put('body', limb([[-0.13, 0.84, 0.44, 0.022], [0, 0.88, 0.47, 0.026], [0.13, 0.84, 0.44, 0.022]], { radial: 5 }), INK, { ink: false });
  // A ragged frill, a root beard, bark on its arms and a little one growing on its hip.
  s.put('body', skirt(1.34, 0.36, 1.14, 0.62, 9, 0.09, { squash: 0.92 }), IVORY);
  for (const [x, l] of [[-0.16, 0.2], [0, 0.3], [0.16, 0.22]]) s.put('body', spike([x, 0.8, 0.44], [x * 1.3, 0.8 - l, 0.52], 0.06, [0, 0, 0.04], 1, 4), shade);
  s.both((k) => {
    s.put(`forearm_${k}`, hoop([k * 0.76, 0.76, 0.1], 0.2, 0.035, { turn: [0.3, 0, k * 0.25] }), boot);
    s.put(`arm_${k}`, ball([k * 0.44, 1.04, 0.02], [0.2, 0.17, 0.2], [0, 0, 0], 8), shade);
  });
  toadstool(s, 'body', [-0.42, 0.68, 0.24], 0.16, 0.16, -0.06, cap, under, 0xf5dfb6);
  s.bone('head', [0, 1.36, 0]);
  const hat = limb([[0, 1.4, 0.14, 0.82, 0.76], [0, 1.52, 0.08, 0.82, 0.77], [0, 1.78, -0.04, 0.63, 0.6], [0, 2.02, -0.14, 0.35, 0.34], [0, 2.12, -0.18, 0.14, 0.14]], { radial: 20, steps: 3, round: 0.08 });
  s.put('head', hat, (_, n) => (n.y < -0.4 ? under : cap));
  for (const [x, y, z, r] of [[0, 1, 1.1, 0.2], [0.95, 0.6, 0.5, 0.16], [-0.95, 0.62, 0.6, 0.17], [0.55, 1, -0.8, 0.18], [-0.7, 0.8, -0.8, 0.16], [0.1, 0.35, -1, 0.13]]) s.patch('head', hat, [0, 1.42, 0], [x, y, z], [r, r * 0.86], 0xf5dfb6, { lift: 0.2 });
  // Gills underneath, and drops hanging from the rim.
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    s.put('head', limb([[Math.sin(a) * 0.4, 1.38, 0.1 + Math.cos(a) * 0.36, 0.022], [Math.sin(a) * 0.62, 1.37, 0.12 + Math.cos(a) * 0.56, 0.03]], { radial: 4, steps: 1 }), 0xe0a088, { ink: false });
    if (Math.cos(a) < 0.2) s.put('head', spike([Math.sin(a) * 0.78, 1.4, 0.13 + Math.cos(a) * 0.72], [Math.sin(a) * 0.8, 1.2, 0.13 + Math.cos(a) * 0.74], 0.05, [0, 0, 0], 1, 4), cap);
  }
  return s;
}

export function mold(): Sculpt {
  const s = new Sculpt();
  const [fur, dark, light, mint] = [0xaa72b4, 0x764684, 0xd0a0d2, 0x7fd8ae];
  const o: Limbs = {
    hip: [0.26, 0.5, 0], knee: [0.34, 0.32, 0.02], foot: [0.4, 0, 0.02], shoulder: [0.42, 1.52, 0], elbow: [0.84, 1.24, 0.04], hand: [0.94, 0.86, 0.14],
    leg: [0.26, 0.24, 0.23], arm: [0.2, 0.25, 0.28], fist: 0.24, boot: [0.23, 0.42], thigh: fur, shin: fur, shoe: dark, sleeve: fur, forearm: fur, glove: dark,
  };
  legs(s, o);
  arms(s, o);
  s.both((k) => {
    for (const [x, z] of [[0.78, 0.2], [0.96, 0.24], [1.12, 0.12]]) s.put(`forearm_${k}`, spike([k * (0.94 + (x - 0.94) * 0.7), 0.84, z * 0.8], [k * x, 0.5, z], 0.13), dark);
    s.put(`arm_${k}`, spike([k * 0.62, 1.5, 0], [k * 0.98, 1.44, -0.06], 0.17, [0, 0.06, 0], 0.7), light);
  });
  const body = limb([[0, 0.56, 0, 0.5, 0.42], [0, 0.9, 0, 0.58, 0.48], [0, 1.4, 0, 0.52, 0.44], [0, 1.6, 0, 0.44, 0.38]], { radial: 16, steps: 3 });
  s.put('body', body, (_, n) => (n.y < -0.2 ? dark : fur));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    s.put('body', spike([Math.sin(a) * 0.46, 0.72, Math.cos(a) * 0.38], [Math.sin(a) * 0.56, i % 2 ? 0.3 : 0.4, Math.cos(a) * 0.46], 0.17, [Math.sin(a) * 0.05, 0, Math.cos(a) * 0.05], 0.8), i % 2 ? dark : fur);
  }
  s.bone('head', [0, 1.55, 0]);
  const head = limb([[0, 1.55, 0, 0.46, 0.4], [0, 1.8, 0.02, 0.42, 0.38], [0, 2.06, -0.02, 0.28, 0.26], [0, 2.34, -0.06, 0.012]], { radial: 16, steps: 3 });
  s.put('head', head, (_, n) => (n.y > 0.7 ? light : fur));
  s.both((k) => s.put('head', spike([k * 0.34, 1.74, -0.04], [k * 0.62, 1.54, -0.08], 0.2, [0, 0.03, 0], 0.7), fur).put('head', spike([k * 0.2, 2.0, -0.08], [k * 0.4, 2.12, -0.2], 0.12, [0, 0, 0], 0.7), light));
  // A ragged black hollow for a face.
  s.patch('head', head, [0, 1.76, 0], [0, 0.2, 1], [0.3, 0.17], INK, { lift: 0.16 });
  for (const [x, up] of [[-0.22, 1], [0.22, 1], [0, 1], [-0.13, -1], [0.13, -1]]) {
    const at = surface(head, [x, 1.76 + up * 0.08, 0], [x * 0.5, 0.2, 1]);
    s.put('head', spike([at.x, at.y, at.z - 0.03], [at.x * 1.1, at.y + up * 0.17, at.z - up * 0.05], 0.08, [0, 0, 0.01], 0.4, 4), INK, { ink: false });
  }
  const hollow = surface(head, [0, 1.76, 0], [0, 0.2, 1]);
  s.both((k) => {
    s.put('head', ball([k * 0.125, 1.77, hollow.z + 0.03], [0.095, 0.05, 0.03], [-0.2, 0, k * 0.45], 9), 0xffb733, { ink: false });
    s.put('head', ball([k * 0.105, 1.765, hollow.z + 0.052], [0.026, 0.036, 0.02], [0, 0, 0], 7), INK, { ink: false });
  });
  const clump = (bone: string, x: number, y: number, z: number, r: number) => [[0, 0], [1, 0.2], [-0.9, 0.3], [0.3, 1], [-0.3, -0.9]].forEach(([a, b]) => s.put(bone, ball([x + a * r * 0.7, y + b * r * 0.7, z], r * 0.62, [0, 0, 0], 8), mint));
  clump('head', -0.24, 2.02, 0.16, 0.16);
  clump('body', 0.32, 0.92, 0.36, 0.19);
  clump('body', -0.3, 1.2, -0.36, 0.2);
  clump('arm_-1', -0.68, 1.5, 0.12, 0.13);
  // Shaggy brows over the hollow, a mane down its back, and toadstools on its shoulder.
  s.both((k) => s.put('head', spike([k * 0.08, 1.95, 0.36], [k * 0.36, 2.06, 0.34], 0.1, [0, 0.03, 0.03], 0.7, 4), dark));
  for (const [y, z, l] of [[1.98, -0.24, 0.26], [1.7, -0.36, 0.34], [1.4, -0.42, 0.34], [1.08, -0.44, 0.3]]) s.put(y > 1.6 ? 'head' : 'body', spike([0, y, z], [0, y + 0.1, z - l], 0.17, [0, 0.05, 0], 0.7, 5), light);
  toadstool(s, 'arm_1', [0.52, 1.6, 0.02], 0.2, 0.17, 0.05, 0x4fb8a2, 0x2f8676, 0xa6ecd8);
  toadstool(s, 'arm_1', [0.68, 1.5, -0.1], 0.13, 0.11, 0.06, 0x4fb8a2, 0x2f8676, 0xa6ecd8);
  return s;
}

export const caveworm = (): Sculpt => hew(() => {
  const s = new Sculpt();
  const [skin, dark, light, plum] = [0x4a4fae, 0x2b2c74, 0x7480d8, 0x4a1030];
  // Each ring is dark where it tucks under the one above.
  const ring = (y: number): Paint => (q, n) => (n.y < -0.3 ? dark : n.y > 0.55 && q.y > y ? light : skin);
  // The burst ground: slabs thrown up in a rim, higher at the back.
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    const r = 0.46 + (i % 3) * 0.1;
    const back = 1 - Math.cos(a);
    s.put('body', ball([Math.sin(a) * 1.45, 0.14 + back * 0.08, Math.cos(a) * 1.4], [r * 1.1, r * (0.8 + back * 0.15), r * 0.95], [i, a, i * 2], 6), (_, n) => (n.y > 0.4 ? 0x8d8692 : n.y > -0.1 ? 0x6b6572 : 0x514c5a), { flat: true });
  }
  s.put('body', ball([0, 0.45, -0.1], [1.2, 0.86, 1.16], [0, 0, 0], 20), ring(0.5));
  s.put('body', ball([0, 1.3, -0.34], [1.1, 0.78, 1.06], [-0.12, 0, 0], 20), ring(1.3));
  s.bone('neck', [0, 1.7, -0.36]);
  s.put('neck', ball([0, 2.12, -0.42], [1.02, 0.76, 0.98], [0.06, 0, 0], 20), ring(2.12));
  s.put('neck', ball([0, 2.88, -0.22], [0.98, 0.76, 0.94], [0.5, 0, 0], 20), ring(2.88));
  s.bone('head', [0, 3.3, 0], 'neck');
  const head = limb([[0, 3.56, -0.5, 0.8, 0.8], [0, 3.72, 0.05, 1.08, 1.02], [0, 3.86, 0.7, 1.12, 1.06], [0, 3.98, 1.22, 1.0, 0.96]], { radial: 22, steps: 3, round: 0.12 });
  s.put('head', head, (_, n) => (n.y < -0.45 ? dark : n.y > 0.7 ? light : skin));
  // The maw: a thick lip, a red gullet going dark, and a few great fangs.
  const m = { y: 4.02, z: 1.33, tilt: 0.42 };
  const at = (a: number, r: number, out: number): V => [Math.sin(a) * r, m.y + Math.cos(a) * r * 0.92 + out * m.tilt, m.z + out - Math.cos(a) * r * m.tilt];
  const lip: LimbPoint[] = [];
  // (Seven corners: a beak of stone more than a mouth.)
  for (let i = 0; i <= 7; i++) lip.push([...at((i / 7) * Math.PI * 2, i % 7 ? 0.96 : 1.08, 0.02), 0.17]);
  s.put('head', limb(lip, { radial: 7, steps: 1 }), dark);
  for (const [r, out, c] of [[0.84, 0.03, 0x9c2a4e], [0.64, 0.05, plum], [0.4, 0.07, 0x1c0612]] as const) s.put('head', limb([[...at(0, 0, out), r, r * 0.95], [...at(0, 0, out + 0.012), r, r * 0.95]], { radial: 20, steps: 1, round: 0.02 }), c, { ink: false });
  for (const [a, l, r] of [[-0.95, 0.42, 0.17], [-0.42, 0.5, 0.18], [0.42, 0.5, 0.18], [0.95, 0.42, 0.17], [Math.PI - 0.7, 0.44, 0.18], [Math.PI, 0.32, 0.14], [Math.PI + 0.7, 0.44, 0.18], [Math.PI / 2 + 0.1, 0.28, 0.13], [-Math.PI / 2 - 0.1, 0.28, 0.13]]) s.put('head', spike(at(a, 0.84, 0.06), at(a * 0.92 + (a > 1.5 ? 0.25 : 0), 0.84 - l, 0.24), r, [0, 0, 0.08], 1, 6), IVORY);
  s.both((k) => {
    s.eye('head', head, k, [k * 0.62, 4.5, 0.42], [k * 0.7, 0.95, 0.75], 0.33, { white: 0xffa31a, lid: dark, slant: 0.75 });
    // Feelers at the corners of its mouth, plates of crystal down its sides.
    s.put('head', limb([[k * 0.95, 3.42, 0.8, 0.2], [k * 1.36, 3.2, 1.2, 0.13], [k * 1.46, 3.34, 1.72, 0.01]], { radial: 7 }), dark);
    for (const [bone, x, y, z, l] of [['body', 1.0, 1.34, -0.5, 0.62], ['neck', 0.92, 2.2, -0.62, 0.68], ['neck', 0.88, 2.98, -0.46, 0.58]] as const) {
      s.put(bone, crystal([k * x * 0.86, y - 0.06, z], [k * (x + l * 0.85), y + l * 0.72, z - 0.34], 0.27), (_, n) => (n.y > 0.2 ? 0xd59bff : k * n.x > 0.5 ? 0xa45cf0 : 0x7a38cc), { flat: true });
      s.put(bone, crystal([k * x * 0.9, y - 0.14, z + 0.3], [k * (x + l * 0.5), y + l * 0.26, z + 0.34], 0.15), (_, n) => (n.y > 0.2 ? 0xd59bff : 0x9048de), { flat: true });
    }
  });
  // Its soft front: a pale band on each ring.
  for (const [bone, y, z, w, tip] of [['body', 0.86, 0.83, 0.62, 0], ['body', 1.42, 0.67, 0.6, 0], ['neck', 2.16, 0.5, 0.56, 0], ['neck', 2.8, 0.62, 0.52, 0.5]] as const) s.put(bone, ball([0, y, z], [w, 0.25, 0.1], [tip, 0, 0], 12), 0xb49ae0, { ink: false });
  // A crest from its brow down its back.
  for (const [bone, y, z, l] of [['head', 4.72, -0.05, 0.72], ['head', 4.3, -0.7, 0.66], ['neck', 3.2, -1.02, 0.6], ['neck', 2.3, -1.3, 0.56], ['body', 1.4, -1.3, 0.5]] as const) s.put(bone, spike([0, y, z], [0, y + l * 0.8, z - l * 0.8], 0.27, [0, 0.08, 0], 0.7, 6), dark);
  return s;
});
