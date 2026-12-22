import * as THREE from 'three';
import { enchantColors } from '../game/spells';
import { glowTexture } from '../util/glow';

const SPOTS = 4;

/** An enchanted weapon: lit up in its element's colour, with a halo along it (several: the halo shares them out). */
export class WeaponGlow {
  private readonly group = new THREE.Group();
  private readonly spots: THREE.Sprite[] = [];
  private weapon: THREE.Group | null = null;
  private bits = 0;
  private color = 0;
  private size = 1;
  private time = 0;

  constructor() {
    for (let i = 0; i < SPOTS; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), transparent: true, depthWrite: false }));
      this.spots.push(s);
      this.group.add(s);
    }
    this.group.visible = false;
  }

  /** The enchantments that are on, as bits (0: none). */
  set(bits: number): void {
    if (bits === this.bits) return;
    this.bits = bits;
    const colors = enchantColors(bits);
    this.color = colors[0] ?? 0;
    this.group.visible = colors.length > 0;
    this.tint();
    if (colors.length) this.spots.forEach((s, i) => s.material.color.setHex(colors[i % colors.length]));
  }

  /** The weapon's own materials take on the colour (copies: the hero may share them). */
  private tint(): void {
    this.weapon?.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || o.userData.outline) return;
      const own = (o.userData.plain ??= o.material) as THREE.Material;
      if (!this.color || !('emissive' in own)) {
        o.material = own;
        return;
      }
      const lit = (o.userData.lit ??= own.clone()) as THREE.MeshToonMaterial;
      lit.emissive.setHex(this.color);
      lit.emissiveIntensity = 0.75;
      o.material = lit;
    });
  }

  /** Lays the glow along `weapon` (a group whose own transform doesn't matter). */
  attach(weapon: THREE.Group): void {
    this.group.removeFromParent();
    this.weapon = weapon;
    this.tint();
    if (!weapon.children.length) return;
    // The weapon's size in its own space.
    const box = new THREE.Box3();
    const part = new THREE.Box3();
    const inv = new THREE.Matrix4();
    weapon.updateWorldMatrix(true, true);
    inv.copy(weapon.matrixWorld).invert();
    weapon.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.computeBoundingBox();
      box.union(part.copy(o.geometry.boundingBox!).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
    });
    if (box.isEmpty()) return;
    const mid = box.getCenter(new THREE.Vector3());
    this.size = box.max.y - box.min.y;
    // Along the upper part, where the blade (or the bow's limbs) is.
    this.spots.forEach((s, i) => s.position.set(mid.x, box.min.y + this.size * (0.36 + (0.58 * i) / (SPOTS - 1)), mid.z));
    weapon.add(this.group);
  }

  update(dt: number): void {
    if (!this.group.visible) return;
    this.time += dt;
    this.spots.forEach((s, i) => {
      const k = 0.5 + 0.5 * Math.sin(this.time * 9 + i * 2.1);
      s.scale.setScalar(this.size * (0.6 + 0.12 * k));
      s.material.opacity = 0.75 + 0.25 * k;
    });
  }
}
