import * as THREE from 'three';
import { solid } from '../world/hills';
import { damp } from '../player/gait';
import { gear } from '../player/steamRobot';
import { Bar } from './pack';
import type { Point } from './combat';
import { Sculpt, assemble, ball, block, drum, hoop, limb, type Bone, type Paint } from './sculpt';
import { SKILL_VALUES } from './skills';

const [BRASS, BRASS_DARK, IRON, IRON_LIGHT, IRON_DARK, GLOW] = [0xe0a437, 0xa8741f, 0x85818f, 0xbab7c4, 0x57545f, 0x3ee6f2];
const brass: Paint = (_, n) => (n.y < -0.4 || n.z < -0.7 ? BRASS_DARK : BRASS);

/** How far its middle is from its muzzle (m). */
const MUZZLE = 0.75;
/** A blow taken: safe from the next one for this long (s). */
const SAFE = 1;

/** A brass gun on three legs, 1.5 m tall, facing +Z. Joints: head, barrel. */
function sculpt(): Bone[] {
  const s = new Sculpt();
  for (const a of [0.6, -0.6, Math.PI]) {
    const [x, z] = [Math.sin(a), Math.cos(a)];
    s.put('body', drum([x * 0.08, 0.8, z * 0.08], [x * 0.48, 0.06, z * 0.48], 0.055, 0.045, 8), IRON).put('body', ball([x * 0.5, 0.05, z * 0.5], [0.12, 0.05, 0.12], [0, 0, 0], 8), IRON_DARK);
  }
  s.put('body', drum([0, 0.68, 0], [0, 0.86, 0], 0.17, 0.2, 12), IRON_DARK).put('body', hoop([0, 0.86, 0], 0.2, 0.035), BRASS);
  s.bone('head', [0, 0.95, 0]);
  s.put('head', limb([[0, 1.18, -0.36, 0.17, 0.17], [0, 1.18, -0.22, 0.28, 0.27], [0, 1.18, 0.12, 0.29, 0.28], [0, 1.18, 0.26, 0.2, 0.2]], { radial: 14, steps: 2, round: 0.3 }), brass);
  s.put('head', drum([0, 0.88, 0], [0, 1.02, 0], 0.1, 0.13, 10), IRON_LIGHT);
  // One big lens to see with, over the barrel, and a little chimney.
  s.put('head', drum([0, 1.36, 0.0], [0, 1.37, 0.2], 0.13, 0.13, 14), IRON).put('head', drum([0, 1.37, 0.18], [0, 1.371, 0.225], 0.095, 0.095, 14), GLOW, { ink: false });
  s.put('head', drum([0.1, 1.4, -0.22], [0.1, 1.62, -0.22], 0.05, 0.05, 8), IRON).put('head', drum([0.1, 1.6, -0.22], [0.1, 1.67, -0.22], 0.075, 0.075, 8), IRON_DARK);
  s.both((k) => gear(s, 'head', [k * 0.31, 1.18, -0.06], 0.15, IRON_LIGHT, [0, Math.PI / 2, 0]));
  s.bone('barrel', [0, 1.14, 0.2], 'head');
  s.put('barrel', drum([0, 1.14, 0.2], [0, 1.14, 0.66], 0.085, 0.075, 12), IRON).put('barrel', drum([0, 1.14, 0.62], [0, 1.14, 0.78], 0.12, 0.12, 12), BRASS).put('barrel', drum([0, 1.14, 0.76], [0, 1.14, 0.785], 0.07, 0.07, 10), 0x1b1720, { ink: false });
  s.put('barrel', block([0, 1.14, 0.42], [0.2, 0.05, 0.14]), IRON_DARK, { flat: true });
  return s.build();
}
let model: Bone[] | null = null;

export interface Target extends Point {
  radius: number;
}

export class Turret {
  readonly group = solid(new THREE.Group());
  readonly id: number;
  readonly radius = 0.55;
  x = 0;
  z = 0;
  yaw = 0;
  health = 1;
  maxHealth = 1;
  /** Seconds it still stands. */
  left = 0;
  safe = 0;
  shots = 0;
  private wait = 0.35;
  private kick = 0;
  private jolt = 0;
  private grown = 0;
  private readonly body = new THREE.Group();
  private readonly joints: Map<string, THREE.Group>;
  private readonly bar = new Bar(0.9, 2);

  constructor(id: number) {
    this.id = id;
    this.joints = assemble((model ??= sculpt()), this.body).joints;
    this.group.add(this.body, this.bar.group);
  }

  get up(): boolean {
    return this.health > 0;
  }

  /** Hits it for `amount`; true if it's broken. */
  hurt(amount: number): boolean {
    if (!this.up || this.safe > 0) return false;
    this.health = Math.max(0, this.health - amount);
    this.safe = SAFE;
    this.jolt = 1;
    return !this.up;
  }

  /** Aims at `foe`; true on the step it fires. */
  aim(dt: number, foe: Target | null): boolean {
    this.safe = Math.max(0, this.safe - dt);
    this.wait = Math.max(0, this.wait - dt);
    if (!foe) return false;
    this.yaw = Math.atan2(foe.x - this.x, foe.z - this.z);
    if (this.wait > 0) return false;
    this.wait = SKILL_VALUES.turret.every;
    this.shots = (this.shots + 1) % 100;
    this.kick = 1;
    return true;
  }

  draw(dt: number): void {
    this.grown = Math.min(1, this.grown + dt / 0.35);
    this.kick = Math.max(0, this.kick - dt * 6);
    this.jolt = Math.max(0, this.jolt - dt * 4);
    this.group.position.set(this.x, 0, this.z);
    // Unfolds with a bounce, and sinks together when its time is up.
    const k = Math.min(this.grown, Math.max(0.05, Math.min(1, this.left / 0.3)));
    this.body.scale.set(0.6 + 0.4 * k, k + Math.sin(this.grown * Math.PI) * 0.25, 0.6 + 0.4 * k);
    this.body.rotation.z = Math.sin(this.jolt * 18) * 0.12 * this.jolt;
    const head = this.joints.get('head')!;
    const turn = Math.atan2(Math.sin(this.yaw - head.rotation.y), Math.cos(this.yaw - head.rotation.y));
    head.rotation.y += damp(0, turn, 18, dt);
    head.rotation.x = -this.kick * 0.1;
    this.joints.get('barrel')!.position.z = 0.2 - this.kick * 0.16;
    this.bar.set(this.health / this.maxHealth);
  }

  /** Network form: [id, x, z, yaw, share of its health, seconds left, shots fired (up to 99)]. */
  tuple(): number[] {
    return [this.id, this.x, this.z, this.yaw, this.health / this.maxHealth, this.left, this.shots].map((v) => Math.round(v * 100) / 100);
  }

  /** Shows it from a network tuple; true if it has just fired. */
  show(t: readonly number[], dt: number): boolean {
    const before = this.shots;
    const fresh = this.grown === 0;
    [, this.x, this.z, this.yaw, this.health, this.left, this.shots] = t;
    const fired = !fresh && this.shots !== before;
    if (fired) this.kick = 1;
    this.draw(dt);
    return fired;
  }
}

/** The Mechanic's turrets that stand now. */
export class Turrets {
  readonly group = new THREE.Group();
  readonly all: Turret[] = [];
  /** Their level (index), for the damage. */
  rank = 0;
  private nextId = 0;

  get standing(): Turret[] {
    return this.all.filter((t) => t.up);
  }

  /** Puts one up at `at`, looking along `yaw`; the oldest goes when there are too many. */
  build(rank: number, at: Point, yaw: number): Turret {
    const V = SKILL_VALUES.turret;
    this.rank = rank;
    while (this.all.length >= V.most[rank]) this.remove(this.all[0]);
    const t = new Turret(this.nextId);
    this.nextId = (this.nextId + 1) % 1000;
    [t.x, t.z, t.yaw, t.left] = [at.x, at.z, yaw, V.seconds];
    t.health = t.maxHealth = V.health[rank];
    this.all.push(t);
    this.group.add(t.group);
    return t;
  }

  private remove(t: Turret): void {
    this.group.remove(t.group);
    this.all.splice(this.all.indexOf(t), 1);
  }

  clear(): void {
    while (this.all.length) this.remove(this.all[0]);
  }

  /** The nearest turret `s` goes for instead of the hero (bosses never do). */
  lure(s: Target & { bossName: string | null }, clear: (a: Point, b: Point) => boolean): Turret | null {
    if (s.bossName) return null;
    let best: Turret | null = null;
    let least: number = SKILL_VALUES.turret.lure + s.radius;
    for (const t of this.standing) {
      const d = Math.hypot(t.x - s.x, t.z - s.z);
      if (d < least && clear(s, t)) [best, least] = [t, d];
    }
    return best;
  }

  /** Each shoots at the nearest foe it can see. `onShot`: from the muzzle, along a direction; `onEnd`: one is gone (broken, or its time is up). */
  update<F extends Target>(dt: number, foes: readonly F[], clear: (a: Point, b: Point) => boolean, onShot: (from: Point, dir: Point) => void, onEnd: (t: Turret, broken: boolean) => void): void {
    for (const t of [...this.all]) {
      t.left -= dt;
      if (!t.up || t.left <= 0) {
        onEnd(t, !t.up);
        this.remove(t);
        continue;
      }
      let foe: F | null = null;
      let least: number = SKILL_VALUES.turret.range;
      for (const s of foes) {
        const d = Math.hypot(s.x - t.x, s.z - t.z) - s.radius;
        if (d < least && clear(t, s)) [foe, least] = [s, d];
      }
      if (t.aim(dt, foe)) {
        const dir = { x: Math.sin(t.yaw), z: Math.cos(t.yaw) };
        // (Someone right up against it is hit all the same.)
        const out = Math.min(MUZZLE, Math.max(0, least));
        onShot({ x: t.x + dir.x * out, z: t.z + dir.z * out }, dir);
      }
      t.draw(dt);
    }
  }

  /** Spare Parts: each gets `share` of its health back, and `seconds` more. */
  mend(share: number, seconds: number): Turret[] {
    const up = this.standing;
    for (const t of up) {
      t.health = Math.min(t.maxHealth, t.health + t.maxHealth * share);
      t.left += seconds;
    }
    return up;
  }

  tuples(): number[][] {
    return this.standing.map((t) => t.tuple());
  }

  /** The tablet: exactly these. True if one has just fired. */
  show(list: readonly number[][], dt: number): boolean {
    let fired = false;
    for (const tuple of list) {
      let t = this.all.find((o) => o.id === tuple[0]);
      if (!t) {
        t = new Turret(tuple[0]);
        this.all.push(t);
        this.group.add(t.group);
      }
      if (t.show(tuple, dt)) fired = true;
    }
    for (const t of [...this.all]) if (!list.some((n) => n[0] === t.id)) this.remove(t);
    return fired;
  }
}
