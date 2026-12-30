import { sleepHidden } from '../util/matrices';
import * as THREE from 'three';
import { arenaExit, segmentCircleHit, type Circle } from './combat';
import type { Enemy } from './enemies';
import { glowTexture } from '../util/glow';
import { enchantColors } from './spells';
import { q, type ArrowTuple } from '../net/snapshot';
import { storeyAt, solid as inOnePiece } from '../world/hills';
import { above, atBody, letFly, pitch, type Flight } from './flight';

const SPEED = 42;
const LIFETIME = 1.4;
/** From high ground, a shot goes this much further. */
const HIGH_GROUND = 1.3;
const STUCK_TIME = 4;
const HEIGHT = 1.3;
/** What's this far over a lamp or a fire (m) flies over it. */
const REACHES = 3;
const POOL = 90; // rapid fire + multishot keeps a lot in the air

interface Arrow {
  mesh: THREE.Group;
  dir: THREE.Vector3;
  flight: Flight;
  life: number;
  stuck: number; // > 0 while embedded in a wall or pillar
  active: boolean;
  /** Piercing arrows fly through slimes, hitting each one once. */
  pierce: boolean;
  enchant: number;
  /** 0 an arrow, 1 a magic bolt (the mage), 2 a spear (the Wildkeeper), 3 a fireball, 4 a turret's rivet. */
  look: number;
  /** Times a normal shot's damage. */
  power: number;
  /** Chance of a headshot. */
  head: number;
  /** The crystal it has leapt off (it does so once). */
  off: Circle | null;
  hitSlimes: Set<Enemy>;
}

export interface ArrowHit {
  slime: Enemy;
  dirX: number;
  dirZ: number;
  /** Spell enchantments the arrow carried (ENCHANT_* bits). */
  enchant: number;
  /** Times a normal shot's damage. */
  power: number;
  /** Chance of a headshot. */
  head: number;
  /** What flew (Arrow.look). */
  look: number;
}

/** A fireball. */
export const LOOK_FIREBALL = 3;
/** A turret's rivet. */
export const LOOK_RIVET = 4;

/** Weapon enchantments (bits). */
export const ENCHANT_FIRE = 1;
export const ENCHANT_FROST = 2;
export const ENCHANT_CHAIN = 4;

/** What's left of an attack's enchantments once it has struck a foe: the lightning leaps once, fire and frost take everyone it hits. */
export function afterFirstHit(enchant: number): number {
  return enchant & ~ENCHANT_CHAIN;
}

/** Glow colour for arrow `i`: piercing purple, or its enchantment's (with several on, the arrows take turns). */
function glowColor(pierce: boolean, enchant: number, i: number): number {
  const colors = enchantColors(enchant);
  if (colors.length) return colors[i % colors.length];
  return pierce ? 0xc77dff : 0xffffff;
}

/** A shot that flew into something that answers. */
export interface Knock {
  prop: number;
  dirX: number;
  dirZ: number;
  enchant: number;
}

/** Pooled arrows: they fly straight for their mark (flight.ts), hit foes, and stick in walls, pillars and hillsides. */
export class Arrows {
  readonly group = new THREE.Group();
  private readonly arrows: Arrow[] = [];
  /** Is there nothing to hit there, though nobody can walk on it: water, a ravine? (Arrows fly on over it.) */
  openAir: (x: number, z: number) => boolean = () => false;
  /** Who is there to be shot at. */
  private marks: readonly Enemy[] = [];
  /** Fireballs that burst against a wall (or ran out) on the last update. */
  readonly fizzled: { x: number; z: number; dirX: number; dirZ: number; power: number }[] = [];

  /** What hangs there to be hit, and which of it the last update did. */
  hung: readonly (Circle & { i: number })[] = [];
  readonly struck: number[] = [];
  /** What it flew into on the last update, of the things that answer (world/reacting.ts). */
  readonly knocked: Knock[] = [];
  /** Off a crystal at (x, z): where to (null: it sticks). Once for each shot. */
  leap: (x: number, z: number) => { x: number; z: number } | null = () => null;
  /** Fires low enough to fly through: a plain arrow or spear catches fire. */
  fires: readonly Circle[] = [];

  constructor() {
    const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a2b, flatShading: true });
    const steel = new THREE.MeshStandardMaterial({ color: 0xd8dde2, metalness: 0.6, roughness: 0.3, flatShading: true });
    const feather = new THREE.MeshStandardMaterial({ color: 0xf1ead8, side: THREE.DoubleSide });
    const shaftGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.1, 5).rotateX(Math.PI / 2);
    const headGeo = new THREE.ConeGeometry(0.07, 0.22, 5).rotateX(Math.PI / 2).translate(0, 0, 0.64);
    const pierceGlow = new THREE.SpriteMaterial({
      map: glowTexture(),
      color: 0xc77dff,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    });
    const fletchGeo = new THREE.PlaneGeometry(0.16, 0.26).rotateX(Math.PI / 2).translate(0, 0, -0.42);
    const coreGeo = new THREE.IcosahedronGeometry(0.34, 1);
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xfff0b0 });
    const tails = [0xff8a2a, 0xff6a1e, 0xe0400f, 0xa02a0a].map((color) => new THREE.SpriteMaterial({ map: glowTexture(), color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    for (let i = 0; i < POOL; i++) {
      const mesh = new THREE.Group();
      const f1 = new THREE.Mesh(fletchGeo, feather);
      const f2 = new THREE.Mesh(fletchGeo, feather);
      f2.rotation.z = Math.PI / 2;
      mesh.add(new THREE.Mesh(shaftGeo, wood), new THREE.Mesh(headGeo, steel), f1, f2);
      mesh.traverse((o) => (o.castShadow = true));
      const glow = new THREE.Sprite(pierceGlow.clone());
      glow.scale.set(0.9, 0.9, 1);
      glow.position.z = 0.5;
      glow.visible = false;
      mesh.add(glow);
      mesh.userData.glow = glow;
      // A fireball: a hot core and a tail of flame.
      const flame = new THREE.Group();
      flame.add(new THREE.Mesh(coreGeo, coreMat));
      tails.forEach((m, k) => {
        const s = new THREE.Sprite(m);
        s.scale.setScalar(2.3 - k * 0.5);
        s.position.z = -k * 0.55;
        flame.add(s);
      });
      flame.visible = false;
      mesh.add(flame);
      mesh.visible = false;
      mesh.rotation.order = 'YXZ';
      inOnePiece(mesh);
      sleepHidden(mesh);
      this.group.add(mesh);
      this.arrows.push({ mesh, dir: new THREE.Vector3(), flight: letFly(0, 0, 0, 1, HEIGHT, []), life: 0, stuck: 0, active: false, pierce: false, enchant: 0, look: 0, power: 1, head: 0, hitSlimes: new Set(), off: null });
    }
  }

  /** Shoots an arrow, `power` times as strong as a normal shot, with a `head` chance of a headshot. */
  fire(x: number, z: number, dir: { x: number; z: number }, { pierce = false, enchant = 0, look = 0, power = 1, head = 0 } = {}): void {
    // Reuse a free arrow, or the oldest stuck one.
    const a = this.arrows.find((a) => !a.active) ?? this.arrows.reduce((o, a) => (a.stuck && a.stuck < o.stuck ? a : o));
    a.active = true;
    const high = storeyAt(x, z) > 1;
    a.life = LIFETIME * (high ? HIGH_GROUND : 1);
    a.stuck = 0;
    a.pierce = pierce;
    a.enchant = enchant;
    a.look = look;
    a.power = power;
    a.head = head;
    a.hitSlimes.clear();
    a.off = null;
    a.dir.set(dir.x, 0, dir.z).normalize();
    this.setLook(a.mesh, look);
    this.setGlow(a.mesh, this.arrows.indexOf(a), pierce, enchant, look);
    a.flight = letFly(x, z, a.dir.x, a.dir.z, HEIGHT, this.marks.filter((s) => s.alive && !s.hidden), { range: SPEED * a.life, ...(high ? { ahead: SPEED * a.life } : {}) });
    a.mesh.position.set(x, HEIGHT, z);
    a.mesh.rotation.set(-pitch(a.flight, x, z), Math.atan2(a.dir.x, a.dir.z), 0);
    a.mesh.visible = true;
  }

  /** Visible arrows (flying or stuck) for a network snapshot. */
  snapshot(): ArrowTuple[] {
    const out: ArrowTuple[] = [];
    this.arrows.forEach((a, i) => {
      if (a.active) out.push([i, q(a.mesh.position.x), q(a.mesh.position.z), q(a.mesh.rotation.y), (a.pierce ? 1 : 0) | (a.enchant << 1) | (a.look << 4), q(a.mesh.position.y), q(-a.mesh.rotation.x)]);
    });
    return out;
  }

  /** Shows exactly these arrows (familiar's view; no simulation). */
  sync(list: readonly ArrowTuple[]): void {
    const seen = new Set<number>();
    for (const [i, x, z, yaw, pierce, y, up] of list) {
      const a = this.arrows[i];
      if (!a) continue;
      seen.add(i);
      a.mesh.visible = true;
      a.mesh.position.set(x, y, z);
      a.mesh.rotation.set(-up, yaw, 0);
      this.setLook(a.mesh, (pierce >> 4) & 7);
      this.setGlow(a.mesh, i, (pierce & 1) === 1, (pierce >> 1) & 7, (pierce >> 4) & 7);
    }
    this.arrows.forEach((a, i) => {
      if (!seen.has(i)) a.mesh.visible = false;
    });
  }

  private setGlow(mesh: THREE.Group, i: number, pierce: boolean, enchant: number, look = 0): void {
    const glow = mesh.userData.glow as THREE.Sprite;
    glow.visible = look !== LOOK_FIREBALL && (pierce || enchant > 0 || look === 1 || look === LOOK_RIVET);
    if (glow.visible) glow.material.color.setHex(look === LOOK_RIVET ? 0xffb347 : look === 1 && !enchant ? 0x8fb8ff : glowColor(pierce && look !== 1, enchant, i));
    glow.scale.setScalar(look === 1 ? 1.5 : 0.9);
  }

  /** An arrow, a magic bolt (just the glow), a spear (long, no feathers), a fireball, or a rivet (just the tip, glowing). */
  private setLook(mesh: THREE.Group, look: number): void {
    const [shaft, head, f1, f2, , flame] = mesh.children;
    flame.visible = look === LOOK_FIREBALL;
    shaft.visible = look === 0 || look === 2;
    head.visible = shaft.visible || look === LOOK_RIVET;
    f1.visible = f2.visible = look === 0;
    mesh.scale.set(1, 1, look === 2 ? 1.8 : 1);
  }

  clear(): void {
    for (const a of this.arrows) {
      a.active = false;
      a.mesh.visible = false;
    }
  }

  /** Moves arrows and returns the slimes they hit this step. */
  /** Those in the air now, for foes who jump aside. */
  flying(): { x: number; z: number; dirX: number; dirZ: number }[] {
    return this.arrows.filter((a) => a.active && a.stuck <= 0).map((a) => {
      const len = Math.hypot(a.dir.x, a.dir.z) || 1;
      return { x: a.mesh.position.x, z: a.mesh.position.z, dirX: a.dir.x / len, dirZ: a.dir.z / len };
    });
  }

  update(dt: number, slimes: readonly Enemy[], obstacles: readonly Circle[]): ArrowHit[] {
    const hits: ArrowHit[] = [];
    this.fizzled.length = this.struck.length = this.knocked.length = 0;
    this.marks = slimes;
    for (const a of this.arrows) {
      if (!a.active) continue;
      if (a.stuck > 0) {
        a.stuck -= dt;
        if (a.stuck <= 0) {
          a.active = false;
          a.mesh.visible = false;
        }
        continue;
      }
      a.life -= dt;
      const p = a.mesh.position;
      const bx = p.x + a.dir.x * SPEED * dt;
      const bz = p.z + a.dir.z * SPEED * dt;

      // Nearest thing along this step: a slime, a pillar, or the wall.
      let bestT = Infinity;
      let hitSlime: Enemy | null = null;
      for (const s of slimes) {
        if (!s.alive || s.hidden || a.hitSlimes.has(s)) continue;
        const t = segmentCircleHit(p.x, p.z, bx, bz, { x: s.x, z: s.z, radius: s.radius + 0.15 });
        if (t !== null && t < bestT && atBody(above(a.flight, s.x, s.z), s.radius)) {
          bestT = t;
          hitSlime = s;
        }
      }
      let solid = false;
      let into: Circle | null = null;
      let hung: number | null = null;
      for (const h of this.hung) {
        const t = segmentCircleHit(p.x, p.z, bx, bz, h);
        if (t === null || t >= bestT || above(a.flight, h.x, h.z) > REACHES) continue;
        bestT = t;
        hitSlime = null;
        hung = h.i;
      }
      for (const o of obstacles) {
        if (o.low || (o.vault && !o.shot) || o === a.off) continue; // arrows fly over pits, and what's only waist-high
        const t = segmentCircleHit(p.x, p.z, bx, bz, o);
        if (t !== null && t < bestT) {
          bestT = t;
          hitSlime = null;
          hung = null;
          solid = true;
          into = o;
        }
      }
      const wallT = arenaExit(p.x, p.z, bx, bz);
      if (wallT !== null && wallT < bestT && !this.openAir(bx, bz)) {
        bestT = wallT;
        hitSlime = null;
        hung = null;
        solid = true;
        into = null;
      }
      if (hung !== null) this.struck.push(hung);
      if (!a.enchant && a.look !== 1 && a.look < LOOK_FIREBALL) {
        const lit = this.fires.some((f) => above(a.flight, f.x, f.z) < REACHES && (segmentCircleHit(p.x, p.z, bx, bz, f) ?? Infinity) <= Math.min(1, bestT));
        if (lit) this.setGlow(a.mesh, this.arrows.indexOf(a), a.pierce, (a.enchant = ENCHANT_FIRE), a.look);
      }

      // The ground: a hillside it flies into.
      if (bestT === Infinity && above(a.flight, bx, bz) < 0) {
        bestT = 1;
        solid = true;
      }

      if (hitSlime && a.pierce) {
        // Punch through: register the hit and keep flying from here this step.
        hits.push({ slime: hitSlime, dirX: a.dir.x, dirZ: a.dir.z, enchant: a.enchant, power: a.power, head: a.head, look: a.look });
        a.enchant = afterFirstHit(a.enchant);
        a.hitSlimes.add(hitSlime);
        p.x += (bx - p.x) * bestT;
        p.z += (bz - p.z) * bestT;
      } else if (hitSlime) {
        hits.push({ slime: hitSlime, dirX: a.dir.x, dirZ: a.dir.z, enchant: a.enchant, power: a.power, head: a.head, look: a.look });
        a.active = false;
        a.mesh.visible = false;
      } else if (a.look === LOOK_FIREBALL && (solid || hung !== null || a.life <= 0)) {
        const t = solid || hung !== null ? bestT : 1;
        this.fizzled.push({ x: p.x + (bx - p.x) * t, z: p.z + (bz - p.z) * t, dirX: a.dir.x, dirZ: a.dir.z, power: a.power });
        a.active = false;
        a.mesh.visible = false;
      } else if (hung !== null && !a.pierce) {
        a.active = false;
        a.mesh.visible = false;
      } else if (solid && into?.leaps && !a.off && this.leapOff(a, into, p.x + (bx - p.x) * bestT, p.z + (bz - p.z) * bestT)) {
        // (Off to somebody else.)
      } else if (solid) {
        if (into?.prop !== undefined) this.knocked.push({ prop: into.prop, dirX: a.dir.x, dirZ: a.dir.z, enchant: a.enchant });
        // Embed the tip a little way into whatever it hit.
        p.x += (bx - p.x) * bestT + a.dir.x * 0.35;
        p.z += (bz - p.z) * bestT + a.dir.z * 0.35;
        p.y = Math.max(0.05, above(a.flight, p.x, p.z));
        a.stuck = STUCK_TIME;
      } else if (a.life <= 0) {
        a.active = false;
        a.mesh.visible = false;
      } else {
        p.x = bx;
        p.z = bz;
      }
      if (!a.stuck) p.y = above(a.flight, p.x, p.z);
      a.mesh.rotation.x = -pitch(a.flight, p.x, p.z);
    }
    return hits;
  }

  /** From (x, z) on `crystal`, the arrow turns to a new mark, if there is one. */
  private leapOff(a: Arrow, crystal: Circle, x: number, z: number): boolean {
    const to = this.leap(x, z);
    if (!to) return false;
    const d = Math.hypot(to.x - x, to.z - z) || 1;
    a.off = crystal;
    a.dir.set((to.x - x) / d, 0, (to.z - z) / d);
    a.life = Math.max(a.life, LIFETIME / 2);
    a.hitSlimes.clear();
    a.flight = letFly(x, z, a.dir.x, a.dir.z, HEIGHT, this.marks.filter((s) => s.alive && !s.hidden), { range: SPEED * a.life });
    a.mesh.position.set(x, a.mesh.position.y, z);
    a.mesh.rotation.y = Math.atan2(a.dir.x, a.dir.z);
    return true;
  }
}

