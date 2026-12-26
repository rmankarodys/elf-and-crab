import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ITEM_ART, SLOT_INFO, WEAPON_INFO, artKey, type Item, type ItemSlot, type PotionKind, type Rarity, type WeaponType } from './items';
import { Sculpt, ball, block, crystal, drum, hoop, limb, spike, type LimbPoint, type Paint, type V } from './sculpt';
import { heroOutline, paintMaterial } from '../player/toon';

/**
 * Every piece of gear as a little 3D model, for when it lies on the ground: the painted ones look like
 * their pictures in the bag (public/art/items), the others like their names. Built when first needed.
 */

export type GearKey = Exclude<ItemSlot, 'weapon'> | WeaponType;
export const GEAR_KEYS: GearKey[] = ['bow', 'helmet', 'armor', 'cape', 'belt', 'gloves', 'boots', 'amulet', 'ring', 'offhand', 'collar', 'charm', 'onehand', 'twohand', 'staff']; // index = wire code: append only

/** Which model: its kind, and its number there (from 1: the picture's, or its place among the kind's names). */
export interface GearLook {
  key: GearKey;
  n: number;
}

/** The names of a kind's models, in order. */
function namesOf(key: GearKey): string[] {
  if (key === 'charm') return [...SLOT_INFO.charm.nouns, 'Lantern Charm']; // (the fox's present)
  return ITEM_ART[key]?.names ?? (key in WEAPON_INFO ? WEAPON_INFO[key as WeaponType].nouns : SLOT_INFO[key as ItemSlot].nouns);
}
export const gearCount = (key: GearKey) => namesOf(key).length;
export const gearName = (look: GearLook) => namesOf(look.key)[look.n - 1] ?? '';

export function lookOf(it: Pick<Item, 'slot' | 'weapon' | 'art' | 'name'>): GearLook {
  const key = artKey(it) as GearKey;
  if (it.art) return { key, n: it.art };
  // (The longest name that fits: "Leather Belt" isn't "Belt".)
  const names = namesOf(key);
  const best = names.reduce((b, name, i) => (it.name.startsWith(name) && (b < 0 || name.length > names[b].length) ? i : b), -1);
  return { key, n: best + 1 || 1 };
}

/** A look as one number for the wire (0: none). */
export const gearCode = (l: GearLook) => GEAR_KEYS.indexOf(l.key) * 16 + l.n;
export function gearFromCode(code: number): GearLook | null {
  const key = GEAR_KEYS[code >> 4];
  const n = code & 15;
  return key && n >= 1 && n <= gearCount(key) ? { key, n } : null;
}

// ── Colours ─────────────────────────────────────────────────────────────────────────────────────

const BROWN = 0x8a5230, DARK_BROWN = 0x57321d, TAN = 0xd3a363, CREAM = 0xe6d6b0, CRIMSON = 0xa02838, GREEN = 0x3a7d48, NAVY = 0x33509a, SKY = 0xa9c4f2, PLUM = 0x7d3058, COPPER = 0xdf7c40, BRONZE = 0xc98a3a;
const STEEL = 0xb4bfd4, IRON = 0x737d92, BLUE = 0x2f6bdc, BLACK = 0x34313c, GOLD = 0xf2b83c, ORANGE = 0xe0662a, INSIDE = 0x1d151a, WOOD = 0x9a6438, WHITE = 0xffffff;
const RED_GEM = 0xe0303c, BLUE_GEM = 0x3f8cff, GREEN_GEM = 0x27c274, AMBER = 0xffa628, MOON = 0xe6ecff, VIOLET = 0xb06bff;

const mix = new THREE.Color();
const shade = (c: number, k: number) => mix.set(c).multiplyScalar(k).getHex();
const tint = (c: number, k: number) => mix.set(c).lerp(new THREE.Color(WHITE), k).getHex();
/** Cut like paper: the faces turned to the light bright, those turned away dark. */
const cut = (c: number, deep = 0.62): Paint => {
  if (c === INSIDE) return c;
  const tones = [shade(c, deep * 0.9), shade(c, 0.86), tint(c, 0.06)];
  return (_, n) => tones[n.x * 0.45 + n.y * 0.7 + n.z * 0.35 > 0.42 ? 2 : n.x * 0.45 + n.y * 0.7 + n.z * 0.35 > -0.35 ? 1 : 0];
};

// ── Shapes ──────────────────────────────────────────────────────────────────────────────────────

/** A strap round the y axis, from `y0` to `y1`. */
function strap(r: number, y0: number, y1: number, thick: number, squash = 1, r1 = r, sides = 18): THREE.BufferGeometry {
  const p = (x: number, y: number) => new THREE.Vector2(x, y);
  return new THREE.LatheGeometry([p(r + thick, y0), p(r1 + thick, y1), p(r1, y1), p(r, y0), p(r + thick, y0)], sides).scale(1, 1, squash);
}

/** Cloth hanging round the y axis, open in front (`gap` rad to either side), in folds; its outside, or its lining. */
function drape(y0: number, r0: number, y1: number, r1: number, { gap = 0.35, folds = 7, deep = 0.09, jag = 0, squash = 0.7, slant = 0, lining = false }: { gap?: number; folds?: number; deep?: number; jag?: number; squash?: number; slant?: number; lining?: boolean } = {}): THREE.BufferGeometry {
  const n = folds * 4;
  const rows = 5;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= n; j++) {
      const t = i / rows;
      const a = gap + (j / n) * (Math.PI * 2 - gap * 2);
      const fold = Math.cos((j / 4) * Math.PI * 2);
      const r = (r0 + (r1 - r0) * t ** 0.8) * (1 + fold * deep * t) - (lining ? 0.02 : 0);
      const low = i === rows ? (fold < 0 ? jag : 0) : 0;
      pos.push(Math.sin(a) * r, y0 + (y1 - y0) * t + low + slant * t * Math.sin(a), Math.cos(a) * r * squash);
    }
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < n; j++) {
      const [a, b, c, d] = [i * (n + 1) + j, i * (n + 1) + j + 1, (i + 1) * (n + 1) + j, (i + 1) * (n + 1) + j + 1];
      if (lining) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.userData.quads = true;
  return geo;
}

/** A flat outline cut out of a plate `depth` thick, facing +z. */
function plate(points: readonly (readonly [number, number])[], depth: number, z = 0, bevel = 0): THREE.BufferGeometry {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 }).translate(0, 0, z - depth / 2);
}

/** A blade in the x–y plane: at each height its left and right edge; a ridge runs up the middle. */
function blade(points: readonly (readonly [y: number, left: number, right: number])[], thick = 0.03): THREE.BufferGeometry {
  const pos = points.flatMap(([y, l, r]) => [l, y, 0, (l + r) / 2, y, thick, r, y, 0, (l + r) / 2, y, -thick]);
  const idx: number[] = [];
  for (let i = 0; i < points.length - 1; i++)
    for (let j = 0; j < 4; j++) {
      const [a, b] = [i * 4 + j, i * 4 + ((j + 1) % 4)];
      idx.push(a, b, a + 4, b, b + 4, a + 4);
    }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.userData.quads = true;
  return geo;
}
/** Ground steel: one side of the ridge bright, the other in shadow. */
const ground = (c: number): Paint => (_, n) => (n.x * n.z < 0 || (Math.abs(n.z) < 0.1 && n.x < 0) ? tint(c, 0.4) : shade(c, 0.62));

/** Pushes the front of a closed helmet or hood back behind the face, below the brow. */
function openFace(geo: THREE.BufferGeometry): void {
  const p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.24 && p.getZ(i) > 0.1) p.setXYZ(i, p.getX(i) * 1.04, p.getY(i), 0.1);
}

/** One model in the making: shapes go in turned and moved by `at`, faceted unless told otherwise. */
class Kit {
  readonly s = new Sculpt();
  private at = new THREE.Matrix4();
  /** Worn, not lying about: the dark insides are full of hero, and what's in front of the face is open. */
  readonly worn: boolean;

  constructor(worn = false) {
    this.worn = worn;
    this.s.bone('glow', [0, 0, 0]);
  }

  /** Everything put from here on is turned by `turn`, then moved to `to`. */
  place(to: V = [0, 0, 0], turn: V = [0, 0, 0]): this {
    this.at.makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...to);
    return this;
  }

  put(geo: THREE.BufferGeometry, paint: Paint, { ink = true, flat = true, glow = false, face = false }: { ink?: boolean; flat?: boolean; glow?: boolean; face?: boolean } = {}): this {
    if (this.worn && paint === INSIDE) return this;
    if (this.worn && face) openFace(geo);
    this.s.put(glow ? 'glow' : 'body', geo.applyMatrix4(this.at), typeof paint === 'number' && flat && !glow ? cut(paint) : paint, { ink, flat });
    return this;
  }

  /** A cut stone, shining by itself. */
  gem(at: V, size: V, color: number, round = false): this {
    const g = round ? new THREE.SphereGeometry(1, 8, 5) : new THREE.OctahedronGeometry(1, 0);
    return this.put(g.scale(...size).translate(...at), cut(color, 0.5), { glow: true });
  }

  studs(at: readonly V[], r: number, color: number): this {
    for (const p of at) this.put(ball(p, r, [0, 0, 0], 6), color, { ink: false });
    return this;
  }

  /** A square buckle facing +z. */
  buckle([x, y, z]: V, w: number, h: number, color: number, bar = 0.022): this {
    for (const k of [-1, 1]) {
      this.put(block([x + (k * w) / 2, y, z], [bar, h + bar, bar]), color, { ink: k > 0 });
      this.put(block([x, y + (k * h) / 2, z], [w + bar, bar, bar]), color, { ink: k > 0 });
    }
    return this;
  }
}

type Build = (k: Kit, tier: Rarity) => void;

// ── Bows: upright, bending to −x ────────────────────────────────────────────────────────────────

const LIMBS: Record<BowShape, LimbPoint[]> = {
  long: [[0, 0, 0, 0.05], [-0.03, 0.35, 0, 0.045], [-0.15, 0.68, 0, 0.036], [-0.36, 0.95, 0, 0.022]],
  recurve: [[-0.06, 0, 0, 0.05], [0.05, 0.24, 0, 0.055], [-0.02, 0.56, 0, 0.045], [-0.3, 0.84, 0, 0.034], [-0.32, 1.0, 0, 0.026], [-0.22, 1.08, 0, 0.014]],
  angular: [[-0.03, 0, 0, 0.055], [0.07, 0.3, 0, 0.07], [0.0, 0.62, 0, 0.062], [-0.3, 0.9, 0, 0.04], [-0.32, 1.02, 0, 0.02]],
};
type BowShape = 'long' | 'recurve' | 'angular';
/** Where the string is tied. */
const nock = (shape: BowShape) => LIMBS[shape].slice(shape === 'long' ? -1 : -2)[0];
const bow = (wood: number, grip: number, tip: number, shape: BowShape, { blades = 0, gem = 0 } = {}): Build => (k) => {
  const pts = LIMBS[shape];
  const end = nock(shape);
  for (const side of [1, -1]) {
    const p = pts.map(([x, y, z, r]) => [x, y * side, z, r, r * 0.75] as LimbPoint);
    k.put(limb(p, { radial: 6, steps: shape === 'angular' ? 1 : 3, round: 0.6 }), wood);
    k.put(ball([end[0], end[1] * side, 0], 0.045, [0, 0, 0], 8), tip);
    if (blades) k.put(spike([0.05, 0.3 * side, 0], [0.2, 0.52 * side, 0], 0.05, [0.03, 0, 0], 0.4), blades).put(limb([[-0.13, 0.7 * side, 0, 0.055], [-0.26, 0.81 * side, 0, 0.05]], { radial: 6 }), blades);
  }
  k.put(limb([[pts[0][0], -0.15, 0, 0.066], [pts[0][0] - 0.01, 0.15, 0, 0.066]], { radial: 8, round: 0.3 }), (p) => (Math.floor(p.y * 22 + 50) % 2 ? grip : shade(grip, 0.8)));
  if (!k.worn) k.put(drum([end[0], -end[1], 0], [end[0], end[1], 0], 0.011, 0.011, 4), 0xefe8da, { ink: false });
  if (gem) k.gem([pts[0][0], 0, 0.065], [0.05, 0.08, 0.035], gem);
};

// ── Helmets ─────────────────────────────────────────────────────────────────────────────────────

const dome = (r: number, squash = 1, y = 0) => new THREE.SphereGeometry(r, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, squash, 1.08).translate(0, y, 0);
const hood = (cloth: number, trim: number, clasp: number): Build => (k) => {
  k.put(drape(-0.12, 0.3, -0.46, 0.5, { gap: 0.02, folds: 6, jag: 0.07, squash: 0.85 }), cloth).put(drape(-0.12, 0.3, -0.46, 0.5, { gap: 0.02, folds: 6, jag: 0.07, squash: 0.85, lining: true }), shade(cloth, 0.5), { ink: false });
  k.put(limb([[0, -0.2, 0.0, 0.34, 0.32], [0, 0.08, -0.02, 0.37, 0.38], [0, 0.32, -0.06, 0.25, 0.28], [0, 0.5, -0.18, 0.07, 0.08]], { radial: 10 }), cloth, { face: true });
  k.put(ball([0, 0.05, 0.2], [0.24, 0.3, 0.2], [-0.12, 0, 0], 12), INSIDE, { ink: false, flat: false });
  k.put(new THREE.TorusGeometry(0.27, 0.045, 5, 14).scale(0.96, 1.2, 1.3).rotateX(-0.16).translate(0, 0.05, 0.27), trim);
  k.put(ball([0, -0.29, 0.36], 0.055, [0, 0, 0], 8), clasp);
};
const brim = (r0: number, r1: number, y: number, up: number, color: number, k: Kit) => k.put(new THREE.LatheGeometry([[r0, y], [r1, y + up], [r1, y + up + 0.035], [r0, y + 0.05]].map(([x, h]) => new THREE.Vector2(x, h)), 14), color);
const HELMETS: Build[] = [
  (k) => {
    k.put(limb([[0, 0.02, 0, 0.42, 0.4], [0, 0.2, -0.02, 0.4, 0.38], [0.04, 0.38, -0.06, 0.24, 0.24], [0.16, 0.44, -0.12, 0.09]], { radial: 10, round: 0.3 }), BROWN);
    k.put(strap(0.37, -0.13, 0.1, 0.1, 0.96, 0.36), 0x9c6038).studs([-0.4, -0.2, 0, 0.2, 0.4].map((a) => [Math.sin(a) * 0.48, 0.05, Math.cos(a) * 0.46]), 0.016, TAN);
  },
  hood(GREEN, 0x2c6238, GOLD),
  (k) => {
    brim(0.36, 0.6, -0.06, -0.12, STEEL, k).put(dome(0.38, 1.05), STEEL).put(strap(0.375, -0.06, 0.03, 0.03, 1.08), IRON).put(ball([0, -0.05, 0], [0.34, 0.04, 0.36]), INSIDE, { ink: false });
    k.put(new THREE.TorusGeometry(0.4, 0.025, 4, 14, Math.PI).rotateY(Math.PI / 2).scale(1, 1.02, 1.05), WHITE).studs(Array.from({ length: 8 }, (_, i) => [Math.sin(i * 0.785) * 0.41, -0.015, Math.cos(i * 0.785) * 0.44] as V), 0.026, WHITE);
  },
  (k) => {
    brim(0.3, 0.6, -0.04, 0.05, CRIMSON, k).put(limb([[0, 0, 0, 0.33, 0.3], [0, 0.2, 0, 0.3, 0.27], [0, 0.34, 0, 0.22, 0.24]], { radial: 9, round: 0.35 }), CRIMSON).put(strap(0.32, 0.01, 0.11, 0.025, 0.93, 0.31), BROWN);
    k.buckle([0, 0.06, 0.33], 0.12, 0.12, GOLD).put(spike([0.3, 0.05, 0.1], [0.46, 0.42, -0.12], 0.06, [0.08, 0, 0], 0.25), CREAM);
  },
  (k) => {
    brim(0.26, 0.58, -0.1, -0.05, NAVY, k).put(limb([[0, -0.06, 0, 0.32], [0.01, 0.2, 0, 0.24], [0.03, 0.46, -0.02, 0.15], [0.14, 0.66, -0.04, 0.09], [0.32, 0.6, -0.04, 0.015]], { radial: 9, round: 0.2 }), NAVY);
    k.put(strap(0.31, -0.05, 0.05, 0.03, 1, 0.28), STEEL).gem([0, 0.0, 0.35], [0.07, 0.07, 0.04], BLUE_GEM);
  },
  (k) => {
    k.put(dome(0.38, 1.05, -0.02), CREAM).put(new THREE.TorusGeometry(0.385, 0.05, 4, 14, Math.PI).rotateY(Math.PI / 2).scale(1, 1.05, 1.05).translate(0, -0.02, 0), BROWN);
    for (const x of [-1, 1]) {
      k.put(limb([[x * 0.36, 0.02, 0, 0.09, 0.17], [x * 0.38, -0.22, 0.03, 0.07, 0.14], [x * 0.33, -0.42, 0.08, 0.03, 0.05]], { radial: 7 }), BROWN).put(ball([x * 0.42, -0.06, 0.02], [0.06, 0.13, 0.13], [0, 0, 0], 8), CREAM);
      k.put(new THREE.TorusGeometry(0.12, 0.035, 5, 10).rotateX(-0.6).translate(x * 0.15, 0.25, 0.32), GOLD).gem([x * 0.15, 0.25, 0.32], [0.1, 0.1, 0.05], 0x7fd0ff, true);
    }
    k.put(strap(0.385, 0.0, 0.07, 0.03, 1.06), BROWN).put(ball([0, -0.04, 0], [0.35, 0.05, 0.36]), INSIDE, { ink: false });
  },
  hood(PLUM, CREAM, GOLD),
  (k) => {
    k.put(limb([[0, -0.3, -0.04, 0.33, 0.3], [0, 0, 0, 0.38, 0.39], [0, 0.24, 0, 0.3, 0.32]], { radial: 10 }), STEEL, { face: true }).put(ball([0, -0.1, 0.2], [0.23, 0.24, 0.22], [0, 0, 0], 10), INSIDE, { ink: false, flat: false });
    k.put(new THREE.TorusGeometry(0.4, 0.055, 4, 14, Math.PI * 0.95).rotateY(Math.PI / 2).scale(1.1, 1.06, 1.02), BLUE).put(block([0, 0.13, 0.36], [0.5, 0.07, 0.07]), WHITE);
    if (!k.worn) for (const x of [-1, 1]) k.put(plate([[0, 0.1], [0.16, 0.06], [0.12, -0.32], [0.02, -0.4], [-0.05, -0.2]], 0.04).rotateY(-x * 0.7 + (x < 0 ? Math.PI : 0)).translate(x * 0.24, 0, 0.27), STEEL).studs([[x * 0.4, 0.04, 0.02]], 0.05, GOLD);
    for (const y of [-0.34, -0.42]) k.put(strap(0.33 + (-0.3 - y) * 0.6, y - 0.06, y + 0.05, 0.03, 0.95, 0.31), IRON);
  },
  (k) => {
    k.put(strap(0.42, -0.04, 0.06, 0.035, 0.85), GOLD);
    for (const a of [-1.25, -0.75, -0.36, 0.36, 0.75, 1.25]) k.put(spike([Math.sin(a) * 0.44, 0.03, Math.cos(a) * 0.38], [Math.sin(a) * 0.52, 0.24 - Math.abs(a) * 0.05, Math.cos(a) * 0.42], 0.05, [0, 0, 0], 0.5), GOLD);
    k.put(plate([[0, -0.16], [0.14, 0.06], [0, 0.4], [-0.14, 0.06]], 0.05, 0.39, 0.015), GOLD).gem([0, 0.07, 0.43], [0.075, 0.15, 0.05], BLUE_GEM);
  },
  (k) => {
    k.put(limb([[0, -0.3, 0, 0.3, 0.3], [0, 0, 0, 0.37, 0.39], [0, 0.26, 0, 0.27, 0.3]], { radial: 10 }), BLACK, { face: true }).put(plate([[-0.3, 0.1], [0, 0.02], [0.3, 0.1], [0.27, 0], [0, -0.07], [-0.27, 0]], 0.08, 0.37), INSIDE, { ink: false });
    k.put(limb([[0, 0.55, -0.2, 0.03, 0.05], [0, 0.5, 0.16, 0.03, 0.06], [0, 0.2, 0.41, 0.03, 0.05], [0, -0.3, 0.36, 0.025, 0.04]], { radial: 5 }), GOLD).put(plate([[-0.33, 0.17], [0, 0.09], [0.33, 0.17], [0.33, 0.1], [0, 0.02], [-0.33, 0.1]], 0.06, 0.37), GOLD);
    for (const x of [-1, 1]) {
      k.put(drum([x * 0.34, 0.06, 0], [x * 0.42, 0.06, 0], 0.09, 0.07, 8), GOLD).put(spike([x * 0.38, 0.1, 0], [x * 0.52, 0.48, -0.1], 0.06, [x * 0.06, 0, 0], 0.5), GOLD);
      if (!k.worn) for (const y of [-0.16, -0.24]) k.put(block([x * 0.14, y, 0.32], [0.11, 0.025, 0.04], [0, x * 0.35, 0]), GOLD, { ink: false });
    }
    for (const [y, c] of [[-0.36, GOLD], [-0.44, BLACK]] as const) k.put(strap(0.32 + (-0.3 - y) * 0.7, y - 0.05, y + 0.05, 0.03, 0.98, 0.31), c);
  },
];

// ── Armor ───────────────────────────────────────────────────────────────────────────────────────

export interface Cuirass {
  main: number;
  /** Bands across it: their colour, and how tall each is. */
  bands?: [color: number, size: number];
  /** The cloth worn under it, and the leggings. */
  cloth: number;
  hose: number;
  trim: number;
  collar?: number;
  /** Shoulder plates: how many over each other, and their colour. */
  pauldrons?: [number, number];
  /** Plates hanging at the hips. */
  tassets?: number;
  belt?: [number, number];
  straps?: number;
  /** A stripe down the front. */
  stripe?: number;
  gem?: number;
  sleeves?: number;
}
const bands = (a: number, b: number, size: number): Paint => (p, n) => (cut(Math.floor((p.y + 1) / size) % 2 ? a : b) as (p: THREE.Vector3, n: THREE.Vector3) => number)(p, n);
const armor = ({ main, bands: banded, trim, collar, pauldrons, tassets, belt, straps, stripe, gem, sleeves }: Cuirass): Build => (k) => {
  k.put(limb([[0, -0.42, 0, 0.3, 0.2], [0, -0.14, 0.01, 0.27, 0.19], [0, 0.14, 0.03, 0.37, 0.25], [0, 0.34, 0, 0.34, 0.22], [0, 0.44, -0.01, 0.2, 0.16]], { radial: 10, round: 0.12 }), banded ? bands(main, ...banded) : main);
  k.put(drum([0, 0.42, -0.01], [0, 0.475, -0.01], 0.15, 0.15, 10), INSIDE, { ink: false }).put(strap(0.15, 0.4, collar ? 0.54 : 0.47, 0.035, 0.9), collar ?? trim);
  k.put(strap(0.29, -0.46, -0.4, 0.03, 0.68), trim);
  for (const x of [-1, 1]) {
    k.put(ball([x * 0.35, 0.24, 0], [0.05, 0.12, 0.12], [0, 0, 0], 10), INSIDE, { ink: false });
    if (sleeves) k.put(limb([[x * 0.32, 0.3, 0, 0.13], [x * 0.46, 0.12, 0, 0.11]], { radial: 8, round: 0.3 }), sleeves);
    for (let i = 0; i < (pauldrons?.[0] ?? 0); i++) k.put(new THREE.SphereGeometry(0.19 - i * 0.012, 9, 4, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(1, 0.75, 1.05).rotateZ(-x * (0.55 + i * 0.35)).translate(x * (0.36 + i * 0.055), 0.32 - i * 0.09, 0), i % 2 ? trim : pauldrons![1]);
    if (straps) k.put(limb([[x * 0.2, 0.18, 0.235, 0.035, 0.02], [x * 0.21, 0.38, 0.18, 0.035, 0.02], [x * 0.21, 0.42, -0.05, 0.035, 0.02]], { radial: 5 }), straps).buckle([x * 0.2, 0.22, 0.26], 0.06, 0.06, GOLD, 0.016);
    if (stripe === undefined) k.put(limb([[x * 0.02, 0.05, 0.285, 0.012], [x * 0.2, 0.0, 0.23, 0.012], [x * 0.31, 0.12, 0.13, 0.01]], { radial: 4 }), trim, { ink: false });
  }
  if (tassets)
    for (let i = 0; i < 6; i++) {
      const a = (i + 0.5) * (Math.PI / 3);
      k.put(plate([[-0.13, 0], [0.13, 0], [0.15, -0.2], [0, -0.28], [-0.15, -0.2]], 0.035).rotateX(-0.2).rotateY(a).translate(Math.sin(a) * 0.32, -0.42, Math.cos(a) * 0.22), i % 2 ? tassets : shade(tassets, 0.85));
    }
  if (belt) k.put(strap(0.275, -0.24, -0.15, 0.035, 0.7), belt[0]).buckle([0, -0.195, 0.25], 0.1, 0.09, belt[1]);
  if (stripe) k.put(limb([[0, 0.36, 0.2, 0.05, 0.02], [0, 0.14, 0.275, 0.07, 0.02], [0, -0.14, 0.2, 0.05, 0.02], [0, -0.38, 0.21, 0.06, 0.02]], { radial: 5 }), stripe);
  if (gem) k.gem([0, 0.2, 0.29], [0.06, 0.1, 0.04], gem);
};
/** Also how each looks worn (player/archer.ts). */
export const CUIRASSES: Cuirass[] = [
  { cloth: 0x26593b, hose: 0x474d29, main: STEEL, trim: IRON, straps: BROWN },
  { cloth: 0x6b3f26, hose: 0x4a3524, main: BRONZE, trim: 0x8f5a22, belt: [BROWN, STEEL] },
  { cloth: CRIMSON, hose: 0x3a2a30, main: 0x5a5f6c, trim: CRIMSON, collar: CRIMSON, sleeves: CRIMSON, belt: [BROWN, GOLD] },
  { cloth: 0xc9b98f, hose: 0x7a6a4c, main: CREAM, trim: GOLD, collar: CREAM, stripe: GOLD, gem: AMBER },
  { cloth: 0x27407c, hose: 0x2a3350, main: NAVY, bands: [STEEL, 0.12], trim: STEEL, pauldrons: [2, STEEL], stripe: 0 },
  { cloth: 0x7a3a1c, hose: 0x5a3322, main: COPPER, bands: [0xb85c2a, 0.1], trim: 0x8f4420, pauldrons: [3, COPPER], tassets: COPPER, belt: [BROWN, GOLD], stripe: 0 },
  { cloth: 0x2c6238, hose: 0x474d29, main: GREEN, bands: [0x2c6238, 0.11], trim: BROWN, straps: BROWN, tassets: GREEN, belt: [BROWN, GOLD], stripe: 0 },
  { cloth: PLUM, hose: 0x3d2436, main: STEEL, trim: PLUM, collar: PLUM, pauldrons: [2, PLUM], tassets: PLUM, stripe: PLUM },
  { cloth: BLUE, hose: 0x2a3a66, main: STEEL, trim: BLUE, collar: STEEL, pauldrons: [3, STEEL], tassets: STEEL, belt: [BROWN, GOLD], stripe: BLUE, gem: BLUE_GEM },
  { cloth: 0x2a2731, hose: 0x26232c, main: BLACK, bands: [0x4a4654, 0.1], trim: GOLD, collar: BLACK, pauldrons: [3, BLACK], tassets: BLACK, belt: [GOLD, GOLD], stripe: GOLD, gem: AMBER },
];
const ARMOR: Build[] = CUIRASSES.map(armor);

// ── Capes ───────────────────────────────────────────────────────────────────────────────────────

export interface Cape {
  cloth: number;
  lining: number;
  length?: number;
  wide?: number;
  jag?: number;
  slant?: number;
  /** A second, shorter layer over the shoulders. */
  mantle?: [color: number, length: number, jag: number];
  hood?: boolean;
  trim?: number;
  clasp?: number;
  gap?: number;
}
const cape = ({ cloth, lining, length = 1.05, wide = 0.5, jag = 0, slant = 0, mantle, hood: hooded, trim, clasp = GOLD, gap = 0.45 }: Cape): Build => (k) => {
  const shape = { gap, jag, slant, folds: 6, deep: 0.12 };
  k.put(drape(0.5, 0.17, 0.5 - length, wide, shape), cloth).put(drape(0.5, 0.17, 0.5 - length, wide, { ...shape, lining: true }), lining, { ink: false });
  if (trim) k.put(drape(0.54 - length, wide * 0.985, 0.47 - length, wide * 1.03, { ...shape, slant: 0 }), trim, { ink: false });
  if (mantle) k.put(drape(0.52, 0.18, 0.52 - mantle[1], 0.2 + mantle[1] * 0.75, { gap: gap * 0.7, folds: 6, deep: 0.08, jag: mantle[2] }), mantle[0]).put(drape(0.52, 0.18, 0.52 - mantle[1], 0.2 + mantle[1] * 0.75, { gap: gap * 0.7, folds: 6, deep: 0.08, jag: mantle[2], lining: true }), shade(mantle[0], 0.6), { ink: false });
  if (hooded) k.put(limb([[0, 0.5, -0.06, 0.2, 0.17], [0, 0.66, -0.06, 0.22, 0.2], [0, 0.8, -0.14, 0.08, 0.08]], { radial: 9 }), cloth).put(ball([0, 0.64, 0.05], [0.15, 0.17, 0.12]), INSIDE, { ink: false, flat: false });
  else k.put(strap(0.15, 0.48, 0.6, 0.04, 0.75, 0.17), trim ?? shade(cloth, 0.8));
  k.put(ball([0, 0.48, 0.17], [0.05, 0.05, 0.035], [0, 0, 0], 8), clasp);
};
/** Also how each looks worn (player/archer.ts). */
export const CAPE_CUTS: Cape[] = [
  { cloth: BROWN, lining: DARK_BROWN, length: 0.62, wide: 0.56, clasp: TAN },
  { cloth: TAN, lining: 0x7a5530, clasp: GOLD },
  { cloth: CRIMSON, lining: 0x5a1220, slant: 0.22, jag: 0.12, length: 0.95 },
  { cloth: CREAM, lining: 0x9aa6c8, trim: GOLD },
  { cloth: GREEN, lining: 0x6d6a34, hood: true, mantle: [GREEN, 0.34, 0.06], jag: 0.1 },
  { cloth: 0x4f79d8, lining: 0x28407c, length: 0.78, wide: 0.6, mantle: [NAVY, 0.5, 0], clasp: STEEL },
  { cloth: PLUM, lining: 0x4a1a34, mantle: [CREAM, 0.26, 0.08], jag: 0.12 },
  { cloth: ORANGE, lining: 0x7a2f12, mantle: [TAN, 0.32, 0], clasp: BROWN },
  { cloth: SKY, lining: BLUE, mantle: [0xd4e2ff, 0.5, 0.1], jag: 0.16, clasp: STEEL },
  { cloth: BLACK, lining: 0xd9861e, trim: GOLD, mantle: [BLACK, 0.3, 0.07], jag: 0.1, gap: 0.6 },
];
const CAPES: Build[] = CAPE_CUTS.map(cape);

// ── Belts ───────────────────────────────────────────────────────────────────────────────────────

const pouch = (k: Kit, a: number, color: number) => {
  k.place([Math.sin(a) * 0.47, -0.04, Math.cos(a) * 0.36], [0, a, 0]);
  k.put(block([0, -0.03, 0.04], [0.19, 0.22, 0.12]), color).put(block([0, 0.05, 0.055], [0.21, 0.1, 0.13]), shade(color, 0.8)).studs([[0, 0.01, 0.13]], 0.024, GOLD);
  k.place();
};
const band = (k: Kit, color: number, y0 = -0.08, y1 = 0.08) => k.put(strap(0.42, y0, y1, 0.035, 0.75, 0.42, 20), color);
const hang = (k: Kit, angles: readonly number[], w: number, h: number, color: number, tip?: number) => {
  for (const a of angles) {
    k.place([Math.sin(a) * 0.46, -0.06, Math.cos(a) * 0.36], [0, a, 0]);
    k.put(plate([[-w, 0], [w, 0], [w * 1.1, -h * 0.75], [0, -h], [-w * 1.1, -h * 0.75]], 0.035), color);
    if (tip) k.studs([[0, -h * 0.72, 0.03]], 0.03, tip);
  }
  k.place();
};
const BELTS: Build[] = [
  (k) => band(k, BROWN).buckle([0, 0, 0.36], 0.15, 0.15, STEEL).studs([0.5, 0.7, 0.9].map((a) => [Math.sin(a) * 0.46, 0, Math.cos(a) * 0.35]), 0.018, INSIDE),
  (k) => {
    band(k, TAN, -0.15, 0.12).put(strap(0.43, -0.03, 0.05, 0.05, 0.75), shade(TAN, 0.85)).put(ball([-0.2, -0.02, 0.34], [0.09, 0.08, 0.07], [0, 0, 0], 8), TAN);
    for (const [x, h] of [[-0.27, 0.36], [-0.14, 0.46]]) k.put(limb([[-0.2, -0.05, 0.36, 0.04, 0.02], [x, -h * 0.6, 0.38, 0.07, 0.02], [x - 0.02, -h, 0.36, 0.08, 0.015]], { radial: 5, round: 0.1 }), TAN);
  },
  (k) => band(k, CRIMSON, -0.1, 0.1).put(new THREE.TorusGeometry(0.14, 0.032, 5, 14).translate(0, 0, 0.37), GOLD).put(block([0.02, 0, 0.38], [0.24, 0.03, 0.03]), GOLD),
  (k) => band(k, CREAM, -0.07, 0.07).put(strap(0.42, 0.06, 0.09, 0.045, 0.75), GOLD).put(strap(0.42, -0.09, -0.06, 0.045, 0.75), GOLD).put(plate([[-0.14, 0], [0, 0.13], [0.14, 0], [0, -0.13]], 0.04, 0.36), GOLD).gem([0, 0, 0.39], [0.06, 0.08, 0.04], BLUE_GEM),
  (k) => {
    band(k, GREEN, 0.03, 0.14);
    band(k, GREEN, -0.14, -0.03).buckle([-0.12, 0.085, 0.35], 0.08, 0.1, GOLD).buckle([-0.12, -0.085, 0.35], 0.08, 0.1, GOLD);
    pouch(k, 0.8, BROWN);
  },
  (k) => {
    band(k, NAVY, -0.09, 0.09).buckle([0, 0, 0.36], 0.18, 0.18, STEEL, 0.032);
    pouch(k, 0.85, BROWN);
    pouch(k, -0.85, BROWN);
  },
  (k) => {
    k.put(strap(0.44, -0.24, 0, 0.035, 0.72, 0.36), PLUM).put(strap(0.36, 0, 0.24, 0.035, 0.72, 0.44), PLUM);
    for (const y of [-0.09, 0.09]) k.put(block([0, y, 0.3], [0.3, 0.055, 0.03]), BROWN).buckle([0, y, 0.32], 0.09, 0.08, GOLD, 0.018);
    for (const x of [-1, 1]) for (const y of [-0.14, 0, 0.14]) for (const t of [-1, 1]) k.put(block([x * 0.27, y, 0.27], [0.13, 0.016, 0.02], [0, x * 0.7, t * 0.7]), CREAM, { ink: false });
  },
  (k) => {
    band(k, BROWN, -0.06, 0.06);
    for (let i = 1; i < 10; i++) k.place([Math.sin(i * 0.628) * 0.46, 0, Math.cos(i * 0.628) * 0.345], [0, i * 0.628, 0]).put(block([0, 0, 0], [0.19, 0.19, 0.06]), i % 2 ? BRONZE : COPPER);
    k.place().buckle([0, 0, 0.37], 0.2, 0.2, GOLD, 0.045);
  },
  (k) => {
    band(k, STEEL, -0.12, 0.12).put(strap(0.42, -0.05, 0.05, 0.05, 0.75), BLUE).put(plate([[-0.13, 0.02], [0, 0.2], [0.13, 0.02], [0, -0.2]], 0.05, 0.38), STEEL).gem([0, 0.01, 0.42], [0.055, 0.11, 0.04], BLUE_GEM);
    hang(k, [0.75, -0.75, 1.5, -1.5], 0.13, 0.26, STEEL, BLUE);
  },
  (k) => {
    band(k, BLACK, -0.12, 0.12).put(strap(0.42, 0.09, 0.13, 0.05, 0.75), GOLD).put(strap(0.42, -0.13, -0.09, 0.05, 0.75), GOLD).put(plate([[-0.14, 0.12], [0, 0.2], [0.14, 0.12], [0.14, -0.12], [0, -0.2], [-0.14, -0.12]], 0.05, 0.38), GOLD).gem([0, 0, 0.42], [0.08, 0.12, 0.04], AMBER);
    hang(k, [-0.42, -0.14, 0.14, 0.42], 0.055, 0.34, BLACK, GOLD);
    pouch(k, 1.1, BLACK);
    pouch(k, -1.1, BLACK);
  },
];

// ── Gloves and boots: a pair ────────────────────────────────────────────────────────────────────

export interface Glove {
  main: number;
  cuff: number;
  flare?: number;
  /** Half fingers. */
  short?: boolean;
  /** Metal over the back of the hand, the knuckles and the fingers. */
  plates?: number;
  straps?: [number, number];
  wraps?: number;
  long?: number;
}
const gloves = ({ main, cuff, flare = 0.03, short, plates, straps, wraps, long = 0.3 }: Glove): Build => (k) => {
  for (const x of [-1, 1]) {
    k.place([x * 0.27, 0, 0], [0, -x * 0.25, -x * 0.1]);
    const bottom = -0.18 - long;
    k.put(limb([[0, bottom, 0, 0.13 + flare, 0.11 + flare], [0, bottom + 0.05, 0, 0.125 + flare, 0.105 + flare], [0, -0.14, 0, 0.1, 0.075], [0, 0.02, 0, 0.145, 0.08], [0, 0.14, 0, 0.14, 0.07]], { radial: 8, round: 0.15 }), main);
    k.put(strap(0.115 + flare, bottom - 0.02, bottom + 0.1, 0.035, 0.9, 0.105 + flare * 0.8, 10), cuff).put(drum([0, bottom - 0.03, 0], [0, bottom, 0], 0.11 + flare, 0.11 + flare, 10), INSIDE, { ink: false });
    [-0.105, -0.036, 0.034, 0.1].forEach((f, i) => {
      const tall = (short ? 0.13 : 0.27) + [0, 0.05, 0.06, 0.01][x > 0 ? 3 - i : i];
      k.put(limb([[f, 0.12, 0, 0.037], [f * 1.12, 0.12 + tall * 0.55, 0.012, 0.037], [f * 1.2, 0.12 + tall, 0.01, 0.031]], { radial: 6, round: short ? 0.2 : 0.9 }), plates ? (p, n) => (Math.floor(p.y * 14 + 30) % 2 ? plates : (cut(shade(plates, 0.7)) as (p: THREE.Vector3, n: THREE.Vector3) => number)(p, n)) : main);
      if (short) k.put(ball([f * 1.2, 0.125 + tall, 0.01], 0.026, [0, 0, 0], 6), INSIDE, { ink: false });
      if (plates) k.put(ball([f, 0.13, 0.06], [0.036, 0.04, 0.035], [0, 0, 0], 7), tint(plates, 0.25));
    });
    k.put(limb([[-x * 0.1, -0.06, 0, 0.05], [-x * 0.2, 0.04, 0.02, 0.045], [-x * 0.235, short ? 0.09 : 0.17, 0.03, 0.033]], { radial: 6 }), plates ?? main);
    if (plates) k.put(plate([[-0.11, 0.08], [0.11, 0.08], [0.09, -0.12], [0, -0.17], [-0.09, -0.12]], 0.035, 0.085), plates).put(limb([[0, bottom + 0.06, 0.12 + flare, 0.09, 0.02], [0, -0.17, 0.1, 0.075, 0.02]], { radial: 6, round: 0.3 }), plates);
    if (straps) for (const y of [0.1, 0.2].slice(0, long > 0.25 ? 2 : 1)) k.put(strap(0.115 + flare * 0.4, bottom + y, bottom + y + 0.055, 0.03, 0.9), straps[0]).buckle([0, bottom + y + 0.028, 0.145 + flare * 0.4], 0.06, 0.055, straps[1], 0.016);
    if (wraps) for (let i = 0; i < 3; i++) k.put(hoop([0, -0.1 - i * 0.07, 0], 0.112, 0.034, { turn: [0.1, 0, i % 2 ? 0.25 : -0.2], squash: 0.85 }), wraps);
  }
  k.place();
};
/** Also how each looks worn (player/archer.ts). */
export const GLOVE_CUTS: Glove[] = [
  { main: BROWN, cuff: 0x9c6038, long: 0.2 },
  { main: CREAM, cuff: WHITE, long: 0.2 },
  { main: CRIMSON, cuff: shade(CRIMSON, 0.8), short: true, long: 0.16, straps: [BROWN, STEEL] },
  { main: TAN, cuff: BROWN, flare: 0.05, long: 0.24 },
  { main: GREEN, cuff: shade(GREEN, 0.75), flare: 0.05, long: 0.34, straps: [BROWN, GOLD] },
  { main: NAVY, cuff: NAVY, long: 0.32, plates: 0x5b7fd6, straps: [DARK_BROWN, STEEL] },
  { main: PLUM, cuff: PLUM, flare: 0.05, long: 0.32, wraps: CREAM },
  { main: 0x9a4a22, cuff: COPPER, flare: 0.07, long: 0.32, plates: COPPER },
  { main: BLUE, cuff: STEEL, flare: 0.08, long: 0.34, plates: STEEL },
  { main: BLACK, cuff: GOLD, flare: 0.07, long: 0.34, plates: 0x5a5566, straps: [GOLD, GOLD] },
];
const GLOVES: Build[] = GLOVE_CUTS.map(gloves);

export interface Boot {
  main: number;
  sole: number;
  tall?: number;
  cuff?: number;
  curl?: boolean;
  toe?: number;
  straps?: [number, number, number];
  laces?: number;
  wraps?: number;
  /** Metal shin and foot plates, and their edges. */
  plates?: [number, number];
}
const boots = ({ main, sole, tall = 0.45, cuff, curl, toe, straps, laces, wraps, plates }: Boot): Build => (k) => {
  for (const x of [-1, 1]) {
    k.place([x * 0.2, -0.2, x * 0.05], [0, x * 0.16, 0]);
    k.put(limb([[0, 0.02, -0.08, 0.115, 0.1], [0, 0.03, 0.1, 0.12, 0.1], [0, 0.0, 0.28, 0.12, 0.07], ...(curl ? ([[0, 0.02, 0.42, 0.07, 0.05], [0, 0.13, 0.5, 0.03, 0.03], [0, 0.19, 0.44, 0.012, 0.012]] as LimbPoint[]) : [])], { radial: 8 }), main);
    k.put(limb([[0, 0.02, -0.06, 0.115, 0.12], [0, tall * 0.5, -0.05, 0.12, 0.13], [0, tall, -0.05, 0.145, 0.155]], { radial: 9, round: 0.08 }), main);
    k.put(drum([0, tall, -0.05], [0, tall + 0.018, -0.05], 0.13, 0.13, 10), INSIDE, { ink: false });
    k.put(limb([[0, -0.085, -0.12, 0.115, 0.03], [0, -0.085, 0.1, 0.115, 0.03], [0, -0.085, 0.3, 0.115, 0.03]], { radial: 6, round: 1.5 }), sole).put(block([0, -0.11, -0.1], [0.2, 0.07, 0.16]), sole);
    if (cuff) k.put(strap(0.135, tall - 0.13, tall + 0.03, 0.045, 1.05, 0.15, 10).translate(0, 0, -0.05), cuff);
    if (toe) k.put(ball([0, 0, 0.29], [0.125, 0.09, 0.11], [0, 0, 0], 9), toe);
    for (let i = 0; i < (straps?.[0] ?? 0); i++) {
      const y = 0.17 + i * 0.13;
      k.put(strap(0.12, y, y + 0.06, 0.03, 1.08, 0.125, 10).translate(0, 0, -0.05), straps![1]).buckle([x * 0.04, y + 0.03, 0.115], 0.065, 0.06, straps![2], 0.017);
    }
    if (laces) for (let i = 0; i < 4; i++) for (const t of [-1, 1]) k.put(block([0, 0.13 + i * 0.075, 0.115 - i * 0.008], [0.15, 0.017, 0.02], [0, 0, t * 0.4]), laces, { ink: false });
    if (wraps) for (let i = 0; i < 3; i++) k.put(hoop([0, 0.1 + i * 0.09, -0.05], 0.125, 0.036, { turn: [0.15, 0, i % 2 ? 0.25 : -0.25], squash: 1.1 }), wraps);
    if (plates) {
      k.put(limb([[0, 0.12, 0.09, 0.1, 0.03], [0, tall * 0.6, 0.1, 0.11, 0.035], [0, tall + 0.08, 0.13, 0.05, 0.02]], { radial: 6, round: 0.4 }), plates[0]).put(limb([[0, 0.14, 0.125, 0.018], [0, tall * 0.6, 0.14, 0.018], [0, tall + 0.06, 0.155, 0.014]], { radial: 4 }), plates[1], { ink: false });
      for (let i = 0; i < 3; i++) k.put(new THREE.SphereGeometry(0.132 - i * 0.004, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.8, 0.62).translate(0, 0.0 - i * 0.012, 0.13 + i * 0.09), i % 2 ? plates[1] : plates[0]);
      k.put(strap(0.13, tall - 0.05, tall + 0.03, 0.035, 1.06, 0.145, 10).translate(0, 0, -0.05), plates[1]);
    }
  }
  k.place();
};
/** Also how each looks worn (player/archer.ts). */
export const BOOT_CUTS: Boot[] = [
  { main: BROWN, sole: DARK_BROWN, tall: 0.32, cuff: 0x9c6038 },
  { main: TAN, sole: BROWN, tall: 0.44, cuff: CREAM },
  { main: CRIMSON, sole: DARK_BROWN, tall: 0.68, straps: [1, DARK_BROWN, GOLD] },
  { main: 0x6d4427, sole: 0x2c221c, tall: 0.42, cuff: BLACK, laces: CREAM },
  { main: GREEN, sole: BROWN, tall: 0.46, cuff: 0x4c9a5c, curl: true, straps: [1, BROWN, GOLD] },
  { main: NAVY, sole: 0x2c221c, tall: 0.52, toe: STEEL, straps: [3, DARK_BROWN, STEEL], cuff: STEEL },
  { main: PLUM, sole: DARK_BROWN, tall: 0.5, cuff: 0x93406c, wraps: CREAM },
  { main: 0x9a4a22, sole: DARK_BROWN, tall: 0.6, plates: [COPPER, 0xf0a060] },
  { main: BLUE, sole: IRON, tall: 0.6, plates: [STEEL, 0x5c8cf0] },
  { main: BLACK, sole: INSIDE, tall: 0.6, plates: [0x4a4654, GOLD], straps: [2, GOLD, GOLD] },
];
const BOOTS: Build[] = BOOT_CUTS.map(boots);

// ── Amulets and rings ───────────────────────────────────────────────────────────────────────────

/** A point of the necklace: `t` 0 at the pendant, round to 1. */
const neck = (t: number): V => {
  const a = t * Math.PI * 2;
  return [Math.sin(a) * 0.32 * (1 - 0.22 * Math.max(0, Math.cos(a)) ** 3), -Math.cos(a) * 0.38, 0];
};
const cord = (k: Kit, color: number, r: number) => {
  for (let i = 0; i < 2; i++) k.put(limb(Array.from({ length: 7 }, (_, j) => [...neck(i / 2 + j / 12), r] as LimbPoint), { radial: 6, steps: 2 }), color, { flat: false });
};
const beads = (k: Kit, colors: readonly number[], n: number, r: number) => {
  for (let i = 0; i < n; i++) k.put(ball(neck((i + 0.5) / n), r, [0, 0, 0], 7), colors[i % colors.length], { ink: r > 0.02 });
};
const AMULETS: Build[] = [
  (k) => (cord(k, BROWN, 0.018), k.put(ball([0, -0.5, 0], [0.09, 0.13, 0.05], [0, 0, 0], 8), 0x8d93a0).put(ball([0, -0.38, 0], 0.04, [0, 0, 0], 6), BROWN)),
  (k) => (cord(k, BLACK, 0.017), k.put(drum([0, -0.5, -0.03], [0, -0.5, 0.03], 0.14, 0.14, 12), COPPER).put(ball([0, -0.38, 0], 0.04, [0, 0, 0], 6), BLACK)),
  (k) => (beads(k, [CRIMSON, shade(CRIMSON, 0.7)], 34, 0.036), k.put(block([0, -0.53, 0], [0.1, 0.26, 0.07]), STEEL).put(ball([0, -0.38, 0], 0.045, [0, 0, 0], 6), STEEL)),
  (k) => (beads(k, [GOLD], 40, 0.022), k.put(new THREE.TorusGeometry(0.09, 0.03, 5, 12).translate(0, -0.49, 0), GOLD).gem([0, -0.49, 0], [0.085, 0.085, 0.05], 0x7fd0ff, true)),
  (k) => (cord(k, BROWN, 0.014), beads(k, [GREEN_GEM, CREAM, BROWN, CREAM, GREEN_GEM, 0x2c8a58], 17, 0.062), k.put(ball([0, -0.42, 0], 0.095, [0, 0, 0], 8), 0x2fae6c)),
  (k) => (beads(k, [STEEL, IRON], 36, 0.025), k.put(new THREE.TorusGeometry(0.1, 0.028, 5, 10).scale(1, 1.4, 1).translate(0, -0.52, 0), STEEL).gem([0, -0.52, 0], [0.095, 0.135, 0.06], GREEN_GEM, true)),
  (k) => (cord(k, PLUM, 0.03), k.put(plate([[0.03, 0.3], [0.2, 0.2], [0.17, 0.12], [0, 0.32]], 0.02), PLUM).put(drum([0, -0.5, -0.025], [0, -0.5, 0.025], 0.14, 0.14, 6), STEEL).gem([0, -0.5, 0.02], [0.105, 0.105, 0.05], MOON, true)),
  (k) => {
    cord(k, 0xb9853c, 0.022);
    for (const x of [-1, 1]) k.put(plate([[0, 0.05], [0.16, 0.1], [0.14, -0.1], [0.02, -0.08]].map(([a, b]) => [a * x + x * 0.1, b - 0.33] as [number, number]), 0.04), BRONZE);
    k.put(plate([[-0.13, 0.12], [0.13, 0.12], [0.13, -0.08], [0, -0.22], [-0.13, -0.08]], 0.05, 0).translate(0, -0.42, 0), BRONZE).gem([0, -0.41, 0.03], [0.08, 0.08, 0.05], AMBER);
  },
  (k) => {
    beads(k, [STEEL, 0xb9cdf5], 38, 0.022);
    for (const x of [-1, 1]) k.gem([x * 0.19, -0.33, 0], [0.065, 0.075, 0.04], 0x8fd6ff);
    k.put(plate([[0, 0.2], [0.13, 0], [0, -0.26], [-0.13, 0]], 0.03).translate(0, -0.46, -0.01), STEEL).gem([0, -0.48, 0.02], [0.095, 0.19, 0.05], BLUE_GEM);
  },
  (k) => {
    beads(k, [BLACK, GOLD], 22, 0.048);
    for (const x of [-0.2, 0, 0.2]) {
      const y = -0.42 + Math.abs(x) * 0.5;
      const w = x ? 0.07 : 0.1;
      k.put(block([x, y, 0], [w * 2, w * 2.3, 0.06]), GOLD).gem([x, y, 0.035], [w * 0.8, w, 0.035], AMBER).put(drum([x, y - w * 1.1, 0], [x, y - w * 1.9, 0], 0.012, 0.012, 4), GOLD, { ink: false }).gem([x, y - w * 2.4, 0], [0.035, 0.065, 0.03], AMBER);
    }
  },
];

/** A finger ring facing +z: `w` wide along the finger. */
const finger = (r: number, thick: number, w: number, sides = 20) => strap(r, -w / 2, w / 2, thick, 1, r, sides).rotateX(Math.PI / 2);
const claws = (k: Kit, color: number, w: number, y: number) => {
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.put(limb([[x * w * 0.6, y - 0.1, z * w * 0.5, 0.025], [x * w, y, z * w * 0.8, 0.024], [x * w * 0.8, y + 0.07, z * w * 0.65, 0.018]], { radial: 5 }), color);
};
const RINGS: Build[] = [
  (k) => k.put(finger(0.36, 0.07, 0.2), STEEL),
  (k) => k.put(finger(0.36, 0.06, 0.28), COPPER).put(finger(0.36, 0.085, 0.07), shade(COPPER, 0.75)),
  (k) => k.put(finger(0.34, 0.09, 0.2, 10), IRON).put(block([0, 0.44, 0], [0.42, 0.14, 0.32]), IRON).gem([0, 0.51, 0], [0.24, 0.07, 0.18], RED_GEM),
  (k) => k.put(finger(0.36, 0.055, 0.12), GOLD).put(drum([0, 0.4, 0], [0, 0.5, 0], 0.13, 0.16, 10), GOLD).gem([0, 0.52, 0], [0.125, 0.09, 0.125], 0x5fc4ff, true),
  (k) => k.put(finger(0.35, 0.055, 0.13).rotateY(0.6), STEEL).put(finger(0.35, 0.055, 0.13).rotateY(-0.6), COPPER),
  (k) => (k.put(finger(0.35, 0.07, 0.16), STEEL).gem([0, 0.53, 0], [0.17, 0.15, 0.14], GREEN_GEM, true), claws(k, STEEL, 0.17, 0.51)),
  (k) => k.put(finger(0.34, 0.075, 0.18, 12), PLUM).put(drum([0, 0.4, 0], [0, 0.5, 0], 0.18, 0.21, 6), PLUM).gem([0, 0.53, 0], [0.16, 0.1, 0.16], MOON, true),
  (k) => k.put(finger(0.35, 0.08, 0.3), BRONZE).put(finger(0.35, 0.1, 0.06), GOLD).put(block([0, 0.46, 0], [0.32, 0.1, 0.32]), GOLD).gem([0, 0.51, 0], [0.18, 0.1, 0.18], AMBER),
  (k) => {
    k.put(finger(0.35, 0.075, 0.2), BLUE).put(finger(0.35, 0.09, 0.05), STEEL).put(ball([0, 0.42, 0], [0.24, 0.07, 0.14], [0, 0, 0], 8), STEEL).gem([0, 0.6, 0], [0.13, 0.26, 0.1], BLUE_GEM);
    for (const x of [-1, 1]) k.gem([x * 0.22, 0.46, 0], [0.075, 0.1, 0.07], 0x9fdcff);
  },
  (k) => (k.put(finger(0.35, 0.09, 0.24, 14), BLACK).put(finger(0.35, 0.11, 0.06, 14), GOLD).put(block([0, 0.46, 0], [0.36, 0.13, 0.32]), GOLD).gem([0, 0.55, 0], [0.19, 0.13, 0.17], AMBER), claws(k, GOLD, 0.2, 0.54)),
];

// ── What has no picture yet: weapons, the off hand, the familiar's things; richer with their rarity ─

const METAL: Record<Rarity, { steel: number; fit: number; grip: number; gem: number }> = {
  common: { steel: STEEL, fit: IRON, grip: BROWN, gem: 0 },
  rare: { steel: 0xbcd4ff, fit: GOLD, grip: NAVY, gem: BLUE_GEM },
  epic: { steel: 0xe6d6ff, fit: GOLD, grip: BLACK, gem: VIOLET },
};
const hilt = (k: Kit, t: Rarity, wide: number, long = 0.22) => {
  const m = METAL[t];
  k.put(drum([0, -long, 0], [0, 0, 0], 0.035, 0.038, 7), (p) => (Math.floor(p.y * 24 + 50) % 2 ? m.grip : shade(m.grip, 0.7))).put(ball([0, -long - 0.04, 0], 0.06, [0, 0, 0], 8), m.fit);
  k.put(limb([[-wide, 0.05, 0, 0.03], [-wide * 0.4, 0.01, 0, 0.038], [wide * 0.4, 0.01, 0, 0.038], [wide, 0.05, 0, 0.03]], { radial: 6 }), m.fit);
  if (m.gem) k.gem([0, 0.02, 0.045], [0.045, 0.045, 0.03], m.gem);
};
const pole = (k: Kit, t: Rarity, from: number, to: number, r = 0.035) => {
  k.put(drum([0, from, 0], [0, to, 0], r, r, 7), WOOD).put(drum([0, from - 0.03, 0], [0, from + 0.05, 0], r * 1.35, r * 1.35, 7), METAL[t].fit);
  for (const y of [from + 0.3, from + 0.42]) k.put(drum([0, y, 0], [0, y + 0.07, 0], r * 1.2, r * 1.2, 7), METAL[t].grip);
};
/** An axe head to +x (`side` −1: to −x), its edge ground bright. */
const axeHead = (y: number, size: number, side = 1) => plate([[0.03, 0.09], [0.16, 0.1], [0.3, 0.27], [0.38, 0.1], [0.39, -0.08], [0.32, -0.28], [0.16, -0.1], [0.03, -0.09]].map(([a, b]) => [a * size * side, b * size + y] as [number, number]), 0.045 * size, 0, 0.008);
const edged = (c: number, x: number): Paint => (p) => (Math.abs(p.x) > x ? tint(c, 0.5) : shade(c, 0.8));
const ONEHAND: Build[] = [
  (k, t) => (hilt(k, t, 0.17), k.put(blade([[0.03, -0.055, 0.055], [0.7, -0.045, 0.045], [0.86, 0, 0]]), ground(METAL[t].steel))),
  (k, t) => (pole(k, t, -0.4, 0.42), k.put(axeHead(0.3, 1), edged(METAL[t].steel, 0.27)).put(block([-0.05, 0.3, 0], [0.12, 0.13, 0.09]), METAL[t].fit)),
  (k, t) => {
    pole(k, t, -0.42, 0.3);
    k.put(ball([0, 0.4, 0], [0.09, 0.15, 0.09], [0, 0, 0], 8), METAL[t].fit).put(spike([0, 0.5, 0], [0, 0.66, 0], 0.05), METAL[t].steel);
    for (let i = 0; i < 6; i++) k.place([0, 0.4, 0], [0, (i * Math.PI) / 3, 0]).put(plate([[0.05, 0.14], [0.17, 0.09], [0.2, 0], [0.17, -0.09], [0.05, -0.14]], 0.035), METAL[t].steel);
    k.place();
  },
  (k, t) => (hilt(k, t, 0.2), k.put(blade([[0.03, -0.085, 0.085], [0.62, -0.1, 0.1], [0.74, -0.08, 0.08], [0.88, 0, 0]], 0.035), ground(METAL[t].steel)).put(block([0, 0.28, 0], [0.03, 0.42, 0.08]), METAL[t].fit, { ink: false })),
  (k, t) => (pole(k, t, -0.42, 0.42), k.put(spike([0.04, 0.34, 0], [0.4, 0.22, 0], 0.065, [0.02, 0.05, 0], 0.7), METAL[t].steel).put(block([-0.12, 0.34, 0], [0.18, 0.12, 0.12]), METAL[t].steel).put(block([0, 0.34, 0], [0.11, 0.17, 0.11]), METAL[t].fit)),
  (k, t) => (hilt(k, t, 0.14), k.put(blade([[0.03, -0.04, 0.05], [0.35, -0.05, 0.08], [0.6, -0.04, 0.15], [0.76, 0.02, 0.15], [0.86, 0.13, 0.14]]), ground(METAL[t].steel))),
];
const TWOHAND: Build[] = [
  (k, t) => (pole(k, t, -0.85, 0.72), k.put(axeHead(0.5, 1.25), edged(METAL[t].steel, 0.34)).put(axeHead(0.5, 1.25, -1), edged(METAL[t].steel, 0.34)).put(spike([0, 0.7, 0], [0, 0.95, 0], 0.05), METAL[t].fit).put(block([0, 0.5, 0], [0.12, 0.24, 0.11]), METAL[t].fit)),
  (k, t) => (hilt(k, t, 0.28, 0.4), k.put(blade([[0.03, -0.08, 0.08], [0.16, -0.14, 0.14], [0.24, -0.085, 0.085], [1.15, -0.07, 0.07], [1.35, 0, 0]], 0.035), ground(METAL[t].steel))),
  (k, t) => (pole(k, t, -0.85, 0.7), k.put(block([0.02, 0.56, 0], [0.34, 0.24, 0.24]), METAL[t].steel).put(block([0.23, 0.56, 0], [0.09, 0.29, 0.29]), METAL[t].fit).put(spike([-0.14, 0.56, 0], [-0.46, 0.5, 0], 0.1), METAL[t].steel).put(spike([0, 0.68, 0], [0, 0.88, 0], 0.05), METAL[t].fit)),
  (k, t) => (pole(k, t, -1, 0.75), k.put(blade([[0.7, -0.05, 0.05], [0.84, -0.07, 0.07], [1.15, 0, 0]]), ground(METAL[t].steel)).put(axeHead(0.62, 1.05), edged(METAL[t].steel, 0.28)).put(spike([-0.03, 0.64, 0], [-0.32, 0.54, 0], 0.06), METAL[t].steel)),
  (k, t) => (pole(k, t, -0.85, 0.7, 0.042), k.put(drum([-0.3, 0.56, 0], [0.3, 0.56, 0], 0.18, 0.18, 9), 0x7c5434).put(drum([-0.33, 0.56, 0], [-0.22, 0.56, 0], 0.2, 0.2, 9), METAL[t].fit).put(drum([0.22, 0.56, 0], [0.33, 0.56, 0], 0.2, 0.2, 9), METAL[t].fit)),
  (k, t) => (pole(k, t, -1.05, 0.75), k.put(blade([[0.72, -0.04, 0.04], [0.86, -0.11, 0.11], [1.25, 0, 0]], 0.04), ground(METAL[t].steel)).put(limb([[-0.12, 0.6, 0, 0.012], [0, 0.72, 0, 0.05], [0.12, 0.6, 0, 0.012]], { radial: 6 }), CRIMSON)),
];
const STAVES: Build[] = [
  (k, t) => k.put(limb([[0, -1, 0, 0.035], [0.02, -0.3, 0, 0.04], [-0.02, 0.4, 0, 0.05], [0.02, 0.8, 0, 0.075], [0, 0.95, 0, 0.09]], { radial: 7 }), WOOD).put(hoop([0, 0.58, 0], 0.07, 0.022), METAL[t].fit).put(hoop([0, 0.7, 0], 0.08, 0.022), METAL[t].fit).put(spike([0.03, 0.72, 0], [0.24, 0.92, 0], 0.04), WOOD).put(ball([0.25, 0.94, 0], [0.09, 0.05, 0.03], [0, 0, 0.7], 6), 0x5cae4a).put(ball([0.17, 1.0, 0], [0.07, 0.04, 0.03], [0, 0, 1.6], 6), 0x5cae4a),
  (k, t) => {
    pole(k, t, -1, 0.62);
    for (let i = 0; i < 3; i++) {
      const [x, z] = [Math.sin(i * 2.1), Math.cos(i * 2.1)];
      k.put(limb([[0, 0.58, 0, 0.04], [x * 0.14, 0.72, z * 0.14, 0.034], [x * 0.12, 0.92, z * 0.12, 0.012]], { radial: 5 }), METAL[t].fit);
    }
    const c = METAL[t].gem || 0x7fe0ff;
    k.put(crystal([0, 0.78, 0], [0, 1.16, 0], 0.11), cut(c, 0.5), { glow: true }).put(crystal([0, 0.785, 0], [0, 0.6, 0], 0.11), cut(c, 0.5), { glow: true });
  },
  (k, t) => {
    pole(k, t, -1, 0.7, 0.045);
    k.put(new THREE.TorusGeometry(0.2, 0.045, 5, 12).translate(0, 0.9, 0), 0x8d93a0).gem([0, 0.9, 0], [0.09, 0.12, 0.06], METAL[t].gem || GREEN_GEM);
    for (const y of [-0.1, 0.1, 0.3, 0.5]) k.gem([0, y, 0.05], [0.02, 0.05, 0.015], METAL[t].gem || GREEN_GEM);
  },
  (k, t) => k.put(limb([[0, -1, 0, 0.03], [0.08, -0.5, 0, 0.04], [-0.05, 0, 0, 0.045], [0.06, 0.45, 0, 0.055], [-0.02, 0.8, 0, 0.06], [0.1, 1.02, 0, 0.05], [0.28, 0.98, 0, 0.04], [0.28, 0.8, 0, 0.028], [0.17, 0.78, 0, 0.012]], { radial: 7 }), 0x7a5236).gem([0.16, 0.88, 0], [0.06, 0.06, 0.06], METAL[t].gem || AMBER, true),
  (k, t) => {
    k.put(drum([0, -0.7, 0], [0, 0.45, 0], 0.03, 0.04, 8), METAL[t].grip).put(ball([0, -0.72, 0], 0.055, [0, 0, 0], 8), METAL[t].fit).put(hoop([0, 0.44, 0], 0.05, 0.025), METAL[t].fit);
    const star = Array.from({ length: 10 }, (_, i) => [Math.sin((i * Math.PI) / 5) * (i % 2 ? 0.11 : 0.26), 0.68 + Math.cos((i * Math.PI) / 5) * (i % 2 ? 0.11 : 0.26)] as [number, number]);
    k.put(plate(star, 0.07, 0, 0.02), cut(0xffe07a, 0.7), { glow: true });
  },
  (k, t) => {
    k.put(limb([[0, -0.6, 0, 0.035], [0.02, 0, 0, 0.04], [0, 0.4, 0, 0.055]], { radial: 7 }), 0x4a2c20).put(hoop([0, 0.3, 0], 0.055, 0.022), METAL[t].fit);
    for (const [x, h, r] of [[0, 0.42, 0.1], [-0.08, 0.26, 0.06], [0.08, 0.29, 0.065]]) k.put(limb([[x * 0.5, 0.42, 0, r * 0.8], [x, 0.42 + h * 0.35, 0, r], [x * 1.2, 0.42 + h, 0, 0.006]], { radial: 6 }), (p) => (p.y > 0.6 ? 0xffd34f : 0xff7a2a), { glow: true });
  },
];
const OFFHAND: Build[] = [
  (k, t) => (hilt(k, t, 0.09, 0.2), k.put(blade([[0.03, -0.045, 0.045], [0.3, -0.045, 0.06], [0.48, 0.03, 0.035]]), ground(METAL[t].steel))),
  (k, t) => (hilt(k, t, 0.15, 0.2), k.put(blade([[0.03, -0.04, 0.04], [0.2, -0.065, 0.045], [0.42, -0.03, 0.055], [0.62, 0, 0.004]]), ground(METAL[t].steel)).put(limb([[-0.15, 0.05, 0, 0.026], [-0.2, 0.16, 0, 0.01]], { radial: 5 }), 0x5cae4a)),
  (k, t) => {
    k.place([0, 0, 0], [0, 0, -0.35]).put(drum([0, -0.45, 0], [0, 0.3, 0], 0.12, 0.17, 9), BROWN).put(drum([0, 0.26, 0], [0, 0.34, 0], 0.185, 0.185, 9), METAL[t].fit).put(drum([0, -0.48, 0], [0, -0.38, 0], 0.14, 0.14, 9), METAL[t].fit).put(drum([0, 0.34, 0], [0, 0.35, 0], 0.16, 0.16, 9), INSIDE, { ink: false });
    for (const [x, z, h] of [[0, 0.06, 0.66], [-0.08, -0.02, 0.6], [0.08, -0.03, 0.63], [0.02, -0.09, 0.58]]) {
      k.put(drum([x, 0.3, z], [x * 1.3, h, z], 0.012, 0.012, 4), TAN);
      for (const a of [0, 1.57]) k.put(plate([[-0.045, 0], [0.045, 0], [0.045, 0.13], [0, 0.09], [-0.045, 0.13]], 0.012).rotateY(a).translate(x * 1.3, h - 0.08, z), t === 'epic' ? VIOLET : t === 'rare' ? BLUE_GEM : CRIMSON);
    }
    k.place();
  },
  (k, t) => {
    k.put(drum([0, 0, -0.04], [0, 0, 0.03], 0.4, 0.38, 16), (p) => (Math.floor((p.x + 1) * 7) % 2 ? WOOD : shade(WOOD, 0.8))).put(new THREE.TorusGeometry(0.4, 0.045, 5, 16), METAL[t].fit).put(ball([0, 0, 0.04], [0.14, 0.14, 0.11], [0, 0, 0], 9), METAL[t].steel);
    k.studs(Array.from({ length: 8 }, (_, i) => [Math.sin(i * 0.785) * 0.4, Math.cos(i * 0.785) * 0.4, 0.045] as V), 0.028, METAL[t].steel);
    if (METAL[t].gem) k.gem([0, 0, 0.15], [0.06, 0.06, 0.04], METAL[t].gem);
  },
];
const ringOf = (k: Kit, color: number) => k.put(strap(0.34, -0.06, 0.06, 0.04, 0.95), color).buckle([0, 0, -0.35], 0.1, 0.12, STEEL);
const COLLARS: Build[] = [
  (k) => {
    ringOf(k, BROWN);
    for (let i = -4; i <= 4; i++) k.place([Math.sin(i * 0.36) * 0.39, -0.02, Math.cos(i * 0.36) * 0.37], [0, i * 0.36, 0]).put(ball([0, i % 2 ? -0.06 : 0.02, 0.01], [0.055, 0.12, 0.025], [0, 0, i % 2 ? 0.5 : -0.5], 6), i % 2 ? 0x5cae4a : 0x7cc85e);
    k.place();
  },
  (k) => {
    for (let i = 0; i < 26; i++) k.put(ball([Math.sin(i * 0.2417) * 0.36, i % 2 ? 0.035 : -0.035, Math.cos(i * 0.2417) * 0.34], [0.065, 0.05, 0.05], [0, i * 0.2417, i % 2 ? 0.6 : -0.6], 7), i % 2 ? CRIMSON : TAN);
    k.put(new THREE.TorusGeometry(0.07, 0.022, 5, 10).translate(0, -0.12, 0.36), GOLD);
  },
  (k) => ringOf(k, CRIMSON).put(limb([[0, -0.06, 0.4, 0.05], [0, -0.15, 0.4, 0.12], [0, -0.26, 0.4, 0.13]], { radial: 10, round: 0.6 }), GOLD).put(strap(0.12, -0.23, -0.19, 0.02).translate(0, 0, 0.4), shade(GOLD, 0.7)).put(ball([0, -0.33, 0.4], 0.035, [0, 0, 0], 6), INSIDE),
  (k) => {
    ringOf(k, 0x3aa6a0);
    const fan = [-0.9, -0.5, -0.1, 0.3, 0.7, 0.9].map((a) => [Math.sin(a) * 0.2, -0.02 - Math.cos(a) * 0.24] as [number, number]);
    k.put(plate([[-0.05, 0.02], ...fan, [0.05, 0.02]], 0.06, 0.41, 0.015), 0xffb9a0);
    for (const a of [-0.55, -0.2, 0.2, 0.55]) k.put(drum([0, -0.02, 0.45], [Math.sin(a) * 0.18, -Math.cos(a) * 0.23, 0.45], 0.008, 0.014, 4), 0xe0785c, { ink: false });
    for (const a of [-1.2, -0.75, 0.75, 1.2]) k.put(ball([Math.sin(a) * 0.39, 0, Math.cos(a) * 0.37], 0.05, [0, 0, 0], 8), CREAM);
  },
];
const CHARMS: Build[] = [
  (k, t) => {
    k.put(new THREE.TorusGeometry(0.27, 0.075, 6, 16, Math.PI * 1.45).rotateZ(Math.PI * 0.775 + Math.PI).scale(1, 1.15, 0.6), t === 'common' ? IRON : GOLD);
    k.studs([-1.9, -1.1, -0.38, 0.38, 1.1, 1.9].map((a) => [Math.sin(a) * 0.27, Math.cos(a) * 0.31, 0.045] as V), 0.022, INSIDE);
  },
  (k, t) => {
    k.put(drum([0, 0, -0.03], [0, 0, 0.03], 0.36, 0.36, 14), t === 'common' ? BRONZE : GOLD).put(new THREE.TorusGeometry(0.35, 0.035, 5, 14), shade(GOLD, 0.8));
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.put(ball([Math.sin(i * 1.571 + 0.785 + s * 0.3) * 0.15, Math.cos(i * 1.571 + 0.785 + s * 0.3) * 0.15, 0.05], [0.085, 0.085, 0.03], [0, 0, 0], 8), 0x49b85a, { ink: false });
    k.put(limb([[0, 0, 0.06, 0.018], [0.04, -0.27, 0.05, 0.018]], { radial: 4 }), 0x2f8a42, { ink: false });
  },
  (k, t) => k.put(ball([0, 0, 0], [0.34, 0.27, 0.16], [0, 0, 0.2], 10), 0x4f8fb8).put(new THREE.TorusGeometry(0.13, 0.022, 4, 12, 4.6).translate(0.02, 0, 0.14), METAL[t].gem || 0xaef0ff, { glow: true }).put(hoop([0, 0.3, 0], 0.07, 0.022, { turn: [Math.PI / 2, 0, 0] }), GOLD),
  (k, t) => {
    const c = METAL[t].gem || 0x7fe0d0;
    k.place([0, 0, 0], [0, 0, -0.35]).put(blade([[-0.22, -0.02, 0.02], [-0.1, -0.12, 0.1], [0.2, -0.15, 0.13], [0.42, -0.09, 0.07], [0.56, 0.02, 0.022]], 0.02), (p) => (p.y > 0.28 ? c : p.x < 0 ? CREAM : 0xd8ccb0)).put(drum([0, -0.45, 0], [0.005, 0.45, 0], 0.018, 0.012, 5), TAN);
    k.put(ball([0, -0.24, 0], 0.045, [0, 0, 0], 7), c).put(ball([0, -0.32, 0], 0.035, [0, 0, 0], 7), GOLD).place();
  },
  (k) => {
    k.put(drum([0, -0.3, 0], [0, -0.22, 0], 0.2, 0.18, 6), GOLD).put(drum([0, 0.14, 0], [0, 0.3, 0], 0.2, 0.05, 6), GOLD).put(new THREE.TorusGeometry(0.08, 0.02, 5, 10).translate(0, 0.38, 0), GOLD).put(drum([0, -0.22, 0], [0, 0.14, 0], 0.13, 0.13, 6), (p) => (p.y > 0 ? 0xffe28a : 0xffc04a), { glow: true });
    for (let i = 0; i < 6; i++) k.put(drum([Math.sin(i * 1.047) * 0.17, -0.24, Math.cos(i * 1.047) * 0.17], [Math.sin(i * 1.047) * 0.17, 0.16, Math.cos(i * 1.047) * 0.17], 0.016, 0.016, 4), GOLD);
  },
];
const BOWS: Build[] = [
  bow(0xb57a40, CREAM, 0x8a5230, 'long'),
  bow(0xd3904a, 0x2b8a88, BROWN, 'recurve'),
  bow(0x7a4a2c, CRIMSON, CRIMSON, 'angular'),
  bow(CREAM, CREAM, GOLD, 'recurve', { blades: GOLD }),
  bow(NAVY, NAVY, STEEL, 'recurve', { blades: STEEL }),
  bow(0xb0542c, CREAM, CREAM, 'angular'),
  bow(GREEN, 0x57a05c, GOLD, 'recurve'),
  bow(PLUM, CREAM, 0x5a1f3e, 'angular'),
  bow(0xe6c596, NAVY, BLUE, 'recurve', { gem: BLUE_GEM }),
  bow(BLACK, BLACK, GOLD, 'recurve', { blades: GOLD, gem: AMBER }),
];

const BOW_SHAPES: BowShape[] = ['long', 'recurve', 'angular', 'recurve', 'recurve', 'angular', 'recurve', 'angular', 'recurve', 'recurve'];
/** Where bow `n`'s string is tied (its upper end). */
export function bowTip(n: number): { x: number; y: number } {
  const [x, y] = nock(BOW_SHAPES[n - 1] ?? 'long');
  return { x, y };
}

const BUILD: Record<GearKey, Build[]> = { bow: BOWS, helmet: HELMETS, armor: ARMOR, cape: CAPES, belt: BELTS, gloves: GLOVES, boots: BOOTS, amulet: AMULETS, ring: RINGS, offhand: OFFHAND, collar: COLLARS, charm: CHARMS, onehand: ONEHAND, twohand: TWOHAND, staff: STAVES };
/** How long (m) its longest side is on the ground: small things are shown big, or nobody would find them. */
const SIZE: Record<GearKey, number> = { bow: 1.9, helmet: 1.25, armor: 1.45, cape: 1.55, belt: 1.25, gloves: 1.3, boots: 1.3, amulet: 1.3, ring: 1.05, offhand: 1.35, collar: 1.15, charm: 1.1, onehand: 1.7, twohand: 2.1, staff: 2 };
/** Long things lean; what's worn round something is shown a little from above. */
const LEAN: Partial<Record<GearKey, V>> = { bow: [0, 0, -0.3], onehand: [0, 0, -0.45], twohand: [0, 0, -0.45], staff: [0, 0, -0.35], belt: [0.4, 0, 0], collar: [0.4, 0, 0] };

let fill: THREE.Material | null = null;
let shine: THREE.Material | null = null;
let ink: THREE.Material | null = null;
const made = new Map<string, THREE.Group>();

/** Do these looks differ with the rarity? (The painted ones don't: their picture is the same.) */
const byTier = (key: GearKey) => !ITEM_ART[key];

function materials(): { fill: THREE.Material; shine: THREE.Material; ink: THREE.Material } {
  return { fill: (fill ??= paintMaterial()), shine: (shine ??= new THREE.MeshBasicMaterial({ vertexColors: true })), ink: (ink ??= heroOutline()) };
}

/** Puts a kit's shapes together, `size` m on the longest side, centred. */
function finish(k: Kit, size: number, turn: V = [0, 0, 0]): THREE.Group {
  const m = materials();
  const parts = new THREE.Group();
  for (const b of k.s.build()) {
    if (b.paint) {
      const mesh = new THREE.Mesh(b.paint, b.name === 'glow' ? m.shine : m.fill);
      mesh.castShadow = true;
      parts.add(mesh);
    }
    if (b.ink) {
      const hull = new THREE.Mesh(b.ink, m.ink);
      hull.userData.outline = true;
      parts.add(hull);
    }
  }
  const box = new THREE.Box3().setFromObject(parts);
  const s = box.getSize(new THREE.Vector3());
  parts.position.copy(box.getCenter(new THREE.Vector3())).negate();
  const lean = new THREE.Group();
  lean.rotation.set(...turn);
  lean.scale.setScalar(size / Math.max(s.x, s.y, s.z));
  lean.add(parts);
  return new THREE.Group().add(lean);
}

/** A round flask of red (health) or blue (mana). */
export function potionModel(potion: PotionKind): THREE.Group {
  let model = made.get(potion);
  if (!model) {
    const [deep, bright] = potion === 'health' ? [0xc00f22, 0xff3344] : [0x123fd0, 0x2f7dff];
    const k = new Kit();
    k.put(limb([[0, -0.3, 0, 0.17], [0, -0.16, 0, 0.29], [0, 0.02, 0, 0.29], [0, 0.17, 0, 0.13], [0, 0.24, 0, 0.09]], { radial: 10, round: 0.2 }), (p, n) => (p.y > 0.15 ? 0xcfe2ee : n.x * 0.5 + n.y * 0.6 + n.z * 0.4 > 0.35 ? bright : deep), { glow: true });
    k.put(ball([-0.13, 0.0, 0.235], [0.045, 0.08, 0.03], [0, 0, 0.4], 8), 0xffffff, { ink: false, glow: true });
    k.put(drum([0, 0.24, 0], [0, 0.36, 0], 0.085, 0.085, 9), 0xa9bccb).put(hoop([0, 0.35, 0], 0.09, 0.028), 0xa9bccb).put(drum([0, 0.34, 0], [0, 0.47, 0], 0.065, 0.078, 8), 0xa06a3c).put(hoop([0, 0.23, 0], 0.095, 0.022), GOLD);
    model = finish(k, 0.95, [0, 0, 0.12]);
    made.set(potion, model);
  }
  return model.clone();
}

/** A model of a piece of gear, centred on the origin. The shapes and materials are everyone's: never dispose of them. */
export function gearModel(look: GearLook, rarity: Rarity): THREE.Group {
  const id = `${look.key}-${look.n}${byTier(look.key) ? rarity : ''}`;
  let model = made.get(id);
  if (!model) {
    const k = new Kit();
    (BUILD[look.key][look.n - 1] ?? BUILD[look.key][0])(k, rarity);
    model = finish(k, SIZE[look.key], LEAN[look.key]);
    made.set(id, model);
  }
  return model.clone();
}

/** A piece's shapes as they're worn: the kit's own measures (see each kind), to be placed on the hero. */
export interface WornShapes {
  paint: THREE.BufferGeometry | null;
  glow: THREE.BufferGeometry | null;
  ink: THREE.BufferGeometry | null;
}
/** Made anew each time: the shapes are the caller's. */
export function wornShapes(look: GearLook, rarity: Rarity): WornShapes {
  const k = new Kit(true);
  (BUILD[look.key][look.n - 1] ?? BUILD[look.key][0])(k, rarity);
  const parts = k.s.build();
  const inks = parts.flatMap((b) => (b.ink ? [b.ink] : []));
  return { paint: parts.find((b) => b.name === 'body')?.paint ?? null, glow: parts.find((b) => b.name === 'glow')?.paint ?? null, ink: inks.length ? mergeGeometries(inks) : null };
}
