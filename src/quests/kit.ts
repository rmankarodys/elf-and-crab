import * as THREE from 'three';
import type { Enemy, EnemyKind } from '../game/enemies';
import type { Item, ItemSlot, Rarity, Stats } from '../game/items';
import { artifact, artifactLevel } from '../game/items';
import type { QuestPlot } from '../world/plots';
import { solid } from '../world/hills';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { glowTexture } from '../util/glow';
import { sleepHidden } from '../util/matrices';

/**
 * Side quests: each is one small game of its own (docs/requirements/quests.md: no two neighbours ask you to do the
 * same thing). A quest is one class with its rules (`step`, on the hero's browser), what the tablet
 * needs to know (`tuple` / `read`) and how it looks (`draw`, the same on both). None can be lost for
 * good, none has to be done, and what each gives is the same every run.
 */
export interface Spot {
  x: number;
  z: number;
}

/** What a quest needs of a foe it called up. */
export type Foe = Pick<Enemy, 'x' | 'z' | 'radius' | 'hp' | 'maxHp' | 'alive' | 'removed' | 'stunned' | 'calmed' | 'setPosition'>;

/** What a quest sees each step. */
export interface Step {
  dt: number;
  time: number;
  hero: Spot;
  /** How fast the hero moves (m/s), and whether they leapt, dashed or shot just now. */
  speed: number;
  wild: boolean;
  /** The familiar, if someone plays it. */
  fam: Spot | null;
  /** It's a little one trotting after the hero by itself: what it treads on doesn't count. */
  trots?: boolean;
  /** The interact key: held, and pressed just now. */
  held: boolean;
  pressed: boolean;
  /** Which way the hero looks (length 1), and pushes the stick or keys (length 0–1). */
  aim: Spot;
  steer: Spot;
  /** Living foes near the hero, asleep or not. */
  foes: readonly (Spot & { radius: number; awake: boolean })[];
  rng: () => number;
  /** Puts a foe there, awake (with `hp` health, not its usual). */
  spawn?: (kind: EnemyKind, x: number, z: number, hp?: number) => Foe;
}

export type QuestSound = 'coin' | 'chest' | 'calm' | 'fizzle' | 'burst' | 'clang' | 'door' | 'pop' | 'splash' | 'whoosh' | 'land' | 'powerUp' | 'rocks' | 'howl' | 'drum';

export type QuestEvent =
  | { e: 'toast'; text: string }
  | { e: 'banner'; text: string }
  /** A clear note, the `n`th of a pleasant scale. */
  | { e: 'note'; n: number }
  | { e: 'sound'; name: QuestSound }
  | { e: 'burst'; x: number; z: number; color: number; big?: boolean }
  /** The quest is won: its reward (KINDS) is due. */
  | { e: 'won' }
  | { e: 'gold'; n: number; x: number; z: number }
  /** Coins on the ground there. */
  | { e: 'coins'; n: number; x: number; z: number }
  /** Everyone awake within `r` m moves `by` times as fast, this step. */
  | { e: 'haste'; x: number; z: number; r: number; by: number }
  /** Everyone within `r` m: calmed, scared off, stunned (s seconds) or hit (n damage). */
  | { e: 'foes'; x: number; z: number; r: number; do: 'calm' | 'scare' | 'stun'; s: number }
  | { e: 'hit'; x: number; z: number; r: number; n: number }
  /** The guardian starts its fight this much weaker (share of its health). */
  | { e: 'guardian'; share: number }
  /** The hero: hurt a little (never fatally), put somewhere, or made hardier for good. */
  | { e: 'ouch'; n: number }
  | { e: 'put'; x: number; z: number }
  | { e: 'hardy'; n: number }
  /** Faster on their feet for the rest of the level. */
  | { e: 'swift'; by: number };

export interface Line {
  text: string;
  done: boolean;
}

/** What nobody walks through; `low`: shots go over it. */
export type Solid = Spot & { radius: number; low?: boolean };

export abstract class SideQuest {
  readonly plot: QuestPlot;
  readonly group = new THREE.Group();
  /** 0 not found yet, 1 under way, 2 won. */
  stage = 0;
  /** What stands in the way there. */
  readonly solids: Solid[] = [];
  /** Where the hero is carried right now (the mine cart). */
  carry: (Spot & { yaw: number }) | null = null;
  /** What the hero chose to be given (else its usual reward, index.ts). */
  prize: QuestInfo['item'] | null = null;
  /** Drawn on the familiar's screen (some things only the familiar sees). */
  forFamiliar = false;

  /** How far (m) anything of it lies from the middle of its plot. */
  readonly extent: number;

  constructor(plot: QuestPlot) {
    this.plot = plot;
    this.extent = Math.max(plot.r, ...[...plot.spots, ...plot.path].map((p) => Math.hypot(p.x - plot.x, p.z - plot.z)));
    this.group.visible = false;
    sleepHidden(this.group);
  }

  abstract step(i: Step): QuestEvent[];
  /** Everything the other screen needs to draw it (the stage is sent beside it). */
  abstract tuple(): number[];
  abstract read(t: readonly number[]): void;
  abstract draw(dt: number, time: number): void;
  abstract line(): string;
  /** Where it goes on right now: the arrow points there. */
  get next(): Spot {
    return this.plot;
  }
  /** What F does here, and how far along it is (0–1). */
  prompt(_hero: Spot): { text: string; progress?: number } | null {
    return null;
  }

  /** What foe `f` goes for instead of the hero (null: the hero). */
  lure(_f: Foe): (Spot & { radius: number }) | null {
    return null;
  }

  protected at(x: number, z: number): Spot {
    return { x: this.plot.x + x, z: this.plot.z + z };
  }

  /** Adds something to the scene at `p`. */
  protected put<T extends THREE.Object3D>(o: T, p: Spot, y = 0): T {
    o.position.set(p.x, y, p.z);
    this.group.add(o);
    return o;
  }

  /** Something nobody walks through, at `p`. It can be moved, or unblocked. */
  protected block(p: Spot, radius: number, low = false): Solid {
    const s: Solid = { x: p.x, z: p.z, radius, ...(low ? { low } : {}) };
    this.solids.push(s);
    return s;
  }

  /** What stood in the way at these is gone: they block nobody any more. */
  protected unblock(list: readonly { x: number }[]): void {
    for (const s of list) s.x = 1e6;
  }

  protected win(...more: QuestEvent[]): QuestEvent[] {
    this.stage = 2;
    return [...more, { e: 'won' }];
  }

  dispose(): void {
    this.group.removeFromParent();
    this.group.traverse((o) => (o as THREE.Mesh).geometry?.dispose?.());
  }
}

export const near = (a: Spot | null, b: Spot, r: number): boolean => !!a && (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < r * r;
/** Either player within `r` m of `p`. */
export const either = (i: Step, p: Spot, r: number): boolean => near(i.hero, p, r) || near(i.fam, p, r);
export const q2 = (n: number): number => Math.round(n * 100) / 100;

/** Notices when somebody steps onto a place (once each time they come). */
export class Treads {
  private readonly on = new Set<string>();
  /** The places stepped onto just now, of `places` within `r` m. */
  step(i: Step, places: readonly Spot[], r: number): number[] {
    const out: number[] = [];
    places.forEach((p, k) => {
      for (const [who, at] of [['h', i.hero], ['f', i.fam]] as const) {
        const key = `${who}${k}`;
        if (near(at, p, r)) {
          if (!this.on.has(key) && !(who === 'f' && i.trots)) out.push(k);
          this.on.add(key);
        } else if (!near(at, p, r + 0.3)) this.on.delete(key);
      }
    });
    return out;
  }
}

// ── Looks ───────────────────────────────────────────────────────────────────────────────────────

const mats = new Map<string, THREE.MeshStandardMaterial>();
/** A plain, flat-shaded material (shared); `glow`: how much it shines by itself. */
export function matte(color: number, glow = 0): THREE.MeshStandardMaterial {
  const key = `${color}:${glow}`;
  let m = mats.get(key);
  if (!m) mats.set(key, (m = new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, emissive: glow ? color : 0, emissiveIntensity: glow })));
  return m;
}
/** One of its own, to change as the game goes. */
export function ownMatte(color: number, glow = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.7, flatShading: true, emissive: color, emissiveIntensity: glow });
}

export function part(geo: THREE.BufferGeometry, mat: THREE.Material | number, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, typeof mat === 'number' ? matte(mat) : mat);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
export const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const tube = (top: number, foot: number, h: number, sides = 10) => new THREE.CylinderGeometry(top, foot, h, sides);

const PAINTED = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });

/** Parts that never move against each other, welded: one mesh for all the plain ones, one for each other material. */
export function weld(...parts: THREE.Mesh[]): THREE.Mesh[] {
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  for (const p of parts) {
    const mat = p.material as THREE.MeshStandardMaterial;
    const plain = mats.get(`${mat.color.getHex()}:0`) === mat;
    p.updateMatrix();
    const geo = (p.geometry.index ? p.geometry.toNonIndexed() : p.geometry.clone()).applyMatrix4(p.matrix);
    for (const name of Object.keys(geo.attributes)) if (name !== 'position' && name !== 'normal') geo.deleteAttribute(name);
    if (plain) {
      const n = geo.attributes.position.count;
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [mat.color.r, mat.color.g, mat.color.b][i % 3]), 3));
    }
    p.geometry.dispose();
    const key = plain ? PAINTED : mat;
    by.set(key, [...(by.get(key) ?? []), geo]);
  }
  return [...by].map(([mat, geos]) => part(mergeGeometries(geos), mat));
}

/** Things standing together, moved by the land in one piece. */
export function thing(...parts: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  g.add(...parts);
  return solid(g);
}

export function glow(color: number, size: number, opacity = 0.6): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  s.scale.setScalar(size);
  return s;
}

/** A ring painted on the ground. */
export function ring(r: number, color: number, width = 0.18, opacity = 0.8): THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> {
  const m = new THREE.Mesh(new THREE.RingGeometry(r - width, r, 40, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
  m.position.y = 0.06;
  return m;
}

/** A tall soft beam over something to find. */
export function beam(color: number): THREE.Sprite {
  const s = glow(color, 1, 0.35);
  s.scale.set(1.3, 9, 1);
  s.position.y = 4;
  return s;
}

/** A picture sign (an emoji) floating over something. */
export function sign(text: string, size = 1): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false });
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const g = c.getContext('2d')!;
    g.font = '68px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#fff';
    g.fillText(text, 48, 52);
    mat.map = new THREE.CanvasTexture(c);
    mat.map.colorSpace = THREE.SRGBColorSpace;
  }
  const s = new THREE.Sprite(mat);
  s.scale.setScalar(size);
  return s;
}

/** Eases `v` toward `to`. */
export const ease = (v: number, to: number, dt: number, rate = 8): number => v + (to - v) * (1 - Math.exp(-rate * dt));

// ── Rewards ─────────────────────────────────────────────────────────────────────────────────────

export interface QuestInfo {
  icon: string;
  name: string;
  /** Said when it is first come upon. */
  found: string;
  /** Said when it's won. */
  won: string;
  xp: number;
  gold?: number;
  /** (`art`: its painted picture, public/art/items/<slot>-<art>.webp; it's worn looking like that, too.) */
  item?: { slot: ItemSlot; rarity: Rarity; name: string; art: number; stats: Stats };
}

/** A quest's artifact, won on game level `room` (0-based): its `stats` say what it's good at, the level how good. */
export function rewardItem(i: NonNullable<QuestInfo['item']>, room: number): Item {
  return artifact({ slot: i.slot, rarity: i.rarity, name: i.name, art: i.art, stats: i.stats }, artifactLevel(room));
}

export type { EnemyKind };
