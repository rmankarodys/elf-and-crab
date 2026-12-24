import * as THREE from 'three';
import { Bar } from './pack';

const GOLD = 0xffd36b;

/** Over the familiar: its health once it's hurt; while it's down, circling stars and how soon it's up. */
export class FamiliarBadge {
  readonly group = new THREE.Group();
  private readonly bar = new Bar(1.2, 0);
  private readonly stars = new THREE.Group();

  constructor() {
    const star = new THREE.OctahedronGeometry(0.13);
    const gold = new THREE.MeshBasicMaterial({ color: GOLD });
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(star, gold);
      const a = (i / 4) * Math.PI * 2;
      m.position.set(Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62);
      this.stars.add(m);
    }
    this.stars.position.y = -0.4;
    this.group.add(this.bar.group, this.stars);
    this.group.visible = false;
  }

  /** `down`: how near it is to getting up (0..1), or null while it's up. `size`: the creature's scale. */
  show(x: number, y: number, z: number, share: number, down: number | null, time: number, size = 1): void {
    this.group.visible = true;
    this.group.position.set(x, y + 2.1 * size, z);
    this.stars.visible = down !== null;
    this.stars.rotation.y = time * 4;
    if (down === null) this.bar.set(share);
    else this.bar.set(Math.max(0.02, Math.min(0.99, down)), GOLD);
  }

  hide(): void {
    this.group.visible = false;
  }
}

/** How a creature's body lies or sways while it's down (its roll): little ones sit swaying, grown ones lie on their side. */
export function downRoll(little: boolean, time: number): number {
  return little ? Math.sin(time * 5) * 0.22 : 1.25 + Math.sin(time * 2) * 0.05;
}
