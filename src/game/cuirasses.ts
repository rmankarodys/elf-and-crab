import * as THREE from 'three';

/**
 * Armour, drawn once: gearModels.ts lays it on the ground, player/wornGear.ts puts it on the Elf. Measures are
 * millimetres in his joints' rest space (no joint is turned at rest). Each plate is two halves, one in the light and one
 * in shade, over a slightly larger one in the colour of its rim: that is how the pictures draw metal.
 */

type P = [x: number, y: number, z: number];
/** Height, half width, half depth, and where its middle is (z, x); the sides lifted by `flare`. */
type Ring = [y: number, w: number, d: number, z?: number, x?: number, flare?: number];

/** What a joint's armour is cut with: the Elf's own tailor, or the one for the ground (below). */
export interface Cutter {
  shape(color: number, rows: Ring[], line?: number, segments?: number): void;
  panel(color: number, points: P[], depth?: number, line?: number): void;
  sheet(color: number, rows: P[][], out: P, depth?: number, line?: number): void;
}

export interface Cuirass {
  /** The cloth worn under it, and the leggings. */
  cloth: number;
  hose: number;
  sleeves?: number;
  body(chest: Cutter, waist: Cutter): void;
  /** `s`: -1 right, 1 left. */
  shoulder?(sleeve: Cutter, s: number): void;
  hips?(front: Cutter, side: Cutter, s: number): void;
}

const mix = new THREE.Color();
const lit = (c: number) => mix.set(c).multiplyScalar(1.1).getHex();
const shaded = (c: number) => mix.set(c).multiplyScalar(0.66).getHex();

// ── The body under it ───────────────────────────────────────────────────────────────────────────

const CHEST: Ring[] = [[-221, 168, 134], [-105, 188, 142], [59, 247, 166], [152, 262, 146], [205, 186, 112], [216, 118, 86, -8]];
const WAIST: Ring[] = [[-165, 200, 152], [-68, 164, 126], [61, 171, 134], [142, 183, 131]];

function ringAt(rows: Ring[], y: number): [w: number, d: number, z: number] {
  const i = Math.max(1, rows.findIndex((r, k) => k > 0 && r[0] >= y));
  const [a, b] = [rows[i - 1], rows[i]];
  const k = THREE.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  const mid = (p: number, q: number) => p + (q - p) * k;
  return [mid(a[1], b[1]), mid(a[2], b[2]), mid(a[3] ?? 0, b[3] ?? 0)];
}

/** A row of a plate: height, how far round to each side (rad), and how much lower its middle hangs. */
type Row = [y: number, half: number, dip?: number];

/** A plate over the front, ridged down the middle. Rows go upwards. */
function plate(t: Cutter, on: Ring[], color: number, rows: Row[], { rim, edge = 13, lift = 8, line = 4 }: { rim?: number; edge?: number; lift?: number; line?: number } = {}): void {
  const lay = (c: number, table: Row[], up: number, ink: number) => {
    for (const s of [-1, 1]) {
      const sheet = table.map(([y, half, dip = 0]) =>
        [0, 0.33, 0.66, 1].map((u): P => {
          const a = half * u;
          const at = y - dip * (1 - u);
          const [w, d, z] = ringAt(on, at);
          return [s * Math.sin(a) * (w + up), at, z + Math.cos(a) * (d + up) + 20 * Math.max(0, 1 - a / 0.8)];
        }),
      );
      t.sheet(s < 0 ? lit(c) : shaded(c), sheet, [0, 0, 1], 12, ink);
    }
  };
  if (rim === undefined) return lay(color, rows, lift, line);
  lay(rim, rows, lift, line);
  const last = rows.length - 1;
  lay(color, rows.map(([y, half, dip], i) => [y + (i === 0 ? edge : i === last ? -edge : 0), half - edge / 190, dip]), lift + 7, 0);
}

/** A flat plate with a rim: its outline, and the same drawn in towards its middle. */
function rimmed(t: Cutter, color: number, rim: number, points: P[], inset = 0.74, line = 4): void {
  t.panel(rim, points, 14, line);
  const mid = [0, 1, 2].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length);
  t.panel(color, points.map((p): P => [mid[0] + (p[0] - mid[0]) * inset, mid[1] + (p[1] - mid[1]) * inset, mid[2] + (p[2] - mid[2]) * inset + 8]), 8, 0);
}

const buckle = (t: Cutter, [x, y, z]: P, r: number, color: number) => {
  t.panel(color, [[x - r, y - r, z], [x + r, y - r, z], [x + r, y + r, z], [x - r, y + r, z]], 10, 3);
  t.panel(0x3b2418, [[x - r * 0.5, y - r * 0.5, z + 3], [x + r * 0.5, y - r * 0.5, z + 3], [x + r * 0.5, y + r * 0.5, z + 3], [x - r * 0.5, y + r * 0.5, z + 3]], 6, 0);
};
const stud = (t: Cutter, on: Ring[], y: number, a: number, color: number, r = 9) => {
  const [w, d, z] = ringAt(on, y);
  const [x, front] = [Math.sin(a) * (w + 20), z + Math.cos(a) * (d + 20) + 20 * Math.max(0, 1 - Math.abs(a) / 0.8) + 3];
  t.panel(color, [[x - r, y, front], [x, y - r, front], [x + r, y, front], [x, y + r, front]], 10, 0);
};
const belt = (waist: Cutter, leather: number, metal: number) => {
  waist.shape(leather, [[-92, 186, 150], [-42, 180, 146]], 4);
  buckle(waist, [0, -67, 164], 34, metal);
};
/** A strap over each shoulder, buckled in front: up the breast, `up` off the body (over whatever plates are there), over the top and in behind. */
const braces = (chest: Cutter, leather: number, metal: number, up: number, sides: readonly number[] = [-1, 1]) => {
  const front = (x: number, y: number) => {
    const [w, d, z] = ringAt(CHEST, y);
    const a = Math.asin(Math.min(1, x / (w + up)));
    return z + Math.cos(a) * (d + up) + 20 * Math.max(0, 1 - a / 0.8);
  };
  for (const s of sides) {
    const breast = ([[60, 104], [100, 108], [140, 114], [178, 122]] as const).map(([y, x]): P[] => [x, x + 44].map((at): P => [s * at, y, front(at, y)]));
    const over = ([[214, 206, 88], [238, 222, 45], [242, 226, 0], [232, 218, -45], [180, 176, -72]] as const).map(([y0, y1, z]): P[] => [[s * 128, y0, z], [s * 172, y1, z]]);
    chest.sheet(leather, [...breast, ...over], [0, 0.6, 0.8], 14, 3);
    buckle(chest, [s * 129, 96, front(129, 96) + 9], 25, metal);
  }
};
const neck = (chest: Cutter, color: number, rim: number, high: boolean) => {
  const top = high ? 264 : 226;
  chest.shape(0x1d151a, [[top - 4, 92, 70, -10], [top + 3, 90, 68, -10]], 0);
  if (!high) return chest.shape(rim, [[196, 150, 110, -6], [226, 108, 86, -10]], 4);
  chest.shape(color, [[196, 148, 110, -6], [258, 108, 88, -10]], 4);
  chest.shape(rim, [[248, 113, 92, -10], [264, 110, 90, -10]], 3);
};
/** The back and sides: one shell, or bands lapping over each other. */
function shell(t: Cutter, on: Ring[], colors: readonly number[], size = 62): void {
  if (colors.length === 1) return t.shape(colors[0], on);
  const [bottom, top] = [on[0][0], on[on.length - 1][0]];
  const n = Math.round((top - bottom) / size);
  for (let i = 0; i < n; i++) {
    const [y0, y1] = [bottom + ((top - bottom) * i) / n, bottom + ((top - bottom) * (i + 1)) / n];
    const [w0, d0, z0] = ringAt(on, y0);
    const [w1, d1, z1] = ringAt(on, y1);
    t.shape(colors[i % colors.length], [[y0, w0 + 9, d0 + 9, z0], [y1, w1, d1, z1]], 3);
  }
}

const BREAST: Row[] = [[-52, 1.12, 40], [50, 1.26, 10], [130, 1.2], [194, 0.74, 16]];
const BELLY_C: Row[] = [[-215, 1.15, 0], [-110, 1.15, 0], [-20, 1.2, 40]];
const BELLY_W: Row[] = [[-160, 1.2, 62], [-68, 1.15, 0], [60, 1.15, 0], [130, 1.15, 0]];
/** Breastplate and belly in one metal. */
const plain = (chest: Cutter, waist: Cutter, metal: number, rim: number, back = metal) => {
  shell(chest, CHEST, [back]);
  shell(waist, WAIST, [back]);
  plate(waist, WAIST, metal, BELLY_W);
  plate(chest, CHEST, metal, BELLY_C, { line: 0 });
  plate(chest, CHEST, metal, BREAST, { rim, edge: 9, lift: 14 });
};
/** Bands across the belly, each pointing down in the middle and lapping over the next. */
const lames = (chest: Cutter, waist: Cutter, colors: readonly number[], rim: number | undefined, dip = 34) => {
  for (const [i, y] of [-128, -72, -16, 40, 96].entries()) plate(waist, WAIST, colors[i % colors.length], [[y, 1.25, dip], [y + 63, 1.25, dip]], { rim, edge: 12, lift: 16 + i, line: 3 });
  for (const [i, y] of [-116, -58].entries()) plate(chest, CHEST, colors[(i + 1) % colors.length], [[y, 1.22, dip], [y + 65, 1.25, dip]], { rim, edge: 12, lift: 20 + i, line: 3 });
};

/** Plates over each other down the arm, the top one biggest. */
const pauldron = (sleeve: Cutter, s: number, colors: readonly number[], rim: number, big = 0) => {
  for (let i = colors.length - 1; i >= 0; i--) {
    const [x, y] = [(8 + i * 17) * s, -i * 50];
    const [w, d] = [136 + big - i * 8, 126 + big - i * 6];
    sleeve.shape(rim, [[y - 52, w + 3, d + 3, 0, x + 13 * s, 30], [y - 32, w + 1, d + 1, 0, x + 9 * s, 24]], 5, 10);
    sleeve.shape(colors[i], [[y - 34, w, d, 0, x + 10 * s, 24], [y + 26, w - 10, d - 8, 0, x], [y + 78, 82, 84, 0, x - 24 * s], [y + 98, 32, 40, 0, x - 34 * s]], 5, 10);
  }
};
const capSleeve = (sleeve: Cutter, s: number, cloth: number) =>
  sleeve.shape(cloth, [[-46, 110, 106, 0, 14 * s, 30], [14, 108, 102, 0, 6 * s, 12], [62, 76, 86, 0, -28 * s], [84, 38, 54, 0, -42 * s]], 5);

/** Plates hanging at the hips: one in front of each thigh, `rows` lapping, and one at the side. */
const tassets = (front: Cutter, side: Cutter, s: number, color: number, rim: number, rows = 2) => {
  const [top, tall] = [34, 200 / rows];
  for (let i = rows - 1; i >= 0; i--) {
    const [y0, y1] = [top - i * tall, top - (i + 1) * tall - 24];
    const z = (y: number) => 78 - y * 0.24 + (rows - i) * 5;
    const wide = (y: number) => 164 - (y - 34) * 0.16;
    rimmed(front, i % 2 ? shaded(color) : s < 0 ? lit(color) : color, rim, [[s * 26, y0, z(y0) + 18], [s * wide(y0), y0, z(y0) - 16], [s * wide(y1), y1 + 26, z(y1) - 14], [s * 104, y1 - 12, z(y1) + 6], [s * 30, y1 + 18, z(y1) + 18]], 0.8);
  }
  side.shape(color, [[-128, 32, 102, -5, 56 * s, 8], [36, 36, 98, 0, 0]], 5, 8);
  side.shape(rim, [[-142, 34, 106, -5, 60 * s, 8], [-120, 34, 104, -5, 55 * s, 8]], 3, 8);
  if (rows > 1) side.shape(rim, [[-48, 38, 104, -2, 26 * s, 8], [-32, 38, 103, -2, 22 * s, 8]], 3, 8);
};
/** A strip of cloth or plate down the middle, to a point. */
const tabard = (front: Cutter, color: number, rim: number, half = 46) => rimmed(front, color, rim, [[-half, 38, 104], [half, 38, 104], [half + 10, -190, 152], [0, -238, 164], [-half - 10, -190, 152]], 0.8);

/** Little plates in rows round the front, `n` to a row, each lapping over the row below. `diamond`: whole lozenges, side by side. */
const scales = (t: Cutter, on: Ring[], from: readonly number[], n: number, tall: number, color: (row: number, i: number) => number, diamond = false) => {
  for (const [r, y] of from.entries())
    for (let i = 0; i < n; i++) {
      const wide = 1.2 / n;
      const a = (i - (n - 1) / 2 + (r % 2 ? 0.25 : -0.25)) * wide * 2;
      const up = 12 + (diamond ? 0 : r * 2);
      const point = (h: number, b: number): P => {
        const [x, d, z] = ringAt(on, h);
        return [Math.sin(b) * (x + up), h, z + Math.cos(b) * (d + up) + 20 * Math.max(0, 1 - Math.abs(b) / 0.8)];
      };
      const rows = diamond ? [[y, 0.02], [y + tall / 2, wide], [y + tall, 0.02]] : [[y - 16, 0.03], [y + 12, wide * 0.94], [y + tall, wide * 0.94]];
      t.sheet(color(r, i), rows.map(([h, w]) => [a - w, a, a + w].map((b) => point(h, b))), [Math.sin(a), 0, Math.cos(a)], 12, 3);
    }
};

// ── The ten of the picture ──────────────────────────────────────────────────────────────────────

const STEEL = 0xaeb9ca, IRON = 0x6d778a, SILVER = 0xd6dde8, LEATHER = 0x6e3f22, GOLD = 0xe6a62e;
const BRONZE = 0xc9832f, DARK_BRONZE = 0x8d541b, CHARCOAL = 0x4e525c, CRIMSON = 0x8a1f2d, IVORY = 0xeadfc8, NAVY = 0x2a4a94;
const COPPER = 0xc9622b, DARK_COPPER = 0x8a3d18, GREEN = 0x2f6340, DARK_GREEN = 0x1f4630, PLUM = 0x672748, BLUE = 0x2459c0, BLACK = 0x34323b;

// The Hunter's set: the Elf's own clothes, as fine ones.
const FOREST = 0x1f4d33, PINE = 0x2b6644, SAGE = 0x4a8462, CREAM = 0xe6dabd;
const breast = (x: number, y: number, up: number): P => {
  const [w, d, z] = ringAt(CHEST, y);
  const a = Math.asin(Math.max(-1, Math.min(1, x / (w + up))));
  return [x, y, z + Math.cos(a) * (d + up) + 20 * Math.max(0, 1 - Math.abs(a) / 0.8)];
};
const HUNTER: Cuirass = {
  cloth: CREAM, hose: 0x474d29, sleeves: CREAM,
  body: (c, w) => {
    shell(c, CHEST, [FOREST]);
    shell(w, WAIST, [FOREST]);
    plate(w, WAIST, PINE, BELLY_W);
    plate(c, CHEST, PINE, BELLY_C, { line: 0 });
    plate(c, CHEST, PINE, BREAST, { lift: 12 });
    // The shirt in the opening, laced; the lapels piped with gold.
    const ys = [28, 70, 112, 154, 196], half = (y: number) => 6 + ((y - 28) / 168) * 74;
    c.sheet(CREAM, ys.map((y) => [-1, -0.5, 0, 0.5, 1].map((u) => breast(u * half(y), y, 17))), [0, 0, 1], 10, 0);
    for (const y of [70, 104, 138]) for (const t of [-1, 1]) { const h = half(y) * 0.72; c.panel(LEATHER, [breast(-h * t, y - 4, 26), breast(h * t, y + 20, 26), breast(h * t, y + 28, 26), breast(-h * t, y + 4, 26)], 6, 0); }
    for (const s of [-1, 1]) {
      const lapel = (a: number, b: number, up: number, color: number, line: number) => c.sheet(color, ys.map((y, i) => [a, (a + b) / 2, b].map((d) => breast(s * (half(y) + d * (0.5 + i * 0.16)), y, up))), [0, 0, 1], 10, line);
      lapel(-8, 56, 25, GOLD, 3);
      lapel(2, 46, 31, SAGE, 0);
      // A leaf stitched under each.
      rimmed(c, SAGE, GOLD, [breast(s * 116, 78, 24), breast(s * 146, 26, 24), breast(s * 122, -40, 24), breast(s * 94, 22, 24)], 0.7, 2);
    }
    // The strap of the quiver, and its buckle.
    const along = [0, 0.16, 0.32, 0.48, 0.64, 0.8, 1].map((t) => [-150 + t * 316, 196 - t * 392] as const);
    c.sheet(LEATHER, along.map(([x, y]) => [breast(x - 20, y - 17, 40), breast(x + 20, y + 17, 40)]).reverse(), [0, 0, 1], 12, 3);
    const [bx, by, bz] = breast(-14, 28, 50);
    const turned = (r: number, z: number) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]): P => [bx + (p * 0.63 + q * 0.77) * r, by + (q * 0.63 - p * 0.77) * r, bz + z]);
    c.panel(SILVER, turned(34, 4), 14, 3);
    c.panel(0x3b2418, turned(19, 8), 8, 0);
    neck(c, FOREST, GOLD, true);
    belt(w, LEATHER, SILVER);
  },
  shoulder: (t, s) => pauldron(t, s, [PINE, FOREST, PINE], GOLD, -4),
  hips: (f, side, s) => {
    if (s < 0) f.panel(CREAM, [[-150, 34, 62], [150, 34, 62], [196, -150, 92], [0, -215, 118], [-196, -150, 92]], 12, 4);
    rimmed(f, s < 0 ? SAGE : 0x3d7354, GOLD, [[s * 12, 38, 96], [s * 166, 38, 66], [s * 206, -128, 112], [s * 84, -262, 142]], 0.84);
    side.shape(PINE, [[-150, 32, 102, -5, 60 * s, 8], [36, 36, 98, 0, 0]], 5, 8);
    side.shape(GOLD, [[-162, 34, 105, -5, 64 * s, 8], [-146, 34, 104, -5, 59 * s, 8]], 3, 8);
  },
};

export const CUIRASSES: Cuirass[] = [
  { cloth: 0x26593b, hose: 0x474d29, body: (c, w) => (plain(c, w, STEEL, SILVER, IRON), neck(c, STEEL, IRON, false), braces(c, LEATHER, GOLD, 26)) },
  {
    cloth: 0x6b3f26, hose: 0x4a3524,
    body: (c, w) => {
      plain(c, w, BRONZE, DARK_BRONZE);
      neck(c, BRONZE, DARK_BRONZE, false);
      // Strapped at the sides.
      for (const s of [-1, 1]) for (const y of [70, 10]) {
        w.panel(LEATHER, [[s * 118, y - 16, 128], [s * 186, y - 10, 66], [s * 186, y + 20, 66], [s * 118, y + 14, 128]], 16, 3);
        buckle(w, [s * 126, y, 136], 19, GOLD);
      }
    },
  },
  {
    cloth: CRIMSON, hose: 0x3a2a30, sleeves: CRIMSON,
    body: (c, w) => {
      shell(c, CHEST, [CRIMSON]);
      shell(w, WAIST, [CRIMSON]);
      plate(w, WAIST, CHARCOAL, [[-160, 0.8, 20], [-68, 0.72], [130, 0.8]]);
      plate(c, CHEST, CHARCOAL, [[-215, 0.8], [-100, 0.84], [10, 0.95, 40]], { line: 0 });
      plate(c, CHEST, CHARCOAL, [[-20, 0.95, 40], [70, 1.02, 10], [140, 0.9], [198, 0.72, 20]], { rim: 0x7b818d, edge: 8, lift: 14 });
      neck(c, CRIMSON, 0x6a1722, true);
      belt(w, LEATHER, GOLD);
    },
  },
  {
    cloth: 0xc9b98f, hose: 0x7a6a4c,
    body: (c, w) => {
      shell(c, CHEST, [IVORY]);
      shell(w, WAIST, [IVORY]);
      plate(w, WAIST, IVORY, BELLY_W, { rim: GOLD, edge: 12 });
      plate(c, CHEST, IVORY, [[-215, 1.12], [-105, 1.15], [50, 1.26, 6], [130, 1.2], [198, 0.74, 34]], { rim: GOLD, edge: 13 });
      // Gold seams, and a long four-pointed star between them.
      plate(c, CHEST, IVORY, [[-215, 0.5], [-60, 0.62], [70, 0.9, -20], [120, 0.98, -40]], { rim: GOLD, edge: 10, lift: 17, line: 0 });
      plate(w, WAIST, IVORY, [[-140, 0.72], [-60, 0.52], [130, 0.48]], { rim: GOLD, edge: 10, lift: 17, line: 0 });
      for (const s of [-1, 1]) c.panel(s < 0 ? 0xffc64a : 0xc98a1e, [[0, 104, 204], [s * 28, 16, 208], [0, -190, 194]], 10, 0);
      neck(c, IVORY, GOLD, true);
    },
  },
  {
    cloth: 0x27407c, hose: 0x2a3350,
    body: (c, w) => {
      shell(c, CHEST, [NAVY, STEEL]);
      shell(w, WAIST, [STEEL, NAVY]);
      for (const [i, y] of [-150, -84, -18, 48].entries()) plate(w, WAIST, i % 2 ? NAVY : STEEL, [[y, 1.3, 22], [y + 70, 1.3, 22]], { lift: 22 + i });
      for (const [i, y] of [-122, -56, 10, 76].entries()) plate(c, CHEST, i % 2 ? NAVY : STEEL, [[y, 1.3, 22], [y + 70, 1.3, 22]], { lift: 24 + i });
      plate(c, CHEST, STEEL, [[140, 1.1, 14], [198, 0.72, 10]], { lift: 30 });
      for (const s of [-1, 1]) for (const y of [-84, 48]) stud(c, CHEST, y, s * 1.0, SILVER);
      neck(c, STEEL, SILVER, true);
    },
    shoulder: (t, s) => pauldron(t, s, [STEEL, NAVY], SILVER),
  },
  {
    // One great shoulder, on the bow's side; a strap on the other.
    cloth: 0x7a3a1c, hose: 0x5a3322,
    body: (c, w) => {
      shell(c, CHEST, [COPPER, DARK_COPPER]);
      shell(w, WAIST, [COPPER, DARK_COPPER]);
      lames(c, w, [COPPER], 0xe58a4c, 18);
      plate(c, CHEST, COPPER, [[-10, 1.2, 40], [70, 1.26, 10], [130, 1.2], [194, 0.74, 14]], { rim: 0xe58a4c, edge: 9, lift: 22 });
      neck(c, COPPER, DARK_COPPER, true);
      braces(c, LEATHER, GOLD, 34, [1]);
      belt(w, LEATHER, GOLD);
    },
    shoulder: (t, s) => (s < 0 ? pauldron(t, s, [COPPER, COPPER, COPPER, COPPER], 0xe58a4c, 12) : capSleeve(t, s, 0x7a3a1c)),
    hips: (f, side, s) => tassets(f, side, s, COPPER, 0xe58a4c, 3),
  },
  {
    // Small riveted plates on leather.
    cloth: 0x2c6238, hose: 0x474d29,
    body: (c, w) => {
      shell(c, CHEST, [DARK_GREEN]);
      shell(w, WAIST, [DARK_GREEN]);
      const rows = (t: Cutter, on: Ring[], from: number[]) => {
        for (const y of from)
          for (const [k, a] of [-0.96, -0.32, 0.32, 0.96].entries()) {
            const point = (h: number, b: number): P => {
              const [x, d, z] = ringAt(on, h);
              return [Math.sin(b) * (x + 12), h, z + Math.cos(b) * (d + 12) + 20 * Math.max(0, 1 - Math.abs(b) / 0.8)];
            };
            t.sheet(k < 2 ? lit(GREEN) : k === 2 ? GREEN : shaded(GREEN), [y + 4, y + 62].map((h) => [a - 0.29, a, a + 0.29].map((b) => point(h, b))), [0, 0, 1], 12, 3);
            for (const b of [-0.18, 0.18]) stud(t, on, y + 48, a + b, 0xc99a4a, 7);
          }
      };
      rows(w, WAIST, [-34, 32]);
      rows(c, CHEST, [-120, -54, 12, 78]);
      plate(c, CHEST, GREEN, [[142, 1.1], [198, 0.72, 10]]);
      neck(c, GREEN, GOLD, true);
      braces(c, LEATHER, GOLD, 20);
      belt(w, LEATHER, GOLD);
    },
    hips: (f, side, s) => {
      for (const [i, x] of [24, 74, 124].entries()) {
        f.panel(i % 2 ? DARK_GREEN : GREEN, [[s * (x - 22), 32, 92 - i * 14], [s * (x + 24), 32, 82 - i * 14], [s * (x * 1.28 + 30), -150, 142 - i * 16], [s * (x * 1.28 - 24), -156, 150 - i * 14]], 12, 4);
        f.panel(0xc99a4a, [[s * (x * 1.24 - 5), -128, 152 - i * 15], [s * (x * 1.24 + 3), -136, 152 - i * 15], [s * (x * 1.24 + 11), -128, 152 - i * 15], [s * (x * 1.24 + 3), -120, 152 - i * 15]], 8, 0);
      }
      side.shape(GREEN, [[-128, 32, 102, -5, 56 * s, 8], [36, 36, 98, 0, 0]], 5, 8);
    },
  },
  {
    cloth: PLUM, hose: 0x3d2436,
    body: (c, w) => {
      shell(c, CHEST, [PLUM]);
      shell(w, WAIST, [PLUM]);
      plate(w, WAIST, PLUM, BELLY_W, { rim: STEEL, edge: 14 });
      plate(c, CHEST, PLUM, [[-215, 1.12], [-105, 1.15], [30, 1.25]], { line: 0 });
      plate(w, WAIST, STEEL, [[-20, 0.3, 40], [50, 0.52, 0], [130, 0.52, 0]], { rim: SILVER, edge: 9, lift: 18 });
      plate(c, CHEST, STEEL, [[-150, 0.5, 0], [-50, 0.56, 0], [-10, 0.34, -26]], { rim: SILVER, edge: 9, lift: 18, line: 0 });
      plate(c, CHEST, STEEL, [[44, 0.95, 44], [120, 1.2, 14], [194, 0.76, 12]], { rim: SILVER, edge: 10, lift: 16 });
      neck(c, PLUM, STEEL, true);
    },
    shoulder: (t, s) => pauldron(t, s, [PLUM, PLUM, PLUM], STEEL),
    hips: (f, side, s) => {
      tassets(f, side, s, PLUM, STEEL, 2);
      if (s > 0) tabard(f, PLUM, STEEL);
    },
  },
  {
    cloth: BLUE, hose: 0x2a3a66,
    body: (c, w) => {
      shell(c, CHEST, [STEEL, 0x98a4b8]);
      shell(w, WAIST, [STEEL, 0x98a4b8]);
      lames(c, w, [STEEL], SILVER, 30);
      plate(c, CHEST, STEEL, [[-10, 1.18, 44], [70, 1.26, 10], [130, 1.2], [194, 0.74, 12]], { rim: SILVER, edge: 9, lift: 22 });
      plate(c, CHEST, BLUE, [[-6, 0.2, 14], [70, 0.2], [150, 0.18]], { rim: SILVER, edge: 9, lift: 34, line: 2 });
      neck(c, STEEL, SILVER, true);
      belt(w, LEATHER, GOLD);
    },
    shoulder: (t, s) => pauldron(t, s, [STEEL, STEEL, STEEL], SILVER, 6),
    hips: (f, side, s) => {
      tassets(f, side, s, STEEL, SILVER, 3);
      if (s > 0) tabard(f, BLUE, SILVER, 50);
    },
  },
  {
    cloth: 0x2a2731, hose: 0x26232c,
    body: (c, w) => {
      shell(c, CHEST, [BLACK, 0x44414d]);
      shell(w, WAIST, [BLACK, 0x44414d]);
      lames(c, w, [BLACK], GOLD, 40);
      plate(c, CHEST, BLACK, [[-10, 1.18, 50], [70, 1.26, 10], [130, 1.2], [194, 0.74, 12]], { rim: GOLD, edge: 13, lift: 22 });
      // A gold chevron across the breast.
      plate(c, CHEST, GOLD, [[92, 0.95, 66], [122, 1.0, 62]], { lift: 34, line: 0 });
      neck(c, BLACK, GOLD, true);
      belt(w, LEATHER, GOLD);
    },
    shoulder: (t, s) => pauldron(t, s, [BLACK, BLACK, BLACK], GOLD, 8),
    hips: (f, side, s) => {
      tassets(f, side, s, BLACK, GOLD, 3);
      if (s > 0) tabard(f, BLACK, GOLD);
    },
  },
  // One of a kind: no set goes with these.
  {
    // Dragonscale.
    cloth: 0x7a1f1a, hose: 0x3a2320,
    body: (c, w) => {
      const color = (r: number, i: number) => [0xb8342a, 0x9c2622, 0xcf5030][(r + i * 2) % 3];
      shell(c, CHEST, [0x7a1f1a]);
      shell(w, WAIST, [0x7a1f1a]);
      scales(w, WAIST, [-150, -98, -46, 6, 58], 6, 66, color);
      scales(c, CHEST, [-150, -98, -46, 6, 58, 110], 6, 66, color);
      neck(c, 0x9c2622, GOLD, true);
      belt(w, 0x3b2418, GOLD);
    },
    shoulder: (t, s) => pauldron(t, s, [0xb8342a, 0x9c2622, 0xb8342a], GOLD),
    hips: (f, side, s) => tassets(f, side, s, 0x9c2622, GOLD, 2),
  },
  {
    // Slabs of bark, mossy, with leaves on the shoulders.
    cloth: 0x4f6a30, hose: 0x4a3a26,
    body: (c, w) => {
      shell(c, CHEST, [0x5a3b22]);
      shell(w, WAIST, [0x5a3b22]);
      const slabs = (t: Cutter, on: Ring[], y0: number, y1: number) => {
        for (const [i, a] of [-1.0, -0.5, 0, 0.5, 1.0].entries()) {
          const [low, high] = [y0 + (i % 2) * 22, y1 - ((i + 1) % 2) * 16];
          const rows = [low, (low + high) / 2, high].map((h, j) => [-0.23, 0, 0.2 + j * 0.02].map((b): P => {
            const [x, d, z] = ringAt(on, h);
            const up = b ? 10 : 22;
            return [Math.sin(a + b) * (x + up), h, z + Math.cos(a + b) * (d + up)];
          }));
          t.sheet([0x8a5f38, 0x6f4a2a, 0x9a6d42][i % 3], rows, [Math.sin(a), 0, Math.cos(a)], 14, 4);
        }
      };
      slabs(w, WAIST, -160, 138);
      slabs(c, CHEST, -205, 178);
      for (const [y, a] of [[-120, 0.3], [-90, 0.36], [40, -0.7], [66, -0.62], [120, 0.42]]) stud(c, CHEST, y, a, 0x6c9a3a, 17);
      neck(c, 0x4c8a38, 0x35682d, false);
      belt(w, 0x4c8a38, 0xd8c19a);
    },
    shoulder: (t, s) => pauldron(t, s, [0x5fa23e, 0x3f7a35], 0x2c5a28),
  },
  {
    // Somebody's ribs over a dark shirt.
    cloth: 0x37323f, hose: 0x2c2833,
    body: (c, w) => {
      const [bone, old] = [0xe6dabd, 0xa89873];
      shell(c, CHEST, [0x37323f]);
      shell(w, WAIST, [0x37323f]);
      for (const [i, y] of [-190, -122, -54, 14, 82].entries()) plate(c, CHEST, bone, [[y, 1.2, -30], [y + 34, 1.2 + i * 0.01, -30]], { lift: 15, rim: old, edge: 6 });
      for (const y of [-104, -28, 48]) plate(w, WAIST, bone, [[y, 0.24, 14], [y + 48, 0.3, -6]], { lift: 14, rim: old, edge: 6 });
      c.panel(old, [[-26, 190, 172], [26, 190, 172], [22, -80, 212], [0, -130, 208], [-22, -80, 212]], 14, 4);
      c.panel(bone, [[-17, 182, 181], [17, 182, 181], [14, -76, 221], [0, -112, 217], [-14, -76, 221]], 8, 0);
      neck(c, 0x37323f, old, true);
      belt(w, 0x4a2f22, bone);
    },
    shoulder: (t, s) => pauldron(t, s, [0xe6dabd], 0xa89873, 6),
  },
  {
    // Lozenges in every colour, and a ruff.
    cloth: 0xc2303a, hose: 0x2f4a86, sleeves: 0xe0a92a,
    body: (c, w) => {
      const color = (r: number, i: number) => [0xc2303a, 0x2a7f86, 0x6a3a92, 0x3f8a3f][(r + i) % 4];
      shell(c, CHEST, [0xe0a92a]);
      shell(w, WAIST, [0xe0a92a]);
      scales(w, WAIST, [-165, -100, -35, 30], 4, 130, color, true);
      scales(c, CHEST, [-215, -150, -85, -20, 45], 4, 130, color, true);
      for (const y of [-120, -40, 40, 120]) stud(c, CHEST, y, 0, 0xf6e7b0, 13);
      neck(c, 0xf3ead6, 0xffffff, true);
      c.shape(0xf3ead6, [[204, 176, 134, -4, 0, 10], [236, 128, 100, -8]], 4);
      belt(w, 0x3b2418, GOLD);
    },
  },
  HUNTER,
];

export { capSleeve };

// ── Cut for the ground ──────────────────────────────────────────────────────────────────────────

const geometry = (xyz: number[], idx: number[]) => {
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  geo.setIndex(idx);
  return geo;
};

/** A plate between its outer and its inner points (rows upwards, each row to the right, seen from outside), closed all round. */
export function slab(outer: readonly (readonly (readonly number[])[])[], inner: readonly (readonly (readonly number[])[])[]): THREE.BufferGeometry {
  const [rows, n] = [outer.length, outer[0].length];
  const xyz = [...outer, ...inner].flat(2) as number[];
  const at = (r: number, c: number, back: number) => (back * rows + r) * n + c;
  const idx: number[] = [];
  const quad = (a: number, b: number, c: number, d: number) => idx.push(a, b, c, a, c, d);
  for (let r = 0; r < rows - 1; r++)
    for (let c = 0; c < n - 1; c++) {
      quad(at(r, c, 0), at(r, c + 1, 0), at(r + 1, c + 1, 0), at(r + 1, c, 0));
      quad(at(r, c, 1), at(r + 1, c, 1), at(r + 1, c + 1, 1), at(r, c + 1, 1));
    }
  for (let c = 0; c < n - 1; c++) {
    quad(at(0, c, 1), at(0, c + 1, 1), at(0, c + 1, 0), at(0, c, 0));
    quad(at(rows - 1, c, 0), at(rows - 1, c + 1, 0), at(rows - 1, c + 1, 1), at(rows - 1, c, 1));
  }
  for (let r = 0; r < rows - 1; r++) {
    quad(at(r, 0, 1), at(r, 0, 0), at(r + 1, 0, 0), at(r + 1, 0, 1));
    quad(at(r, n - 1, 0), at(r, n - 1, 1), at(r + 1, n - 1, 1), at(r + 1, n - 1, 0));
  }
  const geo = geometry(xyz, idx);
  geo.userData.quads = true;
  return geo;
}

/** The same cuts for the ground, for a joint that rests at `at`; each finished piece goes to `put`. */
export function cutter(at: readonly [number, number, number], put: (geo: THREE.BufferGeometry, color: number, ink: boolean) => void): Cutter {
  const give = (geo: THREE.BufferGeometry, color: number, line: number) => put(geo.translate(...at), color, line > 0);
  return {
    shape(color, rows, line = 4, segments = 12) {
      const xyz: number[] = [];
      const idx: number[] = [];
      rows.forEach(([y, w, d, z = 0, x = 0, flare = 0], i) => {
        for (let j = 0; j < segments; j++) {
          const s = Math.sin((j * Math.PI * 2) / segments);
          xyz.push(x + w * s, y + flare * Math.abs(s), z + d * Math.cos((j * Math.PI * 2) / segments));
          const [a, b] = [(i - 1) * segments + j, (i - 1) * segments + ((j + 1) % segments)];
          if (i) idx.push(a, b, b + segments, a, b + segments, a + segments);
        }
      });
      const top = (rows.length - 1) * segments;
      for (let j = 1; j < segments - 1; j++) idx.push(0, j + 1, j);
      for (let j = 1; j < segments - 1; j++) idx.push(top, top + j, top + j + 1);
      give(geometry(xyz, idx), color, line);
    },
    panel(color, points, depth = 9, line = 3) {
      const path = points.map(([x, y]) => new THREE.Vector2(x, y));
      const pts = THREE.ShapeUtils.isClockWise(path) ? (path.reverse(), [...points].reverse()) : points;
      const n = pts.length;
      const idx: number[] = [];
      for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(path, [])) idx.push(a, b, c, a + n, c + n, b + n);
      for (let a = 0; a < n; a++) idx.push(a, a + n, ((a + 1) % n) + n, a, ((a + 1) % n) + n, (a + 1) % n);
      give(geometry([...pts.flat(), ...pts.flatMap(([x, y, z]) => [x, y, z - depth])], idx), color, line);
    },
    sheet(color, rows, out, depth = 10, line = 4) {
      const right = rows[0][0][0] <= rows[0][rows[0].length - 1][0] ? rows : rows.map((r) => [...r].reverse());
      give(slab(right, right.map((r) => r.map((p) => p.map((v, k) => v - out[k] * depth)))), color, line);
    },
  };
}
