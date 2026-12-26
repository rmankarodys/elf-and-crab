import * as THREE from 'three';
import { solid } from '../world/hills';
import { applyReaction } from './reactions';
import { assemble, moodTint } from './sculpt';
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
  /** 0 moving, 1 winding up, 2 attacking (lunge / charge / slam), 3 dazed or retreating. */
  mode: number;
  flash: number;
  stun: number;
  death: number;
  calm: number;
}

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
      if (m) this.legs.push({ hip, shin: joints.get(name.replace('leg', 'shin')), side: Number(m[1]), i: Number(m[2]) });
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
    g.rotation.y = p.yaw;
    // Hit flinch and death (shared by every monster).
    applyReaction(g, p.flash, p.death, 'topple', time, this.seed);

    const move = Math.min(1, p.speed / 4);
    const stunned = p.stun > 0.5 && p.death === 0;
    const calm = !stunned && p.calm > 0.5 && p.calm < 1.5 && p.death === 0;
    // Only a beast that hit a wall is dazed; the wolf's "mode 3" is a quick step back.
    const dazed = stunned || (p.mode === 3 && kind !== 'direwolf');
    if (!stunned) this.phase += dt * (1.5 + p.speed * (kind === 'beetle' ? 3.4 : kind === 'beetlequeen' ? 1.3 : kind === 'bear' ? 1.5 : 1.9));
    // Rises with the wind-up, comes down fast.
    const wind = p.mode === 1 ? p.act : 0;
    this.wind = wind > this.wind ? wind : THREE.MathUtils.damp(this.wind, wind, 16, dt);
    this.hit = THREE.MathUtils.damp(this.hit, p.mode === 2 ? 1 : 0, p.mode === 2 ? 26 : 9, dt);
    const { phase, hit } = this;
    const w = this.wind;
    const breath = Math.sin(time * 2.1 + this.seed) * (1 - move);

    body.position.set(0, 0, 0);
    body.rotation.set(0, 0, dazed ? Math.sin(time * 9) * 0.1 : 0);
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
      neck.rotation.set(-w * 0.45 + hit * 0.8, sway * 0.12 * (1 - w), sway * 0.09 * (1 - w) + Math.sin(phase * 1.1) * 0.1 * move);
      head.rotation.set(w * 0.35 - hit * 0.65, sway * 0.16 * (1 - w), 0);
      jaw!.rotation.x = 0.12 + w * 0.45 + hit * 0.75;
      if (p.calm > 2.5) {
        // Fast asleep: its head down on its coils, breathing.
        neck.rotation.set(1.05 + Math.sin(time * 1.3 + this.seed) * 0.03, 0.5, 0);
        neck.position.y = 0.22;
        head.rotation.set(-0.55, 0.3, 0);
        jaw!.rotation.x = 0;
      } else neck.position.y = 0.32;
      tail!.rotation.y = Math.sin(time * (w > 0.05 ? 26 : 3) + this.seed) * 0.12;
    } else if (kind === 'beetle' || kind === 'beetlequeen') {
      for (const leg of this.legs) {
        // Alternating tripods.
        const a = phase + (leg.i + (leg.side > 0 ? 0 : 1)) * Math.PI;
        leg.hip.rotation.set(0, Math.sin(a) * 0.38 * move, Math.max(0, Math.cos(a)) * 0.3 * move * leg.side);
      }
      body.position.y = Math.abs(Math.sin(phase)) * 0.035 * move;
      body.rotation.z += Math.sin(phase) * 0.04 * move;
      // (The queen throws her horn up before she strikes.)
      const toss = kind === 'beetlequeen' ? hit * 0.35 - w * 0.55 : 0;
      head.rotation.set(Math.sin(time * 1.7 + this.seed) * 0.05 - move * 0.06 + toss, Math.sin(time * 0.9 + this.seed) * 0.12 * (1 - move), 0);
      // The wing cases rattle as it hurries.
      const open = 0.05 + move * (0.1 + Math.abs(Math.sin(time * 21 + this.seed)) * 0.09) + (kind === 'beetlequeen' ? w * 0.5 : 0);
      for (const k of [-1, 1]) this.joint(`wing_${k}`)!.rotation.set(open * 0.5, k * -open, k * open);
    } else {
      const gallop = kind === 'direwolf' ? THREE.MathUtils.smoothstep(p.speed, 4, 7) : p.mode === 2 ? 1 : 0;
      const stride = (kind === 'bear' ? 0.42 : 0.55) * move * (1 + gallop * 0.35);
      for (const leg of this.legs) {
        const front = leg.i === 1;
        // Walking: diagonal pairs; galloping: both hind legs, then both front legs.
        const trot = (front ? 0 : Math.PI) + (leg.side > 0 ? 0 : Math.PI);
        const run = (front ? Math.PI * 0.9 : 0) + (leg.side > 0 ? 0 : 0.5);
        const [a, b] = [phase + trot, phase + run];
        const swing = THREE.MathUtils.lerp(Math.sin(a), Math.sin(b), gallop);
        const lift = THREE.MathUtils.lerp(Math.max(0, -Math.cos(a)), Math.max(0, -Math.cos(b)), gallop);
        leg.hip.rotation.x = swing * stride;
        leg.shin!.rotation.x = lift * stride * 1.7;
      }
      const bob = kind === 'bear' ? 0.09 : 0.05;
      body.position.y = Math.abs(Math.sin(phase)) * bob * move;
      body.rotation.x = Math.sin(phase + 0.6) * 0.1 * gallop * move;
      let nod = Math.sin(time * 1.6 + this.seed) * 0.035 - Math.sin(phase + 0.6) * 0.07 * move;
      let gape = 0.04 + move * 0.06;
      if (kind === 'direwolf') {
        // Head low as it hunts, jaws open on the run and at the leap.
        nod += 0.1 * move - hit * 0.2;
        gape += gallop * (0.16 + Math.sin(time * 7) * 0.08) + hit * 0.45;
      } else if (kind === 'boar') {
        // Head down, pawing the ground, then the charge.
        nod += w * 0.38 + hit * 0.3;
        body.rotation.x += w * 0.06 + hit * 0.05;
        const paw = this.legs.find((l) => l.i === 1 && l.side === 1)!;
        const scrape = Math.max(0, Math.sin(time * 15)) * Math.min(1, w * 4);
        paw.hip.rotation.x += scrape * 0.6;
        paw.shin!.rotation.x += scrape * 0.8;
      } else {
        // Rears up on its hind legs, front paws raised, roaring.
        const up = -w * 0.62;
        body.position.y += BEAR_HIND * Math.sin(up);
        body.position.z = BEAR_HIND * (1 - Math.cos(up));
        body.rotation.x += up;
        for (const leg of this.legs) {
          leg.hip.rotation.x += leg.i === 0 ? -up : -w * 0.95;
          if (leg.i === 1) leg.shin!.rotation.x += w * 0.5;
        }
        nod += w * 0.4 - hit * 0.08;
        gape += w * 0.5 + hit * 0.3;
      }
      head.rotation.set(nod + (dazed ? 0.2 : 0), Math.sin(time * 0.8 + this.seed) * 0.13 * (1 - move) * (1 - w), 0);
      jaw!.rotation.x = gape;
      tail!.rotation.set(-0.35 * gallop * move, Math.sin(time * (2.5 + p.speed) + this.seed) * (0.14 + 0.16 * move), 0);
    }

    moodTint(this.material, stunned, calm, this.ours ? 0 : p.flash, null, stone); // (the hero's own animals only flinch: red is for foes)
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
