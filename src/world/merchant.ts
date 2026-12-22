import * as THREE from 'three';
import type { Circle } from '../game/combat';
import { assemble, type Bone, type V } from '../game/sculpt';
import { LOOKS, merchant } from './merchantLooks';
import type { RoomFeature } from './rooms';
import { MONSTER_NO_OUTLINE, toonify } from '../player/toon';
import type { WalkMap } from '../game/walkmap';

/** What the tent blocks (m), and how close to its counter the hero trades. */
export const TENT_RADIUS = 2.1;
export const TRADE_REACH = 4.3;

/**
 * Where the merchant pitches his tent (and the god of magic rises): the nearest open ground to the
 * exit door, off to the side of it, clear of walls and `obstacles`, with room to stand before it (to
 * the south). `side`: only that side of the door (−1 west, 1 east).
 */
export function tentSpot(map: WalkMap, exit: { x: number; z: number }, obstacles: readonly Circle[], side = 0): { x: number; z: number } | null {
  let best: { x: number; z: number } | null = null;
  let least = Infinity;
  for (let dz = 3; dz <= 34; dz++)
    for (let dx = -24; dx <= 24; dx++) {
      if (Math.abs(dx) < 5 || dx * side < 0) continue; // never in the way to the door
      const [x, z] = [exit.x + dx, exit.z + dz];
      const d = Math.hypot(dx, dz);
      if (d >= least || !map.clear(x, z, 3) || !map.clear(x, z + 3.4, 1.2)) continue;
      if (obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius + 3.2 || Math.hypot(o.x - x, o.z - z - 3.4) < o.radius + 1)) continue;
      best = { x, z };
      least = d;
    }
  return best;
}

const made = new Map<RoomFeature, Bone[]>();

/** The merchant's tent, dressed for the level it stands in: a roof on posts open to the south, his counter of wares (some of them floating), and himself. */
export class MerchantTent {
  readonly group = new THREE.Group();
  private readonly roof = new THREE.Group();
  private readonly floating: { obj: THREE.Object3D; y: number }[] = [];
  private readonly joints: Map<string, THREE.Group>;
  private up = 0;
  private pitched = false;
  private look = 0;

  constructor(feature: RoomFeature) {
    const style = LOOKS[feature];
    const mat = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra });
    const put = (to: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, turn: V = [0, 0, 0]) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      mesh.rotation.set(...turn);
      mesh.castShadow = mesh.receiveShadow = true;
      to.add(mesh);
      return mesh;
    };
    const stall = new THREE.Group();
    const [wood, dark] = [mat(style.wood), mat(style.woodDark)];
    style.roof({ put: (...a) => put(this.roof, ...a), mat });
    style.posts({ put: (...a) => put(stall, ...a), mat });
    put(stall, new THREE.CylinderGeometry(2.35, 2.35, 0.05, 16), mat(style.rug), 0, 0.03, 0);
    put(stall, new THREE.TorusGeometry(2.1, 0.05, 4, 24).rotateX(Math.PI / 2).scale(1, 0.4, 1), mat(style.trim), 0, 0.06, 0);
    // The counter: a cloth with his sign on it, scales, rings and a sword, and potions that float.
    put(stall, new THREE.BoxGeometry(2.5, 0.75, 0.6), wood, 0, 0.4, 1.35);
    put(stall, new THREE.BoxGeometry(2.7, 0.1, 0.78), dark, 0, 0.82, 1.35);
    put(stall, new THREE.BoxGeometry(1.1, 0.55, 0.03), mat(style.accent), 0, 0.6, 1.745);
    put(stall, new THREE.OctahedronGeometry(0.17, 0).scale(1, 1, 0.3), mat(style.glow, { emissive: style.glow, emissiveIntensity: 0.9 }), 0, 0.6, 1.78);
    for (const [x, z, color] of [[-1.08, 1.5, 0xd8323a], [-0.78, 1.42, 0x3a78e0], [-0.95, 1.2, 0x4fc060]]) {
      const bottle = new THREE.Group();
      put(bottle, new THREE.SphereGeometry(0.12, 8, 6), mat(color, { emissive: color, emissiveIntensity: 0.7, roughness: 0.3 }), 0, 0, 0);
      put(bottle, new THREE.CylinderGeometry(0.04, 0.05, 0.14, 6), mat(0xe8dcc0), 0, 0.15, 0);
      bottle.position.set(x, 1.12, z);
      stall.add(bottle);
      this.floating.push({ obj: bottle, y: 1.12 });
    }
    const gem = put(stall, new THREE.OctahedronGeometry(0.17, 0), mat(style.glow, { emissive: style.glow, emissiveIntensity: 1.1 }), 0.55, 1.2, 1.4);
    this.floating.push({ obj: gem, y: 1.2 });
    put(stall, new THREE.CylinderGeometry(0.12, 0.17, 0.08, 6), mat(style.trim), 0.55, 0.91, 1.4);
    put(stall, new THREE.BoxGeometry(0.07, 0.03, 0.8), mat(0xc8d0dc, { metalness: 0.4, roughness: 0.4 }), 1.0, 0.9, 1.35, [0, 0.5, 0]);
    put(stall, new THREE.BoxGeometry(0.26, 0.05, 0.06), mat(style.trim), 0.84, 0.9, 1.08, [0, 0.5, 0]);
    // Crates and an iron-bound chest.
    put(stall, new THREE.BoxGeometry(0.75, 0.75, 0.75), wood, 2.3, 0.38, 1.05, [0, 0.4, 0]);
    put(stall, new THREE.BoxGeometry(0.5, 0.5, 0.5), dark, 2.25, 1.0, 1.0, [0, -0.2, 0]);
    put(stall, new THREE.BoxGeometry(0.9, 0.45, 0.6), wood, -2.3, 0.23, 1.0, [0, -0.35, 0]);
    put(stall, new THREE.CylinderGeometry(0.3, 0.3, 0.9, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), dark, -2.3, 0.45, 1.0, [-Math.PI / 2, -0.35, 0]);
    // A lantern on its hook.
    put(stall, new THREE.OctahedronGeometry(0.17, 0).scale(1, 1.4, 1), mat(style.glow, { emissive: style.glow, emissiveIntensity: 1.6 }), -1.7, 2.25, 1.15);
    put(stall, new THREE.ConeGeometry(0.2, 0.16, 6), dark, -1.7, 2.5, 1.15);
    // Raised, set back and tipped up at the front, so the camera sees who's behind the counter.
    this.roof.position.set(0, 0.55, -0.75);
    this.roof.rotation.x = -0.16;
    this.roof.scale.set(1, 1, 0.8);
    stall.add(this.roof);
    toonify(stall, MONSTER_NO_OUTLINE);
    this.group.add(stall);

    const man = new THREE.Group();
    man.position.set(0, 0.12, 0.72);
    man.scale.setScalar(1.25);
    let bones = made.get(feature);
    if (!bones) made.set(feature, (bones = merchant(style).build()));
    this.joints = assemble(bones, man).joints;
    this.group.add(man);
    // (Drawn from the start, a speck under the floor: his materials are ready before he comes.)
    this.group.scale.setScalar(0.001);
    this.group.position.y = -1;
  }

  /** He arrives: the tent springs up at (x, z). */
  pitch(x: number, z: number): void {
    if (this.pitched) return;
    this.pitched = true;
    this.group.position.set(x, 0, z);
  }

  update(dt: number, time: number, focus: THREE.Vector3): void {
    if (!this.pitched) return;
    this.up = Math.min(1, this.up + dt / 0.7);
    // Springs up a little too far, then settles.
    const k = this.up - 1;
    this.group.scale.setScalar(Math.max(0.001, 1 + 2.4 * k * k * k + 1.4 * k * k));
    const [dx, dz] = [focus.x - this.group.position.x, focus.z - this.group.position.z];
    const d = Math.hypot(dx, dz);
    // The awning lifts away from anyone standing under or behind it (the camera looks from the south).
    this.roof.visible = !(Math.abs(dx) < 3.4 && dz < 0.5 && dz > -7);
    // He follows you with his eyes, waves you over from afar, and rubs his hands when you're near.
    this.look = THREE.MathUtils.damp(this.look, d < 16 ? THREE.MathUtils.clamp(Math.atan2(dx, Math.max(0.5, dz)), -0.9, 0.9) : 0, 5, dt);
    this.floating.forEach((f, i) => {
      f.obj.position.y = f.y + Math.sin(time * 1.8 + i * 1.7) * 0.06;
      f.obj.rotation.y = time * 0.9 + i;
    });
    const j = (name: string, x: number, y = 0, z = 0) => this.joints.get(name)!.rotation.set(x, y, z);
    const wave = THREE.MathUtils.smoothstep(d, 4.5, 7) * (d < 30 ? 1 : 0);
    j('head', Math.sin(time * 1.3) * 0.04, this.look, Math.sin(time * 0.9) * 0.04);
    j('arm_1', -0.2 * wave, 0, 2.1 * wave);
    j('forearm_1', 0, -0.35 * (1 - wave) + Math.sin(time * 14) * 0.03 * (1 - wave), (Math.sin(time * 7) * 0.35 + 0.2) * wave);
    j('arm_-1', 0);
    j('forearm_-1', 0, 0.35 - Math.sin(time * 14) * 0.03);
    this.joints.get('body')!.position.y = Math.abs(Math.sin(time * 2.2)) * 0.025;
  }
}
