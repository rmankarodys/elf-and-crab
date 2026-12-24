import * as THREE from 'three';
import { glowTexture } from '../util/glow';

const SPARKS = 10;

/** A pulsing glow on the ground with sparks rising round the hero, while a skill's effect lasts. */
export class Aura {
  private readonly group = new THREE.Group();
  private readonly disc: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly sparks: THREE.Sprite[] = [];
  private amount = 0;
  private on = false;
  private time = 0;

  constructor(parent: THREE.Object3D) {
    const glow = { map: glowTexture(), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false };
    this.disc = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2, 4, 4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial(glow));
    this.disc.position.y = 0.06;
    this.group.add(this.disc);
    for (let i = 0; i < SPARKS; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial(glow));
      this.sparks.push(s);
      this.group.add(s);
    }
    this.group.visible = false;
    parent.add(this.group);
  }

  set(color: number): void {
    this.on = color !== 0;
    if (!this.on) return;
    this.disc.material.color.setHex(color);
    for (const s of this.sparks) s.material.color.setHex(color);
  }

  update(dt: number): void {
    this.time += dt;
    this.amount = Math.max(0, Math.min(1, this.amount + (this.on ? dt * 5 : -dt * 3)));
    this.group.visible = this.amount > 0;
    if (!this.group.visible) return;
    this.disc.material.opacity = this.amount * (0.6 + 0.2 * Math.sin(this.time * 9));
    this.sparks.forEach((s, i) => {
      const k = (this.time * 0.9 + i / SPARKS) % 1;
      const a = i * 2.4 + this.time * 1.5;
      s.position.set(Math.cos(a) * 0.75, 0.1 + k * 2, Math.sin(a) * 0.75);
      s.scale.setScalar(0.3 * (1 - k * 0.6));
      s.material.opacity = this.amount * Math.sin(k * Math.PI) * 0.9;
    });
  }
}
