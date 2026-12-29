import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ITEM_ART, SLOT_INFO, WEAPON_INFO, artKey, type Item, type ItemSlot, type PotionKind, type Rarity, type WeaponType } from './items';
import { Sculpt, ball, block, crystal, drum, hoop, limb, spike, type LimbPoint, type Paint, type V } from './sculpt';
import { CUIRASSES, capSleeve, cutter, slab, type Cuirass } from './cuirasses';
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

/** Its picture in the bag (public/art/items/<this>.webp), for the weapons that are photographed (scripts/weapon-pictures.mjs): one for each model and rarity. */
export function weaponPicture(it: Pick<Item, 'slot' | 'weapon' | 'art' | 'name' | 'rarity'>): string | null {
  const { key, n } = lookOf(it);
  return key in WEAPON_INFO && !ITEM_ART[key] ? `${key}-${n}-${it.rarity}` : null;
}

/** A look as one number for the wire (0: none). */
export const gearCode = (l: GearLook) => GEAR_KEYS.indexOf(l.key) * 16 + l.n;
export function gearFromCode(code: number): GearLook | null {
  const key = GEAR_KEYS[code >> 4];
  const n = code & 15;
  return key && n >= 1 && n <= gearCount(key) ? { key, n } : null;
}

// ── Colours ─────────────────────────────────────────────────────────────────────────────────────

const BROWN = 0x7c4527, DARK_BROWN = 0x4d2b1a, TAN = 0xc39152, CREAM = 0xe8dcc0, CRIMSON = 0x8f1f30, GREEN = 0x2f6a3c, NAVY = 0x27438f, SKY = 0x9db4e2, PLUM = 0x68274a, COPPER = 0xcc642d, BRONZE = 0xbf7f30;
const STEEL = 0xb0bbcd, IRON = 0x6b758a, BLUE = 0x2459c4, BLACK = 0x322f3a, GOLD = 0xe8a92f, ORANGE = 0xc9531f, INSIDE = 0x1d151a, WOOD = 0x8d5a33, WHITE = 0xffffff;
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
    ([[-0.08, 0.4, 0.41, 0.06], [0.27, 0.3, 0.38, 0.04]] as const).map(([z, w, h, y]) =>
      Array.from({ length: 7 }, (_, i): V => [Math.cos(Math.PI / 2 + (i * Math.PI) / 3) * (w + out), y + Math.sin(Math.PI / 2 + (i * Math.PI) / 3) * (h + out), z]),
    );
  k.put(slab(side(0), side(-0.03)), cloth, { ink: false });
  // Six-sided, a corner on top.
  k.put(new THREE.TorusGeometry(0.3, 0.05, 4, 6).rotateZ(Math.PI / 6).scale(0.94, 1.22, 1.3).rotateX(-0.16).translate(0, 0.05, 0.27), edge);
  if (!scarf) return void k.put(ball([0, -0.31, 0.38], 0.055, [0, 0, 0], 8), clasp);
  if (!k.worn) k.put(plate([[-0.12, -0.24], [0.06, -0.26], [0.02, -0.66], [-0.2, -0.5]], 0.03, 0.44), scarf);
  for (const y of [-0.28, -0.37]) k.put(block([0.13, y, 0.42], [0.15, 0.055, 0.05], [0, 0.3, -0.12]), clasp);
};
const HELMETS: Build[] = [
  (k) => {
    // Slouching to one side.
    k.put(limb([[0, 0.02, 0, 0.42, 0.42], [0.01, 0.22, -0.05, 0.44, 0.45], [0.06, 0.38, -0.12, 0.36, 0.37], [0.25, 0.36, -0.17, 0.17, 0.2], [0.38, 0.2, -0.16, 0.06]], { radial: 9, steps: 1, round: 0.3 }), BROWN);
    k.put(ball([0, 0.1, -0.06], [0.39, 0.33, 0.42], [0, 0, 0], 9), shade(BROWN, 0.8), { ink: false });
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
];

// ── Armor ───────────────────────────────────────────────────────────────────────────────────────

/** Where his joints rest (mm), and the size and middle of the whole for the ground: see plates.ts. */
const armor = (a: Cuirass): Build => (k) => {
  const joint = (x: number, y: number, z = 0) =>
    cutter([x, y - 1225, z], (geo, color, ink) => k.put(geo.scale(0.00143, 0.00143, 0.00143), color, { ink }));
  const [chest, waist] = [joint(0, 1320), joint(0, 1100)];
  a.body(chest, waist);
  for (const s of [-1, 1]) {
    const sleeve = joint(s * 250, 1490);
    if (a.shoulder) a.shoulder(sleeve, s);
    else if (a.sleeves) capSleeve(sleeve, s, a.sleeves);
    else k.put(ball([s * 0.345, 0.27, 0], [0.05, 0.12, 0.12], [0, 0, 0], 10), INSIDE, { ink: false });
    a.hips?.(joint(0, 980, 100), joint(s * 170, 980), s);
  }
};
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
  if (hooded) k.put(limb([[0, 0.46, -0.03, 0.2, 0.17], [0, 0.62, -0.03, 0.225, 0.21], [0, 0.78, -0.08, 0.14, 0.15], [0, 0.84, -0.2, 0.02, 0.02]], { radial: 8, steps: 1 }), cloth).put(new THREE.TorusGeometry(0.165, 0.028, 4, 6).rotateZ(Math.PI / 6).scale(0.95, 1.2, 1).rotateX(-0.12).translate(0, 0.62, 0.165), shade(cloth, 0.75)).put(new THREE.CircleGeometry(0.17, 6).rotateZ(Math.PI / 6).scale(0.95, 1.2, 1).rotateX(-0.12).translate(0, 0.62, 0.185), INSIDE, { ink: false });
  else {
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
];
const CAPES: Build[] = CAPE_CUTS.map(cape);

// ── Belts ───────────────────────────────────────────────────────────────────────────────────────

const pouch = (k: Kit, a: number, color: number) => {
  k.place([Math.sin(a) * 0.47, -0.04, Math.cos(a) * 0.36], [0, a, 0]);
  k.put(block([0, -0.03, 0.04], [0.19, 0.22, 0.12]), color).put(block([0, 0.05, 0.055], [0.21, 0.1, 0.13]), shade(color, 0.8)).studs([[0, 0.01, 0.13]], 0.024, GOLD);
  k.place();
};
const band = (k: Kit, color: number, y0 = -0.08, y1 = 0.08) => k.put(strap(0.42, y0, y1, 0.035, 0.75, 0.42, 20), color);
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
    band(k, BROWN).buckle([0, 0, 0.36], 0.16, 0.17, STEEL, 0.028).put(block([0.02, 0, 0.375], [0.15, 0.022, 0.02]), STEEL, { ink: false });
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
    band(k, CRIMSON, -0.13, 0.13).put(new THREE.TorusGeometry(0.165, 0.034, 5, 12).translate(0, 0, 0.375), GOLD).put(block([0.07, 0, 0.39], [0.22, 0.032, 0.03]), GOLD);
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
    band(k, NAVY, -0.11, 0.11).buckle([0, 0, 0.36], 0.2, 0.22, STEEL, 0.036).put(block([0.02, 0, 0.38], [0.2, 0.026, 0.02]), STEEL, { ink: false });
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
    band(k, STEEL, -0.15, 0.15).put(strap(0.42, -0.085, 0.085, 0.05, 0.75), BLUE);
    k.put(plate([[-0.17, 0.06], [-0.07, 0.17], [0, 0.26], [0.07, 0.17], [0.17, 0.06], [0.08, -0.12], [0, -0.26], [-0.08, -0.12]], 0.05, 0.375, 0.01), STEEL).gem([0, 0, 0.42], [0.06, 0.15, 0.04], BLUE_GEM);
    for (const a of [0.8, -0.8, 1.55, -1.55]) shield(k, a, 0.115, 0.3, BLUE, STEEL);
  },
  (k) => {
    band(k, BLACK, -0.13, 0.13).put(strap(0.42, 0.1, 0.14, 0.05, 0.75), GOLD).put(strap(0.42, -0.14, -0.1, 0.05, 0.75), GOLD);
    for (const [a, h] of [[-0.42, 0.34], [-0.14, 0.42], [0.14, 0.42], [0.42, 0.34]]) shield(k, a, 0.058, h, BLACK, GOLD);
    k.put(plate([[-0.13, 0.12], [0, 0.23], [0.13, 0.12], [0.13, -0.12], [0, -0.23], [-0.13, -0.12]], 0.06, 0.4, 0.01), GOLD).gem([0, 0, 0.44], [0.08, 0.15, 0.045], AMBER);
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
];
const GLOVES: Build[] = GLOVE_CUTS.map(gloves);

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
    k.put(limb([[0, -0.085, -0.12, 0.12, 0.03], [0, -0.085, 0.1, 0.12, 0.03], [0, -0.085, 0.3, 0.125, 0.03]], { radial: 6, round: 1.5 }), sole).put(block([0, -0.12, -0.12], [0.21, 0.09, 0.15]), sole);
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
    if (laces) for (let i = 0; i < 4; i++) for (const t of [-1, 1]) k.put(block([0, 0.13 + i * 0.075, 0.12 - i * 0.008], [0.17, 0.021, 0.022], [0, 0, t * 0.4]), laces, { ink: false }).put(ball([t * 0.085, 0.13 + i * 0.075, 0.108 - i * 0.008], 0.017, [0, 0, 0], 5), GOLD, { ink: false });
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
    k.put(drum([0, -0.36, 0], [0, -0.43, 0], 0.05, 0.05, 8), STEEL).put(block([0, -0.58, 0], [0.105, 0.28, 0.075]), STEEL).put(block([0, -0.58, 0.036], [0.05, 0.21, 0.014]), 0x8d98ac, { ink: false });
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
    k.put(drum([0, -0.56, -0.04], [0, -0.56, 0.01], 0.13, 0.13, 12).translate(0, 0.56, 0).scale(1, 1.4, 1).translate(0, -0.56, 0), STEEL).gem([0, -0.56, 0.02], [0.11, 0.16, 0.07], 0x12a35c, true);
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
    links(k, 0x8f5a2a, 0x8f5a2a, 12, 0.045, 0.32);
    for (const x of [-1, 1]) k.put(plate([[0.13, 0.05], [0.33, 0.13], [0.25, -0.17], [0.15, -0.12]].map(([a, b]) => [a * x, b - 0.34] as [number, number]), 0.05), BRONZE).put(plate([[0.17, 0.02], [0.28, 0.06], [0.23, -0.11], [0.18, -0.08]].map(([a, b]) => [a * x, b - 0.34] as [number, number]), 0.07), 0x7a4a20, { ink: false });
    k.put(plate([[-0.17, 0.13], [0.17, 0.13], [0.16, -0.08], [0, -0.23], [-0.16, -0.08]], 0.06, 0).translate(0, -0.46, 0), BRONZE).put(block([0, -0.44, 0.03], [0.19, 0.19, 0.04]), 0x7a4a20, { ink: false });
    k.put(squareCut(0.075, 0.075).translate(0, -0.44, 0.05), cut(AMBER, 0.6), { glow: true });
  },
  (k) => {
    chain(k, 0xb9c3d4, 30, 0.026, 0.008);
    for (const x of [-1, 1]) k.put(plate([[0, 0.12], [0.095, 0], [0, -0.12], [-0.095, 0]], 0.035).translate(x * 0.21, -0.34, 0), STEEL).gem([x * 0.21, -0.34, 0.02], [0.06, 0.08, 0.035], 0x8fd6ff);
    k.put(plate([[0, 0.25], [0.16, 0], [0, -0.3], [-0.16, 0]], 0.045).translate(0, -0.48, 0), STEEL).gem([0, -0.49, 0.025], [0.115, 0.215, 0.06], BLUE_GEM);
  },
  (k) => {
    // Black plates in gold, three set stones with a drop under each.
    links(k, GOLD, BLACK, 11, 0.075, 0.24);
    for (const x of [-0.23, 0, 0.23]) {
      const y = -0.42 + Math.abs(x) * 0.5;
      const w = x ? 0.075 : 0.105;
      k.put(block([x, y, 0], [w * 2, w * 2.5, 0.07], [0, 0, x * 1.4]), GOLD).put(squareCut(w * 0.68, w * 0.92).rotateZ(x * 1.4).translate(x, y, 0.04), cut(AMBER, 0.6), { glow: true });
      k.put(plate([[0, 0.05], [w * 0.55, -w * 0.5], [0, -w * 1.7], [-w * 0.55, -w * 0.5]], 0.03).translate(x, y - w * 1.75, 0), GOLD).gem([x, y - w * 2.3, 0.015], [w * 0.3, w * 0.75, 0.03], AMBER);
    }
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
const LEAN: Partial<Record<GearKey, V>> = { bow: [0, 0, -0.3], onehand: [0, 0, -0.45], twohand: [0, 0, -0.45], staff: [0, 0, -0.35], belt: [0.4, 0, 0], collar: [0.4, 0, 0], ring: [0.75, 0.45, 0], boots: [0.12, -0.5, 0] };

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
