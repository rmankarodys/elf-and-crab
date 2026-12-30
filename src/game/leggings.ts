import * as THREE from 'three';
import type { Cutter } from './cuirasses';

/**
 * Pants, one pair for each of the ten armours of a set (cuirasses.ts) and a few of their own, drawn once: gearModels.ts lays them on the ground,
 * player/archer.ts puts them on the Elf. Measures are millimetres in his joints' rest space, as the armour's.
 * On him the boots, the belt and the coat tails cover their ends, so what tells a pair apart is on the thigh and the knee.
 */

type P = [x: number, y: number, z: number];
/** Height, half width, half depth, and where its middle is (z, and x outwards). */
type Ring = readonly [y: number, w: number, d: number, z: number, x: number];

export interface Leggings {
  cloth: number;
  /** The waistband, and its buckle. */
  band: number;
  metal: number;
  /** How far (mm) the cloth stands off the thigh: at the top, in the middle and above the knee. */
  loose?: readonly [number, number, number];
  /** What's on the thigh and on the knee; `s`: -1 right, 1 left. */
  thigh?(leg: Cutter, s: number): void;
  knee?(shin: Cutter, s: number): void;
}

const mix = new THREE.Color();
const lit = (c: number) => mix.set(c).multiplyScalar(1.12).getHex();
const shaded = (c: number) => mix.set(c).multiplyScalar(0.7).getHex();

const THIGH: readonly Ring[] = [[-452, 48, 55, 28, 20], [-388, 68, 71, 28, 19], [-300, 72, 75, 23, 17], [-103, 100, 98, 7, 4], [34, 88, 91, 0, 0]];
const KNEE: readonly Ring[] = [[-420, 52, 55, -31, 10], [-190, 72, 74, -21, 7], [-97, 70, 72, -10, 3], [0, 70, 74, 0, 0], [49, 52, 62, 0, 0]];

function ringAt(rows: readonly Ring[], y: number): Ring {
  const i = Math.max(1, rows.findIndex((r, k) => k > 0 && r[0] >= y));
  const [a, b] = [rows[i - 1], rows[i]];
  const k = THREE.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  const mid = (j: number) => a[j] + (b[j] - a[j]) * k;
  return [y, mid(1), mid(2), mid(3), mid(4)];
}
/** On the leg at height `y`, `a` (rad) round from the front towards its outer side, `up` off it. */
const onLeg = (rows: readonly Ring[], s: number, y: number, a: number, up: number): P => {
  const [, w, d, z, x] = ringAt(rows, y);
  return [s * (x + Math.sin(a) * (w + up)), y, z + Math.cos(a) * (d + up)];
};
/** A piece lying on the leg: at each height, from one angle to another. Rows go upwards. */
const lay = (t: Cutter, on: readonly Ring[], s: number, color: number, rows: readonly (readonly [y: number, from: number, to: number])[], up: number, line = 3) => {
  const mid = (rows[0][1] + rows[0][2]) / 2;
  t.sheet(color, rows.map(([y, a, b]) => [0, 0.33, 0.67, 1].map((u) => onLeg(on, s, y, a + (b - a) * u, up))), [s * Math.sin(mid), 0, Math.cos(mid)], 12, line);
};
/** A plate over the front, half in the light and half in shade, over its rim; `dip`: how much lower its middle hangs. */
const guard = (t: Cutter, on: readonly Ring[], s: number, color: number, rim: number, rows: readonly (readonly [y: number, half: number, dip?: number])[], up = 14, edge = 12) => {
  const half = (c: number, table: typeof rows, off: number, line: number) => {
    for (const k of [-1, 1]) {
      const sheet = table.map(([y, wide, dip = 0]) =>
        [0, 0.5, 1].map((u): P => {
          const p = onLeg(on, s, y - dip * (1 - u), k * wide * u, off);
          return [p[0], p[1], p[2] + 12 * (1 - u)];
        }),
      );
      t.sheet(k * s < 0 ? lit(c) : shaded(c), sheet, [0, 0, 1], 12, line);
    }
  };
  const last = rows.length - 1;
  half(rim, rows, up, 4);
  half(color, rows.map(([y, wide, dip], i) => [y + (i === 0 ? edge : i === last ? -edge : 0), wide - edge / 80, dip]), up + 6, 0);
};
const ring = (t: Cutter, on: readonly Ring[], s: number, color: number, y0: number, y1: number, up: number, line = 3) =>
  t.shape(color, [y0, y1].map((y) => { const [, w, d, z, x] = ringAt(on, y); return [y, w + up, d + up, z, x * s]; }), line);
const stud = (t: Cutter, on: readonly Ring[], s: number, color: number, y: number, a: number, r = 9, up = 16) => {
  const [x, , z] = onLeg(on, s, y, a, up);
  t.panel(color, [[x - r, y, z], [x, y - r, z], [x + r, y, z], [x, y + r, z]], 10, 0);
};
const buckle = (t: Cutter, on: readonly Ring[], s: number, color: number, y: number, a: number, up = 22) => {
  const [x, , z] = onLeg(on, s, y, a, up);
  t.panel(color, [[x - 20, y - 20, z], [x + 20, y - 20, z], [x + 20, y + 20, z], [x - 20, y + 20, z]], 10, 2);
  t.panel(0x3b2418, [[x - 9, y - 9, z + 3], [x + 9, y - 9, z + 3], [x + 9, y + 9, z + 3], [x - 9, y + 9, z + 3]], 6, 0);
};
/** A cop over the knee; `point`: how far its lower end reaches down. */
const cop = (t: Cutter, s: number, color: number, rim: number, point = 20, up = 20) => guard(t, KNEE, s, color, rim, [[-62, 0.75, point], [-8, 1.25], [44, 0.95, -18]], up, 13);

const STEEL = 0xaeb9ca, SILVER = 0xd6dde8, LEATHER = 0x6e3f22, GOLD = 0xe6a62e, BRONZE = 0xc9832f, DARK_BRONZE = 0x8d541b;
const CHARCOAL = 0x4e525c, CRIMSON = 0x8a1f2d, IVORY = 0xeadfc8, NAVY = 0x2a4a94, COPPER = 0xc9622b, DARK_COPPER = 0x8a3d18;
const GREEN = 0x2f6340, PLUM = 0x672748, BLUE = 0x2459c0, BLACK = 0x34323b;

/** In the armours' order. */
/** The Hunter's set (cuirasses.ts). */
const HUNTER: Leggings = {
  cloth: 0x4a5230, band: LEATHER, metal: SILVER, loose: [2, 6, 2],
  thigh: (t, s) => {
    // Gold down the seam, and a hunter's strap with a small buckle.
    lay(t, THIGH, s, 0x353c22, [[-430, 1.0, 1.75], [-200, 1.0, 1.75], [20, 1.0, 1.75]], 9, 0);
    for (const a of [1.0, 1.7]) lay(t, THIGH, s, GOLD, [[-430, a, a + 0.07], [-200, a, a + 0.07], [20, a, a + 0.07]], 11, 0);
    ring(t, THIGH, s, LEATHER, -250, -214, 14);
    buckle(t, THIGH, s, GOLD, -232, 0.2);
  },
  knee: (t, s) => cop(t, s, 0x7a8456, 0x353c22, 30, 14),
};


/** Starting clothes (cuirasses.ts): cloth trousers with leather sewn on. */
const patch = (t: Cutter, s: number, color: number, y0: number, y1: number, a: number, b: number, up: number) => {
  lay(t, THIGH, s, color, [[y0, a, b], [y1, a, b]], up);
  for (const y of [y0 + 10, (y0 + y1) / 2, y1 - 10]) for (const e of [a + 0.08, b - 0.08]) stud(t, THIGH, s, 0xe0c08a, y, e, 5, up + 5);
};
const TRAIL_TROUSERS: Leggings = {
  cloth: 0x59603a, band: 0x6b4122, metal: BRONZE, loose: [2, 10, 6],
  thigh: (t, s) => {
    if (s > 0) patch(t, s, 0x9a6535, -330, -240, 0.05, 0.85, 17);
    ring(t, THIGH, s, 0x6b4122, -424, -396, 13);
  },
  knee: (t, s) => cop(t, s, 0x9a6535, 0x6b4122, 18, 12),
};
const SQUIRE_TROUSERS: Leggings = {
  cloth: 0x39424f, band: 0x4a2c1a, metal: STEEL, loose: [2, 10, 8],
  // Leather down the front of the thigh, as a rider has, on two straps.
  thigh: (t, s) => {
    guard(t, THIGH, s, 0x74482a, 0x4a2c1a, [[-385, 0.8, 24], [-240, 1.0], [-90, 0.95]], 12, 10);
    for (const y of [-330, -190]) { ring(t, THIGH, s, 0x4a2c1a, y, y + 26, 24); buckle(t, THIGH, s, STEEL, y + 13, 0.35, 36); }
  },
  knee: (t, s) => cop(t, s, 0x74482a, 0x4a2c1a, 26, 16),
};
const APPRENTICE_TROUSERS: Leggings = { cloth: 0x4a4550, band: 0x6b4122, metal: BRONZE, loose: [0, 2, 4] };
const HILLFOLK_TROUSERS: Leggings = {
  cloth: 0x54402f, band: 0x4a2c1a, metal: BRONZE, loose: [2, 14, 12],
  thigh: (t, s) => { if (s < 0) patch(t, s, 0x8a4e30, -300, -200, 0.1, 0.9, 21); },
  knee: (t, s) => cop(t, s, 0x8a4e30, 0x57301e, 18, 14),
};
const DROVER_TROUSERS: Leggings = {
  cloth: 0x4a3a2e, band: 0x6b4122, metal: BRONZE, loose: [2, 10, 8],
  // A strip of buckskin down the outside.
  thigh: (t, s) => { lay(t, THIGH, s, 0xb58a52, [[-430, 1.15, 1.6], [-200, 1.15, 1.6], [20, 1.15, 1.6]], 15, 3); for (let y = -390; y < 0; y += 65) stud(t, THIGH, s, 0x6e3a2a, y, 1.37, 8, 19); },
};
const BURROW_TROUSERS: Leggings = { cloth: 0x57504a, band: 0x4d2e1c, metal: STEEL, loose: [2, 10, 8], knee: (t, s) => cop(t, s, 0x7a4c2e, 0x4d2e1c, 14, 14) };
const TINKER_TROUSERS: Leggings = { cloth: 0x2f6466, band: 0x66401f, metal: BRONZE, loose: [2, 10, 8], thigh: (t, s) => { if (s > 0) patch(t, s, 0x9c6a3c, -330, -190, 0.2, 1.0, 17); } };

export const LEGGINGS: Leggings[] = [
  // Steel Breastplate: plain cloth, a steel cop on each knee.
  { cloth: 0x4f5a38, band: LEATHER, metal: STEEL, loose: [2, 10, 4], thigh: (t, s) => ring(t, THIGH, s, LEATHER, -372, -340, 12), knee: (t, s) => cop(t, s, STEEL, 0x6d778a) },
  // Bronze Cuirass: hide, laced down the outside, a round of bronze at the knee.
  {
    cloth: 0x8a5a30, band: 0x4a2c1a, metal: BRONZE,
    thigh: (t, s) => {
      lay(t, THIGH, s, 0x5c3a20, [[-430, 0.7, 1.45], [-200, 0.7, 1.45], [0, 0.7, 1.45]], 5);
      for (let y = -390; y < -60; y += 66) for (const k of [-1, 1]) t.panel(0xe0c08a, [[0, -7], [0, 7], [1, 45], [1, 31]].map(([u, h]): P => { const p = onLeg(THIGH, s, y + h, k > 0 ? 0.8 + u * 0.5 : 1.3 - u * 0.5, 9); return p; }), 6, 0);
    },
    knee: (t, s) => cop(t, s, BRONZE, DARK_BRONZE, 0),
  },
  // Ironclad Vest: full crimson breeches, a dark stripe, gathered in a band above the knee.
  {
    cloth: CRIMSON, band: 0x2c221c, metal: GOLD, loose: [6, 34, 24],
    thigh: (t, s) => {
      const puffed = THIGH.map(([y, w, d, z, x]): Ring => [y, w + (y < -380 ? 20 : 32), d + (y < -380 ? 20 : 32), z, x]);
      for (const a of [0.05, 0.95]) lay(t, puffed, s, CHARCOAL, [[-392, a - 0.12, a + 0.12], [-300, a - 0.16, a + 0.16], [-103, a - 0.16, a + 0.16], [20, a - 0.12, a + 0.12]], 4, 0);
      ring(t, THIGH, s, 0x2c221c, -436, -396, 20);
      buckle(t, THIGH, s, GOLD, -416, 0.55, 30);
    },
  },
  // Gilded White Plate: ivory, piped with gold, a gold leaf on the knee.
  {
    cloth: 0xd9cba8, band: IVORY, metal: GOLD,
    thigh: (t, s) => {
      guard(t, THIGH, s, IVORY, GOLD, [[-350, 0.7, 40], [-200, 0.95], [-20, 0.9]], 8, 9);
      lay(t, THIGH, s, GOLD, [[-430, 1.2, 1.36], [-200, 1.2, 1.36], [20, 1.2, 1.36]], 6, 0);
    },
    knee: (t, s) => { cop(t, s, IVORY, GOLD, 34); guard(t, KNEE, s, GOLD, GOLD, [[-46, 0.12, 26], [-4, 0.4], [30, 0.12, -14]], 30, 3); },
  },
  // Banded Bluemail: hoops of blue and silver.
  {
    cloth: 0x2a3f78, band: LEATHER, metal: SILVER,
    thigh: (t, s) => { for (let i = 0; i < 5; i++) ring(t, THIGH, s, i % 2 ? STEEL : NAVY, -410 + i * 74, -346 + i * 74, 9 + i); },
    knee: (t, s) => cop(t, s, STEEL, NAVY, 0),
  },
  // Copper Lamellar: rows of little copper plates.
  {
    cloth: 0x5a3322, band: LEATHER, metal: COPPER,
    thigh: (t, s) => {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const [y, a] = [-395 + i * 86, -0.75 + j * 0.56];
        lay(t, THIGH, s, (i + j) % 2 ? COPPER : 0xde7c42, [[y - 12, a + 0.1, a + 0.4], [y + 14, a, a + 0.5], [y + 80, a, a + 0.5]], 20 - i * 2, 3);
      }
    },
    knee: (t, s) => cop(t, s, COPPER, DARK_COPPER, 10),
  },
  // Riveted Ranger Coat: green leather with brass studs, a strap with a pouch round the thigh.
  {
    cloth: GREEN, band: LEATHER, metal: GOLD, loose: [2, 8, 2],
    thigh: (t, s) => {
      for (const a of [-0.35, 0.35, 1.05]) for (let y = -390; y < 0; y += 58) if (Math.abs(y + 216) > 30) stud(t, THIGH, s, GOLD, y, a, 9, 14);
      ring(t, THIGH, s, LEATHER, -236, -198, 15);
      buckle(t, THIGH, s, GOLD, -217, 0.1);
      if (s > 0) for (const [c, y0, y1, r] of [[0x8a5428, -290, -210, 0], [LEATHER, -238, -196, 5]] as const) { const [x, , z] = onLeg(THIGH, s, -240, 1.35, 30); t.shape(c, [[y0, 26 + r, 40 + r, z, x], [y1, 30 + r, 44 + r, z, x]], 3, 8); }
    },
    knee: (t, s) => cop(t, s, 0x7c4b2a, LEATHER, 26, 14),
  },
  // Plum Knight Plate: quilted, silver on the knee.
  {
    cloth: PLUM, band: LEATHER, metal: SILVER, loose: [2, 12, 8],
    thigh: (t, s) => {
      guard(t, THIGH, s, 0x7d3259, SILVER, [[-345, 0.7, 34], [-210, 0.95], [-60, 0.95]], 20, 11);
      for (const [y, a] of [[-290, 0], [-215, -0.32], [-215, 0.32], [-140, 0]] as const) stud(t, THIGH, s, SILVER, y, a, 13, 42);
    },
    knee: (t, s) => cop(t, s, STEEL, SILVER, 30),
  },
  // Sky Knight Armor: three steel plates down the thigh over blue.
  {
    cloth: BLUE, band: LEATHER, metal: SILVER,
    thigh: (t, s) => { for (const [i, y] of [-390, -285, -180].entries()) guard(t, THIGH, s, STEEL, SILVER, [[y, 1.15, 26], [y + 128, 1.2, 26]], 14 + i * 9); },
    knee: (t, s) => { cop(t, s, STEEL, SILVER, 40, 24); guard(t, KNEE, s, BLUE, SILVER, [[-34, 0.1, 18], [-2, 0.34], [24, 0.1, -12]], 36, 4); },
  },
  // Black-and-Gold Armor: one long black plate with gold chevrons, a point at the knee.
  {
    cloth: 0x2a2731, band: BLACK, metal: GOLD,
    thigh: (t, s) => {
      guard(t, THIGH, s, 0x45414e, GOLD, [[-385, 0.85, 40], [-240, 1.2], [-40, 1.15]], 16, 14);
      for (const y of [-300, -240, -180]) guard(t, THIGH, s, GOLD, GOLD, [[y, 0.62, 44], [y + 22, 0.66, 44]], 25, 0);
    },
    knee: (t, s) => { cop(t, s, 0x45414e, GOLD, 48, 24); guard(t, KNEE, s, GOLD, GOLD, [[-52, 0.08, 34], [0, 0.3], [26, 0.08, -14]], 36, 3); },
  },
  // One of a kind: no set goes with these.
  // Full pantaloons of night sky, gathered above the knee.
  {
    cloth: 0x3b3385, band: GOLD, metal: 0xf6e7b0, loose: [10, 42, 28],
    thigh: (t, s) => {
      for (const [y, a, r] of [[-340, -0.35, 13], [-330, 0.75, 17], [-270, 0.2, 18], [-230, 1.2, 13], [-200, -0.45, 15], [-160, 0.6, 14], [-110, 0.05, 13], [-90, 1.1, 16]]) stud(t, THIGH, s, 0xffd95a, y, a, r, 52);
      ring(t, THIGH, s, GOLD, -440, -404, 24);
    },
  },
  // Blue work trousers, patched and patched again.
  {
    cloth: 0x4a6c9c, band: 0xb8965c, metal: BRONZE, loose: [2, 14, 12],
    thigh: (t, s) => {
      const patches = s > 0 ? [[-330, -0.1, 0.75, 0xc2303a], [-170, 0.5, 1.3, 0xe0a92a]] : [[-240, -0.4, 0.5, 0x4c8a38], [-120, 0.55, 1.35, 0xc97a3a]];
      for (const [y, a, b, c] of patches) {
        lay(t, THIGH, s, c, [[y, a, b], [y + 90, a, b]], 21);
        for (const h of [y + 8, y + 45, y + 82]) for (const e of [a + 0.06, b - 0.06]) stud(t, THIGH, s, 0xf3ead6, h, e, 6, 25);
      }
    },
    knee: (t, s) => lay(t, KNEE, s, s > 0 ? 0x8a5a30 : 0x6a3a92, [[-64, -0.6, 0.6], [30, -0.6, 0.6]], 14),
  },
  // Tiger stripes.
  {
    cloth: 0xdc8428, band: 0x2c2620, metal: 0xe6dabd,
    thigh: (t, s) => {
      for (let i = 0; i < 6; i++) {
        const y = -400 + i * 64;
        lay(t, THIGH, s, 0x2c2620, [[y, 0.5, 1.7], [y + 13, 0.1, 1.7], [y + 32, 0.7, 1.7]], 5, 0);
        if (i % 2) lay(t, THIGH, s, 0x2c2620, [[y + 30, -1.3, -0.6], [y + 42, -1.3, -0.15], [y + 58, -1.3, -0.7]], 5, 0);
      }
    },
    knee: (t, s) => { for (const y of [-70, -20]) lay(t, KNEE, s, 0x2c2620, [[y, 0.4, 1.4], [y + 12, 0, 1.4], [y + 28, 0.6, 1.4]], 5, 0); },
  },
  // A faun's shaggy legs: tufts in rows.
  {
    cloth: 0x6b4a30, band: 0x4c8a38, metal: 0xd8c19a, loose: [0, 6, 4],
    thigh: (t, s) => {
      for (let r = 0; r < 6; r++) for (let i = 0; i < 5; i++) {
        const [y, a] = [-440 + r * 66, -0.95 + i * 0.52 + (r % 2) * 0.24];
        lay(t, THIGH, s, [0x8a6240, 0xb58a5e, 0x6b4a30][(r + i * 2) % 3], [[y - 22, a + 0.2, a + 0.24], [y + 34, a, a + 0.5], [y + 84, a, a + 0.5]], 10 + r * 2, 2);
      }
    },
    knee: (t, s) => { for (const [i, a] of [-0.75, -0.25, 0.25].entries()) lay(t, KNEE, s, i % 2 ? 0xb58a5e : 0x8a6240, [[-84, a + 0.22, a + 0.27], [-30, a, a + 0.5], [36, a, a + 0.5]], 12, 2); },
  },
  HUNTER,
  TRAIL_TROUSERS,
  SQUIRE_TROUSERS,
  APPRENTICE_TROUSERS,
  HILLFOLK_TROUSERS,
  DROVER_TROUSERS,
  BURROW_TROUSERS,
  TINKER_TROUSERS,
];

/** The leg down to the knee, and what's on it. */
export function thighOf(leg: Cutter, l: Leggings, s: number): void {
  const [top, mid, low] = l.loose ?? [0, 0, 0];
  const more = [Math.min(low, 4), low, mid, mid, top];
  leg.shape(l.cloth, THIGH.map(([y, w, d, z, x], i) => [y, w + more[i], d + more[i], z, x * s]), 5, 10);
  l.thigh?.(leg, s);
}
/** The knee, and what's on it (over the boot's cloth). */
export function kneeOf(shin: Cutter, l: Leggings, s: number): void {
  shin.shape(l.cloth, KNEE.slice(1).map(([y, w, d, z, x]) => [y, w - (y < -90 ? 8 : 0), d - (y < -90 ? 8 : 0), z, x * s]), 4, 10);
  l.knee?.(shin, s);
}
/** For the ground: the waist, and the legs down to the hem. */
export function waistOf(pelvis: Cutter, l: Leggings): void {
  pelvis.shape(l.cloth, [[-110, 150, 96], [-60, 196, 122], [14, 192, 128], [70, 172, 122]], 4);
  pelvis.shape(l.band, [[52, 184, 134], [104, 172, 126]], 4);
  pelvis.shape(0x1d151a, [[100, 158, 112], [108, 158, 112]], 0);
  pelvis.panel(l.metal, [[-34, 44, 142], [34, 44, 142], [34, 112, 136], [-34, 112, 136]], 14, 3);
  pelvis.panel(0x3b2418, [[-17, 61, 146], [17, 61, 146], [17, 95, 143], [-17, 95, 143]], 8, 0);
  for (const x of [-104, 104]) pelvis.panel(l.metal, [[x - 9, 44, 118], [x + 9, 44, 118], [x + 9, 112, 112], [x - 9, 112, 112]], 10, 2);
}
export function hemOf(shin: Cutter, l: Leggings, s: number): void {
  const at = (y: number, up: number): [number, number, number, number, number] => { const [, w, d, z, x] = ringAt(KNEE, y); return [y, w + up, d + up, z, x * s]; };
  shin.shape(l.cloth, [at(-392, 0), at(-190, 0), at(-90, 0)], 4, 10);
  shin.shape(l.band, [at(-404, 9), at(-364, 8)], 4, 10);
  shin.shape(0x1d151a, [at(-408, -6), at(-402, -6)], 0, 10);
}
