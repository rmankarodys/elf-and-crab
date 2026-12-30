import * as THREE from 'three';
import { solid } from '../world/hills';
import { applyReaction, Heft } from './reactions';
import { assemble, crumble, moodTint, type Bone, type Sculpt } from './sculpt';
import * as goblins from './goblins';
import * as orcs from './orcs';
import * as undead from './undead';
import * as underworld from './underworld';
import { glowTexture } from '../util/glow';
import { CLIMBING, MOVE, type BeastPose } from './beastVisual';
import type { MonsterKind } from './enemies';

type Rig = 'biped' | 'crawler' | 'worm' | 'ghost' | 'blob';
/** How a two-legged monster attacks. */
type Move = 'swing' | 'slam' | 'punch' | 'bow' | 'cast' | 'gun' | 'throw' | 'dive' | 'whirl' | 'pistons' | 'rise';

/** How tall each monster stands in the world (m, to the top of its head) and how it moves. */
export const MONSTER_MODELS: Record<Exclude<MonsterKind, 'inferno' | 'ashking' | 'horntotem' | 'runestone' | 'mark'>, { height: number; rig: Rig; hover?: boolean; move?: Move }> = {
  // Goblins (Flooded Hall)
  brawler: { height: 1.45, rig: 'biped', move: 'punch' },
  rotor: { height: 1.45, rig: 'biped', hover: true, move: 'dive' },
  riveter: { height: 1.45, rig: 'biped', move: 'gun' },
  lobber: { height: 1.45, rig: 'biped', move: 'throw' },
  tinkerer: { height: 1.55, rig: 'biped', move: 'swing' },
  scrapboss: { height: 3.4, rig: 'biped', move: 'pistons' },
  // Undead (Crypt)
  skeleton: { height: 1.9, rig: 'biped', move: 'swing' },
  skelarcher: { height: 1.9, rig: 'biped', move: 'bow' },
  ghost: { height: 1.9, rig: 'ghost', hover: true },
  zombie: { height: 2.3, rig: 'biped', move: 'slam' },
  knight: { height: 2.2, rig: 'biped', move: 'swing' },
  necromancer: { height: 3.2, rig: 'biped', move: 'rise' },
  // Orcs (Orc Fort)
  orcscout: { height: 2.0, rig: 'biped', move: 'swing' },
  orcwarrior: { height: 2.2, rig: 'biped', move: 'swing' },
  orcarcher: { height: 2.1, rig: 'biped', move: 'bow' },
  shaman: { height: 2.1, rig: 'biped', move: 'cast' },
  shieldguard: { height: 2.4, rig: 'biped', move: 'swing' },
  chieftain: { height: 3.5, rig: 'biped', move: 'whirl' },
  // Underworld dwellers (Crystal Cave)
  spider: { height: 1.3, rig: 'crawler' },
  ooze: { height: 1.5, rig: 'blob' },
  sporecrawler: { height: 1.3, rig: 'crawler' },
  mushroom: { height: 2.1, rig: 'biped', move: 'slam' },
  mold: { height: 2.3, rig: 'biped', move: 'slam' },
  caveworm: { height: 4.6, rig: 'worm' },
};
type ModelKind = keyof typeof MONSTER_MODELS;

const MAKERS: Record<ModelKind, () => Sculpt> = { ...underworld, ...undead, ...orcs, ...goblins };
const made = new Map<ModelKind, { model: Bone[]; height: number }>();

/** A monster's shapes and joints (made once, then shared), and how tall they are as sculpted. */
export function monsterModel(kind: ModelKind): { model: Bone[]; height: number } {
  let m = made.get(kind);
  if (!m) {
    const model = MAKERS[kind]().build();
    const top = (b: Bone) => (b.paint!.computeBoundingBox(), b.paint!.boundingBox!.max.y + b.at.y);
    const head = MONSTER_MODELS[kind].rig === 'biped' ? model.filter((b) => b.paint && b.name === 'head') : [];
    made.set(kind, (m = { model, height: Math.max(...(head.length ? head : model.filter((b) => b.paint)).map(top)) }));
  }
  return m;
}

/** Sculpts every monster ahead of time, so the first one met doesn't cause a hitch. */
export function prepareMonsters(): void {
  for (const kind of Object.keys(MONSTER_MODELS) as ModelKind[]) monsterModel(kind);
}

/** How long the chieftain's whirl takes to go round (s): inside the time he stands after a blow. */
const WHIRL = 0.38;

const GHOST_GLOW = new THREE.Color(0x0d3a28);

/**
 * One goblin / undead / orc / underworld monster: its sculpted joints (figures.ts) moved by a
 * BeastPose. Two-legged ones step from hip and knee and each fights its own way (axes swing overhead,
 * archers draw, bombers throw); spiders scuttle, the worm sways, ghosts float, slimes wobble. `y`
 * below zero sinks it into the ground (the worm burrowing).
 */
export class MonsterVisual {
  readonly group = solid(new THREE.Group());
  private readonly body = new THREE.Group();
  private readonly joints: Map<string, THREE.Group>;
  private readonly crawl: { hip: THREE.Group; side: number; i: number }[] = [];
  private readonly bobs: { joint: THREE.Group; y: number }[] = [];
  private readonly material: THREE.MeshToonMaterial;
  private readonly stars = new THREE.Group();
  private readonly rig: Rig;
  private readonly move: Move;
  private readonly hover: boolean;
  private readonly scale: number;
  /** Bigger ones take longer steps. */
  private readonly stride: number;
  private readonly kind: ModelKind;
  private readonly headY: number;
  private readonly headZ: number;
  private readonly neckY: number;
  /** The left elbow, at rest. */
  private readonly elbow = new THREE.Vector3();
  private phase = Math.random() * 10;
  /** Which way it falls when it dies. */
  private readonly seed = Math.random() * 10;
  /** Eased: how far it has wound up, and how far into its attack it is (0..1). */
  private wind = 0;
  private hit = 0;
  /** How far round the chieftain's whirl has gone (0 … 1: once round, then 0 again). */
  private whirl = 0;
  private striking = false;

  constructor(kind: ModelKind) {
    const def = MONSTER_MODELS[kind];
    this.kind = kind;
    this.rig = def.rig;
    this.move = def.move ?? 'slam';
    this.hover = !!def.hover;
    const { model, height } = monsterModel(kind);
    this.scale = def.height / height;
    this.stride = Math.sqrt(2 / def.height);
    const trunk = model.find((b) => b.paint && b.name === 'body');
    trunk?.paint!.computeBoundingBox();
    this.half = trunk ? Math.min(trunk.paint!.boundingBox!.max.x, -trunk.paint!.boundingBox!.min.x) * this.scale * 0.8 : 0.3;
    this.group.add(this.body);
    const { joints, material } = assemble(model, this.body);
    this.joints = joints;
    this.headY = joints.get('head')?.position.y ?? 0;
    this.headZ = joints.get('head')?.position.z ?? 0;
    this.neckY = joints.get('neck')?.position.y ?? 0;
    this.elbow.copy(joints.get('forearm_1')?.position ?? this.elbow);
    this.material = material;
    for (const [name, joint] of joints) {
      const leg = /^leg_(-?1)_(\d)$/.exec(name);
      if (leg) this.crawl.push({ hip: joint, side: Number(leg[1]), i: Number(leg[2]) });
      if (name.startsWith('bob_')) this.bobs.push({ joint, y: joint.position.y });
    }
    const starMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xfff27a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Sprite(starMat);
      s.scale.setScalar(0.35);
      const a = (i / 3) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.5, 0, Math.sin(a) * 0.5);
      this.stars.add(s);
    }
    this.stars.position.y = def.height + 0.3;
    this.stars.visible = false;
    this.group.add(this.stars);
  }

  private turn(name: string, x: number, y = 0, z = 0): void {
    this.joints.get(name)?.rotation.set(x, y, z);
  }

  private readonly heft = new Heft();
  /** From its middle to its side (m): how it lies when it's down. */
  private readonly half: number;

  /** Turned to stone: the moment it stands still in. */
  private still: number | null = null;

  apply(p: BeastPose, dt: number, time: number): void {
    const stone = p.stun > 1.5 && p.death === 0;
    if (stone) {
      time = this.still ??= time;
      dt = 0;
    } else this.still = null;
    const g = this.group;
    const { rig, body: b, seed } = this;
    const hover = this.hover ? 0.3 + Math.sin(time * 2.4 + seed) * 0.12 : 0;
    g.position.set(p.x, p.y + hover, p.z);
    if (!stone && p.death === 0) this.heft.step(p.yaw, p.speed, dt, this.stride < 0.82 ? 9 : 14);
    const pace = p.death > 0 ? 0 : this.heft.speed;
    g.rotation.y = this.heft.yaw;
    // Hit flinch and death (shared by every monster).
    applyReaction(g, p.flash, p.death, rig === 'ghost' ? 'float' : rig === 'blob' ? 'splat' : rig === 'worm' ? 'burrow' : 'topple', time, seed, this.half);

    const move = Math.min(1, pace / 3.5);
    const stunned = p.stun > 0.5 && p.death === 0;
    const calm = !stunned && p.calm > 0.5 && p.calm < 1.5 && p.death === 0;
    if (!stunned) this.phase += dt * (1.5 + Math.min(pace, 9) * 2.1 * this.stride);
    const wind = p.mode === 1 ? p.act : 0;
    this.wind = wind > this.wind ? wind : THREE.MathUtils.damp(this.wind, wind, 18, dt);
    this.hit = THREE.MathUtils.damp(this.hit, p.mode === 2 ? 1 : 0, p.mode === 2 ? 28 : 8, dt);
    const strike = p.mode === 2;
    if (strike && !this.striking && p.move !== MOVE.charge && p.move !== MOVE.shoot) this.whirl = 0.001;
    this.striking = strike;
    if (this.whirl > 0) this.whirl = p.death > 0 || p.mode === 1 || this.whirl + dt / WHIRL >= 1 ? 0 : this.whirl + dt / WHIRL;
    const { phase, hit } = this;
    const w = this.wind;
    const s = Math.sin(phase);
    const idle = Math.sin(time * 1.9 + seed);

    b.position.set(0, 0, 0);
    b.rotation.set(0, 0, 0);
    const trait = p.trait ?? 0;
    const size = this.scale * (this.kind === 'ooze' && trait > 0.5 ? 0.62 : 1); // (half of one that split)
    b.scale.setScalar(size);
    this.turn('head', idle * 0.04 + hit * 0.12 - w * 0.12, Math.sin(time * 0.8 + seed) * 0.14 * (1 - move) * (1 - w));

    if (rig === 'biped') this.walk(s, move, w, hit, idle, time, p.move ?? MOVE.usual);
    else if (rig === 'crawler') {
      for (const leg of this.crawl) {
        const a = phase * 1.5 + (leg.i + (leg.side > 0 ? 0 : 1)) * Math.PI;
        // The front legs rear up to strike.
        const rear = leg.i === (this.crawl.length === 8 ? 3 : 2) ? w * 0.75 + hit * 0.2 : 0;
        leg.hip.rotation.set(-rear * 0.6, Math.sin(a) * 0.32 * move, leg.side * (Math.max(0, Math.cos(a)) * 0.28 * move + rear * 0.5));
      }
      b.position.y = Math.abs(Math.sin(phase * 1.5)) * 0.04 * move - w * 0.08;
      b.position.z = -w * 0.16 + hit * 0.1;
      b.rotation.x = -w * 0.32 + hit * 0.16;
      b.rotation.z = Math.sin(phase * 1.5) * 0.03 * move;
    } else if (rig === 'worm') {
      const sway = Math.sin(time * 1.6 + seed);
      b.rotation.z = sway * 0.05;
      // Draws down and back like a spring, its mouth still on you, then snaps out long to bite.
      b.scale.set(size * (1 + w * 0.06 - hit * 0.04), size * (1 - w * 0.12 + hit * 0.06), size * (1 + w * 0.06 - hit * 0.04));
      b.rotation.x = -w * 0.1 + hit * 0.2;
      this.joints.get('neck')!.position.y = this.neckY - w * 0.55;
      this.turn('neck', -w * 1.0 + hit * 0.85 + idle * 0.05, 0, Math.sin(time * 1.6 + seed - 0.7) * 0.09 * (1 - w));
      this.turn('head', w * 1.2 - hit * 0.4 + idle * 0.07 + Math.sin(time * 31) * 0.025 * w, Math.sin(time * 1.1 + seed) * 0.14 * (1 - w), Math.sin(time * 1.6 + seed - 1.4) * 0.1);
    } else if (rig === 'blob') {
      // Slumps to gather itself, springs up as it spits, and wobbles along.
      const squash = w * 0.24 - hit * 0.2 + Math.sin(phase * 1.2) * (0.035 + 0.06 * move);
      b.scale.set(size * (1 + squash * 0.6), size * (1 - squash), size * (1 + squash * 0.6));
      b.rotation.x = Math.sin(phase * 1.2 + 1) * 0.06 * move - w * 0.1 + hit * 0.18;
      b.rotation.z = idle * 0.035;
    } else {
      b.rotation.x = 0.14 * move + hit * 0.25;
      b.rotation.z = Math.sin(time * 1.5 + seed) * 0.06;
      this.turn('tail', 0.35 * move + Math.sin(time * 2.6 + seed) * 0.13, 0, Math.sin(time * 2.1 + seed) * 0.12);
      // Reaches out as it comes for you.
      for (const k of [-1, 1]) this.turn(`arm_${k}`, -0.55 * move + Math.sin(time * 2.8 + k + seed) * 0.16, 0, Math.sin(time * 2.2 + k) * 0.16 * k);
    }
    this.trick(trait, p.death, idle, time);
    if (p.mode === CLIMBING) b.rotation.x -= (p.act * Math.PI) / 2; // (nose up, its feet to the wall)
    if (stunned || p.mode === 3) b.rotation.z += Math.sin(time * 9) * (stunned ? 0.1 : 0.03);

    const spin = this.joints.get('spin');
    if (spin) spin.rotation.y += dt * 25;
    const saw = this.joints.get('saw');
    if (saw) saw.rotation.x += dt * (2 + 30 * Math.max(w, hit));
    for (const [i, o] of this.bobs.entries()) o.joint.position.y = o.y + Math.sin(time * 2.5 + i * 2 + seed) * 0.07;

    moodTint(this.material, stunned, calm, p.flash, rig === 'ghost' ? GHOST_GLOW : null, stone);
    crumble(this.material, p.death, this.kind === 'ghost' ? trait * 0.3 : 0);
    this.stars.visible = (stunned || p.calm > 1.5) && !stone && p.death === 0;
    this.stars.scale.setScalar(p.calm > 1.5 ? 1.7 : 1); // (blind: they swim before its eyes)
    if (this.stars.visible) this.stars.rotation.y = time * 4;
  }

  /** Each kind's own trick (BeastPose.trait, 0 … 1). */
  private trick(k: number, death: number, idle: number, time: number): void {
    const b = this.body;
    const head = this.joints.get('head');
    const ward = this.joints.get('ward');
    if (ward) {
      ward.visible = k > 0.05 && death === 0;
      ward.scale.setScalar(Math.max(0.01, k));
      ward.rotation.y = time * 1.4;
    }
    if (this.kind === 'mushroom' && head) {
      // Down into the ground, till only its cap shows (trembling a little).
      if (k > 0) {
        b.position.y -= 1.28 * k * this.scale;
        head.rotation.set(0.1 * k + Math.sin(time * 23) * 0.015, 0, 0);
      }
    } else if (this.kind === 'skeleton' && head) {
      // A heap of bones, its skull on top.
      head.position.set(0, this.headY - 0.5 * k, this.headZ + 0.42 * k);
      if (k > 0) {
        head.rotation.set(-0.35 * k, 0.5 * k, 0.4 * k);
        b.position.y -= 0.5 * k * this.scale;
        b.rotation.x += 0.25 * k;
        for (const side of [-1, 1]) {
          this.turn(`leg_${side}`, -1.35 * k, side * 0.6 * k, side * 0.5 * k);
          this.turn(`shin_${side}`, 1.1 * k);
          this.turn(`arm_${side}`, -0.7 * k, 0, side * 0.9 * k);
          this.turn(`forearm_${side}`, -0.6 * k);
        }
      }
    } else if (this.kind === 'zombie' && k > 0) {
      // Arms out, jaw first.
      b.rotation.x += 0.22 * k;
      for (const side of [-1, 1]) {
        const arm = this.joints.get(`arm_${side}`)!;
        arm.rotation.x = Math.min(arm.rotation.x, -1.25 * k + Math.sin(time * 9 + side) * 0.12);
      }
    } else if (this.kind === 'orcwarrior' && k > 0) {
      // Seeing red: hunched, shaking.
      b.rotation.x += 0.2 * k;
      b.position.x = Math.sin(time * 38) * 0.02 * k;
      head!.rotation.x -= 0.25 * k;
    } else if (this.kind === 'shieldguard' && k > 0) {
      // Its shield knocked wide.
      this.turn('arm_1', 0.5 * k, 0, 1.25 * k);
      this.turn('off', 0, 1.1 * k, 0.5 * k);
      b.rotation.y -= 0.2 * k;
    } else if ((this.kind === 'chieftain' || this.kind === 'scrapboss') && k > 0) {
      // Worn out: bent over, arms hanging, breathing hard.
      const breath = Math.sin(time * 6) * 0.04;
      b.rotation.x = (0.34 + breath) * k;
      head!.rotation.set((0.4 + breath) * k, 0, Math.sin(time * 2.5) * 0.12 * k);
      for (const side of [-1, 1]) {
        this.turn(`arm_${side}`, -0.45 * k, 0, side * 0.1 * k);
        this.turn(`forearm_${side}`, -0.15 * k);
      }
    } else if (this.kind === 'caveworm' && k > 0) {
      // Hung over, its belly up to the sky, gasping.
      const gasp = Math.sin(time * 7) * 0.05;
      this.turn('neck', -0.62 * k + gasp, 0, 0.35 * k);
      this.turn('head', -0.5 * k + gasp * 2, 0, 0.3 * k + idle * 0.06);
      b.rotation.x = -0.12 * k;
    }
  }

  /** Two legs, two arms, and this one's way of fighting. */
  private walk(s: number, move: number, w: number, hit: number, idle: number, time: number, now: number): void {
    const b = this.body;
    const flying = this.hover;
    for (const k of [-1, 1]) {
      const swing = s * k;
      const lift = Math.max(0, -Math.cos(this.phase) * k);
      if (flying) this.turn(`leg_${k}`, 0.25 * move + Math.sin(time * 3 + k) * 0.12 - w * 0.3);
      else {
        this.turn(`leg_${k}`, swing * 0.6 * move);
        this.turn(`shin_${k}`, lift * 0.85 * move);
      }
    }
    b.position.y = flying ? 0 : Math.abs(Math.cos(this.phase)) * 0.05 * move * this.scale + idle * 0.006;
    b.rotation.z = flying ? 0 : s * 0.045 * move;

    // Arms swing with the walk, hands a little raised; then each kind's own attack.
    const step = (k: number) => -s * k * 0.45 * move + idle * 0.04 * k;
    const r = { arm: step(-1), out: 0, fore: -0.15 * move, tool: 0 };
    const l = { arm: step(1), out: 0, fore: -0.15 * move, tool: 0 };
    let [lean, twist] = [0.1 * move, 0];
    switch (this.move) {
      case 'swing':
        r.arm += -2.2 * w - 0.95 * hit;
        r.fore += -0.35 * w;
        r.out = -0.15 * w;
        r.tool = 0.35 * w + 1.75 * hit;
        l.arm += -0.35 * w + 0.35 * hit;
        lean += -0.16 * w + 0.24 * hit;
        twist = -0.35 * w + 0.4 * hit;
        break;
      case 'slam':
        for (const a of [r, l]) {
          a.arm += -2.5 * w - 0.8 * hit;
          a.fore += -0.3 * w + 0.1 * hit;
        }
        lean += -0.2 * w + 0.3 * hit;
        break;
      case 'punch':
        r.arm += 0.75 * w - 1.35 * hit;
        r.fore += -0.9 * w + 1.05 * hit; // (the fist stays level)
        l.arm += -0.6 * w + 0.5 * hit;
        lean += 0.05 * w + 0.16 * hit;
        twist = -0.55 * w + 0.5 * hit;
        break;
      case 'bow': {
        // The bow comes up, the other hand draws back to the cheek.
        const aim = Math.max(w > 0 ? Math.min(1, w * 2.5) : 0, hit);
        l.arm = l.arm * (1 - aim) - 1.2 * aim;
        l.fore = -0.25 * aim - 0.1;
        r.arm = r.arm * (1 - aim) - (1.25 - w * 0.35) * aim;
        r.fore = -(0.3 + w * 1.1) * aim;
        r.out = 0.55 * aim;
        l.out = -0.25 * aim;
        twist = 0.45 * aim * (1 - hit * 0.3);
        lean += -0.05 * w;
        break;
      }
      case 'cast':
        // The staff lifts and thrusts, the free hand calls.
        r.arm = r.arm * 0.4 - 0.75 * w - 0.95 * hit;
        r.fore = -0.35 * w;
        r.tool = 0.95 * w + 1.15 * hit - r.arm * 0.2;
        l.arm += -1.7 * w - 1.25 * hit;
        l.out = 0.3 * w;
        lean += -0.12 * w + 0.16 * hit;
        break;
      case 'whirl': {
        if (now === MOVE.charge) {
          // Head down behind his left shoulder, one foot scraping, the hammer trailing; then he comes.
          const go = Math.max(w, hit);
          r.arm = r.arm * (1 - go) + 0.75 * go;
          r.out = -0.45 * go;
          r.tool = 0.7 * go;
          l.arm = l.arm * (1 - go) - 0.95 * go;
          l.fore = l.fore * (1 - go) - 1.25 * go;
          l.out = -0.35 * go;
          lean += 0.36 * w + 0.42 * hit;
          twist = -0.55 * go;
          this.turn('head', -0.22 * go, 0.45 * go);
          const scrape = Math.max(0, Math.sin(time * 14)) * Math.min(1, w * 4);
          if (w > 0.01) {
            this.turn('leg_-1', 0.35 * w + scrape * 0.4);
            this.turn('shin_-1', scrape * 0.8);
            this.turn('leg_1', -0.3 * w);
          }
          break;
        }
        if (now === MOVE.shoot) {
          // The hammer stays low; his free hand goes back over the shoulder, and throws.
          l.arm = l.arm * (1 - Math.max(w, hit)) - 2.75 * w - 0.75 * hit;
          l.fore = l.fore * (1 - w) - 0.95 * w;
          l.out = 0.35 * w - 0.25 * hit;
          r.arm += -0.55 * w + 0.6 * hit;
          r.out = -0.3 * Math.max(w, hit);
          lean += -0.2 * w + 0.32 * hit;
          twist = 0.6 * w - 0.65 * hit;
          this.turn('head', -0.05 * w, -0.45 * w + 0.4 * hit);
          break;
        }
        // Coils right round with the hammer held out, eyes on you; then it carries him once about.
        const round = 1 - (1 - this.whirl) ** 2;
        const out = Math.max(w, hit, this.whirl > 0 ? 1 - this.whirl ** 4 : 0);
        r.arm = r.arm * (1 - out) - 1.3 * out;
        r.fore *= 1 - out;
        r.out = -0.35 * out;
        r.tool = 2.6 * out;
        l.arm = l.arm * (1 - out) + 0.35 * out;
        l.out = 0.95 * out;
        lean += -0.08 * w + 0.2 * hit;
        twist = this.whirl > 0 ? -1.25 + (Math.PI * 2 + 1.25) * round : -1.25 * w;
        if (w > 0.01 && !this.whirl) this.turn('head', -0.05 * w, 0.95 * w);
        break;
      }
      case 'pistons': {
        // Both arms pump in turn, faster and faster, the saw spinning up; then one fist is fired.
        const pump = Math.sin(w * w * Math.PI * 5) * Math.min(1, w * 4) * (1 - w ** 6);
        const load = w ** 6; // (the last beat: the right one drawn all the way back)
        r.arm += -0.2 * w + 0.45 * pump + 0.75 * load - 0.95 * hit;
        l.arm += -0.2 * w - 0.45 * pump - 0.35 * load + 0.45 * hit;
        twist = -0.16 * pump - 0.6 * load + 0.55 * hit;
        // The fists stay level and slide on their rods.
        const drive = Math.max(w, hit);
        const slide = (name: string, arm: number, out: number) => this.joints.get(name)!.position.set(this.elbow.x * (name === 'forearm_1' ? 1 : -1), this.elbow.y + Math.sin(arm) * out, this.elbow.z + Math.cos(arm) * out);
        slide('forearm_-1', r.arm, -0.34 * pump - 0.34 * load + 0.62 * hit);
        slide('forearm_1', l.arm, 0.34 * pump + 0.2 * load - 0.2 * hit);
        r.fore += (-r.arm - r.fore - 0.26 * hit) * drive;
        l.fore += (-l.arm - l.fore - 0.26 * hit) * drive;
        lean += -0.05 * w + 0.22 * hit;
        b.position.x = Math.sin(time * 47) * 0.02 * w;
        break;
      }
      case 'rise': {
        if (now === MOVE.vanish) {
          // Wraps himself in his sleeves, turns on the spot and dwindles away; where he comes back, his arms fly open.
          const gone = w ** 3;
          const on = Math.max(w, hit);
          r.arm = r.arm * (1 - on) - 1.15 * w - 0.5 * hit;
          l.arm = l.arm * (1 - on) - 1.15 * w - 0.5 * hit;
          r.out = 0.75 * w - 1.2 * hit;
          l.out = -0.75 * w + 1.2 * hit;
          r.fore = r.fore * (1 - on) - 0.9 * w;
          l.fore = l.fore * (1 - on) - 0.9 * w;
          r.tool = 1.9 * w + 0.5 * hit;
          lean += 0.3 * w - 0.1 * hit;
          twist = gone * Math.PI * 2;
          b.scale.set(1 - 0.86 * gone, 1 - 0.72 * gone, 1 - 0.86 * gone).multiplyScalar(this.scale);
          b.position.y += 0.5 * gone * this.scale;
          if (w > 0.01) this.turn('head', 0.45 * w);
          break;
        }
        // Lifts off the ground, staff overhead and his free hand open; then sweeps it across you.
        b.position.y += (0.75 * w + 0.12 * hit) * this.scale;
        r.arm = r.arm * 0.4 - 2.45 * w - 1.25 * hit;
        r.out = -0.3 * w + 0.35 * hit;
        r.tool = 2.1 * w + 1.9 * hit;
        l.arm = l.arm * (1 - w) - 0.5 * w + 0.5 * hit;
        l.out = 1.25 * w + 0.7 * hit;
        lean += -0.14 * w + 0.2 * hit;
        twist = -0.7 * w + 0.95 * hit;
        for (const k of [-1, 1]) if (w > 0.01) this.turn(`leg_${k}`, 0.35 * w * (k > 0 ? 1 : 0.5));
        break;
      }
      case 'gun':
        r.arm = l.arm = -0.08 * w + 0.1 * hit;
        r.fore = l.fore = 0;
        lean = lean * 0.4 - 0.05 * w - 0.13 * hit;
        this.turn('gun', -0.06 * w + 0.12 * hit * Math.sin(time * 40));
        break;
      case 'throw': {
        r.arm = r.arm * 0.3 - 0.45 * w + 1.15 * hit;
        l.arm += -0.9 * w + 0.4 * hit;
        lean += -0.2 * w + 0.26 * hit;
        twist = -0.35 * w + 0.35 * hit;
        // The bomb leaves his hand, and he pulls out another.
        this.joints.get('tool')?.scale.setScalar(Math.max(0.01, 1 - hit * 1.4));
        break;
      }
      case 'dive':
        r.arm = l.arm = 0.35 * move - 0.6 * w - 1.6 * hit;
        lean += -0.35 * w + 0.75 * hit;
        break;
    }
    b.rotation.x = lean;
    b.rotation.y = twist;
    this.turn('arm_-1', r.arm, 0, r.out);
    this.turn('arm_1', l.arm, 0, l.out);
    this.turn('forearm_-1', r.fore);
    this.turn('forearm_1', l.fore);
    this.turn('tool', r.tool);
    // Shields stay upright whatever the arm does.
    if (this.move === 'swing') this.turn('off', -(l.arm + l.fore) * 0.8);
    this.turn('cape', 0.12 + 0.5 * move + Math.sin(time * 3.4 + this.seed) * (0.05 + 0.08 * move) - lean * 0.5);
  }
}
