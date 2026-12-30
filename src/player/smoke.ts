import * as THREE from 'three';
import { glowTexture } from '../util/glow';

const PUFFS = 4;
/** Seconds a puff takes to rise and fade. */
const LIFE = 1.7;

/** White puffs out of a chimney at `at` on `parent`, `size` times a small one's. */
export class Smoke {
  private readonly puffs: THREE.Sprite[];
  private t = 0;
  private readonly at: THREE.Vector3;
  private readonly size: number;

  constructor(parent: THREE.Object3D, at: THREE.Vector3, size: number) {
    this.at = at;
    this.size = size;
    this.puffs = Array.from({ length: PUFFS }, () => new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xf4efe8, transparent: true, depthWrite: false, opacity: 0 })));
    parent.add(...this.puffs);
  }

  remove(): void {
    for (const p of this.puffs) p.removeFromParent();
  }

  update(dt: number): void {
    this.t += dt;
    this.puffs.forEach((p, i) => {
      const k = (this.t / LIFE + i / PUFFS) % 1;
      const s = this.size;
      p.position.set(this.at.x + Math.sin(k * 5 + i * 2) * 0.08 * s, this.at.y + k * 0.8 * s, this.at.z - k * 0.3 * s);
      p.scale.setScalar((0.2 + k * 0.5) * s);
      p.material.opacity = 0.75 * Math.min(1, k * 8) * (1 - k);
    });
  }
}
