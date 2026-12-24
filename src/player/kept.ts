import * as THREE from 'three';
import { glowTexture } from '../util/glow';

const MOST = 2;

/** Spell in Reserve: the spells kept, as glowing orbs circling the hero. */
export class Kept {
  private readonly group = new THREE.Group();
  private readonly orbs: { at: THREE.Group; core: THREE.MeshBasicMaterial; glow: THREE.SpriteMaterial; show: number }[] = [];
  private count = 0;
  private time = 0;

  constructor(parent: THREE.Object3D) {
    const geo = new THREE.IcosahedronGeometry(0.13, 2);
    for (let i = 0; i < MOST; i++) {
      const at = new THREE.Group();
      const core = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const glow = new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9 });
      const shine = new THREE.Sprite(glow);
      shine.scale.setScalar(0.95);
      at.add(new THREE.Mesh(geo, core), shine);
      this.group.add(at);
      this.orbs.push({ at, core, glow, show: 0 });
    }
    this.group.visible = false;
    parent.add(this.group);
  }

  set(colors: readonly number[]): void {
    this.count = Math.min(MOST, colors.length);
    colors.slice(0, MOST).forEach((c, i) => {
      this.orbs[i].core.color.setHex(c).lerp(new THREE.Color(0xffffff), 0.35);
      this.orbs[i].glow.color.setHex(c);
    });
    if (this.count) this.group.visible = true;
  }

  update(dt: number): void {
    if (!this.group.visible) return;
    this.time += dt;
    let any = this.count > 0;
    this.orbs.forEach((o, i) => {
      o.show = Math.max(0, Math.min(1, o.show + (i < this.count ? dt * 5 : -dt * 7)));
      if (o.show > 0) any = true;
      const a = this.time * 2.2 + i * Math.PI;
      o.at.position.set(Math.sin(a) * 0.85, 1.75 + Math.sin(this.time * 3 + i * 2) * 0.1, Math.cos(a) * 0.85);
      o.at.scale.setScalar(Math.max(0.001, o.show));
    });
    this.group.visible = any;
  }
}
