import * as THREE from 'three';
import { Sculpt, ball, limb, spike, surface, type Paint, type V } from './sculpt';
import { leg } from './woodland';

/**
 * The Ash King, after public/art/scene-ash-king.jpg but fouler: a hide of cooled ash over blood red,
 * fire showing in its chest and throat, a crown of horns, torn wings. Metres. Joints: neck → head → jaw,
 * wing_<side>, tail → tail2, and legs like the beasts'. Bones ending in "glow" shine by themselves.
 */

const RED = 0x7a1416;
const DARK = 0x3c0c10;
const ASH = 0x3a2f37;
const PLATE = 0x8a3a16;
const PLATE_DARK = 0x541c10;
const SKIN = 0xa8330f;
const SKIN_DARK = 0x6a1a10;
const HORN = 0x1d1a20;
const HORN_LIGHT = 0x4a4350;
const TOOTH = 0xf2e2bc;
const FIRE = 0xffa226;
const EMBER = 0xff4e0c;

/** Ash along the back, red on the flanks, near black beneath. */
const hide = (_: THREE.Vector3, n: THREE.Vector3): number => (n.y < -0.45 ? DARK : n.y > 0.55 ? ASH : RED);
/** The same, broken into bands of scales across the back. */
const scales = (q: THREE.Vector3, n: THREE.Vector3): number => (n.y > 0.2 && Math.floor(q.z * 2.4 + 40) % 3 === 0 ? DARK : hide(q, n));

/** A wing's skin: triangles fanned from the wrist to each pair of finger tips, the edge between them scalloped. */
function membrane(wrist: V, tips: readonly V[], scoop: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const w = new THREE.Vector3(...wrist);
  for (let i = 0; i < tips.length - 1; i++) {
    const [a, b] = [new THREE.Vector3(...tips[i]), new THREE.Vector3(...tips[i + 1])];
    const edge: THREE.Vector3[] = [];
    for (let j = 0; j <= 4; j++) {
      const t = j / 4;
      const e = a.clone().lerp(b, t);
      edge.push(e.lerp(w, Math.sin(t * Math.PI) * scoop));
    }
    const n = edge[1].clone().sub(w).cross(edge[0].clone().sub(w)).normalize().multiplyScalar(0.025);
    for (let j = 0; j < 4; j++)
      for (const side of [1, -1]) {
        const tri = [w, edge[j], edge[j + 1]].map((v) => v.clone().addScaledVector(n, side));
        if (side > 0) tri.reverse();
        for (const v of tri) pos.push(v.x, v.y, v.z);
      }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
}

export function ashking(): Sculpt {
  const s = new Sculpt();
  // Deep in the chest, lean at the waist, the back arched like a hunting cat's.
  s.put('body', limb([[0, 2.5, -1.95, 0.6, 0.6], [0, 2.75, -1.1, 0.95, 0.9], [0, 3.05, 0.1, 1.2, 1.25], [0, 3.25, 1.1, 1.22, 1.35], [0, 3.35, 1.7, 0.85, 0.95]], { radial: 18, steps: 4 }), (q, n) => (n.y < -0.5 || (n.z > 0.5 && Math.abs(q.x) < 0.75) ? (Math.floor(q.y * 3.2 + q.z * 1.4 + 20) % 2 ? PLATE : PLATE_DARK) : scales(q, n)));
  // A double row of blades down the spine.
  for (let i = 0; i < 6; i++) s.both((k) => s.put('body', spike([k * 0.2, 4.3 - i * 0.26, 1.1 - i * 0.58], [k * 0.42, 5.35 - i * 0.36, 0.3 - i * 0.66], 0.26 - i * 0.02, [0, 0.08, 0.08], 1.4, 4), i % 2 ? HORN_LIGHT : HORN, { flat: true }));
  // Fire behind the ribs.
  s.bone('chest_glow', [0, 3.0, 1.5]);
  s.both((k) => {
    for (let i = 0; i < 4; i++) s.put('chest_glow', limb([[k * 0.98, 3.75 - i * 0.12, 0.95 - i * 0.62, 0.02], [k * (1.24 - i * 0.05), 3.05 - i * 0.05, 0.85 - i * 0.6, 0.07], [k * 0.85, 2.25 + i * 0.05, 1.05 - i * 0.6, 0.02]], { radial: 5 }), i ? EMBER : FIRE, { ink: false });
  });
  s.both((k) => {
    // Great shoulders and haunches, armoured with thorns.
    s.put('body', ball([k * 1.02, 3.2, 0.85], [0.7, 0.95, 0.88], [0.3, 0, k * 0.25], 12), hide).put('body', ball([k * 0.88, 2.55, -1.25], [0.62, 0.86, 0.86], [-0.2, 0, k * 0.2], 12), hide);
    for (const [x, y, z, l] of [[1.45, 3.75, 0.75, 0.85], [1.62, 3.25, 0.6, 0.65], [1.3, 2.95, -1.5, 0.6]]) s.put('body', spike([k * x, y, z], [k * (x + l * 0.75), y + l * 0.45, z - l * 0.8], 0.19), HORN, { flat: true });
    leg(s, k, 1, [1.25, 2.6, 0.95], [1.72, 1.5, 0.75], [1.72, 0, 1.25], [0.66, 0.42, 0.36], hide, { r: 0.52, long: 1.3, color: ASH, claws: HORN });
    leg(s, k, 0, [1.08, 2.2, -1.25], [1.6, 1.35, -0.85], [1.62, 0, -1.45], [0.74, 0.42, 0.32], hide, { r: 0.48, long: 1.2, color: ASH, claws: HORN });
    for (const i of [0, 1]) s.put(`shin_${k}_${i}`, spike([k * 1.66, 1.55, (i ? 0.75 : -0.85) - 0.2], [k * 1.85, 2.1, (i ? 0.75 : -0.85) - 0.95], 0.2), HORN);

    const W = `wing_${k}`;
    const m = (v: V): V => [v[0] * k, v[1], v[2]];
    s.bone(W, [k * 0.8, 4.0, 0.3]);
    const wrist = m([3.2, 7.0, 0.2]);
    const tips = [[7.2, 6.6, -1.1], [6.9, 4.2, -1.7], [5.3, 2.5, -2.0], [3.2, 2.1, -1.9], [0.9, 3.2, -1.5]].map((v) => m(v as unknown as V));
    // Torn deep between the fingers.
    s.put(W, membrane(wrist, tips, 0.34), (q) => (q.y > 5.5 || Math.hypot(q.x - wrist[0], q.y - wrist[1]) < 1.6 ? SKIN_DARK : SKIN));
    // The skin between the arm and the flank.
    s.put(W, membrane(m([0.95, 4.0, 0.15]), [wrist, m([0.9, 3.2, -1.5])], 0.02), SKIN_DARK);
    s.put(W, limb([[...m([0.75, 3.8, 0.35]), 0.46], [...m([1.8, 5.3, 0.45]), 0.29], [...wrist, 0.2]], { radial: 9 }), hide);
    s.put(W, limb([[...wrist, 0.2], [...m([5.3, 7.3, -0.4]), 0.12], [...tips[0], 0.02]], { radial: 7 }), ASH);
    for (const t of tips.slice(1, 4)) s.put(W, limb([[...wrist, 0.14], [(wrist[0] + t[0]) / 2 + k * 0.14, (wrist[1] + t[1]) / 2 + 0.12, (wrist[2] + t[2]) / 2 + 0.05, 0.09], [...t, 0.015]], { radial: 6 }), ASH);
    // Hooks at the wrist and each finger's end.
    s.put(W, spike(wrist, m([3.7, 8.2, 0.5]), 0.24, [0, 0.1, -0.12]), HORN).put(W, spike(m([1.8, 5.35, 0.4]), m([1.75, 6.05, -0.2]), 0.17), HORN);
    for (const t of tips.slice(0, 4)) s.put(W, spike(t, [t[0] + k * 0.16, t[1] - 0.42, t[2] - 0.12], 0.07), HORN, { ink: false });
  });

  // The neck reaches out and down, so the head hangs over whoever stands before it.
  s.bone('neck', [0, 3.6, 1.4]);
  s.put('neck', limb([[0, 3.4, 1.35, 0.92, 0.96], [0, 4.35, 2.05, 0.64, 0.7], [0, 5.15, 2.55, 0.5, 0.56], [0, 5.55, 3.2, 0.5, 0.52]], { radial: 14, steps: 4 }), (q, n) => ((n.z > 0.3 || n.y < -0.4) && Math.abs(n.x) < 0.7 ? (Math.floor(q.y * 3.4 + 30) % 3 ? PLATE : PLATE_DARK) : scales(q, n)));
  for (let i = 0; i < 5; i++) s.put('neck', spike([0, 5.85 - i * 0.4, 2.6 - i * 0.3], [0, 6.5 - i * 0.36, 1.75 - i * 0.32], 0.24, [0, 0.06, 0], 1, 4), i % 2 ? HORN_LIGHT : HORN, { flat: true });
  s.bone('neck_glow', [0, 4.4, 2.6], 'neck');
  for (let i = 0; i < 4; i++) s.put('neck_glow', limb([[-0.4 + i * 0.03, 3.95 + i * 0.36, 2.42 + i * 0.24, 0.02], [0, 3.8 + i * 0.36, 2.66 + i * 0.27, 0.06], [0.4 - i * 0.03, 3.95 + i * 0.36, 2.42 + i * 0.24, 0.02]], { radial: 5 }), i % 2 ? EMBER : FIRE, { ink: false });

  s.bone('head', [0, 5.55, 3.1], 'neck');
  // Wide at the jaw hinge, a heavy brow, then a long, bony snout.
  const skull = limb([[0, 5.6, 3.0, 0.56, 0.5], [0, 5.72, 3.55, 0.74, 0.52], [0, 5.62, 4.15, 0.54, 0.36], [0, 5.46, 4.95, 0.42, 0.27], [0, 5.42, 5.45, 0.36, 0.22]], { radial: 14, steps: 3 });
  s.put('head', skull, hide);
  s.put('head', limb([[0, 6.08, 3.7, 0.24, 0.1], [0, 5.86, 4.5, 0.15, 0.09], [0, 5.68, 5.35, 0.1, 0.07]], { radial: 7 }), ASH);
  for (let i = 0; i < 3; i++) s.put('head', spike([0, 5.9 - i * 0.09, 4.3 + i * 0.42], [0, 6.28 - i * 0.14, 4.05 + i * 0.42], 0.11, [0, 0, 0], 1, 4), HORN, { flat: true });
  s.bone('jaw', [0, 5.3, 3.5], 'head');
  s.put('jaw', limb([[0, 5.22, 3.45, 0.56, 0.22], [0, 5.06, 4.2, 0.44, 0.17], [0, 5.08, 5.0, 0.34, 0.14], [0, 5.12, 5.3, 0.24, 0.1]], { radial: 12, steps: 3 }), (_, n) => (n.y > 0.5 ? 0x4a0c08 : n.y < -0.4 ? PLATE_DARK : RED));
  // The furnace in its mouth: roof, throat and tongue.
  s.bone('head_glow', [0, 5.4, 4.2], 'head').bone('jaw_glow', [0, 5.2, 4.2], 'jaw');
  s.put('head_glow', limb([[0, 5.36, 3.6, 0.42, 0.12], [0, 5.3, 4.3, 0.34, 0.08], [0, 5.26, 5.0, 0.24, 0.05]], { radial: 10 }), (q) => (q.z < 4.2 ? 0xffd65a : EMBER), { ink: false });
  s.put('jaw_glow', limb([[0, 5.38, 3.6, 0.3, 0.07], [0, 5.24, 4.3, 0.22, 0.06], [0, 5.24, 4.95, 0.1, 0.04]], { radial: 8 }), FIRE, { ink: false });
  s.both((k) => {
    // Eyes: burning slits deep under a jutting brow.
    const eye = surface(skull, [k * 0.42, 5.78, 3.95], [k * 0.8, 0.35, 0.7]);
    const e = (x: number, y: number, z: number): V => [eye.x + k * x, eye.y + y, eye.z + z];
    s.put('head', ball(e(-0.03, 0, 0), [0.2, 0.22, 0.36], [0.25, k * 0.5, 0], 10), 0x0d0507, { ink: false });
    s.put('head_glow', limb([[...e(-0.03, 0.15, -0.32), 0.02], [...e(0.1, 0.02, 0), 0.15], [...e(-0.04, -0.12, 0.34), 0.02]], { radial: 8 }), 0xffe04a, { ink: false });
    s.put('head_glow', limb([[...e(0.21, 0.12, 0.0), 0.012], [...e(0.235, 0.01, 0.03), 0.035], [...e(0.21, -0.12, 0.06), 0.012]], { radial: 5 }), 0x1a0402, { ink: false });
    s.put('head', limb([[k * 0.6, 6.2, 3.45, 0.15], [k * 0.62, 6.03, 3.95, 0.17], [k * 0.36, 5.76, 4.45, 0.05]], { radial: 7 }), ASH);
    // A crown of horns: two great ones sweeping up and back, smaller ones fanned below them.
    s.put('head', limb([[k * 0.34, 6.05, 3.25, 0.27], [k * 0.78, 6.65, 2.7, 0.23], [k * 1.15, 7.35, 1.9, 0.15], [k * 1.0, 8.2, 1.35, 0.01]], { radial: 7, steps: 3 }), (q) => (q.y < 6.7 ? HORN_LIGHT : HORN));
    s.put('head', limb([[k * 0.55, 5.8, 3.2, 0.2], [k * 1.15, 6.0, 2.6, 0.15], [k * 1.6, 6.45, 1.9, 0.01]], { radial: 6 }), HORN);
    s.put('head', limb([[k * 0.58, 5.5, 3.25, 0.17], [k * 1.05, 5.35, 2.75, 0.12], [k * 1.4, 5.45, 2.15, 0.01]], { radial: 6 }), HORN_LIGHT).put('jaw', spike([k * 0.5, 5.15, 3.6], [k * 0.95, 4.75, 2.95], 0.16, [0, 0, 0], 0.8), HORN);
    s.put('head', ball([k * 0.19, 5.58, 5.5], [0.09, 0.07, 0.09], [0, 0, 0], 7), 0x140506, { ink: false });
    // Teeth: long, crooked, showing even when the mouth is shut.
    for (const [z, l, x] of [[5.42, 0.4, 0.2], [5.18, 0.62, 0.32], [4.88, 0.34, 0.37], [4.6, 0.46, 0.41], [4.32, 0.3, 0.45], [4.05, 0.36, 0.5]]) s.put('head', spike([k * x, 5.38 + (5.45 - z) * 0.05, z], [k * x * 1.12, 5.38 - l, z - 0.05], 0.085), TOOTH, { ink: false });
    for (const [z, l, x] of [[5.28, 0.38, 0.16], [5.02, 0.52, 0.28], [4.7, 0.3, 0.33], [4.42, 0.38, 0.37]]) s.put('jaw', spike([k * x, 5.1, z], [k * x * 1.2, 5.12 + l, z + 0.02], 0.075), TOOTH, { ink: false });
  });
  for (const [x, l] of [[-0.16, 0.45], [0.16, 0.45], [0, 0.7]]) s.put('jaw', spike([x, 5.0, 5.0 - Math.abs(x)], [x * 1.6, 5.0 - l, 5.0 - l * 0.3], 0.11), HORN);

  s.bone('tail', [0, 2.5, -1.8]).bone('tail2', [0, 1.6, -3.7], 'tail');
  const under: Paint = (q, n) => (n.y < -0.35 ? (Math.floor(q.z * 2.6 + 40) % 2 ? PLATE : PLATE_DARK) : scales(q, n));
  s.put('tail', limb([[0, 2.52, -1.6, 0.64, 0.64], [0, 2.1, -2.7, 0.5, 0.48], [0, 1.6, -3.75, 0.36, 0.34]], { radial: 12, steps: 3 }), under);
  s.put('tail2', limb([[0, 1.6, -3.65, 0.365, 0.345], [0.16, 1.3, -4.8, 0.27, 0.25], [0.5, 1.3, -5.9, 0.18], [0.95, 1.75, -6.8, 0.1]], { radial: 10, steps: 3 }), under);
  for (const [bone, x, y, z] of [['tail', 0, 2.95, -2.1], ['tail', 0, 2.6, -2.75], ['tail', 0, 2.2, -3.35], ['tail2', 0.04, 1.86, -4.0], ['tail2', 0.14, 1.58, -4.7], ['tail2', 0.34, 1.5, -5.4]] as const) s.put(bone, spike([x, y - 0.12, z], [x, y + 0.55, z - 0.62], 0.21, [0, 0.03, 0], 1.2, 4), HORN, { flat: true });
  // A mace of thorns at the end.
  for (const [x, y, z] of [[1.5, 2.6, -7.9], [1.75, 1.75, -7.3], [0.35, 2.25, -7.4], [1.0, 2.6, -6.9], [1.0, 1.05, -7.35]]) s.put('tail2', spike([0.95, 1.75, -6.75], [x, y, z], 0.17), HORN, { flat: true });
  return s;
}
