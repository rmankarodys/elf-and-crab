import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ITEM_ART, SLOT_INFO, UNIQUE_NOUNS, WEAPON_INFO, artKey, type Item, type ItemSlot, type PotionKind, type Rarity, type WeaponType } from './items';
import { Sculpt, ball, block, drum, hoop, limb, spike, type LimbPoint, type Paint, type V } from './sculpt';
import { CUIRASSES, capSleeve, cutter, slab, type Cuirass, type Cutter } from './cuirasses';
import { LEGGINGS, hemOf, kneeOf, thighOf, waistOf, type Leggings } from './leggings';
import { heroOutline, paintMaterial } from '../player/toon';

/**
 * Every piece of gear as a little 3D model, for when it lies on the ground: the painted ones look like
 * their pictures in the bag (public/art/items), the others like their names. Built when first needed.
 */

export type GearKey = Exclude<ItemSlot, 'weapon'> | WeaponType;
export const GEAR_KEYS: GearKey[] = ['bow', 'helmet', 'armor', 'cape', 'belt', 'gloves', 'boots', 'amulet', 'ring', 'offhand', 'collar', 'charm', 'onehand', 'twohand', 'staff', 'pants']; // index = wire code: append only

/** Which model: its kind, and its number there (from 1: the picture's, or its place among the kind's names). */
export interface GearLook {
  key: GearKey;
  n: number;
}

/** The names of a kind's models, in order. */
function namesOf(key: GearKey): string[] {
  if (key === 'charm') return [...SLOT_INFO.charm.nouns, 'Lantern Charm']; // (the fox's present)
  return ITEM_ART[key]?.names ?? [...(key in WEAPON_INFO ? WEAPON_INFO[key as WeaponType].nouns : SLOT_INFO[key as ItemSlot].nouns), ...(UNIQUE_NOUNS[key] ?? [])];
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

/**
 * Its picture in the bag (public/art/items/<this>.webp): one for each model, and for each rarity where that makes it
 * another model. All but the painted ones are photographs (scripts/weapon-pictures.mjs).
 */
export function pictureOf(it: Pick<Item, 'slot' | 'weapon' | 'art' | 'name' | 'rarity'>): string {
  const look = lookOf(it);
  const { key, n } = look;
  if (byTier(key) && !tiered(look)) return `${key}-${n}`;
  return byTier(key) ? `${key}-${n}-${it.rarity}` : `${key}-${it.art ?? ITEM_ART[key]!.byRarity[it.rarity][0]}`;
}

/** A look as one number for the wire (0: none): up to 31 of a kind. */
export const gearCode = (l: GearLook) => GEAR_KEYS.indexOf(l.key) * 32 + l.n;
export function gearFromCode(code: number): GearLook | null {
  const key = GEAR_KEYS[code >> 5];
  const n = code & 31;
  return key && n >= 1 && n <= gearCount(key) ? { key, n } : null;
}

// ── Colours ─────────────────────────────────────────────────────────────────────────────────────

const BROWN = 0x7c4527, DARK_BROWN = 0x4d2b1a, TAN = 0xc39152, CREAM = 0xe8dcc0, CRIMSON = 0x8f1f30, GREEN = 0x2f6a3c, NAVY = 0x27438f, SKY = 0x9db4e2, PLUM = 0x68274a, COPPER = 0xcc642d, BRONZE = 0xbf7f30;
const STEEL = 0xb0bbcd, IRON = 0x6b758a, BLUE = 0x2459c4, BLACK = 0x322f3a, GOLD = 0xe8a92f, ORANGE = 0xc9531f, INSIDE = 0x1d151a, WOOD = 0x8d5a33, WHITE = 0xffffff;
const HUNT_HIDE = 0x7a4526, HUNT_DARK = 0x3f2618, HUNT_LEAF = 0x3f8a55; // the Hunter's set
const BLUE_GEM = 0x3f8cff, GREEN_GEM = 0x27c274, AMBER = 0xffa628, VIOLET = 0xb06bff;

const mix = new THREE.Color();
const PLATE = 0x97a2b6, SILVER = 0xc6cedb;
/** What `cut` paints as metal. */
const METALS = new Set([STEEL, IRON, GOLD, COPPER, BRONZE, PLATE, SILVER, 0x565f74, 0x656f85]);
const shade = (c: number, k: number) => mix.set(c).multiplyScalar(k).getHex();
const tint = (c: number, k: number) => mix.set(c).lerp(new THREE.Color(WHITE), k).getHex();
/** Cut like paper: the faces turned to the light bright, those turned away dark. */
const cut = (c: number, deep = 0.62): Paint => {
  if (c === INSIDE) return c;
  if (METALS.has(c)) {
    // Hammered: each face its own tone, bright beside dark.
    const faces = [shade(c, 0.48), shade(c, 0.7), shade(c, 0.9), tint(c, 0.06), tint(c, 0.24)];
    return (_, n) => {
      const l = n.x * -0.55 + n.y * 0.6 + n.z * 0.5;
      return faces[l > 0.86 ? 4 : l > 0.58 ? 3 : l > 0.2 ? 2 : l > -0.25 ? 1 : 0];
    };
  }
  const tones = [shade(c, deep * 0.86), shade(c, 0.88), shade(c, 1.1)];
  return (_, n) => tones[n.x * 0.45 + n.y * 0.7 + n.z * 0.35 > 0.42 ? 2 : n.x * 0.45 + n.y * 0.7 + n.z * 0.35 > -0.35 ? 1 : 0];
};

// ── Shapes ──────────────────────────────────────────────────────────────────────────────────────

/** A strap round the y axis, from `y0` to `y1`. */
function strap(r: number, y0: number, y1: number, thick: number, squash = 1, r1 = r, sides = 18): THREE.BufferGeometry {
  const p = (x: number, y: number) => new THREE.Vector2(x, y);
  return new THREE.LatheGeometry([p(r + thick, y0), p(r1 + thick, y1), p(r1, y1), p(r, y0), p(r + thick, y0)], sides).scale(1, 1, squash);
}

/** A length of cloth hung round the y axis: see `Kit.cloth`. */
interface Cloth {
  /** Where it hangs from: height and radius; how far out its hem stands. */
  top: readonly [y: number, r: number];
  wide: number;
  /** Its two edges (rad, 0 in front, going round the back), at the top and at the hem. */
  from: readonly [top: number, hem: number];
  to: readonly [top: number, hem: number];
  /** The hem's height at each point along it (0 … 1), evenly spread. */
  hem: readonly number[];
  pleats?: number;
  deep?: number;
  squash?: number;
  color: number;
  lining: number;
  /** Piping along the hem and both edges. */
  trim?: number;
}

/** A flat outline cut out of a plate `depth` thick, facing +z. */
function plate(points: readonly (readonly [number, number])[], depth: number, z = 0, bevel = 0): THREE.BufferGeometry {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 1 }).translate(0, 0, z - depth / 2);
}

/** A blade in the x–y plane: at each height its left and right edge; a ridge runs up the middle, down to nothing at the point. */
function blade(points: readonly (readonly [y: number, left: number, right: number])[], thick = 0.03): THREE.BufferGeometry {
  const tip = points.length - 1;
  const pos = points.flatMap(([y, l, r], i) => {
    const [mid, half, deep] = i === tip ? [(l + r) / 2, 0.002, 0.002] : [(l + r) / 2, (r - l) / 2, thick];
    return [mid - half, y, 0, mid, y, deep, mid + half, y, 0, mid, y, -deep];
  });
  const idx: number[] = [];
  for (let i = 0; i < points.length - 1; i++)
    for (let j = 0; j < 4; j++) {
      const [a, b] = [i * 4 + j, i * 4 + ((j + 1) % 4)];
      idx.push(a, b, a + 4, b, b + 4, a + 4);
    }
  idx.push(tip * 4, tip * 4 + 1, tip * 4 + 3, tip * 4 + 1, tip * 4 + 2, tip * 4 + 3);
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.userData.quads = true;
  return geo;
}
/** Ground steel: one side of the ridge bright, the other in shadow. */
const ground = (c: number): Paint => (_, n) => (n.x * n.z < 0 || (Math.abs(n.z) < 0.1 && n.x < 0) ? tint(c, 0.4) : shade(c, 0.62));

/** Pushes the front of a closed hood back behind the face, below the brow. */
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
    if (face) openFace(geo);
    this.s.put(glow ? 'glow' : 'body', geo.applyMatrix4(this.at), typeof paint === 'number' && flat && !glow ? cut(paint) : paint, { ink, flat });
    return this;
  }

  /**
   * A curved plate standing off a round body (`rx`, `rz`): rows [height, from, to (rad, 0 in front), off it, how much its middle
   * hangs], upwards. `side` −1 mirrors it; `rim` edges it in another colour.
   */
  arc(rows: readonly (readonly [y: number, from: number, to: number, off?: number, dip?: number])[], rx: number, rz: number, color: number, { cols = 4, side = 1, rim, edge = 0.03, thick = 0.035, ink = true }: { cols?: number; side?: number; rim?: number; edge?: number; thick?: number; ink?: boolean } = {}): this {
    const build = (inset: number, up: number) => {
      const grid = (deep: number) =>
        rows.map(([y, from, to, off = 0, dip = 0], r) => {
          const line = Array.from({ length: cols + 1 }, (_, c): V => {
            const u = c / cols;
            const a = side * (from + inset / rx + (to - from - (2 * inset) / rx) * u);
            const h = y + (r === 0 ? inset : r === rows.length - 1 ? -inset : 0) - dip * (1 - Math.abs(2 * u - 1));
            return [Math.sin(a) * (rx + off + up - deep), h, Math.cos(a) * (rz + off + up - deep)];
          });
          return side < 0 ? line.reverse() : line;
        });
      return slab(grid(0), grid(thick));
    };
    if (rim === undefined) return this.put(build(0, 0), color, { ink });
    return this.put(build(0, 0), rim, { ink }).put(build(edge, 0.014), color, { ink: false });
  }

  /** Cloth in sharp pleats, lined, with a hem of any cut. */
  cloth({ top: [y0, r0], wide, from, to, hem, pleats = 9, deep = 0.1, squash = 0.72, color, lining, trim }: Cloth): this {
    const cols = pleats * 2;
    const rows = 4;
    const low = (u: number) => {
      const x = u * (hem.length - 1);
      const i = Math.min(hem.length - 2, Math.floor(x));
      return hem[i] + (hem[i + 1] - hem[i]) * (x - i);
    };
    const grid = (out: number) =>
      Array.from({ length: rows + 1 }, (_, i) =>
        Array.from({ length: cols + 1 }, (_, j): V => {
          const [t, u] = [i / rows, j / cols];
          const [a, b] = [from[0] + (from[1] - from[0]) * t, to[0] + (to[1] - to[0]) * t];
          const r = (r0 + (wide - r0) * t ** 0.75) * (1 + (j % 2 ? -deep : deep) * t) + out;
          const x = a + (b - a) * u;
          return [Math.sin(x) * r, y0 + (low(u) - y0) * t, Math.cos(x) * r * squash];
        }),
      );
    const [outside, inside] = [grid(0), grid(-0.022)];
    const [face, back] = [cut(color, 0.7), cut(lining, 0.7)].map((p) => (typeof p === 'number' ? () => p : p));
    // (Its rows go down, the plate's go up.)
    this.put(slab(outside.slice().reverse(), inside.slice().reverse()), (p, n) => (n.x * p.x + n.z * p.z < -0.02 ? back(p, n) : face(p, n)));
    if (trim) {
      const edge = [...outside.map((row) => row[0]), ...outside[rows].slice(1), ...outside.slice(0, rows).reverse().map((row) => row[cols])];
      for (let i = 0; i < edge.length - 1; i++) this.put(drum(edge[i], edge[i + 1], 0.02, 0.02, 4), trim, { ink: false });
    }
    return this;
  }

  /** A band over a dome from front to back (`from`, `to`: rad up from the front), `w` wide, `off` above it. */
  crest(color: number, ry: number, rz: number, y: number, w: number, off: number, from: number, to: number): this {
    const grid = (d: number) =>
      Array.from({ length: 8 }, (_, i) => {
        const a = from + ((to - from) * i) / 7;
        return [-1, 0, 1].map((x): V => [(x * w) / 2, y + Math.sin(a) * (ry * 1.1 + d - (x ? w * w * 0.4 : 0)), Math.cos(a) * (rz + d - (x ? w * w * 0.4 : 0))]);
      });
    return this.put(slab(grid(off), grid(-0.06)), color);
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
  long: [[0, 0, 0, 0.055], [-0.03, 0.35, 0, 0.062], [-0.15, 0.68, 0, 0.048], [-0.36, 0.95, 0, 0.024]],
  recurve: [[-0.06, 0, 0, 0.05], [0.05, 0.24, 0, 0.078], [-0.02, 0.56, 0, 0.062], [-0.3, 0.84, 0, 0.04], [-0.32, 1.0, 0, 0.028], [-0.22, 1.08, 0, 0.012]],
  angular: [[-0.03, 0, 0, 0.055], [0.08, 0.27, 0, 0.1], [0.02, 0.6, 0, 0.085], [-0.3, 0.9, 0, 0.048], [-0.32, 1.02, 0, 0.022]],
};
type BowShape = 'long' | 'recurve' | 'angular';
/** Where the string is tied. */
const nock = (shape: BowShape) => LIMBS[shape].slice(shape === 'long' ? -1 : -2)[0];
/** `tip`: horn or metal over its ends; `wrapped`: cord there instead; `collar`: metal at both ends of the grip; `blades`: a metal leaf over each limb, by the grip. */
const bow = (wood: number, grip: number, tip: number, shape: BowShape, { wrapped = false, collar = 0, blades = 0, gem = 0 } = {}): Build => (k) => {
  const pts = LIMBS[shape];
  const end = nock(shape);
  for (const side of [1, -1]) {
    const p = pts.map(([x, y, z, r]) => [x, y * side, z, r, r * 0.62] as LimbPoint);
    k.put(limb(p, { radial: 6, steps: shape === 'angular' ? 1 : 3, round: 0.6 }), wood);
    const near = pts[pts.length - (shape === 'long' ? 2 : 3)];
    // From the last bend out to the end, over the wood.
    const on = (t: number, r: number): LimbPoint => [near[0] + (end[0] - near[0]) * t, (near[1] + (end[1] - near[1]) * t) * side, 0, r, r * 0.8];
    if (wrapped) for (let i = 0; i < 3; i++) k.put(limb([on(0.36 + i * 0.17, 0.09 - i * 0.011), on(0.49 + i * 0.17, 0.084 - i * 0.011)], { radial: 6, round: 0.2 }), i % 2 ? shade(grip, 0.82) : grip);
    if (shape === 'long') k.put(limb([on(0.74, 0.045), on(1, 0.036), [end[0] - 0.05, (end[1] + 0.07) * side, 0, 0.008]], { radial: 6, round: 0.2 }), tip);
    else if (shape === 'angular') k.put(limb([[end[0] + 0.02, (end[1] - 0.1) * side, 0, 0.055, 0.045], [end[0], end[1] * side, 0, 0.045, 0.04], [end[0] + 0.03, (end[1] + 0.13) * side, 0, 0.008]], { radial: 5, round: 0.2, steps: 1 }), tip);
    else k.put(limb([[end[0] + 0.005, (end[1] - 0.13) * side, 0, 0.048, 0.042], [end[0], end[1] * side, 0, 0.044, 0.04], [end[0] + 0.12, (end[1] + 0.12) * side, 0, 0.007]], { radial: 5, round: 0.2 }), tip);
    if (collar) k.put(limb([[pts[0][0] + 0.012, 0.14 * side, 0, 0.082, 0.076], [pts[0][0] + 0.035, 0.2 * side, 0, 0.092, 0.08]], { radial: 6, round: 0.15 }), collar);
    if (blades) {
      const leaf = [[-0.07, 0.12], [0.02, 0.16], [0.15, 0.17], [0.13, 0.27], [0.1, 0.36], [0.07, 0.5], [0.0, 0.34]] as const;
      k.put(plate(leaf.map(([x, y]) => [x, y * side] as [number, number]), 0.13, 0, 0.012), blades);
    }
  }
  const g = pts[0][0];
  // The grip, bound round.
  for (let i = -3; i <= 3; i++) k.put(drum([g - 0.003, i * 0.044 - 0.024, 0], [g + 0.003, i * 0.044 + 0.024, 0], i % 2 ? 0.068 : 0.074, i % 2 ? 0.074 : 0.068, 8), i % 2 ? grip : shade(grip, 0.8), { ink: Math.abs(i) === 3 || i === 0 });
  if (!k.worn) k.put(drum([end[0], -end[1], 0], [end[0], end[1], 0], 0.011, 0.011, 4), 0xefe8da, { ink: false });
  if (gem) {
    k.put(plate([[g - 0.075, 0], [g, 0.13], [g + 0.075, 0], [g, -0.13]], 0.17, 0, 0.01), blades || STEEL);
    for (const z of [-1, 1]) k.gem([g, 0, z * 0.095], [0.045, 0.085, 0.03], gem);
  }
};

// ── Helmets ─────────────────────────────────────────────────────────────────────────────────────

const dome = (r: number, squash = 1, y = 0, sides = 12) => new THREE.SphereGeometry(r, sides, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, squash, 1.08).translate(0, y, 0);
/** A brim: flat ring from `r0` to `r1`, its edge higher by `up`, its sides (x) by `wave`. */
const brim = (r0: number, r1: number, y: number, up: number, color: number, k: Kit, wave = 0, sides = 16) => {
  const geo = new THREE.LatheGeometry([[r0, y], [(r0 + r1) / 2, y + up * 0.4], [r1, y + up], [r1, y + up + 0.035], [(r0 + r1) / 2, y + up * 0.4 + 0.045], [r0, y + 0.06]].map(([x, h]) => new THREE.Vector2(x, h)), sides);
  const p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + wave * (p.getX(i) / r1) ** 2);
  return k.put(geo, color);
};
/** A hood: pointed, folded round an angular opening, with a cowl over the shoulders. */
const hood = (cloth: number, edge: number, clasp: number, scarf = 0): Build => (k) => {
  // The cowl: two layers, their hems in shallow points.
  for (const [y0, r0, y1, r1] of [[-0.2, 0.3, -0.52, 0.56], [-0.1, 0.33, -0.34, 0.46]] as const) {
    k.cloth({ top: [y0, r0], wide: r1, from: [0.02, 0.1], to: [Math.PI * 2 - 0.02, Math.PI * 2 - 0.1], hem: Array.from({ length: 13 }, (_, n) => y1 + (n % 2 ? 0.07 : 0)), pleats: 12, deep: 0.05, squash: 0.85, color: cloth, lining: shade(cloth, 0.5) });
  }
  k.put(limb([[0, -0.2, 0.0, 0.35, 0.33], [0, 0.08, -0.03, 0.4, 0.42], [0, 0.32, -0.08, 0.31, 0.36], [0, 0.47, -0.18, 0.13, 0.15], [0.03, 0.46, -0.38, 0.06, 0.07], [0.05, 0.36, -0.47, 0.01, 0.01]], { radial: 8, steps: 1 }), cloth, { face: true });
  k.put(ball([0, 0.05, 0.2], [0.25, 0.34, 0.17], [-0.12, 0, 0], 12), INSIDE, { ink: false, flat: false });
  // The hood's sides, from the opening back to the crown: no gap to see hair through.
  const side = (out: number) =>
    ([[-0.08, 0.35, 0.4, 0.04], [0.27, 0.3, 0.38, 0.04]] as const).map(([z, w, h, y]) =>
      Array.from({ length: 7 }, (_, i): V => [Math.cos(Math.PI / 2 + (i * Math.PI) / 3) * (w + out), y + Math.sin(Math.PI / 2 + (i * Math.PI) / 3) * (h + out), z]),
    );
  k.put(slab(side(0), side(-0.03)), cloth, { ink: false });
  // Six-sided, a corner on top.
  k.put(new THREE.TorusGeometry(0.3, 0.05, 4, 6).rotateZ(Math.PI / 6).scale(0.94, 1.22, 1.3).rotateX(-0.16).translate(0, 0.05, 0.27), edge);
  if (!scarf) return void k.put(ball([0, -0.31, 0.38], 0.055, [0, 0, 0], 8), clasp);
  if (!k.worn) k.put(plate([[-0.12, -0.24], [0.06, -0.26], [0.02, -0.66], [-0.2, -0.5]], 0.03, 0.44), scarf);
  for (const y of [-0.28, -0.37]) k.put(block([0.13, y, 0.42], [0.15, 0.055, 0.05], [0, 0.3, -0.12]), clasp);
};
/** A feather of length 1, upright. */
const FEATHER = [[0, 0], [0.05, 0.18], [0.075, 0.6], [0.045, 0.85], [0, 1], [-0.05, 0.72], [-0.055, 0.2]] as const;
/** A war helm's body: skull, neck guard, brow and cheeks. */
const helm = (k: Kit, metal: number, rim: number) => {
  k.put(dome(0.4, 1.2, 0.0, 10), metal).arc([[-0.32, 1.15, 5.13, 0.05], [-0.14, 1.15, 5.13, 0.02], [0.03, 1.15, 5.13]], 0.4, 0.42, metal, { cols: 9 });
  k.put(ball([0, -0.1, 0.12], [0.3, 0.24, 0.26], [0, 0, 0], 10), INSIDE, { ink: false, flat: false });
  k.arc([[0.0, -1.25, 1.25, 0.045, -0.03], [0.13, -1.25, 1.25, 0.035, -0.08]], 0.4, 0.42, metal, { cols: 6, rim });
  for (const x of [-1, 1]) k.arc([[-0.42, 0.62, 0.8, 0.02], [-0.2, 0.7, 1.15, 0.035], [0.05, 0.82, 1.25, 0.04]], 0.4, 0.42, metal, { side: x, rim, edge: 0.024 });
};
const HELMETS: Build[] = [
  (k) => {
    // Slouching to one side.
    k.put(limb([[0, 0.02, 0, 0.42, 0.42], [0.01, 0.22, -0.05, 0.44, 0.45], [0.06, 0.38, -0.12, 0.36, 0.37], [0.25, 0.36, -0.17, 0.17, 0.2], [0.38, 0.2, -0.16, 0.06]], { radial: 9, steps: 1, round: 0.3 }), BROWN);
    k.put(ball([0, 0.07, -0.04], [0.36, 0.17, 0.38], [0, 0, 0], 9), shade(BROWN, 0.8), { ink: false });
    k.put(strap(0.375, -0.13, 0.1, 0.1, 0.96, 0.37, 12), 0x8d5532);
  },
  hood(GREEN, 0x24512e, GOLD),
  (k) => {
    // Six faces to a point, over a wide sloping brim.
    brim(0.36, 0.64, 0.0, -0.17, PLATE, k).put(limb([[0, 0, 0, 0.4, 0.42], [0, 0.22, 0, 0.36, 0.38], [0, 0.41, 0, 0.21, 0.23], [0, 0.51, 0, 0.03, 0.03]], { radial: 6, steps: 1, round: 0.2 }), PLATE).put(strap(0.39, -0.02, 0.06, 0.03, 1.05, 0.385, 14), IRON).put(ball([0, -0.03, 0], [0.34, 0.04, 0.36]), INSIDE, { ink: false });
    k.studs(Array.from({ length: 8 }, (_, i) => [Math.sin(i * 0.785 + 0.39) * 0.425, 0.02, Math.cos(i * 0.785 + 0.39) * 0.445] as V), 0.032, 0xe2e8f2);
  },
  (k) => {
    // The brim rolled up at the sides, the crown pinched in front.
    brim(0.3, 0.66, -0.05, 0.0, CRIMSON, k, 0.13);
    k.put(limb([[0, 0, 0, 0.34, 0.31], [0, 0.2, -0.01, 0.3, 0.27], [0, 0.38, -0.02, 0.23, 0.26]], { radial: 9, steps: 1, round: 0.18 }), CRIMSON);
    k.put(limb([[0, 0.37, 0.2, 0.05, 0.03], [0, 0.4, 0.0, 0.1, 0.03], [0, 0.37, -0.2, 0.05, 0.03]], { radial: 6, steps: 1 }), shade(CRIMSON, 0.55), { ink: false });
    k.put(strap(0.325, 0.0, 0.11, 0.03, 0.93, 0.31, 14), 0x9a5a2a).buckle([0, 0.055, 0.335], 0.13, 0.13, GOLD, 0.03);
  },
  (k) => {
    brim(0.27, 0.66, -0.06, -0.08, NAVY, k, 0.07, 11);
    k.put(limb([[0, -0.06, 0, 0.33], [0, 0.2, 0, 0.25], [0.0, 0.46, -0.03, 0.16], [0.05, 0.68, -0.05, 0.1], [0.22, 0.75, -0.05, 0.075], [0.36, 0.6, -0.04, 0.045], [0.41, 0.46, -0.03, 0.008]], { radial: 7, steps: 1, round: 0.2 }), NAVY);
    k.put(strap(0.32, -0.04, 0.1, 0.03, 1, 0.285, 12), STEEL);
  },
  (k) => {
    k.put(dome(0.38, 1.05, -0.02), 0x9a5a2e);
    k.crest(CREAM, 0.4, 0.42, -0.02, 0.36, 0.02, 0.25, 2.5);
    for (const x of [-1, 1]) {
      k.put(limb([[x * 0.35, 0.02, 0, 0.09, 0.19], [x * 0.38, -0.2, 0.04, 0.07, 0.16], [x * 0.34, -0.38, 0.1, 0.035, 0.07]], { radial: 7, steps: 1 }), 0x9a5a2e).put(ball([x * 0.42, -0.06, -0.02], [0.07, 0.15, 0.15], [0, 0, 0], 8), CREAM);
      k.put(limb([[x * 0.34, -0.36, 0.11, 0.03, 0.015], [x * 0.33, -0.56, 0.12, 0.03, 0.015]], { radial: 4 }), DARK_BROWN).buckle([x * 0.335, -0.44, 0.14], 0.07, 0.07, GOLD, 0.02);
      // Pushed up on the brow; dark glass, or they'd look like eyes.
      k.put(drum([x * 0.16, 0.24, 0.28], [x * 0.17, 0.3, 0.4], 0.125, 0.135, 10), GOLD).put(drum([x * 0.17, 0.295, 0.39], [x * 0.172, 0.306, 0.412], 0.1, 0.1, 10), 0x2b3138, { ink: false });
      k.put(block([x * 0.145, 0.345, 0.424], [0.06, 0.02, 0.01], [-0.45, 0, 0.5]), 0x9fb4c2, { ink: false });
    }
    k.put(strap(0.385, 0.0, 0.1, 0.03, 1.06, 0.375), DARK_BROWN).put(ball([0, -0.04, 0], [0.35, 0.05, 0.36]), INSIDE, { ink: false });
  },
  hood(PLUM, CREAM, GOLD, CREAM),
  (k) => {
    k.put(dome(0.4, 1.28, 0.0, 9), PLATE);
    k.arc([[-0.3, 1.15, 5.13], [0.03, 1.15, 5.13]], 0.4, 0.42, PLATE, { cols: 9 }).crest(BLUE, 0.462, 0.43, 0, 0.19, 0.035, 0.2, 2.9);
    k.put(ball([0, -0.1, 0.12], [0.3, 0.24, 0.26], [0, 0, 0], 10), INSIDE, { ink: false, flat: false });
    // The brow comes to a point; the cheeks reach down to the jaw.
    k.arc([[0.0, -1.2, 1.2, 0.045, -0.04], [0.15, -1.2, 1.2, 0.035, -0.14]], 0.4, 0.42, STEEL, { cols: 6, rim: 0xe2e8f2 });
    for (const x of [-1, 1]) {
      k.arc([[-0.52, 0.5, 0.58, 0.01], [-0.36, 0.52, 0.92, 0.03], [-0.1, 0.78, 1.25, 0.04], [0.05, 0.84, 1.25, 0.04]], 0.4, 0.42, STEEL, { side: x, rim: 0xe2e8f2, edge: 0.026 });
      k.put(drum([x * 0.4, 0.06, 0], [x * 0.47, 0.06, 0], 0.06, 0.05, 8), IRON);
    }
    for (const [i, y] of [-0.36, -0.44, -0.52].entries()) k.arc([[y, 1.35, 4.93, 0.06 + i * 0.05], [y + 0.11, 1.35, 4.93, 0.02 + i * 0.05]], 0.37, 0.39, i % 2 ? IRON : STEEL, { cols: 7 });
  },
  (k) => {
    // Three points: one tall over the stone, one at each temple.
    k.put(strap(0.42, -0.05, 0.05, 0.035, 0.85, 0.425, 16), GOLD);
    for (const x of [-1, 1]) k.put(spike([x * 0.43, -0.03, 0.13], [x * 0.47, 0.34, 0.1], 0.085, [x * 0.045, 0, 0], 0.55), GOLD);
    k.put(plate([[0, -0.2], [0.15, 0.04], [0.05, 0.2], [0, 0.44], [-0.05, 0.2], [-0.15, 0.04]], 0.06, 0.39, 0.012), GOLD).gem([0, 0.03, 0.43], [0.078, 0.14, 0.045], BLUE_GEM);
  },
  (k) => {
    k.put(dome(0.4, 1.12, 0.0), BLACK).arc([[-0.3, 1.1, 5.18], [0.03, 1.1, 5.18]], 0.4, 0.42, BLACK, { cols: 9 });
    k.crest(GOLD, 0.4, 0.43, 0, 0.09, 0.06, 0.1, 2.9).put(spike([0, 0.38, 0.22], [0, 0.6, 0.06], 0.07, [0, 0.02, 0.02], 0.6), GOLD);
    k.arc([[0.03, -1.2, 1.2, 0.035, -0.02], [0.15, -1.2, 1.2, 0.03, -0.08]], 0.4, 0.42, BLACK, { cols: 7, rim: GOLD });
    if (k.worn) for (const x of [-1, 1]) k.arc([[-0.42, 0.62, 0.95, 0.03], [-0.26, 0.55, 1.15, 0.03], [0.03, 0.82, 1.2, 0.03]], 0.4, 0.42, BLACK, { side: x, rim: GOLD });
    else {
      // The visor, with its slit.
      k.put(ball([0, -0.06, 0.1], [0.34, 0.26, 0.3], [0, 0, 0], 10), INSIDE, { ink: false, flat: false });
      for (const x of [-1, 1]) k.arc([[-0.46, 0, 0.62, 0.05, 0.05], [-0.3, 0.02, 0.95, 0.06], [-0.05, 0.05, 1.15, 0.05, 0.05]], 0.4, 0.42, BLACK, { side: x, rim: GOLD });
      k.arc([[-0.3, -0.05, 0.05, 0.085], [0.05, -0.05, 0.05, 0.085]], 0.4, 0.42, GOLD);
    }
    for (const x of [-1, 1]) k.put(drum([x * 0.38, 0.05, 0], [x * 0.48, 0.05, 0], 0.1, 0.085, 10), GOLD).put(drum([x * 0.47, 0.05, 0], [x * 0.5, 0.05, 0], 0.045, 0.04, 8), BLACK, { ink: false });
    for (const [i, y] of [-0.42, -0.54].entries()) k.arc([[y, k.worn ? 1.2 : -Math.PI, k.worn ? 5.08 : Math.PI, 0.1 + i * 0.07, k.worn ? 0 : 0.04], [y + 0.15, k.worn ? 1.2 : -Math.PI, k.worn ? 5.08 : Math.PI, 0.02 + i * 0.07, k.worn ? 0 : 0.04]], 0.37, 0.39, BLACK, { cols: 12, rim: GOLD });
  },
  (k) => {
    // Copper bands lapping up to a point, and a curtain of little plates round the neck.
    const [light, dark] = [0xe58a4c, 0x7a3517];
    k.put(dome(0.39, 1.2, 0.0, 9), dark).put(ball([0, -0.1, 0.1], [0.3, 0.24, 0.26], [0, 0, 0], 10), INSIDE, { ink: false, flat: false });
    for (const [i, [y0, y1, r0, r1]] of ([[0.1, 0.24, 0.415, 0.385], [0.21, 0.35, 0.39, 0.315], [0.32, 0.45, 0.325, 0.19]] as const).entries()) k.put(strap(r0, y0, y1, 0.03, 1.05, r1, 12), i % 2 ? light : COPPER);
    k.put(drum([0, 0.42, 0], [0, 0.5, 0], 0.13, 0.05, 8), GOLD).put(spike([0, 0.48, 0], [0, 0.76, 0], 0.05), GOLD);
    k.arc([[0.0, -1.25, 1.25, 0.05, -0.02], [0.14, -1.25, 1.25, 0.045, -0.1]], 0.4, 0.42, COPPER, { cols: 6, rim: GOLD });
    for (let r = 2; r >= 0; r--)
      for (let i = 0; i < 9; i++) {
        const a = 1.12 + i * 0.45;
        k.arc([[-0.16 - r * 0.15, a + 0.05, a + 0.4, 0.035 + r * 0.03], [-0.12 - r * 0.15, a, a + 0.45, 0.035 + r * 0.03], [0.04 - r * 0.15, a, a + 0.45, 0.02 + r * 0.02]], 0.4, 0.42, (i + r) % 2 ? COPPER : light, { cols: 1 });
      }
    for (const x of [-1, 1]) k.put(drum([x * 0.4, 0.05, 0.14], [x * 0.475, 0.05, 0.15], 0.06, 0.05, 8), GOLD);
  },
  // One of a kind: no set goes with these.
  (k) => {
    // A raven of black steel: its beak over the brow, its feathers laid back.
    const [black, edge] = [0x3a3844, 0x7b8598];
    helm(k, black, edge);
    k.put(limb([[0, 0.3, 0.3, 0.17, 0.11], [0, 0.27, 0.5, 0.1, 0.085], [0, 0.17, 0.66, 0.045, 0.045], [0, 0.05, 0.71, 0.006]], { radial: 6, steps: 1, round: 0.2 }), 0x565f74);
    for (const x of [-1, 1]) for (const [i, [y, long, tilt]] of ([[0.0, 0.42, 1.5], [0.11, 0.54, 1.2], [0.22, 0.56, 0.95], [0.32, 0.46, 0.7]] as const).entries()) k.place([x * (0.43 - i * 0.03), y, 0.1], [-tilt, Math.PI / 2, 0]).put(plate(FEATHER.map(([a, h]) => [a, h * long] as const), 0.03), i % 2 ? 0x4b4959 : 0x2b2933);
    k.place();
  },
  (k) => {
    // Old iron and bronze, and a stag's antlers.
    helm(k, 0x656f85, BRONZE);
    k.crest(BRONZE, 0.45, 0.43, 0, 0.09, 0.035, 0.25, 2.9);
    for (const x of [-1, 1]) {
      k.put(drum([x * 0.28, 0.24, 0.04], [x * 0.35, 0.36, 0.03], 0.09, 0.07, 8), BRONZE);
      k.put(limb([[x * 0.32, 0.3, 0.04, 0.058], [x * 0.52, 0.5, 0.0, 0.052], [x * 0.6, 0.74, -0.04, 0.042], [x * 0.5, 1.02, -0.06, 0.01]], { radial: 6 }), 0xb99a6c);
      for (const [x0, y0, x1, y1, r] of [[0.46, 0.44, 0.66, 0.5, 0.036], [0.57, 0.62, 0.8, 0.74, 0.036], [0.6, 0.76, 0.74, 0.96, 0.03]]) k.put(limb([[x * x0, y0, 0, r], [x * (x0 + x1) * 0.52, (y0 + y1) / 2 - 0.02, 0.03, r * 0.85], [x * x1, y1 + 0.06, 0.03, 0.008]], { radial: 5 }), 0xb99a6c);
    }
  },
  (k) => {
    // A ram's horns, curled back round the ears.
    helm(k, 0x565f74, IRON);
    k.arc([[0.13, -1.3, 1.3, 0.05], [0.2, -1.3, 1.3, 0.045]], 0.4, 0.42, 0x4a2f22, { cols: 7 });
    k.studs([-1, -0.5, 0, 0.5, 1].map((a) => [Math.sin(a) * 0.455, 0.165, Math.cos(a) * 0.475] as V), 0.028, BRONZE);
    for (const x of [-1, 1]) {
      const at = (t: number): V => { const [a, r] = [1.35 + t * 5.0, 0.25 * (1 - t * 0.5)]; return [x * (0.4 + t * 0.2), 0.12 + Math.sin(a) * r, -0.03 + Math.cos(a) * r * 1.05]; };
      k.put(limb([[x * 0.24, 0.27, 0.05, 0.1], ...Array.from({ length: 13 }, (_, i) => [...at(i / 12), 0.105 * (1 - i / 12) + 0.012] as LimbPoint)], { radial: 7, steps: 1 }), 0xc9b283);
      for (let i = 1; i < 9; i++) { const [p, q] = [at(i / 12 - 0.012), at(i / 12 + 0.012)]; k.put(drum(p, q, 0.105 * (1 - i / 12) + 0.026, 0.105 * (1 - i / 12) + 0.026, 7), 0x8f7a52, { ink: false }); }
    }
  },
  (k) => {
    // Steel edged with gold, a wing at each temple.
    helm(k, STEEL, GOLD);
    k.crest(GOLD, 0.45, 0.43, 0, 0.07, 0.04, 0.2, 2.9);
    for (const x of [-1, 1]) {
      for (const [i, [long, tilt]] of ([[0.44, 1.25], [0.6, 0.95], [0.72, 0.66], [0.78, 0.38]] as const).entries()) k.place([x * (0.45 + i * 0.012), 0.06 + i * 0.03, -0.02 + i * 0.03], [-tilt, Math.PI / 2, 0]).put(plate(FEATHER.map(([a, h]) => [a * 1.15, h * long] as const), 0.03), i % 2 ? 0xdfe4ee : 0xf4f2ec);
      k.place().put(drum([x * 0.4, 0.08, 0.02], [x * 0.5, 0.08, 0.02], 0.11, 0.09, 8), GOLD);
    }
  },
  // The Hunter’s set.
  (k) => {
    k.put(strap(0.42, -0.035, 0.035, 0.035, 0.95, 0.42, 18), SILVER);
    for (const y of [-0.05, 0.035]) k.put(strap(0.422, y, y + 0.015, 0.042, 0.95, 0.422, 18), IRON, { ink: false });
    k.put(plate([[0, -0.17], [0.1, 0.0], [0.045, 0.08], [0, 0.3], [-0.045, 0.08], [-0.1, 0.0]], 0.055, 0.44, 0.01), SILVER).gem([0, 0.02, 0.48], [0.048, 0.095, 0.035], GREEN_GEM);
    for (const x of [-1, 1]) for (const [a, size, turn] of [[0.42, 0.24, 1.15], [0.78, 0.22, 1.0], [1.15, 0.18, 0.85]]) k.place([Math.sin(a) * 0.45 * x, 0.02, Math.cos(a) * 0.43], [0, a * x, -x * turn]).put(plate([[0, 0], [0.055, 0.35], [0.04, 0.7], [0, 1], [-0.04, 0.7], [-0.055, 0.35]].map(([p, q]) => [p, q * size] as const), 0.028), a === 0.78 ? 0x9aa6b8 : SILVER);
    k.place();
  },
];

// ── Armor ───────────────────────────────────────────────────────────────────────────────────────

/** Where his joints rest (mm), and the size and middle of the whole for the ground: see plates.ts. */
const armor = (a: Cuirass): Build => (k) => {
  const joint = (x: number, y: number, z = 0) =>
    cutter([x, y - 1225, z], (geo, color, ink) => k.put(geo.scale(0.00143, 0.00143, 0.00143), color, { ink }));
  const [chest, waist] = [joint(0, 1320), joint(0, 1100)];
  a.body(chest, waist);
  // In front they stand off his thighs; with nobody in it, they hang.
  const front = joint(0, 980, 100);
  const hang: Cutter = { ...front, panel: (color, points, depth, line) => front.panel(color, points.map(([x, y, z]) => [x, y, z - Math.max(0, 34 - y) * 0.2]), depth, line) };
  for (const s of [-1, 1]) {
    const sleeve = joint(s * 250, 1490);
    if (a.shoulder) a.shoulder(sleeve, s);
    else if (a.sleeves) capSleeve(sleeve, s, a.sleeves);
    else k.put(ball([s * 0.335, 0.27, 0], [0.045, 0.115, 0.115], [0, 0, 0], 10), INSIDE, { ink: false }).put(new THREE.TorusGeometry(0.115, 0.022, 5, 12).rotateY(Math.PI / 2).translate(s * 0.355, 0.27, 0), a.cloth);
    a.hips?.(hang, joint(s * 170, 980), s);
  }
};
const ARMOR: Build[] = CUIRASSES.map(armor);
const pants = (l: Leggings): Build => (k) => {
  const joint = (x: number, y: number, z = 0) => cutter([x, y - 560, z], (geo, color, ink) => k.put(geo.scale(0.00143, 0.00143, 0.00143), color, { ink }));
  waistOf(joint(0, 960), l);
  // (A little further apart than he stands, so there are two legs to see.)
  for (const s of [-1, 1]) {
    thighOf(joint(s * 128, 920), l, s);
    kneeOf(joint(s * 150, 510, 30), l, s);
    hemOf(joint(s * 150, 510, 30), l, s);
  }
};
const PANTS: Build[] = LEGGINGS.map(pants);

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
  /** The rest is for the ground only. How far each edge stands from the front, at the top and at the hem (rad). */
  open?: readonly [top: number, hem: number];
  /** Thrown across the chest: no opening. */
  wrap?: boolean;
  /** How far down it reaches, along its hem. */
  cut?: readonly number[];
  /** A third, middle layer (reaching down this far). */
  tier?: number;
  fastening?: 'bow' | 'button' | 'chain' | 'buckles' | 'strap' | 'pin';
  /** A pointed panel down the front. */
  tabard?: boolean;
}
const TURN = Math.PI * 2;
const points = (n: number, long: number, short: number) => Array.from({ length: n * 2 + 1 }, (_, i) => (i % 2 ? long : short));
const cape = ({ cloth, lining, length = 1.05, wide = 0.5, mantle, hood: hooded, trim, clasp = GOLD, open = [0.16, 0.5], wrap, cut: hem = [length, length], tier, fastening = 'pin', tabard }: Cape): Build => (k) => {
  const down = (at: readonly number[]) => at.map((d) => 0.5 - d);
  const [a, b] = wrap ? [0.02, 0.02] : open;
  const layer = (color: number, inner: number, reach: readonly number[], out: number, r0: number, extra: Partial<Cloth> = {}) =>
    k.cloth({ top: [0.5, r0], wide: out, from: [a, b], to: [TURN - a, TURN - b], hem: down(reach), color, lining: inner, trim, ...extra });
  layer(cloth, lining, hem, wide, 0.17, { pleats: 11, deep: 0.13 });
  if (tier) layer(shade(cloth, 1.12), shade(cloth, 0.6), points(5, tier + 0.08, tier - 0.08), 0.2 + tier * 0.42, 0.185, { pleats: 10, deep: 0.08 });
  if (mantle) layer(mantle[0], shade(mantle[0], 0.55), mantle[2] ? points(6, mantle[1] + mantle[2], mantle[1] - mantle[2] / 2) : [mantle[1], mantle[1]], 0.21 + mantle[1] * 0.62, 0.2, { pleats: 12, deep: 0.05, from: [a, b * 0.7], to: [TURN - a, TURN - b * 0.7] });
  if (tabard) {
    const flat = [[-0.075, 0.42], [0.075, 0.42], [0.11, -0.28], [0, -0.44], [-0.11, -0.28]] as const;
    k.place([0, 0, 0.2], [-0.24, 0, 0]).put(plate(flat, 0.03), trim ?? cloth).put(plate(flat.map(([x, y]) => [x * 0.74, y * 0.95 - 0.004] as const), 0.04, 0.004), cloth, { ink: false }).place();
  }
  if (hooded) {
    // Its sides, from inside the crown out to the opening.
    const side = (out: number) =>
      ([[-0.06, 0.17, 0.14], [0.18, 0.16, 0.2]] as const).map(([z, w, h]) =>
        Array.from({ length: 7 }, (_, i): V => {
          const [x, y] = [Math.cos(Math.PI / 2 + (i * Math.PI) / 3) * (w + out), Math.sin(Math.PI / 2 + (i * Math.PI) / 3) * (h + out)];
          return [x, 0.62 + y, z - y * 0.12];
        }),
      );
    k.put(slab(side(0), side(-0.02)), cloth);
    k.put(limb([[0, 0.46, -0.03, 0.2, 0.17], [0, 0.62, -0.03, 0.225, 0.21], [0, 0.78, -0.08, 0.14, 0.15], [0, 0.84, -0.2, 0.02, 0.02]], { radial: 8, steps: 1 }), cloth).put(new THREE.TorusGeometry(0.165, 0.028, 4, 6).rotateZ(Math.PI / 6).scale(0.95, 1.2, 1).rotateX(-0.12).translate(0, 0.62, 0.18), shade(cloth, 0.75)).put(new THREE.CircleGeometry(0.17, 6).rotateZ(Math.PI / 6).scale(0.95, 1.2, 1).rotateX(-0.12).translate(0, 0.62, 0.185), INSIDE, { ink: false });
  } else {
    // The collar: turned up, open in front.
    const c = mantle?.[0] ?? cloth;
    k.arc([[0.45, 0.3, TURN - 0.3, 0.03], [0.6, 0.5, TURN - 0.5, 0.07]], 0.17, 0.13, shade(c, 0.9), { cols: 9, rim: trim });
  }
  const strapAt = (x: number, y: number, z: number, turn: number, w = 0.17) => k.place([x, y, z], [-0.3, 0, turn]).put(block([0, 0, 0], [w, 0.05, 0.03]), DARK_BROWN).buckle([-w * 0.18, 0, 0.022], 0.065, 0.065, GOLD, 0.016).place();
  if (fastening === 'button') k.put(drum([0.05, 0.42, 0.17], [0.055, 0.42, 0.215], 0.045, 0.036, 8), clasp);
  else if (fastening === 'bow') {
    for (const x of [-1, 1]) {
      k.put(hoop([x * 0.055, 0.39, 0.2], 0.042, 0.013, { turn: [Math.PI / 2, 0, x * 0.5], squash: 0.75 }), clasp, { ink: false });
      k.put(limb([[0, 0.4, 0.2, 0.013], [x * 0.03, 0.29, 0.25, 0.013], [x * 0.025, 0.16, 0.3, 0.013]], { radial: 4 }), clasp).put(ball([x * 0.025, 0.14, 0.305], 0.026, [0, 0, 0], 6), clasp);
    }
    k.put(ball([0, 0.4, 0.205], 0.028, [0, 0, 0], 6), clasp);
  } else if (fastening === 'chain') {
    for (const x of [-1, 1]) k.put(ball([x * 0.13, 0.43, 0.16], 0.045, [0, 0, 0], 8), clasp);
    for (let i = 0; i < 5; i++) {
      const t = (i - 2) / 2.6;
      k.put(hoop([t * 0.13, 0.375 + t * t * 0.05, 0.205], 0.024, 0.009, { turn: [i % 2 ? 0 : Math.PI / 2, 0, 0] }), clasp, { ink: false });
    }
  } else if (fastening === 'buckles') for (const y of [0.42, 0.33]) strapAt(0.02, y, 0.19 + (0.42 - y) * 0.35, -0.08);
  else if (fastening === 'strap') strapAt(-0.13, 0.47, 0.13, 0.55, 0.22);
  else {
    for (const x of [-1, 1]) k.put(ball([x * 0.07, 0.45, 0.165], [0.034, 0.034, 0.028], [0, 0, 0], 8), clasp);
    k.put(limb([[-0.07, 0.445, 0.17, 0.012], [0, 0.42, 0.19, 0.012], [0.07, 0.445, 0.17, 0.012]], { radial: 4 }), clasp);
  }
};
/** Also how each looks worn (player/archer.ts). */
export const CAPE_CUTS: Cape[] = [
  { cloth: BROWN, lining: DARK_BROWN, length: 0.62, wide: 0.62, clasp: TAN, cut: [0.4, 0.5, 0.48, 0.5, 0.4], open: [0.08, 0.22], fastening: 'bow' },
  { cloth: TAN, lining: 0x7a5530, clasp: GOLD, wide: 0.46, cut: [1.12, 1.02, 1.0, 1.02, 0.98], open: [0.02, 0.2], fastening: 'button' },
  { cloth: CRIMSON, lining: 0x5a1220, slant: 0.22, jag: 0.12, length: 0.95, wrap: true, wide: 0.5, cut: [0.78, 1.2, 0.95, 0.75, 0.55, 0.42, 0.62, 0.78], fastening: 'strap' },
  { cloth: CREAM, lining: 0x9aa6c8, trim: GOLD, wide: 0.48, open: [0.07, 0.42] },
  { cloth: GREEN, lining: 0x6d6a34, hood: true, mantle: [GREEN, 0.34, 0.06], jag: 0.1, cut: points(6, 1.12, 0.92), open: [0.05, 0.4], fastening: 'button' },
  { cloth: 0x4f79d8, lining: 0x28407c, length: 0.78, wide: 0.6, mantle: [NAVY, 0.5, 0], clasp: STEEL, cut: points(6, 0.82, 0.7), open: [0.4, 0.55], fastening: 'chain' },
  { cloth: PLUM, lining: 0x4a1a34, mantle: [CREAM, 0.26, 0.08], jag: 0.12, wrap: true, cut: [0.95, 1.18, 0.98, 1.05, 0.9, 1.0, 0.72, 0.95], fastening: 'buckles' },
  { cloth: ORANGE, lining: 0x7a2f12, mantle: [TAN, 0.32, 0], clasp: BROWN, cut: [1.1, 1.02, 0.98, 1.02, 1.1], open: [0.04, 0.3], wide: 0.46, fastening: 'buckles' },
  { cloth: SKY, lining: BLUE, mantle: [0xc3d4f8, 0.34, 0.07], jag: 0.16, clasp: STEEL, tier: 0.66, cut: points(5, 1.16, 0.96), open: [0.08, 0.42] },
  { cloth: BLACK, lining: 0xd9861e, trim: GOLD, mantle: [BLACK, 0.3, 0.07], jag: 0.1, gap: 0.6, tabard: true, cut: [1.16, 1.02, 1.1, 1.02, 1.1, 1.02, 1.16], open: [0.1, 0.62] },
  // One of a kind: no set goes with these.
  { cloth: 0x176f78, lining: 0x0d4048, trim: GOLD, mantle: [0x2f9a5a, 0.36, 0.08], jag: 0.15, clasp: BLUE, tier: 0.7, cut: points(8, 1.16, 0.98), open: [0.05, 0.4], fastening: 'button' },
  { cloth: 0x3b3344, lining: 0x8a3fb0, jag: 0.2, length: 0.95, wide: 0.62, cut: points(4, 1.12, 0.72), clasp: SILVER, open: [0.16, 0.5], fastening: 'chain' },
  { cloth: 0xd46a8c, lining: 0x9c3557, mantle: [0xf0a9bc, 0.32, 0.06], jag: 0.07, clasp: 0x4c8a38, tier: 0.62, length: 0.85, cut: points(6, 0.92, 0.8), open: [0.06, 0.36], fastening: 'bow' },
  { cloth: 0x3d4a5c, lining: 0x252d3a, mantle: [0x9a958f, 0.4, 0.1], jag: 0.03, clasp: CREAM, wide: 0.48, cut: [1.06, 1.02, 1.06, 1.02, 1.06], open: [0.05, 0.3], fastening: 'strap' },
  { cloth: 0x255a3b, lining: 0x17382a, mantle: [0x2b6644, 0.32, 0.08], trim: GOLD, clasp: GOLD, cut: points(6, 1.16, 0.96), open: [0.08, 0.42], jag: 0.16 },
];
/** A piece with something more on it, as it lies on the ground. */
const adorned = (build: Build, more: Build): Build => (k, t) => (build(k, t), more(k, t));
const CAPES: Build[] = CAPE_CUTS.map(cape);
CAPES[14] = adorned(CAPES[14], (k) => {
    k.place([0, 0.42, 0.21], [-0.2, 0, 0]).put(plate([[0, -0.09], [0.035, -0.03], [0.095, 0.0], [0.07, 0.07], [0.02, 0.06], [0, 0.1], [-0.02, 0.06], [-0.07, 0.07], [-0.095, 0.0], [-0.035, -0.03]], 0.03, 0.02, 0.005), GOLD).gem([0, 0.0, 0.045], [0.026, 0.042, 0.02], GREEN_GEM).place();
  });

// ── Belts ───────────────────────────────────────────────────────────────────────────────────────

const pouch = (k: Kit, a: number, color: number) => {
  k.place([Math.sin(a) * 0.47, -0.04, Math.cos(a) * 0.36], [0, a, 0]);
  k.put(block([0, -0.03, 0.04], [0.19, 0.22, 0.12]), color).put(block([0, 0.05, 0.055], [0.21, 0.1, 0.13]), shade(color, 0.8)).studs([[0, 0.01, 0.13]], 0.024, GOLD);
  k.place();
};
/** (As many sides as `stripe`, or they'd cut through each other.) */
const band = (k: Kit, color: number, y0 = -0.08, y1 = 0.08) => k.put(strap(0.42, y0, y1, 0.035, 0.75, 0.42, 20), color);
/** A stripe round a band: on its outside only. */
const stripe = (k: Kit, color: number, y0: number, y1: number) => k.put(strap(0.435, y0, y1, 0.035, 0.75, 0.435, 20), color);
/** A shield-shaped plate in a rim, hung from the belt by a ring. */
const shield = (k: Kit, a: number, w: number, h: number, color: number, rim: number) => {
  k.place([Math.sin(a) * 0.48, -0.1, Math.cos(a) * 0.37], [-0.12, a, 0]);
  const at = (i: number) => [[-w, 0], [w, 0], [w * 1.12, -h * 0.72], [0, -h], [-w * 1.12, -h * 0.72]].map(([x, y]) => [x * i, (y + h / 2) * i - h / 2 - 0.05] as const);
  k.put(plate(at(1), 0.04), rim).put(plate(at(0.7), 0.05, 0.004), color, { ink: false }).put(hoop([0, -0.02, 0.01], 0.045, 0.014, { turn: [Math.PI / 2, 0, 0] }), rim, { ink: false }).place();
};
const holes = (k: Kit, at: readonly number[], r = 0.018) => k.studs(at.map((a) => [Math.sin(a) * 0.457, 0, Math.cos(a) * 0.343] as V), r, INSIDE);
/** The loop its end is tucked through. */
const loop = (k: Kit, a: number, h: number, color: number) => k.place([Math.sin(a) * 0.455, 0, Math.cos(a) * 0.342], [0, a, 0]).put(block([0, 0, 0], [0.06, h, 0.05]), color).place();
const BELTS: Build[] = [
  (k) => {
    band(k, BROWN).buckle([0, 0, 0.34], 0.16, 0.17, STEEL, 0.028).put(block([0.02, 0, 0.355], [0.15, 0.022, 0.02]), STEEL, { ink: false });
    holes(k, [-0.75, -0.55, -0.35]);
    loop(k, 0.42, 0.2, DARK_BROWN);
  },
  (k) => {
    // A sash wound twice, knotted at the hip, its ends hanging.
    k.put(strap(0.43, -0.19, -0.01, 0.035, 0.75, 0.405, 9), TAN).put(strap(0.41, -0.03, 0.17, 0.045, 0.75, 0.44, 9).rotateZ(0.05), tint(TAN, 0.12));
    k.put(ball([-0.24, -0.02, 0.35], [0.1, 0.09, 0.075], [0, 0, 0.4], 6), TAN).put(limb([[-0.32, 0.05, 0.33, 0.04, 0.03], [-0.24, -0.01, 0.42, 0.05, 0.03], [-0.17, -0.08, 0.36, 0.04, 0.03]], { radial: 5, steps: 1 }), shade(TAN, 0.85));
    for (const [x, h, z] of [[-0.34, 0.5, 0.35], [-0.16, 0.62, 0.39]]) k.put(plate([[-0.03, 0], [0.04, 0], [0.09, -h * 0.9], [0.01, -h * 0.8], [-0.07, -h]], 0.03).rotateZ(x < -0.3 ? -0.12 : 0.06).translate(-0.24, -0.05, z), x < -0.3 ? shade(TAN, 0.85) : TAN);
  },
  (k) => {
    band(k, CRIMSON, -0.13, 0.13).put(new THREE.TorusGeometry(0.165, 0.034, 5, 12).translate(0, 0, 0.352), GOLD).put(block([0.07, 0, 0.367], [0.22, 0.032, 0.03]), GOLD);
    holes(k, [-0.95, -0.75, -0.55], 0.022);
    loop(k, 0.62, 0.3, shade(CRIMSON, 0.75));
  },
  (k) => {
    band(k, CREAM, -0.075, 0.075).buckle([0.13, 0, 0.35], 0.18, 0.16, GOLD, 0.03);
    k.put(plate([[-0.14, 0], [0, 0.13], [0.14, 0], [0, -0.13]], 0.05, 0.37), GOLD).gem([0, 0, 0.4], [0.07, 0.075, 0.04], BLUE_GEM);
    holes(k, [-0.6]);
  },
  (k) => {
    // Two thin straps, one above the other, and a bag.
    band(k, GREEN, 0.04, 0.15);
    k.put(strap(0.43, -0.16, -0.05, 0.035, 0.75, 0.43, 20).rotateZ(-0.05), GREEN);
    for (const [a, y] of [[-0.25, 0.095], [0.15, -0.11], [-1.0, 0.095]]) k.place([Math.sin(a) * 0.46, y, Math.cos(a) * 0.35], [0, a, 0]).put(block([0, 0, 0.01], [0.055, 0.16, 0.04]), GOLD).studs([[0.09, 0, 0.0]], 0.02, GOLD).place();
    pouch(k, 0.85, BROWN);
  },
  (k) => {
    band(k, NAVY, -0.11, 0.11).buckle([0, 0, 0.342], 0.2, 0.22, STEEL, 0.036).put(block([0.02, 0, 0.362], [0.2, 0.026, 0.02]), STEEL, { ink: false });
    pouch(k, 0.8, BROWN);
    pouch(k, -0.8, BROWN);
    k.put(hoop([0.47, -0.1, 0.05], 0.06, 0.015, { turn: [0, 0, Math.PI / 2], squash: 1 }), STEEL, { ink: false });
  },
  (k) => {
    // A corset: narrow in the middle, laced at both sides, two straps in front.
    k.put(strap(0.45, -0.25, 0, 0.035, 0.72, 0.375, 12), PLUM).put(strap(0.375, 0, 0.25, 0.035, 0.72, 0.46, 12), PLUM);
    for (const y of [-0.23, 0.22]) k.put(strap(0.45, y, y + 0.03, 0.045, 0.72, 0.45, 12), shade(PLUM, 0.7), { ink: false });
    k.put(block([0, 0, 0.315], [0.03, 0.46, 0.03]), INSIDE, { ink: false });
    for (const y of [-0.09, 0.09]) k.put(block([0, y, 0.325], [0.34, 0.065, 0.035]), BROWN).buckle([0.03, y, 0.35], 0.1, 0.1, GOLD, 0.02);
    for (const x of [-1, 1]) for (const y of [-0.14, 0, 0.14]) for (const t of [-1, 1]) k.put(block([x * (0.3 + Math.abs(y) * 0.22), y, 0.245 + Math.abs(y) * 0.12], [0.14, 0.02, 0.025], [0, x * 0.75, t * 0.75]), CREAM, { ink: false });
  },
  (k) => {
    // Broad links on a leather strap.
    band(k, BROWN, -0.06, 0.06);
    for (let i = 1; i < 9; i++) k.place([Math.sin(i * 0.698) * 0.46, 0, Math.cos(i * 0.698) * 0.345], [0, i * 0.698, 0]).put(plate([[-0.12, -0.08], [-0.08, -0.12], [0.08, -0.12], [0.12, -0.08], [0.12, 0.08], [0.08, 0.12], [-0.08, 0.12], [-0.12, 0.08]], 0.05, 0, 0.012), BRONZE);
    k.place().put(plate([[-0.16, -0.1], [-0.1, -0.16], [0.1, -0.16], [0.16, -0.1], [0.16, 0.1], [0.1, 0.16], [-0.1, 0.16], [-0.16, 0.1]], 0.05, 0.36), GOLD).put(block([0, 0, 0.385], [0.19, 0.19, 0.02]), DARK_BROWN, { ink: false }).put(block([0.03, 0, 0.4], [0.2, 0.03, 0.03]), GOLD);
  },
  (k) => {
    band(k, STEEL, -0.15, 0.15);
    stripe(k, BLUE, -0.085, 0.085);
    k.put(plate([[-0.17, 0.06], [-0.07, 0.17], [0, 0.26], [0.07, 0.17], [0.17, 0.06], [0.08, -0.12], [0, -0.26], [-0.08, -0.12]], 0.05, 0.375, 0.01), STEEL).gem([0, 0, 0.42], [0.06, 0.15, 0.04], BLUE_GEM);
    for (const a of [0.8, -0.8, 1.55, -1.55]) shield(k, a, 0.115, 0.3, BLUE, STEEL);
  },
  (k) => {
    band(k, BLACK, -0.13, 0.13);
    for (const y of [0.1, -0.14]) stripe(k, GOLD, y, y + 0.04);
    for (const [a, h] of [[-0.42, 0.34], [-0.14, 0.42], [0.14, 0.42], [0.42, 0.34]]) shield(k, a, 0.058, h, BLACK, GOLD);
    k.put(plate([[-0.13, 0.12], [0, 0.23], [0.13, 0.12], [0.13, -0.12], [0, -0.23], [-0.13, -0.12]], 0.06, 0.4, 0.01), GOLD).gem([0, 0, 0.44], [0.08, 0.15, 0.045], AMBER);
    pouch(k, 1.1, BLACK);
    pouch(k, -1.1, BLACK);
  },
  // One of a kind: no set goes with these.
  (k) => {
    // Two vines wound together, leaves, and a flower for a buckle.
    for (const t of [0, 1]) k.put(limb(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TURN; return [Math.sin(a) * 0.44, Math.sin(a * 5 + t * Math.PI) * 0.055, Math.cos(a) * 0.335, 0.034] as LimbPoint; }), { radial: 5, steps: 1 }), t ? 0x4c8a38 : 0x35682d);
    for (let i = 1; i < 10; i++) { const a = i * 0.628; k.place([Math.sin(a) * 0.475, 0, Math.cos(a) * 0.365], [-0.15, a, i % 2 ? 0.7 : 2.5]).put(plate([[0, 0], [0.06, 0.08], [0, 0.21], [-0.06, 0.08]], 0.025), i % 2 ? 0x5fa23e : 0x3f7a35); }
    k.place();
    for (let i = 0; i < 6; i++) k.put(ball([Math.sin(i * 1.047) * 0.115, Math.cos(i * 1.047) * 0.115, 0.375], [0.075, 0.075, 0.03], [0, 0, 0], 7), i % 2 ? 0xe88ab0 : 0xf3a9c6);
    k.put(ball([0, 0, 0.395], [0.065, 0.065, 0.045], [0, 0, 0], 8), GOLD);
  },
  (k) => {
    // A ship's rope wound twice, with an anchor.
    for (const y of [-0.06, 0.06]) for (let i = 0; i < 32; i++) { const a = (i / 32) * TURN; k.put(ball([0, 0, 0], [0.07, 0.05, 0.05], [0, 0, 0.6], 6).rotateY(a).translate(Math.sin(a) * 0.45, y, Math.cos(a) * 0.34), i % 2 ? 0xd9bd86 : 0xb8965c); }
    k.put(ball([0, 0, 0.37], [0.12, 0.11, 0.08], [0, 0, 0.3], 7), 0xc9a970);
    k.put(hoop([0, -0.13, 0.41], 0.045, 0.017, { turn: [Math.PI / 2, 0, 0] }), SILVER).put(block([0, -0.33, 0.41], [0.05, 0.34, 0.05]), SILVER).put(block([0, -0.23, 0.41], [0.2, 0.045, 0.05]), SILVER);
    k.put(limb([[-0.17, -0.38, 0.41, 0.015], [-0.12, -0.47, 0.41, 0.032], [0, -0.52, 0.41, 0.036], [0.12, -0.47, 0.41, 0.032], [0.17, -0.38, 0.41, 0.015]], { radial: 5, steps: 2 }), SILVER);
  },
  (k) => {
    // The prize of some great fight: a star as big as a plate.
    band(k, 0xa3222e, -0.14, 0.14).put(strap(0.42, 0.115, 0.145, 0.045, 0.75), GOLD).put(strap(0.42, -0.145, -0.115, 0.045, 0.75), GOLD);
    const star = (r: number) => Array.from({ length: 10 }, (_, i) => [Math.sin((i * Math.PI) / 5) * r * (i % 2 ? 0.45 : 1), Math.cos((i * Math.PI) / 5) * r * (i % 2 ? 0.45 : 1)] as const);
    k.put(drum([0, 0, 0.33], [0, 0, 0.4], 0.25, 0.25, 14), GOLD).put(drum([0, 0, 0.39], [0, 0, 0.41], 0.205, 0.205, 14), 0xa3222e, { ink: false }).put(plate(star(0.2), 0.05, 0.425, 0.006), GOLD).gem([0, 0, 0.455], [0.055, 0.055, 0.03], 0xfff0b0, true);
    for (const a of [0.85, -0.85]) k.place([Math.sin(a) * 0.47, 0, Math.cos(a) * 0.36], [0, a, 0]).put(drum([0, 0, -0.02], [0, 0, 0.03], 0.12, 0.12, 6), GOLD).studs([[0, 0, 0.035]], 0.045, 0xa3222e).place();
  },
  (k) => {
    // Four little flasks in loops.
    band(k, 0x5e3a22, -0.085, 0.085).buckle([0, 0, 0.342], 0.15, 0.17, BRONZE, 0.03);
    for (const [a, color] of [[-0.95, 0x35b8ff], [-0.48, 0x5fe06a], [0.48, 0xff5a4a], [0.95, 0xc67bff]]) {
      k.place([Math.sin(a) * 0.5, -0.04, Math.cos(a) * 0.39], [0, a, 0]);
      k.put(limb([[0, -0.16, 0, 0.05], [0, -0.09, 0, 0.088], [0, 0, 0, 0.08], [0, 0.07, 0, 0.036], [0, 0.12, 0, 0.036]], { radial: 8, steps: 1, round: 0.2 }), cut(color, 0.6), { glow: true }).put(drum([0, 0.11, 0], [0, 0.18, 0], 0.036, 0.044, 7), 0xb98a55).put(strap(0.085, -0.03, 0.02, 0.018, 1, 0.082, 8), DARK_BROWN);
    }
    k.place();
  },
  // The Hunter’s set.
  (k) => {
    band(k, HUNT_HIDE, -0.095, 0.095).buckle([0, 0, 0.345], 0.2, 0.2, SILVER, 0.042).put(block([0.02, 0, 0.365], [0.19, 0.028, 0.022]), SILVER, { ink: false });
    for (const y of [-0.095, 0.075]) k.put(strap(0.421, y, y + 0.02, 0.042, 0.75, 0.421, 20), HUNT_DARK, { ink: false });
    pouch(k, 0.82, 0x8a5428);
    // Two vials, and the knife in its sheath.
    for (const [a, color] of [[-0.45, 0x49b6e8], [-0.72, 0xe0564a]]) k.place([Math.sin(a) * 0.5, -0.06, Math.cos(a) * 0.39], [0, a, 0]).put(limb([[0, -0.15, 0, 0.03], [0, -0.1, 0, 0.055], [0, 0.03, 0, 0.05], [0, 0.07, 0, 0.028]], { radial: 7, steps: 1, round: 0.2 }), cut(color, 0.6), { glow: true }).put(drum([0, 0.06, 0], [0, 0.12, 0], 0.03, 0.035, 7), 0xc79a5a).put(strap(0.055, -0.04, 0.0, 0.014, 1, 0.055, 8), HUNT_DARK);
    k.place([-0.5, -0.05, 0.12], [0.12, -1.25, 0.08]).put(limb([[0, -0.46, 0, 0.012], [0, -0.34, 0, 0.045, 0.025], [0, 0.04, 0, 0.062, 0.034]], { radial: 6, steps: 1, round: 0.1 }), HUNT_DARK).put(block([0, 0.03, 0], [0.14, 0.04, 0.085]), GOLD).put(block([0, 0.08, 0], [0.19, 0.03, 0.06]), GOLD).put(drum([0, 0.09, 0], [0, 0.25, 0], 0.03, 0.036, 7), HUNT_HIDE).put(ball([0, 0.27, 0], 0.045, [0, 0, 0], 7), GOLD).place();
  },
];

// ── Gloves and boots: a pair ────────────────────────────────────────────────────────────────────

export interface Glove {
  main: number;
  cuff: number;
  flare?: number;
  /** Half fingers. */
  short?: boolean;
  /** Metal over the back of the hand, the knuckles and the fingers; its edge. */
  plates?: number;
  edge?: number;
  /** How the metal goes on up the arm: that many bands, or (0) one long pointed plate. */
  bands?: number;
  /** Metal studs on the knuckles only. */
  knuckles?: number;
  /** Leather sewn on the back of the hand. */
  pads?: number;
  straps?: [number, number];
  wraps?: number;
  long?: number;
}
const gloves = ({ main, cuff, flare = 0.03, short, plates, edge, bands = 0, knuckles, pads, straps, wraps, long = 0.3 }: Glove): Build => (k) => {
  for (const x of [-1, 1]) {
    k.place([x * 0.27, 0, 0], [0, -x * 0.25, -x * 0.1]);
    const bottom = -0.18 - long;
    const rim = edge ?? plates ?? cuff;
    k.put(limb([[0, bottom, 0, 0.13 + flare, 0.11 + flare], [0, bottom + 0.05, 0, 0.125 + flare, 0.105 + flare], [0, -0.14, 0, 0.1, 0.075], [0, 0.02, 0, 0.15, 0.08], [0, 0.14, 0, 0.145, 0.07]], { radial: 8, round: 0.15 }), main);
    k.put(strap(0.115 + flare, bottom - 0.02, bottom + (flare > 0.045 ? 0.15 : 0.09), 0.035, 0.9, 0.105 + flare * 0.6, 10), cuff).put(drum([0, bottom - 0.03, 0], [0, bottom, 0], 0.11 + flare, 0.11 + flare, 10), INSIDE, { ink: false });
    [-0.108, -0.037, 0.035, 0.104].forEach((f, i) => {
      const tall = (short ? 0.12 : 0.26) + [0, 0.05, 0.06, 0.01][x > 0 ? 3 - i : i];
      const finger = (from: number, to: number, r: number): LimbPoint[] => [[f * (1 + 0.24 * from), 0.12 + tall * from, 0.012 * from, r], [f * (1 + 0.24 * to), 0.12 + tall * to, 0.012, r * 0.92]];
      if (plates) {
        // Three joints, each lapping over the next.
        for (const [n, [a, b]] of [[0, 0.36], [0.33, 0.68], [0.65, 1]].entries()) k.put(limb(finger(a, b, 0.044 - n * 0.003), { radial: 6, steps: 1, round: n === 2 ? 1 : 0.3 }), n % 2 && edge ? main : plates);
        if (edge && edge !== plates) for (const a of [0.34, 0.67]) k.put(limb(finger(a, a + 0.05, 0.045), { radial: 6, steps: 1, round: 0.1 }), edge, { ink: false });
      } else k.put(limb(finger(0, 1, 0.042), { radial: 6, steps: 1, round: short ? 0.15 : 0.9 }), main);
      if (short) k.put(strap(0.026, 0, 0.03, 0.02, 1, 0.026, 6).translate(f * 1.24, 0.115 + tall, 0.012), shade(main, 0.75)).put(ball([f * 1.24, 0.13 + tall, 0.012], 0.03, [0, 0, 0], 6), INSIDE, { ink: false });
      if (knuckles) k.put(ball([f, 0.115, 0.07], [0.034, 0.055, 0.035], [0, 0, 0], 6), knuckles);
    });
    k.put(limb([[-x * 0.1, -0.06, 0, 0.055], [-x * 0.2, 0.04, 0.02, 0.05], [-x * 0.24, short ? 0.09 : 0.17, 0.03, 0.036]], { radial: 6 }), plates ?? main);
    if (pads) k.put(plate([[-0.12, 0.13], [0.11, 0.13], [0.1, 0.05], [-0.11, 0.05]], 0.04, 0.075, 0.008), pads).put(plate([[-0.08, 0.02], [0.08, 0.02], [0.07, -0.13], [-0.07, -0.13]], 0.04, 0.08, 0.008), pads);
    if (plates) {
      const back = [[-0.13, 0.14], [0.13, 0.14], [0.12, -0.04], [0, bands ? -0.12 : -0.18], [-0.12, -0.04]] as const;
      k.put(plate(back, 0.045, 0.082), rim).put(plate(back.map(([a, b]) => [a * 0.78, 0.02 + (b - 0.02) * 0.78] as [number, number]), 0.05, 0.095), plates, { ink: false });
      const along = (t: number) => bottom + (-0.12 - bottom) * t;
      const out = (t: number) => 0.13 + flare - (0.02 + flare) * t;
      if (bands) for (let i = 0; i < bands; i++) {
        const [a, b] = [i / bands, (i + 1) / bands];
        k.arc([[along(a) - 0.02, -1.3, 1.3, out(a) - 0.1 + 0.03, 0.05], [along(b) + 0.01, -1.3, 1.3, out(b) - 0.1 + 0.012, 0.05]], 0.1, 0.09, plates, { cols: 6, rim, edge: 0.018, thick: 0.02 });
      } else k.put(plate([[-0.03, -0.12], [0.03, -0.12], [0.075 + flare, bottom + 0.06], [0, bottom - 0.08], [-0.075 - flare, bottom + 0.06]], 0.05, 0.12 + flare * 0.5), rim).put(plate([[-0.012, -0.2], [0.012, -0.2], [0.035, bottom + 0.08], [0, bottom], [-0.035, bottom + 0.08]], 0.05, 0.13 + flare * 0.5), main, { ink: false });
    }
    if (straps) for (const y of [0.09, 0.2].slice(0, long > 0.25 && flare < 0.05 ? 2 : 1)) k.put(strap(0.118 + flare * 0.8, bottom + y, bottom + y + 0.06, 0.03, 0.9), straps[0]).buckle([x * 0.03, bottom + y + 0.03, 0.15 + flare * 0.8], 0.075, 0.07, straps[1], 0.02);
    if (wraps) for (let i = 0; i < 4; i++) k.put(hoop([0, -0.09 - i * 0.05, 0], 0.112, 0.032, { turn: [0.1, 0, i % 2 ? 0.28 : -0.22], squash: 0.85 }), i % 2 ? shade(wraps, 0.88) : wraps);
  }
  k.place();
};
/** Also how each looks worn (player/archer.ts). */
export const GLOVE_CUTS: Glove[] = [
  { main: BROWN, cuff: 0x8d5532, long: 0.2 },
  { main: CREAM, cuff: 0xf2ead6, long: 0.2 },
  { main: CRIMSON, cuff: shade(CRIMSON, 0.8), short: true, long: 0.16, straps: [BROWN, STEEL] },
  { main: 0xa8692f, cuff: 0xc08543, flare: 0.06, long: 0.26, pads: 0x5b4a35 },
  { main: 0x27523a, cuff: 0x1f4630, flare: 0.06, long: 0.34, straps: [BROWN, GOLD] },
  { main: NAVY, cuff: 0x1e336f, long: 0.32, knuckles: 0xcfd7e4, straps: [DARK_BROWN, STEEL] },
  { main: PLUM, cuff: 0x541d3b, flare: 0.05, long: 0.32, wraps: CREAM },
  { main: 0x7a3517, cuff: 0x7a3517, flare: 0.06, long: 0.32, plates: COPPER, edge: 0xe58a4c, bands: 3 },
  { main: BLUE, cuff: STEEL, flare: 0.08, long: 0.34, plates: STEEL, edge: 0xdbe2ec },
  { main: BLACK, cuff: GOLD, flare: 0.06, long: 0.34, plates: 0x45414e, edge: GOLD, bands: 3 },
  // One of a kind: no set goes with these.
  { main: 0xf0e6d6, cuff: 0xc2303a, long: 0.32, wraps: 0xd0333e },
  { main: 0x1a5f66, cuff: 0x1a5f66, flare: 0.07, long: 0.32, plates: 0x4fc0b4, edge: 0xc4f0e4, bands: 4 },
  { main: 0xe8b526, cuff: 0x2c2620, flare: 0.05, long: 0.3, wraps: 0x2c2620 },
  { main: 0x7a1f12, cuff: 0xf0642a, flare: 0.07, long: 0.34, plates: 0x3a2d30, edge: 0xf0642a, bands: 2 },
  { main: HUNT_HIDE, cuff: HUNT_DARK, flare: 0.05, long: 0.34, pads: 0x9b6737, straps: [HUNT_DARK, GOLD] },
];
const GLOVES: Build[] = GLOVE_CUTS.map(gloves);
GLOVES[14] = adorned(GLOVES[14], (k) => {
    for (const x of [-1, 1]) k.place([x * 0.27, 0, 0], [0, -x * 0.25, -x * 0.1]).put(strap(0.112, -0.2, -0.165, 0.03, 0.85, 0.108, 10), GOLD).put(plate([[0, 0.02], [0.045, -0.035], [0, -0.12], [-0.045, -0.035]], 0.03, 0.105), 0x2b6644);
    k.place();
  });

export interface Boot {
  main: number;
  sole: number;
  tall?: number;
  cuff?: number;
  /** The cuff cut to points. */
  points?: boolean;
  curl?: boolean;
  toe?: number;
  /** A thick sole with treads. */
  tread?: boolean;
  straps?: [number, number, number];
  laces?: number;
  wraps?: number;
  /** Metal shin and foot plates, and their edges. */
  plates?: [number, number];
  /** The shin in lapping bands instead of one plate with a peak at the knee. */
  bands?: boolean;
}
const boots = ({ main, sole, tall: high = 0.45, cuff, points, curl, toe, tread, straps, laces, wraps, plates, bands }: Boot): Build => (k) => {
  const tall = high * 1.22;
  for (const x of [-1, 1]) {
    k.place([x * 0.2, -0.2, x * 0.05], [0, x * 0.16, 0]);
    k.put(limb([[0, 0.02, -0.08, 0.115, 0.1], [0, 0.03, 0.1, 0.125, 0.11], [0, 0.0, 0.28, 0.125, 0.08], ...(curl ? ([[0, 0.02, 0.42, 0.07, 0.05], [0, 0.13, 0.54, 0.035, 0.035], [0, 0.25, 0.5, 0.008, 0.008]] as LimbPoint[]) : [])], { radial: 8 }), main);
    k.put(limb([[0, 0.02, -0.06, 0.115, 0.12], [0, tall * 0.5, -0.05, 0.12, 0.13], [0, tall, -0.05, 0.145, 0.155]], { radial: 9, round: 0.08 }), main);
    k.put(drum([0, tall, -0.05], [0, tall + 0.018, -0.05], 0.13, 0.13, 10), INSIDE, { ink: false });
    k.put(limb([[0, -0.085, -0.07, 0.12, 0.03], [0, -0.085, 0.1, 0.12, 0.03], [0, -0.085, 0.3, 0.125, 0.03]], { radial: 6, round: 1.5 }), sole).put(block([0, -0.12, -0.08], [0.2, 0.09, 0.14]), sole);
    if (tread) for (const z of [0.06, 0.16, 0.26, 0.35]) k.put(block([0, -0.125, z], [0.25 - (z > 0.3 ? 0.07 : 0), 0.06, 0.055]), sole);
    if (cuff) {
      if (points) {
        // Turned down, long at the front and the back.
k.place([x * 0.2 - 0.05 * Math.sin(x * 0.16), -0.2, x * 0.05 - 0.05], [0, x * 0.16, 0]).cloth({ top: [tall + 0.04, 0.155], wide: 0.25, from: [0, 0], to: [TURN, TURN], hem: [tall - 0.24, tall - 0.08, tall - 0.12, tall - 0.08, tall - 0.24, tall - 0.08, tall - 0.12, tall - 0.08, tall - 0.24], pleats: 6, deep: 0.03, squash: 1.06, color: cuff, lining: shade(cuff, 0.6) });
        k.place([x * 0.2, -0.2, x * 0.05], [0, x * 0.16, 0]);
      } else k.put(strap(0.15, tall - 0.16, tall + 0.03, 0.05, 1.05, 0.155, 9).rotateX(0.06).translate(0, 0, -0.05), cuff);
    }
    if (toe) k.put(ball([0, 0.005, 0.29], [0.135, 0.1, 0.125], [0, 0, 0], 9), toe).put(ball([0, 0.02, -0.16], [0.105, 0.1, 0.05], [0, 0, 0], 8), toe);
    for (let i = 0; i < (straps?.[0] ?? 0); i++) {
      const y = 0.15 + i * 0.15;
      k.put(strap(0.12, y, y + 0.07, 0.035, 1.08, 0.125, 10).translate(0, 0, -0.05), straps![1]).buckle([x * 0.05, y + 0.035, 0.125], 0.085, 0.085, straps![2], 0.022);
    }
    if (laces) for (let i = 0; i < 4; i++) for (const t of [-1, 1]) k.put(block([0, 0.13 + i * 0.075, 0.078 + i * 0.005], [0.17, 0.021, 0.022], [0, 0, t * 0.4]), laces, { ink: false }).put(ball([t * 0.085, 0.13 + i * 0.075, 0.068 + i * 0.005], 0.017, [0, 0, 0], 5), GOLD, { ink: false });
    if (wraps) for (let i = 0; i < 3; i++) k.put(hoop([0, 0.08 + i * 0.095, -0.045], 0.13, 0.036, { turn: [0.15, 0, i % 2 ? 0.32 : -0.32], squash: 1.12 }), i % 2 ? shade(wraps, 0.88) : wraps);
    if (plates) {
      const [metal, rim] = plates;
      k.place([x * 0.2 - 0.05 * Math.sin(x * 0.16), -0.2, x * 0.05 - 0.05], [0, x * 0.16, 0]);
      const leg = { cols: 6, rim, edge: 0.022, thick: 0.02 };
      const n = 3;
      if (bands) for (let i = 0; i < n; i++) k.arc([[0.13 + (i * (tall - 0.13)) / n - 0.01, -1.25, 1.25, 0.02 + i * 0.006, 0.02], [0.13 + ((i + 1) * (tall - 0.13)) / n + 0.02, -1.25, 1.25, 0.022 + i * 0.006, 0.02]], 0.125, 0.14, metal, leg);
      else k.arc([[0.12, -0.8, 0.8, 0.02, 0.02], [tall * 0.6, -1.15, 1.15, 0.03], [tall + 0.02, -1.1, 1.1, 0.045, -0.1]], 0.125, 0.14, metal, leg);
      k.place([x * 0.2, -0.2, x * 0.05], [0, x * 0.16, 0]);
      // The foot: bands from the toe up to the ankle.
      for (const [i, [z, y, w]] of ([[0.31, -0.01, 0.13], [0.21, 0.02, 0.135], [0.11, 0.05, 0.13]] as const).entries()) k.put(ball([0, y, z], [w, 0.1, 0.095], [0.35, 0, 0], 8), metal).put(new THREE.TorusGeometry(w + 0.002, 0.016, 4, 10, Math.PI).scale(1, 0.75, 1).rotateX(-0.25).translate(0, y, z - 0.045 - i * 0.004), rim, { ink: false });
      for (const y of [0.24, 0.4]) k.put(block([x * 0.15, y, -0.06], [0.05, 0.06, 0.13]), DARK_BROWN).put(block([x * 0.175, y, -0.04], [0.03, 0.09, 0.07]), rim);
    }
  }
  k.place();
};
/** Also how each looks worn (player/archer.ts). */
export const BOOT_CUTS: Boot[] = [
  { main: BROWN, sole: DARK_BROWN, tall: 0.32, cuff: 0x8d5532 },
  { main: 0xb67c40, sole: DARK_BROWN, tall: 0.44, cuff: CREAM },
  { main: CRIMSON, sole: 0x2c221c, tall: 0.68, straps: [1, DARK_BROWN, GOLD] },
  { main: 0x5b3821, sole: 0x2c221c, tall: 0.42, cuff: BLACK, laces: CREAM, tread: true },
  { main: 0x2f6236, sole: BROWN, tall: 0.46, cuff: 0x3b7a43, points: true, curl: true, straps: [1, BROWN, GOLD] },
  { main: NAVY, sole: 0x2c221c, tall: 0.48, toe: STEEL, straps: [2, DARK_BROWN, STEEL], cuff: STEEL, tread: true },
  { main: PLUM, sole: DARK_BROWN, tall: 0.5, cuff: 0x793058, points: true, wraps: CREAM },
  { main: 0x7a3517, sole: DARK_BROWN, tall: 0.6, plates: [COPPER, 0xe58a4c], bands: true },
  { main: BLUE, sole: IRON, tall: 0.6, plates: [STEEL, 0xdbe2ec] },
  { main: BLACK, sole: INSIDE, tall: 0.6, plates: [0x45414e, GOLD] },
  // One of a kind: no set goes with these.
  { main: 0xe8b526, sole: 0x3a3a42, tall: 0.5, cuff: 0xf6d768, toe: 0xf6d768, tread: true },
  { main: 0x7a3aa0, sole: 0x4a2266, tall: 0.34, cuff: GOLD, points: true, curl: true },
  { main: 0x7f9fc0, sole: 0x3a4658, tall: 0.5, cuff: 0xf4efe6, laces: 0xc2303a, tread: true },
  { main: 0x3f5426, sole: 0x2c2a1c, tall: 0.62, plates: [0x6b8a3a, 0xa9b860], bands: true },
  { main: HUNT_HIDE, sole: HUNT_DARK, tall: 0.6, cuff: 0x9b5a30, points: true, straps: [2, HUNT_DARK, GOLD] },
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
/** A chain: links, every other one turned. */
const chain = (k: Kit, color: number, n: number, r: number, thick: number) => {
  for (let i = 0; i < n; i++) {
    const [t, d] = [(i + 0.5) / n, 0.01];
    const [a, b] = [neck(t - d), neck(t + d)];
    const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const [x, y] = neck(t);
    k.put(new THREE.TorusGeometry(r, thick, 4, 7).scale(1.45, 0.85, 1).rotateX(i % 2 ? 1.25 : 0).rotateZ(turn).translate(x, y, 0), i % 2 ? shade(color, 0.78) : color, { ink: r > 0.03 });
  }
};
/** A plait: strands crossing left and right. */
const plait = (k: Kit, color: number, r: number) => {
  for (let i = 0; i < 30; i++) {
    const [a, b] = [neck(i / 30), neck((i + 1) / 30)];
    const turn = Math.atan2(b[1] - a[1], b[0] - a[0]) + (i % 2 ? 0.55 : -0.55);
    k.put(ball([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0], [r * 1.35, r * 0.72, r * 0.8], [0, 0, turn], 6), i % 2 ? shade(color, 0.8) : color);
  }
};
const ribbon = (k: Kit, color: number, w: number) => {
  for (const s of [0, 1]) k.put(limb(Array.from({ length: 7 }, (_, j) => [...neck(s / 2 + j / 12), 0.014, w * (0.55 + 0.45 * Math.abs(Math.sin((s / 2 + j / 12) * Math.PI)))] as LimbPoint), { radial: 4, steps: 2, round: 0.1 }), color);
};
/** Flat links, framed; the first `from` of the way round (each side) is left for what hangs there. */
const links = (k: Kit, frame: number, face: number, n: number, w: number, from: number) => {
  for (let i = 0; i < n; i++) {
    const t = from / 2 + ((1 - from) * (i + 0.5)) / n;
    const [a, b, [x, y]] = [neck(t - 0.02), neck(t + 0.02), neck(t)];
    const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const long = (1.95 * (1 - from)) / n;
    k.put(block([x, y, 0], [long, w, 0.04], [0, 0, turn]), frame);
    if (face !== frame) k.put(block([x, y, 0.012], [long * 0.72, w * 0.55, 0.04], [0, 0, turn]), face, { ink: false });
  }
};
/** A stone cut square, its face to +z. */
const squareCut = (w: number, h: number, deep = 0.04) =>
  slab(
    [[[-w, -h, 0], [-w * 0.6, -h, 0], [w * 0.6, -h, 0], [w, -h, 0]], [[-w, -h * 0.6, 0], [-w * 0.6, -h * 0.6, deep], [w * 0.6, -h * 0.6, deep], [w, -h * 0.6, 0]], [[-w, h * 0.6, 0], [-w * 0.6, h * 0.6, deep], [w * 0.6, h * 0.6, deep], [w, h * 0.6, 0]], [[-w, h, 0], [-w * 0.6, h, 0], [w * 0.6, h, 0], [w, h, 0]]],
    [-h, -h * 0.6, h * 0.6, h].map((y) => [-w, -w * 0.6, w * 0.6, w].map((x) => [x, y, -0.02])),
  );
const AMULETS: Build[] = [
  (k) => (cord(k, BROWN, 0.018), k.put(ball([0, -0.52, 0], [0.105, 0.155, 0.06], [0, 0, 0], 7), 0x7d8390).put(ball([0, -0.37, 0], 0.045, [0, 0, 0], 6), BROWN).put(hoop([0, -0.41, 0], 0.03, 0.014), BROWN)),
  (k) => {
    cord(k, BLACK, 0.017);
    k.put(drum([0, -0.52, -0.03], [0, -0.52, 0.03], 0.16, 0.16, 14), COPPER).put(drum([0, -0.52, 0.025], [0, -0.52, 0.038], 0.12, 0.12, 14), tint(COPPER, 0.12), { ink: false });
    for (const x of [-0.05, 0, 0.05]) k.put(ball([x, x ? -0.34 : -0.37, 0], 0.036, [0, 0, 0], 6), BLACK);
  },
  (k) => {
    // A plait, and a silver bar in two caps.
    plait(k, CRIMSON, 0.036);
    k.put(drum([0, -0.36, 0], [0, -0.46, 0], 0.05, 0.05, 8), STEEL).put(block([0, -0.58, 0], [0.105, 0.28, 0.075]), STEEL).put(block([0, -0.58, 0.036], [0.05, 0.21, 0.014]), 0x8d98ac, { ink: false });
  },
  (k) => (chain(k, GOLD, 30, 0.026, 0.008), k.put(drum([0, -0.52, -0.03], [0, -0.52, 0.02], 0.125, 0.125, 14), GOLD).gem([0, -0.52, 0.02], [0.09, 0.09, 0.05], 0x64bff0, true).put(hoop([0, -0.38, 0], 0.03, 0.012, { turn: [Math.PI / 2, 0, 0] }), GOLD)),
  (k) => {
    // Rough stones, bigger towards the middle.
    cord(k, BROWN, 0.014);
    const stones = [0x2c7a4e, 0x2c7a4e, CREAM, 0x246843, CREAM];
    for (const s of [1, -1]) for (let i = 0; i < 5; i++) {
      const size = 0.115 - i * 0.013;
      const t = (0.085 + i * 0.078) * s;
      k.put(ball(neck((t + 1) % 1), [size, size * 1.05, size * 0.85], [i, i * 2, i * 1.3], 6), stones[(i + 2) % 5]);
      k.put(ball(neck((t + s * 0.039 + 1) % 1), 0.04, [0, 0, 0], 6), BROWN);
    }
    k.put(ball([0, -0.41, 0], [0.14, 0.12, 0.1], [0, 0, 0.2], 6), 0x2c7a4e);
    for (const s of [-1, 1]) k.put(ball(neck((s * 0.044 + 1) % 1), 0.042, [0, 0, 0], 6), BROWN);
  },
  (k) => {
    chain(k, 0xa5afc0, 22, 0.042, 0.013);
    k.put(drum([0, -0.56, -0.04], [0, -0.56, 0.01], 0.13, 0.13, 12).translate(0, 0.56, 0).scale(1, 1.4, 1).translate(0, -0.56, 0), STEEL).gem([0, -0.56, 0.035], [0.11, 0.16, 0.055], 0x12a35c, true);
    for (const x of [-1, 1]) for (const y of [-1, 1]) k.put(ball([x * 0.075, -0.56 + y * 0.135, 0.045], 0.026, [0, 0, 0], 6), 0xdfe5ee, { ink: false });
    k.put(hoop([0, -0.375, 0], 0.035, 0.013, { turn: [Math.PI / 2, 0, 0] }), STEEL);
  },
  (k) => {
    // Ribbon, tied at the back.
    ribbon(k, PLUM, 0.075);
    if (!k.worn) k.put(plate([[0.03, 0.36], [0.12, 0.35], [0.17, 0.12], [0.1, 0.16], [0.05, 0.11]], 0.02), PLUM).put(block([0, 0.37, 0], [0.12, 0.07, 0.05]), STEEL);
    k.put(block([0, -0.38, 0], [0.09, 0.05, 0.05]), STEEL).put(drum([0, -0.56, -0.03], [0, -0.56, 0.025], 0.165, 0.165, 6), STEEL).put(drum([0, -0.56, 0.02], [0, -0.56, 0.055], 0.125, 0.085, 6), (_, n) => (n.z > 0.9 ? 0xf6f4ff : n.x + n.y > 0 ? 0xd8d6f2 : 0xaaa8d0), { glow: true, ink: false });
  },
  (k) => {
    cord(k, 0x5c3819, 0.013); // what the links are strung on
    links(k, 0x8f5a2a, 0x8f5a2a, 12, 0.045, 0.3);
    for (const x of [-1, 1]) k.put(plate([[0.13, 0.05], [0.33, 0.13], [0.25, -0.17], [0.15, -0.12]].map(([a, b]) => [a * x, b - 0.34] as [number, number]), 0.05), BRONZE).put(plate([[0.17, 0.02], [0.28, 0.06], [0.23, -0.11], [0.18, -0.08]].map(([a, b]) => [a * x, b - 0.34] as [number, number]), 0.07), 0x7a4a20, { ink: false });
    k.put(plate([[-0.17, 0.13], [0.17, 0.13], [0.16, -0.08], [0, -0.23], [-0.16, -0.08]], 0.06, 0).translate(0, -0.46, 0), BRONZE).put(block([0, -0.44, 0.03], [0.19, 0.19, 0.04]), 0x7a4a20, { ink: false });
    k.put(squareCut(0.075, 0.075).translate(0, -0.44, 0.05), cut(AMBER, 0.6), { glow: true });
  },
  (k) => {
    chain(k, 0xb9c3d4, 30, 0.026, 0.008);
    for (const x of [-1, 1]) k.put(plate([[0, 0.12], [0.095, 0], [0, -0.12], [-0.095, 0]], 0.035).translate(x * 0.21, -0.34, 0), STEEL).gem([x * 0.21, -0.34, 0.025], [0.06, 0.08, 0.03], 0x8fd6ff);
    k.put(plate([[0, 0.25], [0.16, 0], [0, -0.3], [-0.16, 0]], 0.045).translate(0, -0.48, 0), STEEL).gem([0, -0.49, 0.035], [0.115, 0.215, 0.05], BLUE_GEM);
  },
  (k) => {
    // Black plates in gold, three set stones with a drop under each.
    cord(k, shade(GOLD, 0.7), 0.013);
    links(k, GOLD, BLACK, 11, 0.075, 0.24);
    for (const x of [-0.23, 0, 0.23]) {
      const y = -0.42 + Math.abs(x) * 0.5;
      const w = x ? 0.075 : 0.105;
      k.put(block([x, y, 0], [w * 2, w * 2.5, 0.07], [0, 0, x * 1.4]), GOLD).put(squareCut(w * 0.68, w * 0.92).rotateZ(x * 1.4).translate(x, y, 0.04), cut(AMBER, 0.6), { glow: true });
      k.put(plate([[0, 0.05], [w * 0.55, -w * 0.5], [0, -w * 1.7], [-w * 0.55, -w * 0.5]], 0.03).translate(x, y - w * 1.75, 0), GOLD).gem([x, y - w * 2.3, 0.015], [w * 0.3, w * 0.75, 0.03], AMBER);
    }
  },
  // One of a kind: no set goes with these.
  (k) => {
    cord(k, 0x5b6b2a, 0.016);
    k.put(limb([[0, -0.72, 0, 0.015], [0, -0.67, 0, 0.07], [0, -0.56, 0, 0.115], [0, -0.48, 0, 0.115]], { radial: 9, steps: 1, round: 0.2 }), 0xc8903f).put(ball([0, -0.47, 0], [0.145, 0.085, 0.145], [0, 0, 0], 9), 0x6b4423).put(limb([[0, -0.4, 0, 0.03], [0.01, -0.34, 0, 0.022]], { radial: 5 }), 0x6b4423);
    for (const x of [-1, 1]) k.place([x * 0.04, -0.39, 0.02], [0, 0, -x * 1.15]).put(plate([[0, 0], [0.055, 0.07], [0.035, 0.13], [0, 0.22], [-0.035, 0.13], [-0.055, 0.07]], 0.025), x < 0 ? 0x5fa23e : 0x3f7a35);
    k.place();
  },
  (k) => {
    // A scallop between pearls.
    cord(k, 0xb9a27c, 0.012);
    for (const s of [1, -1]) for (let i = 1; i < 6; i++) k.put(ball(neck((s * i * 0.062 + 1) % 1), 0.05 - i * 0.004, [0, 0, 0], 8), i % 2 ? 0xf3ece4 : 0xd9c6d2);
    for (let i = -3; i <= 3; i++) { const a = i * 0.3; k.put(limb([[0, -0.68, 0, 0.03, 0.03], [Math.sin(a) * 0.14, -0.68 + Math.cos(a) * 0.14, 0.02, 0.042, 0.035], [Math.sin(a) * 0.255, -0.68 + Math.cos(a) * 0.255, 0, 0.05, 0.03]], { radial: 6, steps: 1, round: 0.5 }), i % 2 ? 0xe88f86 : 0xf4b8a6); }
    k.put(block([0, -0.69, 0], [0.13, 0.05, 0.05]), 0xe88f86);
  },
  (k) => {
    // Teeth, the longest in the middle.
    cord(k, 0x33261f, 0.018);
    for (const i of [-2, -1, 0, 1, 2]) {
      const [x, y] = neck((i * 0.085 + 1) % 1);
      const long = 0.34 - Math.abs(i) * 0.065;
      k.put(spike([x, y - 0.03, 0], [x + i * 0.025, y - 0.03 - long, 0.03], 0.062 - Math.abs(i) * 0.007, [0, 0, 0.03]), 0xeee3c8).put(drum([x, y - 0.07, 0], [x, y + 0.02, 0], 0.066, 0.05, 7), i ? BRONZE : 0xa3222e);
    }
  },
  (k) => {
    // Nobody knows what it opens.
    chain(k, 0xb08a4a, 26, 0.03, 0.009);
    for (const [x, y] of [[-0.065, -0.45], [0.065, -0.45], [0, -0.38]]) k.put(hoop([x, y, 0], 0.06, 0.02, { turn: [Math.PI / 2, 0, 0] }), GOLD);
    k.put(drum([0, -0.5, 0], [0, -0.9, 0], 0.03, 0.03, 8), GOLD).put(drum([0, -0.51, 0], [0, -0.55, 0], 0.05, 0.05, 8), GOLD);
    k.put(block([0.065, -0.86, 0], [0.11, 0.045, 0.04]), GOLD).put(block([0.055, -0.77, 0], [0.09, 0.045, 0.04]), GOLD);
  },
  // The Hunter’s set.
  (k) => {
    cord(k, HUNT_HIDE, 0.017);
    for (const x of [-1, 1]) k.place([x * 0.03, -0.43, 0], [0, 0, -x * 2.0]).put(plate([[0, 0], [0.075, 0.09], [0.05, 0.19], [0, 0.3], [-0.05, 0.19], [-0.06, 0.09]], 0.035, 0, 0.005), GOLD);
    k.place().put(plate([[0, 0.13], [0.09, 0.0], [0, -0.22], [-0.09, 0.0]], 0.05, 0.01, 0.006).translate(0, -0.5, 0), GOLD).gem([0, -0.53, 0.045], [0.06, 0.12, 0.04], GREEN_GEM).put(hoop([0, -0.375, 0], 0.03, 0.012, { turn: [Math.PI / 2, 0, 0] }), GOLD);
    for (const s of [-1, 1]) k.put(ball(neck((s * 0.075 + 1) % 1), 0.036, [0, 0, 0], 7), GOLD);
  },
];

/** A finger ring facing +z: `w` wide along the finger. */
const finger = (r: number, thick: number, w: number, sides = 20) => strap(r, -w / 2, w / 2, thick, 1, r, sides).rotateX(Math.PI / 2);
const claws = (k: Kit, color: number, w: number, d: number, y: number) => {
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.put(limb([[x * w * 0.6, y - 0.14, z * d * 0.6, 0.035], [x * w, y, z * d, 0.034], [x * w * 0.8, y + 0.08, z * d * 0.8, 0.028]], { radial: 5, steps: 1 }), color);
};
/** The band widening to its stone. */
const shoulders = (k: Kit, color: number, w: number, d: number, y: number) => {
  for (const x of [-1, 1]) k.put(limb([[x * 0.4, 0.02, 0, 0.05, d * 0.55], [x * 0.35, 0.24, 0, 0.055, d * 0.8], [x * w, y, 0, 0.05, d]], { radial: 4, steps: 1, round: 0.1 }), color);
};
const RINGS: Build[] = [
  (k) => k.put(finger(0.38, 0.055, 0.2, 24), SILVER),
  (k) => k.put(finger(0.36, 0.07, 0.17, 22).translate(0, 0, 0.1), COPPER).put(finger(0.36, 0.07, 0.17, 22).translate(0, 0, -0.1), COPPER).put(finger(0.355, 0.045, 0.3, 22), 0x7a3517, { ink: false }),
  (k) => {
    k.put(finger(0.34, 0.075, 0.24, 14), 0x565f74);
    shoulders(k, 0x565f74, 0.24, 0.19, 0.42);
    k.put(drum([0, 0.34, 0], [0, 0.52, 0], 0.3, 0.36, 4).rotateY(Math.PI / 4).scale(1, 1, 0.84), 0x656f85).put(squareCut(0.21, 0.165, 0.05).rotateX(-Math.PI / 2).translate(0, 0.525, 0), cut(0xb01828, 0.6), { glow: true });
  },
  (k) => k.put(finger(0.37, 0.05, 0.12, 22), GOLD).put(drum([0, 0.39, 0], [0, 0.52, 0], 0.13, 0.18, 12), GOLD).gem([0, 0.53, 0], [0.135, 0.08, 0.135], 0x58b8ee, true),
  (k) => k.put(finger(0.375, 0.045, 0.17, 22).rotateY(0.75), SILVER).put(finger(0.345, 0.045, 0.17, 22).rotateY(-0.75), COPPER),
  (k) => {
    k.put(finger(0.35, 0.06, 0.17, 20), STEEL).gem([0, 0.54, 0], [0.19, 0.13, 0.25], 0x12a35c, true);
    shoulders(k, STEEL, 0.17, 0.13, 0.42);
    k.put(drum([0, 0.4, 0], [0, 0.5, 0], 0.13, 0.19, 10).scale(1, 1, 1.25), STEEL);
    claws(k, 0xd6dde8, 0.15, 0.19, 0.55);
  },
  (k) => {
    k.put(finger(0.35, 0.06, 0.17, 18), PLUM);
    shoulders(k, PLUM, 0.2, 0.12, 0.42);
    k.put(drum([0, 0.38, 0], [0, 0.53, 0], 0.18, 0.27, 6), PLUM).put(drum([0, 0.52, 0], [0, 0.6, 0], 0.215, 0.14, 6), (_, n) => (n.y > 0.9 ? 0xf6f4ff : n.x + n.z > 0 ? 0xdad8f0 : 0xaeacd2), { glow: true });
  },
  (k) => k.put(finger(0.35, 0.06, 0.44, 18), BRONZE).put(finger(0.35, 0.11, 0.24, 18), 0xa8691f).put(block([0, 0.48, 0], [0.4, 0.13, 0.36]), BRONZE).put(squareCut(0.14, 0.13, 0.07).rotateX(-Math.PI / 2).translate(0, 0.545, 0), cut(AMBER, 0.6), { glow: true }),
  (k) => {
    // The long stone lies along the finger, a small one at each side.
    k.put(finger(0.35, 0.06, 0.3, 20), NAVY).put(finger(0.35, 0.075, 0.05, 20).translate(0, 0, 0.14), STEEL).put(finger(0.35, 0.075, 0.05, 20).translate(0, 0, -0.14), STEEL);
    const lay = (g: THREE.BufferGeometry, x: number, turn: number) => g.rotateX(-Math.PI / 2).translate(0, 0.45, 0).rotateZ(-turn).translate(x, 0, 0);
    for (const [x, turn, w, h] of [[0, 0, 0.17, 0.4], [0, 0.62, 0.11, 0.17], [0, -0.62, 0.11, 0.17]]) {
      k.put(lay(plate([[0, h], [w, 0], [0, -h], [-w, 0]], 0.06), x, turn), STEEL);
      k.put(lay(new THREE.OctahedronGeometry(1, 0).scale(w * 0.72, h * 0.74, 0.075).translate(0, 0, 0.04), x, turn), cut(turn ? 0x9fdcff : BLUE_GEM, 0.5), { glow: true });
    }
  },
  (k) => {
    k.put(finger(0.35, 0.075, 0.3, 16), BLACK).put(finger(0.35, 0.095, 0.05, 16).translate(0, 0, 0.15), GOLD).put(finger(0.35, 0.095, 0.05, 16).translate(0, 0, -0.15), GOLD);
    shoulders(k, GOLD, 0.2, 0.1, 0.42);
    k.put(block([0, 0.47, 0], [0.42, 0.13, 0.52]), GOLD).put(squareCut(0.155, 0.205, 0.08).rotateX(-Math.PI / 2).translate(0, 0.535, 0), cut(AMBER, 0.6), { glow: true });
    claws(k, GOLD, 0.19, 0.24, 0.53);
  },
  // One of a kind: no set goes with these.
  (k) => {
    // A twig bent round, still in leaf.
    k.put(limb(Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * (TURN + 0.5) - 0.25; const r = 0.38 + (i / 20) * 0.05; return [Math.sin(a) * r, Math.cos(a) * r, (i / 20 - 0.5) * 0.12, 0.05 - Math.abs(i / 20 - 0.5) * 0.04] as LimbPoint; }), { radial: 6, steps: 1 }), WOOD);
    for (const [x, turn, color] of [[-0.05, 0.9, 0x5fa23e], [0.05, -0.9, 0x3f7a35]]) k.place([x, 0.43, 0.02], [0, 0, turn]).put(plate([[0, 0], [0.08, 0.11], [0, 0.32], [-0.08, 0.11]], 0.035), color);
    k.place().put(ball([0, 0.48, 0.05], 0.07, [0, 0, 0], 7), 0xc22b2b).put(ball([0.09, 0.45, 0.07], 0.055, [0, 0, 0], 7), 0xc22b2b);
  },
  (k) => {
    // A snake, once and a half round.
    k.put(limb(Array.from({ length: 31 }, (_, i) => { const t = i / 30; const a = t * TURN * 1.6 - 1.25 * Math.PI; return [Math.sin(a) * 0.37, Math.cos(a) * 0.37, (t - 0.5) * 0.36, 0.012 + 0.055 * Math.min(1, t * 3)] as LimbPoint; }), { radial: 6, steps: 1 }), 0x3f9a6a);
    const a = 1.6 * TURN - 1.25 * Math.PI;
    k.place([Math.sin(a) * 0.38, Math.cos(a) * 0.38, 0.18], [0, 0, -a]).put(ball([0.08, 0.03, 0.02], [0.14, 0.07, 0.095], [0, 0, 0], 8), 0x4fb27c);
    for (const z of [-0.05, 0.09]) k.gem([0.12, 0.075, z], [0.026, 0.026, 0.026], AMBER, true);
    k.place();
  },
  (k) => {
    k.put(finger(0.37, 0.05, 0.11, 20), 0x4c8a38);
    for (let i = 0; i < 9; i++) k.put(ball([0, 0, 0.17], [0.065, 0.028, 0.12], [-0.25, 0, 0], 7).rotateY((i / 9) * TURN).translate(0, 0.46, 0), i % 2 ? 0xf8f4ea : 0xe9e2d2);
    k.put(ball([0, 0.49, 0], [0.095, 0.065, 0.095], [0, 0, 0], 9), GOLD);
  },
  (k) => {
    // A star that fell and was set on a dark band.
    k.put(finger(0.36, 0.06, 0.16, 20), 0x2f2c5c);
    const star = (r: number) => Array.from({ length: 10 }, (_, i) => [Math.sin((i * Math.PI) / 5) * r * (i % 2 ? 0.48 : 1), Math.cos((i * Math.PI) / 5) * r * (i % 2 ? 0.48 : 1)] as const);
    k.put(drum([0, 0.38, 0], [0, 0.47, 0], 0.1, 0.14, 8), SILVER).put(plate(star(0.3), 0.07).rotateX(-Math.PI / 2).translate(0, 0.49, 0), SILVER).put(plate(star(0.22), 0.05).rotateX(-Math.PI / 2).translate(0, 0.53, 0), cut(0xffe27a, 0.7), { glow: true });
  },
  // The Hunter’s set.
  (k) => {
    k.put(finger(0.36, 0.055, 0.2, 20), SILVER).put(finger(0.36, 0.068, 0.06, 20), GOLD, { ink: false });
    for (const x of [-1, 1]) k.place([x * 0.09, 0.41, 0], [0, 0, -x * 1.75]).put(plate([[0, 0], [0.07, 0.08], [0, 0.27], [-0.07, 0.08]], 0.13), HUNT_LEAF);
    k.place().put(drum([0, 0.38, 0], [0, 0.49, 0], 0.11, 0.16, 8), GOLD).gem([0, 0.51, 0], [0.12, 0.085, 0.14], GREEN_GEM, true);
  },
];

// ── What has no picture yet: weapons, the off hand, the familiar's things; richer with their rarity ─

const METAL: Record<Rarity, { steel: number; fit: number; grip: number; gem: number; wood: number }> = {
  common: { steel: STEEL, fit: IRON, grip: BROWN, gem: 0, wood: WOOD },
  rare: { steel: 0xbcd4ff, fit: GOLD, grip: NAVY, gem: BLUE_GEM, wood: 0x7a4426 },
  epic: { steel: 0xe6d6ff, fit: GOLD, grip: BLACK, gem: VIOLET, wood: 0x4a3350 },
};
/**
 * Each rarity is a thing of its own, not the same one in another colour: common is plain and handmade, rare is a
 * knight's (blue, gold, a stone), epic is out of a tale (black, gold, violet crystal). What it is stays plain to see.
 */
const byRarity = (common: Build, rare: Build, epic: Build): Build => (k, t) => ({ common, rare, epic })[t](k, t);
type Flat = readonly (readonly [number, number])[];
const moved = (points: Flat, [x, y]: readonly [number, number], size = 1, side = 1): [number, number][] => points.map(([a, b]) => [a * size * side + x, b * size + y]);
/** A cut stone, pointed at both ends, upright from `y0` to `y1`. */
const shard = (x: number, y0: number, y1: number, r: number, z = 0) =>
  new THREE.LatheGeometry([[0.004, y0], [r * 0.8, y0 + (y1 - y0) * 0.22], [r, y0 + (y1 - y0) * 0.6], [0.004, y1]].map(([a, b]) => new THREE.Vector2(a, b)), 6).translate(x, 0, z);
/** Small lights set into both faces of a blade. */
const runes = (k: Kit, ys: readonly number[], z: number, color: number, size = 1) => {
  for (const y of ys) for (const s of [-1, 1]) k.gem([0, y, z * s], [0.02 * size, 0.045 * size, 0.012], color);
};
const hilt = (k: Kit, t: Rarity, wide: number, long = 0.22) => {
  const m = METAL[t];
  k.put(drum([0, -long, 0], [0, 0, 0], 0.035, 0.038, 7), (p) => (Math.floor(p.y * 24 + 50) % 2 ? m.grip : shade(m.grip, 0.7)));
  if (t === 'common') return void k.put(block([0, 0.02, 0], [wide * 1.8, 0.055, 0.07]), m.fit).put(drum([0, -long - 0.055, 0], [0, -long + 0.01, 0], 0.052, 0.045, 7), m.fit);
  if (t === 'rare') {
    k.put(limb([[-wide, 0.05, 0, 0.03], [-wide * 0.4, 0.01, 0, 0.038], [wide * 0.4, 0.01, 0, 0.038], [wide, 0.05, 0, 0.03]], { radial: 6 }), m.fit).put(ball([0, -long - 0.04, 0], 0.06, [0, 0, 0], 8), m.fit);
    for (const x of [-1, 1]) k.put(ball([x * wide, 0.055, 0], 0.042, [0, 0, 0], 7), m.fit);
  } else {
    // Two wings, and a stone for a pommel.
    for (const x of [-1, 1]) k.put(plate(moved([[0, -0.035], [0.55, -0.03], [1, 0.05], [1.3, 0.19], [0.95, 0.12], [0.85, 0.16], [0.6, 0.07], [0.45, 0.1], [0, 0.05]].map(([a, b]) => [a * wide, b] as const), [0, 0.01], 1, x), 0.055, 0, 0.008), m.fit);
    k.put(drum([0, -long - 0.03, 0], [0, -long + 0.01, 0], 0.055, 0.045, 7), m.fit).put(shard(0, -long - 0.14, -long, 0.045), cut(m.gem, 0.5), { glow: true });
  }
  for (const z of [-1, 1]) k.gem([0, 0.02, z * 0.04], t === 'epic' ? [0.05, 0.065, 0.03] : [0.045, 0.045, 0.03], m.gem);
};
const pole = (k: Kit, t: Rarity, from: number, to: number, r = 0.035) => {
  const m = METAL[t];
  k.put(drum([0, from, 0], [0, to, 0], r, r, 7), m.wood).put(drum([0, from - 0.03, 0], [0, from + 0.05, 0], r * 1.35, r * 1.35, 7), m.fit);
  if (t === 'epic') {
    k.put(shard(0, from - 0.13, from, r * 1.15), cut(m.gem, 0.5), { glow: true });
    k.put(drum([0, from + 0.26, 0], [0, from + 0.52, 0], r * 1.2, r * 1.2, 7), (p) => (Math.floor(p.y * 30 + 90) % 2 ? m.grip : shade(m.grip, 0.7)));
    for (const y of [from + 0.24, from + 0.52]) k.put(drum([0, y, 0], [0, y + 0.035, 0], r * 1.4, r * 1.4, 7), m.fit);
    return;
  }
  for (const y of [from + 0.3, from + 0.42]) k.put(drum([0, y, 0], [0, y + 0.07, 0], r * 1.2, r * 1.2, 7), m.grip);
  if (t === 'rare') k.put(drum([0, from + 0.385, 0], [0, from + 0.405, 0], r * 1.4, r * 1.4, 7), m.fit);
};
/** Axe heads: the edge, from its upper corner to its lower one, and the points of the neck above and below. */
const AXES = {
  wedge: { edge: [[0.25, 0.16], [0.29, 0.05], [0.29, -0.07], [0.25, -0.18]], neck: [0.14, 0.075] },
  bearded: { edge: [[0.29, 0.26], [0.37, 0.1], [0.38, -0.08], [0.31, -0.3]], neck: [0.16, 0.1] },
  crescent: { edge: [[0.17, 0.4], [0.32, 0.27], [0.41, 0.07], [0.4, -0.1], [0.31, -0.29], [0.15, -0.43]], neck: [0.17, 0.1] },
} as const;
/** An axe head to +x (`side` −1: to −x), its edge a bright strip along it. */
const axe = (k: Kit, t: Rarity, y: number, size: number, form: keyof typeof AXES, side = 1) => {
  const { edge, neck } = AXES[form];
  const inner = edge.map(([a, b]) => [a - 0.065, b * 0.84] as const);
  const [c, deep] = [METAL[t].steel, 0.045 * size];
  k.put(plate(moved([[0.02, neck[1] * 0.9], [neck[0], neck[1]], ...inner, [neck[0], -neck[1]], [0.02, -neck[1] * 0.9]], [0, y], size, side), deep + 0.012, 0, 0.006), shade(c, 0.8));
  k.put(plate(moved([...edge, ...inner.slice().reverse().map(([a, b]) => [a - 0.01, b] as const)], [0, y], size, side), deep * 0.55, 0, 0.004), tint(c, 0.45));
};
const ribs = (k: Kit, y: number, n: number, points: Flat, thick: number, color: number) => {
  for (let i = 0; i < n; i++) k.place([0, y, 0], [0, (i * Math.PI * 2) / n, 0]).put(plate(points, thick), color);
  k.place();
};
const steelBlade = (k: Kit, t: Rarity, points: readonly (readonly [number, number, number])[], thick = 0.03) => k.put(blade(points, thick), ground(METAL[t].steel));

const ONEHAND: Build[] = [
  // Arming Sword: short and plain; long, with a groove; leaf-shaped, with barbs and lights.
  byRarity(
    (k, t) => (hilt(k, t, 0.13), steelBlade(k, t, [[0.03, -0.055, 0.055], [0.56, -0.05, 0.05], [0.7, 0, 0]])),
    (k, t) => (hilt(k, t, 0.17), steelBlade(k, t, [[0.03, -0.055, 0.055], [0.7, -0.045, 0.045], [0.88, 0, 0]]), k.put(block([0, 0.26, 0], [0.022, 0.4, 0.066]), shade(METAL[t].steel, 0.5), { ink: false })),
    (k, t) => (hilt(k, t, 0.17), steelBlade(k, t, [[0.03, -0.045, 0.045], [0.11, -0.105, 0.105], [0.19, -0.05, 0.05], [0.54, -0.08, 0.08], [0.7, -0.068, 0.068], [0.95, 0, 0]]), runes(k, [0.27, 0.4, 0.53], 0.03, METAL[t].gem)),
  ),
  // Hand Axe.
  byRarity(
    (k, t) => (pole(k, t, -0.4, 0.4), axe(k, t, 0.29, 1, 'wedge'), k.put(block([0, 0.29, 0], [0.09, 0.13, 0.085]), METAL[t].fit)),
    (k, t) => (pole(k, t, -0.4, 0.43), axe(k, t, 0.3, 1, 'bearded'), k.put(block([-0.04, 0.3, 0], [0.15, 0.15, 0.09]), METAL[t].fit).put(spike([0, 0.4, 0], [0, 0.55, 0], 0.045), METAL[t].fit)),
    (k, t) => {
      pole(k, t, -0.4, 0.42);
      axe(k, t, 0.3, 1, 'crescent');
      k.put(spike([-0.03, 0.3, 0], [-0.3, 0.38, 0], 0.06, [0, -0.03, 0], 0.7), METAL[t].steel).put(block([0, 0.3, 0], [0.13, 0.2, 0.1]), METAL[t].fit).put(shard(0, 0.38, 0.62, 0.05), cut(VIOLET, 0.5), { glow: true });
      for (const z of [-1, 1]) k.gem([0, 0.3, z * 0.055], [0.05, 0.075, 0.03], METAL[t].gem);
    },
  ),
  // Flanged Mace: four stout flanges; six and a spike; a cage round a stone.
  byRarity(
    (k, t) => (pole(k, t, -0.42, 0.3), k.put(drum([0, 0.24, 0], [0, 0.52, 0], 0.075, 0.075, 8), METAL[t].fit), ribs(k, 0.38, 4, [[0.04, 0.12], [0.15, 0.1], [0.17, 0], [0.15, -0.1], [0.04, -0.12]], 0.05, METAL[t].steel)),
    (k, t) => (pole(k, t, -0.42, 0.3), k.put(ball([0, 0.4, 0], [0.09, 0.15, 0.09], [0, 0, 0], 8), METAL[t].fit).put(spike([0, 0.5, 0], [0, 0.68, 0], 0.05), METAL[t].steel).put(drum([0, 0.2, 0], [0, 0.25, 0], 0.065, 0.065, 8), METAL[t].fit), ribs(k, 0.4, 6, [[0.05, 0.14], [0.17, 0.09], [0.21, 0], [0.17, -0.09], [0.05, -0.14]], 0.035, METAL[t].steel)),
    (k, t) => {
      pole(k, t, -0.42, 0.24);
      k.put(shard(0, 0.22, 0.62, 0.115), cut(METAL[t].gem, 0.5), { glow: true }).put(drum([0, 0.18, 0], [0, 0.26, 0], 0.05, 0.09, 8), METAL[t].fit);
      ribs(k, 0.42, 5, [[0, 0.3], [0.05, 0.19], [0.17, 0.13], [0.29, 0.03], [0.17, -0.08], [0.05, -0.19], [0.04, -0.15], [0.12, -0.05], [0.15, 0.02], [0.12, 0.09], [0, 0.17]], 0.04, METAL[t].steel);
    },
  ),
  // Broadsword: a slab of steel; gold down the middle; a stone let into the blade.
  byRarity(
    (k, t) => (hilt(k, t, 0.17), steelBlade(k, t, [[0.03, -0.09, 0.09], [0.62, -0.095, 0.095], [0.73, 0, 0]], 0.035)),
    (k, t) => (hilt(k, t, 0.2), steelBlade(k, t, [[0.03, -0.085, 0.085], [0.62, -0.105, 0.105], [0.74, -0.085, 0.085], [0.9, 0, 0]], 0.035), k.put(block([0, 0.28, 0], [0.032, 0.42, 0.08]), METAL[t].fit, { ink: false })),
    (k, t) => (hilt(k, t, 0.2), steelBlade(k, t, [[0.03, -0.06, 0.06], [0.12, -0.15, 0.15], [0.21, -0.085, 0.085], [0.58, -0.14, 0.14], [0.7, -0.15, 0.15], [0.96, 0, 0]], 0.035), k.put(plate([[0, 0.14], [0.055, 0.38], [0, 0.7], [-0.055, 0.38]], 0.075), METAL[t].fit, { ink: false }).gem([0, 0.41, 0], [0.036, 0.22, 0.056], METAL[t].gem)),
  ),
  // War Pick: a miner's; a rider's, with a hammer behind; a raven's beak.
  byRarity(
    (k, t) => (pole(k, t, -0.42, 0.42), k.put(spike([0, 0.35, 0], [0.33, 0.27, 0], 0.055, [0.02, 0.03, 0], 0.7), METAL[t].steel).put(spike([0, 0.35, 0], [-0.2, 0.33, 0], 0.055, [0, 0.01, 0], 0.7), METAL[t].steel).put(block([0, 0.35, 0], [0.1, 0.14, 0.1]), METAL[t].fit)),
    (k, t) => (pole(k, t, -0.42, 0.42), k.put(spike([0, 0.34, 0], [0.42, 0.2, 0], 0.065, [0.02, 0.05, 0], 0.7), METAL[t].steel).put(block([-0.11, 0.34, 0], [0.14, 0.11, 0.11]), METAL[t].steel).put(block([-0.2, 0.34, 0], [0.06, 0.15, 0.15]), METAL[t].fit).put(block([0, 0.34, 0], [0.11, 0.17, 0.12]), METAL[t].fit).put(spike([0, 0.4, 0], [0, 0.56, 0], 0.04), METAL[t].fit)),
    (k, t) => {
      pole(k, t, -0.42, 0.4);
      k.put(limb([[0, 0.38, 0, 0.09, 0.07], [0.2, 0.42, 0, 0.075, 0.05], [0.38, 0.32, 0, 0.045, 0.03], [0.45, 0.14, 0, 0.005]], { radial: 5, steps: 2, round: 0.3 }), METAL[t].steel);
      // Feathers behind.
      for (const [y, long] of [[0.45, 0.27], [0.37, 0.31], [0.29, 0.25]]) k.put(plate([[0, y - 0.035], [-long * 0.7, y - 0.02], [-long, y + 0.06], [-long * 0.6, y + 0.045], [0, y + 0.035]], 0.05, 0, 0.006), METAL[t].fit);
      k.put(ball([0.01, 0.37, 0], [0.1, 0.12, 0.085], [0, 0, 0], 8), METAL[t].grip);
      for (const z of [-1, 1]) k.gem([0.05, 0.4, z * 0.08], [0.035, 0.035, 0.025], METAL[t].gem);
    },
  ),
  // Falchion: a big knife; a sabre; a dragon's claw.
  byRarity(
    (k, t) => (hilt(k, t, 0.11), steelBlade(k, t, [[0.03, -0.04, 0.05], [0.3, -0.045, 0.075], [0.52, -0.04, 0.13], [0.64, -0.01, 0.13], [0.72, 0.1, 0.11]])),
    (k, t) => (hilt(k, t, 0.14), steelBlade(k, t, [[0.03, -0.04, 0.045], [0.26, -0.055, 0.05], [0.48, -0.03, 0.09], [0.68, 0.04, 0.15], [0.9, 0.2, 0.21]])),
    (k, t) => {
      hilt(k, t, 0.15);
      for (const [y, x] of [[0.3, -0.05], [0.45, -0.05], [0.59, -0.02]]) k.put(plate([[x + 0.06, y - 0.05], [x - 0.12, y + 0.1], [x + 0.06, y + 0.05]], 0.03), METAL[t].fit);
      steelBlade(k, t, [[0.03, -0.045, 0.05], [0.2, -0.07, 0.07], [0.42, -0.07, 0.15], [0.62, -0.03, 0.24], [0.76, 0.06, 0.26], [0.96, 0.28, 0.29]]);
      for (const z of [-1, 1]) for (const [x, y] of [[0.0, 0.2], [0.035, 0.37], [0.09, 0.54]]) k.gem([x, y, z * 0.03], [0.02, 0.05, 0.012], METAL[t].gem);
    },
  ),
  // One of a kind, the same whatever its rarity.
  (k) => {
    // Sharktooth Club: a paddle of dark wood, teeth all along its edges.
    k.put(drum([0, -0.24, 0], [0, 0.02, 0], 0.034, 0.038, 7), (p) => (Math.floor(p.y * 24 + 50) % 2 ? TAN : 0x8d6a3c)).put(ball([0, -0.27, 0], 0.055, [0, 0, 0], 7), 0x5a3420);
    for (const s of [-1, 1]) for (const [x, y, a] of [[0.1, 0.16, 0.15], [0.125, 0.27, 0.1], [0.14, 0.38, 0.05], [0.145, 0.49, 0], [0.13, 0.6, -0.25], [0.085, 0.69, -0.8]]) k.place([s * x, y, 0], [0, 0, -s * a]).put(plate([[0, -0.05], [s * 0.095, 0.02], [0, 0.05]], 0.028), 0xf2ead6);
    k.place().put(plate([[-0.04, 0], [0.04, 0], [0.115, 0.16], [0.155, 0.45], [0.12, 0.66], [0.04, 0.73], [-0.04, 0.73], [-0.12, 0.66], [-0.155, 0.45], [-0.115, 0.16]], 0.05, 0, 0.008), 0x6b3f24);
    for (const z of [-1, 1]) for (const y of [0.24, 0.36, 0.48]) k.put(plate([[-0.085, 0], [0, 0.05], [0.085, 0], [0, -0.05]], 0.012, z * 0.036).translate(0, y, 0), 0xb98a55, { ink: false });
  },
  (k) => {
    // Khopesh: straight, then swept round like a sickle.
    k.put(drum([0, -0.24, 0], [0, 0.0, 0], 0.036, 0.036, 7), (p) => (Math.floor(p.y * 24 + 50) % 2 ? 0x1f4f58 : GOLD)).put(ball([0, -0.27, 0], [0.065, 0.045, 0.05], [0, 0, 0], 8), GOLD).put(drum([0, -0.01, 0], [0, 0.05, 0], 0.06, 0.05, 8), GOLD);
    k.put(blade([[0.04, -0.035, 0.035], [0.3, -0.035, 0.035], [0.38, -0.05, 0.05], [0.5, 0.03, 0.17], [0.64, 0.1, 0.27], [0.78, 0.09, 0.27], [0.9, 0.0, 0.18], [0.98, -0.1, -0.06]], 0.03), ground(BRONZE));
    for (const y of [0.14, 0.24]) k.put(block([0, y, 0], [0.09, 0.025, 0.07]), GOLD);
  },
  (k) => {
    // Duelist's Rapier: a needle behind a basket of steel.
    k.put(drum([0, -0.22, 0], [0, 0, 0], 0.03, 0.033, 7), (p) => (Math.floor(p.y * 30 + 50) % 2 ? 0x7a1f2a : 0x3b1218)).put(ball([0, -0.26, 0], 0.05, [0, 0, 0], 8), SILVER);
    k.put(blade([[0.03, -0.028, 0.028], [0.85, -0.018, 0.018], [1.02, 0, 0]], 0.02), ground(0xc6cedb));
    k.put(new THREE.LatheGeometry([[0.03, 0.05], [0.09, 0.045], [0.14, 0.0], [0.155, -0.04], [0.14, -0.035], [0.09, 0.02], [0.03, 0.03]].reverse().map(([a, b]) => new THREE.Vector2(a, b)), 12), STEEL);
    k.put(drum([-0.2, 0.06, 0], [0.2, 0.06, 0], 0.018, 0.018, 6), SILVER);
    for (const x of [-1, 1]) k.put(ball([x * 0.2, 0.06, 0], 0.032, [0, 0, 0], 7), GOLD);
    k.put(limb([[0.14, -0.02, 0, 0.018], [0.15, -0.12, 0, 0.018], [0.09, -0.22, 0, 0.018], [0.02, -0.255, 0, 0.018]], { radial: 5 }), STEEL);
  },
  (k) => {
    // Morning Star.
    pole(k, 'common', -0.42, 0.32);
    k.put(drum([0, 0.2, 0], [0, 0.32, 0], 0.045, 0.07, 8), 0x565f74).put(ball([0, 0.45, 0], 0.15, [0, 0, 0], 9), 0x565f74);
    for (const [e, n, off] of [[0, 6, 0], [0.8, 4, 0.5], [-0.75, 4, 0.5], [1.57, 1, 0]]) for (let i = 0; i < n; i++) {
      const a = off + (i / n) * TURN;
      const d: V = [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)];
      k.put(spike([d[0] * 0.12, 0.45 + d[1] * 0.12, d[2] * 0.12], [d[0] * 0.275, 0.45 + d[1] * 0.275, d[2] * 0.275], 0.045), SILVER);
    }
  },
];
const TWOHAND: Build[] = [
  // Greataxe: one blade; two; two moons round a stone.
  byRarity(
    (k, t) => (pole(k, t, -0.85, 0.72), axe(k, t, 0.5, 1.45, 'wedge'), k.put(block([-0.03, 0.5, 0], [0.18, 0.2, 0.11]), METAL[t].fit)),
    (k, t) => (pole(k, t, -0.85, 0.72), axe(k, t, 0.5, 1.25, 'bearded'), axe(k, t, 0.5, 1.25, 'bearded', -1), k.put(spike([0, 0.7, 0], [0, 0.95, 0], 0.05), METAL[t].fit).put(block([0, 0.5, 0], [0.12, 0.26, 0.11]), METAL[t].fit)),
    (k, t) => {
      pole(k, t, -0.85, 0.66);
      for (const s of [-1, 1]) axe(k, t, 0.5, 1.25, 'crescent', s);
      k.put(plate([[0, 0.24], [0.12, 0], [0, -0.24], [-0.12, 0]], 0.12, 0, 0.01).translate(0, 0.5, 0), METAL[t].fit).put(shard(0, 0.68, 1.02, 0.06), cut(METAL[t].gem, 0.5), { glow: true });
      for (const z of [-1, 1]) k.gem([0, 0.5, z * 0.075], [0.065, 0.13, 0.04], METAL[t].gem);
    },
  ),
  // Greatsword: plain; with lugs over the grip; a blade like a flame.
  byRarity(
    (k, t) => (hilt(k, t, 0.24, 0.38), steelBlade(k, t, [[0.03, -0.075, 0.075], [1.0, -0.065, 0.065], [1.16, 0, 0]], 0.035)),
    (k, t) => (hilt(k, t, 0.28, 0.4), steelBlade(k, t, [[0.03, -0.08, 0.08], [0.16, -0.15, 0.15], [0.24, -0.085, 0.085], [1.15, -0.07, 0.07], [1.36, 0, 0]], 0.035), k.put(block([0, 0.55, 0], [0.028, 0.62, 0.078]), METAL[t].fit, { ink: false })),
    (k, t) => {
      hilt(k, t, 0.26, 0.4);
      const wave = Array.from({ length: 9 }, (_, i) => {
        const [y, x, w] = [0.28 + i * 0.115, (i % 2 ? 1 : -1) * 0.028, 0.098 - i * 0.0035];
        return [y, x - w, x + w] as const;
      });
      steelBlade(k, t, [[0.03, -0.07, 0.07], [0.13, -0.18, 0.18], [0.2, -0.075, 0.075], ...wave, [1.4, 0, 0]], 0.035);
      runes(k, [0.36, 0.54, 0.72, 0.9], 0.034, METAL[t].gem, 1.25);
    },
  ),
  // Warhammer: a smith's; a knight's, with a beak; one that holds a stone.
  byRarity(
    (k, t) => (pole(k, t, -0.85, 0.7), k.put(block([0, 0.56, 0], [0.36, 0.2, 0.2]), METAL[t].steel).put(block([0, 0.56, 0], [0.12, 0.23, 0.23]), METAL[t].fit)),
    (k, t) => (pole(k, t, -0.85, 0.7), k.put(block([0.02, 0.56, 0], [0.34, 0.22, 0.22]), METAL[t].steel).put(block([0.23, 0.56, 0], [0.09, 0.29, 0.29]), METAL[t].fit).put(block([0, 0.56, 0], [0.09, 0.25, 0.25]), METAL[t].fit).put(spike([-0.12, 0.57, 0], [-0.48, 0.46, 0], 0.1, [0, 0.04, 0]), METAL[t].steel).put(spike([0, 0.68, 0], [0, 0.88, 0], 0.05), METAL[t].fit)),
    (k, t) => {
      pole(k, t, -0.85, 0.5);
      k.put(block([0, 0.58, 0], [0.36, 0.23, 0.23]), cut(METAL[t].gem, 0.5), { glow: true });
      for (const s of [-1, 1]) {
        k.put(block([s * 0.23, 0.58, 0], [0.13, 0.33, 0.33]), METAL[t].steel).put(block([s * 0.15, 0.58, 0], [0.045, 0.37, 0.37]), METAL[t].fit);
        for (const [y, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.put(block([s * 0.07, 0.58 + y * 0.115, z * 0.115], [0.15, 0.045, 0.045]), METAL[t].fit);
      }
      k.put(drum([0, 0.42, 0], [0, 0.49, 0], 0.055, 0.1, 8), METAL[t].fit).put(drum([0, 0.67, 0], [0, 0.74, 0], 0.1, 0.05, 8), METAL[t].fit).put(shard(0, 0.7, 0.94, 0.05), cut(METAL[t].gem, 0.5), { glow: true });
    },
  ),
  // Halberd.
  byRarity(
    (k, t) => (pole(k, t, -1, 0.75), k.put(spike([0, 0.7, 0], [0, 1.05, 0], 0.045), METAL[t].steel), axe(k, t, 0.58, 1.15, 'wedge'), k.put(block([0, 0.58, 0], [0.1, 0.18, 0.09]), METAL[t].fit)),
    (k, t) => (pole(k, t, -1, 0.75), steelBlade(k, t, [[0.7, -0.05, 0.05], [0.84, -0.075, 0.075], [1.17, 0, 0]]), axe(k, t, 0.6, 1.1, 'bearded'), k.put(spike([0, 0.63, 0], [-0.34, 0.5, 0], 0.06, [0, 0.04, 0]), METAL[t].steel).put(block([0, 0.6, 0], [0.1, 0.22, 0.09]), METAL[t].fit).put(limb([[-0.1, 0.32, 0, 0.012], [0, 0.44, 0, 0.055], [0.1, 0.32, 0, 0.012]], { radial: 6 }), METAL[t].grip)),
    (k, t) => {
      pole(k, t, -1, 0.72);
      steelBlade(k, t, [[0.7, -0.04, 0.04], [0.8, -0.1, 0.1], [0.88, -0.05, 0.05], [1.0, -0.075, 0.075], [1.26, 0, 0]]);
      axe(k, t, 0.55, 1.1, 'crescent');
      k.put(limb([[0, 0.55, 0, 0.055, 0.04], [-0.2, 0.62, 0, 0.05, 0.035], [-0.34, 0.5, 0, 0.035, 0.025], [-0.33, 0.34, 0, 0.005]], { radial: 5, steps: 2, round: 0.3 }), METAL[t].steel).put(plate([[0, 0.18], [0.09, 0], [0, -0.18], [-0.09, 0]], 0.1, 0, 0.008).translate(0, 0.55, 0), METAL[t].fit);
      for (const z of [-1, 1]) k.gem([0, 0.55, z * 0.06], [0.045, 0.09, 0.03], METAL[t].gem);
    },
  ),
  // Maul: a log; steel, banded; black stone with crystal breaking out of it.
  byRarity(
    (k, t) => (pole(k, t, -0.85, 0.7, 0.042), k.put(drum([-0.3, 0.56, 0], [0.3, 0.56, 0], 0.18, 0.18, 9), 0x7c5434).put(drum([-0.31, 0.56, 0], [-0.305, 0.56, 0], 0.145, 0.145, 9), TAN, { ink: false }).put(drum([0.305, 0.56, 0], [0.31, 0.56, 0], 0.145, 0.145, 9), TAN, { ink: false }), [-0.19, 0.19].forEach((x) => k.put(drum([x - 0.035, 0.56, 0], [x + 0.035, 0.56, 0], 0.195, 0.195, 9), METAL[t].fit))),
    (k, t) => {
      pole(k, t, -0.85, 0.7, 0.042);
      k.put(drum([-0.2, 0.56, 0], [0.2, 0.56, 0], 0.16, 0.16, 8), METAL[t].grip).put(drum([-0.05, 0.56, 0], [0.05, 0.56, 0], 0.18, 0.18, 8), METAL[t].fit).put(drum([0, 0.7, 0], [0, 0.8, 0], 0.06, 0.03, 8), METAL[t].fit);
      for (const s of [-1, 1]) k.put(drum([s * 0.18, 0.56, 0], [s * 0.34, 0.56, 0], 0.17, 0.215, 8), METAL[t].steel).put(drum([s * 0.17, 0.56, 0], [s * 0.21, 0.56, 0], 0.195, 0.195, 8), METAL[t].fit).gem([0, 0.56, s * 0.18], [0.045, 0.07, 0.03], METAL[t].gem);
    },
    (k, t) => {
      pole(k, t, -0.85, 0.7, 0.042);
      k.put(limb([[-0.27, 0.56, 0, 0.16], [-0.1, 0.56, 0, 0.215], [0.12, 0.57, 0, 0.21], [0.27, 0.56, 0, 0.15]], { radial: 7, steps: 1, round: 0.3 }), 0x57506a);
      for (const s of [-1, 1]) {
        k.put(drum([s * 0.15, 0.56, 0], [s * 0.2, 0.56, 0], 0.225, 0.215, 7), METAL[t].fit);
        for (const [y, z, long, r] of [[0, 0, 0.24, 0.085], [0.1, 0.05, 0.16, 0.055], [-0.09, 0.06, 0.17, 0.055], [-0.03, -0.1, 0.16, 0.055]]) k.put(shard(0, 0, long, r).rotateZ((-s * Math.PI) / 2).translate(s * 0.23, 0.56 + y, z), cut(METAL[t].gem, 0.5), { glow: true });
      }
      for (const [x, z] of [[-0.05, 0.03], [0.06, -0.03]]) k.put(shard(x, 0.72, 0.9 - Math.abs(x), 0.05, z), cut(METAL[t].gem, 0.5), { glow: true });
    },
  ),
  // Spear-Staff: a point bound on; winged, with a tassel; three points round a stone.
  byRarity(
    (k, t) => (pole(k, t, -1.05, 0.78), steelBlade(k, t, [[0.74, -0.03, 0.03], [0.84, -0.08, 0.08], [1.1, 0, 0]]), [0.62, 0.67, 0.72].forEach((y) => k.put(hoop([0, y, 0], 0.036, 0.018), TAN))),
    (k, t) => {
      pole(k, t, -1.05, 0.75);
      steelBlade(k, t, [[0.78, -0.04, 0.04], [0.92, -0.115, 0.115], [1.3, 0, 0]], 0.04);
      for (const s of [-1, 1]) k.put(plate(moved([[0, -0.03], [0.1, -0.01], [0.2, 0.1], [0.09, 0.06], [0, 0.05]], [0, 0.74], 1, s), 0.05, 0, 0.006), METAL[t].fit);
      k.put(drum([0, 0.66, 0], [0, 0.82, 0], 0.055, 0.045, 7), METAL[t].fit).put(limb([[-0.1, 0.46, 0, 0.012], [0, 0.63, 0, 0.055], [0.1, 0.46, 0, 0.012]], { radial: 6 }), METAL[t].grip);
    },
    (k, t) => {
      pole(k, t, -1.05, 0.72);
      steelBlade(k, t, [[0.86, -0.03, 0.03], [0.98, -0.085, 0.085], [1.38, 0, 0]], 0.04);
      for (const s of [-1, 1]) k.put(limb([[0, 0.72, 0, 0.05, 0.035], [s * 0.17, 0.76, 0, 0.045, 0.03], [s * 0.2, 0.94, 0, 0.035, 0.025], [s * 0.13, 1.14, 0, 0.005]], { radial: 5, steps: 2, round: 0.3 }), METAL[t].steel);
      k.put(ball([0, 0.76, 0], [0.08, 0.08, 0.07], [0, 0, 0], 8), METAL[t].fit).put(shard(0, 0.7, 0.96, 0.065), cut(METAL[t].gem, 0.5), { glow: true }).put(limb([[-0.09, 0.44, 0, 0.012], [0, 0.64, 0, 0.055], [0.09, 0.44, 0, 0.012]], { radial: 6 }), 0x7a3fb8);
    },
  ),
  // One of a kind, the same whatever its rarity.
  (k) => {
    // Reaper's Scythe.
    k.put(limb([[0.02, -0.85, 0, 0.034], [-0.05, -0.35, 0, 0.036], [-0.03, 0.2, 0, 0.038], [0.02, 0.78, 0, 0.042]], { radial: 7 }), 0x4a3426);
    for (const y of [-0.3, 0.02]) k.put(limb([[-0.05, y, 0, 0.026], [-0.16, y + 0.03, 0, 0.026], [-0.2, y + 0.1, 0, 0.03]], { radial: 5 }), 0x2f221a);
    k.put(plate([[-0.05, 0.86], [0.17, 0.89], [0.41, 0.82], [0.62, 0.63], [0.74, 0.34], [0.55, 0.56], [0.36, 0.68], [0.17, 0.72], [-0.05, 0.7]], 0.036, 0, 0.005), 0x565f74);
    k.put(plate([[0.09, 0.725], [0.17, 0.735], [0.36, 0.7], [0.57, 0.58], [0.74, 0.34], [0.55, 0.525], [0.36, 0.65], [0.17, 0.69], [0.09, 0.69]], 0.022, 0, 0.003), 0xe2e8f2);
    k.put(block([0.01, 0.78, 0], [0.13, 0.2, 0.1]), IRON).put(spike([-0.03, 0.8, 0], [-0.2, 0.84, 0], 0.05), IRON).put(drum([0.02, -0.92, 0], [0.02, -0.82, 0], 0.045, 0.045, 7), IRON);
  },
  (k) => {
    // Trident: bronze gone green, bound in cord.
    const sea = 0x4f9484;
    k.put(drum([0, -0.95, 0], [0, 0.5, 0], 0.034, 0.034, 8), 0x3f5a58);
    for (const y of [-0.3, -0.22, -0.14, 0.12, 0.2]) k.put(drum([0, y, 0], [0, y + 0.05, 0], 0.044, 0.044, 7), 0xd9bd86);
    k.put(drum([0, 0.42, 0], [0, 0.56, 0], 0.05, 0.07, 8), BRONZE).put(spike([0, -0.93, 0], [0, -1.05, 0], 0.045), BRONZE);
    for (const x of [-1, 1]) k.put(limb([[0, 0.54, 0, 0.045], [x * 0.17, 0.58, 0, 0.042], [x * 0.21, 0.74, 0, 0.038], [x * 0.19, 0.92, 0, 0.032]], { radial: 6 }), sea);
    k.put(drum([0, 0.54, 0], [0, 0.98, 0], 0.042, 0.034, 6), sea);
    for (const [x, y] of [[-0.19, 0.9], [0, 0.96], [0.19, 0.9]]) k.put(plate([[0, 0.24], [0.075, -0.02], [0.025, 0.02], [-0.025, 0.02], [-0.075, -0.02]], 0.035, 0, 0.006).translate(x, y, 0), BRONZE);
  },
  (k) => {
    // Giant's Jawbone, teeth and all.
    k.put(drum([0, -0.42, 0], [0, 0.06, 0], 0.045, 0.05, 7), (p) => (Math.floor(p.y * 18 + 50) % 2 ? 0x5a3420 : 0x7c4a2c)).put(ball([0, -0.46, 0], [0.09, 0.07, 0.07], [0, 0, 0], 7), 0xd9cba8);
    for (const [i, [x, y]] of [[0.17, 0.28], [0.21, 0.43], [0.23, 0.58], [0.225, 0.73], [0.19, 0.88]].entries()) k.place([x, y, 0], [0, 0, -1.35 + i * 0.16]).put(spike([0, 0, 0], [0, 0.17 - (i % 2) * 0.03, 0], 0.062, [0.015, 0, 0]), 0xf6f0df);
    k.place().put(plate([[-0.05, 0], [0.06, 0], [0.13, 0.12], [0.2, 0.3], [0.255, 0.58], [0.22, 0.86], [0.1, 1.08], [-0.06, 1.16], [0.0, 0.92], [0.02, 0.7], [-0.04, 0.42], [-0.13, 0.26], [-0.16, 0.12]], 0.085, 0, 0.014), 0xd9cba8);
    for (const [y0, y1, x] of [[0.42, 0.62, 0.11], [0.7, 0.86, 0.11]]) k.put(block([x, (y0 + y1) / 2, 0], [0.016, y1 - y0, 0.12], [0, 0, -0.08]), 0x8f7d58, { ink: false });
    for (let i = 0; i < 3; i++) k.put(block([-0.01, 0.06 + i * 0.05, 0], [0.24 - i * 0.02, 0.035, 0.13], [0, 0, i % 2 ? 0.14 : -0.1]), 0x7c4a2c);
  },
  (k) => {
    // Anvil Hammer: somebody was short of a hammer.
    const iron = 0x565f74;
    k.put(drum([0, -0.85, 0], [0, 0.4, 0], 0.045, 0.045, 7), 0x6b4428);
    for (let i = 0; i < 5; i++) k.put(drum([0, -0.62 + i * 0.07, 0], [0, -0.57 + i * 0.07, 0], 0.055, 0.055, 7), i % 2 ? 0x3b2a20 : 0x5a3f2c);
    k.put(drum([0, -0.9, 0], [0, -0.8, 0], 0.06, 0.06, 7), iron).put(drum([0, 0.32, 0], [0, 0.42, 0], 0.075, 0.075, 8), BRONZE);
    k.put(plate([[-0.2, 0.4], [0.2, 0.4], [0.17, 0.48], [0.1, 0.53], [0.12, 0.6], [0.24, 0.64], [0.24, 0.8], [-0.24, 0.8], [-0.24, 0.64], [-0.12, 0.6], [-0.1, 0.53], [-0.17, 0.48]], 0.2, 0, 0.01), iron);
    k.put(limb([[0.22, 0.72, 0, 0.078, 0.1], [0.38, 0.735, 0, 0.055, 0.07], [0.52, 0.77, 0, 0.012]], { radial: 7, steps: 1 }), iron).put(block([-0.02, 0.808, 0], [0.42, 0.02, 0.17]), 0xc6cedb, { ink: false });
    for (const z of [-1, 1]) k.put(block([0, 0.6, z * 0.112], [0.05, 0.34, 0.02], [0, 0, 0.6]), BRONZE).put(block([0, 0.6, z * 0.112], [0.05, 0.34, 0.02], [0, 0, -0.6]), BRONZE);
  },
];
const leaf = (k: Kit, x: number, y: number, turn: number, color = 0x5cae4a, size = 1) => k.put(ball([x, y, 0], [0.09 * size, 0.05 * size, 0.03], [0, 0, turn], 6), color);
const star = (n: number, long: number, short: number, y: number) => Array.from({ length: n * 2 }, (_, i) => [Math.sin((i * Math.PI) / n) * (i % 2 ? short : long), y + Math.cos((i * Math.PI) / n) * (i % 2 ? short : long)] as [number, number]);
const flame = (k: Kit, y: number, tongues: readonly (readonly [x: number, h: number, r: number])[], low: number, high: number) => {
  for (const [x, h, r] of tongues) k.put(limb([[x * 0.5, y, 0, r * 0.8], [x, y + h * 0.35, 0, r], [x * 1.2, y + h, 0, 0.006]], { radial: 6 }), (p) => (p.y > y + 0.18 ? high : low), { glow: true });
};
const STAVES: Build[] = [
  // Oak Staff: a stick with a sprig; a branch with acorns; a tree in flower.
  byRarity(
    (k, t) => (k.put(limb([[0, -1, 0, 0.035], [0.02, -0.3, 0, 0.04], [-0.02, 0.4, 0, 0.05], [0.02, 0.8, 0, 0.075], [0, 0.95, 0, 0.09]], { radial: 7 }), METAL[t].wood).put(spike([0.03, 0.68, 0], [0.22, 0.86, 0], 0.035), METAL[t].wood), leaf(k, 0.24, 0.89, 0.7)),
    (k, t) => {
      k.put(limb([[0, -1, 0, 0.035], [0.02, -0.3, 0, 0.04], [-0.02, 0.4, 0, 0.05], [0, 0.66, 0, 0.065]], { radial: 7 }), METAL[t].wood);
      for (const s of [-1, 1]) {
        k.put(limb([[0, 0.62, 0, 0.055], [s * 0.13, 0.78, 0, 0.045], [s * 0.11, 0.95, 0, 0.03], [s * 0.008, 1.06, 0, 0.012]], { radial: 6 }), METAL[t].wood);
        leaf(k, s * 0.23, 0.82, s * 0.6);
        leaf(k, s * 0.19, 0.98, s * 1.1, 0x7cc85e, 0.85);
      }
      k.put(ball([0, 0.83, 0], [0.055, 0.075, 0.055], [0, 0, 0], 8), METAL[t].fit).put(ball([0, 0.88, 0], [0.065, 0.035, 0.065], [0, 0, 0], 8), shade(METAL[t].wood, 0.8)).put(drum([0, 0.89, 0], [0, 1.06, 0], 0.012, 0.012, 5), METAL[t].wood);
      for (const y of [0.42, 0.52]) k.put(hoop([0, y, 0], 0.06, 0.022), METAL[t].fit);
    },
    (k, t) => {
      k.put(limb([[0, -1, 0, 0.03], [0.03, -0.3, 0, 0.042], [-0.03, 0.3, 0, 0.055], [0, 0.6, 0, 0.075]], { radial: 7 }), METAL[t].wood);
      // Two roots climbing it.
      for (const s of [-1, 1]) k.put(limb(Array.from({ length: 7 }, (_, i): LimbPoint => [Math.cos(i * 1.3) * 0.06 * s, 0.0 + i * 0.09, Math.sin(i * 1.3) * 0.06 * s, 0.018]), { radial: 5 }), METAL[t].fit);
      for (const [x, y, x2, y2] of [[-0.2, 0.76, -0.24, 1.0], [0.2, 0.76, 0.24, 1.0], [-0.07, 0.84, -0.1, 1.12], [0.07, 0.84, 0.1, 1.12]]) k.put(limb([[0, 0.56, 0, 0.05], [x, y, 0, 0.035], [x2, y2, 0, 0.01]], { radial: 5 }), METAL[t].wood);
      for (const [x, y, r] of [[-0.25, 1.0, 0.075], [0.25, 1.0, 0.075], [-0.1, 1.12, 0.075], [0.1, 1.12, 0.075], [0, 0.99, 0.09]]) {
        for (let i = 0; i < 5; i++) k.put(ball([x + Math.sin(i * 1.257) * r * 0.7, y + Math.cos(i * 1.257) * r * 0.7, 0.01], [r * 0.55, r * 0.55, 0.03], [0, 0, 0], 6), i % 2 ? 0xc48cff : 0xdcb8ff, { ink: i % 2 === 0 });
        for (const z of [-1, 1]) k.gem([x, y, 0.01 + z * 0.032], [r * 0.32, r * 0.32, 0.018], 0xffe07a);
      }
    },
  ),
  // Crystal Staff: a chip tied on; a stone in claws; a cluster in a crown.
  byRarity(
    (k, t) => (pole(k, t, -1, 0.72), k.put(shard(0, 0.66, 1.0, 0.085), cut(0x7fe0ff, 0.5), { glow: true }), [0.6, 0.66, 0.72].forEach((y, i) => k.put(hoop([0, y, 0], 0.042 + i * 0.012, 0.02), TAN))),
    (k, t) => {
      pole(k, t, -1, 0.62);
      for (let i = 0; i < 3; i++) {
        const [x, z] = [Math.sin(i * 2.094 + 0.5), Math.cos(i * 2.094 + 0.5)];
        k.put(limb([[0, 0.56, 0, 0.045], [x * 0.14, 0.7, z * 0.14, 0.036], [x * 0.14, 0.88, z * 0.14, 0.012]], { radial: 5 }), METAL[t].fit);
      }
      k.put(shard(0, 0.6, 1.16, 0.115), cut(METAL[t].gem, 0.5), { glow: true }).put(drum([0, 0.5, 0], [0, 0.58, 0], 0.045, 0.06, 7), METAL[t].fit);
    },
    (k, t) => {
      pole(k, t, -1, 0.56);
      const c = cut(METAL[t].gem, 0.5);
      k.put(shard(0, 0.58, 1.26, 0.12), c, { glow: true });
      for (let i = 0; i < 5; i++) k.put(shard(0, 0, 0.3 + (i % 2) * 0.12, 0.055).rotateZ(-0.5).translate(0.07, 0.62, 0).rotateY(i * 1.257 + 0.3), i % 2 ? c : cut(0xe2a6ff, 0.5), { glow: true });
      k.put(drum([0, 0.5, 0], [0, 0.64, 0], 0.05, 0.13, 8), METAL[t].fit);
      for (let i = 0; i < 5; i++) k.put(plate([[-0.035, 0], [0.035, 0], [0, 0.13]], 0.025).rotateX(0.25).translate(0, 0.62, 0.12).rotateY(i * 1.257 + 0.93), METAL[t].fit);
    },
  ),
  // Rune Staff: a ring; a compass; rings within rings.
  byRarity(
    (k, t) => {
      pole(k, t, -1, 0.74, 0.042);
      k.put(new THREE.TorusGeometry(0.16, 0.04, 5, 10).translate(0, 0.88, 0), 0x8d93a0).put(drum([0, 0.74, 0], [0, 1.02, 0], 0.014, 0.014, 5), IRON).gem([0, 0.88, 0], [0.065, 0.09, 0.05], GREEN_GEM);
      for (const y of [0.15, 0.35]) k.gem([0, y, 0.042], [0.02, 0.05, 0.015], GREEN_GEM);
    },
    (k, t) => {
      pole(k, t, -1, 0.7, 0.045);
      for (let i = 0; i < 8; i++) k.put(plate([[-0.045, 0], [0, i % 2 ? 0.09 : 0.17], [0.045, 0]], 0.04).translate(0, 0.21, 0).rotateZ((i * Math.PI) / 4).translate(0, 0.9, 0), METAL[t].fit);
      k.put(new THREE.TorusGeometry(0.2, 0.045, 5, 16).translate(0, 0.9, 0), METAL[t].steel).put(drum([0, 0.72, 0], [0, 1.08, 0], 0.014, 0.014, 5), METAL[t].fit).put(drum([-0.18, 0.9, 0], [0.18, 0.9, 0], 0.014, 0.014, 5), METAL[t].fit).gem([0, 0.9, 0], [0.085, 0.12, 0.06], METAL[t].gem);
      for (const y of [-0.1, 0.1, 0.3, 0.5]) k.gem([0, y, 0.05], [0.02, 0.05, 0.015], METAL[t].gem);
    },
    (k, t) => {
      pole(k, t, -1, 0.69, 0.045);
      k.put(new THREE.TorusGeometry(0.26, 0.032, 5, 18).translate(0, 0.93, 0), METAL[t].fit).put(new THREE.TorusGeometry(0.21, 0.024, 5, 16).rotateY(1.1).rotateZ(0.5).translate(0, 0.93, 0), METAL[t].steel).put(new THREE.TorusGeometry(0.17, 0.02, 5, 14).rotateX(1.2).rotateZ(-0.4).translate(0, 0.93, 0), METAL[t].fit).put(shard(0, 0.78, 1.08, 0.075), cut(METAL[t].gem, 0.5), { glow: true });
      for (const s of [-1, 1]) k.put(limb([[0, 0.5, 0, 0.045, 0.03], [s * 0.17, 0.58, 0, 0.04, 0.028], [s * 0.36, 0.78, 0, 0.032, 0.022], [s * 0.36, 1.0, 0, 0.005]], { radial: 5, steps: 2 }), METAL[t].fit);
      k.put(shard(0, 1.16, 1.36, 0.045), cut(METAL[t].gem, 0.5), { glow: true });
      for (const y of [-0.1, 0.06, 0.22, 0.38]) for (const z of [-1, 1]) k.gem([0, y, z * 0.05], [0.024, 0.055, 0.015], METAL[t].gem);
    },
  ),
  // Gnarled Staff: a crook with an amber on a string; a snail's curl; two roots wound together.
  byRarity(
    (k) => k.put(limb([[0, -1, 0, 0.03], [0.07, -0.5, 0, 0.038], [-0.04, 0, 0, 0.042], [0.05, 0.45, 0, 0.05], [-0.02, 0.8, 0, 0.052], [0.08, 0.97, 0, 0.042], [0.22, 0.95, 0, 0.022]], { radial: 7 }), 0x7a5236).put(drum([0.2, 0.8, 0], [0.2, 0.95, 0], 0.009, 0.009, 4), TAN, { ink: false }).gem([0.2, 0.76, 0], [0.055, 0.065, 0.055], AMBER, true),
    (k, t) => k.put(limb([[0, -1, 0, 0.03], [0.08, -0.5, 0, 0.04], [-0.05, 0, 0, 0.045], [0.06, 0.45, 0, 0.055], [-0.04, 0.78, 0, 0.062], [0.06, 1.03, 0, 0.056], [0.28, 1.03, 0, 0.046], [0.34, 0.85, 0, 0.036], [0.22, 0.74, 0, 0.026], [0.11, 0.8, 0, 0.012]], { radial: 7 }), 0x6a4530).gem([0.17, 0.89, 0], [0.095, 0.095, 0.08], METAL[t].gem, true).put(hoop([0.04, 0.42, 0], 0.062, 0.022), METAL[t].fit).put(hoop([0.02, 0.52, 0], 0.066, 0.022), METAL[t].fit),
    (k, t) => {
      for (const s of [-1, 1]) {
        k.put(limb(Array.from({ length: 9 }, (_, i): LimbPoint => [Math.cos(i * 1.15) * 0.05 * s, -1 + i * 0.2, Math.sin(i * 1.15) * 0.05 * s, 0.03 + i * 0.0025]), { radial: 6 }), s < 0 ? 0x5a3b2c : METAL[t].wood);
        k.put(limb([[0, 0.56, 0, 0.055], [s * 0.2, 0.7, 0, 0.048], [s * 0.25, 0.92, 0, 0.038], [s * 0.13, 1.1, 0, 0.028], [s * 0.02, 1.06, 0, 0.008]], { radial: 6 }), s < 0 ? 0x5a3b2c : METAL[t].wood);
        for (const [x, y, dx, dy] of [[0.21, 0.72, 0.12, -0.02], [0.25, 0.92, 0.12, 0.07]]) k.put(spike([s * x, y, 0], [s * (x + dx), y + dy, 0], 0.028), METAL[t].fit);
      }
      k.gem([0, 0.86, 0], [0.13, 0.15, 0.11], METAL[t].gem, true).put(limb([[0, 0.6, 0, 0.05], [0, 0.74, 0, 0.03]], { radial: 6 }), METAL[t].fit);
    },
  ),
  // Star Rod: a little star; a great one, edged; a sun with a ring about it.
  byRarity(
    (k, t) => k.put(drum([0, -0.7, 0], [0, 0.62, 0], 0.028, 0.034, 8), METAL[t].wood).put(ball([0, -0.72, 0], 0.045, [0, 0, 0], 7), METAL[t].fit).put(hoop([0, 0.5, 0], 0.04, 0.02), METAL[t].fit).put(plate(star(5, 0.19, 0.085, 0.68), 0.06, 0, 0.012), cut(0xf0d088, 0.7), { glow: true }),
    (k, t) => {
      k.put(drum([0, -0.7, 0], [0, 0.58, 0], 0.03, 0.04, 8), METAL[t].grip).put(ball([0, -0.72, 0], 0.055, [0, 0, 0], 8), METAL[t].fit);
      for (const y of [-0.3, 0.1, 0.5]) k.put(hoop([0, y, 0], 0.042, 0.022), METAL[t].fit);
      k.put(plate(star(5, 0.31, 0.14, 0.7), 0.05, 0, 0.012), METAL[t].fit).put(plate(star(5, 0.23, 0.1, 0.7), 0.09, 0, 0.012), cut(0xffe88f, 0.7), { glow: true, ink: false });
    },
    (k, t) => {
      k.put(drum([0, -0.7, 0], [0, 0.5, 0], 0.03, 0.042, 8), METAL[t].grip).put(drum([0, -0.7, 0], [0, -0.64, 0], 0.05, 0.05, 8), METAL[t].fit).put(shard(0, -0.84, -0.68, 0.045), cut(METAL[t].gem, 0.5), { glow: true });
      for (const y of [-0.3, 0.1, 0.42]) k.put(hoop([0, y, 0], 0.044, 0.022), METAL[t].fit);
      const rays = Array.from({ length: 16 }, (_, i) => {
        const r = i % 2 ? 0.12 : i % 4 ? 0.22 : 0.35;
        return [Math.sin((i * Math.PI) / 8) * r, 0.76 + Math.cos((i * Math.PI) / 8) * r] as [number, number];
      });
      k.put(plate(rays, 0.07, 0, 0.012), cut(0xffe07a, 0.7), { glow: true }).put(new THREE.TorusGeometry(0.26, 0.022, 5, 18).rotateX(1.25).rotateZ(0.35).translate(0, 0.76, 0), METAL[t].fit);
      for (const z of [-1, 1]) k.gem([0, 0.76, z * 0.05], [0.09, 0.09, 0.045], METAL[t].gem);
    },
  ),
  // Ember Wand: a burning stick; a torch in a gold cup; a firebird.
  byRarity(
    (k) => (k.put(limb([[0, -0.6, 0, 0.032], [0.025, -0.1, 0, 0.038], [-0.01, 0.42, 0, 0.05]], { radial: 7 }), (p) => (p.y > 0.2 ? 0x2b2023 : 0x5e3a28)), flame(k, 0.4, [[0, 0.26, 0.07], [0.05, 0.16, 0.045]], 0xff7a2a, 0xffd34f)),
    (k, t) => {
      k.put(limb([[0, -0.6, 0, 0.035], [0.02, 0, 0, 0.04], [0, 0.36, 0, 0.05]], { radial: 7 }), 0x4a2c20).put(drum([0, 0.3, 0], [0, 0.46, 0], 0.05, 0.12, 8), METAL[t].fit).put(ball([0, -0.62, 0], 0.05, [0, 0, 0], 7), METAL[t].fit).put(hoop([0, 0.02, 0], 0.045, 0.02), METAL[t].fit);
      for (const x of [-1, 0, 1]) k.put(limb([[x * 0.11, 0.44, x ? 0 : 0.11, 0.022], [x * 0.17, 0.54, x ? 0 : 0.16, 0.018], [x * 0.14, 0.64, x ? 0 : 0.14, 0.005]], { radial: 5 }), METAL[t].fit);
      flame(k, 0.46, [[0, 0.44, 0.1], [-0.08, 0.27, 0.06], [0.08, 0.31, 0.065]], 0xff7a2a, 0xffd34f);
    },
    (k, t) => {
      k.put(limb([[0, -0.6, 0, 0.035], [0.02, 0, 0, 0.042], [0, 0.4, 0, 0.055]], { radial: 7 }), 0x3a2430).put(shard(0, -0.74, -0.58, 0.045), cut(0xff8a3a, 0.5), { glow: true });
      for (const y of [-0.56, -0.05, 0.3]) k.put(hoop([0, y, 0], 0.05, 0.024), METAL[t].fit);
      // Wings either side of the fire.
      for (const s of [-1, 1]) for (const [i, [x, y]] of ([[0.32, 0.86], [0.36, 0.7], [0.32, 0.55]] as const).entries()) k.put(plate([[0, 0.36 + i * 0.02], [s * 0.12, 0.42 - i * 0.02], [s * x, y], [s * 0.13, 0.55 - i * 0.05]], 0.04 - i * 0.006, 0, 0.006), i === 1 ? ORANGE : METAL[t].fit);
      flame(k, 0.42, [[0, 0.58, 0.11], [-0.08, 0.36, 0.065], [0.08, 0.4, 0.07]], 0xff6a2a, VIOLET);
      for (const z of [-1, 1]) k.gem([0, 0.44, z * 0.09], [0.04, 0.055, 0.03], METAL[t].gem);
    },
  ),
  // One of a kind, the same whatever its rarity.
  (k) => {
    // Raven-Skull Staff.
    k.put(limb([[0, -1, 0, 0.032], [0.02, -0.3, 0, 0.038], [-0.02, 0.35, 0, 0.042], [0, 0.72, 0, 0.05]], { radial: 7 }), 0x40302a);
    for (const y of [0.46, 0.52, 0.58]) k.put(hoop([0, y, 0], 0.052, 0.02), 0x7a1f2a);
    for (const [x, long, a] of [[-0.05, 0.36, -0.35], [0.0, 0.42, -0.1], [0.06, 0.34, 0.25]]) k.place([x, 0.55, 0.05], [0, 0, Math.PI + a]).put(plate(FEATHER.map(([p, q]) => [p * 0.9, q * long] as const), 0.02), 0x2b2933);
    k.place().put(ball([-0.02, 0.85, 0], [0.16, 0.135, 0.12], [0, 0, -0.15], 9), 0xe6dabd);
    k.put(limb([[0.09, 0.86, 0, 0.09, 0.075], [0.26, 0.82, 0, 0.06, 0.05], [0.4, 0.74, 0, 0.03, 0.028], [0.45, 0.65, 0, 0.005]], { radial: 6, steps: 1 }), 0xd0c096);
    for (const z of [-1, 1]) k.put(ball([0.06, 0.88, z * 0.095], [0.045, 0.045, 0.035], [0, 0, 0], 8), 0x211a20, { ink: false });
  },
  (k) => {
    // Lantern Crook.
    k.put(limb([[0, -1, 0, 0.034], [0.01, -0.2, 0, 0.038], [-0.02, 0.45, 0, 0.042], [0.0, 0.78, 0, 0.042], [0.11, 0.96, 0, 0.04], [0.27, 0.95, 0, 0.036], [0.35, 0.82, 0, 0.03], [0.31, 0.74, 0, 0.022]], { radial: 7 }), 0x6b4428);
    for (const y of [-0.12, -0.05, 0.02]) k.put(drum([0, y, 0], [0, y + 0.05, 0], 0.052, 0.052, 7), 0x3f5a3a);
    k.put(hoop([0.31, 0.7, 0], 0.035, 0.012, { turn: [Math.PI / 2, 0, 0] }), IRON).put(drum([0.31, 0.6, 0], [0.31, 0.67, 0], 0.1, 0.03, 6), IRON).put(drum([0.31, 0.38, 0], [0.31, 0.42, 0], 0.1, 0.1, 6), IRON);
    k.put(drum([0.31, 0.42, 0], [0.31, 0.6, 0], 0.068, 0.068, 6), cut(AMBER, 0.7), { glow: true });
    for (let i = 0; i < 6; i++) k.put(drum([0.31 + Math.sin(i * 1.047) * 0.082, 0.4, Math.cos(i * 1.047) * 0.082], [0.31 + Math.sin(i * 1.047) * 0.082, 0.62, Math.cos(i * 1.047) * 0.082], 0.01, 0.01, 4), IRON, { ink: false });
  },
  (k) => {
    // Coral Staff, with a pearl.
    const coral = 0xb8402f;
    k.put(limb([[0, -1, 0, 0.032], [-0.02, -0.4, 0, 0.038], [0.02, 0.1, 0, 0.044], [0, 0.6, 0, 0.058]], { radial: 7 }), 0x8a2c22);
    for (const [x1, y1, x2, y2, z] of [[-0.17, 0.74, -0.24, 1.04, 0.02], [0.18, 0.72, 0.22, 0.98, -0.02], [-0.06, 0.72, -0.1, 0.8, -0.13], [0.07, 0.7, 0.1, 0.8, 0.13]]) k.put(limb([[0, 0.54, 0, 0.05], [x1, y1, z, 0.042], [x2, y2, z * 1.6, 0.022]], { radial: 6 }), coral);
    for (const [x0, y0, x1, y1] of [[-0.2, 0.86, -0.36, 0.96], [0.2, 0.84, 0.34, 0.9], [-0.22, 0.94, -0.13, 1.08], [0.21, 0.88, 0.12, 1.06], [0.01, 0.2, 0.14, 0.34], [-0.01, -0.05, -0.12, 0.08]]) k.put(limb([[x0, y0, 0, 0.034], [x1, y1, 0, 0.018]], { radial: 5, steps: 1 }), coral);
    k.put(ball([0, 0.86, 0], 0.105, [0, 0, 0], 11), 0xf1ebe4, { flat: false });
    for (const y of [0.4, 0.48]) k.put(hoop([0, y, 0], 0.058, 0.018), GOLD);
  },
  (k) => {
    // Sun-Disc Staff.
    k.put(drum([0, -1, 0], [0, 0.62, 0], 0.034, 0.036, 8), 0x5a2f20);
    for (const y of [-0.98, -0.2, 0.05, 0.52]) k.put(drum([0, y, 0], [0, y + 0.07, 0], 0.052, 0.052, 8), BRONZE);
    for (let i = 0; i < 12; i++) k.place([0, 0.84, 0], [0, 0, (i / 12) * TURN]).put(plate(i % 2 ? [[-0.035, 0.18], [0.035, 0.18], [0, 0.29]] : [[-0.045, 0.18], [0.045, 0.18], [0, 0.37]], 0.035), i % 2 ? BRONZE : GOLD);
    k.place().put(drum([0, 0.84, -0.035], [0, 0.84, 0.035], 0.21, 0.21, 16), BRONZE).put(drum([0, 0.84, -0.05], [0, 0.84, 0.05], 0.155, 0.155, 16), GOLD);
    for (const z of [-1, 1]) k.put(ball([0, 0.84, z * 0.05], [0.075, 0.075, 0.035], [0, 0, 0], 9), 0x9c2f1f);
  },
];
const arrows = (k: Kit, at: Flat, color: number, tall = 0.6) => {
  for (const [i, [x, z]] of at.entries()) {
    const h = tall + (i % 3) * 0.035;
    k.put(drum([x, 0.3, z], [x * 1.3, h, z], 0.012, 0.012, 4), TAN);
    for (const a of [0, 1.57]) k.put(plate([[-0.045, 0], [0.045, 0], [0.045, 0.13], [0, 0.09], [-0.045, 0.13]], 0.012).rotateY(a).translate(x * 1.3, h - 0.08, z), color);
  }
};
const quiver = (k: Kit, skin: number, fit: number) =>
  k.place([0, 0, 0], [0, 0, -0.35]).put(drum([0, -0.45, 0], [0, 0.3, 0], 0.12, 0.17, 9), skin).put(drum([0, 0.26, 0], [0, 0.34, 0], 0.185, 0.185, 9), fit).put(drum([0, -0.48, 0], [0, -0.38, 0], 0.14, 0.14, 9), fit).put(drum([0, 0.34, 0], [0, 0.35, 0], 0.16, 0.16, 9), INSIDE, { ink: false });
/** The buckler's back: a bar to hold it by. */
const grip = (k: Kit) => k.put(block([0, 0, -0.085], [0.07, 0.3, 0.03]), BROWN).put(block([0, 0.14, -0.055], [0.09, 0.05, 0.06]), IRON).put(block([0, -0.14, -0.055], [0.09, 0.05, 0.06]), IRON);
const boss = (k: Kit, r: number, color: number) => k.put(ball([0, 0, 0.03], [r, r, 0.06 + r * 0.25], [0, 0, 0], 9).translate(0, 0, 0.03), color);
const OFFHAND: Build[] = [
  // Hunting Knife.
  byRarity(
    (k, t) => (hilt(k, t, 0.07, 0.2), steelBlade(k, t, [[0.03, -0.045, 0.045], [0.28, -0.045, 0.055], [0.42, 0.03, 0.035]])),
    (k, t) => (hilt(k, t, 0.1, 0.2), steelBlade(k, t, [[0.03, -0.045, 0.045], [0.24, -0.05, 0.075], [0.38, -0.01, 0.085], [0.54, 0.065, 0.07]])),
    (k, t) => {
      hilt(k, t, 0.12, 0.2);
      for (const y of [0.12, 0.21, 0.3]) k.put(plate([[0, y - 0.035], [-0.12, y + 0.055], [0, y + 0.03]], 0.028), METAL[t].fit);
      steelBlade(k, t, [[0.03, -0.045, 0.045], [0.18, -0.055, 0.06], [0.34, -0.045, 0.1], [0.46, 0, 0.12], [0.62, 0.1, 0.105]]);
      runes(k, [0.13, 0.25], 0.028, METAL[t].gem);
    },
  ),
  // Elven Dagger: leaf-shaped, leaves at its guard.
  byRarity(
    (k, t) => (hilt(k, t, 0.09, 0.2), steelBlade(k, t, [[0.03, -0.035, 0.035], [0.2, -0.065, 0.065], [0.48, 0, 0]]), k.put(limb([[0.08, 0.04, 0, 0.024], [0.15, 0.13, 0, 0.008]], { radial: 5 }), 0x5cae4a)),
    (k, t) => {
      hilt(k, t, 0.13, 0.2);
      steelBlade(k, t, [[0.03, -0.035, 0.035], [0.12, -0.05, 0.05], [0.3, -0.08, 0.08], [0.62, 0, 0]]);
      for (const s of [-1, 1]) k.put(ball([s * 0.12, 0.13, 0], [0.03, 0.085, 0.02], [0, 0, -s * 0.5], 6), 0x5cae4a);
    },
    (k, t) => {
      hilt(k, t, 0.13, 0.2);
      steelBlade(k, t, [[0.03, -0.03, 0.03], [0.13, -0.09, 0.09], [0.21, -0.045, 0.045], [0.38, -0.08, 0.08], [0.7, 0, 0]]);
      runes(k, [0.31, 0.43], 0.03, 0x7dffb0);
      for (const s of [-1, 1]) for (const [x, y, a] of [[0.13, 0.2, 0.25], [0.2, 0.1, 0.9]]) k.put(ball([s * x, y, 0], [0.026, 0.09, 0.018], [0, 0, -s * a], 6), a < 0.5 ? 0x7cc85e : 0x4a9a52);
    },
  ),
  // Fletcher's Quiver.
  byRarity(
    (k, t) => (quiver(k, BROWN, DARK_BROWN), arrows(k, [[0, 0.06], [-0.08, -0.02], [0.08, -0.03]], CREAM), k.put(hoop([0, 0.02, 0], 0.152, 0.018), TAN).place(), t),
    (k, t) => {
      quiver(k, NAVY, METAL[t].fit);
      arrows(k, [[0, 0.06], [-0.08, -0.02], [0.08, -0.03], [0.02, -0.09]], CREAM);
      for (const z of [-1, 1]) k.put(plate([[0, 0.14], [0.075, 0], [0, -0.14], [-0.075, 0]], 0.03).translate(0, -0.06, z * 0.15), METAL[t].fit).gem([0, -0.06, z * 0.17], [0.04, 0.075, 0.025], METAL[t].gem);
      k.put(drum([0, -0.27, 0], [0, -0.23, 0], 0.142, 0.145, 9), METAL[t].fit).place();
    },
    (k, t) => {
      quiver(k, BLACK, METAL[t].fit);
      arrows(k, [[0, 0.07], [-0.09, 0.01], [0.09, 0], [-0.04, -0.08], [0.05, -0.08]], VIOLET, 0.62);
      // Gold leaves growing up its sides, and wings at its mouth.
      for (let i = 0; i < 4; i++) k.put(plate([[0, -0.36], [0.06, -0.18], [0.045, 0.02], [0, 0.17], [-0.045, 0.02], [-0.06, -0.18]], 0.025).rotateX(0.065).translate(0, 0, 0.145).rotateY((i * Math.PI) / 2), METAL[t].fit).put(new THREE.OctahedronGeometry(1, 0).scale(0.028, 0.08, 0.02).translate(0, -0.1, 0.165).rotateY((i * Math.PI) / 2), cut(METAL[t].gem, 0.5), { glow: true });
      for (const s of [-1, 1]) k.put(plate([[s * 0.15, 0.24], [s * 0.3, 0.36], [s * 0.33, 0.54], [s * 0.23, 0.42], [s * 0.15, 0.36]], 0.04, 0, 0.006), METAL[t].fit);
      k.place();
    },
  ),
  // Wooden Buckler: planks; a painted one; a sun of black and gold.
  byRarity(
    (k) => {
      for (const [i, x] of [-0.24, -0.08, 0.08, 0.24].entries()) {
        const [a, b] = [Math.sqrt(0.36 ** 2 - (x - 0.078) ** 2 > 0 ? 0.36 ** 2 - (x - 0.078) ** 2 : 0), Math.sqrt(0.36 ** 2 - (x + 0.078) ** 2 > 0 ? 0.36 ** 2 - (x + 0.078) ** 2 : 0)];
        k.put(plate([[x - 0.078, a], [x + 0.078, b], [x + 0.078, -b], [x - 0.078, -a]].map(([p, q]) => [p, q] as const), 0.05), i % 2 ? WOOD : shade(WOOD, 0.82));
      }
      k.put(new THREE.TorusGeometry(0.355, 0.032, 5, 14), BROWN);
      boss(k, 0.11, IRON);
      k.studs([0.785, 2.356, 3.927, 5.498].map((a) => [Math.sin(a) * 0.25, Math.cos(a) * 0.25, 0.03] as V), 0.028, IRON);
      grip(k);
    },
    (k, t) => {
      for (let i = 0; i < 4; i++) k.put(plate([[0, 0], ...[0, 0.4, 0.785, 1.17, 1.571].map((a) => [Math.sin(a) * 0.4, Math.cos(a) * 0.4] as const)], 0.06).rotateZ((i * Math.PI) / 2), i % 2 ? 0x3f63c0 : CREAM);
      k.put(new THREE.TorusGeometry(0.4, 0.045, 5, 16), METAL[t].fit);
      for (const turn of [0, Math.PI / 2]) k.put(block([0, 0, 0.032], [0.75, 0.05, 0.02], [0, 0, turn]), METAL[t].fit);
      boss(k, 0.14, METAL[t].steel);
      k.studs(Array.from({ length: 8 }, (_, i) => [Math.sin(i * 0.785 + 0.39) * 0.4, Math.cos(i * 0.785 + 0.39) * 0.4, 0.045] as V), 0.028, METAL[t].steel).gem([0, 0, 0.155], [0.06, 0.06, 0.04], METAL[t].gem);
      grip(k);
    },
    (k, t) => {
      k.put(plate(star(8, 0.52, 0.38, 0), 0.04, -0.01, 0.006), METAL[t].fit).put(drum([0, 0, -0.04], [0, 0, 0.035], 0.36, 0.35, 16), METAL[t].grip).put(plate(star(8, 0.31, 0.12, 0), 0.03, 0.045), METAL[t].fit).put(new THREE.TorusGeometry(0.36, 0.035, 5, 16), METAL[t].fit);
      boss(k, 0.12, METAL[t].steel);
      for (let i = 0; i < 8; i++) k.gem([Math.sin(i * 0.785 + 0.39) * 0.26, Math.cos(i * 0.785 + 0.39) * 0.26, 0.04], [0.026, 0.026, 0.02], METAL[t].gem);
      k.gem([0, 0, 0.145], [0.075, 0.075, 0.055], METAL[t].gem);
      grip(k);
    },
  ),
  // One of a kind, the same whatever its rarity.
  (k) => {
    // Trident Dagger: two side blades to catch a sword.
    hilt(k, 'common', 0.08, 0.2);
    k.put(blade([[0.03, -0.035, 0.035], [0.45, -0.022, 0.022], [0.58, 0, 0]], 0.025), ground(STEEL));
    for (const x of [-1, 1]) k.put(limb([[x * 0.02, 0.04, 0, 0.026], [x * 0.13, 0.08, 0, 0.026], [x * 0.17, 0.2, 0, 0.022], [x * 0.2, 0.36, 0, 0.005]], { radial: 5 }), 0x7b8598);
    k.put(ball([0, 0.035, 0.03], [0.05, 0.045, 0.03], [0, 0, 0], 7), BRONZE).put(ball([0, 0.035, -0.03], [0.05, 0.045, 0.03], [0, 0, 0], 7), BRONZE);
  },
  (k) => {
    // Obsidian Knife: chipped black glass bound to a bone.
    k.put(limb([[0, -0.26, 0, 0.05], [0, -0.2, 0, 0.032], [0, -0.05, 0, 0.034], [0, 0.03, 0, 0.045]], { radial: 7 }), 0xe0d3b2);
    for (const x of [-1, 1]) k.put(ball([x * 0.03, -0.27, 0], 0.036, [0, 0, 0], 7), 0xe0d3b2);
    k.put(blade([[0.0, -0.045, 0.045], [0.09, -0.085, 0.075], [0.17, -0.07, 0.09], [0.25, -0.085, 0.072], [0.34, -0.055, 0.07], [0.42, -0.045, 0.04], [0.52, 0, 0]], 0.035), (_, n) => (n.x * 0.5 + n.y * 0.3 + n.z * 0.6 > 0.5 ? 0x6a6680 : n.x > 0 ? 0x34313f : 0x211e29));
    for (const [y, a] of [[-0.03, 0.12], [0.0, -0.12], [0.03, 0.1]]) k.put(block([0, y, 0], [0.12, 0.024, 0.09], [0, 0, a]), 0x9c2f1f);
  },
  (k) => {
    // Lion Shield: a gold lion on dark red.
    const heater = [[-0.34, 0.36], [0, 0.42], [0.34, 0.36], [0.33, 0.02], [0.2, -0.28], [0, -0.46], [-0.2, -0.28], [-0.33, 0.02]] as const;
    k.put(plate(heater, 0.05, 0, 0.012), GOLD).put(plate(heater.map(([x, y]) => [x * 0.87, y * 0.87] as const), 0.04, 0.028), 0x7a1f2a, { ink: false });
    // A mane in two layers, a long face, a heavy brow.
    k.put(plate(star(13, 0.27, 0.18, 0), 0.03, 0.055), 0x9a5c1e).put(plate(star(11, 0.22, 0.15, 0.01), 0.035, 0.08), BRONZE);
    k.put(limb([[0, -0.15, 0.09, 0.045, 0.03], [0, -0.07, 0.1, 0.075, 0.055], [0, 0.03, 0.1, 0.095, 0.05], [0, 0.13, 0.09, 0.08, 0.035]], { radial: 7, steps: 1, round: 0.3 }), GOLD);
    k.put(limb([[0, -0.05, 0.16, 0.036, 0.02], [0, 0.04, 0.155, 0.024, 0.018], [0, 0.12, 0.13, 0.03, 0.014]], { radial: 5, steps: 1, round: 0.2 }), 0xf3c65a).put(plate([[-0.036, -0.03], [0.036, -0.03], [0, -0.075]], 0.02, 0.178), 0x3b2418, { ink: false }).put(block([0, -0.105, 0.15], [0.075, 0.012, 0.02]), 0x3b2418, { ink: false });
    for (const x of [-1, 1]) k.put(block([x * 0.053, 0.048, 0.15], [0.045, 0.017, 0.014], [0, x * 0.3, x * 0.42]), 0x3b2418, { ink: false }).put(block([x * 0.055, 0.074, 0.15], [0.07, 0.022, 0.024], [0, x * 0.3, x * 0.42]), 0xf3c65a, { ink: false });
    k.studs([[-0.27, 0.29, 0.055], [0.27, 0.29, 0.055], [0, -0.35, 0.055]], 0.026, GOLD);
    grip(k);
  },
  (k) => {
    // Snakeskin Quiver.
    quiver(k, 0x55703a, 0x3b2a20);
    arrows(k, [[0, 0.06], [-0.08, -0.02], [0.08, -0.03], [0.02, -0.09]], 0xc8a24a);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) { const a = (i + (r % 2) / 2) * 1.047; const [y, rad] = [-0.27 + r * 0.14, 0.131 + r * 0.0095]; k.put(plate([[0, 0.065], [0.045, 0], [0, -0.065], [-0.045, 0]], 0.016).translate(0, y, rad).rotateY(a), r % 2 ? 0xb9b468 : 0x2f4424, { ink: false }); }
    k.place();
  },
  // The Hunter’s set.
  (k) => {
    quiver(k, HUNT_HIDE, HUNT_DARK);
    arrows(k, [[-0.08, -0.02], [0.08, -0.03], [0.02, -0.09]], CREAM);
    arrows(k, [[0, 0.06]], 0xb23a34, 0.66);
    for (const y of [-0.36, 0.23]) k.put(drum([0, y, 0], [0, y + 0.035, 0], y < 0 ? 0.142 : 0.18, y < 0 ? 0.144 : 0.182, 9), GOLD);
    k.put(plate([[0, 0.16], [0.075, 0.02], [0, -0.17], [-0.075, 0.02]], 0.03).rotateX(0.07).translate(0, -0.04, 0.155), 0x2b6644).place();
  },
];
const ringOf = (k: Kit, color: number, edge = 0) => {
  k.put(strap(0.34, -0.06, 0.06, 0.04, 0.95), color).buckle([0, 0, -0.365], 0.1, 0.12, edge || STEEL);
  if (edge) for (const y of [-0.07, 0.05]) k.put(strap(0.345, y, y + 0.02, 0.045, 0.95), edge, { ink: false });
  return k;
};
/** Where `a` (rad, 0 in front) lies on a collar, `off` it. */
const round = (a: number, y = 0, off = 0): V => [Math.sin(a) * (0.38 + off), y, Math.cos(a) * (0.361 + off)];
const bell = (k: Kit, a: number, size: number, color: number) => {
  const [x, , z] = round(a, 0, 0.03);
  const y = -0.05;
  k.put(new THREE.LatheGeometry([[0.004, 0.03], [0.055, 0.015], [0.085, -0.04], [0.095, -0.13], [0.14, -0.2], [0.004, -0.19]].reverse().map(([r, h]) => new THREE.Vector2(r * size, h * size)), 10).translate(x, y, z), color);
  k.put(strap(0.092 * size, y - 0.125 * size, y - 0.09 * size, 0.014 * size).translate(x, 0, z), shade(color, 0.7), { ink: false }).put(ball([x, y - 0.21 * size, z], 0.045 * size, [0, 0, 0], 6), INSIDE);
};
const shell = (k: Kit, a: number, size: number, color: number, line: number) => {
  const fan = [-0.95, -0.55, -0.18, 0.18, 0.55, 0.95].map((b) => [Math.sin(b) * 0.2 * size, 0.03 - Math.cos(b) * 0.27 * size] as [number, number]);
  k.place(round(a, 0.0, 0.015), [0, a, 0]).put(plate([[-0.05 * size, 0.045], ...fan, [0.05 * size, 0.045]], 0.05, 0, 0.012), color);
  for (const b of [-0.55, -0.18, 0.18, 0.55]) k.put(drum([0, 0.03, 0.034], [Math.sin(b) * 0.18 * size, 0.03 - Math.cos(b) * 0.25 * size, 0.034], 0.007, 0.013, 4), line, { ink: false });
  k.place();
};
const braid = (k: Kit, colors: readonly [number, number], r = 1) => {
  for (let i = 0; i < 26; i++) k.put(ball([Math.sin(i * 0.2417) * 0.36, i % 2 ? 0.03 : -0.03, Math.cos(i * 0.2417) * 0.34], [0.11, 0.05 * r, 0.055 * r], [0, i * 0.2417, i % 2 ? 0.6 : -0.6], 7), colors[i % 2]);
};
const COLLARS: Build[] = [
  // Leaf Collar: a few leaves; a wreath with berries; golden leaves round a flower.
  byRarity(
    (k) => {
      ringOf(k, BROWN);
      for (const i of [-1.5, -0.5, 0.5, 1.5]) k.place(round(i * 0.42, -0.01, 0.01), [0, i * 0.42, 0]).put(ball([0, 0, 0], [0.055, 0.12, 0.025], [0, 0, i * 0.35], 6), 0x5cae4a);
      k.place();
    },
    (k) => {
      ringOf(k, 0x2f6a3c);
      for (let i = 0; i < 16; i++) {
        const a = i * 0.3927;
        k.place(round(a, i % 2 ? -0.05 : 0.04, 0.012), [0, a, 0]).put(ball([0, 0, 0], [0.05, 0.115, 0.025], [0, 0, i % 2 ? 0.55 : -0.55], 6), i % 2 ? 0x5cae4a : 0x7cc85e);
      }
      k.place();
      for (const a of [-1, -0.33, 0.33, 1]) for (const d of [-0.06, 0.06]) k.put(ball(round(a + d, d / 3, 0.05), 0.036, [0, 0, 0], 7), 0x3f7ae0);
    },
    (k, t) => {
      ringOf(k, BLACK, GOLD);
      for (let i = -5; i <= 5; i++) if (i) k.place(round(i * 0.3 + Math.sign(i) * 0.08, 0.02, 0.015), [0, i * 0.3 + Math.sign(i) * 0.08, 0]).put(ball([0, 0, 0], [0.05, 0.14, 0.025], [0, 0, i > 0 ? 1.0 : -1.0], 6), i % 2 ? GOLD : 0x4a9a52);
      k.place([0, -0.02, 0.4]);
      for (let i = 0; i < 6; i++) k.put(ball([Math.sin(i * 1.047) * 0.1, Math.cos(i * 1.047) * 0.1, 0], [0.06, 0.06, 0.03], [0, 0, 0], 7), i % 2 ? 0xc48cff : 0xdcb8ff);
      k.gem([0, 0, 0.03], [0.055, 0.055, 0.035], METAL[t].gem).place();
    },
  ),
  // Braided Collar: rope; blue and gold; black and violet with a stone.
  byRarity(
    (k) => (braid(k, [TAN, BROWN], 0.85), k.put(new THREE.TorusGeometry(0.06, 0.022, 5, 9).translate(0, -0.12, 0.35), WOOD)),
    (k, t) => (braid(k, [GOLD, 0x3558b8]), k.put(new THREE.TorusGeometry(0.075, 0.024, 5, 10).translate(0, -0.13, 0.36), GOLD).put(plate([[0, 0.09], [0.06, 0], [0, -0.09], [-0.06, 0]], 0.03).translate(0, -0.27, 0.36), GOLD).gem([0, -0.27, 0.378], [0.035, 0.055, 0.025], METAL[t].gem)),
    (k, t) => {
      braid(k, [0x7a3fb8, BLACK], 1.1);
      for (const a of [-1.45, -0.95, -0.48, 0.48, 0.95, 1.45]) k.place(round(a, 0, -0.03), [0, a, 0]).put(block([0, 0, 0], [0.05, 0.2, 0.15]), GOLD);
      k.place([0, -0.13, 0.4]).put(plate([[-0.15, 0.16], [0.15, 0.16], [0.1, -0.03], [0, -0.17], [-0.1, -0.03]], 0.05, 0, 0.01), GOLD).gem([0, 0.02, 0.035], [0.065, 0.11, 0.045], METAL[t].gem).place();
    },
  ),
  // Bell Collar: a cow bell; a jingle bell; a peal of three.
  byRarity(
    (k) => {
      ringOf(k, BROWN);
      k.put(drum([0, -0.27, 0.4], [0, -0.07, 0.4], 0.115, 0.07, 4).translate(0, 0, -0.4).rotateY(Math.PI / 4).scale(1.15, 1, 0.8).translate(0, 0, 0.395), IRON).put(ball([0, -0.29, 0.395], 0.035, [0, 0, 0], 6), INSIDE).put(new THREE.TorusGeometry(0.035, 0.014, 4, 8).translate(0, -0.05, 0.375), IRON);
    },
    (k) => (ringOf(k, 0x3558b8), bell(k, 0, 1.05, GOLD), [-1.2, -0.8, 0.8, 1.2].forEach((a) => k.put(ball(round(a, 0, 0.005), 0.032, [0, 0, 0], 7), GOLD))),
    (k, t) => {
      ringOf(k, 0x4a2a6a, GOLD);
      bell(k, 0, 1.2, GOLD);
      for (const a of [-0.62, 0.62]) bell(k, a, 0.8, STEEL);
      k.gem([0, 0.0, 0.41], [0.06, 0.06, 0.04], METAL[t].gem);
      for (const a of [-1.2, 1.2]) k.gem(round(a, 0, 0.01), [0.04, 0.04, 0.04], METAL[t].gem);
    },
  ),
  // Shell Collar: one from the beach; with pearls; a mermaid's.
  byRarity(
    (k) => (ringOf(k, TAN), shell(k, 0, 0.9, CREAM, 0xb99a74)),
    (k) => (ringOf(k, 0x3aa6a0), shell(k, 0, 1.1, 0xffb9a0, 0xe0785c), [-1.25, -0.9, -0.55, 0.55, 0.9, 1.25].forEach((a) => k.put(ball(round(a, 0, 0.01), 0.05, [0, 0, 0], 8), 0xf6f0ff))),
    (k) => {
      ringOf(k, 0x2a4a94, GOLD);
      for (const a of [-1.3, 1.3, -0.72, 0.72]) shell(k, a, 0.72, Math.abs(a) > 1 ? 0x8fe0dc : 0xc9a2ff, GOLD);
      shell(k, 0, 1.3, 0xd9b8ff, GOLD);
      k.gem([0, -0.05, 0.43], [0.065, 0.065, 0.05], 0xfdf6ff, true);
    },
  ),
];
/** A clover of `n` leaves, each a heart, on a stem. */
const clover = (k: Kit, n: number, size: number, z: number, glow = false) => {
  const heart = [[0, 0], [0.085, 0.07], [0.115, 0.15], [0.07, 0.2], [0, 0.155], [-0.07, 0.2], [-0.115, 0.15], [-0.085, 0.07]] as const;
  k.put(limb([[0, 0, z, 0.018], [0.03, -0.15 * size, z, 0.018], [0.09, -0.29 * size, z, 0.02]], { radial: 4 }), 0x2f8a42, { ink: false });
  for (let i = 0; i < n; i++) k.put(plate(moved(heart, [0, 0.012], size), 0.045, 0, 0.008).rotateZ((i * Math.PI * 2) / n + (n === 4 ? Math.PI / 4 : 0)).translate(0, 0, z), glow ? cut(0x4fe07a, 0.6) : 0x49b85a, { glow });
};
const horseshoe = (k: Kit, color: number, nails: number) => {
  k.put(new THREE.TorusGeometry(0.27, 0.075, 6, 16, Math.PI * 1.45).rotateZ(Math.PI * 0.775 + Math.PI).scale(1, 1.15, 0.6), color);
  k.studs([-1.9, -1.1, -0.38, 0.38, 1.1, 1.9].map((a) => [Math.sin(a) * 0.27, Math.cos(a) * 0.31, 0.045] as V), 0.024, nails);
};
const feather = (k: Kit, tip: number, turn: number, size = 1) => {
  k.place([0, -0.3, 0], [0, 0, turn]).put(blade([[0.08, -0.02, 0.02], [0.2, -0.12, 0.1], [0.5, -0.15, 0.13], [0.72, -0.09, 0.07], [0.86, 0.02, 0.022]].map(([y, l, r]) => [y * size, l * size, r * size] as const), 0.02), (p) => (Math.hypot(p.x, p.y + 0.3) > 0.56 * size ? tip : p.x < 0 ? CREAM : 0xd8ccb0)).put(drum([0, -0.15, 0], [0, 0.74 * size, 0], 0.018, 0.012, 5), TAN).place();
};
const CHARMS: Build[] = [
  // Lucky Charm, a horseshoe: worn iron; gold with a ribbon; winged.
  byRarity(
    (k) => horseshoe(k, IRON, INSIDE),
    (k, t) => {
      horseshoe(k, GOLD, NAVY);
      for (const s of [-1, 1]) k.put(plate(moved([[0, 0], [0.16, 0.09], [0.19, -0.05]], [0, 0.33], 1, s), 0.05, 0.05, 0.006), 0x3558b8).put(plate(moved([[0.0, 0.0], [0.05, 0.01], [0.13, -0.2], [0.08, -0.17], [0.04, -0.21]], [0, 0.32], 1, s), 0.03, 0.05), 0x3558b8);
      k.gem([0, 0.33, 0.09], [0.05, 0.05, 0.035], METAL[t].gem);
    },
    (k, t) => {
      for (const s of [-1, 1]) for (const [x, y, w] of [[0.6, 0.38, 0], [0.58, 0.2, 0.1], [0.5, 0.05, 0.19]]) k.put(plate([[s * 0.22, 0.16 - w], [s * (x - 0.12), y - 0.09], [s * x, y], [s * 0.36, y - 0.01], [s * 0.22, 0.25 - w * 0.6]], 0.045 - w * 0.08, -0.01 + w * 0.12, 0.005), w === 0.1 ? 0xdcb8ff : 0xf6f0ff);
      horseshoe(k, GOLD, VIOLET);
      k.put(shard(0, 0.22, 0.5, 0.075, 0.03), cut(METAL[t].gem, 0.5), { glow: true });
    },
  ),
  // Clover Token: three leaves on wood; four on gold; four alight in a ring.
  byRarity(
    (k) => (k.put(drum([0, 0, -0.035], [0, 0, 0.03], 0.36, 0.36, 12), WOOD).put(drum([0, 0, 0.025], [0, 0, 0.034], 0.3, 0.3, 12), shade(WOOD, 0.75), { ink: false }), clover(k, 3, 1.15, 0.055)),
    (k) => (k.put(drum([0, 0, -0.03], [0, 0, 0.03], 0.36, 0.36, 14), 0x3558b8).put(new THREE.TorusGeometry(0.36, 0.045, 5, 14), GOLD).put(new THREE.TorusGeometry(0.06, 0.02, 5, 9).translate(0, 0.45, 0), GOLD), clover(k, 4, 1.25, 0.055)),
    (k, t) => {
      k.put(new THREE.TorusGeometry(0.4, 0.04, 5, 18), GOLD).put(new THREE.TorusGeometry(0.06, 0.02, 5, 9).translate(0, 0.48, 0), GOLD);
      for (let i = 0; i < 4; i++) k.gem([Math.sin((i * Math.PI) / 2) * 0.4, Math.cos((i * Math.PI) / 2) * 0.4, 0.03], [0.055, 0.055, 0.04], METAL[t].gem);
      clover(k, 4, 1.85, 0, true);
      for (const z of [-1, 1]) k.gem([0, 0, z * 0.035], [0.06, 0.06, 0.035], 0xffe07a);
    },
  ),
  // Tide Pebble: a stone on a string; bound in gold; a drop of the sea.
  byRarity(
    (k) => (k.put(ball([0, 0, 0], [0.33, 0.26, 0.16], [0, 0, 0.2], 10), 0x6f8796).put(hoop([0, 0.02, 0], 0.17, 0.018, { turn: [0, 0, Math.PI / 2] }).scale(1, 1.55, 1), TAN).put(hoop([0, 0.34, 0], 0.06, 0.018, { turn: [Math.PI / 2, 0, 0] }), TAN), [-0.05, 0.05].forEach((y) => k.put(limb([[-0.21, y - 0.02, 0.125, 0.014], [-0.1, y + 0.03, 0.155, 0.014], [0.05, y - 0.02, 0.165, 0.014], [0.2, y + 0.04, 0.13, 0.014]], { radial: 4 }), 0xc8dbe4, { ink: false }))),
    (k, t) => {
      k.put(ball([0, 0, 0], [0.34, 0.27, 0.16], [0, 0, 0.2], 10), 0x3f86c0).put(hoop([0, 0.32, 0], 0.07, 0.024, { turn: [Math.PI / 2, 0, 0] }), GOLD);
      for (const s of [-1, 1]) k.put(limb(Array.from({ length: 9 }, (_, i): LimbPoint => { const a = (i * Math.PI) / 8; return [s * (0.2 - 0.02 * Math.sin(a)), Math.cos(a) * 0.23 + s * 0.04, Math.sin(a) * 0.15, 0.018]; }), { radial: 4 }), GOLD);
      k.put(new THREE.TorusGeometry(0.1, 0.022, 4, 12, 4.6).translate(0, 0, 0.16), tint(METAL[t].gem, 0.4), { glow: true });
    },
    (k, t) => {
      // A wave curling over a pearl.
      k.put(limb([[-0.36, -0.22, 0, 0.09, 0.08], [-0.32, 0.06, 0, 0.12, 0.09], [-0.16, 0.3, 0, 0.11, 0.08], [0.12, 0.34, 0, 0.075, 0.06], [0.27, 0.19, 0, 0.045, 0.04], [0.31, 0.06, 0, 0.01]], { radial: 7 }), (p) => (p.y > 0.3 || p.x > 0.15 ? 0xdff6ff : 0x3aa0dc), { glow: true });
      k.put(limb([[-0.36, -0.24, 0, 0.06], [0, -0.33, 0, 0.09], [0.36, -0.2, 0, 0.03]], { radial: 6 }), GOLD).gem([0.02, -0.04, 0], [0.17, 0.17, 0.15], METAL[t].gem, true).put(hoop([-0.08, 0.47, 0], 0.07, 0.024, { turn: [Math.PI / 2, 0, 0] }), GOLD);
      for (const [x, y] of [[0.36, 0.3], [0.42, 0.14]]) k.put(ball([x, y, 0], 0.032, [0, 0, 0], 6), 0xdff6ff, { glow: true });
    },
  ),
  // Spirit Feather: one; two; a fan of three.
  byRarity(
    (k) => (feather(k, 0xb9a888, -0.35), k.put(hoop([0.01, -0.27, 0], 0.03, 0.018), BROWN)),
    (k, t) => (feather(k, METAL[t].gem, -0.5, 0.95), k.place([0, 0, 0.03]), feather(k, METAL[t].gem, 0.15, 0.8), k.put(ball([0, -0.3, 0], 0.06, [0, 0, 0], 8), GOLD).put(ball([0, -0.4, 0], 0.045, [0, 0, 0], 7), 0x3558b8)),
    (k, t) => {
      for (const [turn, size] of [[-0.62, 0.85], [0.62, 0.85], [0, 1.05]]) feather(k, METAL[t].gem, turn, size);
      k.put(plate([[0, 0.17], [0.13, 0.02], [0, -0.16], [-0.13, 0.02]], 0.07, 0, 0.01).translate(0, -0.27, 0), GOLD);
      for (const z of [-1, 1]) k.gem([0, -0.27, z * 0.045], [0.065, 0.085, 0.04], METAL[t].gem);
      for (const x of [-0.07, 0.07]) k.put(drum([x, -0.5, 0], [x * 0.6, -0.33, 0], 0.01, 0.01, 4), TAN, { ink: false }).put(ball([x, -0.52, 0], 0.035, [0, 0, 0], 6), VIOLET);
    },
  ),
  // Lantern Charm: the fox's present (always rare).
  (k) => {
    k.put(drum([0, -0.3, 0], [0, -0.22, 0], 0.2, 0.18, 6), GOLD).put(drum([0, 0.14, 0], [0, 0.3, 0], 0.2, 0.05, 6), GOLD).put(new THREE.TorusGeometry(0.08, 0.02, 5, 10).translate(0, 0.38, 0), GOLD).put(drum([0, -0.22, 0], [0, 0.14, 0], 0.13, 0.13, 6), (p) => (p.y > 0 ? 0xffe28a : 0xffc04a), { glow: true });
    for (let i = 0; i < 6; i++) k.put(drum([Math.sin(i * 1.047) * 0.17, -0.24, Math.cos(i * 1.047) * 0.17], [Math.sin(i * 1.047) * 0.17, 0.16, Math.cos(i * 1.047) * 0.17], 0.016, 0.016, 4), GOLD);
  },
];
const BOWS: Build[] = [
  bow(0x8f4f28, CREAM, DARK_BROWN, 'long'),
  bow(0xc77a30, 0x1f6d75, GOLD, 'recurve', { collar: GOLD }),
  bow(0x633a24, CRIMSON, CRIMSON, 'angular', { wrapped: true }),
  bow(0xeee4cd, 0xd9cba8, GOLD, 'recurve', { blades: GOLD }),
  bow(NAVY, 0x1c2f66, STEEL, 'recurve', { blades: STEEL }),
  bow(0x9c4221, CREAM, 0x7a2f18, 'angular', { wrapped: true }),
  bow(0x2f5c39, 0x24472d, GOLD, 'recurve', { collar: GOLD }),
  bow(PLUM, CREAM, 0x4c1836, 'angular'),
  bow(0xd9b184, NAVY, 0x2f5fc0, 'recurve', { gem: BLUE_GEM }),
  bow(BLACK, 0x55505f, GOLD, 'recurve', { blades: GOLD, gem: AMBER }),
  // One of a kind, the same whatever its rarity.
  (k, t) => {
    // Antler Bow.
    bow(0xcdb68a, 0x5a3420, 0xefe4c8, 'recurve')(k, t);
    for (const s of [1, -1]) for (const [x, y, x1, y1, r] of [[0.06, 0.3, 0.24, 0.42, 0.045], [0.0, 0.52, 0.2, 0.68, 0.04], [-0.2, 0.76, -0.02, 0.92, 0.03]]) k.put(limb([[x, y * s, 0, r], [(x + x1) / 2 + 0.03, ((y + y1) / 2 - 0.02) * s, 0, r * 0.75], [x1, y1 * s, 0, 0.006]], { radial: 5 }), 0xcdb68a);
  },
  (k, t) => {
    // Dragonwing Bow: skin stretched between long fingers.
    bow(0x3a2d30, 0x7a1f1a, 0xc9b283, 'angular')(k, t);
    for (const s of [1, -1]) {
      const skin = [[0.08, 0.16], [0.36, 0.3], [0.24, 0.42], [0.33, 0.62], [0.12, 0.66], [0.06, 0.88], [-0.2, 0.84], [0.0, 0.58], [0.07, 0.27]] as const;
      k.put(plate(skin.map(([x, y]) => [x, y * s] as const), 0.022), 0x8f2a20);
      for (const [x, y] of [[0.38, 0.29], [0.35, 0.64], [0.07, 0.92]]) k.put(limb([[0.07, 0.24 * s, 0, 0.026], [(0.07 + x) / 2 + 0.02, ((0.24 + y) / 2) * s, 0, 0.022], [x, y * s, 0, 0.008]], { radial: 5 }), 0x3a2d30);
    }
  },
  (k, t) => {
    // Bamboo Bow: tall and plain, a joint every hand's breadth.
    bow(0xb5a552, 0x7a1f2a, 0x3b2a20, 'long')(k, t);
    for (const s of [1, -1]) for (const [x, y, r] of [[-0.012, 0.22, 0.07], [-0.03, 0.36, 0.072], [-0.075, 0.51, 0.066], [-0.135, 0.65, 0.058], [-0.23, 0.79, 0.047]]) k.put(drum([x, (y - 0.016) * s, 0], [x - 0.005, (y + 0.016) * s, 0], r, r, 8).scale(1, 1, 0.72), 0x7f7a34);
  },
  (k, t) => {
    // Thornwood Bow.
    bow(0x4a3a40, 0x5f7a3a, 0x2b2226, 'recurve', { wrapped: true })(k, t);
    for (const s of [1, -1]) for (const [i, [x, y]] of [[0.03, 0.17], [0.06, 0.28], [0.045, 0.39], [0.01, 0.49], [-0.04, 0.6], [-0.15, 0.7]].entries()) k.put(spike([x, y * s, 0], [x + 0.17 - i * 0.012, (y + 0.06) * s, i % 2 ? 0.05 : -0.05], 0.034, [0, -0.02 * s, 0]), i % 2 ? 0x9c2f3a : 0x6e5058);
  },
];

const BOW_SHAPES: BowShape[] = ['long', 'recurve', 'angular', 'recurve', 'recurve', 'angular', 'recurve', 'angular', 'recurve', 'recurve', 'recurve', 'angular', 'long', 'recurve'];
/** Where bow `n`'s string is tied (its upper end). */
export function bowTip(n: number): { x: number; y: number } {
  const [x, y] = nock(BOW_SHAPES[n - 1] ?? 'long');
  return { x, y };
}

const BUILD: Record<GearKey, Build[]> = { bow: BOWS, helmet: HELMETS, armor: ARMOR, cape: CAPES, belt: BELTS, gloves: GLOVES, boots: BOOTS, amulet: AMULETS, ring: RINGS, offhand: OFFHAND, collar: COLLARS, charm: CHARMS, onehand: ONEHAND, twohand: TWOHAND, staff: STAVES, pants: PANTS };
/** How long (m) its longest side is on the ground: small things are shown big, or nobody would find them. */
const SIZE: Record<GearKey, number> = { bow: 1.9, helmet: 1.25, armor: 1.45, cape: 1.55, belt: 1.25, gloves: 1.3, boots: 1.3, amulet: 1.3, ring: 1.05, offhand: 1.35, collar: 1.15, charm: 1.1, onehand: 1.7, twohand: 2.1, staff: 2, pants: 1.4 };
/** Long things lean; what's worn round something is shown a little from above. */
const LEAN: Partial<Record<GearKey, V>> = { bow: [0, 0, -0.3], onehand: [0, 0, -0.45], twohand: [0, 0, -0.45], staff: [0, 0, -0.35], belt: [0.4, 0, 0], collar: [0.4, 0, 0], ring: [0.75, 0.45, 0], boots: [0.12, -0.5, 0], pants: [0, -0.35, 0] };

let fill: THREE.Material | null = null;
let shine: THREE.Material | null = null;
let ink: THREE.Material | null = null;
const made = new Map<string, THREE.Group>();

/** Do these looks differ with the rarity? (The painted ones don't: their picture is the same.) */
export const byTier = (key: GearKey) => !ITEM_ART[key];
/** Does this very look? (What is one of a kind doesn't.) */
export const tiered = (look: GearLook) => byTier(look.key) && !UNIQUE_NOUNS[look.key]?.includes(gearName(look));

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
  const id = `${look.key}-${look.n}${tiered(look) ? rarity : ''}`;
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
