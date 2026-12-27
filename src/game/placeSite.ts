import * as THREE from 'three';
import { hasChest, type Annex } from '../world/annexes';
import { solid } from '../world/hills';
import { mulberry32 } from '../util/rng';
import { glowTexture } from '../util/glow';
import { BeastVisual, type BeastPose } from './beastVisual';
import type { PlaceState } from './places';

const AMBER = 0xffb040;

/**
 * What changes in the Woodland's places while their quests run: the beetles' eggs, the fox cubs in
 * their nest, and a light over what's there to be had. The same on the hero's browser and the tablet.
 */
export class PlaceSite {
  readonly group = new THREE.Group();
  private readonly eggs: { whole: THREE.Group; shells: THREE.Group; glow: THREE.Sprite; seed: number }[] = [];
  private readonly cubs: { visual: BeastVisual; pose: BeastPose; yaw: number; seed: number }[] = [];
  private readonly marks: { sprite: THREE.Sprite; what: 'prize' | 'view' }[] = [];
  private readonly annex: Annex;

  constructor(annex: Annex) {
    this.annex = annex;
    const rng = mulberry32(Math.round(annex.prize.x * 100) ^ 77);
    const egg = new THREE.SphereGeometry(0.34, 12, 9).scale(0.8, 1.15, 0.8);
    const shell = new THREE.SphereGeometry(0.32, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.85, 0.5, 0.85).rotateX(Math.PI);
    const skin = new THREE.MeshStandardMaterial({ color: 0xf0c070, emissive: 0xc06a10, emissiveIntensity: 0.55, roughness: 0.35 });
    const empty = new THREE.MeshStandardMaterial({ color: 0xcdb48a, roughness: 0.8, side: THREE.DoubleSide, flatShading: true });
    for (const at of annex.eggs) {
      const [whole, shells] = [new THREE.Group(), new THREE.Group()];
      for (let i = 0; i < 7; i++) {
        const [a, r, s] = [i * 1.05 + rng() * 0.5, i ? 0.55 + rng() * 0.25 : 0, 0.75 + rng() * 0.55];
        const e = new THREE.Mesh(egg, skin);
        e.position.set(Math.sin(a) * r, 0.3 * s, Math.cos(a) * r);
        e.rotation.set((rng() - 0.5) * 0.6, 0, (rng() - 0.5) * 0.6);
        e.scale.setScalar(s);
        e.castShadow = true;
        whole.add(e);
        const b = new THREE.Mesh(shell, empty);
        b.position.set(Math.sin(a) * r * 1.3, 0.13, Math.cos(a) * r * 1.3);
        b.rotation.set((rng() - 0.5) * 1.6, rng() * 3, (rng() - 0.5) * 1.6);
        shells.add(b);
      }
      const glow = this.light(AMBER, 3.4);
      glow.position.y = 0.6;
      whole.add(glow);
      for (const g of [whole, shells]) {
        g.position.set(at.x, 0, at.z);
        this.group.add(g);
      }
      this.eggs.push({ whole, shells, glow, seed: rng() * 9 });
    }
    if (annex.kind === 'den') {
      // Two cubs curled up in the nest, and one that can't keep still.
      for (const [x, z, yaw, size] of [[-0.45, 0.1, 0.9, 0.3], [0.5, -0.25, -0.7, 0.27], [2.2, 0.9, -1.9, 0.32]]) {
        const visual = new BeastVisual('direwolf', 'fox', size);
        this.group.add(solid(visual.group));
        this.cubs.push({ visual, yaw, seed: rng() * 9, pose: { x: annex.prize.x + x, z: annex.prize.z + z, yaw, y: 0, speed: 0, act: 0, mode: 0, flash: 0, stun: 0, death: 0, calm: 0 } });
      }
    }
    const mark = (what: 'prize' | 'view', x: number, y: number, z: number, color: number) => {
      const sprite = this.light(color, 2.4);
      sprite.position.set(x, y, z);
      sprite.visible = false;
      this.group.add(sprite);
      this.marks.push({ sprite, what });
    };
    if (annex.kind === 'den' || hasChest(annex.kind)) mark('prize', annex.prize.x, 1.9, annex.prize.z, annex.kind === 'den' ? 0xffc45a : 0xffd34d);
    if (annex.window) mark('view', annex.window.x, 2.4, annex.window.z, 0xcfe8ff);
    this.group.visible = false;
  }

  private light(color: number, size: number): THREE.Sprite {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.scale.setScalar(size);
    return s;
  }

  /** `eggs`: bit i is clutch i, whole. `inside`: only drawn from in there. */
  update(state: PlaceState, prize: boolean, view: boolean, eggs: number, inside: boolean, dt: number, time: number): void {
    this.group.visible = inside;
    if (!inside) return;
    this.eggs.forEach((e, i) => {
      const whole = (eggs & (1 << i)) !== 0;
      e.whole.visible = whole;
      e.shells.visible = !whole;
      const beat = Math.max(0, Math.sin(time * 2.4 + e.seed)) ** 6;
      e.whole.scale.set(1 + beat * 0.03, 1 + beat * 0.08, 1 + beat * 0.03);
      e.glow.material.opacity = 0.28 + beat * 0.3;
    });
    this.cubs.forEach((c, i) => {
      // The lively one trots round the nest.
      if (i === 2) {
        const a = time * 0.55 + c.seed;
        const { x, z } = this.annex.prize;
        [c.pose.x, c.pose.z, c.pose.yaw, c.pose.speed] = [x + Math.sin(a) * 2.7, z + Math.cos(a) * 2.7, a + Math.PI / 2, 1.5];
      } else c.pose.y = -0.13;
      c.visual.apply(c.pose, dt, time);
    });
    for (const m of this.marks) {
      m.sprite.visible = state === 'open' && !(m.what === 'prize' ? prize : view);
      m.sprite.material.opacity = 0.5 + Math.sin(time * 3.2) * 0.25;
    }
  }

  dispose(): void {
    this.group.removeFromParent();
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && this.eggs.some((e) => m.parent === e.whole || m.parent === e.shells)) m.geometry.dispose();
    });
  }
}
