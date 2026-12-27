import * as THREE from 'three';
import { solid } from '../world/hills';
import { applyReaction, Heft, type DeathStyle } from './reactions';
import { assemble, crumble, moodTint, type Bone } from './sculpt';
import { fire, golem, inferno, water, wind } from './elements';
import { woodlandModel } from './woodland';
import { glowTexture } from '../util/glow';
import type { BeastPose } from './beastVisual';
import type { ElementalKind } from './enemies';

/** How tall each stands in the world, in metres (their shapes: woodland.ts, elements.ts). */
export const ELEMENTAL_MODELS: Record<ElementalKind, { height: number; hover: boolean }> = {
  vine: { height: 2.2, hover: false },
  golem: { height: 2.7, hover: false },
  treant: { height: 3.4, hover: false },
  wind: { height: 2.5, hover: true },
  water: { height: 2.4, hover: false },
  fire: { height: 2.2, hover: false },
};

type Look = ElementalKind | 'inferno';
const made = new Map<Look, { model: Bone[]; height: number }>();

/** An elemental's shapes and joints (made once, then shared), and how tall they are as sculpted. */
export function elementalModel(look: Look): { model: Bone[]; height: number } {
  let m = made.get(look);
  if (!m) {
    const model = look === 'vine' || look === 'treant' ? woodlandModel(look) : { fire, golem, inferno, water, wind }[look]().build();
    let height = 0;
    for (const b of model) if (b.paint) height = Math.max(height, (b.paint.computeBoundingBox(), b.paint.boundingBox!.max.y + b.at.y));
    made.set(look, (m = { model, height }));
  }
  return m;
}

/** Sculpts every elemental ahead of time, so the first one met doesn't cause a hitch. */
export function prepareElementals(): void {
  for (const look of [...(Object.keys(ELEMENTAL_MODELS) as ElementalKind[]), 'inferno' as const]) elementalModel(look);
}

/** What shines by itself. */
const GLOW: Partial<Record<Look, THREE.Color>> = { fire: new THREE.Color(0x4a1a04), inferno: new THREE.Color(0x4a1a04), water: new THREE.Color(0x04222c), wind: new THREE.Color(0x101c30) };

/**
 * One elemental: its sculpted joints moved by a BeastPose. Legs step from hip and knee, arms rise to
 * wind up (casting, or lifting for a slam) and come down hard; the twister whirls, flames flicker,
 * drops and leaves hang in the air.
 */
export class ElementalVisual {
  readonly group = solid(new THREE.Group());
  private readonly body = new THREE.Group();
  private readonly joints: Map<string, THREE.Group>;
  private readonly flames: THREE.Group[] = [];
  private readonly spins: THREE.Group[] = [];
  private readonly bobs: { joint: THREE.Group; y: number }[] = [];
  private readonly material: THREE.MeshToonMaterial;
  private readonly stars = new THREE.Group();
  private readonly kind: ElementalKind;
  private readonly glow: THREE.Color | null;
  private readonly stride: number;
  private readonly size: number;
  private phase = Math.random() * 10;
  /** Which way it falls when it dies. */
  private readonly seed = Math.random() * 10;
  /** Eased: how far it has wound up, and how far into its attack it is (0..1). */
  private wind = 0;
  private hit = 0;
  /** The Inferno: swells, then claps its fists together. */
  private readonly claps: boolean;
  /** Eased `trait`: the vine reaching out, the treant rooted. */
  private trait = 0;

  /** `height` overrides the usual size; `look` a grander shape (the Inferno). */
  constructor(kind: ElementalKind, height = ELEMENTAL_MODELS[kind].height, look: Look = kind) {
    this.kind = kind;
    this.glow = GLOW[look] ?? null;
    this.claps = look === 'inferno';
    this.stride = Math.sqrt(2 / height);
    const m = elementalModel(look);
    this.group.add(this.body);
    this.size = height / m.height;
    this.body.scale.setScalar(this.size);
    const { joints, material } = assemble(m.model, this.body);
    this.joints = joints;
    this.material = material;
    for (const [name, joint] of joints) {
      if (name.startsWith('flame_')) this.flames.push(joint);
      if (name.startsWith('spin_')) this.spins.push(joint);
      if (name.startsWith('bob_')) this.bobs.push({ joint, y: joint.position.y });
    }
    const starMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xfff27a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Sprite(starMat);
      s.scale.setScalar(0.35);
      const a = (i / 3) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
      this.stars.add(s);
    }
    this.stars.position.y = height + 0.3;
    this.stars.visible = false;
    this.group.add(this.stars);
  }

  private turn(name: string, x: number, y = 0, z = 0): void {
    this.joints.get(name)?.rotation.set(x, y, z);
  }

  private readonly heft = new Heft();

  /** Turned to stone: the moment it stands still in. */
  private still: number | null = null;

  apply(p: BeastPose, dt: number, time: number): void {
    const stone = p.stun > 1.5 && p.death === 0;
    if (stone) {
      time = this.still ??= time;
      dt = 0;
    } else this.still = null;
    const { group: g, body, kind, seed } = this;
    const floats = kind === 'wind' || kind === 'water';
    g.position.set(p.x, p.y + (ELEMENTAL_MODELS[kind].hover ? 0.25 + Math.sin(time * 2.2 + seed) * 0.12 : 0), p.z);
    if (!stone && p.death === 0) this.heft.step(p.yaw, p.speed, dt, kind === 'treant' || kind === 'golem' ? 7 : 12);
    const pace = p.death > 0 ? 0 : this.heft.speed;
    g.rotation.y = this.heft.yaw;
    // Hit flinch and death (shared by every monster).
    const dies: DeathStyle = kind === 'treant' ? 'timber' : kind === 'vine' ? 'wilt' : 'crumble';
    applyReaction(g, p.flash, p.death, dies, time, seed, 0.45);

    const move = Math.min(1, pace / 3.5);
    const stunned = p.stun > 0.5 && p.death === 0;
    const calm = !stunned && p.calm > 0.5 && p.calm < 1.5 && p.death === 0;
    if (!stunned) this.phase += dt * (1.5 + Math.min(pace, 9) * 2.1 * this.stride);
    const up = p.mode === 1 ? p.act : 0;
    this.wind = up > this.wind ? up : THREE.MathUtils.damp(this.wind, up, 18, dt);
    this.hit = THREE.MathUtils.damp(this.hit, p.mode === 2 ? 1 : 0, p.mode === 2 ? 28 : 8, dt);
    const { phase, hit, wind: w } = this;
    const s = Math.sin(phase);
    const idle = Math.sin(time * 1.8 + seed);

    for (const k of [-1, 1]) {
      this.turn(`leg_${k}`, s * k * 0.55 * move);
      this.turn(`shin_${k}`, Math.max(0, -Math.cos(phase) * k) * 0.8 * move);
      const flow = floats ? Math.sin(time * 2.6 + k + seed) * 0.16 : 0;
      this.turn(`arm_${k}`, -s * k * 0.4 * move * (floats ? 0.3 : 1) + flow - 2.3 * w - 0.85 * hit, 0, (flow - 0.25 * w) * k);
      this.turn(`forearm_${k}`, -0.12 * move - 0.35 * w);
    }
    this.turn('head', idle * 0.05 - w * 0.14 + hit * 0.16, Math.sin(time * 0.8 + seed) * 0.13 * (1 - move) * (1 - w));
    body.position.y = floats ? 0 : Math.abs(Math.cos(phase)) * 0.05 * move * body.scale.y;
    body.rotation.x = 0.08 * move - 0.14 * w + 0.24 * hit;
    body.rotation.z = stunned ? Math.sin(time * 9) * 0.1 : floats ? idle * 0.06 : s * 0.04 * move;

    if (this.claps) this.clap(p.death > 0 ? 0 : w, p.death > 0 ? 0 : hit, time);

    const trait = p.death > 0 ? 0 : (p.trait ?? 0);
    this.trait = THREE.MathUtils.damp(this.trait, trait, 9, dt);
    if (kind === 'vine') this.lash(w, hit, p.death);
    else if (kind === 'treant') {
      this.root(w, hit, p.death);
      if (this.trait > 0.01) this.heal(this.trait, time);
    }
    const t = this.trait;
    if (kind === 'fire' && t > 0.01) {
      // Put out, or burnt out: slumped over, hardly a flame left.
      body.rotation.x += 0.3 * t;
      this.turn('head', 0.45 * t, 0, idle * 0.1 * t);
      for (const k of [-1, 1]) this.turn(`arm_${k}`, -0.35 * t, 0, k * 0.08);
    } else if (kind === 'wind') body.scale.set(this.size * (1 + 0.22 * t), this.size, this.size * (1 + 0.22 * t));
    const shell = this.joints.get('shell');
    if (shell) shell.visible = this.joints.get('shell2')!.visible = trait < 0.5;
    // Whorls turn at different paces, and faster as it gathers itself.
    for (const [i, o] of this.spins.entries()) o.rotation.y -= dt * (5 + i * 1.3 + p.speed + w * 14 + t * 22);
    for (const [i, f] of this.flames.entries()) {
      f.scale.set(1, 0.9 + Math.abs(Math.sin(time * 7 + i * 1.7 + seed)) * 0.3 + w * (this.claps ? 0.9 : 0.35), 1).multiplyScalar(kind === 'fire' ? 1 - 0.72 * t : 1);
      f.rotation.set(-0.3 * move + Math.sin(time * 6 + i) * 0.06, 0, Math.sin(time * 5 + i * 2.1) * 0.1);
    }
    for (const [i, o] of this.bobs.entries()) o.joint.position.y = o.y + Math.sin(time * 2.4 + i * 2 + seed) * 0.09;

    moodTint(this.material, stunned, calm, p.flash, this.glow, stone);
    crumble(this.material, p.death);
    this.stars.visible = (stunned || p.calm > 1.5) && !stone && p.death === 0;
    this.stars.scale.setScalar(p.calm > 1.5 ? 1.7 : 1); // (blind: they swim before its eyes)
    if (this.stars.visible) this.stars.rotation.y = time * 4;
  }

  /** The Inferno: draws a breath and swells, arms flung wide, then claps both fists together in front. */
  private clap(w: number, hit: number, time: number): void {
    const { body } = this;
    body.scale.setScalar(this.size * (1 + 0.1 * w - 0.03 * hit));
    if (w < 0.01 && hit < 0.01) return;
    const calm = 1 - Math.max(w, hit);
    for (const k of [-1, 1]) {
      const arm = this.joints.get(`arm_${k}`)!.rotation;
      const swing = arm.x + 2.3 * w + 0.85 * hit; // (the walk's own share)
      arm.set(swing * calm - 0.35 * w - 1.35 * hit, 0, k * (1.45 * w - 0.84 * hit + Math.sin(time * 29) * 0.03 * w));
      this.turn(`forearm_${k}`, -0.25 * w - 0.1 * hit);
    }
    this.turn('head', -0.3 * w + 0.2 * hit);
    body.rotation.x = -0.18 * w + 0.26 * hit;
  }

  /** The thorn vine: twists back with one long arm trailing, then whips it round across the front. */
  private lash(w: number, hit: number, death: number): void {
    const { body } = this;
    const limp = THREE.MathUtils.smoothstep(death, 0, 0.45);
    const arm = this.joints.get('arm_-1');
    const other = this.joints.get('arm_1');
    if (w > 0.01 || hit > 0.01) {
      arm?.rotation.set(-1.25 * w - 1.45 * hit, -0.4 * w + 0.5 * hit, -1.1 * w - 0.1 * hit);
      this.turn('forearm_-1', -0.9 * w + 0.15 * hit);
      other?.rotation.set(0.45 * w - 0.35 * hit, 0, 0.35 * w + 0.5 * hit);
      body.rotation.y = -0.75 * w + 0.85 * hit;
      body.rotation.x = -0.12 * w + 0.32 * hit;
    } else body.rotation.y = 0;
    // Reaching out to grab: the arm shoots out to three times its length, straight ahead.
    const reach = this.trait * hit;
    arm?.scale.set(1 - reach * 0.25, 1 + reach * 2.4, 1 - reach * 0.25);
    if (this.trait > 0.01) {
      body.rotation.y *= 1 - 0.75 * this.trait;
      if (hit > 0.01) arm?.rotation.set(-1.5 * hit, 0.12, -0.12);
    }
    if (!limp) return;
    // Its flower droops, its arms hang.
    this.turn('head', 0.95 * limp, 0.2 * limp, 0.25 * limp);
    for (const k of [-1, 1]) {
      this.turn(`arm_${k}`, -0.5 * limp, 0, 0.12 * k * limp);
      this.turn(`leg_${k}`, -0.55 * limp, 0, 0.2 * k * limp);
      this.turn(`shin_${k}`, 1.1 * limp);
    }
    body.rotation.x = 0.3 * limp;
  }

  /** The treant, rooted: sunk into the ground to its knees, its arms and crown spread to the sun, drinking. */
  private heal(k: number, time: number): void {
    const { body } = this;
    const drink = Math.sin(time * 3.2) * 0.05;
    body.position.y -= (0.36 + drink * 0.6) * k * body.scale.y;
    body.rotation.set(0, 0, Math.sin(time * 1.4) * 0.03 * k);
    this.turn('head', -0.3 * k, 0, Math.sin(time * 1.7) * 0.06 * k);
    for (const s of [-1, 1]) {
      this.turn(`arm_${s}`, -0.35 * k, 0, s * (2.05 + drink) * k);
      this.turn(`leg_${s}`, 0, 0, s * 0.3 * k);
    }
  }

  /** The treant: draws itself up with its arms wide, then drives both fists into the ground to send its roots out. */
  private root(w: number, hit: number, death: number): void {
    const { body } = this;
    if (w > 0.01 || hit > 0.01) {
      for (const k of [-1, 1]) {
        this.turn(`arm_${k}`, -1.5 * w - 0.75 * hit, 0, k * (0.95 * w - 0.12 * hit));
        this.turn(`forearm_${k}`, -0.7 * w - 0.1 * hit);
        this.turn(`leg_${k}`, -0.5 * hit);
        this.turn(`shin_${k}`, 0.95 * hit);
      }
      body.rotation.x = -0.2 * w + 0.55 * hit;
      body.position.y -= 0.1 * hit * body.scale.y;
      this.turn('head', -0.2 * w - 0.25 * hit);
    }
    if (!death) return;
    // It goes down stiff as a trunk, arms flung out.
    const out = THREE.MathUtils.smoothstep(death, 0.1, 0.4);
    for (const k of [-1, 1]) this.turn(`arm_${k}`, -0.6 * out, 0, k * 1.0 * out);
  }
}
