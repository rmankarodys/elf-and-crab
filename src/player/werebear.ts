import * as THREE from 'three';
import { Sculpt, assemble, ball, hoop, limb, spike, type Bone, type Paint, type V } from '../game/sculpt';
import { monsterOutline } from './toon';
import { damp } from './gait';
import type { ElfMotion } from './elf';

const [FUR, DARK, TAN, IVORY] = [0x7c4e36, 0x573424, 0xd9a878, 0xf0e2c0];
const [OCHRE, OCHRE_DARK, LEATHER, STEEL, PELT, PELT_LIGHT, HAIR] = [0xa06a34, 0x774a22, 0x6b4532, 0xd6dcea, 0xab9a8c, 0xc2b3a5, 0x3f251e];

/** The Beast Master as a bear on two legs, 2.9 m tall, with what's left of the tunic and the grey pelt. Joints: head, jaw, arm_, fore_, thigh_, shin_<side>. */
function sculpt(): Bone[] {
  const s = new Sculpt();
  const coat: Paint = (_, n) => (n.y < -0.5 ? DARK : FUR);
  const trunk = limb([[0, 0.98, -0.04, 0.42, 0.38], [0, 1.25, 0, 0.5, 0.45], [0, 1.62, 0.02, 0.56, 0.47], [0, 1.98, 0, 0.58, 0.42], [0, 2.18, 0.03, 0.36, 0.32]], { radial: 18, steps: 4 });
  s.put('body', trunk, (q, n) => (n.z > 0.62 && q.y > 1.14 && Math.abs(q.x) < 0.33 ? TAN : FUR));
  // The belt, and rags of the tunic.
  s.put('body', hoop([0, 1.12, -0.01], 0.47, 0.065, { squash: 0.9 }), LEATHER).put('body', ball([0, 1.12, 0.45], [0.12, 0.1, 0.05]), STEEL);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2;
    const at = (r: number, y: number): V => [Math.sin(a) * r, y, Math.cos(a) * r * 0.9];
    s.put('body', limb([[...at(0.45, 1.08), 0.17, 0.05], [...at(0.53, 0.86), 0.18, 0.04], [...at(0.58, 0.62 + (i % 3) * 0.06), 0.03, 0.02]], { radial: 8 }), i % 3 === 1 ? OCHRE_DARK : OCHRE);
  }
  // The hero's pelt round the shoulders, still held by its clasp, and the long dark hair as a mane.
  for (let i = 0; i < 16; i++) {
    const a = 0.45 + (i / 15) * (Math.PI * 2 - 0.9);
    s.put('body', spike([Math.sin(a) * 0.42, 2.15, Math.cos(a) * 0.32], [Math.sin(a) * 0.8, 1.72 - (i % 2) * 0.12, Math.cos(a) * 0.6], 0.2, [Math.sin(a) * 0.12, 0.09, Math.cos(a) * 0.08], 0.55), i % 2 ? PELT : PELT_LIGHT);
  }
  s.both((k) => s.put('body', limb([[k * 0.42, 2.1, 0.22, 0.13, 0.08], [k * 0.24, 1.98, 0.42, 0.12, 0.07], [k * 0.03, 1.84, 0.5, 0.07, 0.05]], { radial: 9, steps: 3 }), PELT));
  s.put('body', ball([0, 1.83, 0.55], [0.11, 0.11, 0.05], [0, 0, 0], 14), STEEL);
  for (const [x, y, z, x2, y2, z2] of [[0, 2.6, -0.2, 0, 2.2, -0.62], [0.16, 2.5, -0.22, 0.26, 2.1, -0.6], [-0.16, 2.5, -0.22, -0.26, 2.1, -0.6], [0.08, 2.35, -0.3, 0.12, 1.8, -0.66], [-0.08, 2.35, -0.3, -0.12, 1.8, -0.66]] as const) s.put('body', spike([x, y - 0.1, z], [x2, y2, z2], 0.17, [0, 0.04, -0.04], 0.7), HAIR);
  s.put('body', ball([0, 1.06, -0.44], 0.13), FUR);

  s.bone('head', [0, 2.2, 0.08]);
  const skull = limb([[0, 2.32, -0.02, 0.33, 0.33], [0, 2.44, 0.12, 0.38, 0.35], [0, 2.4, 0.32, 0.29, 0.27]], { radial: 18, steps: 4 });
  s.put('head', skull, coat);
  for (const x of [-0.14, 0, 0.14]) s.put('head', spike([x, 2.72, 0.08], [x * 1.3, 2.72, -0.36], 0.13, [0, 0.12, 0], 0.6), HAIR);
  s.put('head', limb([[0, 2.33, 0.4, 0.2, 0.16], [0, 2.3, 0.64, 0.155, 0.12]], { radial: 14, steps: 4 }), TAN);
  s.put('head', ball([0, 2.385, 0.745], [0.1, 0.07, 0.065]), 0x1c181c);
  s.bone('jaw', [0, 2.22, 0.3], 'head');
  s.put('jaw', limb([[0, 2.2, 0.3, 0.18, 0.08], [0, 2.165, 0.6, 0.12, 0.05]], { radial: 12, steps: 4 }), (_, n) => (n.y > 0.4 ? 0x7a2028 : TAN));
  s.both((k) => {
    s.eye('head', skull, k, [k * 0.15, 2.5, 0.22], [k * 0.42, 0.42, 1], 0.115, { white: 0xffe08a, lid: DARK, slant: 0.6 });
    s.put('head', ball([k * 0.3, 2.74, 0.0], [0.14, 0.14, 0.08], [0, k * 0.3, 0]), FUR).put('head', ball([k * 0.305, 2.735, 0.05], [0.08, 0.08, 0.05], [0, k * 0.3, 0]), TAN, { ink: false });
    s.put('head', spike([k * 0.3, 2.38, 0.1], [k * 0.52, 2.12, 0.02], 0.16, [k * 0.03, 0, 0], 0.55), FUR);
    s.put('head', spike([k * 0.09, 2.24, 0.65], [k * 0.09, 2.1, 0.67], 0.03), 0xfffbe8, { ink: false }).put('jaw', spike([k * 0.075, 2.17, 0.56], [k * 0.075, 2.28, 0.58], 0.025), 0xfffbe8, { ink: false });

    // Long, heavy arms.
    const [A, F] = [`arm_${k}`, `fore_${k}`];
    s.bone(A, [k * 0.54, 2.0, 0]).bone(F, [k * 0.8, 1.46, 0.02], A);
    s.put(A, limb([[k * 0.52, 2.0, 0, 0.25, 0.27], [k * 0.7, 1.75, 0, 0.25, 0.26], [k * 0.8, 1.46, 0.02, 0.19]], { radial: 10, steps: 3 }), coat);
    s.put(F, limb([[k * 0.8, 1.48, 0.02, 0.19], [k * 0.85, 1.2, 0.09, 0.23], [k * 0.84, 0.93, 0.18, 0.19]], { radial: 10, steps: 3 }), (q) => (q.y < 1.12 ? DARK : FUR));
    s.put(F, spike([k * 0.9, 1.36, -0.08], [k * 1.02, 1.06, -0.24], 0.13, [0, 0, 0], 0.6), FUR);
    s.put(F, ball([k * 0.84, 0.82, 0.22], [0.2, 0.18, 0.2]), DARK);
    for (const t of [-1, 0, 1]) s.put(F, spike([k * 0.84 + t * 0.12, 0.76, 0.33], [k * 0.84 + t * 0.14, 0.5, 0.46], 0.05, [0, 0, 0.05]), IVORY);

    const [T, S] = [`thigh_${k}`, `shin_${k}`];
    s.bone(T, [k * 0.26, 1.0, 0]).bone(S, [k * 0.34, 0.54, 0.08], T);
    s.put(T, limb([[k * 0.25, 1.0, 0, 0.27, 0.31], [k * 0.33, 0.78, 0.05, 0.27, 0.3], [k * 0.34, 0.54, 0.08, 0.2]], { radial: 10, steps: 3 }), coat);
    s.put(S, limb([[k * 0.34, 0.56, 0.08, 0.2], [k * 0.35, 0.32, 0, 0.18], [k * 0.36, 0.14, 0, 0.17]], { radial: 10, steps: 2 }), DARK);
    s.put(S, ball([k * 0.36, 0.11, 0.12], [0.19, 0.12, 0.31]), DARK);
    for (const t of [-1, 0, 1]) s.put(S, spike([k * 0.36 + t * 0.11, 0.1, 0.36], [k * 0.36 + t * 0.12, 0.02, 0.52], 0.045), IVORY, { ink: false });
  });
  return s.build();
}

let model: Bone[] | null = null;

/** The Werebear on screen: walks like the hero, swipes with either paw in turn, roars. */
export class Werebear {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly joint: (n: string) => THREE.Group;
  private phase = 0;
  private move = 0;
  private time = 0;
  private swipe = 1;
  private side: 1 | -1 = 1;
  private cry = 1;
  private jolt = 0;
  private grow = 0;

  constructor(parent: THREE.Object3D) {
    monsterOutline(); // (shared; made here if nothing made it yet)
    const { joints } = assemble((model ??= sculpt()), this.body);
    this.joint = (n) => joints.get(n)!;
    this.group.add(this.body);
    this.group.visible = false;
    parent.add(this.group);
  }

  show(on: boolean): void {
    this.group.visible = on;
    if (!on) return;
    this.grow = 0;
    this.swipe = 1;
    this.roar();
  }

  attack(): void {
    this.swipe = 0;
    this.side = this.side > 0 ? -1 : 1;
  }

  roar(): void {
    this.cry = 0;
  }

  flinch(): void {
    this.jolt = 1;
  }

  /** `onStep`: a foot lands. */
  update(dt: number, m: ElfMotion, onStep?: (k: number) => void): void {
    this.time += dt;
    this.grow = Math.min(1, this.grow + dt * 3.5);
    this.swipe = Math.min(1, this.swipe + dt / 0.42);
    this.cry = Math.min(1, this.cry + dt / 0.95);
    this.jolt = Math.max(0, this.jolt - dt * 4);
    this.move = damp(this.move, Math.min(1, m.speed / 6), 9, dt);
    const { move, joint } = this;
    const back = m.speed > 0.5 && Math.cos(m.moveYaw - m.facing) < -0.3 ? -1 : 1;
    const before = Math.floor(this.phase / Math.PI);
    this.phase += dt * m.speed * 1.35 * back;
    if (move > 0.15 && Math.floor(this.phase / Math.PI) !== before) onStep?.(move);
    const s = Math.sin(this.phase);
    const breath = Math.sin(this.time * 2) * (1 - move);
    const roar = Math.sin(Math.min(1, this.cry * 1.05) * Math.PI) ** 0.5 || 0;
    // The blow comes fast, and the arm goes back slowly.
    const hit = this.swipe < 1 ? Math.sin(Math.min(1, this.swipe * 1.6) * Math.PI) : 0;
    const across = Math.min(1, this.swipe * 2.2);

    const pop = 1 + Math.sin(this.grow * Math.PI) * 0.16;
    this.body.scale.setScalar((0.6 + 0.4 * this.grow) * pop);
    this.body.position.y = Math.abs(Math.cos(this.phase)) * 0.07 * move;
    this.body.rotation.set(0.1 + 0.16 * move - roar * 0.28 - this.jolt * 0.22, -this.side * (this.swipe < 1 ? (0.5 - across) * 0.8 * (1 - this.swipe) : 0), s * 0.05 * move);
    joint('head').rotation.set(-this.body.rotation.x * 0.7 - roar * 0.3 + breath * 0.03, Math.sin(this.time * 0.7) * 0.15 * (1 - move), 0);
    joint('jaw').rotation.x = 0.08 + roar * 0.62 + hit * 0.35;
    for (const k of [1, -1] as const) {
      const step = s * k;
      joint(`thigh_${k}`).rotation.x = -step * 0.62 * move;
      joint(`shin_${k}`).rotation.x = Math.max(0, Math.cos(this.phase) * k) * 0.8 * move;
      const mine = k === this.side ? hit : 0;
      // Raised out to the side, then across the front.
      joint(`arm_${k}`).rotation.set(step * 0.5 * move * (1 - mine) - mine * 1.45 - roar * 0.5, mine * k * (0.9 - across * 1.7), k * (0.06 + breath * 0.02 + roar * 0.75 + mine * 0.35 * (1 - across)));
      joint(`fore_${k}`).rotation.x = -0.35 - 0.3 * move + mine * 0.15 - roar * 0.35;
    }
  }
}
