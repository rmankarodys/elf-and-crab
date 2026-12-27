import * as T from 'three';
import { Sculpt, ball, block, crystal, drum, hoop, limb, spike, type Paint, type V } from '../game/sculpt';
import { gear } from './steamRobot';
import { heroOutline, paintMaterial } from './toon';
import type { HeroClass } from '../game/heroes';
import type { WeaponType } from '../game/items';

/**
 * The Knight, Mage, Barbarian, Beast Master and the two Gnomes, sculpted after their concept art and hung on the
 * joints of the delivered models (which supply the skeleton and the clips), and the heroes' weapons.
 * The Elf Archer has a file of his own (archer.ts); every hero's face is drawn by archerPortrait.ts.
 * Metres, feet on y = 0, facing +Z; the right hand (side −1) holds the weapon.
 */

export type SculptedHero = Exclude<HeroClass, 'elf'>;

/** How far out the shoulders sit, where that's wider than the skeleton's (`dressHero` moves the joints). */
const SHOULDERS = { knight: 0.375, barbarian: 0.385 };

const SKIN = 0xf0c094;
const SKIN_DARK = 0xc98d62;
const STEEL = 0xaab2c4;
const STEEL_LIGHT = 0xd6dcea;
const STEEL_DARK = 0x737b90;
const LEATHER = 0x5e4230;
const LEATHER_DARK = 0x3d2a20;
const FUR = 0xb8b1aa;
const FUR_LIGHT = 0xd9d2c8;
const FUR_DARK = 0x887e76;

export const suffix = (k: number) => (k < 0 ? 'R' : 'L');
const flesh: Paint = (_, n) => (n.y < -0.45 ? SKIN_DARK : SKIN);
export const shaded = (light: number, dark: number): Paint => (_, n) => (n.y < -0.3 || n.z < -0.6 ? dark : light);

/** The skeleton's joints, as a sculpt to hang shapes on. `sx`: how far out the shoulders sit. */
export function rig(sx: number): Sculpt {
  const s = new Sculpt();
  for (const [name, at] of Object.entries({ pelvis: [0, 0.96, 0], spine: [0, 1.1, 0], chest: [0, 1.32, 0], neck: [0, 1.56, 0], head: [0, 1.64, 0], skirtF: [0, 0.98, 0.1], skirtB: [0, 0.98, -0.1], skirtL: [0.18, 0.98, 0], skirtR: [-0.18, 0.98, 0] })) s.bone(name, at as unknown as V);
  s.both((k) => {
    const [e, w] = arm(sx, k);
    s.bone(`sh${suffix(k)}`, [k * sx, 1.49, 0]).bone(`el${suffix(k)}`, e).bone(`wr${suffix(k)}`, w);
    s.bone(`hip${suffix(k)}`, [k * 0.12, 0.92, 0]).bone(`knee${suffix(k)}`, [k * 0.14, 0.51, 0.03]).bone(`ankle${suffix(k)}`, [k * 0.15, 0.1, 0]);
  });
  return s;
}

/** Elbow and wrist at rest. */
export const arm = (sx: number, k: number): [V, V] => [[k * (sx + 0.07), 1.2, -0.03], k < 0 ? [-(sx + 0.05), 0.97, 0.13] : [sx + 0.08, 0.95, 0.05]];

/**
 * A panel of cloth or plate: rows from the top down (height, half-width, distance out), curving back
 * at its sides by `curve`; `hem` lengthens each column of the last row. Faces +Z, then turned by `yaw`.
 */
export function sheet(rows: readonly (readonly [y: number, w: number, z: number])[], { curve = 0.04, thick = 0.014, hem = [0, 0, 0, 0, 0], yaw = 0 }: { curve?: number; thick?: number; hem?: readonly number[]; yaw?: number } = {}): T.BufferGeometry {
  const cols = hem.length;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const back of [0, thick])
    rows.forEach(([y, w, z], r) => {
      for (let c = 0; c < cols; c++) {
        const u = (c / (cols - 1)) * 2 - 1;
        pos.push(w * u, y - (r === rows.length - 1 ? hem[c] : 0), z - curve * u * u - back);
      }
    });
  const B = rows.length * cols;
  const at = (r: number, c: number) => r * cols + c;
  for (let r = 1; r < rows.length; r++)
    for (let c = 1; c < cols; c++) {
      const [a, b, e, d] = [at(r - 1, c - 1), at(r - 1, c), at(r, c - 1), at(r, c)];
      idx.push(a, e, d, a, d, b, B + a, B + d, B + e, B + a, B + b, B + d);
    }
  const loop: number[] = [];
  const last = rows.length - 1;
  for (let r = 0; r < last; r++) loop.push(at(r, 0));
  for (let c = 0; c < cols - 1; c++) loop.push(at(last, c));
  for (let r = last; r > 0; r--) loop.push(at(r, cols - 1));
  for (let c = cols - 1; c > 0; c--) loop.push(at(0, c));
  loop.forEach((p, i) => {
    const q = loop[(i + 1) % loop.length];
    idx.push(p, B + p, B + q, p, B + q, q);
  });
  const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.userData.quads = true;
  return g.rotateY(yaw);
}

/** One tuft of fur, hanging from the origin: a bent, flattened four-sided point (far fewer faces than a spike). */
function tuft(long: number, out: number, r: number): T.BufferGeometry {
  const pos: number[] = [];
  for (const [y, z, w] of [[0.02, 0, r], [-long * 0.5, out * 0.62 + long * 0.08, r * 0.8]]) pos.push(-w, y, z, 0, y, z + w * 0.5, w, y, z, 0, y, z - w * 0.5);
  pos.push(0, -long, out);
  const idx: number[] = [0, 1, 2, 0, 2, 3];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    idx.push(i, i + 4, j + 4, i, j + 4, j, i + 4, 8, j + 4);
  }
  const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** A ring of shaggy tufts hanging round (x, z): `n` of them, from angle `from` over `sweep`. */
export function tufts(s: Sculpt, bone: string, at: V, rx: number, rz: number, n: number, long: number, { r = 0.06, out = 1.25, from = 0, sweep = Math.PI * 2, colors = [FUR, FUR_LIGHT, FUR_DARK] }: { r?: number; out?: number; from?: number; sweep?: number; colors?: readonly number[] } = {}): void {
  for (let i = 0; i < n; i++) {
    const a = from + (i / (sweep > 6 ? n : n - 1)) * sweep;
    const [sx, cz] = [Math.sin(a), Math.cos(a)];
    const l = long * (1 + 0.28 * Math.sin(i * 2.7));
    // Broad side outward: laid along the ring.
    const g = tuft(l, Math.hypot(rx * sx, rz * cz) * (out - 1), r).rotateY(a);
    s.put(bone, g.translate(at[0] + sx * rx, at[1], at[2] + cz * rz), colors[i % colors.length]);
  }
}

export function hand(s: Sculpt, k: number, at: V, r: number, paint: Paint): void {
  const bone = `wr${suffix(k)}`;
  s.put(bone, ball([at[0], at[1] - 0.01, at[2]], [r * 0.85, r, r], [0.3, 0, 0], 9), paint);
  // Knuckles wrapped round the grip, and the thumb over them.
  for (let i = 0; i < 3; i++) s.put(bone, limb([[at[0] + k * r * 0.55, at[1] + r * (0.55 - i * 0.6), at[2] + r * 0.35, r * 0.3], [at[0] - k * r * 0.35, at[1] + r * (0.5 - i * 0.6), at[2] + r * 0.95, r * 0.28]], { radial: 5, steps: 1 }), paint, { ink: i !== 1 });
}

export function boots(s: Sculpt, { shin, foot, sole = LEATHER_DARK, wide = 0.075 }: { shin: Paint; foot: Paint; sole?: number; wide?: number }): void {
  s.both((k) => {
    const x = k * 0.15;
    s.put(`knee${suffix(k)}`, limb([[k * 0.142, 0.4, 0.015, wide * 1.12], [k * 0.147, 0.25, -0.005, wide * 1.08], [x, 0.09, 0, wide * 0.86]], { radial: 9 }), shin);
    s.put(`ankle${suffix(k)}`, limb([[x, 0.07, -0.045, wide * 0.95, 0.06], [x + k * 0.01, 0.062, 0.07, wide, 0.054], [x + k * 0.025, 0.045, 0.185, wide * 0.8, 0.036]], { radial: 9 }), foot);
    s.put(`ankle${suffix(k)}`, limb([[x, 0.012, -0.05, wide, 0.012], [x + k * 0.01, 0.012, 0.07, wide * 1.06, 0.012], [x + k * 0.025, 0.012, 0.2, wide * 0.8, 0.012]], { radial: 8 }), sole);
  });
}

export function thighs(s: Sculpt, r: number, paint: Paint): void {
  s.both((k) => {
    s.put(`hip${suffix(k)}`, limb([[k * 0.115, 0.93, 0, r], [k * 0.125, 0.75, 0.01, r * 0.98], [k * 0.14, 0.5, 0.03, r * 0.74]], { radial: 9 }), paint);
    s.put(`knee${suffix(k)}`, limb([[k * 0.14, 0.52, 0.03, r * 0.76], [k * 0.145, 0.38, 0.01, r * 0.72]], { radial: 9, steps: 1 }), paint);
  });
}

export function belt(s: Sculpt, y: number, r: number, buckle: number, tall = 0.075): void {
  s.put('pelvis', limb([[0, y - tall / 2, 0, r, r * 0.76], [0, y + tall / 2, 0, r * 0.98, r * 0.74]], { radial: 14, steps: 1, round: 0.1 }), LEATHER);
  const z = r * 0.75 + 0.018;
  s.put('pelvis', block([0, y, z], [tall * 1.5, tall * 1.35, 0.03]), buckle, { flat: true }).put('pelvis', block([0, y, z + 0.012], [tall * 0.9, tall * 0.75, 0.022]), LEATHER_DARK, { ink: false });
}

/** A strap lying across the chest, corner to corner. */
export function strap(s: Sculpt, a: V, m: V, b: V, wide = 0.036): void {
  s.put('chest', limb([[...a, wide, 0.014], [...m, wide, 0.014], [...b, wide, 0.014]], { radial: 6, steps: 4, round: 0.3 }), LEATHER_DARK);
}

// ── The Knight ──────────────────────────────────────────────────────────────────────────────────

const BLUE = 0x2550a8;
const BLUE_DARK = 0x183a80;
const MAIL = 0x34363f;
/** Polished plate: clean faces, a long highlight down one side and shade down the other (not a patch per facet). */
const PLATE = 0xa7b1c9;
const PLATE_LIGHT = 0xe9eefa;
const PLATE_DARK = 0x717c98;
const armour = (_: T.Vector3, n: T.Vector3): number => (n.y < -0.6 || n.x > 0.62 || n.z < -0.75 ? PLATE_DARK : n.x < -0.28 && n.x > -0.66 && n.z > 0.1 ? PLATE_LIGHT : PLATE);
const trimmed: Paint = (_, n) => (n.y < -0.5 ? PLATE_DARK : n.x > 0.55 || n.z < -0.6 ? PLATE : PLATE_LIGHT);

function knight(): Sculpt {
  const s = rig(SHOULDERS.knight);
  s.put('neck', limb([[0, 1.54, 0, 0.09], [0, 1.67, 0.012, 0.072]], { radial: 9 }), SKIN).put('neck', limb([[0, 1.53, 0, 0.12, 0.1], [0, 1.585, 0, 0.098, 0.088]], { radial: 10, round: 0.2 }), MAIL);
  // Breastplate: broad and deep at the top, drawn in at the waist, its lower edge in a point.
  s.put('chest', limb([[0, 1.225, 0.005, 0.165, 0.135], [0, 1.31, 0.018, 0.23, 0.182], [0, 1.42, 0.02, 0.305, 0.2], [0, 1.5, 0.005, 0.292, 0.175], [0, 1.565, -0.01, 0.17, 0.11]], { radial: 16, steps: 3, round: 0.3 }), armour);
  s.put('chest', sheet([[1.225, 0.152, 0.15], [1.29, 0.2, 0.192], [1.315, 0.212, 0.2]], { curve: 0.13, thick: 0.02, hem: [0.02, 0.0, -0.022, -0.055, -0.022, 0.0, 0.02] }), armour);
  // The cloak's collar, and its clasps.
  s.put('chest', hoop([0, 1.575, -0.02], 0.158, 0.044, { turn: [0.2, 0, 0], squash: 0.88 }), BLUE);
  s.both((k) => s.put('chest', ball([k * 0.15, 1.515, 0.15], [0.046, 0.046, 0.024], [-0.3, k * 0.35, 0], 10), PLATE_LIGHT).put('chest', ball([k * 0.152, 1.517, 0.17], [0.026, 0.026, 0.014], [-0.3, k * 0.35, 0], 8), PLATE_DARK, { ink: false }));
  s.put('spine', limb([[0, 1.04, 0, 0.158, 0.118], [0, 1.14, 0.004, 0.156, 0.12], [0, 1.25, 0.004, 0.172, 0.13]], { radial: 14, round: 0.2 }), armour);
  s.put('spine', hoop([0, 1.145, 0.004], 0.158, 0.011, { squash: 0.78 }), PLATE_DARK);
  s.put('pelvis', limb([[0, 0.86, 0, 0.15, 0.12], [0, 1.0, 0, 0.168, 0.128]], { radial: 10 }), MAIL);
  belt(s, 1.02, 0.186, PLATE_LIGHT, 0.072);
  // Skirt of plates, with the blue tabard down the front.
  const fauld = (yaw: number, w: number, z: number) => sheet([[1.0, w * 0.8, z], [0.9, w, z + 0.025], [0.79, w * 1.16, z + 0.06]], { yaw, curve: 0.05, hem: [0, 0.012, 0.03, 0.012, 0], thick: 0.02 });
  const faulds: Paint = (q, n) => (q.y < 0.82 ? PLATE_LIGHT : armour(q, n));
  s.put('skirtF', fauld(0, 0.165, 0.142), faulds).put('skirtB', fauld(Math.PI, 0.165, 0.142), faulds);
  s.put('skirtL', fauld(Math.PI / 2, 0.11, 0.19), faulds).put('skirtR', fauld(-Math.PI / 2, 0.11, 0.19), faulds);
  s.put('skirtF', sheet([[1.0, 0.062, 0.17], [0.86, 0.068, 0.205], [0.67, 0.074, 0.235]], { curve: 0.006, hem: [0, 0.02, 0.05, 0.02, 0] }), (q) => (Math.abs(q.x) > 0.055 ? BLUE_DARK : BLUE));

  s.both((k) => {
    const [L, [e, w]] = [suffix(k), arm(SHOULDERS.knight, k)];
    const sx = SHOULDERS.knight;
    s.put(`sh${L}`, limb([[k * sx, 1.47, 0, 0.088], [e[0], e[1], e[2], 0.07]], { radial: 9 }), MAIL);
    s.put(`sh${L}`, limb([[k * (sx + 0.02), 1.41, -0.008, 0.102], [k * (sx + 0.055), 1.27, -0.02, 0.086]], { radial: 12, steps: 1, round: 0.2 }), armour);
    // Great shoulder plates: a deep dome, wide over the arm, over a flared and lighter rim.
    s.put(`sh${L}`, ball([k * (sx + 0.018), 1.505, 0], [0.198, 0.152, 0.196], [0, 0, -k * 0.42], 14), armour);
    s.put(`sh${L}`, limb([[k * (sx + 0.05), 1.468, 0, 0.196, 0.2], [k * (sx + 0.078), 1.402, 0, 0.206, 0.21]], { radial: 14, steps: 1, round: 0.06 }), trimmed);
    s.put(`el${L}`, ball([e[0], e[1], e[2] - 0.004], [0.084, 0.088, 0.088], [0, 0, 0], 10), PLATE_DARK);
    // Heavy gauntlets: the forearm flares to the elbow, the cuff to the hand.
    const mid = (t: number): V => [e[0] + (w[0] - e[0]) * t, e[1] + (w[1] - e[1]) * t, e[2] + (w[2] - e[2]) * t];
    s.put(`el${L}`, limb([[...mid(0.06), 0.112], [...mid(0.3), 0.108], [...mid(0.74), 0.074]], { radial: 12, round: 0.1 }), armour);
    s.put(`el${L}`, limb([[...mid(0.62), 0.076], [...mid(0.94), 0.1]], { radial: 12, steps: 1, round: 0.06 }), trimmed);
    hand(s, k, w, 0.07, k < 0 ? MAIL : armour);
    s.put(`hip${L}`, limb([[k * 0.115, 0.92, 0, 0.1], [k * 0.13, 0.7, 0.01, 0.09]], { radial: 9 }), MAIL);
    s.put(`hip${L}`, limb([[k * 0.122, 0.82, 0.012, 0.118], [k * 0.135, 0.56, 0.026, 0.092]], { radial: 12, steps: 1, round: 0.25 }), armour);
    s.put(`knee${L}`, ball([k * 0.142, 0.51, 0.045], [0.098, 0.104, 0.094], [0, 0, 0], 10), trimmed).put(`knee${L}`, spike([k * 0.142, 0.52, 0.12], [k * 0.142, 0.52, 0.18], 0.052, [0, 0, 0], 1, 4), PLATE);
    s.put(`knee${L}`, limb([[k * 0.143, 0.43, 0.018, 0.09], [k * 0.146, 0.31, -0.004, 0.102], [k * 0.15, 0.13, 0, 0.074]], { radial: 12, round: 0.3 }), armour);
    // Pointed sabatons, in overlapping plates.
    const x = k * 0.15;
    s.put(`ankle${L}`, limb([[x, 0.075, -0.055, 0.082, 0.074], [x + k * 0.01, 0.072, 0.075, 0.096, 0.068], [x + k * 0.034, 0.034, 0.265, 0.022, 0.022]], { radial: 12 }), armour);
    s.put(`ankle${L}`, drum([x, 0.12, -0.005], [x, 0.17, 0], 0.106, 0.084, 12), trimmed);
  });

  // Helmet: a round skull-cap with cheek plates, the slotted visor pushed up, blond hair beneath it.
  s.put('head', ball([0, 1.858, -0.035], [0.166, 0.152, 0.166], [-0.22, 0, 0], 14), armour);
  s.put('head', limb([[0, 1.8, -0.055, 0.152, 0.13], [0, 1.68, -0.05, 0.125, 0.105]], { radial: 12, steps: 1, round: 0.1 }), armour);
  s.both((k) => {
    s.put('head', limb([[k * 0.142, 1.84, 0.03, 0.026, 0.07], [k * 0.146, 1.74, 0.03, 0.024, 0.06], [k * 0.122, 1.655, 0.055, 0.02, 0.035]], { radial: 7 }), PLATE);
    s.put('head', drum([k * 0.15, 1.862, 0.01], [k * 0.19, 1.862, 0.01], 0.042, 0.034, 9), PLATE_LIGHT);
  });
  // A swept fringe: overlapping locks combed to one side.
  for (const [x0, x1, y, c] of [[-0.13, -0.035, 1.882, 0xc9973a], [-0.085, 0.03, 1.898, 0xe2b650], [-0.02, 0.095, 1.9, 0xd3a03c], [0.05, 0.138, 1.888, 0xe2b650]] as const)
    s.put('head', limb([[x0, y + 0.03, 0.115 - Math.abs(x0) * 0.35, 0.036, 0.026], [(x0 + x1) / 2, y - 0.002, 0.15 - Math.abs(x0 + x1) * 0.2, 0.036, 0.024], [x1, y - 0.03, 0.15 - Math.abs(x1) * 0.45, 0.005]], { radial: 7, steps: 2 }), c);
  const visor = (g: T.BufferGeometry) => g.scale(1.1, 1.18, 1.2).rotateX(-0.42).translate(0, 1.965, 0.052);
  s.put('head', visor(sheet([[0.075, 0.105, 0.05], [0.03, 0.15, 0.09], [-0.045, 0.158, 0.1]], { curve: 0.12, thick: 0.022, hem: [0, 0, 0, 0, 0, 0, 0] })), armour);
  for (const x of [-0.08, -0.04, 0, 0.04, 0.08]) s.put('head', visor(block([x, 0.0, 0.094 - x * x * 5], [0.016, 0.044, 0.012], [-0.3, x * 2, 0])), 0x23242b, { ink: false });
  return s;
}

/** The Knight's shield, a white fir on blue: centred on its grip, facing +Z. */
function shield(): Sculpt {
  const s = new Sculpt();
  const board = (k: number, z: number, thick: number) => sheet([[0.33 * k, 0.17 * k, z], [0.26 * k, 0.225 * k, z], [0.02, 0.23 * k, z + 0.012], [-0.2 * k, 0.15 * k, z + 0.006], [-0.42 * k, 0.012 * k, z - 0.02]], { curve: 0.05, thick, hem: [0, 0, 0, 0, 0, 0, 0] });
  s.put('body', board(1, 0.02, 0.035), STEEL_LIGHT).put('body', board(0.86, 0.034, 0.02), (q) => (q.x > 0 ? BLUE : 0x3163c4), { ink: false });
  const z = 0.052;
  for (const [y, w, h] of [[0.02, 0.055, 0.15], [-0.055, 0.078, 0.14], [-0.14, 0.096, 0.14]]) s.put('body', sheet([[y + h, 0.004, z], [y, w, z - 0.004]], { curve: 0.006, hem: [0, 0.012, -0.012, 0.012, 0] }), 0xf4f6ff, { ink: false });
  s.put('body', sheet([[-0.14, 0.016, z], [-0.27, 0.012, z - 0.012]], { curve: 0 }), 0xf4f6ff, { ink: false });
  return s;
}

// ── The Mage ────────────────────────────────────────────────────────────────────────────────────

function mage(): Sculpt {
  const s = rig(0.27);
  const [violet, deep, gold, goldDark, white, grey] = [0x64338e, 0x3f1d60, 0xe0b048, 0xa87a2a, 0xeef0f6, 0xb9bccb];
  const robe = shaded(violet, deep);
  s.put('neck', limb([[0, 1.53, 0, 0.09], [0, 1.67, 0.01, 0.065]], { radial: 9 }), SKIN);
  s.put('chest', limb([[0, 1.24, 0, 0.158, 0.125], [0, 1.36, 0.006, 0.19, 0.142], [0, 1.47, 0, 0.215, 0.135], [0, 1.555, -0.005, 0.12, 0.09]], { radial: 12, round: 0.3 }), robe);
  s.put('spine', limb([[0, 1.04, 0, 0.158, 0.122], [0, 1.26, 0, 0.16, 0.126]], { radial: 12 }), robe);
  // A broad collar lying on the shoulders, gold-edged, its ends falling to the belt.
  s.both((k) => {
    s.put('chest', limb([[k * 0.05, 1.575, -0.1, 0.04, 0.02], [k * 0.19, 1.555, -0.05, 0.085, 0.026], [k * 0.2, 1.53, 0.05, 0.085, 0.026], [k * 0.115, 1.42, 0.15, 0.05, 0.016], [k * 0.03, 1.2, 0.152, 0.018, 0.01]], { radial: 8, steps: 3 }), violet);
    s.put('chest', limb([[k * 0.06, 1.57, -0.12, 0.018], [k * 0.25, 1.535, -0.1, 0.024], [k * 0.285, 1.51, 0.04, 0.026], [k * 0.165, 1.41, 0.15, 0.024], [k * 0.045, 1.19, 0.16, 0.018]], { radial: 6, steps: 3 }), gold);
  });
  s.put('pelvis', limb([[0, 0.88, 0, 0.165, 0.13], [0, 1.03, 0, 0.162, 0.126]], { radial: 12 }), deep);
  belt(s, 1.035, 0.178, gold, 0.07);
  // The robe: four overlapping gores, so it swings with the legs; gold hem and front.
  const HEM = 0.2;
  const cloth: Paint = (q, n) => (q.y < HEM + 0.085 ? (n.z < -0.5 ? goldDark : gold) : n.y < -0.4 ? deep : violet);
  const gore = (yaw: number, w: number, z: number, out: number, hem: number[], curve = 0.12) => sheet([[1.03, w * 0.62, z], [0.78, w * 0.85, z + out * 0.3], [0.5, w * 1.05, z + out * 0.65], [HEM + 0.085, w * 1.24, z + out * 0.95], [HEM, w * 1.3, z + out]], { yaw, curve, hem, thick: 0.02 });
  s.put('skirtB', gore(Math.PI, 0.25, 0.125, 0.23, [0.02, -0.01, 0.05, -0.01, 0.02]), cloth);
  s.both((k) => s.put(`skirt${suffix(k)}`, gore((k * Math.PI) / 2, 0.21, 0.165, 0.2, [0.0, 0.03, -0.01, 0.03, 0.0], 0.05), cloth));
  s.put('skirtF', gore(0, 0.23, 0.13, 0.19, [0.0, -0.02, 0.07, -0.02, 0.0]), cloth);
  s.put('skirtF', sheet([[1.0, 0.03, 0.145], [0.6, 0.045, 0.235], [0.14, 0.062, 0.34]], { curve: 0.004, hem: [0, 0.02, 0.05, 0.02, 0] }), gold);
  s.put('skirtF', sheet([[1.0, 0.03, 0.17], [0.78, 0.034, 0.22], [0.58, 0.04, 0.265]], { curve: 0.003, hem: [0, 0, 0, 0, 0] }), LEATHER);
  thighs(s, 0.085, LEATHER_DARK);
  boots(s, { shin: (q) => (q.y > 0.3 ? LEATHER : LEATHER_DARK + 0x0a0806), foot: LEATHER });

  s.both((k) => {
    const [L, [e, w]] = [suffix(k), arm(0.27, k)];
    s.put(`sh${L}`, limb([[k * 0.262, 1.485, 0, 0.098], [k * 0.3, 1.36, -0.012, 0.088], [e[0], e[1], e[2], 0.08]], { radial: 9 }), robe);
    // Bell sleeves: open and dark inside, longest underneath, with a deep gold cuff.
    const t = (f: number, drop = 0): V => [e[0] + (w[0] - e[0]) * f, e[1] + (w[1] - e[1]) * f - drop, e[2] + (w[2] - e[2]) * f - drop * 0.6];
    s.put(`el${L}`, limb([[...t(0), 0.082], [...t(0.35, 0.01), 0.1, 0.11], [...t(0.68, 0.035), 0.122, 0.15], [...t(0.84, 0.05), 0.134, 0.175]], { radial: 10, steps: 2, round: 0.02 }), (q, n) => (n.y < -0.72 ? 0x3a2360 : q.y < t(0.62, 0.03)[1] ? gold : n.z < -0.5 ? deep : violet));
    s.put(`wr${L}`, limb([[...t(0.72), 0.036], [...w, 0.036]], { radial: 7, steps: 1 }), SKIN);
    hand(s, k, w, 0.05, flesh);
  });

  // White hair, moustache and a long pointed beard in locks.
  s.put('head', limb([[0, 1.88, -0.05, 0.146, 0.12], [0, 1.76, -0.07, 0.15, 0.105], [0, 1.6, -0.1, 0.13, 0.07], [0, 1.47, -0.12, 0.07, 0.03]], { radial: 11 }), (_, n) => (n.y < -0.2 ? grey : white));
  s.both((k) => {
    s.put('head', limb([[k * 0.142, 1.87, 0.03, 0.026, 0.045], [k * 0.148, 1.74, 0.045, 0.028, 0.05], [k * 0.13, 1.64, 0.07, 0.03, 0.045]], { radial: 7 }), white);
    s.put('head', ball([k * 0.158, 1.775, -0.005], [0.022, 0.042, 0.03], [0, 0, -k * 0.25], 8), flesh);
    s.put('head', limb([[k * 0.008, 1.735, 0.155, 0.022], [k * 0.06, 1.717, 0.147, 0.024], [k * 0.12, 1.668, 0.118, 0.006]], { radial: 6, steps: 3 }), white);
  });
  const lock = (x: number, long: number, r: number, c: number, z = 0.12) => s.put('head', limb([[x, 1.7, z, r, r * 0.62], [x * 0.95, 1.7 - long * 0.45, z + 0.045, r * 1.02, r * 0.55], [x * 0.4, 1.7 - long, z + 0.06, 0.006]], { radial: 7, steps: 3 }), c);
  lock(-0.088, 0.26, 0.05, grey, 0.085);
  lock(0.088, 0.26, 0.05, grey, 0.085);
  lock(-0.045, 0.36, 0.062, white, 0.108);
  lock(0.045, 0.34, 0.062, white, 0.108);
  lock(0, 0.44, 0.062, white, 0.122);

  // The hat: a wide dipping brim, a gold band, and a tall crown that folds over at the tip.
  s.put('head', limb([[0, 1.898, -0.012, 0.29, 0.285], [0, 1.915, -0.014, 0.2, 0.2]], { radial: 16, steps: 1, round: 0.05 }).applyMatrix4(new T.Matrix4().makeTranslation(0, 1.9, 0).multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(-0.1, 0, 0.1))).multiply(new T.Matrix4().makeTranslation(0, -1.9, 0))), (_, n) => (n.y < 0 ? deep : violet));
  s.put('head', limb([[0, 1.9, -0.018, 0.168, 0.168], [-0.004, 2.04, -0.03, 0.118, 0.118], [-0.02, 2.17, -0.07, 0.08, 0.08], [-0.06, 2.25, -0.16, 0.045], [-0.1, 2.22, -0.27, 0.006]], { radial: 11, steps: 2, round: 0.05 }), (q, n) => (q.y < 1.955 ? gold : n.y < -0.1 || n.z < -0.55 ? deep : violet));
  return s;
}

// ── The Barbarian and the Beast Master ──────────────────────────────────────────────────────────

/** Bare, muscled arms with leather bracers. */
export function bareArms(s: Sculpt, sx: number, k: number, r: number, skin: Paint = flesh, bracer = LEATHER, band = LEATHER_DARK): void {
  const [L, [e, w]] = [suffix(k), arm(sx, k)];
  s.put(`sh${L}`, limb([[k * (sx - 0.01), 1.48, 0, r * 1.02], [k * (sx + 0.035), 1.37, 0.0, r * 0.98], [e[0], e[1], e[2], r * 0.7]], { radial: 10, steps: 3 }), skin);
  s.put(`sh${L}`, ball([k * (sx + 0.045), 1.345, 0.028], [r * 0.82, r * 1.0, r * 0.86], [0, 0, k * 0.2], 9), skin);
  const mid = (f: number): V => [e[0] + (w[0] - e[0]) * f, e[1] + (w[1] - e[1]) * f, e[2] + (w[2] - e[2]) * f];
  s.put(`el${L}`, limb([[...e, r * 0.74], [...mid(0.32), r * 0.9], [...w, r * 0.5]], { radial: 9 }), skin);
  s.put(`el${L}`, drum(mid(0.26), mid(0.9), r * 0.97, r * 0.68, 10), bracer);
  for (const f of [0.34, 0.6, 0.84]) s.put(`el${L}`, drum(mid(f - 0.05), mid(f + 0.05), r * (1.08 - f * 0.36), r * (1.05 - f * 0.36), 10), band);
  hand(s, k, w, r * 0.62, skin);
}

export function furCuffs(s: Sculpt, y = 0.43): void {
  s.both((k) => {
    s.put(`knee${suffix(k)}`, limb([[k * 0.143, y + 0.015, 0.018, 0.1], [k * 0.145, y - 0.05, 0.01, 0.112]], { radial: 9, steps: 1, round: 0.5 }), FUR);
    tufts(s, `knee${suffix(k)}`, [k * 0.145, y - 0.01, 0.01], 0.092, 0.092, 9, 0.13, { r: 0.045, out: 1.35 });
  });
}

export function strappedBoots(s: Sculpt): void {
  boots(s, { shin: LEATHER, foot: LEATHER, wide: 0.08 });
  s.both((k) => {
    for (const [y, tilt] of [[0.29, 0.25], [0.22, -0.25], [0.15, 0.2]]) s.put(`knee${suffix(k)}`, hoop([k * 0.148, y, 0], 0.084, 0.013, { turn: [0, 0, tilt] }), LEATHER_DARK);
  });
}

function barbarian(): Sculpt {
  const s = rig(SHOULDERS.barbarian);
  const [tunic, tunicDark, kilt, kiltDark, trim, trousers] = [0x5b4234, 0x3f2c24, 0x46688f, 0x2d4769, 0x9aa7b8, 0x46342c];
  s.put('neck', limb([[0, 1.53, 0, 0.14, 0.115], [0, 1.67, 0.01, 0.1]], { radial: 9 }), flesh);
  const chest = limb([[0, 1.22, 0, 0.19, 0.148], [0, 1.33, 0.014, 0.265, 0.186], [0, 1.45, 0.012, 0.328, 0.188], [0, 1.555, -0.01, 0.2, 0.125]], { radial: 14, round: 0.3 });
  s.put('chest', chest, shaded(tunic, tunicDark)).put('chest', sheet([[1.565, 0.105, 0.142], [1.49, 0.062, 0.196], [1.39, 0.004, 0.214]], { curve: 0.012, thick: 0.03 }), SKIN);
  strap(s, [-0.22, 1.5, 0.12], [0, 1.35, 0.212], [0.18, 1.22, 0.135]);
  strap(s, [0.22, 1.5, 0.12], [0, 1.34, 0.216], [-0.18, 1.22, 0.135]);
  s.put('spine', limb([[0, 1.03, 0, 0.184, 0.14], [0, 1.26, 0, 0.196, 0.152]], { radial: 12 }), shaded(tunic, tunicDark));
  s.put('pelvis', limb([[0, 0.87, 0, 0.17, 0.135], [0, 1.02, 0, 0.176, 0.135]], { radial: 12 }), trousers);
  belt(s, 1.04, 0.212, STEEL_LIGHT, 0.112);
  // The kilt: blue panels, edged in grey.
  const cloth: Paint = (q, n) => (q.y < 0.6 ? trim : n.y < -0.4 ? kiltDark : kilt);
  const panel = (yaw: number, w: number, z: number, long: number) => sheet([[1.02, w * 0.75, z], [0.8, w * 1.04, z + 0.055], [0.62, w * 1.28, z + 0.11], [0.55 - long, w * 1.36, z + 0.125]], { yaw, curve: 0.07, hem: [0.06, 0.02, 0.0, 0.03, 0.07], thick: 0.018 });
  s.put('skirtB', panel(Math.PI, 0.2, 0.13, 0.02), cloth).put('skirtL', panel(Math.PI / 2, 0.15, 0.175, 0), cloth).put('skirtR', panel(-Math.PI / 2, 0.15, 0.175, 0), cloth);
  s.put('skirtF', panel(0, 0.18, 0.13, 0.02), cloth);
  s.put('skirtF', sheet([[1.0, 0.04, 0.165], [0.8, 0.045, 0.215], [0.62, 0.05, 0.25]], { curve: 0.004, hem: [0, 0.01, 0.02, 0.03, 0.04] }), LEATHER);
  thighs(s, 0.112, trousers);
  strappedBoots(s);
  furCuffs(s);
  s.both((k) => {
    bareArms(s, SHOULDERS.barbarian, k, 0.128);
    // Fur over each shoulder, shaggy at the edge.
    const L = suffix(k);
    const sx = SHOULDERS.barbarian;
    s.put(`sh${L}`, ball([k * (sx - 0.02), 1.55, -0.01], [0.175, 0.098, 0.178], [0, 0, -k * 0.38], 10), FUR);
    const from = k > 0 ? -0.35 : Math.PI + 0.05;
    tufts(s, `sh${L}`, [k * (sx - 0.005), 1.53, -0.01], 0.15, 0.155, 10, 0.2, { r: 0.07, out: 1.3, from, sweep: Math.PI + 0.3, colors: [FUR, FUR_DARK] });
    tufts(s, `sh${L}`, [k * (sx - 0.02), 1.59, -0.01], 0.115, 0.13, 8, 0.15, { r: 0.066, out: 1.75, from: from + 0.15, sweep: Math.PI, colors: [FUR_LIGHT, FUR] });
    s.put('chest', ball([k * 0.2, 1.478, 0.182], [0.056, 0.056, 0.026], [-0.2, k * 0.3, 0], 10), STEEL).put('chest', ball([k * 0.202, 1.481, 0.204], [0.032, 0.032, 0.014], [-0.2, k * 0.3, 0], 8), 0x3c4048, { ink: false });
  });
  // The mantle round the neck.
  s.put('chest', hoop([0, 1.56, -0.03], 0.195, 0.066, { turn: [0.22, 0, 0], squash: 0.86 }), FUR);
  tufts(s, 'chest', [0, 1.585, -0.03], 0.225, 0.175, 14, 0.16, { r: 0.064, out: 1.45, from: 0.62, sweep: Math.PI * 2 - 1.24 });

  // Red hair swept back off shaved sides; a great beard with two ringed braids.
  const [red, bright, deep] = [0xa9441c, 0xc65c26, 0x7c2c12];
  for (const [i, [y, z, l, back]] of ([[1.925, 0.095, 0.1, 0.02], [1.945, 0.055, 0.12, 0.08], [1.945, 0.0, 0.13, 0.12], [1.93, -0.06, 0.12, 0.16], [1.88, -0.115, 0.1, 0.18], [1.8, -0.135, 0.02, 0.17]] as const).entries())
    for (const x of [-0.05, 0, 0.05]) s.put('head', spike([x, y - Math.abs(x) * 0.35, z], [x * 1.3, y + l * (x ? 0.62 : 0.9), z - back], 0.062, [0, 0.03, 0.02], 0.8, 6), x ? red : i % 2 ? bright : red);
  for (const x of [-0.045, 0.045, 0]) s.put('head', limb([[x, 1.88, -0.12, 0.05], [x * 1.2, 1.72, -0.18, 0.055], [x * 1.5, 1.52, -0.21, 0.01]], { radial: 7 }), x ? red : bright);
  beard(s, [red, bright, deep], 0.13);
  s.both((k) => {
    s.put('head', ball([k * 0.152, 1.775, 0], [0.022, 0.044, 0.032], [0, 0, -k * 0.2], 8), flesh);
    for (const [y, r] of [[1.55, 0.03], [1.495, 0.028], [1.44, 0.024]]) s.put('head', ball([k * 0.05, y, 0.17], [r, r * 1.15, r], [0, 0, 0], 8), y === 1.495 ? bright : red);
    s.put('head', drum([k * 0.05, 1.575, 0.168], [k * 0.05, 1.6, 0.165], 0.032, 0.032, 8), STEEL).put('head', drum([k * 0.05, 1.4, 0.17], [k * 0.05, 1.42, 0.17], 0.026, 0.026, 8), STEEL);
    s.put('head', spike([k * 0.05, 1.41, 0.17], [k * 0.05, 1.33, 0.17], 0.024), red);
  });
  return s;
}

/** A full beard in locks round the jaw, joined to the sideburns, under a thick moustache. */
export function beard(s: Sculpt, [base, light, dark]: readonly [number, number, number], long: number): void {
  s.put('head', limb([[0, 1.69, 0.028, 0.14, 0.112], [0, 1.655, 0.045, 0.122, 0.106], [0, 1.62, 0.066, 0.074, 0.066]], { radial: 12 }), (q, n) => (n.y > 0.5 ? dark : q.z > 0.1 ? base : dark));
  for (const [x, l, c] of [[-0.118, 0.6, dark], [0.118, 0.6, dark], [-0.038, 1.06, base], [0.038, 1.0, base], [-0.082, 0.86, light], [0.082, 0.86, light]] as const) s.put('head', limb([[x, 1.674, 0.137 - Math.abs(x) * 0.55, 0.04, 0.026], [x * 0.9, 1.674 - long * l * 0.5, 0.155 - Math.abs(x) * 0.5, 0.045, 0.03], [x * 0.55, 1.674 - long * l, 0.15 - Math.abs(x) * 0.4, 0.006]], { radial: 7 }), c);
  s.both((k) => {
    s.put('head', limb([[k * 0.006, 1.734, 0.158, 0.016], [k * 0.05, 1.726, 0.152, 0.019], [k * 0.1, 1.694, 0.124, 0.006]], { radial: 6, steps: 3 }), light);
    s.put('head', limb([[k * 0.139, 1.86, 0.035, 0.012, 0.03], [k * 0.142, 1.77, 0.04, 0.014, 0.036], [k * 0.13, 1.69, 0.055, 0.018, 0.04]], { radial: 6 }), dark);
  });
}

// ── The Beast Master ────────────────────────────────────────────────────────────────────────────

const ELF_SKIN = 0xf8bd84;
const ELF_SKIN_DARK = 0xd48f58;
const elfFlesh: Paint = (_, n) => (n.y < -0.45 ? ELF_SKIN_DARK : ELF_SKIN);
const PELT = 0xab9a8c;
const PELT_LIGHT = 0xc2b3a5;
const PELT_DARK = 0x83746a;
const BOOT = 0x6b4532;
const BOOT_DARK = 0x4c3023;

/** A lean elf of the wilds, after the art: long ears, dark hair swept back, a grey pelt clasped at the chest over a sleeveless ochre tunic. */
function beastmaster(): Sculpt {
  const s = rig(0.31);
  const [ochre, ochreDark, trousers, trousersDark] = [0xa06a34, 0x774a22, 0x513a33, 0x3a2925];
  const pelt: Paint = (_, n) => (n.y < -0.35 ? PELT_DARK : n.y > 0.8 ? PELT_LIGHT : PELT);
  s.put('neck', limb([[0, 1.53, 0, 0.1, 0.09], [0, 1.67, 0.012, 0.076]], { radial: 10 }), elfFlesh);
  s.put('chest', limb([[0, 1.24, 0, 0.155, 0.124], [0, 1.35, 0.01, 0.214, 0.156], [0, 1.46, 0.006, 0.256, 0.154], [0, 1.555, -0.008, 0.155, 0.105]], { radial: 14, round: 0.3 }), shaded(ochre, ochreDark));
  // Bare at the throat.
  s.put('chest', sheet([[1.57, 0.1, 0.112], [1.51, 0.068, 0.158], [1.43, 0.012, 0.176]], { curve: 0.014, thick: 0.03 }), ELF_SKIN, { ink: false });
  // The tunic crosses over: its seam, and a crease or two.
  const crease = (from: V, to: V, r = 0.008) => s.put('chest', limb([[...from, 0.002], [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2 + 0.006, r], [...to, 0.002]], { radial: 5, steps: 2 }), ochreDark, { ink: false });
  crease([0.0, 1.41, 0.17], [-0.12, 1.25, 0.122], 0.011);
  crease([0.12, 1.36, 0.145], [0.05, 1.27, 0.14]);
  s.put('spine', limb([[0, 1.03, 0, 0.155, 0.12], [0, 1.26, 0, 0.158, 0.126]], { radial: 14 }), shaded(ochre, ochreDark));
  s.put('pelvis', limb([[0, 0.87, 0, 0.152, 0.125], [0, 1.02, 0, 0.158, 0.125]], { radial: 12 }), trousers);
  belt(s, 1.045, 0.182, STEEL_LIGHT, 0.09);
  // Tunic tails, cut in long uneven points.
  const cloth: Paint = (_, n) => (n.y < -0.4 ? ochreDark : ochre);
  const tail = (yaw: number, w: number, z: number, hem: number[]) => sheet([[1.03, w * 0.76, z], [0.9, w * 0.98, z + 0.04], [0.8, w * 1.16, z + 0.072]], { yaw, curve: 0.055, hem, thick: 0.018 });
  s.put('skirtF', tail(0, 0.17, 0.122, [0.03, 0.1, 0.02, 0.09, 0.2, 0.1, 0.02]), cloth).put('skirtB', tail(Math.PI, 0.18, 0.122, [0.02, 0.12, 0.03, 0.15, 0.03, 0.12, 0.02]), cloth);
  s.put('skirtL', tail(Math.PI / 2, 0.135, 0.165, [0.02, 0.06, 0.15, 0.05, 0.0]), cloth).put('skirtR', tail(-Math.PI / 2, 0.135, 0.165, [0.0, 0.07, 0.16, 0.06, 0.02]), cloth);
  for (const [x, y, l] of [[-0.09, 0.94, 0.12], [0.06, 0.9, 0.16]]) s.put('skirtF', limb([[x, y, 0.17, 0.002], [x + 0.012, y - l / 2, 0.196, 0.007], [x + 0.03, y - l, 0.214, 0.002]], { radial: 5 }), ochreDark, { ink: false });

  thighs(s, 0.094, (_, n) => (n.y < -0.3 || n.z < -0.6 ? trousersDark : trousers));
  const boot: Paint = (_, n) => (n.z < -0.6 ? BOOT_DARK : BOOT);
  boots(s, { shin: boot, foot: boot, sole: BOOT_DARK, wide: 0.084 });
  s.both((k) => {
    const [L, K] = [suffix(k), `knee${suffix(k)}`];
    // Fur turned down over the boot tops, in broad points.
    s.put(K, limb([[k * 0.143, 0.445, 0.018, 0.1], [k * 0.145, 0.385, 0.01, 0.114]], { radial: 10, steps: 1, round: 0.4 }), pelt);
    tufts(s, K, [k * 0.145, 0.405, 0.01], 0.1, 0.1, 8, 0.125, { r: 0.056, out: 1.28, colors: [PELT, PELT_LIGHT] });
    for (const y of [0.24, 0.165]) s.put(K, limb([[k * 0.09, y, 0.055, 0.003], [k * 0.148, y - 0.014, 0.088, 0.007], [k * 0.21, y + 0.006, 0.05, 0.003]], { radial: 5 }), BOOT_DARK, { ink: false });

    bareArms(s, 0.31, k, 0.09, elfFlesh, BOOT, BOOT_DARK);

    // The pelt: a cap of it on each shoulder, its ragged edge over the arm.
    s.put(`sh${L}`, ball([k * 0.3, 1.52, -0.008], [0.158, 0.092, 0.158], [0, 0, -k * 0.42], 12), pelt);
    tufts(s, `sh${L}`, [k * 0.318, 1.53, -0.008], 0.132, 0.142, 8, 0.205, { r: 0.082, out: 1.42, from: k > 0 ? -0.35 : Math.PI + 0.05, sweep: Math.PI + 0.3, colors: [PELT, PELT_LIGHT, PELT] });
    // Down across the chest to the clasp, two broad folds with points hanging from them.
    s.put('chest', limb([[k * 0.235, 1.555, 0.03, 0.082, 0.05], [k * 0.15, 1.522, 0.135, 0.076, 0.046], [k * 0.02, 1.436, 0.19, 0.05, 0.032]], { radial: 9, steps: 3, round: 0.4 }), pelt);
    for (const [x, y, z, l, r, c] of [[0.25, 1.51, 0.1, 0.21, 0.066, PELT], [0.17, 1.485, 0.155, 0.185, 0.062, PELT_LIGHT], [0.095, 1.462, 0.184, 0.12, 0.05, PELT]] as const) s.put('chest', spike([k * x, y, z], [k * (x + 0.045), y - l, z + 0.012], r, [k * 0.012, 0, 0.022], 0.42, 6), c);
  });
  // Round the neck, and long down the back.
  s.put('chest', limb([[-0.2, 1.565, -0.02, 0.066, 0.062], [-0.12, 1.592, -0.12, 0.066, 0.06], [0, 1.6, -0.15, 0.066, 0.06], [0.12, 1.592, -0.12, 0.066, 0.06], [0.2, 1.565, -0.02, 0.066, 0.062]], { radial: 9, steps: 2 }), pelt);
  s.put('chest', sheet([[1.6, 0.17, 0.13], [1.42, 0.265, 0.19], [1.15, 0.27, 0.215], [0.9, 0.25, 0.25]], { yaw: Math.PI, curve: 0.075, thick: 0.03, hem: [-0.08, 0.05, -0.06, 0.1, -0.05, 0.13, -0.05, 0.1, -0.06, 0.05, -0.08] }), pelt);
  for (const [x, y, l] of [[-0.18, 1.44, 0.2], [-0.06, 1.42, 0.24], [0.07, 1.43, 0.22], [0.19, 1.44, 0.2], [-0.12, 1.2, 0.2], [0.02, 1.17, 0.23], [0.14, 1.2, 0.2]]) s.put('chest', spike([x, y, -0.2 + Math.abs(x) * 0.16], [x * 1.06, y - l, -0.255 + Math.abs(x) * 0.2], 0.062, [0, 0, -0.016], 0.4), y > 1.3 ? PELT_LIGHT : PELT);
  // The clasp.
  s.put('chest', ball([0, 1.432, 0.222], [0.058, 0.058, 0.028], [-0.12, 0, 0], 14), STEEL_LIGHT).put('chest', ball([0, 1.434, 0.24], [0.04, 0.04, 0.016], [-0.12, 0, 0], 12), STEEL, { ink: false });

  // Long dark hair, parted and swept back over the ears, down onto the pelt.
  const [hair, light, dark] = [0x4b3029, 0x61433a, 0x35211c];
  const sweep: Paint = (_, n) => (n.y > 0.72 ? light : n.z < -0.55 || n.y < -0.3 ? dark : hair);
  s.put('head', ball([0, 1.868, -0.042], [0.16, 0.128, 0.15], [-0.34, 0, 0], 14), sweep);
  s.put('head', limb([[0, 1.9, -0.09, 0.14, 0.1], [0, 1.76, -0.12, 0.142, 0.085], [0, 1.62, -0.16, 0.135, 0.065], [0, 1.5, -0.215, 0.1, 0.045]], { radial: 12, steps: 2, round: 0.4 }), sweep);
  s.both((k) => {
    // From the parting, up and over to the back.
    s.put('head', limb([[k * 0.012, 1.945, 0.088, 0.022, 0.026], [k * 0.07, 1.972, 0.074, 0.05, 0.04], [k * 0.135, 1.93, 0.02, 0.054, 0.04], [k * 0.158, 1.86, -0.07, 0.046, 0.036], [k * 0.146, 1.77, -0.15, 0.02]], { radial: 8, steps: 3 }), k > 0 ? light : hair);
    s.put('head', limb([[k * 0.02, 1.95, 0.06, 0.03], [k * 0.07, 1.995, 0.0, 0.05, 0.04], [k * 0.09, 1.96, -0.1, 0.055, 0.045], [k * 0.08, 1.86, -0.18, 0.03]], { radial: 8, steps: 3 }), hair);
    // A lock before the ear, down the cheek.
    s.put('head', limb([[k * 0.112, 1.93, 0.075, 0.018, 0.026], [k * 0.142, 1.86, 0.062, 0.016, 0.03], [k * 0.146, 1.785, 0.058, 0.012, 0.024], [k * 0.134, 1.715, 0.07, 0.003]], { radial: 7, steps: 2 }), dark);
    // Lengths curling out over the shoulders.
    s.put('head', limb([[k * 0.13, 1.78, -0.09, 0.045, 0.04], [k * 0.142, 1.66, -0.12, 0.05, 0.04], [k * 0.15, 1.57, -0.15, 0.042, 0.034], [k * 0.215, 1.5, -0.17, 0.004]], { radial: 8, steps: 3 }), hair);
    s.put('head', spike([k * 0.07, 1.64, -0.19], [k * 0.12, 1.43, -0.26], 0.05, [0, 0, -0.012], 0.7, 6), light);
    // Long ears, out and up.
    s.put('head', limb([[k * 0.125, 1.768, 0.012, 0.026, 0.046], [k * 0.178, 1.79, 0.0, 0.021, 0.05], [k * 0.25, 1.832, -0.026, 0.014, 0.032], [k * 0.335, 1.89, -0.06, 0.003]], { radial: 8, steps: 3, round: 0.5 }), elfFlesh);
    s.put('head', limb([[k * 0.158, 1.782, 0.028, 0.008, 0.02], [k * 0.2, 1.802, 0.018, 0.008, 0.026], [k * 0.272, 1.848, -0.018, 0.003]], { radial: 6, steps: 2 }), 0xcf8650, { ink: false });
  });
  s.put('head', limb([[0, 1.955, 0.05, 0.05, 0.03], [0, 1.985, -0.03, 0.066, 0.04], [0, 1.945, -0.135, 0.07, 0.045], [0, 1.83, -0.19, 0.05, 0.035]], { radial: 8, steps: 3 }), sweep);
  s.put('head', spike([0, 1.66, -0.18], [0.01, 1.4, -0.265], 0.062, [0, 0, -0.02], 0.7, 6), dark);
  return s;
}

// ── The Gnome Warrior ───────────────────────────────────────────────────────────────────────────

/** A gnome's joints at rest (the skeleton is a human's): short legs, broad shoulders, all of it low. */
const GNOME: Record<string, V> = {
  pelvis: [0, 0.5, 0], spine: [0, 0.59, 0], chest: [0, 0.75, 0], neck: [0, 0.96, 0], head: [0, 0.99, 0.02], cape: [0, 0.95, -0.15],
  skirtF: [0, 0.53, 0.18], skirtB: [0, 0.53, -0.18], skirtL: [0.26, 0.53, 0], skirtR: [-0.26, 0.53, 0],
  shL: [0.37, 0.9, 0], elL: [0.47, 0.7, -0.02], wrL: [0.49, 0.52, 0.06], shR: [-0.37, 0.9, 0], elR: [-0.47, 0.7, -0.02], wrR: [-0.48, 0.53, 0.09],
  hipL: [0.15, 0.46, 0], kneeL: [0.17, 0.28, 0.02], ankleL: [0.18, 0.1, 0], hipR: [-0.15, 0.46, 0], kneeR: [-0.17, 0.28, 0.02], ankleR: [-0.18, 0.1, 0],
};
/** Heroes who aren't built like the skeleton: where their joints are, how big the head is, and how long the legs (next to a human's). */
export const BUILDS: Partial<Record<HeroClass, { joints: Record<string, V>; head: number; legs: number }>> = { gnomewarrior: { joints: GNOME, head: 1.5, legs: 0.52 }, gnomemechanic: { joints: GNOME, head: 1.5, legs: 0.52 } };

const MAROON = 0x7a2340;
const MAROON_DARK = 0x521529;
const GOLD = 0xe2a93a;
const GOLD_DARK = 0xb07c22;
const IRON = 0x8b8896;
const IRON_LIGHT = 0xc3c1cd;
const IRON_DARK = 0x615e6c;
const iron: Paint = (_, n) => (n.y < -0.5 || n.z < -0.7 || n.x > 0.72 ? IRON_DARK : n.x < -0.3 && n.x > -0.62 && n.y > 0.1 && n.z > 0 ? IRON_LIGHT : IRON);
const gilt: Paint = (_, n) => (n.y < -0.4 || n.z < -0.6 ? GOLD_DARK : GOLD);
const GNOME_SKIN: Paint = (_, n) => (n.y < -0.4 ? 0xdd8a60 : 0xfbb68c);

/** Wider than high, after the art: iron shoulders and boots edged in gold, maroon cloth, a round helmet, and a beard down to the belt. */
function gnomewarrior(): Sculpt {
  const s = new Sculpt();
  // (The head's shapes are made at a human's height and size; `dressHero` makes the joint bigger.)
  for (const [name, at] of Object.entries(GNOME)) s.bone(name, name === 'head' ? [0, 1.64, 0] : at);
  const cloth = shaded(MAROON, MAROON_DARK);
  s.put('chest', limb([[0, 0.66, 0, 0.27, 0.22], [0, 0.78, 0.01, 0.325, 0.245], [0, 0.9, 0, 0.33, 0.215], [0, 0.985, -0.01, 0.2, 0.14]], { radial: 16, steps: 3, round: 0.3 }), cloth);
  s.put('chest', hoop([0, 0.975, -0.02], 0.2, 0.05, { turn: [0.15, 0, 0], squash: 0.8 }), MAROON_DARK);
  s.put('spine', limb([[0, 0.55, 0, 0.275, 0.225], [0, 0.72, 0, 0.29, 0.232]], { radial: 16 }), cloth);
  s.put('pelvis', limb([[0, 0.4, 0, 0.2, 0.16], [0, 0.55, 0, 0.26, 0.2]], { radial: 14 }), MAROON_DARK);
  belt(s, 0.565, 0.298, IRON, 0.09);
  // A big gold buckle, open in the middle.
  const z = 0.255;
  for (const [x, y, w, h] of [[0, 0.055, 0.17, 0.032], [0, -0.055, 0.17, 0.032], [-0.07, 0, 0.03, 0.1], [0.07, 0, 0.03, 0.1], [0.025, 0, 0.07, 0.024]] as const) s.put('pelvis', block([x, 0.565 + y, z], [w, h, 0.04]), GOLD, { flat: true });
  // The skirts of the tunic, split, with a gold hem.
  const hem: Paint = (q, n) => (q.y < 0.3 ? (n.z < -0.5 ? GOLD_DARK : GOLD) : n.y < -0.4 ? MAROON_DARK : MAROON);
  const flap = (yaw: number, w: number, out: number, low: number) => sheet([[0.545, w * 0.85, out], [0.42, w, out + 0.03], [0.3, w * 1.12, out + 0.055], [low, w * 1.16, out + 0.065]], { yaw, curve: 0.05, hem: [0, 0.01, 0.015, 0.01, 0], thick: 0.02 });
  s.put('skirtF', flap(0, 0.125, 0.215, 0.235), hem).put('skirtB', flap(Math.PI, 0.19, 0.195, 0.25), hem);
  s.both((k) => {
    const L = suffix(k);
    s.put(`skirt${L}`, flap((k * Math.PI) / 2, 0.15, 0.265, 0.26), hem).put(`skirt${L}`, flap(k * 0.72, 0.1, 0.235, 0.26), hem);

    // Short thick legs in iron, and great round boots.
    s.put(`hip${L}`, limb([[k * 0.14, 0.48, 0, 0.125], [k * 0.17, 0.28, 0.01, 0.105]], { radial: 10 }), MAROON_DARK);
    s.put(`knee${L}`, limb([[k * 0.17, 0.31, 0.01, 0.118], [k * 0.178, 0.12, 0, 0.13]], { radial: 12, steps: 1, round: 0.25 }), iron);
    s.put(`knee${L}`, hoop([k * 0.172, 0.235, 0.005], 0.122, 0.012), IRON_DARK);
    const x = k * 0.185;
    s.put(`ankle${L}`, limb([[x, 0.085, -0.07, 0.125, 0.085], [x + k * 0.01, 0.09, 0.08, 0.145, 0.095], [x + k * 0.02, 0.066, 0.2, 0.115, 0.062]], { radial: 12, steps: 3 }), iron);
    s.put(`ankle${L}`, limb([[x, 0.016, -0.08, 0.13, 0.016], [x + k * 0.01, 0.016, 0.08, 0.152, 0.016], [x + k * 0.02, 0.016, 0.215, 0.118, 0.016]], { radial: 10 }), IRON_DARK);

    // Shoulder plates like bowls, gold round the edge.
    const [sh, e, w] = [GNOME[`sh${L}`], GNOME[`el${L}`], GNOME[`wr${L}`]];
    s.put(`sh${L}`, limb([[...sh, 0.115], [...e, 0.095]], { radial: 10 }), cloth);
    s.put(`sh${L}`, ball([k * 0.4, 0.935, 0], [0.2, 0.135, 0.2], [0, 0, -k * 0.4], 14), iron);
    s.put(`sh${L}`, limb([[k * 0.445, 0.885, 0, 0.192, 0.202], [k * 0.462, 0.845, 0, 0.2, 0.21]], { radial: 16, steps: 1, round: 0.08 }), gilt);
    const mid = (f: number): V => [e[0] + (w[0] - e[0]) * f, e[1] + (w[1] - e[1]) * f, e[2] + (w[2] - e[2]) * f];
    s.put(`el${L}`, limb([[...e, 0.095], [...mid(0.75), 0.088]], { radial: 10 }), GNOME_SKIN);
    s.put(`el${L}`, drum(mid(0.2), mid(0.8), 0.112, 0.1, 12), iron).put(`el${L}`, drum(mid(0.72), mid(0.92), 0.108, 0.108, 12), 0xcfa06a);
    hand(s, k, w, 0.09, GNOME_SKIN);
  });

  // The helmet: a round cap with a raised band over it and a rim; wild red hair out at the sides, big ears, a bulb of a nose.
  s.put('head', ball([0, 1.886, -0.03], [0.176, 0.15, 0.178], [-0.16, 0, 0], 16), iron);
  s.put('head', limb([[0, 1.902, 0.156, 0.03, 0.018], [0, 1.999, 0.105, 0.034, 0.026], [0, 2.046, -0.02, 0.036, 0.028], [0, 2.004, -0.14, 0.034, 0.024], [0, 1.884, -0.21, 0.03, 0.018]], { radial: 8, steps: 3 }), IRON_LIGHT);
  s.put('head', hoop([0, 1.884, -0.028], 0.172, 0.021, { turn: [-0.16, 0, 0], squash: 1.02 }), IRON_LIGHT);
  const [red, bright, deep] = [0xb8411c, 0xd4571f, 0x86290f];
  s.put('head', limb([[0, 1.8, -0.06, 0.155, 0.125], [0, 1.66, -0.07, 0.15, 0.1], [0, 1.57, -0.08, 0.1, 0.06]], { radial: 12 }), deep);
  s.both((k) => {
    s.put('head', spike([k * 0.12, 1.8, -0.05], [k * 0.275, 1.82, -0.1], 0.06, [0, 0.02, 0], 0.7, 6), red).put('head', spike([k * 0.12, 1.75, -0.07], [k * 0.26, 1.71, -0.13], 0.055, [0, 0, 0], 0.7, 6), deep);
    s.put('head', ball([k * 0.17, 1.765, 0.01], [0.034, 0.06, 0.045], [0, 0, -k * 0.25], 10), GNOME_SKIN).put('head', ball([k * 0.18, 1.76, 0.032], [0.016, 0.034, 0.024], [0, 0, -k * 0.25], 8), 0xdd8a60, { ink: false });
  });
  s.put('head', ball([0, 1.768, 0.175], [0.048, 0.04, 0.05], [0, 0, 0], 12), GNOME_SKIN);
  beard(s, [red, bright, deep], 0.17);
  // Laughing: an open mouth in the beard, with a row of teeth.
  s.put('head', ball([0, 1.683, 0.17], [0.05, 0.03, 0.022], [0.2, 0, 0], 12), 0x4a1218).put('head', block([0, 1.7, 0.188], [0.066, 0.013, 0.012], [0.2, 0, 0]), 0xfff6e6, { ink: false, flat: true });
  // The beard's great fan over the chest, and its two braids, ringed in iron.
  s.put('head', limb([[0, 1.665, 0.09, 0.15, 0.07], [0, 1.6, 0.13, 0.17, 0.066], [0, 1.52, 0.155, 0.125, 0.05], [0, 1.45, 0.16, 0.05, 0.03]], { radial: 14, steps: 3 }), (q, n) => (n.y < -0.45 ? deep : Math.abs(q.x) < 0.05 ? bright : red));
  s.both((k) => {
    s.put('head', spike([k * 0.12, 1.66, 0.09], [k * 0.215, 1.6, 0.1], 0.055, [0, 0.01, 0], 0.6, 6), red);
    s.put('head', limb([[k * 0.085, 1.58, 0.165, 0.046, 0.036], [k * 0.088, 1.51, 0.18, 0.04, 0.034], [k * 0.088, 1.47, 0.182, 0.03]], { radial: 8 }), bright);
    s.put('head', drum([k * 0.088, 1.49, 0.182], [k * 0.088, 1.45, 0.183], 0.04, 0.04, 10), IRON_LIGHT);
    s.put('head', limb([[k * 0.088, 1.45, 0.183, 0.032], [k * 0.09, 1.415, 0.183, 0.042, 0.034], [k * 0.088, 1.37, 0.18, 0.006]], { radial: 8 }), red);
  });
  return s;
}

const [TEAL, TEAL_DARK, SHIRT, SHIRT_DARK, GLOVE, GLOVE_DARK, PACK, LENS] = [0x1b5565, 0x113b48, 0xe2a22f, 0xb37a1c, 0x643a2c, 0x432519, 0x5a3226, 0x3ee6f2];
/** The top of the boiler's chimney, from the chest joint. */
export const BOILER_TOP = new T.Vector3(0.14, 0.56, -0.38);

/** After the art: white hair blown to one side, goggles on the forehead, a great moustache; teal dungarees, a tool belt, a brass lamp in the left hand and a smoking boiler on the back. */
function gnomemechanic(): Sculpt {
  const s = new Sculpt();
  for (const [name, at] of Object.entries(GNOME)) s.bone(name, name === 'head' ? [0, 1.64, 0] : at);
  const [teal, shirt, glove] = [shaded(TEAL, TEAL_DARK), shaded(SHIRT, SHIRT_DARK), shaded(GLOVE, GLOVE_DARK)];
  s.put('chest', limb([[0, 0.66, 0, 0.27, 0.22], [0, 0.78, 0.01, 0.315, 0.24], [0, 0.9, 0, 0.315, 0.21], [0, 0.985, -0.01, 0.19, 0.135]], { radial: 16, steps: 3, round: 0.3 }), shirt);
  s.put('spine', limb([[0, 0.52, 0, 0.27, 0.22], [0, 0.66, 0, 0.292, 0.238], [0, 0.73, 0.004, 0.31, 0.25]], { radial: 16 }), teal);
  s.put('pelvis', limb([[0, 0.36, 0, 0.21, 0.17], [0, 0.55, 0, 0.275, 0.22]], { radial: 14 }), teal);
  // The bib, its braces and their gold buckles.
  s.put('chest', sheet([[0.885, 0.165, 0.258], [0.8, 0.19, 0.29], [0.68, 0.215, 0.285]], { curve: 0.07, thick: 0.03, hem: [0, 0, 0, 0, 0, 0, 0] }), TEAL);
  s.both((k) => {
    s.put('chest', limb([[k * 0.14, 0.86, 0.258, 0.034, 0.014], [k * 0.155, 0.965, 0.185, 0.034, 0.014], [k * 0.16, 1.015, 0.02, 0.034, 0.014], [k * 0.15, 0.95, -0.16, 0.034, 0.014]], { radial: 6, steps: 4, round: 0.3 }), TEAL);
    for (const [x, y, w, h] of [[0, 0.036, 0.1, 0.022], [0, -0.036, 0.1, 0.022], [-0.04, 0, 0.022, 0.06], [0.04, 0, 0.022, 0.06]] as const) s.put('chest', block([k * 0.135 + x, 0.85 + y, 0.275], [w, h, 0.028]), GOLD, { flat: true });
    // Straps that carry the boiler.
    s.put('chest', limb([[k * 0.25, 0.72, 0.17, 0.03, 0.016], [k * 0.265, 0.88, 0.17, 0.032, 0.016], [k * 0.245, 1.0, 0.03, 0.034, 0.016], [k * 0.22, 0.96, -0.18, 0.032, 0.016]], { radial: 6, steps: 4, round: 0.3 }), 0x8a4a2a);
  });
  // The boiler: dark red wood and iron, a gold lid, a chimney, lit windows and a cogwheel.
  s.put('chest', block([0, 0.86, -0.36], [0.46, 0.5, 0.3]), PACK, { flat: true }).put('chest', block([0, 1.13, -0.36], [0.51, 0.07, 0.35]), gilt, { flat: true }).put('chest', block([0, 0.62, -0.36], [0.49, 0.05, 0.33]), IRON_DARK, { flat: true });
  s.put('chest', drum([0.14, 1.14, -0.38], [0.14, 1.27, -0.38], 0.062, 0.062, 10), 0x8a4a2a).put('chest', drum([0.14, 1.25, -0.38], [0.14, 1.31, -0.38], 0.085, 0.085, 10), PACK);
  for (const x of [-0.05, 0, 0.05]) s.put('chest', block([x, 1.02, -0.515], [0.036, 0.08, 0.02]), LENS, { ink: false, flat: true });
  gear(s, 'chest', [0, 0.83, -0.53], 0.115, GOLD);
  s.both((k) => {
    gear(s, 'chest', [k * 0.245, 0.84, -0.36], 0.1, GOLD, [0, Math.PI / 2, 0]);
    for (const z of [-0.41, -0.36, -0.31]) s.put('chest', block([k * 0.235, 1.03, z], [0.02, 0.07, 0.034]), LENS, { ink: false, flat: true });
  });

  // The tool belt: a pouch, a spanner and a hammer in their loops.
  belt(s, 0.56, 0.306, GOLD, 0.085);
  s.put('pelvis', block([-0.27, 0.55, 0.08], [0.09, 0.13, 0.15], [0, -0.35, 0]), 0x4c2a1f, { flat: true });
  for (const [x, c] of [[-0.17, 0xb8bac6], [0.17, 0xa36a34]] as const) {
    const f = x < 0 ? 'skirtR' : 'skirtL';
    s.put(f, drum([x, 0.36, 0.235], [x * 1.02, 0.6, 0.222], 0.023, 0.021, 7), c).put(f, block([x, 0.535, 0.24], [0.085, 0.06, 0.045]), 0xa36a34, { flat: true });
  }
  s.put('skirtR', limb([[-0.225, 0.68, 0.225, 0.02], [-0.222, 0.625, 0.228, 0.026], [-0.174, 0.6, 0.228, 0.032], [-0.128, 0.625, 0.228, 0.026], [-0.125, 0.68, 0.225, 0.02]], { radial: 7, steps: 3 }), IRON_LIGHT);
  s.put('skirtL', block([0.175, 0.635, 0.228], [0.16, 0.07, 0.06]), IRON_LIGHT, { flat: true });

  s.both((k) => {
    const L = suffix(k);
    // Baggy legs cut off at the knee, over great round boots.
    s.put(`hip${L}`, limb([[k * 0.13, 0.49, 0, 0.14], [k * 0.17, 0.36, 0.01, 0.142], [k * 0.178, 0.25, 0.01, 0.152]], { radial: 11, steps: 2, round: 0.2 }), teal);
    s.put(`knee${L}`, limb([[k * 0.175, 0.29, 0.01, 0.115], [k * 0.18, 0.12, 0, 0.122]], { radial: 12, steps: 1, round: 0.25 }), glove);
    const x = k * 0.185;
    s.put(`ankle${L}`, limb([[x, 0.09, -0.07, 0.125, 0.09], [x + k * 0.01, 0.1, 0.08, 0.15, 0.105], [x + k * 0.02, 0.075, 0.21, 0.125, 0.072]], { radial: 12, steps: 3 }), glove);
    s.put(`ankle${L}`, limb([[x, 0.018, -0.085, 0.132, 0.018], [x + k * 0.01, 0.018, 0.08, 0.158, 0.018], [x + k * 0.02, 0.018, 0.225, 0.128, 0.018]], { radial: 10 }), GLOVE_DARK);

    // Sleeves rolled up over strong arms, and gloves that flare at the wrist.
    const [sh, e, w] = [GNOME[`sh${L}`], GNOME[`el${L}`], GNOME[`wr${L}`]];
    const mid = (f: number): V => [e[0] + (w[0] - e[0]) * f, e[1] + (w[1] - e[1]) * f, e[2] + (w[2] - e[2]) * f];
    s.put(`sh${L}`, limb([[sh[0] - k * 0.05, sh[1] + 0.01, sh[2], 0.13], [k * 0.425, 0.83, 0, 0.135], [k * 0.455, 0.745, -0.012, 0.118]], { radial: 12 }), shirt).put(`sh${L}`, hoop([k * 0.458, 0.745, -0.012], 0.108, 0.026, { turn: [0, 0, k * 0.35] }), SHIRT);
    s.put(`el${L}`, limb([[...e, 0.094], [...mid(0.6), 0.092]], { radial: 10 }), GNOME_SKIN);
    s.put(`el${L}`, drum(mid(0.42), mid(0.95), 0.128, 0.094, 12), glove);
    hand(s, k, w, 0.105, glove);
  });
  // The lamp: a brass drum with a bright lens ahead of the fist, a cap on top.
  s.put('wrL', drum([0.49, 0.5, 0.1], [0.49, 0.5, 0.3], 0.105, 0.115, 14), gilt).put('wrL', drum([0.49, 0.5, 0.28], [0.49, 0.5, 0.33], 0.135, 0.135, 14), GOLD, { flat: true });
  s.put('wrL', drum([0.49, 0.5, 0.325], [0.49, 0.5, 0.34], 0.1, 0.1, 14), LENS, { ink: false }).put('wrL', drum([0.49, 0.6, 0.2], [0.49, 0.66, 0.2], 0.055, 0.05, 10), GOLD_DARK);

  // The head: hair swept up and to his right, the goggles' strap round it.
  const [white, pale, grey] = [0xf5f1ea, 0xe3ddd3, 0xc4bcb1];
  const hair: Paint = (_, n) => (n.y < -0.4 || n.z < -0.75 ? grey : white);
  s.put('head', ball([0, 1.875, -0.04], [0.168, 0.145, 0.168], [-0.14, 0, 0], 16), hair);
  s.put('head', limb([[0, 1.8, -0.07, 0.152, 0.12], [0, 1.67, -0.075, 0.13, 0.09], [0, 1.6, -0.075, 0.08, 0.05]], { radial: 12 }), grey);
  // Great locks, all blown the same way.
  for (const lock of [
    [[0.11, 1.95, -0.02, 0.06, 0.07], [0.06, 2.06, -0.03, 0.075, 0.075], [-0.06, 2.15, -0.05, 0.055, 0.055], [-0.2, 2.17, -0.08, 0.005]],
    [[0.03, 1.96, 0.03, 0.08, 0.06], [-0.07, 2.05, 0.02, 0.085, 0.07], [-0.21, 2.09, -0.02, 0.055, 0.05], [-0.35, 2.06, -0.06, 0.005]],
    [[-0.07, 1.92, 0.03, 0.07, 0.07], [-0.18, 1.97, 0.0, 0.075, 0.07], [-0.3, 1.97, -0.05, 0.05, 0.045], [-0.42, 1.92, -0.1, 0.005]],
    [[-0.1, 1.86, -0.03, 0.06, 0.08], [-0.2, 1.86, -0.07, 0.06, 0.065], [-0.3, 1.83, -0.12, 0.035, 0.035], [-0.38, 1.77, -0.16, 0.005]],
    [[0.03, 1.95, -0.12, 0.08, 0.07], [-0.05, 2.02, -0.21, 0.075, 0.065], [-0.17, 2.03, -0.3, 0.04, 0.04], [-0.27, 1.98, -0.36, 0.005]],
    [[0.05, 1.83, -0.14, 0.08, 0.06], [0.0, 1.83, -0.24, 0.06, 0.05], [-0.08, 1.79, -0.33, 0.005]],
  ] as const) s.put('head', limb(lock, { radial: 7, steps: 2 }), hair);
  s.put('head', hoop([0, 1.915, -0.035], 0.172, 0.024, { turn: [-0.3, 0, 0], squash: 1.02 }), 0x5a3226);
  s.both((k) => {
    s.put('head', drum([k * 0.068, 1.955, 0.08], [k * 0.072, 1.995, 0.15], 0.052, 0.056, 14), GOLD_DARK).put('head', drum([k * 0.072, 1.989, 0.139], [k * 0.073, 2.0, 0.159], 0.061, 0.061, 14), GOLD, { flat: true }).put('head', drum([k * 0.073, 1.998, 0.155], [k * 0.073, 2.004, 0.165], 0.043, 0.043, 14), LENS, { ink: false });
    s.put('head', ball([k * 0.17, 1.765, 0.01], [0.036, 0.062, 0.046], [0, 0, -k * 0.25], 10), GNOME_SKIN).put('head', ball([k * 0.182, 1.76, 0.032], [0.016, 0.036, 0.024], [0, 0, -k * 0.25], 8), 0xdd8a60, { ink: false });
    // Side whiskers, and one half of the moustache, curling up at its tip.
    s.put('head', limb([[k * 0.146, 1.83, 0.045, 0.014, 0.03], [k * 0.15, 1.75, 0.05, 0.018, 0.036], [k * 0.132, 1.675, 0.065, 0.02, 0.04]], { radial: 6 }), pale);
    s.put('head', limb([[k * 0.008, 1.735, 0.19, 0.024], [k * 0.075, 1.716, 0.18, 0.036, 0.03], [k * 0.16, 1.705, 0.135, 0.03, 0.026], [k * 0.225, 1.765, 0.09, 0.004]], { radial: 8, steps: 4 }), white);
  });
  s.put('head', ball([0, 1.775, 0.182], [0.054, 0.044, 0.056], [0, 0, 0], 12), GNOME_SKIN);
  // A short square beard, and the laugh in it.
  s.put('head', limb([[0, 1.69, 0.03, 0.142, 0.112], [0, 1.63, 0.066, 0.128, 0.1], [0, 1.565, 0.086, 0.105, 0.072], [0, 1.53, 0.09, 0.08, 0.05]], { radial: 12, steps: 2, round: 0.25 }), (_, n) => (n.y < -0.4 ? grey : white));
  for (const x of [-0.07, 0, 0.07]) s.put('head', spike([x, 1.57, 0.115 - Math.abs(x) * 0.3], [x * 1.1, 1.485, 0.11], 0.04, [0, 0, 0], 0.7, 6), x ? pale : white);
  s.put('head', ball([0, 1.678, 0.158], [0.054, 0.034, 0.026], [0.3, 0, 0], 12), 0x4a1218).put('head', ball([0.004, 1.664, 0.172], [0.032, 0.014, 0.016], [0.3, 0, 0], 8), 0xe57564, { ink: false });
  return s;
}

/** The Gnome Warrior's round shield, the clan's gold mountain on iron: centred on its grip, facing +Z. */
function roundShield(): Sculpt {
  const s = new Sculpt();
  s.put('body', drum([0, 0, 0], [0, 0, 0.045], 0.295, 0.285, 22), GOLD, { flat: true }).put('body', drum([0, 0, 0.04], [0, 0, 0.056], 0.225, 0.22, 22), 0x56525f, { flat: true });
  for (let i = 0; i < 8; i++) s.put('body', ball([Math.sin((i / 8) * Math.PI * 2) * 0.255, Math.cos((i / 8) * Math.PI * 2) * 0.255, 0.05], [0.018, 0.018, 0.012], [0, 0, 0], 8), GOLD_DARK, { ink: false });
  const line = [[-0.185, -0.1], [-0.095, 0.035], [-0.06, -0.02], [0, 0.125], [0.06, -0.02], [0.095, 0.035], [0.185, -0.1]] as const;
  for (let i = 1; i < line.length; i++) {
    const [[x0, y0], [x1, y1]] = [line[i - 1], line[i]];
    s.put('body', block([(x0 + x1) / 2, (y0 + y1) / 2, 0.062], [Math.hypot(x1 - x0, y1 - y0) + 0.03, 0.04, 0.012], [0, 0, Math.atan2(y1 - y0, x1 - x0)]), GOLD, { ink: false, flat: true });
  }
  return s;
}

// ── Dressing ────────────────────────────────────────────────────────────────────────────────────

const SCULPTS: Record<SculptedHero, () => Sculpt> = { knight, mage, barbarian, beastmaster, gnomewarrior, gnomemechanic };
const SHIELDS: Partial<Record<SculptedHero, () => Sculpt>> = { knight: shield, gnomewarrior: roundShield };

/** The delivered model whose joints and clips each hero uses: the Barbarian's own has too few clips, the gnomes have none. */
export const SKELETON: Partial<Record<HeroClass, HeroClass>> = { barbarian: 'knight', gnomewarrior: 'knight', gnomemechanic: 'knight' };

/** How big each stands, next to the skeleton as delivered. */
export const HERO_SCALE: Record<SculptedHero, number> = { knight: 1.06, mage: 1.0, barbarian: 1.1, beastmaster: 1.053, gnomewarrior: 1.08, gnomemechanic: 1.06 };

/**
 * Elves stand 10% taller than humans (measured to the crown) and are 5% slimmer. The height is in their legs, body and
 * arms: head and hands keep their size, so nothing about them looks stretched, and they have more than 10% to make up.
 */
export const ELF_BUILD = { slim: 0.95, tall: 1.12 };
const JOINT = /^(pelvis|spine|chest|neck|head|cape|skirt[FBLR]|(sh|el|wr|hip|knee|ankle)[LR])$/;
const KEEPS_SIZE = /^(head|wr[LR])$/;

/** Gives a human-sized model an elf's build: joints further apart, and what hangs on them longer and narrower. */
export function elfin(model: T.Object3D): void {
  const { slim, tall } = ELF_BUILD;
  const joints: T.Object3D[] = [];
  model.traverse((o) => {
    if (JOINT.test(o.name)) joints.push(o);
  });
  const build = new T.Vector3(slim, tall, slim);
  for (const j of joints) {
    j.position.multiply(build);
    for (const part of j.children) if (!JOINT.test(part.name)) elfinPart(j, part);
  }
}

/** The same for one new part on a joint. */
export function elfinPart(joint: T.Object3D, part: T.Object3D): void {
  if (KEEPS_SIZE.test(joint.name)) return;
  const build = new T.Vector3(ELF_BUILD.slim, ELF_BUILD.tall, ELF_BUILD.slim);
  part.position.multiply(build);
  part.scale.multiply(build);
}

/** Which way the shield faces on a lowered arm (its yaw). */
export const SHIELD_YAW = 0.75;
/** Where it sits from the elbow: on a lowered arm, and raised (in front of the fist). */
export const SHIELD_REST = new T.Vector3(0.11, -0.15, 0.1);
export const SHIELD_RAISED = new T.Vector3(0.02, -0.36, 0.12);

export interface Outfit {
  /** The Knight's or the Gnome Warrior's shield, on the left forearm. */
  shield: T.Object3D | null;
}

/** The sculpted shapes of a hero, by joint (built once). */
export function heroModel(hero: SculptedHero) {
  return (cache[hero] ??= SCULPTS[hero]().build());
}
const cache: Partial<Record<SculptedHero, ReturnType<Sculpt['build']>>> = {};

/** Takes the delivered model's own parts off its joints and hangs the sculpted ones there. */
export function dressHero(model: T.Object3D, hero: SculptedHero): Outfit {
  const old: T.Object3D[] = [];
  model.traverse((o) => {
    if (o instanceof T.Mesh) old.push(o);
  });
  for (const o of old) o.removeFromParent();
  if (hero === 'knight' || hero === 'barbarian')
    for (const k of [-1, 1]) {
      const joint = model.getObjectByName(`sh${suffix(k)}`);
      if (joint) joint.position.x = k * SHOULDERS[hero];
    }
  const build = BUILDS[hero];
  if (build) {
    for (const [name, at] of Object.entries(build.joints)) {
      const joint = model.getObjectByName(name);
      const from = build.joints[joint?.parent?.name ?? ''] ?? [0, 0, 0];
      joint?.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
    }
    model.getObjectByName('head')?.scale.setScalar(build.head);
  }
  // One set of materials per hero, so fading one leaves any other alone.
  const [fill, ink] = [paintMaterial(), heroOutline()];
  for (const b of heroModel(hero)) if (b.paint) hang(model.getObjectByName(b.name)!, b.paint, b.ink, fill, ink);
  let guard: T.Object3D | null = null;
  const board = SHIELDS[hero];
  if (board) {
    guard = new T.Group();
    guard.name = 'shield';
    const [b] = board().build();
    hang(guard, b.paint!, b.ink, fill, ink);
    guard.position.copy(SHIELD_REST);
    guard.rotation.y = SHIELD_YAW;
    model.getObjectByName('elL')!.add(guard);
  }
  return { shield: guard };
}

function hang(joint: T.Object3D, paint: T.BufferGeometry, ink: T.BufferGeometry | null, fill: T.Material, line: T.Material): void {
  const mesh = new T.Mesh(paint, fill);
  mesh.castShadow = true;
  if (ink) {
    const hull = new T.Mesh(ink, line);
    hull.userData.outline = true;
    hull.raycast = () => {};
    mesh.add(hull);
  }
  joint.add(mesh);
}

/** Turns added to the Idle clip's joints, for a stance with some life in it (see `stance` in archer.ts). */
const LEGS_APART: Record<string, V> = { hipR: [0, -0.12, -0.17], hipL: [0, 0.12, 0.17], ankleR: [0, -0.3, 0.17], ankleL: [0, 0.3, -0.17] };
export const STANCES: Record<SculptedHero, Record<string, V>> = {
  knight: { ...LEGS_APART, shR: [0, 0, -0.26], elR: [-0.1, 0, 0], wrR: [2.35, 0, 0.12], shL: [0.05, 0, 0.2], elL: [-0.35, 0, 0], head: [0, 0.12, 0], cape: [0.07, 0, 0] },
  mage: { ...LEGS_APART, shR: [-0.12, 0, -0.32], elR: [-0.3, 0, 0], wrR: [0.4, 0, 0.3], shL: [-0.25, 0, 0.28], elL: [-1.0, 0, 0.2], head: [0, 0.12, 0] },
  barbarian: { ...LEGS_APART, shR: [-0.1, 0, -0.34], elR: [-0.25, 0, 0], wrR: [0.33, 0, 0.32], shL: [0.1, 0, 0.3], elL: [-0.3, 0, -0.1], head: [0, 0.1, 0], cape: [0.07, 0, 0] },
  beastmaster: { ...LEGS_APART, shR: [-0.1, 0, -0.32], elR: [-0.25, 0, 0], wrR: [0.33, 0, 0.3], shL: [0.05, 0, 0.22], elL: [-0.25, 0, 0], head: [0, 0.14, 0] },
  gnomewarrior: { hipR: [0, -0.1, -0.1], hipL: [0, 0.1, 0.1], ankleR: [0, -0.25, 0.1], ankleL: [0, 0.25, -0.1], shR: [-0.15, 0, -0.34], elR: [-0.35, 0, 0], wrR: [0.5, 0, 0.3], shL: [-0.05, 0, 0.3], elL: [-0.5, 0, 0], head: [0, 0.1, 0], cape: [0.07, 0, 0] },
  gnomemechanic: { hipR: [0, -0.1, -0.12], hipL: [0, 0.1, 0.12], ankleR: [0, -0.25, 0.12], ankleL: [0, 0.25, -0.12], shR: [-0.55, 0, -0.3], elR: [-1.75, 0, 0], wrR: [0.75, 0, 0], shL: [-0.05, 0, 0.26], elL: [-0.85, 0, 0], wrL: [0.85, -0.2, 0], head: [0, 0.12, 0] },
};

// ── Weapons ─────────────────────────────────────────────────────────────────────────────────────

export type WeaponShape = 'sword' | 'axe' | 'staff' | 'quarterstaff' | 'gnomeaxe' | 'wrench';

/** What a hero holds for a weapon type (bows are the Elf's own parts, elf.ts). */
export function weaponShape(type: Exclude<WeaponType, 'bow'>, hero: HeroClass): WeaponShape {
  if (type === 'twohand') return hero === 'beastmaster' ? 'quarterstaff' : hero === 'gnomewarrior' || hero === 'gnomemechanic' ? 'gnomeaxe' : 'axe';
  if (type === 'onehand' && hero === 'gnomemechanic') return 'wrench';
  return type === 'staff' ? 'staff' : 'sword';
}

const WOOD = 0x6e4b35;
const WOOD_LIGHT = 0x8c6448;

/** An axe's crescent bit, bearded below, its middle about 0.86 up. */
function bit(inner: number, outer: number, thick: number): T.BufferGeometry {
  const shape = new T.Shape();
  shape.moveTo(0.05, 0.95);
  shape.lineTo(0.05, 0.81);
  shape.quadraticCurveTo(inner, 0.8, 0.2, 0.52);
  shape.quadraticCurveTo(outer, 0.84, 0.23, 1.2);
  shape.quadraticCurveTo(inner, 0.98, 0.05, 0.95);
  return new T.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -thick / 2).rotateY(-Math.PI / 2);
}

/** Upright, its grip at the origin; metres. */
const FORGE: Record<WeaponShape, (s: Sculpt) => void> = {
  sword(s) {
    s.put('body', drum([0, -0.1, 0], [0, 0.1, 0], 0.022, 0.024, 7), LEATHER_DARK).put('body', ball([0, -0.125, 0], 0.036, [0, 0, 0], 8), STEEL);
    s.put('body', limb([[-0.135, 0.095, 0, 0.018], [-0.06, 0.118, 0, 0.022], [0.06, 0.118, 0, 0.022], [0.135, 0.095, 0, 0.018]], { radial: 6 }), STEEL);
    // A broad blade: one bright face, one dark, meeting in a ridge.
    const blade: [number, number][] = [[0.13, 0.05], [0.72, 0.062], [0.9, 0.05], [1.06, 0.002]];
    for (const side of [-1, 1]) {
      const pos = blade.flatMap(([y, w]) => [0, y, 0.013, side * w, y, 0, 0, y, -0.013]);
      const idx: number[] = [];
      for (let i = 0; i < blade.length - 1; i++)
        for (const j of [0, 1]) {
          const [a, b] = [i * 3 + j, i * 3 + j + 1];
          if (side > 0) idx.push(a, b, b + 3, a, b + 3, a + 3);
          else idx.push(a, b + 3, b, a, a + 3, b + 3);
        }
      const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      s.put('body', g, side > 0 ? 0xa4adc0 : 0xeef2fb, { flat: true });
    }
  },
  axe(s) {
    s.put('body', drum([0, -0.92, 0], [0, 1.02, 0], 0.026, 0.028, 7), WOOD);
    for (const y of [-0.9, -0.16, 0.16, 0.62]) s.put('body', drum([0, y - 0.035, 0], [0, y + 0.035, 0], 0.033, 0.033, 7), LEATHER_DARK);
    // A crescent bit, bearded below; its edge ground bright.
    s.put('body', block([0, 0.88, -0.02], [0.085, 0.15, 0.17]), STEEL_DARK, { flat: true }).put('body', block([0, 0.88, -0.12], [0.1, 0.1, 0.06]), STEEL, { flat: true });
    s.put('body', bit(0.14, 0.52, 0.03), (q) => (Math.hypot(q.z + 0.02, (q.y - 0.86) * 0.62) > 0.285 ? 0xe4e9f4 : STEEL), { flat: true });
  },
  gnomeaxe(s) {
    // Too big for him, on a short thick haft capped in gold.
    s.put('body', drum([0, -0.4, 0], [0, 0.78, 0], 0.036, 0.038, 9), WOOD).put('body', drum([0, -0.46, 0], [0, -0.35, 0], 0.056, 0.05, 10), GOLD, { flat: true });
    s.put('body', drum([0, 0.36, 0], [0, 0.5, 0], 0.052, 0.056, 10), IRON).put('body', drum([0, 0.8, 0], [0, 0.88, 0], 0.052, 0.046, 10), GOLD, { flat: true });
    s.put('body', block([0, 0.66, -0.01], [0.1, 0.3, 0.17]), IRON_DARK, { flat: true }).put('body', block([0, 0.68, -0.14], [0.115, 0.2, 0.12]), IRON, { flat: true });
    s.put('body', bit(0.14, 0.56, 0.05).translate(0, -0.86, 0).scale(1, 1.0, 1.12).translate(0, 0.66, 0.02), (q) => (Math.hypot(q.z - 0.0, (q.y - 0.66) * 0.62) > 0.31 ? 0xe9e6ee : IRON), { flat: true });
  },
  wrench(s) {
    // As long as his leg: a ring at the grip's end, an open jaw on top.
    s.put('body', drum([0, -0.12, 0], [0, 0.66, 0], 0.04, 0.05, 8), IRON).put('body', drum([0, -0.09, 0], [0, 0.12, 0], 0.05, 0.05, 9), LEATHER);
    s.put('body', hoop([0, -0.21, 0], 0.075, 0.034, { turn: [Math.PI / 2, 0, 0] }), IRON_LIGHT);
    s.put('body', ball([0, 0.72, 0], [0.055, 0.13, 0.15], [0, 0, 0], 12), IRON_LIGHT);
    for (const k of [-1, 1]) s.put('body', limb([[0, 0.74, k * 0.09, 0.05, 0.06], [0, 0.86, k * 0.145, 0.05, 0.06], [0, 0.98, k * 0.1, 0.04, 0.03]], { radial: 8, steps: 3 }), k > 0 ? IRON_LIGHT : IRON);
  },
  staff(s) {
    s.put('body', limb([[0, -0.94, 0, 0.026], [0.012, -0.5, 0, 0.028], [-0.01, 0, 0, 0.03], [0.012, 0.45, 0, 0.034], [0, 0.72, 0, 0.044]], { radial: 7, steps: 3 }), (q) => (Math.floor(q.y * 9 + 20) % 3 ? WOOD : WOOD_LIGHT));
    // Gnarled prongs round a glowing crystal.
    for (const a of [0, 2.1, 4.2]) {
      const [x, z] = [Math.sin(a + 1.57), Math.cos(a + 1.57)];
      s.put('body', limb([[0, 0.7, 0, 0.034], [x * 0.1, 0.82, z * 0.1, 0.032], [x * 0.115, 0.95, z * 0.115, 0.026], [x * 0.055, 1.1, z * 0.055, 0.005]], { radial: 6, steps: 3 }), WOOD);
    }
    s.bone('glow', [0, 0, 0]);
    s.put('glow', crystal([0, 0.94, 0], [0, 1.16, 0], 0.066), (_, n) => (n.x > 0.2 ? 0x9a6cf0 : 0xd8c0ff), { flat: true }).put('glow', crystal([0, 0.945, 0], [0, 0.79, 0], 0.066), (_, n) => (n.x > 0.2 ? 0x7a4cd0 : 0xb898ff), { flat: true });
  },
  quarterstaff(s) {
    // A tall plain pole, sawn off at the top, its grip wrapped in leather.
    s.put('body', limb([[0, -0.94, 0, 0.034], [0.005, 0, 0, 0.037], [-0.004, 0.7, 0, 0.043], [0, 1.2, 0, 0.05]], { radial: 8, steps: 2, round: 0.12 }), (_, n) => (n.y > 0.8 ? 0xd9a874 : n.x > 0.35 ? 0x7a5236 : 0x9a6b45));
    s.put('body', drum([0, -0.24, 0], [0, 0.2, 0], 0.044, 0.046, 9), BOOT);
    for (const y of [-0.19, -0.1, 0.06, 0.15]) s.put('body', hoop([0, y, 0], 0.044, 0.008, { turn: [0.14, 0, 0.1] }), BOOT_DARK, { ink: false });
  },
};
const forged: Partial<Record<WeaponShape, ReturnType<Sculpt['build']>>> = {};

/** A weapon to hold: upright, its grip at the origin, in metres. */
export function forge(shape: WeaponShape): T.Group {
  let bones = forged[shape];
  if (!bones) {
    const s = new Sculpt();
    FORGE[shape](s);
    forged[shape] = bones = s.build();
  }
  const group = new T.Group();
  const line = heroOutline();
  for (const b of bones) {
    if (!b.paint) continue;
    const fill = paintMaterial();
    if (b.name === 'glow') {
      fill.emissive.set(0x7a4cff);
      fill.emissiveIntensity = 0.55;
    }
    hang(group, b.paint, b.ink, fill, line);
  }
  return group;
}

/** The heroes with a cloak like the Elf's: its colours and hem, for `makeCloak` (archer.ts). */
export const CLOAKS = {
  knight: [{ outside: 0x2a5cc8, fold: 0x1f479c, lining: 0x183670, border: 0x2a5cc8, hem: [190, 40, 110, 20, 90, 20, 110, 40, 190], width: 1.3 }],
  gnomewarrior: [{ outside: MAROON, fold: 0x651b34, lining: MAROON_DARK, border: MAROON, hem: [60, 0, 50, 10, 60, 10, 50, 0, 60], width: 1.12, length: 0.62 }],
  // A pelt: three shaggy layers, one over the other.
  barbarian: [
    { outside: 0xa89e94, fold: 0x8a8077, lining: 0x5e5650, border: 0xc9c1b7, hem: [0, 90, -20, 130, -20, 150, -20, 130, -20, 90, 0], width: 1.18, length: 0.9 },
    { outside: 0xb9b0a6, fold: 0x978d83, lining: 0x5e5650, border: 0xd6cfc5, hem: [100, -20, 120, -20, 140, -20, 140, -20, 120, -20, 100], width: 1.2, length: 0.6, lift: 28 },
    { outside: 0xc6beb4, fold: 0xa59b91, lining: 0x5e5650, border: 0xe2dcd3, hem: [0, 90, -20, 120, -20, 130, -20, 120, -20, 90, 0], width: 1.22, length: 0.32, lift: 54 },
  ],
} as const;
