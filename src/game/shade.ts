import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { creatureMaterial, monsterOutline } from '../player/toon';
import { solid } from '../world/hills';
import type { WalkMap } from './walkmap';

/**
 * The hooded stranger, behind the Singing Crystals and the golem (docs/requirements/side-quests.md): a robe of dark
 * violet, and no face to be seen under the hood. Once in every level, after its guardian has fallen, it stands some way
 * off and looks at the hero, then turns and is gone in violet sparks. It does nothing, and nothing touches it.
 */
export const SHADE = { after: 7, rise: 0.9, stays: 7, sink: 1.5, walk: 0.9, near: 6, from: 9, to: 13 };

type Spot = { x: number; z: number };

const [ROBE, FOLD, TRIM, DARK, CLASP] = [0x3b2163, 0x2c1850, 0x6a45a3, 0x08050f, 0xc9b6e8];

function painted(geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const c = new THREE.Color(hex);
  const n = g.getAttribute('position').count;
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => c.toArray()[i % 3]), 3));
  return g;
}

const turned = (line: [number, number][], around = 18) => new THREE.LatheGeometry(line.map(([x, y]) => new THREE.Vector2(x, y)), around);

/** The robe, the hood and the sleeves, each a colour; it faces +Z. `cloth` has an outline round it, `rest` none. */
function figure(): { cloth: THREE.BufferGeometry; rest: THREE.BufferGeometry } {
  // A long robe in folds, down to the ground.
  const robe = turned([[0.56, 0], [0.5, 0.25], [0.38, 0.8], [0.31, 1.15], [0.33, 1.4], [0.24, 1.6], [0, 1.68]], 24);
  const p = robe.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const low = Math.max(0, 1 - p.getY(i) / 1.1);
    const k = 1 + 0.09 * low * Math.cos(Math.atan2(p.getX(i), p.getZ(i)) * 8);
    p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k * 0.88);
  }
  robe.computeVertexNormals();
  // A short cape over the shoulders.
  const cape = turned([[0.49, 1.13], [0.46, 1.2], [0.38, 1.45], [0.2, 1.62], [0, 1.66]]).scale(1, 1, 0.86);
  // The hood: round, its tip drooping back.
  const hood = turned([[0.2, -0.26], [0.29, -0.12], [0.31, 0.05], [0.26, 0.22], [0.14, 0.35], [0, 0.42]]);
  const h = hood.getAttribute('position');
  for (let i = 0; i < h.count; i++) if (h.getY(i) > 0.1) h.setZ(i, h.getZ(i) - (h.getY(i) - 0.1) * 0.5);
  hood.computeVertexNormals();
  hood.translate(0, 1.79, 0);
  // Its hands are in its sleeves, folded in front.
  const sleeves = [-1, 1].map((k) => {
    const from = new THREE.Vector3(k * 0.36, 1.3, 0.06);
    const to = new THREE.Vector3(k * 0.02, 1.02, 0.4);
    const way = to.clone().sub(from);
    return new THREE.CylinderGeometry(0.13, 0.09, way.length(), 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate((from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2);
  });
  const ring = (r: number, tube: number) => new THREE.TorusGeometry(r, tube, 6, 24);
  return {
    cloth: mergeGeometries([painted(robe, FOLD), painted(cape, ROBE), painted(hood, ROBE), ...sleeves.map((s) => painted(s, ROBE))]),
    rest: mergeGeometries([
      // Under the hood only the dark, and a lighter hem round it.
      painted(new THREE.SphereGeometry(0.2, 16, 12).scale(0.98, 1.14, 0.5).translate(0, 1.78, 0.25), DARK),
      painted(ring(0.205, 0.022).scale(1, 1.16, 1).translate(0, 1.78, 0.28), TRIM),
      painted(ring(0.5, 0.018).rotateX(Math.PI / 2).scale(1, 1, 0.86).translate(0, 1.14, 0), TRIM),
      painted(new THREE.OctahedronGeometry(0.055).translate(0, 1.5, 0.36), CLASP),
    ]),
  };
}

export class Shade {
  readonly group = solid(new THREE.Group());
  private readonly cloth = creatureMaterial();
  private readonly outline: THREE.Mesh;
  private readonly body = new THREE.Group();
  private at: Spot | null = null;
  private yaw = 0;
  private t = 0;
  private going = false;
  /** How much of it is there, 0–1. */
  private up = 0;
  seen = false;

  constructor() {
    const { cloth, rest } = figure();
    (this.cloth.userData.ember as { value: THREE.Color }).value.setRGB(0.75, 0.4, 1.3); // (it goes in violet sparks)
    const robe = new THREE.Mesh(cloth, this.cloth);
    robe.castShadow = true;
    this.outline = new THREE.Mesh(cloth, monsterOutline());
    this.body.add(robe, new THREE.Mesh(rest, this.cloth), this.outline);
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

  /** Appears somewhere open, ahead of `hero` along (dirX, dirZ), where he can see it. False: there's no such place just now. */
  appear(hero: Spot, dirX: number, dirZ: number, map: WalkMap, free: (at: Spot) => boolean): boolean {
    const ahead = Math.atan2(dirX, dirZ);
    for (let d = SHADE.to; d >= SHADE.from; d -= 1.5) for (const a of [0.35, -0.35, 0.15, -0.15, 0.55, -0.55]) {
      const at = { x: hero.x + Math.sin(ahead + a) * d, z: hero.z + Math.cos(ahead + a) * d };
      if (!map.clear(at.x, at.z, 1) || !free(at) || map.raycast(hero.x, hero.z, at.x, at.z) !== null) continue;
      this.at = at;
      this.seen = true;
      this.t = this.up = 0;
      this.going = false;
      this.yaw = Math.atan2(hero.x - at.x, hero.z - at.z);
      return true;
    }
    return false;
  }

  /** Stands and looks at the hero; once he comes near, or when it has seen enough, it turns away and is gone. */
  update(dt: number, hero: Spot, time: number): void {
    if (!this.at) return;
    this.t += dt;
    if (this.t > SHADE.stays || Math.hypot(hero.x - this.at.x, hero.z - this.at.z) < SHADE.near) this.going = true;
    this.up = this.going ? Math.max(0, this.up - dt / SHADE.sink) : Math.min(1, this.up + dt / SHADE.rise);
    const to = Math.atan2(hero.x - this.at.x, hero.z - this.at.z) + (this.going ? Math.PI : 0);
    this.yaw += Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw)) * Math.min(1, dt * 5);
    if (this.going) {
      this.at.x += Math.sin(this.yaw) * SHADE.walk * dt;
      this.at.z += Math.cos(this.yaw) * SHADE.walk * dt;
    }
    this.show(this.at.x, this.at.z, this.yaw, this.up, time);
    if (this.going && this.up === 0) this.at = null;
  }

  /** For the tablet: where, which way, how much of it. */
  tuple(): number[] | null {
    return this.at ? [this.at.x, this.at.z, this.yaw, this.up].map((v) => Math.round(v * 100) / 100) : null;
  }

  showFrom(t: readonly number[] | undefined, time: number): void {
    if (t) this.show(t[0], t[1], t[2], t[3], time);
    else this.group.visible = false;
  }

  private show(x: number, z: number, yaw: number, up: number, time: number): void {
    this.group.visible = up > 0;
    this.group.position.set(x, 0, z);
    this.group.rotation.y = yaw;
    this.body.rotation.z = Math.sin(time * 0.9) * 0.015;
    this.body.scale.y = 1 + Math.sin(time * 1.7) * 0.008;
    (this.cloth.userData.gone as { value: number }).value = up < 1 ? 1 - up : 0;
    this.outline.visible = up === 1;
  }
}
