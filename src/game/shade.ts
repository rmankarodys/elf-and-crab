import * as THREE from 'three';
import { glowTexture } from '../util/glow';
import { solid } from '../world/hills';
import type { WalkMap } from './walkmap';

/**
 * The shadow creature, behind the Singing Crystals and the golem (docs/requirements/side-quests.md). Once in every level
 * it stands some way off and looks at the hero, then sinks into the ground. It does nothing, and nothing touches it.
 */
export const SHADE = { rise: 0.9, stays: 5, sink: 0.7, near: 9, from: 13, to: 19 };

type Spot = { x: number; z: number };

export class Shade {
  readonly group = solid(new THREE.Group());
  private readonly cloak: THREE.MeshBasicMaterial;
  private readonly eyes: THREE.SpriteMaterial;
  private readonly body = new THREE.Group();
  private at: Spot | null = null;
  private yaw = 0;
  private t = 0;
  private going = false;
  /** How far out of the ground it is, 0–1. */
  private up = 0;
  seen = false;

  constructor() {
    this.cloak = new THREE.MeshBasicMaterial({ color: 0x0c0714, transparent: true, opacity: 0.94 });
    // A tall, narrow cloak with a bowed hood, ragged at the hem.
    const cloak = new THREE.LatheGeometry([[0.62, 0], [0.5, 0.5], [0.36, 1.3], [0.42, 1.75], [0.3, 2.1], [0.31, 2.35], [0.2, 2.66], [0, 2.78]].map(([x, y]) => new THREE.Vector2(x, y)), 11);
    const p = cloak.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) < 0.1) p.setY(i, (i % 2) * 0.34 - 0.1);
      if (p.getY(i) > 2) p.setZ(i, p.getZ(i) + (p.getY(i) - 2) * 0.3);
    }
    this.body.add(new THREE.Mesh(cloak, this.cloak));
    // Two long arms, held close.
    for (const k of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.ConeGeometry(0.1, 1.3, 5).rotateX(Math.PI), this.cloak);
      arm.position.set(k * 0.42, 1.2, 0.12);
      arm.rotation.z = k * 0.12;
      this.body.add(arm);
    }
    this.eyes = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xc9a6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    for (const k of [-1, 1]) {
      const eye = new THREE.Sprite(this.eyes);
      eye.scale.setScalar(0.3);
      eye.position.set(k * 0.12, 2.36, 0.5);
      this.body.add(eye);
    }
    this.group.add(this.body);
    this.group.visible = false;
    this.group.traverse((o) => (o.raycast = () => {}));
  }

  /** A new level: it hasn't been here yet. */
  reset(): void {
    this.seen = this.going = false;
    this.at = null;
    this.t = this.up = 0;
    this.group.visible = false;
  }

  /** Comes up somewhere open, ahead of `hero` along (dirX, dirZ), where he can see it. False: there's no such place just now. */
  appear(hero: Spot, dirX: number, dirZ: number, map: WalkMap, free: (at: Spot) => boolean): boolean {
    const ahead = Math.atan2(dirX, dirZ);
    for (let d = SHADE.to; d >= SHADE.from; d -= 1.5) for (const a of [0.35, -0.35, 0.15, -0.15, 0.55, -0.55]) {
      const at = { x: hero.x + Math.sin(ahead + a) * d, z: hero.z + Math.cos(ahead + a) * d };
      if (!map.clear(at.x, at.z, 1) || !free(at) || map.raycast(hero.x, hero.z, at.x, at.z) !== null) continue;
      this.at = at;
      this.seen = true;
      this.t = 0;
      this.going = false;
      return true;
    }
    return false;
  }

  /** Stands and looks at the hero; goes once he comes near, or when it has seen enough. */
  update(dt: number, hero: Spot, time: number): void {
    if (!this.at) return;
    this.t += dt;
    if (this.t > SHADE.stays || Math.hypot(hero.x - this.at.x, hero.z - this.at.z) < SHADE.near) this.going = true;
    this.up = this.going ? Math.max(0, this.up - dt / SHADE.sink) : Math.min(1, this.up + dt / SHADE.rise);
    this.yaw = Math.atan2(hero.x - this.at.x, hero.z - this.at.z);
    this.show(this.at.x, this.at.z, this.yaw, this.up, time);
    if (this.going && this.up === 0) this.at = null;
  }

  /** For the tablet: where, which way, how far up. */
  tuple(): number[] | null {
    return this.at ? [this.at.x, this.at.z, this.yaw, this.up].map((v) => Math.round(v * 100) / 100) : null;
  }

  showFrom(t: readonly number[] | undefined, time: number): void {
    if (t) this.show(t[0], t[1], t[2], t[3], time);
    else this.group.visible = false;
  }

  private show(x: number, z: number, yaw: number, up: number, time: number): void {
    const k = up * up * (3 - 2 * up);
    this.group.visible = up > 0;
    this.group.position.set(x, (k - 1) * 2.9, z);
    this.group.rotation.y = yaw;
    this.body.rotation.z = Math.sin(time * 0.9) * 0.025;
    this.body.scale.set(1 + (1 - k) * 0.5, 1, 1 + (1 - k) * 0.5); // (it runs out over the ground as it goes)
    this.eyes.opacity = Math.max(0, k * 1.6 - 0.6) * (Math.sin(time * 1.3) > -0.97 ? 1 : 0.1);
  }
}
