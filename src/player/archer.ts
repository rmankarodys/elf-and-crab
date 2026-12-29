import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { creatureMaterial, paintMaterial } from './toon';
import { outlineOf, type ElfLook, type Piece } from './elfLook';
import { BOOT_CUTS, CAPE_CUTS, GLOVE_CUTS } from '../game/gearModels';
import { CUIRASSES } from '../game/cuirasses';
import { LEGGINGS, kneeOf, thighOf } from '../game/leggings';
import { QUIVERS, cuffs, footwear, hangGear, lookFor, plateBody, plateShoulder, shoulderCape, cloakLayers, materials, type Mats, type Worn } from './wornGear';

/**
 * The Elf Archer's look, hung on the delivered model's joints (public/models/heroes/elf.glb supplies the
 * skeleton and most clips), and his bow shot. His clothes are cut in code after the concept art, so they
 * can change with his gear; his hands, chest strap and bracers are sculpted (elfLook.ts).
 */

// Cut each piece in the rest coordinates of its joint, in millimetres.
// Sections run bottom to top; the last entry raises the outer corners of a hem.
export type Section = [y: number, rx: number, rz: number, z?: number, x?: number, flare?: number];
export type Point = [number, number, number];
const PINE = 0x26593b,
  leaf = 0x357449,
  forest = 0x193f2c,
  cream = 0xffedcb,
  hide = 0x70421f,
  dark = 0x40251b,
  skin = 0xffd6a4,
  HOSE = 0x474d29,
  silver = 0xd9d4bd,
  gold = 0xe0b040;

export type Tailor = ReturnType<typeof tailor>;
export function tailor(parent: T.Object3D, fill: T.Material, ink: T.Material) {
  const cloth: T.BufferGeometry[] = [],
    outlines: T.BufferGeometry[] = [];
  function add(g: T.BufferGeometry, color: number, line: number) {
    g.computeVertexNormals();
    const p = g.getAttribute('position'),
      n = g.getAttribute('normal');
    const c = new T.Color(color),
      light = new T.Vector3(-0.36, 0.66, 0.68),
      rgb = [];
    for (let i = 0; i < p.count; i++) {
      const k = light.dot(new T.Vector3().fromBufferAttribute(n, i));
      const b = k < -0.45 ? 0.78 : k < -0.05 ? 0.88 : k > 0.68 ? 1.08 : 1;
      rgb.push(c.r * b, c.g * b, c.b * b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    cloth.push(g);
    if (line) {
      const edge = g.clone(),
        v = edge.getAttribute('position');
      for (let i = 0; i < p.count; i++) {
        v.setXYZ(i, p.getX(i) + line * n.getX(i), p.getY(i) + line * n.getY(i), p.getZ(i) + line * n.getZ(i));
      }
      outlines.push(edge);
    }
  }
  function shape(color: number, rows: Section[], line = 4, segments = 12) {
    const xyz: number[] = [],
      idx: number[] = [];
    rows.forEach(([y, w, d, z = 0, x = 0, flare = 0], i) => {
      for (let j = 0; j < segments; j++) {
        const t = (j * Math.PI * 2) / segments,
          s = Math.sin(t);
        xyz.push(x + w * s, y + flare * Math.abs(s), z + d * Math.cos(t));
        if (i) {
          const a = (i - 1) * segments + j,
            b = (i - 1) * segments + ((j + 1) % segments);
          idx.push(a, b, b + segments, a, b + segments, a + segments);
        }
      }
    });
    const top = (rows.length - 1) * segments;
    for (let j = 1; j < segments - 1; j++) idx.push(0, j + 1, j, top, top + j, top + j + 1);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    g.setIndex(idx);
    add(g, color, line);
  }
  // Tailored panels with a front and a lining, including concave cape points.
  function panel(color: number, points: Point[], depth = 9, line = 3) {
    const path = points.map(([x, y]) => new T.Vector2(x, y));
    if (T.ShapeUtils.isClockWise(path)) {
      points.reverse();
      path.reverse();
    }
    const N = points.length,
      idx: number[] = [],
      xyz: number[] = [];
    for (const dz of [0, -depth]) for (const [x, y, z] of points) xyz.push(x, y, z + dz);
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(path, [])) idx.push(a, b, c, a + N, c + N, b + N);
    for (let a = 0; a < N; a++) {
      const b = (a + 1) % N;
      idx.push(a, a + N, b + N, a, b + N, b);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    g.setIndex(idx);
    add(g, color, line);
  }
  /** A sheet through rows of points (each row as many), facing any way: a front, and a back `depth` along -`out`. */
  function sheet(color: number, rows: Point[][], out: Point, depth = 10, line = 4) {
    const n = rows[0].length;
    const size = rows.length * n;
    const xyz: number[] = [];
    const idx: number[] = [];
    for (const k of [0, depth]) for (const row of rows) for (const p of row) xyz.push(p[0] - out[0] * k, p[1] - out[1] * k, p[2] - out[2] * k);
    const v = (i: number) => new T.Vector3().fromArray(xyz, i * 3);
    // Which way round the front goes: by its first real triangle.
    const flip = v(1).sub(v(n)).cross(v(n + 1).sub(v(n))).dot(new T.Vector3(...out)) > 0;
    const tri = (a: number, b: number, c: number) => (flip ? idx.push(a, c, b) : idx.push(a, b, c));
    for (let r = 1; r < rows.length; r++)
      for (let c = 1; c < n; c++) {
        const [a, b, d, e] = [(r - 1) * n + c - 1, (r - 1) * n + c, r * n + c - 1, r * n + c];
        tri(d, e, b);
        tri(d, b, a);
        tri(size + d, size + b, size + e);
        tri(size + d, size + a, size + b);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    g.setIndex(idx);
    add(g, color, line);
  }
  function seam(points: Point[], width = 3, color = 0x211a17) {
    const path = new T.CurvePath<T.Vector3>();
    for (let i = 1; i < points.length; i++)
      path.add(new T.LineCurve3(new T.Vector3(...points[i - 1]), new T.Vector3(...points[i])));
    const g = new T.TubeGeometry(path, Math.max(4, points.length * 4), width, 5, false);
    g.deleteAttribute('uv');
    add(g, color, 0);
  }
  /** A piece made beforehand, in its own colours, or with its skin in `color` (a glove). */
  function sculpted(piece: Piece, line = 3, color: number = skin) {
    const g = piece.paint.clone();
    g.deleteAttribute('uv');
    if (color !== skin) {
      const [to, from, c] = [new T.Color(color), new T.Color(skin), g.getAttribute('color')];
      for (let i = 0; i < c.count; i++) c.setXYZ(i, (c.getX(i) * to.r) / from.r, (c.getY(i) * to.g) / from.g, (c.getZ(i) * to.b) / from.b);
    }
    cloth.push(g);
    if (!line) return;
    const edge = outlineOf(piece, line);
    // (Joined with the others, which have colours; the ink ignores them.)
    edge.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(edge.getAttribute('position').count * 3), 3));
    outlines.push(edge);
  }
  function finish(name: string) {
    const mesh = new T.Mesh(mergeGeometries(cloth), fill);
    mesh.scale.setScalar(0.001);
    mesh.name = name;
    mesh.castShadow = true;
    if (outlines.length) {
      const edge = new T.Mesh(mergeGeometries(outlines), ink);
      edge.userData.outline = true;
      mesh.add(edge);
    }
    parent.add(mesh);
    return mesh;
  }
  return { shape, panel, sheet, seam, sculpted, finish };
}

/** The cloak's cut: rows from the collar down, each a height and a half-width; the hem ends in points. */
const CLOAK_ROWS: [y: number, w: number][] = [
  [28, 190],
  [-120, 232],
  [-280, 278],
  [-440, 322],
  [-600, 362],
  [-750, 398],
  [-890, 430],
];
/** How much further each column of the hem hangs (long and short points, uneven as in the art). */
const HEM = [230, 20, 170, -20, 200, -30, 120, 10, 210];

export interface CloakLook {
  outside: number;
  fold: number;
  lining: number;
  border: number;
  /** How much further each column hangs (mm); an odd number of them. */
  hem: readonly number[];
  /** Against the Elf's. */
  width: number;
  length?: number;
  /** Lies this far (mm) further out: over another layer. */
  lift?: number;
  /** A band of another colour along the hem, this deep (mm), and softer, finer folds. */
  band?: { color: number; deep: number };
}
const FOREST: CloakLook = { outside: 0x2d7049, fold: 0x21573a, lining: 0x1a4630, border: 0x3c8456, hem: HEM.flatMap((h, i) => (i ? [(HEM[i - 1] + h) / 2, h] : [h])), width: 1.16, band: { color: gold, deep: 34 } };

/**
 * The cloak: a sheet of cloth in the cape joint's space (millimetres), with soft folds, a lining and
 * a lighter border. The joint swings the whole of it; the returned function bends the cloth itself:
 * `move` 0..1 is how fast he's going.
 */
export function makeCloak(parent: T.Object3D, fill: T.Material, ink: T.Material, look: CloakLook = FOREST): (time: number, move: number) => void {
  const cols = look.hem.length;
  const { band } = look;
  const last = CLOAK_ROWS.length - 1;
  // (The band's upper edge twice, so its colour begins sharply.)
  const cut = [...CLOAK_ROWS.map(([y, w], r) => ({ y, w, t: r / last, hem: r === last ? 1 : 0, band: r === last })), ...(band ? [0, 1].map((k) => ({ y: CLOAK_ROWS[last][0] + band.deep, w: CLOAK_ROWS[last][1] - 4, t: 0.985, hem: 1, band: !!k })) : [])].sort((a, b) => b.y - a.y || +a.band - +b.band);
  const rows = cut.length;
  const banded = new T.Color(band?.color);
  const rest: number[] = [];
  const colors: number[] = [];
  const down: number[] = []; // 0 at the collar → 1 at the hem
  const across: number[] = []; // -1..1
  const outside = new T.Color(look.outside);
  const fold = new T.Color(look.fold);
  const lining = new T.Color(look.lining);
  const border = new T.Color(look.border);
  const index: number[] = [];
  for (const side of [0, 1]) {
    cut.forEach(({ y, w, t: share, hem, band: inBand }) => {
      const t = share * (look.length ?? 1);
      for (let c = 0; c < cols; c++) {
        const u = (c / (cols - 1)) * 2 - 1;
        const hang = hem * look.hem[c];
        // Wraps round the shoulders at the top; folds deepen toward the hem.
        const pleat = band ? -Math.cos((c * Math.PI) / 2) * 34 * t : (c % 2 ? 1 : -1) * 26 * t;
        rest.push(w * u * look.width, (y > 0 ? y : y * (look.length ?? 1)) - hang, 29 - (look.lift ?? 0) - 300 * t - 45 * (1 - u * u) + pleat - (side ? 0 : 16));
        const deep = band ? c % 4 === 2 : c % 2;
        const color = side ? lining : inBand ? (band ? banded : border) : deep ? fold : outside;
        colors.push(color.r, color.g, color.b);
        down.push(t);
        across.push(u);
      }
    });
    const base = side * rows * cols;
    for (let r = 1; r < rows; r++)
      for (let c = 1; c < cols; c++) {
        const d = base + r * cols + c;
        const [a, b, e] = [d - cols - 1, d - cols, d - 1];
        // The outside (away from his back) faces -Z, the lining +Z.
        if (side) index.push(a, e, d, a, d, b);
        else index.push(a, d, e, a, b, d);
      }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(rest, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  const cloth = new T.Mesh(geometry, fill);
  cloth.name = 'Cloak';
  cloth.scale.setScalar(0.001);
  cloth.castShadow = true;
  cloth.frustumCulled = false; // it moves
  const edge = new T.Mesh(geometry, ink);
  edge.userData.outline = true;
  edge.frustumCulled = false;
  cloth.add(edge);
  parent.add(cloth);
  const position = geometry.getAttribute('position');
  return (time, move) => {
    for (let i = 0; i < position.count; i++) {
      const t = down[i];
      const u = across[i];
      // Ripples run down the cloth, quicker and bigger at a run; its own weight curves it down
      // again when the joint swings it out behind (toward +Z in its own space).
      const wave = Math.sin(time * (1.8 + 0.2 * u) - t * 3 + u * 1.3) * 14 * (1 - move) + Math.sin(time * 11 - t * 5 + u * 1.9) * 58 * move;
      const flap = Math.sin(time * 7.3 - t * 3.4 + u * 2.6) * 34 * move * Math.abs(u);
      const droop = 430 * move * t * t;
      position.setXYZ(i, rest[i * 3] * (1 + 0.05 * move * Math.sin(time * 5.1) * t), rest[i * 3 + 1] + droop * 0.22, rest[i * 3 + 2] + (wave + flap) * t + droop);
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  };
}

export interface Wardrobe {
  /** The cloak's movement, to call every frame. */
  sway(time: number, move: number): void;
  /** Changes his clothes to the gear he wears (what he has none of: his own). `fit` sizes each new part for its joint. */
  wear(gear: Worn, fit: (joint: T.Object3D, part: T.Object3D) => void): void;
}

/** Dresses the model in his own clothes. */
export function dressArcher(model: T.Object3D, look: ElfLook): Wardrobe {
  // One set of materials per hero, so fading one (Wind Walk) leaves any other alone.
  const mats = { ...materials(), fill: creatureMaterial() }; // (light along his edges, as the creatures have)
  // The delivered model's own parts come off; its joints (the animation targets) stay.
  const old: T.Object3D[] = [];
  model.traverse((o) => {
    if (o instanceof T.Mesh) old.push(o);
  });
  for (const o of old) o.removeFromParent();
  let parts: T.Object3D[] = [];
  let cloaks: ((time: number, move: number) => void)[] = [];
  const dress = (gear: Worn) => {
    for (const o of parts) {
      o.removeFromParent();
      o.traverse((m) => m instanceof T.Mesh && m.geometry.dispose());
    }
    const had = new Set<T.Object3D>();
    model.traverse((o) => void had.add(o));
    cloaks = clothe(model, mats, gear, look);
    parts = [];
    model.traverse((o) => {
      if (!had.has(o) && had.has(o.parent!)) parts.push(o);
    });
  };
  dress({});
  return {
    sway: (time, move) => cloaks.forEach((sway) => sway(time, move)),
    wear(gear, fit) {
      dress(gear);
      for (const o of parts) fit(o.parent!, o);
    },
  };
}

/** Cuts his clothes and hangs them on the joints; returns how the cloak moves. */
function clothe(model: T.Object3D, mats: Mats, gear: Worn, { pieces }: ElfLook): ((time: number, move: number) => void)[] {
  const bone = (name: string) => model.getObjectByName(name)!;
  const { fill, ink } = mats;
  const plate = lookFor(gear.armor, CUIRASSES);
  const glove = lookFor(gear.gloves, GLOVE_CUTS);
  const boot = lookFor(gear.boots, BOOT_CUTS);
  const cape = lookFor(gear.cape, CAPE_CUTS);
  const pine = plate?.cloth ?? PINE;
  const pants = lookFor(gear.pants, LEGGINGS);
  const hose = pants?.cloth ?? plate?.hose ?? HOSE;
  const neck = tailor(bone('neck'), fill, ink);
  neck.shape(skin, [
    [-98, 104, 84, 2],
    [-34, 90, 73],
    [10, 68, 59],
    [121, 68, 65, 7],
  ]);
  neck.finish('Neck');
  const vest = tailor(bone('chest'), fill, ink);
  if (plate) plateBody(vest, tailor(bone('spine'), fill, ink), plate);
  else {
  vest.shape(pine, [
    [-286, 158, 122],
    [-105, 172, 126],
    [59, 231, 148],
    [154, 249, 129],
    [205, 172, 98],
    [214, 96, 70, -10],
  ]);
  vest.panel(
    cream,
    [
      [-110, 197, 118],
      [0, -19, 163],
      [110, 197, 118],
      [0, 213, 108],
    ],
    13,
  );
  vest.panel(
    skin,
    [
      [-66, 207, 126],
      [0, 76, 174],
      [66, 207, 126],
    ],
    14,
    0,
  );
  for (const s of [-1, 1]) {
    vest.panel(
      leaf,
      [
        [s * 80, 237, 97],
        [s * 166, 210, 100],
        [s * 111, 151, 145],
        [s * 145, 140, 135],
        [s * 7, -8, 165],
      ],
      15,
    );
    vest.panel(
      forest,
      [
        [s * 74, 224, 104],
        [s * 88, 296, 22],
        [s * 118, 300, -40],
        [s * 226, 226, 10],
        [s * 206, 168, 88],
        [s * 118, 158, 142],
      ],
      24,
    );
  }
  // Gold along the lapels, and a leaf stitched on each side.
  for (const s of [-1, 1]) {
    vest.seam([[s * 80, 238, 103], [s * 166, 211, 105], [s * 112, 150, 150], [s * 146, 139, 141], [s * 8, -9, 171]], 5, gold);
    vest.panel(leaf, [[s * 92, 98, 158], [s * 128, 56, 150], [s * 112, -6, 143], [s * 80, 40, 158]], 8, 2);
    vest.seam([[s * 94, 92, 163], [s * 104, 40, 158], [s * 110, 0, 149]], 3, gold);
  }
  // The leather strap, all the way round him, with a silver buckle.
  vest.sculpted(pieces.strap);
  for (const s of [-1, 1]) {
    vest.seam(
      [
        [s * 68, 207, 132],
        [0, 76, 178],
      ],
      3,
    );
    vest.seam(
      [
        [s * 84, 214, 114],
        [s * 150, 240, 48],
        [s * 214, 206, 56],
      ],
      3,
    );
  }
  }
  if (cape) shoulderCape(vest, cape);
  else {
    // The cloak's collar, and the gold leaf that holds it.
    vest.shape(forest, [[196, 178, 122, -14], [238, 134, 104, -20], [262, 104, 92, -28, 0, 16], [270, 92, 82, -28, 0, 18]], 4, 14);
    vest.seam(Array.from({ length: 13 }, (_, i): Point => { const a = -2.5 + (i / 12) * 5 + Math.PI; return [Math.sin(a) * 96, 270 + 17 * Math.abs(Math.sin(a)), -28 + Math.cos(a) * 85]; }), 5, gold);
    vest.panel(gold, [[-14, 262, 82], [-52, 236, 104], [-40, 196, 122], [0, 172, 142], [40, 196, 122], [52, 236, 104], [14, 262, 82], [0, 240, 104]], 12, 3);
    vest.panel(0x3fae6a, [[0, 232, 122], [-15, 214, 130], [0, 192, 142], [15, 214, 130]], 8, 2);
  }
  vest.finish('Hunter vest');
  if (!plate) {
    const waist = tailor(bone('spine'), fill, ink);
    waist.shape(pine, [
      [-162, 187, 141],
      [-68, 148, 112],
      [61, 150, 115],
      [142, 153, 111],
    ]);
    waist.finish('Waist');
  }
  const belt = tailor(bone('pelvis'), fill, ink);
  belt.shape(hose, [
    [-93, 189, 119],
    [14, 189, 126],
    [79, 154, 118],
  ]);
  if (!gear.belt) {
  belt.shape(hide, [
    [36, 196, 155],
    [97, 180, 145],
  ]);
  belt.panel(
    silver,
    [
      [-51, 23, 163],
      [51, 23, 163],
      [51, 109, 158],
      [-51, 109, 158],
    ],
    16,
    4,
  );
  belt.panel(
    dark,
    [
      [-34, 37, 169],
      [34, 37, 169],
      [34, 94, 166],
      [-34, 94, 166],
    ],
    9,
    2,
  );
  belt.seam([
    [-178, 96, 52],
    [-125, 96, 111],
    [0, 96, 148],
    [125, 96, 111],
    [178, 96, 52],
  ]);
  belt.seam([
    [-191, 36, 48],
    [-127, 36, 122],
    [0, 36, 159],
    [127, 36, 122],
    [191, 36, 48],
  ]);
  }
  if (!gear.belt) {
    // A pouch on one hip, small vials on the other side of the buckle.
    belt.shape(0x8a5428, [[-62, 40, 30, 128, 138], [-10, 50, 38, 128, 138], [40, 46, 34, 124, 134]], 4, 8);
    belt.shape(hide, [[2, 53, 41, 128, 138], [46, 49, 38, 124, 134], [56, 38, 28, 122, 132]], 4, 8);
    belt.panel(gold, [[126, 8, 174], [152, 8, 170], [152, 30, 168], [126, 30, 172]], 6, 2);
    for (const [x, c] of [[-92, 0x49b6e8], [-126, 0xd8504a]]) {
      belt.shape(c, [[-22, 4, 4, 164 + (x + 92) * 0.7, x], [-12, 15, 15, 164 + (x + 92) * 0.7, x], [26, 14, 14, 164 + (x + 92) * 0.7, x]], 3, 7);
      belt.shape(0xc79a5a, [[26, 9, 9, 164 + (x + 92) * 0.7, x], [40, 9, 9, 164 + (x + 92) * 0.7, x]], 3, 6);
    }
  }
  if (!gear.offhand) {
    // A hunting knife in its sheath, low on the right.
    belt.shape(dark, [[-236, 8, 12, 34, -232], [-200, 20, 32, 28, -226], [-20, 26, 40, 6, -204], [2, 27, 42, 4, -202]], 4, 7);
    belt.shape(gold, [[-6, 30, 45, 4, -203], [10, 30, 45, 2, -201]], 3, 7);
    belt.shape(gold, [[12, 16, 52, 0, -200], [24, 16, 52, -2, -199]], 3, 7);
    belt.shape(0x9b6737, [[24, 13, 17, -2, -199], [74, 15, 20, -10, -194], [112, 18, 23, -18, -190]], 4, 7);
  }
  belt.finish('Belt');
  const skirt = tailor(bone('skirtF'), fill, ink);
  skirt.panel(
    cream,
    [
      [-176, 23, 34],
      [176, 23, 34],
      [245, -194, 58],
      [0, -253, 98],
      [-245, -194, 58],
    ],
    18,
  );
  for (const s of [-1, 1]) {
    skirt.panel(
      pine,
      [
        [s * 6, 24, 57],
        [s * 170, 19, 45],
        [s * 227, -150, 84],
        [s * 74, -330, 122],
      ],
      18,
      5,
    );
    skirt.seam(
      [
        [s * 6, 19, 61],
        [s * 74, -330, 125],
        [s * 227, -150, 86],
        [s * 170, 19, 47],
      ],
      5,
      gold,
    );
    skirt.seam([[s * 80, -300, 124], [s * 104, -190, 104], [s * 124, -70, 78]], 3, leaf);
    const flap = tailor(bone(s < 0 ? 'skirtR' : 'skirtL'), fill, ink);
    flap.shape(
      pine,
      [
        [-175, 34, 109, -5, 63 * s, 18],
        [33, 29, 90, 0, -13 * s],
      ],
      3,
      8,
    );
    flap.finish('Split side hem');
  }
  skirt.finish('Doublet tails');
  const cloaks = (cape ? cloakLayers(cape) : [FOREST]).map((look) => makeCloak(bone('cape'), fill, ink, look));
  if (!gear.offhand || !QUIVERS.has(gear.offhand.n)) {
  const quiver = tailor(bone('chest'), fill, ink);
  quiver.shape(
    dark,
    [
      [-203, 64, 60, -290, 26],
      [197, 86, 76, -268, -261],
    ],
    4,
    9,
  );
  quiver.shape(
    hide,
    [
      [150, 91, 81, -270, -230],
      [200, 92, 83, -268, -267],
    ],
    5,
    9,
  );
  for (let i = -1; i <= 1; i++) {
    const x = -267 + i * 48,
      tip = x - 98 + i * 17,
      h = 429 - Math.abs(i) * 28;
    quiver.shape(
      0x9b6737,
      [
        [182, 9, 8, -260, x],
        [h, 8, 8, -266, tip],
      ],
      2,
      6,
    );
    quiver.panel(
      i ? cream : 0xc8473a,
      [
        [tip, h + 17, -254],
        [tip + 39, h - 24, -254],
        [tip + 66, h - 84, -254],
        [tip + 14, h - 62, -254],
      ],
      13,
      3,
    );
  }
  // Bound in gold, with a leaf on its side, and slung on a strap.
  for (const [y, w, d, z, x] of [[-150, 71, 65, -286, -7], [96, 85, 76, -273, -199]]) quiver.shape(gold, [[y - 9, w, d, z, x + 6], [y + 9, w, d, z, x - 6]], 3, 9);
  quiver.panel(leaf, [[-112, 62, -356], [-66, 10, -360], [-72, -62, -360], [-118, -8, -360]], 10, 3);
  quiver.finish('quiver_studio');
  }
  for (const s of [-1, 1]) {
    const side = s < 0 ? 'R' : 'L';
    const sleeve = tailor(bone('sh' + side), fill, ink);
    sleeve.shape(cream, [
      [-318, 54, 57, -29, 70 * s],
      [-276, 92, 90, -29, 67 * s],
      [-228, 86, 82, -22, 55 * s],
      [-102, 82, 84, -12, 31 * s],
      [-12, 90, 82],
      [52, 41, 40],
    ]);
    if (plate) plateShoulder(sleeve, plate, s);
    else
    sleeve.shape(
      pine,
      [
        [-46, 104, 100, 0, 14 * s, 34],
        [14, 104, 98, 0, 8 * s, 12],
        [62, 74, 84, 0, -28 * s],
        [84, 38, 54, 0, -42 * s],
      ],
      5,
      12,
    );
    if (!plate) {
      // Three leather leaves, one over another, edged in gold.
      for (const [i, z] of [-62, 62, 0].entries()) {
        const far = i === 2 ? 14 : 0;
        // From the neck over the shoulder and down the arm, to a point.
        const spineAt: [x: number, y: number, half: number][] = [[30, 86, 26], [84, 60, 50], [116 + far, 4, 52], [122 + far, -52, 32], [120 + far, i === 2 ? -122 : -96, 0]];
        const rows = spineAt.map(([px, py, half], r): Point[] => [-1, 0, 1].map((k): Point => [s * (px - (k ? 12 : 0)), py - (k ? 6 : 0), z * (0.55 + r * 0.17) + k * half]));
        sleeve.sheet(i === 2 ? 0x3c8456 : leaf, rows, [s * 0.8, 0.6, 0], 9, 5);
        for (const k of [0, 2]) sleeve.seam(rows.slice(1).map((row): Point => [row[k][0] + s * 3, row[k][1] + 3, row[k][2]]), 5, gold);
        sleeve.seam(rows.map((row): Point => [row[1][0] + s * 3, row[1][1] + 3, row[1][2]]), 3, forest);
      }
    }
    sleeve.finish('Shoulder and sleeve');
    const arm = tailor(bone('el' + side), fill, ink);
    const y = s < 0 ? -230 : -250,
      z = s < 0 ? 160 : 80,
      x = s < 0 ? 20 : 10;
    if (glove) {
      arm.shape(cream, [
        [-103, 52, 53, z * 0.37],
        [-50, 80, 80, z * 0.21],
        [14, 80, 80],
        [55, 36, 43, -8],
      ]);
      cuffs(arm, glove, y, z, x);
    } else arm.sculpted(s < 0 ? pieces.bracerR : pieces.bracerL);
    arm.finish('Leather bracer');
    const hand = tailor(bone('wr' + side), fill, ink);
    const palm = glove?.main ?? skin;
    const finger = glove?.short ? skin : (glove?.plates ?? palm);
    // The right is a fist round what it holds; the left is open, ready for the string.
    hand.sculpted(s < 0 ? pieces.palmR : pieces.palmL, 3, palm);
    hand.sculpted(s < 0 ? pieces.fingersR : pieces.fingersL, 2, finger);
    hand.finish('Hand');
    const leg = tailor(bone('hip' + side), fill, ink);
    if (pants) thighOf(leg, pants, s);
    else leg.shape(
      hose,
      [
        [-452, 46, 53, 28, 20 * s],
        [-388, 66, 69, 28, 19 * s],
        [-300, 68, 71, 23, 17 * s],
        [-103, 97, 95, 7, 4 * s],
        [34, 86, 89],
      ],
      5,
      10,
    );
    if (!plate && !pants) leg.seam([[s * 100, -60, 6], [s * 92, -190, 18], [s * 88, -330, 26]], 4, 0x6d7440);
    leg.finish('Leggings');
    const shin = tailor(bone('knee' + side), fill, ink);
    if (pants) kneeOf(shin, pants, s);
    else shin.shape(
      hose,
      [
        [-162, 61, 65, -13, 4 * s],
        [0, 66, 70],
        [49, 40, 51],
      ],
      4,
    );
    if (boot) footwear(shin, null, boot, hose, s);
    else {
    shin.shape(
      0x6f3f20,
      [
        [-434, 54, 54, -31, 10 * s],
        [-360, 49, 55, -31, 9 * s],
        [-190, 78, 79, -21, 7 * s],
        [-97, 72, 72, -9],
      ],
      5,
      9,
    );
    shin.shape(
      0x935428,
      [
        [-164, 82, 86, -14, 4 * s, 51],
        [-78, 98, 94, -7, 0, 63],
      ],
      5,
      10,
    );
    shin.seam(
      [
        [-93, -20, 9],
        [0, -79, 90],
        [93, -20, 9],
      ],
      4,
    );
    shin.seam(
      [
        [-79, -117, 6],
        [0, -163, 76],
        [79, -117, 6],
      ],
      3,
    );
    }
    if (!boot) {
      if (!pants) shin.panel(0x5d6434, [[-40, 34, 72], [40, 34, 72], [48, -30, 76], [0, -66, 80], [-48, -30, 76]], 14, 4);
      for (const [y, r, z] of [[-236, 78, -23], [-318, 62, -28]]) {
        shin.shape(dark, [[y - 9, r, r + 4, z, 8 * s], [y + 9, r + 2, r + 6, z, 8 * s]], 3, 9);
        shin.panel(gold, [[8 * s - 15, y - 14, z + r + 14], [8 * s + 15, y - 14, z + r + 14], [8 * s + 15, y + 14, z + r + 14], [8 * s - 15, y + 14, z + r + 14]], 8, 2);
      }
    }
    shin.finish('V-cut boot cuff');
    const foot = tailor(bone('ankle' + side), fill, ink);
    if (boot) footwear(null, foot, boot, hose, s);
    else {
    foot.shape(
      hide,
      [
        [-92, 73, 151, 82, 20 * s],
        [-59, 76, 112, 50, 11 * s],
        [-3, 54, 72, 4],
        [51, 52, 50],
      ],
      5,
      8,
    );
    foot.shape(
      dark,
      [
        [-100, 74, 153, 82, 20 * s],
        [-87, 76, 156, 82, 20 * s],
      ],
      3,
      8,
    );
    }
    foot.finish('Boot and sole');
  }
  hangGear(bone, mats, gear);
  return cloaks;
}

const ARCHER_STANCE: Record<string, Point> = {
    hipR: [-0.03, -0.12, -0.2],
    hipL: [0.02, 0.12, 0.16],
    ankleR: [0, -0.65, 0.2],
    ankleL: [0, 0.64, -0.16],
    shR: [-0.08, -0.05, -0.4],
    shL: [0, 0, 0.12],
    elR: [-0.24, 0, -0.22],
    wrR: [1.1, -0.838, 1.09],
    head: [0, 0.13, 0],
    cape: [0.09, 0, -0.19],
  };

/** The Idle clip with a relaxed, uneven stance: `turns` added to its joints (a copy: loaded clips can share their data). */
export function stance(source: T.AnimationClip, turns: Record<string, readonly [number, number, number]> = ARCHER_STANCE, drop = 0.038): T.AnimationClip {
  const clip = source.clone();
  for (const track of clip.tracks) {
    const [name, property] = track.name.split('.');
    if (property === 'position' && name === 'pelvis') {
      for (let k = 1; k < track.values.length; k += 3) track.values[k] -= drop;
    }
    if (property !== 'quaternion' || !turns[name]) continue;
    const q = new T.Quaternion().setFromEuler(new T.Euler(...turns[name]));
    for (let k = 0; k < track.values.length; k += 4)
      new T.Quaternion().fromArray(track.values, k).multiply(q).toArray(track.values, k);
  }
  return clip;
}

/** The shot (seconds): let go at 0, reach for the string, draw it, hold, lower the bow. */
const SHOT = { snap: 0.035, reach: 0.12, drawn: 0.27, hold: 0.5, end: 0.75 } as const;
/** Where in the delivered AttackBow clip the bow is held up, and where it starts to come down. */
const HOLD_AT = 0.4;
const LOWER_AT = 0.765;
/** The curled fingertips, in the left wrist's space. */
const FINGERS = new T.Vector3(-0.008, -0.083, 0.026);
/** The elbow of the drawing arm hangs this far (radians) round the shoulder–wrist line. */
const ELBOW_SWIVEL = -2.14;

const smooth = T.MathUtils.smoothstep;

/** How far the fingers are from full draw (0) toward the string at rest (1), `t` seconds into a shot. */
export function reachAt(t: number): number {
  if (t < SHOT.snap) return 0;
  return t < SHOT.reach ? smooth(t, SHOT.snap, SHOT.reach) : 1 - smooth(t, SHOT.reach, SHOT.drawn);
}

/** How firmly the string is held in the fingers (0: straight, 1: pulled to them), `t` seconds into a shot. */
export function gripAt(t: number): number {
  if (t < SHOT.snap) return 1 - t / SHOT.snap;
  if (t < SHOT.reach) return 0;
  return 1 - smooth(t, SHOT.hold, SHOT.hold + 0.08);
}

/**
 * The bow shot, made from the delivered AttackBow clip (which only raises the bow, holds it, and
 * lowers it). Starts at the release — the moment the game's arrow leaves — then the hand goes to the
 * string and draws again, so shots in a row join up. `toString` is how far the hand moves (in the
 * model's space) from full draw to the string at rest.
 */
export function bowShot(source: T.AnimationClip, model: T.Object3D, toString: (hold: () => void) => T.Vector3): T.AnimationClip {
  const N = 90;
  const times = Float32Array.from({ length: N + 1 }, (_, i) => (i * SHOT.end) / N);
  const joint = (name: string) => model.getObjectByName(name)!;
  const [shoulder, elbow, wrist] = [joint('shL'), joint('elL'), joint('wrL')];
  const samplers = source.tracks.map((track) => {
    const [name, property] = track.name.split('.');
    const size = track.getValueSize();
    const quat = property === 'quaternion';
    const at = quat
      ? new T.QuaternionLinearInterpolant(track.times, track.values, size)
      : new T.LinearInterpolant(track.times, track.values, size);
    return { track, node: joint(name), property, size, at, out: new Float32Array(size * (N + 1)) };
  });
  const pose = (t: number) => {
    for (const { node, property, at } of samplers) {
      const value = at.evaluate(t * source.duration) as unknown as number[];
      (node as unknown as Record<string, { fromArray(a: number[]): void }>)[property].fromArray(value);
    }
    model.updateWorldMatrix(true, true);
    // Swing the drawing elbow out and down; the hand stays where it is.
    const amount = 1 - smooth(t, 0.819, 0.905);
    if (amount > 0) {
      const s = shoulder.getWorldPosition(new T.Vector3());
      const w = wrist.getWorldPosition(new T.Vector3());
      const e = elbow.getWorldPosition(new T.Vector3());
      const swivel = new T.Quaternion().setFromAxisAngle(w.clone().sub(s).normalize(), ELBOW_SWIVEL * amount);
      placeArm(e.sub(s).applyQuaternion(swivel).add(s), w);
    }
  };
  /** Turns a joint (world space) so that `from` points along `to`. */
  const aim = (node: T.Object3D, from: T.Vector3, to: T.Vector3) => {
    const turn = new T.Quaternion().setFromUnitVectors(from.normalize(), to.normalize());
    const world = node.getWorldQuaternion(new T.Quaternion()).premultiply(turn);
    node.quaternion.copy(node.parent!.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));
    node.updateWorldMatrix(false, true);
  };
  /** Puts the elbow and wrist at these world points, keeping the hand's own direction. */
  const placeArm = (e: T.Vector3, w: T.Vector3) => {
    const hand = wrist.getWorldQuaternion(new T.Quaternion());
    const at = (o: T.Object3D) => o.getWorldPosition(new T.Vector3());
    aim(shoulder, at(elbow).sub(at(shoulder)), e.clone().sub(at(shoulder)));
    aim(elbow, at(wrist).sub(at(elbow)), w.clone().sub(at(elbow)));
    wrist.quaternion.copy(elbow.getWorldQuaternion(new T.Quaternion()).invert().multiply(hand));
    wrist.updateWorldMatrix(false, true);
  };
  /** Moves the hand by `by` (world), bending the elbow in the plane it's already in. */
  const moveHand = (by: T.Vector3) => {
    const s = shoulder.getWorldPosition(new T.Vector3());
    const e = elbow.getWorldPosition(new T.Vector3());
    const w = wrist.getWorldPosition(new T.Vector3());
    const upper = s.distanceTo(e);
    const lower = e.distanceTo(w);
    const target = w.clone().add(by);
    const line = target.clone().sub(s);
    const far = T.MathUtils.clamp(line.length(), Math.abs(upper - lower) + 1e-3, upper + lower - 1e-3);
    line.normalize();
    const along = (upper * upper - lower * lower + far * far) / (2 * far);
    const bend = e.clone().sub(s);
    bend.addScaledVector(line, -bend.dot(line)).normalize();
    const off = Math.sqrt(Math.max(0, upper * upper - along * along));
    placeArm(s.clone().addScaledVector(line, along).addScaledVector(bend, off), s.clone().addScaledVector(line, far));
  };

  const travel = toString(() => pose(HOLD_AT));
  times.forEach((t, i) => {
    pose(t < SHOT.hold ? HOLD_AT : T.MathUtils.mapLinear(t, SHOT.hold, SHOT.end, LOWER_AT, 1));
    if (t < SHOT.hold) {
      // A little follow-through as the string goes, then forward to it and back.
      const follow = -0.14 * Math.sin(Math.PI * Math.min(1, t / (SHOT.reach * 0.75)));
      const k = reachAt(t) + follow;
      if (k) moveHand(travel.clone().multiplyScalar(k));
    }
    for (const { node, property, size, out } of samplers)
      (node as unknown as Record<string, { toArray(a: Float32Array, i: number): void }>)[property].toArray(out, i * size);
  });
  const tracks = samplers.map(({ track, out }) => {
    const copy = track.clone();
    copy.times = times.slice();
    copy.values = out;
    return copy;
  });
  return new T.AnimationClip(source.name, SHOT.end, tracks);
}

/** How far over the bow is held for several arrows at once, `t` seconds into a shot: upright again as it comes down. */
export function flatAt(t: number): number {
  return 1 - smooth(t, SHOT.hold, SHOT.end - 0.06);
}

const [rolled, along, twist, parent] = [new T.Quaternion(), new T.Vector3(), new T.Quaternion(), new T.Quaternion()];

/**
 * Rolls the hand `angle` radians about `line` (world, through the wrist), palm down, and the forearm half as far
 * about its own length, as an arm does. Neither joint moves, so what lies on the line stays where it is.
 */
export function rollHand(elbow: T.Object3D, wrist: T.Object3D, line: T.Vector3, angle: number): void {
  elbow.updateWorldMatrix(true, true);
  wrist.getWorldQuaternion(rolled).premultiply(twist.setFromAxisAngle(line, angle));
  along.copy(wrist.position).normalize();
  const same = Math.sign(along.clone().applyQuaternion(elbow.getWorldQuaternion(parent)).dot(line)) || 1;
  elbow.quaternion.multiply(twist.setFromAxisAngle(along, (angle / 2) * same));
  elbow.updateWorldMatrix(false, true);
  wrist.quaternion.copy(wrist.parent!.getWorldQuaternion(parent).invert().multiply(rolled));
  wrist.updateWorldMatrix(false, true);
}

/** Where the fingers are now (world). */
export function fingertips(model: T.Object3D, out = new T.Vector3()): T.Vector3 {
  return model.getObjectByName('wrL')!.localToWorld(out.copy(FINGERS));
}

/** The arrow on the string: shown from the moment the fingers take it. Made in the string's units, along +Z. */
function nockedArrow(length: number): T.Mesh {
  const parts: T.BufferGeometry[] = [];
  const add = (g: T.BufferGeometry, color: number) => {
    const c = new T.Color(color);
    const n = g.getAttribute('position').count;
    g.deleteAttribute('uv');
    g.setAttribute('color', new T.Float32BufferAttribute(Array.from({ length: n }, () => [c.r, c.g, c.b]).flat(), 3));
    parts.push(g);
  };
  const r = length * 0.014;
  add(new T.CylinderGeometry(r, r, length, 5).rotateX(Math.PI / 2).translate(0, 0, length / 2), 0x9b6737);
  add(new T.ConeGeometry(r * 3, length * 0.1, 4).rotateX(Math.PI / 2).translate(0, 0, length * 1.04), silver);
  for (const turn of [0, Math.PI / 2]) add(new T.BoxGeometry(r * 7, r * 0.6, length * 0.16).rotateZ(turn).translate(0, 0, length * 0.12), cream);
  const arrow = new T.Mesh(mergeGeometries(parts), paintMaterial());
  arrow.name = 'nocked';
  arrow.visible = false;
  return arrow;
}

/**
 * Lets the fingers pull the bow's string. The string is a tube with three rings: only the middle
 * one moves, so both ends stay on the bow's tips. Returns a function to call every frame with the
 * time into the shot (null: no shot).
 */
export function bindBowstring(string: T.Mesh, model: T.Object3D): (t: number | null) => void {
  const position = string.geometry.getAttribute('position');
  const rest = stringRest(string);
  const ring: { index: number; offset: T.Vector3 }[] = [];
  for (let i = 0; i < position.count; i++) {
    const offset = new T.Vector3().fromBufferAttribute(position, i).sub(rest);
    if (Math.abs(offset.y) < 0.001) ring.push({ index: i, offset });
  }
  string.getObjectByName('nocked')?.removeFromParent();
  const arrow = nockedArrow(1.55);
  string.add(arrow);
  const target = new T.Vector3();
  // The bow's grip is the origin of the weapon, which the string mesh is offset from.
  const grip = string.position.clone().negate();
  let bent = false;
  return (t) => {
    const grab = t === null ? 0 : gripAt(t);
    if (!grab && !bent) return;
    target.copy(rest);
    if (grab) target.lerp(string.worldToLocal(fingertips(model)), grab);
    for (const { index, offset } of ring) position.setXYZ(index, target.x + offset.x, target.y + offset.y, target.z + offset.z);
    position.needsUpdate = true;
    bent = grab > 0;
    arrow.visible = grab > 0 && t! >= SHOT.reach;
    if (arrow.visible) {
      arrow.position.copy(target);
      arrow.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), grip.clone().sub(target).normalize());
    }
  };
}

/** The middle of the string when nobody's pulling it (its own space). */
export function stringRest(string: T.Mesh): T.Vector3 {
  if (!string.userData.rest) {
    string.geometry.computeBoundingBox();
    string.userData.rest = string.geometry.boundingBox!.getCenter(new T.Vector3());
    string.frustumCulled = false; // it's bent after its bounds are measured
  }
  return (string.userData.rest as T.Vector3).clone();
}
