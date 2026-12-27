import * as THREE from 'three';
import { Sculpt, hew, ball, block, drum, hoop, limb, skirt, spike, surface, type V } from './sculpt';
import { LEATHER, LEATHER_DARK, STEEL, STEEL_DARK, WOOD, arms, belt, bow, cape, hood, legs, quiver, sword, type Limbs } from './figures';

/** The Crypt's monsters, sculpted after the "Undead" art sheet. */

const BONE = 0xe6d8b6;
const SHADE = 0xbca880;
const TEAL = 0x246a78;
const TEAL_DARK = 0x174a56;
const INK = 0x17151a;

/** A skull with great slanted sockets, a cold spark in each. */
function skull(s: Sculpt, at: V, r: number, spark = 0x6ff5e6): void {
  const [x, y, z] = at;
  const dome = limb([[x, y + r * 0.1, z - r * 0.45, r * 0.8, r * 0.78], [x, y + r * 0.1, z + r * 0.05, r, r * 0.92], [x, y + r * 0.02, z + r * 0.5, r * 0.78, r * 0.76]], { radial: 16, steps: 3 });
  s.put('head', dome, (_, n) => (n.y < -0.5 ? SHADE : BONE));
  s.put('head', block([x, y - r * 0.78, z + r * 0.5], [r * 0.98, r * 0.52, r * 0.7]), (_, n) => (n.y < -0.4 ? SHADE : BONE));
  for (const i of [-1, 0, 1]) s.put('head', block([x + i * r * 0.26, y - r * 0.86, z + r * 0.86], [r * 0.05, r * 0.32, r * 0.04]), INK, { ink: false });
  s.put('head', spike([x, y - r * 0.34, z + r * 1.05], [x, y - r * 0.08, z + r * 1.1], r * 0.13, [0, 0, 0], 0.6, 4), INK, { ink: false });
  s.both((k) => {
    s.patch('head', dome, [x + k * r * 0.36, y + r * 0.14, z + r * 0.2], [k * 0.12, 0.3, 1], [r * 0.34, r * 0.27], INK, { turn: k * 0.6, lift: 0.4 });
    s.patch('head', dome, [x + k * r * 0.33, y + r * 0.11, z + r * 0.3], [k * 0.12, 0.3, 1], [r * 0.12, r * 0.12], spark, { lift: 1.1, sides: 7 });
  });
}

const BONES = (o: Partial<Limbs> = {}): Limbs => ({
  hip: [0.16, 0.66, 0], knee: [0.27, 0.4, 0.06], foot: [0.31, 0, 0.02], shoulder: [0.3, 1.12, 0], elbow: [0.5, 0.92, 0], hand: [0.54, 0.68, 0.18],
  leg: [0.06, 0.06, 0.055], arm: [0.06, 0.06, 0.055], fist: 0.12, boot: [0.115, 0.26], thigh: BONE, shin: BONE, shoe: BONE, sleeve: BONE, forearm: BONE, glove: BONE, ...o,
});

function bonesBody(s: Sculpt, o: Limbs): void {
  legs(s, o);
  arms(s, o);
  s.both((k) => {
    s.put(`shin_${k}`, ball([k * o.knee[0], o.knee[1], o.knee[2] + 0.02], 0.095, [0, 0, 0], 8), BONE);
    s.put(`forearm_${k}`, ball([k * o.elbow[0], o.elbow[1], o.elbow[2]], 0.09, [0, 0, 0], 8), BONE);
    s.put(`arm_${k}`, ball([k * o.shoulder[0], o.shoulder[1], o.shoulder[2]], 0.12, [0, 0, 0], 8), BONE);
  });
  // Ribs round a dark hollow.
  s.put('body', limb([[0, 0.78, 0, 0.13, 0.1], [0, 1.0, 0, 0.21, 0.155], [0, 1.16, 0, 0.2, 0.14]], { radial: 10 }), INK);
  for (const [y, r] of [[1.17, 0.235], [1.06, 0.255], [0.95, 0.235], [0.85, 0.185]]) s.put('body', hoop([0, y, 0], r, 0.036, { squash: 0.76, turn: [0.14, 0, 0] }), BONE);
  s.put('body', limb([[0, 0.66, 0, 0.055], [0, 1.24, 0, 0.055]], { radial: 6, steps: 1 }), SHADE).put('body', limb([[0, 0.86, 0.19, 0.03], [0, 1.17, 0.2, 0.045]], { radial: 6, steps: 1 }), BONE);
}

export function skeleton(): Sculpt {
  const s = new Sculpt();
  const o = BONES();
  bonesBody(s, o);
  s.put('body', skirt(0.76, 0.2, 0.44, 0.29, 7, 0.13), TEAL);
  belt(s, 0.77, 0.215, 0.085);
  s.bone('head', [0, 1.26, 0]);
  skull(s, [0, 1.56, 0.03], 0.32);
  // A dented old helmet with one horn left, a plate on the sword arm, a torn scarf and an arrow nobody pulled out.
  s.put('head', limb([[0, 1.72, 0.02, 0.345, 0.34], [0, 1.86, 0, 0.27, 0.27], [0, 1.94, -0.01, 0.08, 0.08]], { radial: 12, round: 0.1 }), (_, n) => (n.y > 0.75 ? STEEL : STEEL_DARK));
  s.put('head', hoop([0, 1.71, 0.02], 0.345, 0.034), LEATHER);
  s.put('head', limb([[0.3, 1.78, 0, 0.075], [0.5, 1.86, 0.02, 0.055], [0.56, 2.04, 0.05, 0.008]], { radial: 6 }), BONE).put('head', ball([-0.33, 1.78, 0], 0.07, [0, 0, 0], 6), SHADE);
  s.put('arm_-1', ball([-0.33, 1.17, 0], [0.19, 0.15, 0.2], [0, 0, 0.4], 9), (_, n) => (n.y > 0.6 ? STEEL : STEEL_DARK)).put('arm_-1', spike([-0.38, 1.24, 0], [-0.52, 1.46, 0], 0.06, [0, 0, 0], 1, 4), STEEL);
  s.put('body', skirt(1.28, 0.15, 1.08, 0.27, 6, 0.1), TEAL_DARK);
  s.put('body', limb([[0.08, 1.02, -0.1, 0.014], [0.2, 1.2, -0.52, 0.014]], { radial: 4, steps: 1 }), WOOD).put('body', spike([0.18, 1.17, -0.44], [0.22, 1.23, -0.6], 0.05, [0, 0, 0], 0.3, 4), 0x3cc0c4);
  const [r, l]: V[] = [[-0.54, 0.68, 0.2], [0.54, 0.68, 0.18]];
  s.bone('tool', r, 'forearm_-1');
  sword(s, 'tool', r, 0.86, 0.085);
  s.bone('off', l, 'forearm_1');
  s.put('off', drum([l[0] + 0.02, l[1] + 0.02, l[2] + 0.08], [l[0] + 0.04, l[1] + 0.03, l[2] + 0.15], 0.33, 0.31, 14), (q, n) => (n.z < 0.4 ? STEEL_DARK : Math.floor((q.x + 5) * 7) % 2 ? 0x7c5638 : 0x6a472d), { flat: true });
  s.put('off', hoop([l[0] + 0.035, l[1] + 0.03, l[2] + 0.13], 0.32, 0.034, { turn: [Math.PI / 2 - 0.1, 0.2, 0] }), STEEL_DARK).put('off', ball([l[0] + 0.04, l[1] + 0.03, l[2] + 0.16], [0.09, 0.09, 0.06], [0, 0, 0], 8), STEEL);
  return s;
}

export function skelarcher(): Sculpt {
  const s = new Sculpt();
  const o = BONES();
  bonesBody(s, o);
  s.put('body', skirt(0.76, 0.2, 0.42, 0.28, 6, 0.15), TEAL);
  belt(s, 0.77, 0.215, 0.085);
  s.put('body', skirt(1.32, 0.17, 1.04, 0.33, 7, 0.1), TEAL);
  s.bone('head', [0, 1.26, 0]);
  hood(s, [0, 1.56, 0.0], 0.29, TEAL, TEAL_DARK, 0x2f8290);
  skull(s, [0, 1.52, 0.12], 0.25);
  quiver(s, [-0.16, 1.34, -0.24], 0.085, 0x3cc0c4);
  cape(s, 1.22, -0.17, 0.24, 0.72, TEAL, TEAL_DARK);
  s.put('body', limb([[-0.2, 1.2, 0.14, 0.03], [0, 1.0, 0.24, 0.034], [0.2, 0.82, 0.16, 0.03]], { radial: 5 }), LEATHER);
  s.both((k) => s.put(`forearm_${k}`, limb([[k * 0.51, 0.86, 0.05, 0.085], [k * 0.53, 0.74, 0.13, 0.08]], { radial: 7, steps: 1 }), LEATHER_DARK));
  const l: V = [0.54, 0.66, 0.2];
  s.bone('off', l, 'forearm_1');
  bow(s, 'off', l, 0.62);
  return s;
}

export function ghost(): Sculpt {
  const s = new Sculpt();
  const [mist, light, dark] = [0x86dcb4, 0xc6f6de, 0x55ab8a];
  const body = limb([[0, 0.55, -0.12, 0.36, 0.28], [0, 0.9, 0, 0.43, 0.34], [0, 1.3, 0.05, 0.4, 0.34], [0, 1.62, 0.04, 0.33, 0.31]], { radial: 16, steps: 3 });
  s.put('body', body, (q, n) => (n.y < -0.3 || n.z < -0.6 ? dark : q.y > 1.6 && n.x < 0 ? light : mist));
  // Its tatters trail on a joint of their own.
  s.bone('tail', [0, 0.72, -0.1]);
  for (const [x, z, l, c] of [[-0.24, 0.02, 0.5, mist], [0, 0.1, 0.62, light], [0.24, 0.0, 0.48, mist], [-0.1, -0.26, 0.6, dark], [0.14, -0.26, 0.66, dark]]) s.put('tail', limb([[x, 0.7, z - 0.06, 0.19, 0.17], [x * 1.15, 0.7 - l * 0.55, z - 0.16, 0.13, 0.12], [x * 1.4, 0.7 - l, z - 0.42, 0.01]], { radial: 8 }), c);
  s.bone('head', [0, 1.3, 0]);
  s.put('head', limb([[0, 1.76, -0.08, 0.2], [0, 1.9, -0.3, 0.12], [0, 1.82, -0.5, 0.01]], { radial: 8 }), mist);
  s.both((k) => {
    s.patch('head', body, [k * 0.13, 1.5, 0.04], [k * 0.16, 0.3, 1], [0.135, 0.09], INK, { turn: k * 0.75, lift: 0.4 });
    s.patch('head', body, [k * 0.12, 1.49, 0.08], [k * 0.16, 0.3, 1], [0.03, 0.03], 0xeafff6, { lift: 0.9, sides: 6 });
    s.bone(`arm_${k}`, [k * 0.34, 1.2, 0.04]);
    s.put(`arm_${k}`, limb([[k * 0.3, 1.16, 0.04, 0.14], [k * 0.6, 1.16, 0.16, 0.12], [k * 0.76, 1.0, 0.3, 0.13]], { radial: 8 }), mist);
    for (const [x, z] of [[0.68, 0.4], [0.78, 0.46], [0.88, 0.36]]) s.put(`arm_${k}`, spike([k * (0.76 + (x - 0.76) * 0.6), 0.97, z * 0.86], [k * x, 0.74, z + 0.02], 0.065), light);
  });
  s.patch('head', body, [0, 1.3, 0.06], [0, 0.1, 1], [0.085, 0.14], INK, { lift: 0.4 });
  // What it still drags about: a broken crown and its chains.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    if (i !== 4) s.put('head', spike([Math.sin(a) * 0.22, 1.86, Math.cos(a) * 0.2 + 0.02], [Math.sin(a) * 0.27, 2.06, Math.cos(a) * 0.25 + 0.02], 0.05, [0, 0, 0], 0.6, 4), 0xd8c46a);
  }
  s.put('head', hoop([0, 1.85, 0.02], 0.225, 0.034, { squash: 0.92 }), 0xb89c48);
  s.both((k) => {
    s.put(`arm_${k}`, hoop([k * 0.7, 1.06, 0.24], 0.13, 0.034, { turn: [0.7, 0, k * 0.5] }), 0x5a6470);
    for (const i of [0, 1, 2]) s.put(`arm_${k}`, hoop([k * (0.7 + i * 0.01), 0.9 - i * 0.12, 0.2 - i * 0.02], 0.055, 0.018, { turn: [i % 2 ? 0 : Math.PI / 2, 0, Math.PI / 2], squash: 1.3 }), 0x6e7884);
  });
  s.put('body', limb([[-0.34, 1.12, 0.22, 0.03], [0, 0.98, 0.38, 0.034], [0.34, 1.12, 0.22, 0.03]], { radial: 5 }), 0x5a6470);
  return s;
}

export function zombie(): Sculpt {
  const s = new Sculpt();
  const [skin, shade, shorts] = [0x84986c, 0x62744e, 0x5e4432];
  const o: Limbs = {
    hip: [0.24, 0.72, 0], knee: [0.34, 0.42, 0.06], foot: [0.38, 0, 0.02], shoulder: [0.56, 1.52, 0.02], elbow: [0.88, 1.12, 0.02], hand: [0.94, 0.66, 0.2],
    leg: [0.2, 0.17, 0.14], arm: [0.23, 0.22, 0.24], fist: 0.24, boot: [0.18, 0.36], thigh: shorts, shin: skin, shoe: 0x453833, sleeve: skin, forearm: skin, glove: skin,
  };
  legs(s, o);
  arms(s, o);
  s.both((k) => {
    s.put(`shin_${k}`, skirt(0.5, 0.17, 0.32, 0.21, 5, 0.09, { squash: 1, x: k * 0.34, z: 0.05 }), shorts);
    s.put(`arm_${k}`, ball([k * 0.58, 1.55, 0.02], [0.27, 0.24, 0.27], [0, 0, 0], 10), TEAL);
    for (const [x, z] of [[0.62, 0.22], [0.82, 0.1], [0.8, -0.14], [0.6, -0.22]]) s.put(`arm_${k}`, spike([k * x * 0.98, 1.48, z * 0.9], [k * x * 1.08, 1.16, z * 1.15], 0.13, [0, 0, 0], 0.5, 5), TEAL_DARK);
  });
  s.put('body', limb([[0, 0.78, 0, 0.36, 0.28], [0, 1.1, 0.02, 0.45, 0.35], [0, 1.45, 0, 0.5, 0.34], [0, 1.62, 0, 0.36, 0.27]], { radial: 14 }), (q, n) => (q.y < 0.86 ? shorts : n.z > 0.75 && q.y > 1.36 && Math.abs(q.x) < 0.16 ? skin : TEAL));
  s.put('body', skirt(1.0, 0.44, 0.72, 0.5, 8, 0.14, { squash: 0.76 }), TEAL_DARK).put('body', skirt(0.8, 0.35, 0.58, 0.42, 7, 0.09), shorts);
  // Ribs through a tear in its shirt, a chain and shackle, a grave board on its back, one hand bandaged.
  for (const y of [1.0, 1.12, 1.24]) s.put('body', limb([[0.1, y, 0.35, 0.026], [0.24, y + 0.03, 0.35, 0.034], [0.38, y + 0.05, 0.24, 0.024]], { radial: 5 }), BONE);
  s.put('shin_-1', hoop([-0.36, 0.22, 0.03], 0.19, 0.045), STEEL_DARK);
  for (const i of [0, 1, 2]) s.put('shin_-1', hoop([-0.56 - i * 0.12, 0.12 - i * 0.02, -0.06 - i * 0.05], 0.065, 0.022, { turn: [i % 2 ? Math.PI / 2 : 0, 0.4, 0], squash: 1.3 }), STEEL_DARK);
  s.put('body', block([0.06, 1.42, -0.42], [0.5, 0.86, 0.09], [0.08, 0, 0.18]), (_, n) => (n.z < -0.4 ? 0x7a7f84 : 0x5c6166), { flat: true });
  s.put('forearm_1', limb([[0.92, 0.94, 0.08, 0.255], [0.94, 0.8, 0.14, 0.26]], { radial: 9, steps: 1, round: 0.2 }), 0xcfc4a4);
  s.both((k) => s.put(`forearm_${k}`, spike([k * 0.9, 0.52, 0.34], [k * 0.92, 0.36, 0.44], 0.07, [0, 0, 0.02], 1, 4), BONE));
  // A square, stitched, sleepy-eyed head.
  s.bone('head', [0, 1.62, 0.06]);
  const head = limb([[0, 1.68, 0.14, 0.31, 0.27], [0, 1.9, 0.12, 0.32, 0.28], [0, 2.16, 0.08, 0.35, 0.29], [0, 2.26, 0.07, 0.33, 0.27]], { radial: 8, steps: 2, round: 0.15 });
  s.put('head', head, (_, n) => (n.y < -0.5 ? shade : skin));
  s.put('head', limb([[-0.24, 1.7, 0.32, 0.1, 0.1], [0, 1.68, 0.4, 0.11, 0.1], [0.24, 1.7, 0.32, 0.1, 0.1]], { radial: 8 }), skin);
  s.put('head', limb([[-0.18, 1.79, 0.42, 0.018], [0.02, 1.77, 0.48, 0.02], [0.18, 1.81, 0.42, 0.018]], { radial: 5 }), INK, { ink: false }).put('head', ball([0, 1.87, 0.42], [0.075, 0.06, 0.07], [0, 0, 0], 8), shade);
  s.both((k) => {
    s.eye('head', head, k, [k * 0.15, 1.98, 0.1], [k * 0.12, 0.2, 1], 0.105, { white: 0xf6eeb0, lid: shade, slant: 0.3 });
    s.put('head', ball([k * 0.36, 1.94, 0.08], [0.07, 0.11, 0.08], [0, 0, 0], 8), skin);
  });
  s.put('head', limb([[0.1, 2.3, 0.28, 0.014], [0.16, 2.1, 0.36, 0.014]], { radial: 4, steps: 1 }), INK, { ink: false });
  for (const t of [0.15, 0.5, 0.85]) s.put('head', limb([[0.06 + t * 0.06, 2.29 - t * 0.2, 0.3 + t * 0.08, 0.012], [0.2 + t * 0.03, 2.3 - t * 0.2, 0.27 + t * 0.08, 0.012]], { radial: 4, steps: 1 }), INK, { ink: false });
  return s;
}

export function knight(): Sculpt {
  const s = new Sculpt();
  const [plate, dark, light] = [0x747782, 0x4b4e59, 0x9a9eaa];
  const o: Limbs = {
    hip: [0.2, 0.72, 0], knee: [0.3, 0.44, 0.06], foot: [0.36, 0, 0.02], shoulder: [0.42, 1.36, 0], elbow: [0.66, 1.06, 0], hand: [0.72, 0.74, 0.2],
    leg: [0.14, 0.14, 0.15], arm: [0.11, 0.12, 0.15], fist: 0.17, boot: [0.17, 0.38], thigh: dark, shin: plate, shoe: plate, sleeve: BONE, forearm: plate, glove: dark,
  };
  legs(s, o);
  arms(s, o);
  s.both((k) => {
    s.put(`shin_${k}`, ball([k * 0.3, 0.45, 0.12], [0.13, 0.13, 0.1], [0, 0, 0], 8), light);
    s.put(`forearm_${k}`, hoop([k * 0.67, 1.0, 0.03], 0.14, 0.035), light);
    const [p1, p2] = [ball([k * 0.5, 1.44, 0], [0.31, 0.25, 0.31], [0, 0, -k * 0.35], 12), ball([k * 0.62, 1.3, 0], [0.25, 0.2, 0.28], [0, 0, -k * 0.5], 12)];
    s.put(`arm_${k}`, p2, dark).put(`arm_${k}`, p1, (_, n) => (n.y < -0.05 ? dark : n.y > 0.75 ? light : plate));
    s.put('body', limb([[k * 0.16, 0.8, 0.1, 0.15, 0.09], [k * 0.27, 0.54, 0.14, 0.15, 0.08]], { radial: 8 }), plate);
  });
  s.put('body', limb([[0, 0.8, 0, 0.27, 0.21], [0, 1.08, 0.02, 0.38, 0.3], [0, 1.36, 0, 0.42, 0.3], [0, 1.5, 0, 0.26, 0.21]], { radial: 14 }), (q, n) => (n.y < -0.3 ? dark : Math.abs(q.x) < 0.09 && n.z > 0.5 ? light : plate));
  belt(s, 0.86, 0.3, 0.1, { buckle: STEEL });
  s.put('body', spike([0, 0.84, 0.24], [0, 0.32, 0.32], 0.16, [0, 0, 0.03], 0.3), TEAL);
  s.put('body', skirt(1.56, 0.22, 1.32, 0.36, 6, 0.1, { squash: 0.86 }), TEAL);
  cape(s, 1.5, -0.24, 0.42, 1.2, TEAL, TEAL_DARK);
  s.bone('head', [0, 1.5, 0]);
  skull(s, [0, 1.74, 0.1], 0.24, 0x7fd8ff);
  s.put('head', limb([[0, 1.8, 0.1, 0.29, 0.25], [0, 1.82, -0.08, 0.32, 0.31], [0, 1.78, -0.28, 0.22, 0.24]], { radial: 12, round: 0.3 }), (_, n) => (n.z > 0.8 ? INK : plate));
  s.put('head', limb([[-0.28, 1.86, 0.18, 0.05, 0.07], [0, 1.96, 0.34, 0.05, 0.08], [0.28, 1.86, 0.18, 0.05, 0.07]], { radial: 7 }), light);
  s.both((k) => s.put('head', limb([[k * 0.29, 1.84, 0.14, 0.05, 0.08], [k * 0.26, 1.56, 0.24, 0.045, 0.07]], { radial: 6 }), plate).put('head', ball([k * 0.32, 1.76, 0], [0.05, 0.1, 0.1], [0, 0, 0], 8), light));
  s.put('head', spike([0, 2.02, 0.12], [0, 2.3, -0.08], 0.13, [0, 0.04, -0.03], 1.5), dark);
  const r: V = [-0.72, 0.74, 0.22];
  s.bone('tool', r, 'forearm_-1');
  sword(s, 'tool', r, 1.25, 0.12);
  // The shield that turns blows from the front, with its skull; spikes on his shoulders and a crest of cold fire.
  const l: V = [0.72, 0.74, 0.2];
  s.bone('off', l, 'forearm_1');
  s.put('off', limb([[0.76, 1.28, 0.36, 0.4, 0.07], [0.76, 0.86, 0.42, 0.42, 0.08], [0.76, 0.42, 0.38, 0.24, 0.06], [0.76, 0.16, 0.34, 0.03, 0.03]], { radial: 12, round: 0.2 }), (q, n) => (n.z < 0.2 ? dark : Math.abs(q.x - 0.76) < 0.09 || Math.abs(q.y - 0.9) < 0.07 ? light : TEAL));
  s.put('off', ball([0.76, 0.94, 0.52], [0.15, 0.14, 0.08], [0, 0, 0], 9), BONE).put('off', block([0.76, 0.79, 0.52], [0.15, 0.09, 0.08]), SHADE);
  for (const x of [-0.055, 0.055]) s.put('off', ball([0.76 + x, 0.94, 0.59], [0.04, 0.045, 0.03], [0, 0, 0], 6), INK, { ink: false });
  s.both((k) => {
    for (const [x, y, z] of [[0.46, 1.66, 0.1], [0.62, 1.58, -0.06]]) s.put(`arm_${k}`, spike([k * x, y, z], [k * (x + 0.12), y + 0.24, z - 0.04], 0.075, [0, 0, 0], 1, 4), light);
  });
  for (const [z, h] of [[0.1, 0.26], [-0.06, 0.36], [-0.22, 0.28]]) s.put('head', spike([0, 1.98, z], [0, 2.0 + h, z - 0.18], 0.09, [0, 0.02, 0], 0.6, 5), 0x7fd8ff);
  return s;
}

/** Cloth stretched between ribs (each from `a` to `b`), its edge sagging by `scoop` between the tips. Seen from both sides. */
function fan(ribs: readonly (readonly [V, V])[], scoop: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const v = (p: V) => new THREE.Vector3(p[0], p[1], p[2]);
  for (let i = 0; i < ribs.length - 1; i++) {
    const [a, b, c, d] = [v(ribs[i][0]), v(ribs[i][1]), v(ribs[i + 1][0]), v(ribs[i + 1][1])];
    const low = a.clone().add(c).multiplyScalar(0.5);
    const mid = b.clone().add(d).multiplyScalar(0.5).lerp(low, scoop);
    const n = c.clone().sub(a).cross(b.clone().sub(a)).normalize().multiplyScalar(0.012);
    for (const side of [1, -1])
      for (const tri of [[a, mid, b], [a, c, mid], [c, d, mid]]) for (const q of side > 0 ? tri.slice().reverse() : tri) pos.push(q.x + n.x * side, q.y + n.y * side, q.z + n.z * side);
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}

/** The master's skull: slanted sockets under a hard straight brow, a slit of cold light in each, a long toothy jaw. */
function dreadSkull(s: Sculpt, at: V, r: number, spark: number): void {
  const [x, y, z] = at;
  const dome = limb([[x, y + r * 0.12, z - r * 0.45, r * 0.78, r * 0.72], [x, y + r * 0.1, z + r * 0.05, r, r * 0.88], [x, y + r * 0.03, z + r * 0.5, r * 0.82, r * 0.76]], { radial: 18, steps: 3 });
  s.put('head', dome, (_, n) => (n.y < -0.5 ? SHADE : BONE));
  s.put('head', limb([[x, y - r * 0.5, z + r * 0.42, r * 0.62, r * 0.42], [x, y - r * 1.08, z + r * 0.56, r * 0.42, r * 0.36]], { radial: 8, steps: 1, round: 0.3 }), (_, n) => (n.y < -0.4 ? SHADE : BONE));
  for (const i of [-1.5, -0.5, 0.5, 1.5]) s.put('head', block([x + i * r * 0.2, y - r * 0.88, z + r * 0.93], [r * 0.05, r * 0.36, r * 0.06]), INK, { ink: false });
  s.put('head', block([x, y - r * 0.7, z + r * 0.89], [r * 0.84, r * 0.05, r * 0.06]), INK, { ink: false });
  s.put('head', spike([x, y - r * 0.44, z + r * 1.16], [x, y - r * 0.1, z + r * 1.24], r * 0.15, [0, 0, 0], 0.6, 4), INK, { ink: false });
  s.both((k) => {
    const on = (dx: number, dy: number, out = 0): V => {
      const p = surface(dome, [x + k * dx * r, y + (dy + 0.13) * r, z], [k * 0.2, 0.05, 1]);
      return [p.x, p.y, p.z + out * r];
    };
    s.put('head', limb([[...on(0.14, -0.02), r * 0.1, r * 0.1], [...on(0.42, 0.1), r * 0.12, r * 0.26], [...on(0.72, 0.28), r * 0.1, r * 0.1]], { radial: 10, steps: 3 }), INK, { ink: false });
    s.put('head', limb([[...on(0.2, 0.0, 0.1), r * 0.04, r * 0.03], [...on(0.4, 0.09, 0.12), r * 0.05, r * 0.085], [...on(0.6, 0.2, 0.1), r * 0.04, r * 0.02]], { radial: 7, steps: 3 }), spark, { ink: false });
    s.put('head', limb([[...on(0.04, 0.14, 0.03), r * 0.13, r * 0.09], [...on(0.42, 0.36, 0.05), r * 0.15, r * 0.12], [...on(0.8, 0.58, 0.02), r * 0.1, r * 0.08]], { radial: 7, steps: 2 }), BONE);
  });
}

export const necromancer = (): Sculpt => hew(() => {
  const s = new Sculpt();
  const [robe, dark, trim, soul, pale] = [0x35323f, 0x1f1d27, 0x1f7f8c, 0x4fe8a4, 0xc4ffe2];
  const gold = 0xb99848;
  s.put('body', limb([[0, 0.95, 0, 0.4, 0.33], [0, 1.4, 0, 0.32, 0.26], [0, 1.88, 0, 0.44, 0.31], [0, 2.1, 0, 0.26, 0.2]], { radial: 16 }), robe);
  // A gown that spreads over the floor, torn; its teal lining shows between the rags.
  s.put('body', skirt(1.46, 0.31, 0.03, 1.04, 11, 0.3, { squash: 0.9, z: -0.05 }), (q) => (q.y < 0.3 ? dark : robe));
  s.put('body', skirt(1.2, 0.34, 0.05, 0.94, 11, 0.08, { squash: 0.9, z: -0.05 }), trim);
  // Down the front: a teal panel between two dark edges.
  s.put('body', limb([[0, 1.98, 0.28, 0.12, 0.03], [0, 1.4, 0.3, 0.12, 0.03], [0, 0.75, 0.62, 0.2, 0.03], [0, 0.14, 0.92, 0.29, 0.03]], { radial: 8 }), trim);
  s.both((k) => s.put('body', limb([[k * 0.14, 1.96, 0.27, 0.035], [k * 0.14, 1.4, 0.3, 0.035], [k * 0.23, 0.75, 0.6, 0.045], [k * 0.33, 0.14, 0.88, 0.05]], { radial: 5 }), dark));
  belt(s, 1.44, 0.36, 0.13, { buckle: gold });
  const o: Limbs = {
    hip: [0, 0, 0], knee: [0, 0, 0], foot: [0, 0, 0], leg: [0, 0, 0], boot: [0, 0], thigh: 0, shin: 0, shoe: 0,
    shoulder: [0.4, 1.96, 0], elbow: [0.74, 1.62, 0.04], hand: [0.86, 1.36, 0.36], arm: [0.19, 0.18, 0.08], fist: 0.13, sleeve: robe, forearm: robe, glove: BONE,
  };
  arms(s, o);
  s.both((k) => {
    // Great hanging sleeves, teal inside, their points trailing.
    const cuff = limb([[k * 0.72, 1.64, 0.02, 0.18, 0.18], [k * 0.8, 1.44, 0.14, 0.24, 0.3], [k * 0.84, 1.24, 0.24, 0.28, 0.42]], { radial: 12, round: 0.04 });
    s.put(`forearm_${k}`, cuff, (_, n) => (n.y < -0.5 && n.z > 0 ? dark : robe));
    s.put(`forearm_${k}`, hoop([k * 0.84, 1.25, 0.25], 0.275, 0.04, { turn: [0.25, 0, 0], squash: 1.45 }), trim);
    s.put(`forearm_${k}`, spike([k * 0.84, 1.3, 0.0], [k * 0.9, 0.66, -0.16], 0.24, [0, 0, 0], 0.5, 6), robe);
    // Shoulders: teal, with one long bone horn each.
    s.put(`arm_${k}`, ball([k * 0.44, 2.02, 0], [0.29, 0.19, 0.29], [0, 0, -k * 0.35], 12), trim);
    s.put(`arm_${k}`, spike([k * 0.54, 2.1, 0], [k * 1.02, 2.5, -0.08], 0.11, [k * 0.08, -0.08, 0], 1, 6), BONE);
  });
  // The free hand: long bone fingers, spread to call the dead.
  for (const [i, x] of [0.72, 0.82, 0.92, 1.02].entries()) s.put('forearm_1', limb([[0.86 + (x - 0.86) * 0.5, 1.4, 0.46, 0.05], [x, 1.5, 0.6, 0.042], [x + (x - 0.86) * 0.5, 1.72 - Math.abs(i - 1.5) * 0.05, 0.6, 0.012]], { radial: 5 }), BONE);
  s.bone('head', [0, 2.08, 0]);
  hood(s, [0, 2.52, -0.02], 0.44, robe, dark, trim);
  dreadSkull(s, [0, 2.5, 0.17], 0.37, soul);
  s.put('head', spike([0, 2.92, -0.12], [0, 3.12, -0.66], 0.28, [0, 0.12, 0], 0.9, 7), robe);
  // His crown: a band pressed down over the hood, five points standing out from it.
  s.put('head', hoop([0, 2.93, -0.03], 0.43, 0.05, { turn: [-0.2, 0, 0], squash: 1.05 }), gold);
  for (const i of [-2, -1, 0, 1, 2]) {
    const a = i * 0.62;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    s.put('head', spike([x * 0.43, 2.93 + z * 0.08, -0.03 + z * 0.43], [x * 0.56, 3.3 - Math.abs(i) * 0.06, -0.06 + z * 0.5], 0.08, [0, 0, 0], 0.7, 4), gold);
  }
  // Behind his head: a high collar of teal cloth stretched over ribs.
  const ribs = [-3, -2, -1, 0, 1, 2, 3].map((i): [V, V] => {
    const a = Math.PI + i * 0.4;
    return [[Math.sin(a) * 0.36, 1.92, Math.cos(a) * 0.26], [Math.sin(a) * 0.98, 3.12 - Math.abs(i) * 0.17, Math.cos(a) * 0.72 - 0.12]];
  });
  s.put('body', fan(ribs, 0.3), (_, n) => (n.z > 0 ? trim : robe));
  for (const [a, b] of ribs) s.put('body', spike(a, [b[0] * 1.06, b[1] + 0.12, b[2] * 1.05], 0.065, [0, 0, 0], 1, 4), BONE);
  // The staff: an orb of souls held in a claw, its fire curling up from it.
  const r: V = [-0.86, 1.36, 0.38];
  s.bone('tool', r, 'forearm_-1');
  s.put('tool', drum([r[0], 0.08, r[2] + 0.02], [r[0], 2.42, r[2]], 0.055, 0.06, 7), LEATHER_DARK);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    s.put('tool', limb([[r[0], 2.34, r[2], 0.075], [r[0] + x * 0.27, 2.5, r[2] + z * 0.27, 0.06], [r[0] + x * 0.27, 2.76, r[2] + z * 0.27, 0.045], [r[0] + x * 0.15, 2.92, r[2] + z * 0.15, 0.008]], { radial: 5 }), LEATHER_DARK);
  }
  s.put('tool', ball([r[0], 2.66, r[2]], 0.22, [0, 0, 0], 12), (q) => (q.y > 2.72 ? pale : soul));
  s.bone('bob_0', [r[0], 2.86, r[2]], 'tool').bone('bob_1', [r[0], 3.2, r[2]], 'tool');
  s.put('bob_0', limb([[r[0], 2.84, r[2], 0.15], [r[0] + 0.1, 3.04, r[2], 0.11], [r[0] - 0.05, 3.26, r[2] - 0.04, 0.07], [r[0] + 0.1, 3.46, r[2] - 0.06, 0.006]], { radial: 7 }), soul);
  s.put('bob_1', limb([[r[0] - 0.22, 3.2, r[2], 0.055], [r[0] - 0.2, 3.32, r[2], 0.04], [r[0] - 0.12, 3.46, r[2], 0.005]], { radial: 6 }), pale);
  // At his belt: the book of names.
  s.put('body', block([-0.4, 1.16, 0.36], [0.28, 0.36, 0.12], [0.2, -0.4, 0.1]), 0x5a2430, { flat: true }).put('body', block([-0.4, 1.16, 0.37], [0.23, 0.31, 0.14], [0.2, -0.4, 0.1]), 0xe8dcb4, { flat: true });
  // Souls of the skeletons that shield him, going round and round.
  s.bone('ward', [0, 1.5, 0]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const [x, z] = [Math.sin(a) * 1.35, Math.cos(a) * 1.35];
    s.put('ward', ball([x, 1.5 + (i % 2) * 0.3, z], 0.15, [0, 0, 0], 6), 0xb8ffdc);
    s.put('ward', limb([[x, 1.5 + (i % 2) * 0.3, z, 0.11], [Math.sin(a - 0.25) * 1.38, 1.52 + (i % 2) * 0.3, Math.cos(a - 0.25) * 1.38, 0.07], [Math.sin(a - 0.5) * 1.4, 1.58 + (i % 2) * 0.3, Math.cos(a - 0.5) * 1.4, 0.008]], { radial: 6 }), 0x7df2b8);
  }
  return s;
});
