import * as THREE from 'three';
import { solid } from '../world/hills';
import { applyReaction } from './reactions';
import { assemble, crumble, moodTint, type Bone } from './sculpt';
import { ashking } from './dragon';
import { glowTexture } from '../util/glow';
import { MOVE, type BeastPose } from './beastVisual';

/** He is a size larger than he was sculpted. */
const SIZE = 1.18;
/** How far his claws reach ahead of the ankle (m, as sculpted). */
const TOE = 1.25;
const foot = new THREE.Vector3();

let made: Bone[] | null = null;

/** The Ash King's shapes and joints (made once). Call ahead of time, so meeting him doesn't cause a hitch. */
export function dragonModel(): Bone[] {
  return (made ??= ashking().build());
}

/**
 * The Ash King (dragon.ts), moved by a BeastPose: four legs stride from hip and knee, the wings beat
 * (and rise high to wind up a big attack), the neck rears back and the jaw drops before fire, the
 * tail sways.
 */
export class DragonVisual {
  readonly group = solid(new THREE.Group());
  private readonly body = new THREE.Group();
  private readonly joints: Map<string, THREE.Group>;
  private readonly material: THREE.MeshToonMaterial;
  /** The fire inside: its seams, eyes and mouth, brighter as an attack builds. */
  private readonly fire = new THREE.MeshBasicMaterial({ vertexColors: true });
  private readonly breath: THREE.Sprite;
  private readonly eyes: THREE.Sprite[] = [];
  /** Smoke curling from the nostrils. */
  private readonly smoke: THREE.Sprite[] = [];
  private readonly stars = new THREE.Group();
  private phase = 0;
  private tired = 0;
  private clear = 1;
  private readonly outlines: THREE.Object3D[] = [];
  /** Which way it falls when it dies. */
  private readonly seed = Math.random() * 10;
  /** Eased: how far he has wound up, and how far into his attack he is (0..1). */
  private wind = 0;
  private hit = 0;
  /** Where his head is in its sweep (-1 one side, 1 the other). */
  private sweep = 0;

  constructor() {
    this.group.add(this.body);
    const { joints, material } = assemble(dragonModel(), this.body);
    this.joints = joints;
    this.material = material;
    for (const [name, joint] of joints) if (name.endsWith('glow')) joint.children.forEach((o) => ((o as THREE.Mesh).material = this.fire));
    // (Always drawn as see-through, at full strength: switching over mid-fight would stutter.)
    this.material.transparent = this.fire.transparent = true;
    this.body.traverse((o) => o.userData.outline && this.outlines.push(o));
    this.body.scale.setScalar(SIZE);
    const glow = (color: number, blending: THREE.Blending) => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, blending, depthWrite: false, transparent: true, opacity: 0 }));
    this.breath = glow(0xff7a1a, THREE.AdditiveBlending);
    this.breath.position.set(0, -0.2, 1.9);
    this.breath.raycast = () => {};
    joints.get('head')!.add(this.breath);
    for (const k of [-1, 1]) {
      const eye = glow(0xffa020, THREE.AdditiveBlending);
      eye.position.set(k * 0.62, 0.3, 0.98);
      eye.scale.setScalar(0.95);
      eye.raycast = () => {};
      joints.get('head')!.add(eye);
      this.eyes.push(eye);
    }
    for (let i = 0; i < 6; i++) {
      const s = glow(0x2a2226, THREE.NormalBlending);
      s.raycast = () => {};
      joints.get('head')!.add(s);
      this.smoke.push(s);
    }
    const starMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xfff27a, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Sprite(starMat);
      s.scale.setScalar(0.6);
      const a = (i / 4) * Math.PI * 2;
      s.position.set(Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1);
      this.stars.add(s);
    }
    this.stars.position.set(0, 8.2, 4.2);
    this.stars.visible = false;
    this.group.add(this.stars);
  }

  /** Turns him see-through while he stands between the camera and `focus`, so the hero is never lost behind a wing. */
  clearView(camera: THREE.Vector3, focus: THREE.Vector3, dt: number): void {
    const { x, z } = this.group.position;
    const [lx, lz] = [camera.x - focus.x, camera.z - focus.z];
    const t = THREE.MathUtils.clamp(((x - focus.x) * lx + (z - focus.z) * lz) / (lx * lx + lz * lz || 1), 0, 1);
    const hides = t > 0.05 && Math.hypot(x - focus.x - lx * t, z - focus.z - lz * t) < 6.5;
    this.clear = THREE.MathUtils.damp(this.clear, hides ? 0.28 : 1, 9, dt);
    this.material.opacity = this.fire.opacity = this.clear;
    // (The outline is one flat colour and can't fade: it goes while he's faint.)
    for (const o of this.outlines) o.visible = this.clear > 0.9;
  }

  private turn(name: string, x: number, y = 0, z = 0): void {
    this.joints.get(name)!.rotation.set(x, y, z);
  }

  /** Turned to stone: the moment it stands still in. */
  private still: number | null = null;

  apply(at: BeastPose, dt: number, time: number): void {
    // Beaten, he doesn't die: he turns north, crouches, and flies away (`off`: how far along that is).
    const off = at.death;
    const up = THREE.MathUtils.clamp((off - 0.5) / 0.5, 0, 1); // (first a few great beats, just off the ground)
    const lift = 1.8 * THREE.MathUtils.smoothstep(off, 0.26, 0.5);
    const p = off === 0 ? at : { ...at, death: 0, stun: 0, calm: 0, trait: 0, flash: 0, mode: 0, act: 0, speed: 0, yaw: at.yaw + Math.atan2(Math.sin(Math.PI - at.yaw), Math.cos(Math.PI - at.yaw)) * THREE.MathUtils.smoothstep(off, 0.05, 0.4), y: at.y + lift + 26 * up ** 2.2, z: at.z - 50 * up ** 1.7 };
    const stone = p.stun > 1.5 && p.death === 0;
    if (stone) {
      time = this.still ??= time;
      dt = 0;
    } else this.still = null;
    const g = this.group;
    g.position.set(p.x, p.y, p.z);
    g.rotation.y = p.yaw;
    // Hit flinch (slight: he is huge) and death.
    applyReaction(g, p.flash * 0.15, p.death, 'topple', time, this.seed, 1.6);

    const move = Math.min(1, p.speed / 4);
    const stunned = p.stun > 0.5 && p.death === 0;
    if (!stunned) this.phase += dt * (1.6 + Math.min(p.speed, 18) * 0.9);
    const charge = p.mode === 1 ? p.act : 0;
    this.wind = charge > this.wind ? charge : THREE.MathUtils.damp(this.wind, charge, 14, dt);
    this.hit = THREE.MathUtils.damp(this.hit, p.mode === 2 ? 1 : 0, p.mode === 2 ? 20 : 6, dt);
    // From one side to the other as he strikes; straight ahead when he swoops.
    const swoop = p.move === MOVE.charge;
    const slam = p.move === MOVE.slam;
    const across = p.death > 0 || stunned || swoop || slam ? 0 : p.mode === 1 ? -p.act : p.mode === 2 ? 1 : 0;
    this.sweep = THREE.MathUtils.damp(this.sweep, across, p.mode === 2 ? 9 : 6, dt);
    const { phase, hit, wind: w, sweep } = this;

    for (const side of [-1, 1])
      for (const i of [0, 1]) {
        if (swoop && w > 0.01) {
          // Down on his haunches, every leg folded.
          this.turn(`leg_${side}_${i}`, -1.2 * w);
          this.turn(`shin_${side}_${i}`, 1.2 * w);
          continue;
        }
        const a = phase + (side * (i ? 1 : -1) > 0 ? 0 : Math.PI); // diagonal pairs
        this.turn(`leg_${side}_${i}`, Math.sin(a) * 0.32 * move - (i ? w * 0.5 : -w * 0.25));
        this.turn(`shin_${side}_${i}`, Math.max(0, -Math.cos(a)) * 0.42 * move);
      }
    this.body.rotation.x = swoop ? 0.05 * w - 0.05 * hit : -0.27 * w + (slam ? 0.12 : 0.07) * hit;
    this.body.rotation.z = stunned ? Math.sin(time * 9) * 0.05 : 0;

    // He rides on whichever foot reaches lowest, so no claw sinks into the floor.
    this.body.position.y = 0;
    let low = 0;
    for (const side of [-1, 1])
      for (const i of [0, 1])
        for (const toe of [0.2, TOE]) {
          foot.set(0, i ? -1.5 : -1.35, i ? toe + 0.5 : toe - 0.6);
          for (let o: THREE.Object3D = this.joints.get(`shin_${side}_${i}`)!; o !== this.group; o = o.parent!) foot.applyEuler(o.rotation).multiply(o.scale).add(o.position);
          low = Math.min(low, foot.y);
        }
    this.body.position.y = -low + Math.sin(time * 1.4) * 0.02;

    // Wings: slow idle beats; flap hard while moving fast; raised high to wind up, then slammed down.
    const beat = Math.sin(time * (1.6 + move * 3)) * (0.1 + 0.25 * move);
    for (const k of [-1, 1]) this.turn(`wing_${k}`, 0, -k * (0.12 - 0.1 * w - 0.25 * hit), k * (beat * (1 - Math.max(w, hit)) - 0.12 + 0.62 * w - 0.2 * hit));
    // The neck rears back in an S, then drives forward; the head keeps its eyes on you.
    this.turn('neck', -0.45 * w + 0.72 * hit + Math.sin(time * 1.1) * 0.04, Math.sin(time * 0.7) * 0.14 * (1 - move) * (1 - Math.max(w, hit)) + 0.55 * sweep);
    this.turn('head', 0.12 + 0.55 * w - 0.45 * hit + Math.sin(time * 1.1 + 1) * 0.04, Math.sin(time * 0.7 + 0.6) * 0.1 * (1 - move) + 0.2 * sweep);
    this.turn('jaw', 0.1 + 0.4 * Math.max(w, hit * 1.25) + Math.max(0, Math.sin(time * 2.3)) * 0.05);
    this.turn('tail', Math.sin(time * 0.9) * 0.04, Math.sin(time * 1.5 + phase * 0.3) * (0.14 + 0.12 * move));
    this.turn('tail2', -0.06, Math.sin(time * 1.5 + phase * 0.3 - 0.9) * (0.24 + 0.15 * move));

    if (p.death === 0 && (swoop || slam)) {
      const on = Math.max(w, hit);
      for (const k of [-1, 1]) {
        const r = this.joints.get(`wing_${k}`)!.rotation;
        // Swoop: folded back against his sides, then half open, swept back. Slam: straight up, then down on both sides.
        const [y, z] = swoop ? [k * (1.15 * w + 0.6 * hit), k * (-0.3 * w + (0.05 + Math.sin(time * 13) * 0.14) * hit)] : [0, k * (0.95 * w - 0.66 * hit)];
        r.set(0, r.y * (1 - on) + y, r.z * (1 - on) + z);
      }
      if (swoop) {
        this.turn('neck', 0.62 * w + 0.5 * hit);
        this.turn('head', -0.42 * w - 0.35 * hit);
      } else {
        this.turn('neck', -0.5 * w + 0.4 * hit);
        this.turn('head', 0.3 * w - 0.1 * hit);
      }
    }

    if (off > 0) {
      // Down on his haunches, wings high; then great slow beats, legs folded, neck stretched out ahead.
      const crouch = THREE.MathUtils.smoothstep(off, 0.05, 0.22) * (1 - THREE.MathUtils.smoothstep(off, 0.24, 0.32));
      const air = THREE.MathUtils.smoothstep(off, 0.24, 0.34);
      for (const side of [-1, 1]) for (const i of [0, 1]) {
        this.turn(`leg_${side}_${i}`, -0.9 * crouch + 0.9 * air * (i ? 1 : -0.6));
        this.turn(`shin_${side}_${i}`, 1.1 * crouch + 0.8 * air);
      }
      const beatNow = Math.sin(time * 7.5);
      for (const k of [-1, 1]) this.turn(`wing_${k}`, 0, k * 0.1 * air, k * (0.95 * crouch + air * (0.15 + 0.75 * beatNow)));
      this.turn('neck', -0.4 * crouch + 0.35 * air);
      this.turn('head', 0.3 * crouch - 0.25 * air);
      this.turn('jaw', 0.1 + 0.6 * crouch);
      this.body.rotation.x = -0.12 * crouch - 0.22 * air;
      this.body.position.y = air > 0 ? -beatNow * 0.35 * air : this.body.position.y;
    }

    // Worn out after his swoops: neck and head on the ground, wings spread, panting.
    const tired = (this.tired = THREE.MathUtils.damp(this.tired, p.death > 0 ? 0 : (p.trait ?? 0), 6, dt));
    if (tired > 0.01) {
      const pant = Math.sin(time * 5) * 0.03;
      const lay = (name: string, x: number, y = 0, z = 0) => {
        const r = this.joints.get(name)!.rotation;
        r.set(r.x + (x - r.x) * tired, r.y + (y - r.y) * tired, r.z + (z - r.z) * tired);
      };
      lay('neck', 0.72 + pant);
      lay('head', -0.35 + pant, 0.12);
      lay('jaw', 0.42 + pant * 3);
      for (const k of [-1, 1]) lay(`wing_${k}`, 0, k * 0.25, -k * 0.32);
    }

    // The fire inside beats like a heart, and swells before he strikes; it goes out when he dies.
    const beatHeart = 0.78 + 0.22 * Math.sin(time * 2.6) ** 2;
    const heat = (beatHeart + 0.7 * Math.max(w, hit)) * (stunned ? 0.45 : 1) * (1 - 0.5 * tired) * (1 - p.death * 0.9);
    this.fire.color.setScalar(heat);
    const mouth = this.breath.material;
    mouth.opacity = Math.min(1, 0.18 * beatHeart + 0.75 * Math.max(w, hit)) * (1 - p.death);
    this.breath.scale.setScalar(1.6 + 1.8 * Math.max(w, hit));
    for (const e of this.eyes) e.material.opacity = Math.min(1, 0.6 * heat);
    this.smoke.forEach((s, i) => {
      const t = (time * 0.45 + i / this.smoke.length) % 1;
      s.position.set((i % 2 ? 1 : -1) * (0.2 + t * 0.5), 0.1 + t * 1.6, 2.4 + t * 0.2);
      s.scale.setScalar(0.35 + t * 1.3);
      s.material.opacity = 0.5 * Math.sin(Math.PI * t) * (1 - p.death);
    });

    moodTint(this.material, stunned, false, p.flash, null, stone);
    if (p.death > 0) {
      crumble(this.material, p.death);
      this.fire.visible = p.death < 0.72;
    }
    this.stars.visible = (stunned || p.calm > 1.5) && !stone && p.death === 0;
    this.stars.scale.setScalar(p.calm > 1.5 ? 1.7 : 1); // (blind: they swim before its eyes)
    if (this.stars.visible) this.stars.rotation.y = time * 4;
  }
}
