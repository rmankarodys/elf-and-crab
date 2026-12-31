import * as THREE from 'three';
import { Spring, angleDelta, damp, splitBody } from './gait';
import type { ElfMotion } from './elf';
import { onLadder, onRope, overIt, vaultIt, wallIt, type ClimbKind, type Hold, type Spot } from './climb';
import { atDoor, type Build, type DoorPose } from './doors';

/** What ails a hero (bits of `ElfMotion.ail`, and of the snapshot's `st`). */
export const AIL = { poisoned: 1, slowed: 2, weak: 4 } as const;
/** Below this share of health a hero is weak: bent over, a hand to the ribs. */
export const WEAK_AT = 0.3;

const RAD = Math.PI / 180;
const clamp = THREE.MathUtils.clamp;
const turn = new THREE.Quaternion();
const euler = new THREE.Euler(0, 0, 0, 'YXZ');
const turn2 = new THREE.Quaternion();
const frame = new THREE.Matrix4();
const [from, way, hinge, size, pole, to] = Array.from({ length: 6 }, () => new THREE.Vector3());
const held = new THREE.Quaternion();
const ACROSS = new THREE.Vector3(1, 0, 0);
/** The ankle, from the ball of the foot: this far back, and up (m). */
const ANKLE = [0.09, 0.115] as const;
const spot = (s: Spot) => to.set(...s);

/** The turn that takes "down the limb, hinge across" to `dir` and `across` (made square to it). */
function along(dir: THREE.Vector3, across: THREE.Vector3): THREE.Quaternion {
  const y = dir.clone().normalize();
  const x = across.clone().addScaledVector(y, -across.dot(y)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
}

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
  private readonly model: THREE.Object3D;
  private readonly pelvis: THREE.Object3D;
  private readonly pelvisWas = new THREE.Vector3();
  private pelvisMoved = false;
  /** Where the hips are when he stands. */
  private readonly stand: THREE.Vector3;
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
  /** On a rope or a ladder, or stepping over something (climb.ts): how much it has of him (0 … 1), how far up (m) or along (0 … 1) he is, and how high the thing is. */
  climb: { hold: number; at: number; on: ClimbKind; high: number } = { hold: 0, at: 0, on: 'rope', high: 0 };
  private climbed = 0;
  private looks = 0;
  private glow = 0;
  private glance = 0;
  private glanceAt = 0;
  private nextGlance = 2;

  constructor(model: THREE.Object3D) {
    this.model = model;
    for (const n of ['pelvis', 'spine', 'chest', 'neck', 'head', 'cape', 'shL', 'shR', 'elL', 'elR', 'wrL', 'wrR', 'hipL', 'hipR', 'kneeL', 'kneeR', 'ankleL', 'ankleR', 'skirtF', 'skirtB', 'skirtL', 'skirtR']) {
      const o = model.getObjectByName(n);
      if (o) this.joints.set(n, o);
    }
    this.pelvis = this.joints.get('pelvis')!;
    this.stand = this.pelvis.position.clone();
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
    if (this.pelvisMoved) this.pelvis.position.copy(this.pelvisWas);
    this.pelvisMoved = false;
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

  /** A joint's own turn now. */
  turnOf(name: string): THREE.Quaternion | null {
    return this.joints.get(name)?.quaternion ?? null;
  }

  /** Gives a joint a turn of its own, till the clips move on. */
  place(name: string, q: THREE.Quaternion): void {
    const o = this.joints.get(name);
    if (o) this.set(o, q, 1);
  }

  /** Remembers where the clips left the hips (once), before they're moved. */
  private keepHips(): void {
    if (!this.pelvisMoved) this.pelvisWas.copy(this.pelvis.position);
    this.pelvisMoved = true;
  }

  /** Turns a joint to `q` (its own turn, in its parent's space), `k` of the way. */
  private set(o: THREE.Object3D, q: THREE.Quaternion, k: number): void {
    if (!this.was.has(o)) this.was.set(o, o.quaternion.clone());
    o.quaternion.slerp(q, k);
  }

  /**
   * Bends an arm or a leg (`joints`: shoulder, elbow, wrist, or the leg's three) so that its end comes to `to`, the
   * joint in the middle going toward `pole`, and the hand or foot turned to `end`; `k` of the way. All in the space
   * of the hero standing at the origin. `fold`: which way the middle joint bends (1: elbows, -1: knees).
   */
  private limb(joints: readonly [string, string, string], to: THREE.Vector3, pole: THREE.Vector3, end: THREE.Quaternion, fold: 1 | -1, k: number): void {
    const [a, b, c] = joints.map((n) => this.joints.get(n)!);
    a.parent!.updateWorldMatrix(true, false);
    frame.copy(this.model.parent!.matrixWorld).invert().multiply(a.parent!.matrixWorld).decompose(from, held, size);
    const [upper, lower] = [b.position.length() * size.x, c.position.length() * size.x];
    from.add(way.copy(a.position).multiply(size).applyQuaternion(held));
    way.copy(to).sub(from);
    const far = clamp(way.length(), Math.abs(upper - lower) + 0.01, (upper + lower) * 0.995);
    way.normalize();
    // The hinge, square to the limb and to where the middle joint goes.
    hinge.crossVectors(way, pole).multiplyScalar(fold).normalize();
    const lift = Math.acos(clamp((upper * upper + far * far - lower * lower) / (2 * upper * far), -1, 1));
    const thigh = new THREE.Vector3().copy(way).applyAxisAngle(hinge, fold * lift);
    const shin = way.multiplyScalar(far).addScaledVector(thigh, -upper).normalize();
    const first = along(thigh, hinge).multiply(along(b.position, ACROSS).invert());
    const second = along(shin, hinge).multiply(along(c.position, ACROSS).invert());
    this.set(a, held.invert().multiply(first), k);
    this.set(b, first.clone().invert().multiply(second), k);
    this.set(c, second.invert().multiply(end), k);
  }

  /** Holds on: the body where `h` has it, and the hands and feet where they have hold. */
  private grip(h: Hold, k: number, on: ClimbKind): void {
    this.keepHips();
    this.pelvis.parent!.updateWorldMatrix(true, false);
    const s = this.pelvis.parent!.getWorldScale(size).y / this.model.parent!.getWorldScale(from).y;
    const stand = this.stand;
    to.set(stand.x + h.hips[0] / s, stand.y + h.hips[1] / s, stand.z + h.hips[2] / s);
    this.pelvis.position.lerp(to, k);
    this.bring('pelvis', k, (h.bend / RAD) * 0.4, 0, (-h.sway / RAD) * 0.5);
    this.bring('spine', k, (h.bend / RAD) * 0.6, 0, (h.sway / RAD) * 0.9);
    this.bring('chest', k, 0, 0, (h.sway / RAD) * 0.4);
    const tip = h.vault?.tip ?? h.wall?.tip;
    if (tip) {
      const [x, y, z] = tip.map((v) => v / RAD);
      this.bring('pelvis', k, x, y, z);
      this.bring('spine', k, x > 0 ? x * 0.7 : 0, -y * 0.5, -z * 0.08);
      this.bring('chest', k, x > 0 ? x * 0.4 : 0, -y * 0.5, -z * 0.04);
    }
    for (const [i, side, e] of [[0, 'L', 1], [1, 'R', -1]] as const) {
      const toes = turn2.setFromEuler(euler.set(h.toes[i], 0, h.vault?.tip[2] ?? 0, 'ZYX'));
      const sole = spot(h.feet[i]).add(way.set(0, ANKLE[1], -ANKLE[0]).applyQuaternion(toes));
      this.limb([`hip${side}`, `knee${side}`, `ankle${side}`], sole, pole.set(e * (h.wall ? 0.12 + 1.1 * h.wall.hang : on === 'over' || on === 'vault' ? 0.12 : on === 'rope' ? 0.75 : 0.5), 0.15, 1), toes, -1, k);
      if (!h.hands) continue;
      // A fist round a rung lies on its side, thumbs toward each other; round a rope it's upright.
      const fist = turn2.setFromEuler(euler.set(-0.35, 0, (h.flat[i] * e * Math.PI) / 2, 'XYZ'));
      const wrist = spot(h.hands[i]).sub(way.set(0, 0.02, 0.045).applyQuaternion(fist));
      this.limb([`sh${side}`, `el${side}`, `wr${side}`], wrist, pole.set(e * 0.7, -1, -0.15), fist, 1, k);
    }
    if (h.hands) return;
    if (h.wall) {
      this.hauling(h.wall, k);
      return;
    }
    if (h.vault) {
      this.vaulting(h.vault, k);
      return;
    }
    // On foot: the arms out for balance.
    const out = k * Math.sin(Math.min(1, this.climb.at) * Math.PI);
    this.bring('shL', out, -16, 0, 58);
    this.bring('elL', out, -34);
    this.bring('shR', out, -10, 0, -46);
    this.bring('elR', out, -30);
  }

  /** His measures (m), for whatever he has to reach. */
  get build(): Build {
    if (this.built) return this.built;
    const hero = this.model.parent ?? this.model;
    this.model.updateWorldMatrix(true, true);
    const at = (n: string) => hero.worldToLocal(this.joints.get(n)!.getWorldPosition(new THREE.Vector3()));
    const long = (...n: string[]) => n.slice(1).reduce((sum, to, i) => sum + at(n[i]).distanceTo(at(to)), 0);
    return (this.built = { arm: long('shL', 'elL', 'wrL'), leg: long('hipL', 'kneeL', 'ankleL') });
  }
  private built: Build | null = null;

  /** Opening a door (doors.ts): his left hand on it, the hips giving what the arm is short of; the weapon comes along as he held it. */
  private doorway(p: DoorPose, much: number): void {
    const k = p.hold * much;
    if (k < 0.01) return;
    const hero = this.model.parent!;
    const v = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]);
    const at = (n: string) => hero.worldToLocal(this.joints.get(n)!.getWorldPosition(new THREE.Vector3()));
    this.keepHips();
    this.model.updateWorldMatrix(true, true);
    const s = this.pelvis.parent!.getWorldScale(new THREE.Vector3()).y / hero.getWorldScale(new THREE.Vector3()).y;
    const was = this.pelvis.position.clone();
    const [fwd, turned, side] = p.tip.map((a) => a / RAD);
    const [arm, stood] = [at('wrR'), at('pelvis')];
    const carried = hero.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(this.joints.get('wrR')!.getWorldQuaternion(new THREE.Quaternion()));
    this.bring('pelvis', k, fwd * 0.3, turned * 0.35, side * 0.4);
    this.bring('spine', k, fwd * 0.45, turned * 0.35, side * 0.4);
    this.bring('chest', k, fwd * 0.25, turned * 0.3, side * 0.2);
    this.bring('head', k, p.head[0] - fwd * 0.3, p.head[1]);
    // The hand: at rest its fingers hang down and the palm faces in.
    const [fingers, palm] = [v(p.hand.fingers).normalize(), v(p.hand.palm).normalize()];
    const up = fingers.clone().negate();
    const across = palm.clone().negate();
    across.addScaledVector(up, -across.dot(up)).normalize();
    const hand = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, across.clone().cross(up)));
    const big = this.build.arm / 0.64;
    const wrist = v(p.hand.at).addScaledVector(fingers, -0.075 * big).addScaledVector(palm, -0.035 * big);
    const give = new THREE.Vector3();
    for (let i = 0; i < 5; i++) {
      this.pelvis.position.copy(was).lerp(way.set(this.stand.x + (p.hips[0] + give.x) / s, this.stand.y + (p.hips[1] + give.y) / s, this.stand.z + (p.hips[2] + give.z) / s), k);
      this.model.updateWorldMatrix(true, true);
      const reach = wrist.clone().sub(at('shL'));
      const short = reach.length() - this.build.arm * 0.97;
      if (short < 0.002) break;
      reach.normalize();
      reach.y *= 0.35;
      give.addScaledVector(reach, short * p.hand.on * 1.1);
    }
    for (const [i, S, e] of [[0, 'L', 1], [1, 'R', -1]] as const) {
      const toes = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.toes[i], e * 0.12, 0, 'YXZ'));
      const sole = v(p.feet[i]).add(new THREE.Vector3(0, ANKLE[1], -ANKLE[0]).applyQuaternion(toes));
      this.limb([`hip${S}`, `knee${S}`, `ankle${S}`], sole, new THREE.Vector3(e * 0.14, 0.1, 1), toes, -1, k);
    }
    this.limb(['shL', 'elL', 'wrL'], wrist, new THREE.Vector3(0.75, -0.8, -0.2), hand, 1, p.hand.on * much);
    this.model.updateWorldMatrix(true, true);
    const gone = at('pelvis').sub(stood);
    arm.x += 0.05 + gone.x;
    arm.z += gone.z * p.along - (p.along ? 0.05 : 0.14);
    arm.y += 0.02 + Math.min(0, gone.y) * 0.12;
    this.limb(['shR', 'elR', 'wrR'], arm, new THREE.Vector3(-0.6, -0.7, -0.6), carried, 1, k);
  }

  /** Up a wall: both palms on its edge, the elbows out and behind; the eyes on the edge, then ahead. */
  private hauling({ tip, palms, down, back, hang }: NonNullable<Hold['wall']>, k: number): void {
    for (const [i, side, e] of [[0, 'L', 1], [1, 'R', -1]] as const) {
      this.bring('sh' + side, k * back, 52, 0, e * 16);
      this.bring('el' + side, k * back, -24);
      const flat = turn2.setFromEuler(euler.set(0.1 - 0.5 * hang, e * 0.2, (e * Math.PI) / 2, 'XYZ'));
      const wrist = spot(palms[i]).add(way.set(0, 0.075 - 0.03 * hang, -0.05 - 0.05 * hang));
      this.limb([`sh${side}`, `el${side}`, `wr${side}`], wrist, pole.set(e * 0.6, -0.3, -0.8), flat, 1, k * down[i]);
    }
    this.bring('head', k, (-tip[0] / RAD) * 1.3 - 24 * hang, 0, (-tip[2] / RAD) * 0.6);
  }

  /** Vaulting: the weight on the left palm, the other arm out, the eyes ahead. */
  private vaulting({ tip, palm, down }: NonNullable<Hold['vault']>, k: number): void {
    const flat = turn2.setFromEuler(euler.set(0.1, 0.25, Math.PI / 2, 'XYZ'));
    const wrist = spot(palm).add(way.set(0, 0.075, -0.05));
    this.limb(['shL', 'elL', 'wrL'], wrist, pole.set(0.6, 0, -1), flat, 1, k * down);
    const out = k * Math.sin(Math.min(1, this.climb.at) * Math.PI);
    // (The free arm is thrown up and over as the legs go, and swings down as he lands.)
    const swing = Math.min(1, Math.max(0, (this.climb.at - 0.12) / 0.6));
    this.bring('shR', out, 34 - 96 * swing, 0, -44 - 34 * Math.sin(swing * Math.PI));
    this.bring('elR', out, -46 + 26 * Math.sin(swing * Math.PI));
    this.turn('cape', -tip[2] * k, 0, -tip[2] * 0.2 * k); // (it streams out behind him, clear of the table)
    this.bring('head', k, (-tip[0] / RAD) * 0.55, 0, (-tip[2] / RAD) * 0.5);
  }

  /** Sinks by `down` (a share of the legs' length), the feet staying where they are. */
  private crouch(down: number): void {
    if (down < 0.002) return;
    const a = Math.acos(1 - Math.min(0.5, down));
    this.keepHips();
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

    this.hold(dt);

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

  /** Climbing, on top of whatever the clips are doing: all a hero needs who has nothing else of this. Returns whether he is. */
  hold(dt: number): boolean {
    const { hold: grasp, at, on, high } = this.climb;
    if (grasp > 0.01 && (on === 'door' || on === 'hatch')) {
      this.doorway(atDoor(on, 'open', Math.min(1, at), this.build), grasp);
      this.looks = 0;
    } else if (grasp > 0.01) {
      this.grip(on === 'over' ? overIt(at, high) : on === 'vault' ? vaultIt(at, high) : on === 'wall' ? wallIt(at, high) : on === 'ladder' ? onLadder(at, high) : onRope(at), grasp, on);
      // He looks where he's going: up, down past his arm, or at his feet.
      const going = dt > 0 && (on === 'rope' || on === 'ladder') ? clamp(((at - this.climbed) / dt) * 3, -1, 1) : -0.5;
      this.looks = damp(this.looks, going, 6, dt);
      if (on !== 'vault' && on !== 'wall') this.bring('head', grasp, this.looks > 0 ? -20 * this.looks : -30 * this.looks, this.looks < 0 && on !== 'over' ? -24 * this.looks : 0);
    } else this.looks = 0;
    this.climbed = at;
    return grasp > 0.01;
  }
}
