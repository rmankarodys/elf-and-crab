import { Sculpt, hew, ball, block, crystal, drum, limb, spike, type LimbPoint, type Paint, type V } from './sculpt';
import { arms, legs, type Limbs } from './figures';

/**
 * Fire, wind, water and stone, sculpted after the "Nature Elements" art sheet. On top of the usual
 * joints (figures.ts): flame_<n> flicker, spin_<n> whirl and bob_<n> hang in the air.
 */

const INK = 0x1a1416;

/** A small fire spirit. */
export function fire(): Sculpt {
  const s = new Sculpt();
  const [flame, deep, gold, coal] = [0xf06a18, 0xc23c0c, 0xffc242, 0x38323a];
  const o: Limbs = {
    hip: [0.17, 0.66, 0], knee: [0.28, 0.42, 0.04], foot: [0.34, 0, 0.02], shoulder: [0.3, 1.12, 0], elbow: [0.6, 0.92, 0.02], hand: [0.7, 0.66, 0.16],
    leg: [0.14, 0.13, 0.13], arm: [0.12, 0.13, 0.17], fist: 0.21, boot: [0.17, 0.34], thigh: flame, shin: coal, shoe: coal, sleeve: flame, forearm: (q) => (q.y < 0.76 ? deep : flame), glove: flame,
  };
  legs(s, o);
  arms(s, o);
  s.put('body', limb([[0, 0.66, 0, 0.23, 0.19], [0, 0.88, 0, 0.25, 0.2], [0, 1.12, 0, 0.35, 0.25], [0, 1.24, 0, 0.24, 0.2]], { radial: 12 }), (_, n) => (n.y < -0.3 ? deep : flame));
  s.both((k) => {
    s.put(`forearm_${k}`, spike([k * 0.62, 0.92, -0.04], [k * 0.84, 1.18, -0.16], 0.1), gold).put(`arm_${k}`, spike([k * 0.36, 1.2, -0.04], [k * 0.56, 1.46, -0.12], 0.11), flame);
    s.put(`shin_${k}`, drum([k * 0.29, 0.34, 0.03], [k * 0.28, 0.44, 0.04], 0.17, 0.185, 8), coal, { flat: true });
  });
  s.bone('head', [0, 1.22, 0]);
  const head = limb([[0, 1.28, 0.02, 0.23, 0.22], [0, 1.44, 0.02, 0.33, 0.3], [0, 1.62, 0, 0.29, 0.27], [0, 1.76, -0.04, 0.15, 0.15]], { radial: 14, steps: 3 });
  s.put('head', head, (q, n) => (n.z > 0.35 && q.y < 1.6 && q.y > 1.24 + Math.abs(q.x) * 0.3 ? gold : flame));
  for (const x of [-0.16, 0, 0.16]) s.put('head', spike([x, 1.58, 0.22 - Math.abs(x) * 0.4], [x * 0.7, 1.8, 0.2 - Math.abs(x) * 0.3], 0.09, [0, 0, 0.03], 0.5), x ? gold : flame, { ink: false });
  s.both((k) => s.eye('head', head, k, [k * 0.125, 1.44, 0.04], [k * 0.22, 0.25, 1], 0.1, { lid: deep, slant: 0.7 }));
  s.put('head', limb([[-0.09, 1.3, 0.28, 0.016], [0, 1.33, 0.315, 0.02], [0.09, 1.3, 0.28, 0.016]], { radial: 5 }), INK, { ink: false });
  // The burning crown: every tongue flickers by itself.
  const tongues: [V, V, number, V, number][] = [
    [[0, 1.62, -0.04], [0.06, 2.24, -0.08], 0.22, [-0.1, 0, 0], flame], [[-0.2, 1.52, -0.04], [-0.42, 2.0, -0.08], 0.17, [-0.09, 0, 0], flame], [[0.22, 1.52, -0.04], [0.4, 1.94, -0.1], 0.16, [0.09, 0, 0], flame],
    [[0, 1.5, -0.2], [-0.05, 2.02, -0.42], 0.2, [0.05, 0, -0.08], deep], [[-0.28, 1.4, -0.05], [-0.56, 1.66, -0.14], 0.12, [-0.03, -0.04, 0], gold], [[0.28, 1.4, -0.05], [0.54, 1.62, -0.16], 0.12, [0.03, -0.04, 0], gold],
  ];
  tongues.forEach(([a, b, r, bend, c], i) => {
    s.bone(`flame_${i}`, a, 'head');
    s.put(`flame_${i}`, spike(a, b, r, bend, 0.8, 7), c);
  });
  // Cracks of light in its chest and shins, and sparks and coals that hang round it.
  s.put('body', limb([[-0.12, 1.14, 0.24, 0.02], [0, 1.02, 0.26, 0.03], [0.05, 0.86, 0.22, 0.016]], { radial: 5 }), 0xffe28a, { ink: false }).put('body', limb([[0.02, 1.0, 0.255, 0.024], [0.16, 1.08, 0.22, 0.012]], { radial: 5, steps: 1 }), 0xffe28a, { ink: false });
  s.both((k) => {
    s.put(`shin_${k}`, limb([[k * 0.28, 0.36, 0.17, 0.018], [k * 0.31, 0.22, 0.16, 0.022], [k * 0.28, 0.1, 0.24, 0.014]], { radial: 5 }), gold, { ink: false });
    s.put('body', spike([k * 0.12, 1.1, -0.2], [k * 0.3, 1.36, -0.44], 0.12, [0, -0.04, 0], 0.7, 5), deep).put(`forearm_${k}`, spike([k * 0.72, 0.8, 0.06], [k * 0.92, 0.98, 0.0], 0.075, [0, 0, 0], 1, 5), deep);
  });
  [[0.78, 1.5, 0.1, 0.06], [-0.74, 1.3, 0.2, 0.05], [0.5, 1.98, -0.24, 0.045], [-0.6, 1.9, -0.1, 0.055]].forEach(([x, y, z, r], i) => {
    s.bone(`bob_${i}`, [x, y, z]).put(`bob_${i}`, i % 2 ? crystal([x, y - r, z], [x, y + r * 1.6, z], r) : spike([x, y - r, z], [x + 0.03, y + r * 3, z], r, [0, 0, 0], 1, 5), i % 2 ? coal : gold);
  });
  return s;
}

/**
 * The Inferno: a hunched giant of fire in a broken crust of cooling rock. Small spiteful face low between huge
 * shoulders, horns, fists of stone, a furnace for a heart. Joints as the fire spirit's.
 */
export const inferno = (): Sculpt => hew(() => {
  const s = new Sculpt();
  const [flame, deep, gold, hot, coal, rock, edge] = [0xf2640f, 0xb8300a, 0xffbc38, 0xffeb9a, 0x2c262c, 0x43353a, 0x65505a];
  const stone: Paint = (_, n) => (n.y > 0.45 ? edge : n.y < -0.35 ? coal : rock);
  const o: Limbs = {
    hip: [0.2, 0.62, 0], knee: [0.32, 0.38, 0.05], foot: [0.37, 0, 0.02], shoulder: [0.5, 1.28, 0], elbow: [0.84, 0.98, 0.04], hand: [0.9, 0.6, 0.22],
    leg: [0.17, 0.15, 0.15], arm: [0.18, 0.15, 0.18], fist: 0.27, boot: [0.2, 0.4], thigh: flame, shin: deep, shoe: rock, sleeve: flame, forearm: (q) => (q.y < 0.74 ? deep : flame), glove: rock,
  };
  legs(s, o);
  arms(s, o);
  s.put('body', limb([[0, 0.6, 0, 0.28, 0.23], [0, 0.86, 0.02, 0.33, 0.27], [0, 1.18, 0.03, 0.5, 0.36], [0, 1.4, 0, 0.36, 0.28]], { radial: 16, steps: 3 }), (q, n) => (n.y < -0.3 ? deep : n.z > 0.6 && Math.abs(q.x) < 0.16 ? gold : flame));
  // The heart, and the slabs of crust it shines between.
  s.put('body', ball([0, 1.12, 0.33], [0.15, 0.17, 0.08], [0, 0, 0], 10), gold, { ink: false }).put('body', ball([0, 1.12, 0.38], [0.09, 0.11, 0.06], [0, 0, 0], 8), hot, { ink: false });
  s.both((k) => {
    s.put('body', ball([k * 0.27, 1.24, 0.27], [0.21, 0.17, 0.13], [-0.25, k * 0.35, k * 0.25], 6), stone, { flat: true });
    s.put('body', ball([k * 0.24, 0.96, 0.24], [0.15, 0.11, 0.1], [0, k * 0.35, -k * 0.35], 6), stone, { flat: true });
    s.put('body', ball([k * 0.24, 1.2, -0.27], [0.24, 0.26, 0.14], [0.2, -k * 0.3, 0], 6), stone, { flat: true });
    // Shoulders like boulders, spiked, fire breaking out behind them.
    s.put(`arm_${k}`, drum([k * 0.5, 1.2, 0], [k * 0.66, 1.58, -0.02], 0.4, 0.24, 5), stone, { flat: true }).put(`arm_${k}`, drum([k * 0.6, 1.1, 0.02], [k * 0.7, 1.3, 0.02], 0.27, 0.33, 5), stone, { flat: true });
    for (const [x, y, z, l] of [[0.66, 1.52, 0.12, 0.34], [0.74, 1.48, -0.12, 0.44]]) s.put(`arm_${k}`, crystal([k * x, y, z], [k * (x + l * 0.62), y + l, z - 0.05], 0.11), stone, { flat: true });
    // Fists of stone, cracked and glowing, fire at the wrist.
    s.put(`forearm_${k}`, drum([k * 0.92, 0.34, 0.26], [k * 0.88, 0.82, 0.16], 0.27, 0.34, 5), stone, { flat: true });
    for (const x of [0.74, 0.91, 1.08]) s.put(`forearm_${k}`, block([k * x, 0.48, 0.46], [0.15, 0.22, 0.2], [0.35, k * 0.1, 0]), stone, { flat: true });
    s.put(`forearm_${k}`, limb([[k * 0.74, 0.76, 0.42, 0.022], [k * 0.88, 0.68, 0.49, 0.036], [k * 1.02, 0.74, 0.42, 0.018]], { radial: 5 }), gold, { ink: false });
    for (const [x, z] of [[1.02, 0.02], [0.8, -0.04], [0.98, -0.12]]) s.put(`forearm_${k}`, spike([k * x, 0.78, z + 0.06], [k * (x + (x - 0.86) * 0.9), 1.06, z - 0.12], 0.1, [0, 0, 0], 0.8, 5), x > 1 ? gold : flame);
    s.put(`shin_${k}`, drum([k * 0.33, 0.26, 0.04], [k * 0.31, 0.42, 0.05], 0.21, 0.23, 7), stone, { flat: true });
    s.put(`shin_${k}`, limb([[k * 0.36, 0.24, 0.23, 0.02], [k * 0.34, 0.14, 0.32, 0.028], [k * 0.4, 0.08, 0.4, 0.016]], { radial: 5 }), gold, { ink: false });
  });
  s.put('body', drum([0, 0.58, 0], [0, 0.72, 0.01], 0.31, 0.33, 9), stone, { flat: true });
  // The head sits low and forward.
  s.bone('head', [0, 1.36, 0.08]);
  const head = limb([[0, 1.36, 0.14, 0.25, 0.23], [0, 1.52, 0.14, 0.33, 0.3], [0, 1.68, 0.1, 0.28, 0.27], [0, 1.8, 0.04, 0.15, 0.15]], { radial: 16, steps: 3 });
  s.put('head', head, (q, n) => (n.z > 0.3 && q.y < 1.66 && q.y > 1.3 + Math.abs(q.x) * 0.3 ? gold : flame));
  s.put('head', limb([[-0.17, 1.33, 0.375, 0.02], [-0.09, 1.38, 0.425, 0.034], [0, 1.395, 0.44, 0.038], [0.09, 1.38, 0.425, 0.034], [0.17, 1.33, 0.375, 0.02]], { radial: 7, steps: 3 }), 0x4a0e05, { ink: false });
  s.both((k) => {
    s.eye('head', head, k, [k * 0.14, 1.54, 0.16], [k * 0.25, 0.25, 1], 0.115, { lid: deep, slant: 0.75, white: 0xfff3b8 });
    // Horns: out, round and up, their tips still hot.
    s.put('head', limb([[k * 0.24, 1.66, 0.1, 0.12], [k * 0.52, 1.76, 0.14, 0.1], [k * 0.66, 1.98, 0.22, 0.065], [k * 0.58, 2.24, 0.3, 0.006]], { radial: 7, steps: 3 }), (q) => (q.y > 2.06 ? flame : coal), { flat: true });
  });
  // The burning crown and mane: every tongue flickers by itself.
  const tongues: [V, V, number, V, number][] = [
    [[0, 1.7, 0.0], [0.05, 2.36, -0.1], 0.25, [-0.12, 0, 0], flame], [[-0.2, 1.62, -0.02], [-0.36, 2.14, -0.14], 0.2, [-0.09, 0, 0], flame], [[0.2, 1.62, -0.02], [0.38, 2.08, -0.16], 0.2, [0.09, 0, 0], flame],
    [[0, 1.55, -0.16], [-0.06, 2.12, -0.52], 0.25, [0.05, 0, -0.1], deep], [[0.04, 1.72, 0.14], [-0.04, 2.08, 0.16], 0.14, [0.06, 0, 0.03], gold],
  ];
  tongues.forEach(([a, b, r, bend, c], i) => {
    s.bone(`flame_${i}`, a, 'head').put(`flame_${i}`, spike(a, b, r, bend, 0.8, 8), c);
  });
  s.both((k) => {
    const i = k > 0 ? 5 : 6;
    s.bone(`flame_${i}`, [k * 0.3, 1.3, -0.26]).put(`flame_${i}`, spike([k * 0.3, 1.3, -0.26], [k * 0.52, 1.86, -0.62], 0.21, [k * 0.08, -0.05, -0.05], 0.8, 8), k > 0 ? flame : deep);
  });
  // Coals and sparks that hang round him.
  [[1.02, 1.74, 0.1, 0.08], [-0.98, 1.62, 0.2, 0.07], [0.72, 2.16, -0.3, 0.055], [-0.8, 2.12, -0.1, 0.06]].forEach(([x, y, z, r], i) => {
    s.bone(`bob_${i}`, [x, y, z]).put(`bob_${i}`, i % 2 ? crystal([x, y - r, z], [x, y + r * 1.6, z], r) : spike([x, y - r, z], [x + 0.03, y + r * 3, z], r, [0, 0, 0], 1, 5), i % 2 ? coal : gold);
  });
  return s;
});

export function wind(): Sculpt {
  const s = new Sculpt();
  const [pale, blue, deep, white] = [0x86b4ee, 0x5a8ade, 0x3a62b4, 0xcfe4ff];
  // A twister of stacked whorls, each turning at its own pace, thinner and further off the line as they go down.
  const whorls: [number, number, number, number][] = [[0.04, 0.26, 0.06, 0.05], [0.32, 0.36, 0.13, -0.03], [0.68, 0.46, 0.21, 0.05], [1.1, 0.5, 0.32, 0.0]];
  whorls.forEach(([y, tall, r, x], i) => {
    s.bone(`spin_${i}`, [x, y, 0]);
    s.put(`spin_${i}`, limb([[x * 0.6, y, 0, r * 0.7], [x, y + tall * 0.6, 0, r * 1.05], [x, y + tall, 0, r * 1.12]], { radial: 10, round: 0.2 }), i % 2 ? pale : blue);
    // A ribbon round each, so you can see it whirl.
    const pts: LimbPoint[] = [];
    for (let j = 0; j <= 10; j++) {
      const a = (j / 10) * Math.PI * 1.7;
      pts.push([x + Math.sin(a) * r * 1.16, y + tall * (0.35 + j * 0.055), Math.cos(a) * r * 1.16, 0.012 + Math.sin((j / 10) * Math.PI) * r * 0.32]);
    }
    s.put(`spin_${i}`, limb(pts, { radial: 6 }), i % 2 ? deep : white);
  });
  s.bone('head', [0, 1.5, 0]);
  const head = limb([[0, 1.5, 0, 0.38, 0.35], [0, 1.72, 0.02, 0.48, 0.44], [0, 1.98, 0, 0.5, 0.46]], { radial: 16, steps: 3, round: 0.3 });
  s.put('head', head, (_, n) => (n.y < -0.3 ? deep : pale));
  s.both((k) => s.eye('head', head, k, [k * 0.17, 1.8, 0], [k * 0.22, 0.2, 1], 0.125, { lid: deep, slant: 0.68 }));
  // The broad, tilted brim whirls above the face.
  s.bone('spin_9', [0, 2.12, 0], 'head');
  s.put('spin_9', limb([[0.02, 2.06, -0.08, 0.52, 0.48], [0, 2.17, -0.1, 0.62, 0.56], [-0.02, 2.28, -0.12, 0.54, 0.5]], { radial: 16, round: 0.2 }), (_, n) => (n.y > 0.7 ? white : blue));
  s.put('spin_9', limb([[-0.6, 2.14, 0.06, 0.02], [-0.28, 2.2, 0.45, 0.06], [0.28, 2.24, 0.44, 0.06], [0.6, 2.26, -0.02, 0.02]], { radial: 6 }), white).put('spin_9', spike([0.55, 2.2, -0.4], [0.98, 2.16, -0.75], 0.12, [0.12, 0, 0]), pale);
  s.both((k) => {
    s.bone(`arm_${k}`, [k * 0.5, 1.42, 0]);
    s.put(`arm_${k}`, limb([[k * 0.62, 1.62, 0, 0.02], [k * 0.96, 1.52, 0.04, 0.14, 0.12], [k * 1.04, 1.2, 0.12, 0.17, 0.14], [k * 0.86, 0.98, 0.22, 0.13, 0.1], [k * 0.66, 1.0, 0.26, 0.015]], { radial: 9 }), (_, n) => (n.y < -0.3 ? blue : pale));
  });
  [[0.8, 1.95, 0.1], [-0.78, 0.6, 0.1], [0.55, 0.45, -0.3]].forEach(([x, y, z], i) => {
    s.bone(`bob_${i}`, [x, y, z]);
    s.put(`bob_${i}`, limb([[x - 0.09, y - 0.1, z, 0.008], [x, y, z, 0.075, 0.014], [x + 0.08, y + 0.12, z, 0.006]], { radial: 6 }), 0x5a9a3c);
  });
  // What it has picked up on its way: stones and a branch whirling with it; and a bolt of the storm on its brow.
  for (const [i, a, y, d] of [[1, 0.4, 0.5, 0.34], [2, 2.6, 0.96, 0.44], [3, 4.4, 1.32, 0.56], [2, 5.2, 0.8, 0.42]]) s.put(`spin_${i}`, ball([Math.sin(a) * d, y, Math.cos(a) * d], [0.09, 0.07, 0.08], [a, a, 0], 5), 0x7a8496, { flat: true });
  s.put('spin_3', limb([[0.4, 1.2, 0.36, 0.03], [0.6, 1.34, 0.1, 0.025], [0.62, 1.5, -0.2, 0.012]], { radial: 5 }), 0x6b4a2b).put('spin_3', spike([0.6, 1.36, 0.08], [0.8, 1.46, 0.12], 0.045, [0, 0, 0], 0.3, 4), 0x5a9a3c);
  s.put('head', limb([[0.02, 2.04, 0.47, 0.03, 0.015], [-0.05, 1.95, 0.5, 0.035, 0.015], [0.04, 1.93, 0.5, 0.03, 0.015], [-0.02, 1.82, 0.5, 0.008]], { radial: 4, steps: 1 }), 0xffe26a, { ink: false });
  s.both((k) => s.put('head', limb([[k * 0.4, 1.66, 0.16, 0.08], [k * 0.62, 1.58, 0, 0.07], [k * 0.72, 1.7, -0.16, 0.01]], { radial: 7 }), white));
  return s;
}

export function water(): Sculpt {
  const s = new Sculpt();
  const [sea, deep, foam, glint] = [0x2a93a6, 0x1a6a80, 0xbceef0, 0x7fd6de];
  // A spreading pool, and a body rising out of it like a wave.
  s.put('body', limb([[0, 0.05, 0, 0.8, 0.7], [0, 0.12, 0, 0.62, 0.54], [0, 0.42, -0.04, 0.3, 0.28], [0, 0.85, -0.02, 0.31, 0.27], [0, 1.2, 0, 0.4, 0.31], [0, 1.45, 0, 0.32, 0.27]], { radial: 16, steps: 3, round: 0.4 }), (q, n) => (n.x > 0.55 && q.y > 0.5 && q.y < 1.3 ? glint : q.y < 0.11 || n.y < -0.3 ? deep : sea));
  for (const [a, r] of [[0.5, 0.2], [2.0, 0.17], [3.4, 0.22], [4.7, 0.18]]) s.put('body', ball([Math.sin(a) * 0.74, 0.06, Math.cos(a) * 0.64], [r * 1.5, 0.07, r * 1.2], [0, a, 0], 8), glint);
  s.bone('head', [0, 1.4, 0]);
  const head = limb([[0, 1.42, 0, 0.29, 0.27], [0, 1.64, 0.03, 0.38, 0.35], [0, 1.86, 0, 0.36, 0.34]], { radial: 16, steps: 3 });
  s.put('head', head, (_, n) => (n.y < -0.4 ? deep : sea));
  s.both((k) => s.eye('head', head, k, [k * 0.145, 1.64, 0.02], [k * 0.2, 0.22, 1], 0.115, { lid: deep, slant: 0.68 }));
  // The breaking crest, curling to one side.
  s.put('head', limb([[0.36, 1.86, 0.04, 0.12, 0.22], [0.12, 2.1, 0.04, 0.24, 0.32], [-0.26, 2.14, 0, 0.25, 0.32], [-0.6, 1.94, 0, 0.19, 0.25], [-0.66, 1.66, 0.02, 0.1, 0.13], [-0.54, 1.54, 0.04, 0.02]], { radial: 10, steps: 3 }), (_, n) => (n.y < -0.25 ? glint : foam));
  for (const [x, y, r] of [[0.38, 1.94, 0.13], [0.24, 2.18, 0.12], [-0.1, 2.34, 0.13], [-0.42, 2.28, 0.12]]) s.put('head', ball([x, y, 0.08], r, [0, 0, 0], 8), foam);
  s.both((k) => {
    s.bone(`arm_${k}`, [k * 0.32, 1.26, 0]);
    s.put(`arm_${k}`, limb([[k * 0.26, 1.26, 0, 0.15], [k * 0.62, 1.2, 0.06, 0.15], [k * 0.84, 0.94, 0.14, 0.18], [k * 0.82, 0.68, 0.24, 0.17], [k * 0.64, 0.6, 0.32, 0.03]], { radial: 9 }), (q, n) => (n.x * k > 0.5 && q.y > 0.7 ? glint : sea));
    s.put(`arm_${k}`, limb([[k * 0.72, 0.6, 0.28, 0.06], [k * 0.86, 0.56, 0.3, 0.09], [k * 0.98, 0.72, 0.22, 0.04]], { radial: 7 }), foam);
  });
  [[0.86, 1.8, 0.05, 0.08], [-0.92, 1.3, 0.1, 0.06], [0.62, 2.16, -0.1, 0.05]].forEach(([x, y, z, r], i) => {
    s.bone(`bob_${i}`, [x, y, z]).put(`bob_${i}`, limb([[x, y - r * 0.5, z, r], [x, y + r * 0.7, z, r * 0.7], [x, y + r * 2.4, z, 0.006]], { radial: 7 }), glint);
  });
  // Out of the deep: a crown of coral, a necklace of shells, a starfish, weed trailing, and a fish swimming in its middle.
  for (const [x, z, h, q] of [[-0.14, -0.16, 0.42, 0.07], [0.08, -0.22, 0.52, 0.08], [0.26, -0.12, 0.34, 0.06]]) s.put('head', limb([[x, 1.98, z, q], [x * 1.4, 2.1 + h * 0.5, z - 0.04, q * 0.8], [x * 1.7, 2.1 + h, z - 0.1, 0.02]], { radial: 6 }), 0xf07a6a).put('head', spike([x * 1.4, 2.1 + h * 0.45, z - 0.04], [x * 1.4 + 0.16, 2.2 + h * 0.6, z], q * 0.6, [0, 0, 0], 1, 5), 0xf07a6a);
  for (let i = 0; i < 5; i++) s.put('body', ball([(i - 2) * 0.14, 1.12 + (i - 2) ** 2 * 0.035, 0.32 - Math.abs(i - 2) * 0.035], [0.05, 0.05, 0.03], [0, 0, 0], 6), i % 2 ? 0xf3d9b0 : 0xf7efe0);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    s.put('body', spike([0.1, 0.98, 0.29], [0.1 + Math.sin(a) * 0.13, 0.98 + Math.cos(a) * 0.13, 0.29], 0.045, [0, 0, 0.02], 0.7, 4), 0xffa84a, { ink: false });
  }
  s.put('body', limb([[-0.28, 0.82, 0.12, 0.1, 0.06], [-0.36, 0.66, 0.2, 0.06, 0.04]], { radial: 7, steps: 1 }), 0xff9a5a).put('body', spike([-0.36, 0.67, 0.2], [-0.46, 0.55, 0.24], 0.07, [0, 0, 0], 0.3, 4), 0xff9a5a);
  s.both((k) => s.put(`arm_${k}`, limb([[k * 0.56, 1.26, 0.08, 0.05, 0.02], [k * 0.6, 0.96, 0.02, 0.06, 0.02], [k * 0.54, 0.7, -0.02, 0.01]], { radial: 5 }), 0x4d9a4a));
  return s;
}

export function golem(): Sculpt {
  const s = new Sculpt();
  const [stone, dark, light, moss, mossDark] = [0x6c7684, 0x474f5c, 0x8c96a4, 0x5a9a3c, 0x40762c];
  const facet: Paint = (_, n) => (n.y > 0.55 ? light : n.y < -0.25 ? dark : stone);
  /** A boulder with few, big faces, its corners knocked about by `seed`. */
  const rock = (bone: string, at: V, size: V, seed: number, turn: V = [0, 0, 0]) => {
    const g = ball([0, 0, 0], 1, [seed, seed * 2, seed * 3], 6);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const v = [p.getX(i), p.getY(i), p.getZ(i)];
      // Toward a box, so it reads as hewn stone rather than a ball.
      const m = Math.max(Math.abs(v[0]), Math.abs(v[1]), Math.abs(v[2]));
      const k = 1 + (1 / m - 1) * 0.5;
      p.setXYZ(i, v[0] * k * size[0], v[1] * k * size[1], v[2] * k * size[2]);
    }
    s.put(bone, g.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(...at), facet, { flat: true });
  };
  rock('body', [0, 1.6, 0], [0.66, 0.46, 0.44], 0.3);
  rock('body', [0, 1.26, 0.02], [0.42, 0.26, 0.32], 1.1);
  rock('body', [0, 0.98, 0], [0.36, 0.2, 0.27], 2.0);
  s.both((k) => {
    s.bone(`leg_${k}`, [k * 0.28, 0.96, 0]).bone(`shin_${k}`, [k * 0.36, 0.6, 0.04], `leg_${k}`);
    rock(`leg_${k}`, [k * 0.32, 0.76, 0.02], [0.2, 0.26, 0.2], 0.7 + k);
    rock(`shin_${k}`, [k * 0.42, 0.26, 0.06], [0.29, 0.29, 0.34], 1.9 + k);
    s.bone(`arm_${k}`, [k * 0.62, 1.84, 0]).bone(`forearm_${k}`, [k * 0.98, 1.36, 0.04], `arm_${k}`);
    rock(`arm_${k}`, [k * 0.82, 1.82, 0], [0.33, 0.3, 0.32], 2.6 + k);
    rock(`arm_${k}`, [k * 0.94, 1.48, 0.02], [0.17, 0.22, 0.17], 0.4 + k);
    rock(`forearm_${k}`, [k * 1.08, 0.98, 0.14], [0.37, 0.44, 0.38], 1.4 + k);
    for (const x of [-0.16, 0.02, 0.2]) s.put(`forearm_${k}`, block([k * 1.08 + x, 0.76, 0.5], [0.15, 0.2, 0.12]), dark, { flat: true });
  });
  s.bone('head', [0, 1.98, 0.08]);
  rock('head', [0, 2.24, 0.12], [0.31, 0.32, 0.29], 0.9);
  rock('head', [0, 2.04, 0.26], [0.24, 0.12, 0.18], 2.2);
  const face = block([0, 2.24, 0.3], [0.5, 0.3, 0.2]);
  s.put('head', block([0, 2.4, 0.36], [0.54, 0.1, 0.2], [0.25, 0, 0]), stone, { flat: true }).put('head', block([0, 2.25, 0.34], [0.44, 0.16, 0.12]), INK, { flat: true });
  s.both((k) => s.eye('head', face, k, [k * 0.12, 2.255, 0.3], [0, 0.05, 1], 0.075, { white: 0xffb52e, lid: dark, slant: 0.5 }));
  const grow = (bone: string, x: number, y: number, z: number, r: number) => [[0, 0, 0], [0.9, -0.2, 0.3], [-0.9, -0.15, 0.2], [0.2, -0.3, 0.9], [0.5, -0.8, 0.8]].forEach(([a, b, c], i) => s.put(bone, ball([x + a * r, y + b * r * 0.7, z + c * r], [r * 0.75, r * 0.5, r * 0.75], [0, 0, 0], 7), i % 2 ? mossDark : moss));
  grow('arm_-1', -0.8, 2.12, 0.08, 0.17);
  grow('body', 0.24, 1.14, 0.24, 0.12);
  grow('head', 0.12, 2.52, 0.02, 0.1);
  // The heart that shows once its shell has come off.
  s.put('body', ball([0, 1.58, 0.42], [0.2, 0.22, 0.1], [0, 0, 0], 7), 0xffb52e, { flat: true });
  for (const [x, y] of [[0.3, 1.8], [-0.32, 1.72], [0.26, 1.34], [-0.24, 1.36]]) s.put('body', limb([[x * 0.5, 1.58 + (y - 1.58) * 0.5, 0.46, 0.028], [x, y, 0.42, 0.012]], { radial: 5, steps: 1 }), 0xffb52e, { ink: false });
  // The shell: slabs with old runes on its chest and back, crystals and slate on its shoulders.
  s.bone('shell', [0, 1.6, 0]).bone('shell2', [0, 1.6, 0]);
  s.put('shell', block([-0.21, 1.6, 0.5], [0.4, 0.62, 0.18], [-0.1, -0.18, 0.05]), facet, { flat: true }).put('shell', block([0.22, 1.58, 0.5], [0.38, 0.56, 0.18], [-0.1, 0.2, -0.07]), light, { flat: true });
  s.put('shell', limb([[-0.28, 1.74, 0.6, 0.02], [-0.18, 1.6, 0.62, 0.02], [-0.3, 1.46, 0.58, 0.02]], { radial: 4, steps: 1 }), 0x7fd8ff, { ink: false }).put('shell', limb([[0.16, 1.72, 0.6, 0.02], [0.28, 1.58, 0.6, 0.02], [0.16, 1.46, 0.6, 0.02]], { radial: 4, steps: 1 }), 0x7fd8ff, { ink: false });
  s.put('shell2', block([0, 1.66, -0.48], [0.8, 0.66, 0.22], [0.12, 0, 0]), facet, { flat: true });
  for (const [x, y, z, h, q] of [[-0.22, 1.9, -0.52, 0.56, 0.13], [0.1, 1.94, -0.56, 0.72, 0.16], [0.36, 1.84, -0.5, 0.44, 0.11]]) s.put('shell2', crystal([x, y, z], [x * 1.3, y + h, z - 0.26], q), (_, n) => (n.y > 0.3 ? 0xbfeaff : 0x5cb0e0), { flat: true });
  return s;
}
