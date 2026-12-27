import * as THREE from 'three';
import { Spring, angleDelta, damp, splitBody } from './gait';
import type { ElfMotion } from './elf';

/** What ails a hero (bits of `ElfMotion.ail`, and of the snapshot's `st`). */
export const AIL = { poisoned: 1, slowed: 2, weak: 4 } as const;
/** Below this share of health a hero is weak: bent over, a hand to the ribs. */
export const WEAK_AT = 0.3;

const RAD = Math.PI / 180;
const clamp = THREE.MathUtils.clamp;
const turn = new THREE.Quaternion();
const euler = new THREE.Euler(0, 0, 0, 'YXZ');

/** How far a run at full speed leaves loose hair behind (of 1). */
export const RUN_DRIFT = 0.75;

/**
 * What a hero's body does on top of the clips: the hips turn to where they're going while the chest
 * keeps facing the aim, they lean into turns and starts and brace when they stop, are thrown about by
 * a blow from where it came, breathe, look about, and carry themselves by how they are. Works on the
 * joints after the mixer has set them, and puts them back before it does so again (the mixer only
 * writes what has changed).
 */
export class Alive {
  /** Turns the whole body about the feet: forward, and to the side. */
  readonly tilt = { x: 0, z: 0 };
  /** Where loose hair goes, in the head's space: sideways, up and back (about -1 … 1). */
  readonly drift = new THREE.Vector3();
  /** Backing off (the legs' clip plays backwards)? */
  back = false;
  private readonly joints = new Map<string, THREE.Object3D>();
  private readonly was = new Map<THREE.Object3D, THREE.Quaternion>();
  private readonly pelvis: THREE.Object3D;
  private pelvisY: number | null = null;
  /** Hip to ankle. */
  private readonly leg: number;
  private readonly tints: THREE.MeshToonMaterial[] = [];

  private time = 0;
  private hips = 0;
  private readonly lean = new Spring(0, 130, 15);
  private readonly bank = new Spring(0, 110, 13);
  private readonly pitch = new Spring(0, 150, 10);
  private readonly roll = new Spring(0, 150, 10);
  private readonly twist = new Spring(0, 160, 12);
  private readonly dip = new Spring(0, 160, 14);
  private readonly nod = new Spring(0, 90, 9);
  private readonly flail = new Spring(0, 90, 12);
  private readonly hairX = new Spring(0, 38, 4.5);
  private readonly hairZ = new Spring(0, 42, 5);
  private vx = 0;
  private vz = 0;
  private facing: number | null = null;
  private weak = 0;
  private sick = 0;
  private bogged = 0;
  private flash = 0;
  /** Can't be hurt just now: a soft glow that comes and goes. */
  guarded = false;
  /** On a rope: how much of him hangs on it, and which hand is up. */
  climb = { hold: 0, reach: 0 };
  private glow = 0;
  private glance = 0;
  private glanceAt = 0;
  private nextGlance = 2;

  constructor(model: THREE.Object3D) {
    for (const n of ['pelvis', 'spine', 'chest', 'neck', 'head', 'cape', 'shL', 'shR', 'elL', 'elR', 'hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR']) {
      const o = model.getObjectByName(n);
      if (o) this.joints.set(n, o);
    }
    this.pelvis = this.joints.get('pelvis')!;
    this.leg = Math.abs(this.joints.get('kneeL')!.position.y) + Math.abs(this.joints.get('ankleL')!.position.y);
    model.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshToonMaterial;
      if (m?.isMeshToonMaterial && !this.tints.includes(m)) this.tints.push(m);
    });
  }

  /** Puts the joints back as the clips left them. Call before the mixer moves on. */
  restore(): void {
    for (const [o, q] of this.was) o.quaternion.copy(q);
    this.was.clear();
    if (this.pelvisY !== null) this.pelvis.position.y = this.pelvisY;
    this.pelvisY = null;
  }

  /** Everything settles at once (a fall, a win, a new start). */
  calm(): void {
    for (const s of [this.lean, this.bank, this.pitch, this.roll, this.twist, this.dip, this.nod, this.flail]) s.value = s.velocity = 0;
    this.guarded = false;
    this.glow = this.hips = this.flash = this.weak = this.sick = this.bogged = 0;
    this.tint();
    this.tilt.x = this.tilt.z = 0;
    this.facing = null;
  }

  /** A blow that pushes the hero toward (x, z), in their own space (+Z: ahead of them). */
  hit(x: number, z: number): void {
    this.pitch.velocity += z * 7;
    this.roll.velocity -= x * 6;
    this.twist.velocity += (x || (Math.random() < 0.5 ? -1 : 1) * 0.5) * 6;
    this.nod.velocity -= z * 9;
    this.dip.velocity += 5.5;
    this.flail.velocity += 9;
    this.flash = 1;
  }

  /** The bow goes off. */
  loose(): void {
    this.pitch.velocity -= 0.9;
    this.twist.velocity += 1.5;
    this.nod.velocity += 0.7;
  }

  private turn(name: string, x: number, y = 0, z = 0): void {
    const o = this.joints.get(name);
    if (!o) return;
    if (!this.was.has(o)) this.was.set(o, o.quaternion.clone());
    o.quaternion.premultiply(turn.setFromEuler(euler.set(x, y, z, 'YXZ')));
  }

  /** Keeps the chest where it would be over hips turned by `hips`, `k` of the way, whatever the running hips do. Call before `update`. */
  steady(k: number, hips: THREE.Quaternion): void {
    const spine = this.joints.get('spine');
    if (!spine || k < 0.01) return;
    if (!this.was.has(spine)) this.was.set(spine, spine.quaternion.clone());
    const held = turn.copy(this.pelvis.quaternion).invert().multiply(hips).multiply(spine.quaternion);
    spine.quaternion.slerp(held, k);
  }

  /** Brings a joint to a turn of its own (degrees), `k` of the way. */
  private bring(name: string, k: number, x: number, y = 0, z = 0): void {
    const o = this.joints.get(name);
    if (!o || k < 0.01) return;
    if (!this.was.has(o)) this.was.set(o, o.quaternion.clone());
    o.quaternion.slerp(turn.setFromEuler(euler.set(x * RAD, y * RAD, z * RAD, 'YXZ')), k);
  }

  /** Sinks by `down` (a share of the legs' length), the feet staying where they are. */
  private crouch(down: number): void {
    if (down < 0.002) return;
    const a = Math.acos(1 - Math.min(0.5, down));
    this.pelvisY = this.pelvis.position.y;
    this.pelvis.position.y -= down * this.leg;
    for (const s of ['L', 'R']) {
      this.turn('hip' + s, -a);
      this.turn('knee' + s, 2 * a);
      this.turn('ankle' + s, -a);
    }
  }

  private tint(): void {
    const f = this.flash;
    const s = this.sick * (0.75 + 0.25 * Math.sin(this.time * 4));
    const g = this.glow * (0.65 + 0.35 * Math.cos(this.time * 13));
    for (const m of this.tints) {
      m.color.setRGB(1 + f * 0.9 - s * 0.35, 1 - f * 0.35 + s * 0.05, 1 - f * 0.35 - s * 0.45);
      m.emissive.setRGB(0.13 * g, 0.1 * g, 0.045 * g);
    }
  }

  /** `legs`, `arms`: how much of them the clips for walking and standing have (0: a skill or an attack has them). */
  update(dt: number, m: ElfMotion, legs: number, arms: number): void {
    this.time += dt;
    const t = this.time;
    const move = clamp(m.speed / 1.6, 0, 1);
    const run = clamp((m.speed - 3.5) / 3, 0, 1);
    const ail = m.ail ?? 0;
    this.weak = damp(this.weak, ail & AIL.weak ? 1 : 0, 4, dt);
    this.sick = damp(this.sick, ail & AIL.poisoned ? 1 : 0, 5, dt);
    this.bogged = damp(this.bogged, ail & AIL.slowed ? 1 : 0, 8, dt);

    // The hips go where the feet go.
    const split = splitBody(m.facing, m.moveYaw);
    this.back = m.speed > 0.5 && split.direction < 0;
    this.hips = damp(this.hips, split.hipYaw * move * (m.dashing ? 0 : 1), 11, dt);
    const h = this.hips * legs;
    if (Math.abs(h) > 0.01) {
      this.turn('pelvis', 0, h);
      this.turn('spine', 0, -h * 0.5);
      this.turn('chest', 0, -h * 0.5);
    }

    // Weight: into a start and a turn, against a stop.
    const [vx, vz] = [Math.sin(m.moveYaw) * m.speed, Math.cos(m.moveYaw) * m.speed];
    const [ax, az] = [(vx - this.vx) / dt, (vz - this.vz) / dt];
    [this.vx, this.vz] = [vx, vz];
    const [sin, cos] = [Math.sin(m.facing), Math.cos(m.facing)];
    const spin = this.facing === null ? 0 : angleDelta(this.facing, m.facing) / dt;
    this.facing = m.facing;
    const ahead = ax * sin + az * cos;
    const aside = ax * cos - az * sin;
    const still = m.dashing ? 0 : 1;
    this.tilt.x = this.lean.update(clamp(ahead * 0.006, -0.3, 0.2) * still, dt) * legs;
    this.tilt.z = this.bank.update(clamp(-aside * 0.006 - spin * m.speed * 0.0022, -0.26, 0.26) * still, dt) * legs;
    const brace = Math.max(0, -this.tilt.x);

    // A blow: the chest is thrown first, the head snaps after it, the arms fly up, the knees give.
    const [p, r, w, n] = [this.pitch.update(0, dt), this.roll.update(0, dt), this.twist.update(0, dt), this.nod.update(0, dt)];
    const fly = Math.max(0, this.flail.update(0, dt)) * arms;
    const breath = Math.sin(t * (1.9 + 2.2 * this.weak)) * (0.012 + 0.045 * this.weak);
    const sway = Math.sin(t * 2.1) * this.sick;
    const [ill, low, mud] = [this.sick, this.weak * (1 - 0.6 * run), this.bogged];
    this.turn('spine', p * 0.45 + low * 0.24 + mud * 0.12 + ill * 0.08, w * 0.4, r * 0.45 + sway * 0.09);
    this.turn('chest', p * 0.55 + low * 0.14 + mud * 0.08 + breath + 0.1 * run * Math.abs(this.tilt.z), w * 0.6, r * 0.55 - sway * 0.03);
    this.turn('shR', -fly * 0.7, 0, -fly * 0.9 - breath * 0.6);
    this.turn('shL', -fly * 0.9, 0, fly * 1.2 + breath * 0.6);
    this.turn('elL', -fly * 0.7);
    if (brace > 0.02) this.turn('shL', 0, 0, brace * 1.6 * arms);
    // Weak: a hand pressed to the ribs.
    const hold = low * arms;
    this.bring('shL', hold, 14, -26, 16);
    this.bring('elL', hold, -104, -30, -16);

    // Looking about, when there's nothing else to do.
    if ((this.nextGlance -= dt) < 0) {
      this.nextGlance = 1.4 + Math.random() * 3;
      this.glanceAt = this.glanceAt ? 0 : (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.4);
    }
    const idle = (1 - move) * (m.aiming ? 0 : 1) * arms;
    this.glance = damp(this.glance, this.glanceAt * idle, 5, dt);
    this.turn('head', n * 0.5 - low * 0.12 + ill * 0.2 + sway * 0.05, this.glance + clamp(spin * 0.03, -0.3, 0.3) * legs - w * 0.3, -r * 0.4 - sway * 0.08 - this.tilt.z * 0.5);

    this.crouch(clamp(this.dip.update(0, dt) * 0.3, 0, 0.16) * legs + (brace * 0.45 + low * 0.045 + ill * 0.02 + mud * 0.03) * legs);

    // On a rope: one hand above the other, the knees drawn up in turn.
    const { hold: rope, reach } = this.climb;
    if (rope > 0.01) {
      for (const [s, e] of [['L', 1], ['R', -1]] as const) {
        const up = 0.5 + 0.5 * Math.sin(reach) * e;
        this.bring('sh' + s, rope, -118 - 48 * up, 0, -e * 14);
        this.bring('el' + s, rope, -72 + 55 * up);
        this.bring('hip' + s, rope, -34 - 34 * (1 - up), 0, e * 7);
        this.bring('knee' + s, rope, 48 + 40 * (1 - up));
      }
      this.bring('head', rope, -16);
    }

    // Hair: left behind by a run, swung out by a turn, thrown by a blow.
    const step = Math.sin(t * 13) * run;
    this.drift.set(
      this.hairX.update(clamp(-spin * 0.09 - aside * 0.004, -1, 1) + r * 1.2 + Math.sin(t * 1.3) * 0.05 + step * 0.1, dt),
      0,
      this.hairZ.update(-RUN_DRIFT * run - 0.2 * move - clamp(ahead * 0.006, -0.6, 0.4) - (m.dashing ? 0.5 : 0) - p + Math.sin(t * 1.7) * 0.04 + Math.cos(t * 13) * 0.09 * run, dt),
    );
    this.drift.y = Math.min(1, Math.hypot(this.drift.x, this.drift.z)) ** 2;

    const lit = this.glow > 0.005;
    this.glow = damp(this.glow, this.guarded ? 1 : 0, this.guarded ? 30 : 12, dt);
    if (this.flash > 0 || this.sick > 0.005 || this.glow > 0.005 || lit) {
      if (this.glow <= 0.005) this.glow = 0;
      this.flash = Math.max(0, this.flash - dt * 5);
      if (this.sick < 0.005) this.sick = 0;
      this.tint();
    }
  }
}
