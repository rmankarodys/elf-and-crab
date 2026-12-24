import * as THREE from 'three';
import { glowTexture } from '../util/glow';

/** Second Chance: a golden halo floating over the hero's head while it lasts. */
export class Halo {
  private readonly group = new THREE.Group();
  private readonly gold = new THREE.MeshBasicMaterial({ color: 0xffdf70, transparent: true, opacity: 0 });
  private readonly glow = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffd860, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
  private on = false;
  private amount = 0;
  private time = 0;

  constructor(parent: THREE.Object3D) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 8, 32).rotateX(Math.PI / 2), this.gold);
    const shine = new THREE.Sprite(this.glow);
    shine.scale.set(1.7, 0.9, 1);
    this.group.add(ring, shine);
    this.group.visible = false;
    parent.add(this.group);
  }

  set(on: boolean): void {
    this.on = on;
    if (on) this.group.visible = true;
  }

  update(dt: number): void {
    if (!this.group.visible) return;
    this.time += dt;
    this.amount = Math.max(0, Math.min(1, this.amount + (this.on ? dt * 3 : -dt * 4)));
    this.gold.opacity = this.amount;
    this.glow.opacity = this.amount * (0.5 + 0.12 * Math.sin(this.time * 4));
    this.group.position.y = 2.62 + (1 - this.amount) * 0.6 + Math.sin(this.time * 2.2) * 0.04;
    this.group.rotation.set(0.12 * Math.sin(this.time * 1.3), 0, 0.1);
    this.group.scale.setScalar(0.6 + 0.4 * this.amount);
    this.group.visible = this.on || this.amount > 0;
  }
}
