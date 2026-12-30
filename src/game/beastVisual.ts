import * as THREE from 'three';
import { solid } from '../world/hills';
import { reach, stepAt, stepRate, stride, type LegShape } from './legs';
import { applyReaction, Heft, type DeathStyle } from './reactions';
import { assemble, crumble, moodTint } from './sculpt';
import { woodlandModel, type Coat } from './woodland';
import { glowTexture } from '../util/glow';
import type { BeastKind } from './enemies';

/** How tall each beast stands in the world, in metres (their shapes: woodland.ts). */
export const BEAST_MODELS: Record<BeastKind, { height: number }> = {
  beetle: { height: 1.1 },
  snake: { height: 1.5 },
  direwolf: { height: 1.8 },
  boar: { height: 1.8 },
  bear: { height: 3.6 },
  beetlequeen: { height: 2.9 },
};

/** How each goes down, and how far its side (or its back) is from its middle, in metres. */
const DEATHS: Record<BeastKind, [DeathStyle, number]> = {
  beetle: ['flip', 0.95],
  beetlequeen: ['flip', 2.2],
  snake: ['slump', 0],
  direwolf: ['topple', 0.3],
  boar: ['topple', 0.45],
  bear: ['topple', 0.85],
};
const ease = (t: number) => { const k = THREE.MathUtils.clamp(t, 0, 1); return k * k * (3 - 2 * k); };

let zed: THREE.Texture | null = null;
function zTexture(): THREE.Texture {
  if (zed || typeof document === 'undefined') return (zed ??= new THREE.Texture());
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d')!;
  g.font = '900 58px system-ui, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff';
  g.fillText('z', 32, 30);
  return (zed = new THREE.CanvasTexture(canvas));
}

/** Everything needed to draw a beast at one moment (sim and familiar view alike). */
export interface BeastPose {
  x: number;
  z: number;
  yaw: number;
  y: number;
  /** Ground speed (drives the gait). */
  speed: number;
  /** Attack progress 0..1 (wind-up, lunge, pound). */
  act: number;
  /** 0 moving, 1 winding up, 2 attacking (lunge / charge / slam), 3 dazed or retreating, 4 climbing. */
  mode: number;
  flash: number;
  stun: number;
  death: number;
  calm: number;
  /**
   * What sets it apart just now. Beetle: 1 on its back; wolf: 1 howling; boar: 1 thorns broken; bear: 0 … 1
   * how much of its crystals is gone; vine: 1 reaching out to grab; treant: 1 rooted, healing.
   */
  trait?: number;
  /** Which kind of attack it is winding up or making (MOVE); stays till the next one begins. Only some bosses show it. */
  move?: number;
}

/** BeastPose.move: attacks that must be told apart before they land. The numbers go to the tablet: only add at the end. */
export const MOVE = { usual: 0, charge: 1, shoot: 2, slam: 3, vanish: 4 } as const;

/** BeastPose.mode: up a cliff (climbers.ts); `act` is how far it's turned up against the wall. */
export const CLIMBING = 4;

/** Sculpts every beast's shapes ahead of time, so the first one met doesn't cause a hitch. */
export function prepareBeasts(): void {
  for (const kind of Object.keys(BEAST_MODELS) as BeastKind[]) woodlandModel(kind);
}

interface Leg {
  hip: THREE.Group;
  shin: THREE.Group | undefined;
  side: number;
  /** Four legs: 0 back, 1 front. The beetle's: 0-2. */
  i: number;
  shape: LegShape;
  /** How far out to the side the foot stands (m). */
  out: number;
}

/** The sole of each leg of each model, found once: the lowest point of its last piece. */
const soles = new Map<string, THREE.Vector3>();
function soleOf(key: string, last: THREE.Object3D): THREE.Vector3 {
  let sole = soles.get(key);
  if (!sole) {
    sole = new THREE.Vector3(0, Infinity, 0);
    for (const o of last.children) {
      const at = (o as THREE.Mesh).geometry?.getAttribute('position');
      if (!at || o.userData.outline) continue;
      for (let i = 0; i < at.count; i++) if (at.getY(i) < sole.y) sole.fromBufferAttribute(at, i);
    }
    soles.set(key, sole);
  }
  return sole;
}

/** Where the hind feet stand (m behind the middle): the bear rears up round them. */
const BEAR_HIND = -0.95;

/**
 * One beast: its sculpted joints moved by a BeastPose. Legs step from hip and knee (the wolf gallops),
 * jaws open for a bite, the snake sways, coils and strikes, the bear rears, the boar paws the ground.
 */
export class BeastVisual {
  readonly group = solid(new THREE.Group());
  private readonly body = new THREE.Group();
  private readonly legs: Leg[] = [];
  private readonly joint: (name: string) => THREE.Group | undefined;
  private readonly material: THREE.MeshToonMaterial;
  private readonly stars = new THREE.Group();
  /** Zzz, over one fast asleep. */
  private zs: THREE.Sprite[] | null = null;
  private readonly kind: BeastKind;
  private readonly size: number;
  private readonly ours: boolean;
  private phase = Math.random() * 10;
  /** Which way it falls when it dies. */
  private readonly seed = Math.random() * 10;
  /** Eased: how far it has wound up, and how far into its attack it is (0..1). */
  private wind = 0;
  private hit = 0;
  /** Eased: `trait` (on its back, howling). */
  private trait = 0;

  /** `size` scales it (a fox is a small wolf). Not the group's own scale: hits and deaths animate that. */
  constructor(kind: BeastKind, coat: Coat = 'wild', size = kind === 'beetlequeen' ? 2.3 : 1) {
    this.kind = kind;
    this.size = size;
    this.ours = coat === 'pet';
    this.group.add(this.body);
    const { joints, material } = assemble(woodlandModel(kind, coat), this.body);
    this.material = material;
    this.joint = (name) => joints.get(name);
    for (const [name, hip] of joints) {
      const m = /^leg_(-?1)_(\d)$/.exec(name);
      if (!m) continue;
      const shin = joints.get(name.replace('leg', 'shin'));
      const sole = soleOf(`${kind}/${coat}/${name}`, shin ?? hip);
      const h = hip.position;
      const k = shin?.position ?? new THREE.Vector3();
      const knee = { y: h.y + k.y, z: h.z + k.z };
      this.legs.push({ hip, shin, side: Number(m[1]), i: Number(m[2]), out: Math.abs(k.x + sole.x), shape: { hip: { y: h.y, z: h.z }, knee, foot: { y: knee.y + sole.y, z: knee.z + sole.z } } });
    }
    // Dizzy stars above the head while stunned.
    const starMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xfff27a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Sprite(starMat);
      s.scale.setScalar(0.35);
      const a = (i / 3) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
      this.stars.add(s);
    }
    this.stars.position.y = BEAST_MODELS[kind].height + 0.3;
    this.stars.visible = false;
    this.group.add(this.stars);
  }

  private readonly heft = new Heft();

  /** Parts that can be broken off. */
  private show(joint: string, there: boolean): void {
    const j = this.joint(joint);
    if (j) j.visible = there;
  }

  /** Turned to stone: the moment it stands still in. */
  private still: number | null = null;

  apply(p: BeastPose, dt: number, time: number): void {
    const stone = p.stun > 1.5 && p.death === 0;
    if (stone) {
      time = this.still ??= time;
      dt = 0;
    } else this.still = null;
    const { kind, body } = this;
    const g = this.group;
    g.position.set(p.x, p.y, p.z);
    if (!stone && p.death === 0) this.heft.step(p.yaw, p.speed, dt, p.mode ? 22 : 13);
    const pace = p.death > 0 ? 0 : this.heft.speed;
    g.rotation.y = this.heft.yaw;
    // Hit flinch and death (shared by every monster).
    applyReaction(g, p.flash, p.death, DEATHS[kind][0], time, this.seed, DEATHS[kind][1] * (this.ours ? this.size : 1));

    const alive = p.death === 0;
    const trait = kind === 'beetle' || kind === 'direwolf' ? (p.trait ?? 0) : 0;
    this.trait = alive ? THREE.MathUtils.damp(this.trait, trait, trait ? 12 : 9, dt) : 0;
    const flip = kind === 'beetle' ? this.trait : 0;
    const howl = kind === 'direwolf' ? this.trait : 0;
    if (flip > 0.01) {
      // Pushed over: it lands on its back, and rocks there until it's up again.
      const side = Math.sin(this.seed * 12.9) >= 0 ? 1 : -1;
      g.rotation.z += side * (flip * Math.PI + Math.sin(time * 7) * 0.13 * flip);
      g.position.y += Math.sin(flip * Math.PI) * 0.6 + flip * DEATHS.beetle[1];
    }
    if (kind === 'boar') this.show('thorns', !p.trait);
    if (kind === 'bear') for (const i of [0, 1, 2]) this.show(`gems_${i}`, (p.trait ?? 0) < (i + 1) / 3 - 0.001);

    const move = Math.min(1, pace / 4);
    const stunned = p.stun > 0.5 && p.death === 0;
    const calm = !stunned && p.calm > 0.5 && p.calm < 1.5 && p.death === 0;
    // Only a beast that hit a wall is dazed; the wolf's "mode 3" is a quick step back.
    const dazed = stunned || (p.mode === 3 && kind !== 'direwolf');
    // The feet keep up with the ground: `half` a stride (m, in the model's own size) each way, on the ground for `duty` of each step.
    const crawls = kind === 'beetle' || kind === 'beetlequeen';
    const rush = kind === 'bear' && !this.ours && p.move === MOVE.charge;
    const gallop = crawls || kind === 'snake' ? 0 : kind === 'direwolf' ? THREE.MathUtils.smoothstep(pace, 4, 7) : p.mode === 2 && (kind !== 'bear' || this.ours || rush) ? 1 : 0;
    const duty = 0.5 - 0.14 * gallop;
    const own = pace / this.size;
    const longest = crawls ? this.legs[0].out * 0.5 : kind === 'snake' ? 1 : (this.legs[0].shape.hip.y - this.legs[0].shape.foot.y) * 0.55;
    const rate = stepRate(own, duty, longest);
    const half = stride(own, duty, rate);
    if (!stunned) this.phase += dt * rate * (kind === 'direwolf' && p.mode === 3 && pace > 3 ? -1 : 1); // (springing back)
    // Rises with the wind-up, comes down fast.
    const wind = p.mode === 1 ? p.act : 0;
    this.wind = wind > this.wind ? wind : THREE.MathUtils.damp(this.wind, wind, 16, dt);
    this.hit = THREE.MathUtils.damp(this.hit, p.mode === 2 ? 1 : 0, p.mode === 2 ? 26 : 9, dt);
    const { phase, hit } = this;
    const w = this.wind;
    // Just after the blow: its head is flung up, and comes back down.
    const toss = p.mode === 2 ? 0 : hit * (1 - hit) * 4;
    // Dying: its legs go first, then the rest of it.
    const [weak, limp] = [ease(p.death / 0.22), ease((p.death - 0.12) / 0.3)];
    const breath = p.death > 0 ? 0 : Math.sin(time * 2.1 + this.seed) * (1 - move);

    body.position.set(0, 0, 0);
    body.rotation.set(0, 0, (dazed ? Math.sin(time * 9) * 0.1 : 0) - this.heft.lean * 0.16 * move);
    body.scale.set(1 - breath * 0.006, 1 + breath * 0.014, 1).multiplyScalar(this.size);
    const head = this.joint('head')!;
    const jaw = this.joint('jaw');
    const tail = this.joint('tail');

    if (kind === 'snake') {
      const sway = Math.sin(time * 2.2 + this.seed);
      body.rotation.y = Math.sin(phase * 1.1) * 0.22 * move;
      body.position.x = Math.sin(phase * 1.1) * 0.07 * move;
      const neck = this.joint('neck')!;
      // Draws back, then whips forward and down; the head stays level.
      neck.rotation.set(-w * 0.45 + hit * 0.8, sway * 0.12 * (1 - w) * (1 - limp), sway * 0.09 * (1 - w) + Math.sin(phase * 1.1) * 0.1 * move);
      head.rotation.set(w * 0.35 - hit * 0.65, sway * 0.16 * (1 - w), 0);
      jaw!.rotation.x = 0.12 + w * 0.45 + hit * 0.75;
      body.position.z = -w * 0.12 + hit * 0.3;
      if (p.calm > 2.5) {
        // Fast asleep: its head down on its coils, breathing.
        neck.rotation.set(1.05 + Math.sin(time * 1.3 + this.seed) * 0.03, 0.5, 0);
        neck.position.y = 0.22;
        head.rotation.set(-0.55, 0.3, 0);
        jaw!.rotation.x = 0;
      } else if (p.death > 0) {
        // It sways, then its head comes down on the ground beside it.
        const reel = Math.sin(p.death * 26) * 0.3 * weak * (1 - limp);
        neck.rotation.set(1.25 * limp - 0.25 * weak * (1 - limp), 0.5 * limp, reel);
        neck.position.y = 0.32 - 0.1 * limp;
        head.rotation.set(-0.85 * limp, 0.3 * limp, 0.5 * limp);
        jaw!.rotation.x = 0.55;
      } else neck.position.y = 0.32;
      tail!.rotation.y = Math.sin(time * (w > 0.05 ? 26 : 3) + this.seed) * 0.12;
    } else if (kind === 'beetle' || kind === 'beetlequeen') {
      for (const leg of this.legs) {
        // Alternating tripods.
        const { ahead, lift } = stepAt((phase + (leg.i + (leg.side > 0 ? 0 : 1)) * Math.PI) / (Math.PI * 2), duty);
        leg.hip.rotation.set(0, -Math.asin(THREE.MathUtils.clamp((ahead * half) / leg.out, -0.8, 0.8)) * leg.side, lift * 0.3 * move * leg.side);
        if (flip > 0.01) leg.hip.rotation.set(0, Math.sin(time * 17 + leg.i * 2.1 + leg.side) * 0.5 * flip, (Math.sin(time * 13 + leg.i) * 0.25 - 0.35) * leg.side * flip);
        // On its back its legs kick, then curl up.
        if (p.death > 0) leg.hip.rotation.set(0, Math.sin(p.death * 60 + leg.i * 2 + leg.side) * 0.4 * (1 - limp), -leg.side * (1.15 * limp + 0.3 * weak));
      }
      body.position.y = Math.abs(Math.sin(phase)) * 0.035 * move;
      body.rotation.z += Math.sin(phase) * 0.04 * move;
      // (They get their horn under you and toss it up.)
      let horn = w * 0.3 - hit * 0.55 - toss * 0.25;
      if (kind === 'beetlequeen') {
        // She sinks between her legs, horn to the ground, and heaves it up; charging, she keeps it down to the end.
        const heave = p.move === MOVE.charge ? toss : hit;
        const sink = 0.26 * w * (1 - heave);
        horn = w * 0.5 + (hit - heave) * 0.4 - heave * 0.8 - (p.move === MOVE.charge ? 0 : toss * 0.2);
        body.position.y += (heave * 0.14 - sink) * this.size;
        body.position.z = (-w * 0.22 + heave * 0.4) * this.size;
        body.rotation.x = w * 0.1 - heave * 0.26;
        for (const leg of this.legs) leg.hip.rotation.z += Math.asin(THREE.MathUtils.clamp(sink / leg.out, 0, 0.6)) * leg.side;
      }
      if (kind === 'beetle') {
        body.position.z = -w * 0.1 + hit * 0.28;
        body.rotation.x = w * 0.1 - hit * 0.22;
      }
      head.rotation.set(Math.sin(time * 1.7 + this.seed) * 0.05 - move * 0.06 + horn, Math.sin(time * 0.9 + this.seed) * 0.12 * (1 - move), 0);
      // The wing cases rattle as it hurries.
      const open = 0.05 + move * (0.1 + Math.abs(Math.sin(time * 21 + this.seed)) * 0.09) + (kind === 'beetlequeen' ? w * 0.5 : 0);
      for (const k of [-1, 1]) this.joint(`wing_${k}`)!.rotation.set(open * 0.5, k * -open, k * open);
    } else {
      const bob = kind === 'bear' ? 0.09 : 0.05;
      // The wolf gets right down before it leaps, and stays down: chest low, haunches up.
      const crouch = kind === 'direwolf' && howl < 0.5 ? ease(w / 0.4) : 0;
      const low = -crouch * 0.3;
      body.position.y = Math.abs(Math.sin(phase)) * bob * move + low;
      body.rotation.x = Math.sin(phase + 0.6) * 0.1 * gallop * move + crouch * 0.17;
      const [cos, sin] = [Math.cos(body.rotation.x), Math.sin(body.rotation.x)];
      for (const leg of this.legs) {
        const front = leg.i === 1;
        // Walking: diagonal pairs; galloping: both hind legs, then both front legs.
        const trot = (front ? 0 : Math.PI) + (leg.side > 0 ? 0 : Math.PI);
        const run = (front ? Math.PI * 0.9 : 0) + (leg.side > 0 ? 0 : 0.5);
        const { ahead, lift } = stepAt((phase + THREE.MathUtils.lerp(trot, run, gallop)) / (Math.PI * 2), duty);
        // Where the sole should be on the ground, seen from the body (which bobs and pitches over it).
        const y = (leg.shape.foot.y * this.size + lift * (0.16 + 0.14 * gallop) * move * this.size - body.position.y) / this.size;
        const z = leg.shape.foot.z + ahead * half;
        const turn = reach(leg.shape, { y: y * cos + z * sin, z: z * cos - y * sin });
        leg.hip.rotation.x = turn.hip;
        leg.shin!.rotation.x = turn.knee;
      }
      let nod = Math.sin(time * 1.6 + this.seed) * 0.035 - Math.sin(phase + 0.6) * 0.07 * move;
      let gape = 0.04 + move * 0.06;
      if (kind === 'direwolf') {
        // Head low as it hunts, jaws open on the run and at the leap.
        nod += 0.1 * move + w * 0.16 - hit * 0.3 + toss * 0.3;
        gape += gallop * (0.16 + Math.sin(time * 7) * 0.08) + w * 0.35 + hit * 0.5;
        // It crouches as it closes in, then springs with its forepaws out.
        body.position.y += hit * 0.3;
        body.position.z += -crouch * 0.12 + hit * 0.42;
        body.rotation.x -= hit * 0.42;
        nod += crouch * 0.1 + Math.sin(time * 34) * 0.03 * crouch; // (its head low, quivering)
        for (const leg of this.legs) {
          leg.hip.rotation.x += leg.i === 1 ? -hit * 1.05 : hit * 0.75;
          leg.shin!.rotation.x += (leg.i === 1 ? 0.55 : 0.1) * hit;
        }
        if (howl > 0.01) {
          // It plants its feet and howls at the sky.
          nod += -0.95 * howl;
          gape = 0.04 + howl * (0.42 + Math.sin(time * 9) * 0.05);
          body.rotation.x += -0.16 * howl;
          for (const leg of this.legs) {
            leg.hip.rotation.x *= 1 - howl;
            leg.shin!.rotation.x *= 1 - howl;
          }
        }
      } else if (kind === 'boar') {
        // Head down, pawing the ground, then the charge.
        nod += w * 0.38 + hit * 0.3 - toss * 0.75; // (and tosses its tusks up at the end)
        body.rotation.x -= toss * 0.12;
        body.position.y += Math.abs(Math.sin(phase)) * 0.09 * hit;
        body.rotation.x += w * 0.06 + hit * 0.05;
        const paw = this.legs.find((l) => l.i === 1 && l.side === 1)!;
        const scrape = Math.max(0, Math.sin(time * 15)) * Math.min(1, w * 4);
        paw.hip.rotation.x += scrape * 0.6;
        paw.shin!.rotation.x += scrape * 0.8;
      } else if (rush) {
        // The bear's charge: head low, weight back, pawing the ground; then flat out.
        nod += w * 0.5 + hit * 0.22 - toss * 0.4;
        gape += w * 0.15 + hit * 0.3;
        body.rotation.x += w * 0.13 + hit * 0.05;
        body.position.z = (-w * 0.22 + hit * 0.12) * this.size;
        const paw = this.legs.find((l) => l.i === 1 && l.side === 1)!;
        const scrape = Math.max(0, Math.sin(time * 14)) * Math.min(1, w * 4);
        paw.hip.rotation.x += scrape * 0.65;
        paw.shin!.rotation.x += scrape * 0.9;
      } else {
        // Rears up on its hind legs, front paws raised, roaring.
        // (A foe rears higher, and its chest and head drop as its paws land.)
        const up = -w * (this.ours ? 0.62 : 0.88);
        const land = this.ours ? 0 : Math.min(1, hit * w * 2.6);
        // (Its hips stay as high as they were, so its hind feet stay on the ground.)
        const hind = this.legs.find((l) => l.i === 0)!.shape.hip.y * this.size;
        body.position.y += BEAR_HIND * Math.sin(up) + hind * (1 - Math.cos(up));
        body.position.z = BEAR_HIND * (1 - Math.cos(up));
        body.rotation.x += up;
        for (const leg of this.legs) {
          leg.hip.rotation.x += leg.i === 0 ? -up : -w * 0.95;
          if (leg.i === 1) leg.shin!.rotation.x += w * 0.5;
        }
        body.rotation.x += land * 0.3;
        nod += w * 0.4 - hit * 0.08 + land * 0.35;
        gape += w * 0.5 + hit * 0.3;
      }
      head.rotation.set(nod + (dazed ? 0.2 : 0), Math.sin(time * 0.8 + this.seed) * 0.13 * (1 - move) * (1 - w), 0);
      jaw!.rotation.x = gape + limp * 0.35;
      if (p.death > 0) {
        // Its forelegs fold, its head goes down; on its side its legs lie straight.
        for (const leg of this.legs) {
          const kneel = weak * (1 - limp) * (leg.i === 1 ? 1 : 0.35);
          leg.hip.rotation.x = -0.55 * kneel + limp * (leg.i === 1 ? -0.35 : 0.3);
          leg.shin!.rotation.x = 1.25 * kneel + 0.2 * limp;
        }
        body.rotation.x += 0.22 * weak * (1 - limp);
        body.position.y -= 0.12 * weak * (1 - limp) * this.size;
        head.rotation.set(0.45 * weak * (1 - limp) + 0.1 * limp, 0.25 * limp, 0.12 * limp);
      }
      tail!.rotation.set(-0.35 * gallop * move, Math.sin(time * (2.5 + pace) * (1 - limp) + this.seed) * (0.14 + 0.16 * move), 0);
    }

    if (p.mode === CLIMBING) body.rotation.x -= (p.act * Math.PI) / 2; // (nose up, its feet to the wall)
    moodTint(this.material, stunned, calm, this.ours ? 0 : p.flash, null, stone); // (the hero's own animals only flinch: red is for foes)
    crumble(this.material, p.death);
    this.stars.visible = (stunned || (p.calm > 1.5 && p.calm < 2.5)) && !stone && p.death === 0;
    this.stars.scale.setScalar(p.calm > 1.5 ? 1.7 : 1); // (blind: they swim before its eyes)
    if (this.stars.visible) this.stars.rotation.y = time * 4;
    if (p.calm > 2.5 && !this.zs) {
      this.zs = [0, 1, 2].map(() => {
        const z = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTexture(), color: 0xcfe0ff, transparent: true, depthWrite: false }));
        this.group.add(z);
        return z;
      });
    }
    this.zs?.forEach((z, i) => {
      z.visible = p.calm > 2.5 && p.death === 0;
      const t = (time * 0.35 + this.seed + i / 3) % 1;
      z.position.set(0.3 + Math.sin(t * 5 + i) * 0.15, 0.9 + t * 1.3, 0.3);
      z.scale.setScalar(0.25 + t * 0.35);
      z.material.opacity = Math.min(1, t * 5) * (1 - t);
    });
  }
}
