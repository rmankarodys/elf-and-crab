import * as THREE from 'three';
import { Sculpt, assemble, ball, block, drum, hoop, limb, spike, type Bone, type Paint, type V } from '../game/sculpt';
import { Bar } from '../game/pack';
import { monsterOutline } from './toon';
import { damp } from './gait';
import { Smoke } from './smoke';
import type { ElfMotion } from './elf';

const [BRASS, BRASS_DARK, IRON, IRON_LIGHT, IRON_DARK, WOOD, GLOW, FIRE] = [0xe0a437, 0xa8741f, 0x85818f, 0xbab7c4, 0x57545f, 0x5f3527, 0x3ee6f2, 0xff9a3a];
const [SKIN, SKIN_DARK, WHITE, WHITE_DARK, YELLOW, LEATHER] = [0xfbb68c, 0xdd8a60, 0xf3efe8, 0xcdc6bd, 0xe2a22f, 0x5f3527];
const brass: Paint = (_, n) => (n.y < -0.4 || n.z < -0.7 ? BRASS_DARK : BRASS);
const iron: Paint = (_, n) => (n.y < -0.4 || n.z < -0.7 ? IRON_DARK : n.y > 0.75 ? IRON_LIGHT : IRON);

/** The Mechanic's walking machine, 2.9 m to the top of his hair: a brass barrel with lamps for eyes and a furnace for a mouth, and himself at the levers. Joints: pilot, arm_, fore_, thigh_, shin_<side>. */
function sculpt(): Bone[] {
  const s = new Sculpt();
  const barrel = limb([[0, 0.98, 0, 0.42, 0.38], [0, 1.2, 0, 0.58, 0.52], [0, 1.6, 0, 0.64, 0.57], [0, 1.98, 0, 0.58, 0.52], [0, 2.1, 0, 0.5, 0.45]], { radial: 20, steps: 3, round: 0.2 });
  s.put('body', barrel, brass);
  for (const [y, r] of [[1.2, 0.6], [1.98, 0.6]] as const) s.put('body', hoop([0, y, 0], r, 0.045, { squash: 0.9 }), IRON);
  s.put('body', hoop([0, 2.11, 0], 0.47, 0.06, { squash: 0.9 }), IRON_LIGHT).put('body', drum([0, 2.02, 0], [0, 2.1, 0], 0.44, 0.44, 18), IRON_DARK);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.13;
    for (const y of [1.2, 1.98]) s.put('body', ball([Math.sin(a) * 0.64, y, Math.cos(a) * 0.575], 0.03, [0, 0, 0], 6), IRON_LIGHT, { ink: false });
  }
  // Two lamps for eyes, a grille with the fire behind it.
  s.both((k) => {
    s.put('body', drum([k * 0.23, 1.74, 0.42], [k * 0.25, 1.75, 0.6], 0.165, 0.165, 16), IRON).put('body', drum([k * 0.248, 1.75, 0.58], [k * 0.252, 1.75, 0.625], 0.12, 0.12, 16), GLOW, { ink: false });
    s.put('body', block([k * 0.25, 1.9, 0.6], [0.34, 0.05, 0.1], [0, 0, k * 0.28]), IRON_DARK, { flat: true });
  });
  s.put('body', block([0, 1.4, 0.52], [0.52, 0.2, 0.14]), IRON_DARK, { flat: true }).put('body', block([0, 1.4, 0.585], [0.44, 0.13, 0.03]), FIRE, { ink: false, flat: true });
  for (let i = -2; i <= 2; i++) s.put('body', block([i * 0.09, 1.4, 0.605], [0.03, 0.15, 0.03]), IRON_DARK, { ink: false, flat: true });
  // The boiler on its back: chimney and gear.
  s.put('body', drum([0, 1.15, -0.62], [0, 1.95, -0.62], 0.3, 0.3, 14), WOOD).put('body', ball([0, 1.95, -0.62], [0.3, 0.14, 0.3], [0, 0, 0], 14), brass);
  s.put('body', hoop([0, 1.35, -0.62], 0.3, 0.03), BRASS).put('body', hoop([0, 1.75, -0.62], 0.3, 0.03), BRASS);
  s.put('body', drum([0.14, 1.95, -0.66], [0.14, 2.42, -0.66], 0.085, 0.085, 10), IRON).put('body', drum([0.14, 2.38, -0.66], [0.14, 2.48, -0.66], 0.13, 0.13, 10), IRON_DARK);
  gear(s, 'body', [0, 1.55, -0.95], 0.2, BRASS);

  // Himself, from the belt up.
  s.bone('pilot', [0, 2.05, 0]);
  s.put('pilot', limb([[0, 2.02, 0, 0.25, 0.2], [0, 2.2, 0, 0.27, 0.21], [0, 2.33, 0, 0.16, 0.13]], { radial: 14, steps: 3 }), (q, n) => (Math.abs(q.x) < 0.14 && n.z > 0.3 && q.y < 2.26 ? 0x1b5565 : YELLOW));
  const skull = ball([0, 2.5, 0.02], [0.215, 0.215, 0.205], [0, 0, 0], 16);
  s.put('pilot', skull, (_, n) => (n.y < -0.5 ? SKIN_DARK : SKIN));
  s.put('pilot', ball([0, 2.475, 0.24], [0.075, 0.062, 0.075], [0, 0, 0], 10), SKIN);
  s.put('pilot', limb([[0, 2.42, 0.14, 0.15, 0.09], [0, 2.32, 0.18, 0.13, 0.07], [0, 2.24, 0.18, 0.09, 0.05]], { radial: 10 }), WHITE_DARK).put('pilot', ball([0, 2.39, 0.24], [0.06, 0.03, 0.03], [0, 0, 0], 10), 0x4a1218, { ink: false });
  s.both((k) => {
    s.eye('pilot', skull, k, [k * 0.09, 2.54, 0.1], [k * 0.3, 0.1, 1], 0.062, { white: 0xffffff, lid: WHITE, slant: 0.35 });
    s.put('pilot', limb([[k * 0.01, 2.43, 0.27, 0.035], [k * 0.12, 2.41, 0.24, 0.04], [k * 0.27, 2.47, 0.14, 0.006]], { radial: 7, steps: 3 }), WHITE);
    s.put('pilot', drum([k * 0.095, 2.655, 0.13], [k * 0.1, 2.67, 0.24], 0.075, 0.08, 12), BRASS).put('pilot', drum([k * 0.1, 2.668, 0.23], [k * 0.1, 2.671, 0.25], 0.055, 0.055, 12), GLOW, { ink: false });
    s.put('pilot', ball([k * 0.215, 2.48, 0], [0.04, 0.07, 0.05], [0, 0, 0], 8), SKIN);
    // Hands down on the levers.
    s.put('pilot', limb([[k * 0.24, 2.27, 0.02, 0.085], [k * 0.36, 2.2, 0.16, 0.07], [k * 0.27, 2.2, 0.32, 0.06]], { radial: 8, steps: 3 }), (q) => (q.z > 0.18 ? LEATHER : YELLOW));
    s.put('body', drum([k * 0.27, 2.06, 0.34], [k * 0.27, 2.24, 0.34], 0.022, 0.022, 6), IRON_DARK).put('body', ball([k * 0.27, 2.29, 0.34], 0.05, [0, 0, 0], 8), 0xc8362c);
  });
  s.put('pilot', hoop([0, 2.63, 0], 0.2, 0.035, { turn: [-0.18, 0, 0] }), LEATHER);
  s.put('pilot', ball([0, 2.62, -0.05], [0.2, 0.17, 0.19], [0, 0, 0], 12), WHITE);
  for (const [x, y, z, x2, y2, z2] of [[0.02, 2.72, -0.02, -0.12, 3.0, -0.12], [-0.08, 2.7, -0.04, -0.34, 2.9, -0.14], [-0.12, 2.64, -0.06, -0.42, 2.72, -0.16], [0.08, 2.7, -0.06, 0.14, 2.95, -0.2], [0, 2.62, -0.14, -0.08, 2.7, -0.42]] as const) s.put('pilot', spike([x, y, z], [x2, y2, z2], 0.12, [0, 0.04, 0], 0.7, 6), WHITE);

  s.both((k) => {
    // Arms: a ball joint, a piston, and a forearm like a drum with a fist on it.
    const [A, F] = [`arm_${k}`, `fore_${k}`];
    s.bone(A, [k * 0.7, 1.86, 0]).bone(F, [k * 0.9, 1.4, 0.02], A);
    s.put(A, ball([k * 0.72, 1.86, 0], [0.235, 0.22, 0.235], [0, 0, 0], 14), brass).put(A, drum([k * 0.78, 1.76, 0], [k * 0.9, 1.4, 0.02], 0.095, 0.095, 10), iron);
    s.put(A, drum([k * 0.72, 1.7, -0.1], [k * 0.84, 1.44, -0.08], 0.045, 0.045, 8), IRON_LIGHT);
    s.put(F, ball([k * 0.9, 1.4, 0.02], 0.13, [0, 0, 0], 10), IRON_DARK);
    s.put(F, drum([k * 0.91, 1.34, 0.04], [k * 0.94, 0.94, 0.16], 0.17, 0.225, 14), iron);
    s.put(F, drum([k * 0.938, 1.0, 0.14], [k * 0.944, 0.9, 0.17], 0.25, 0.25, 14), brass);
    s.put(F, ball([k * 0.95, 0.76, 0.21], [0.235, 0.2, 0.235], [0.3, 0, 0], 12), iron);
    for (const t of [-1, 0, 1]) s.put(F, limb([[k * 0.95 + t * 0.13, 0.82, 0.4, 0.075], [k * 0.95 + t * 0.13, 0.68, 0.44, 0.075], [k * 0.95 + t * 0.12, 0.59, 0.33, 0.06]], { radial: 7, steps: 2 }), IRON_LIGHT);

    const [T, S] = [`thigh_${k}`, `shin_${k}`];
    s.bone(T, [k * 0.28, 0.98, 0]).bone(S, [k * 0.33, 0.55, 0.05], T);
    s.put(T, ball([k * 0.28, 0.98, 0], 0.19, [0, 0, 0], 12), IRON_DARK).put(T, drum([k * 0.29, 0.94, 0], [k * 0.33, 0.55, 0.05], 0.13, 0.12, 10), iron);
    s.put(S, ball([k * 0.33, 0.55, 0.07], [0.165, 0.165, 0.165], [0, 0, 0], 12), brass);
    s.put(S, drum([k * 0.335, 0.5, 0.04], [k * 0.35, 0.16, 0], 0.155, 0.225, 12), iron).put(S, hoop([k * 0.35, 0.2, 0], 0.22, 0.035), BRASS);
    s.put(S, limb([[k * 0.36, 0.11, -0.16, 0.22, 0.11], [k * 0.37, 0.12, 0.12, 0.25, 0.12], [k * 0.38, 0.09, 0.34, 0.2, 0.085]], { radial: 12, steps: 2 }), iron);
  });
  return s.build();
}

/** A cogwheel standing up, facing ±Z. */
export function gear(s: Sculpt, bone: string, at: V, r: number, color: number, turn: V = [0, 0, 0]): void {
  const move = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    s.put(bone, block([Math.sin(a) * r * 0.95, Math.cos(a) * r * 0.95, 0], [r * 0.36, r * 0.42, r * 0.26], [0, 0, -a]).applyMatrix4(move), color, { flat: true });
  }
  s.put(bone, drum([0, 0, -r * 0.16], [0, 0, r * 0.16], r * 0.82, r * 0.82, 16).applyMatrix4(move), color, { flat: true });
  s.put(bone, drum([0, 0, -r * 0.2], [0, 0, r * 0.2], r * 0.34, r * 0.34, 12).applyMatrix4(move), WOOD, { ink: false, flat: true });
}

let model: Bone[] | null = null;

/** The Steam Robot on screen: stamps along, punches with either fist in turn, puffs steam. */
export class SteamRobot {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly joint: (n: string) => THREE.Group;
  private readonly smoke: Smoke;
  private readonly bar = new Bar(1.7, 3.3);
  private phase = 0;
  private move = 0;
  private time = 0;
  private punch = 1;
  private side: 1 | -1 = 1;
  private cry = 1;
  private jolt = 0;
  private grow = 0;

  constructor(parent: THREE.Object3D) {
    monsterOutline(); // (shared; made here if nothing made it yet)
    const { joints } = assemble((model ??= sculpt()), this.body);
    this.joint = (n) => joints.get(n)!;
    this.smoke = new Smoke(this.body, new THREE.Vector3(0.14, 2.5, -0.66), 1.5);
    this.group.add(this.body, this.bar.group);
    this.group.visible = false;
    parent.add(this.group);
  }

  show(on: boolean): void {
    this.group.visible = on;
    if (!on) return;
    this.grow = 0;
    this.punch = 1;
    this.setHealth(1);
    this.roar();
  }

  /** What's left of its health (0 … 1), on the bar over it (always there, so it's plain who takes the blows). */
  setHealth(share: number): void {
    this.bar.set(Math.min(share, 0.994), 0x6fe0ea);
  }

  attack(): void {
    this.punch = 0;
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
    this.grow = Math.min(1, this.grow + dt * 3);
    this.punch = Math.min(1, this.punch + dt / 0.5);
    this.cry = Math.min(1, this.cry + dt / 0.9);
    this.jolt = Math.max(0, this.jolt - dt * 4);
    this.move = damp(this.move, Math.min(1, m.speed / 6), 9, dt);
    this.smoke.update(dt * (1 + this.move));
    const { move, joint } = this;
    const back = m.speed > 0.5 && Math.cos(m.moveYaw - m.facing) < -0.3 ? -1 : 1;
    const before = Math.floor(this.phase / Math.PI);
    this.phase += dt * m.speed * 1.25 * back;
    if (move > 0.15 && Math.floor(this.phase / Math.PI) !== before) onStep?.(move);
    const s = Math.sin(this.phase);
    const cheer = Math.sin(this.cry * Math.PI);
    // The fist is drawn back a moment, then shoots out, and comes home slowly.
    const p = this.punch;
    const pull = p < 0.2 ? p / 0.2 : Math.max(0, 1 - (p - 0.2) / 0.12);
    const out = p < 0.2 ? 0 : p < 0.36 ? (p - 0.2) / 0.16 : 1 - (p - 0.36) / 0.64;

    const pop = 1 + Math.sin(this.grow * Math.PI) * 0.14;
    this.body.scale.set((0.5 + 0.5 * this.grow) * pop, 0.35 + 0.65 * this.grow, (0.5 + 0.5 * this.grow) * pop);
    // It rattles as it stands, and comes down hard on each foot.
    this.body.position.y = Math.abs(Math.cos(this.phase)) * 0.09 * move + Math.sin(this.time * 34) * 0.006;
    this.body.rotation.set(0.06 + 0.1 * move + out * 0.14 - this.jolt * 0.2, this.side * (pull * 0.3 - out * 0.45) * -1, s * 0.07 * move);
    joint('pilot').rotation.set(-0.05 - cheer * 0.15 + Math.sin(this.time * 17) * 0.012, Math.sin(this.time * 0.9) * 0.2 * (1 - move) + this.side * out * 0.25, -s * 0.05 * move);
    joint('pilot').position.y = 2.05 + cheer * 0.06;
    for (const k of [1, -1] as const) {
      const step = s * k;
      joint(`thigh_${k}`).rotation.x = -step * 0.55 * move;
      joint(`shin_${k}`).rotation.x = Math.max(0, Math.cos(this.phase) * k) * 0.7 * move;
      const [a, b] = k === this.side && p < 1 ? [pull, out] : [0, 0];
      joint(`arm_${k}`).rotation.set(step * 0.4 * move * (1 - b) + a * 0.7 - b * 1.5 - cheer * 1.9, -k * b * 0.35, k * (0.08 + a * 0.15 + cheer * 0.3));
      joint(`fore_${k}`).rotation.x = -0.45 - 0.2 * move - a * 1.1 + b * 0.42 - cheer * 0.4;
    }
  }
}
