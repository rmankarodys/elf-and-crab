import { patchGeometry } from '../world/hills';
import * as THREE from 'three';
import { glowTexture } from '../util/glow';
import { LivingPatch, shapesOf, type PatchKind } from './patches';

/**
 * [id, x, z, radius, secondsLeft, kind] — kind 0: a Soothing Spring pool, 1: burning ground, 2: poison
 * spores, 3: a Healing Circle, 4: a spider's web.
 */
export type ZoneTuple = [number, number, number, number, number, number?];
export const ZONE_SPRING = 0;
export const ZONE_FIRE = 1;
export const ZONE_POISON = 2;
export const ZONE_LIGHT = 3;
export const ZONE_WEB = 4;
/** Burning ground and poison are living patches (patches.ts). */
const LIVING: Record<number, PatchKind> = { [ZONE_FIRE]: 'fire', [ZONE_POISON]: 'poison' };
/** The sizes they come in (m), made before they're needed. */
export const USUAL: Record<PatchKind, readonly number[]> = { fire: [1.6, 1.7, 1.8, 2.1, 2.2, 2.4, 2.7, 4.7, 5.5], poison: [1.7, 2, 2.5, 2.6] };
/** Disc, rim and particle colours for the others, but the spring. */
const HAZARD: Record<number, { disc: number; rim: number; mote: number }> = {
  [ZONE_LIGHT]: { disc: 0xffc832, rim: 0xffcf3a, mote: 0xffe07a },
  [ZONE_WEB]: { disc: 0xb9b6cc, rim: 0xe6e4f2, mote: 0xffffff },
};

const WATER = 0x2fa6d0;
const FADE = 0.4; // seconds to fade in / out

interface PoolVisual {
  kind: number;
  group: THREE.Group;
  water: THREE.Mesh;
  rim: THREE.Mesh;
  steam: THREE.Sprite[];
  /** The Healing Circle's star, turning. */
  star: THREE.Mesh | null;
  age: number;
}

/** Two thin squares, one turned: an eight-pointed star within a circle of radius 1. */
function starShape(): THREE.BufferGeometry {
  const at: number[] = [];
  const index: number[] = [];
  for (const turn of [0, Math.PI / 4])
    for (let i = 0; i < 4; i++) {
      const o = at.length / 3;
      for (const a of [turn + (i * Math.PI) / 2, turn + ((i + 1) * Math.PI) / 2]) for (const r of [0.9, 0.83]) at.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geo.setIndex(index);
  return geo;
}

/** A web's threads: spokes, and rings sagging between them, within a circle of radius 1. */
function webShape(): THREE.BufferGeometry {
  const at: number[] = [];
  const thread = (a: [number, number], b: [number, number], w: number) => {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dx, dz) || 1;
    const [nx, nz] = [(-dz / l) * w, (dx / l) * w];
    const q = [[a[0] + nx, a[1] + nz], [a[0] - nx, a[1] - nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz]];
    for (const i of [0, 1, 2, 2, 1, 3]) at.push(q[i][0], 0, q[i][1]);
  };
  const n = 9;
  const p = (i: number, r: number): [number, number] => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r];
  for (let i = 0; i < n; i++) {
    thread([0, 0], p(i, i % 2 ? 1.05 : 0.95), 0.013);
    for (const r of [0.24, 0.45, 0.66, 0.87]) {
      const mid = p(i + 0.5, r * 0.86);
      thread(p(i, r), mid, 0.01);
      thread(mid, p(i + 1, r), 0.01);
    }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
}

/**
 * Ground zones: Soothing Spring pools (warm water, rising steam), burning ground and
 * poison (patches.ts), and Healing Circles (a turning star, motes of light). Driven entirely by a list of zone tuples (hero sim and familiar view alike).
 */
export class SpringPools {
  readonly group = new THREE.Group();
  private readonly pools = new Map<number, PoolVisual>();
  private readonly patches = new Map<number, { patch: LivingPatch; age: number }>();
  /** Patches that are out, for the next ones. */
  private readonly spare: Record<PatchKind, LivingPatch[]> = { fire: [], poison: [] };
  /** So many more steps the spare ones are drawn, unseen. */
  private warming = 0;
  private readonly discGeo = patchGeometry(1, 40);
  private readonly rimGeo = new THREE.RingGeometry(0.93, 1.05, 48).rotateX(-Math.PI / 2);
  private readonly starGeo = starShape();
  private readonly webGeo = webShape();
  private readonly steamMat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xe8fbff, transparent: true, opacity: 0.35, depthWrite: false });

  /** While a level loads: the usual shapes and both shaders, so that the first fire of a fight doesn't stutter. */
  prepare(): void {
    for (const kind of ['fire', 'poison'] as const) {
      for (const r of USUAL[kind]) shapesOf(kind, r);
      if (!this.spare[kind].length) this.spare[kind].push(new LivingPatch(kind));
      const [p] = this.spare[kind];
      p.hide();
      p.always = true;
      this.group.add(p.group);
    }
    this.warming = 30;
  }

  private syncPatch(kind: PatchKind, [id, x, z, r, left]: ZoneTuple, dt: number, time: number): void {
    let p = this.patches.get(id);
    if (!p) {
      p = { patch: this.spare[kind].pop() ?? new LivingPatch(kind), age: 0 };
      p.patch.always = false;
      p.patch.group.rotation.y = id * 2.4; // (no two alike side by side)
      this.group.add(p.patch.group);
      this.patches.set(id, p);
    }
    p.age += dt;
    p.patch.show(x, z, r, p.age, left, time);
  }

  sync(list: readonly ZoneTuple[], dt: number, time: number): void {
    if (this.warming && !--this.warming) for (const p of [...this.spare.fire, ...this.spare.poison]) this.group.remove(p.group);
    const seen = new Set<number>();
    for (const zone of list) {
      const [id, x, z, r, left, kind] = zone;
      seen.add(id);
      const living = LIVING[kind ?? ZONE_SPRING];
      if (living) {
        this.syncPatch(living, zone, dt, time);
        continue;
      }
      let p = this.pools.get(id);
      if (!p) p = this.create(id, kind ?? ZONE_SPRING);
      p.age += dt;
      p.group.position.set(x, 0.05, z);
      p.group.scale.setScalar(r);
      const fade = Math.min(1, p.age / FADE, left / FADE);
      const light = p.kind === ZONE_LIGHT;
      const web = p.kind === ZONE_WEB;
      (p.water.material as THREE.MeshBasicMaterial).opacity = (web ? 0.22 : light ? 0.42 : 0.6) * fade * (0.9 + Math.sin(time * 3) * 0.1);
      (p.rim.material as THREE.MeshBasicMaterial).opacity = (web ? 0 : light ? 0.95 : 0.45) * fade;
      if (p.star) {
        p.star.rotation.y = web ? id : time * 0.35;
        (p.star.material as THREE.MeshBasicMaterial).opacity = (web ? 0.85 : 0.6 + 0.15 * Math.sin(time * 3)) * fade;
      }
      p.steam.forEach((s, i) => {
        const k = (time * 0.5 + i / p!.steam.length) % 1;
        const a = i * 2.4;
        const out = light ? 0.35 + 0.6 * ((i * 0.37) % 1) : 0.55;
        s.position.set(Math.cos(a) * out, light ? (0.2 + k * 2.6) / r : 0.2 + (k * 1.6) / r, Math.sin(a) * out);
        s.material.opacity = (light ? 0.9 : 0.35) * fade * Math.sin(k * Math.PI);
        s.scale.setScalar((light ? 0.42 * (1 - k * 0.5) : 0.5 + k * 0.6) / r);
      });
    }
    for (const [id, { patch }] of this.patches) {
      if (seen.has(id)) continue;
      this.group.remove(patch.group);
      this.patches.delete(id);
      this.spare[patch.kind].push(patch);
    }
    for (const [id, p] of this.pools) {
      if (seen.has(id)) continue;
      this.group.remove(p.group);
      this.pools.delete(id);
    }
  }

  private create(id: number, kind: number): PoolVisual {
    const hazard = HAZARD[kind];
    const light = kind === ZONE_LIGHT;
    const group = new THREE.Group();
    const water = new THREE.Mesh(this.discGeo, new THREE.MeshBasicMaterial({ color: hazard?.disc ?? WATER, transparent: true, opacity: 0, depthWrite: false }));
    const rim = new THREE.Mesh(this.rimGeo, new THREE.MeshBasicMaterial({ color: hazard?.rim ?? 0x6fdcf5, transparent: true, opacity: 0, blending: light ? THREE.NormalBlending : THREE.AdditiveBlending, depthWrite: false }));
    rim.position.y = 0.01;
    const steamMat = this.steamMat.clone();
    if (hazard) {
      // Motes instead of steam.
      steamMat.color.setHex(hazard.mote);
      steamMat.blending = THREE.AdditiveBlending;
    }
    const web = kind === ZONE_WEB;
    const steam = Array.from({ length: web ? 0 : light ? 16 : 6 }, () => new THREE.Sprite(steamMat.clone()));
    group.add(water, rim, ...steam);
    const star = light || web ? new THREE.Mesh(web ? this.webGeo : this.starGeo, new THREE.MeshBasicMaterial({ color: web ? 0xf4f2ff : 0xffdf6a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })) : null;
    if (star) {
      star.position.y = 0.02;
      group.add(star);
    }
    this.group.add(group);
    const p = { kind, group, water, rim, steam, star, age: 0 };
    this.pools.set(id, p);
    return p;
  }
}
