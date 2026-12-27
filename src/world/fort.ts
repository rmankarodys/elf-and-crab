import * as THREE from 'three';
import { mulberry32 } from '../util/rng';
import type { Ledge } from './ledge';
import type { Level } from './levelgen';
import { BARK, BARK_DARK, beam, BONE, cyl, HIDE, HIDE_DARK, IRON, lump, PLANK, PLANK_DARK } from './outpostKit';
import { Kit } from './works';

/**
 * The Orc Fort's defences: watchtowers at the courtyards' corners, gatehouses between them, the
 * main gate, and the keep's great towers. All of it stands behind the walls (or high over a gate),
 * worked out from the finished level: it takes no floor, so the ways and the fights stay as they are.
 */
export interface FortPlan {
  towers: { x: number; z: number; turn: number }[];
  /** `turn`: the way it faces, into its courtyard. `span`: the opening (m). `great`: the main gate. */
  gates: { x: number; z: number; turn: number; span: number; great: boolean }[];
  keep: { x: number; z: number; great: boolean }[];
}

const TILE = 2;
/** Half the ground each needs (m): a watchtower, a tower of the keep, and the greatest one. */
const FEET = { tower: 1.6, keep: 2.6, great: 3.4 };
/** Gates have doors this deep into the way (rows of tiles). */
const GATE_ROWS = 3;
/** What passes under a gate, at least (m). */
export const GATE_CLEAR = 5.4;

/** Is all the ground within `half` m of (x, z) behind the walls? */
export function behindWalls(level: Level, x: number, z: number, half: number, outpost = new Set(level.outpost?.floor)): boolean {
  const m = level.map;
  for (let r = m.row(z - half); r <= m.row(z + half); r++) for (let c = m.col(x - half); c <= m.col(x + half); c++) if (c < 0 || r < 0 || c >= m.cols || r >= m.rows || m.isFloor(c, r) || outpost.has(r * m.cols + c)) return false;
  // (Nor on a cave's way in, which brings its own rock.)
  return !(level.annexes ?? []).some((a) => a.doors.some((d) => Math.abs(d.out.x - x) < half + 7 && Math.abs(d.out.z - z) < half + 7));
}

export function planFort(level: Level): FortPlan {
  const m = level.map;
  const outpost = new Set(level.outpost?.floor);
  const free = (x: number, z: number, half: number) => behindWalls(level, x, z, half, outpost);
  const plan: FortPlan = { towers: [], gates: [], keep: [] };
  const boss = level.halls.find((h) => h.kind === 'boss');
  if (!boss) return plan;

  // The keep: a tower at each corner, and the greatest behind the throne.
  for (const sz of [-1, 1]) for (const sx of [-1, 1]) for (let out = 3.5; out <= 6; out += 0.5) {
    const at = { x: boss.x + sx * (boss.r + out), z: boss.z + sz * (boss.r + out) };
    if (!free(at.x, at.z, FEET.keep)) continue;
    plan.keep.push({ ...at, great: false });
    break;
  }
  search: for (let out = 5; out <= 7; out += 0.5) for (const dx of [0, -2, -4, -6, -8, -10]) {
    const at = { x: boss.x + dx, z: boss.z - boss.r - out };
    if (!free(at.x, at.z, FEET.great)) continue;
    plan.keep.push({ ...at, great: true });
    break search;
  }

  // The gates: where a way leaves a courtyard, with walls on both sides of it.
  const yards = level.halls.filter((h) => h.kind === 'start' || h.kind === 'normal').sort((a, b) => Number(b.kind === 'start') - Number(a.kind === 'start'));
  for (const h of yards) for (const [dx, dz] of [[0, -1], [-1, 0], [1, 0], [0, 1]] as const) {
    // (Rows of tiles outwards from the courtyard's edge, and along it.)
    let edge = 0;
    const tile = (out: number, along: number) => {
      const [x, z] = [h.x + dx * out + (dz ? along : 0), h.z + dz * out + (dx ? along : 0)];
      return [m.col(x), m.row(z)] as const;
    };
    while (Math.abs((dz ? m.centre(0, tile(edge, 0)[1]).z - h.z : m.centre(tile(edge, 0)[0], 0).x - h.x)) <= h.r) edge += 0.5;
    const open = (row: number, along: number) => m.isFloor(...tile(edge + row * TILE, along));
    const reach = Math.floor(h.r / TILE) + 2;
    for (let i = -reach; i <= reach; i++) {
      if (!open(0, i * TILE) || open(0, (i - 1) * TILE)) continue;
      let n = 1;
      while (i + n <= reach + 1 && open(0, (i + n) * TILE)) n++;
      if (n < 3 || n > 8) continue;
      const rows = Array.from({ length: GATE_ROWS }, (_, k) => k);
      if (!rows.every((k) => Array.from({ length: n }, (_, j) => j).every((j) => open(k, (i + j) * TILE)) && ![i - 1, i - 2, i + n, i + n + 1].some((j) => open(k, j * TILE)))) continue;
      const a = m.centre(...tile(edge, i * TILE));
      const b = m.centre(...tile(edge + TILE, (i + n - 1) * TILE));
      const at = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      const span = n * TILE;
      const post = span / 2 + 1.5;
      if (![-1, 1].every((e) => free(at.x + (dz ? e * post : 0), at.z + (dx ? e * post : 0), 1.2))) continue;
      const great = h.kind === 'start' && dz === -1 && !plan.gates.some((g) => g.great);
      // One to a way: not at both its ends, nor two side by side.
      if (!great && plan.gates.some((g) => Math.hypot(g.x - at.x, g.z - at.z) < 20)) continue;
      plan.gates.push({ ...at, turn: Math.atan2(-dx, -dz), span, great });
    }
  }

  // The watchtowers: at the corners of the courtyards, looking in.
  for (const h of yards) for (const sz of [-1, 1]) for (const sx of [-1, 1]) for (let out = 2.5; out <= 5; out += 0.5) {
    const at = { x: h.x + sx * (h.r + out), z: h.z + sz * (h.r + out) };
    if (!free(at.x, at.z, FEET.tower)) continue;
    const crowded = plan.towers.some((t) => Math.hypot(t.x - at.x, t.z - at.z) < 9) || plan.keep.some((t) => Math.hypot(t.x - at.x, t.z - at.z) < 10) || plan.gates.some((g) => Math.hypot(g.x - at.x, g.z - at.z) < g.span / 2 + (g.great ? 7 : 5));
    if (!crowded) plan.towers.push({ ...at, turn: Math.atan2(-sx, -sz) });
    break;
  }
  return plan;
}

// ── What they look like ─────────────────────────────────────────────────────────────────────────

const [PLUM, GOLD] = [0x5b1f4c, 0xd8a83a];
/** The horde's banners, as on the stockade (outpostGates.ts). */
const [BANNER, BANNER_LIGHT] = [0xa31c22, 0xc8282c];
const TIP = 0x9a7048;

/** Built things and what glows in them, one shape each. */
export interface FortWork {
  still: THREE.BufferGeometry;
  lit: THREE.BufferGeometry;
}

/** A horned skull facing +Z. */
function skull(k: Kit, x: number, y: number, z: number, s: number): void {
  k.add(new THREE.IcosahedronGeometry(0.5 * s, 1), BONE, x, y, z).box(0.5 * s, 0.34 * s, 0.4 * s, 0xcfc4a6, x, y - 0.45 * s, z + 0.1);
  for (const e of [-1, 1]) k.add(lump(0.13 * s), 0x1a0f12, x + e * 0.2 * s, y, z + 0.42 * s).add(new THREE.ConeGeometry(0.13 * s, 0.9 * s, 5), 0xb89a6a, x + e * 0.62 * s, y + 0.3 * s, z, 0, 0, -e * 0.7);
}

/** A torn red banner hanging from (x, y), seen from both sides. */
function rags(k: Kit, x: number, y: number, z: number, w: number, h: number): void {
  k.box(w + 0.4, 0.14, 0.14, BARK_DARK, x, y, z);
  for (let i = 0; i < 4; i++) {
    const long = h * [0.95, 0.8, 1, 0.72][i];
    k.box(w / 4, long, 0.06, i % 2 ? BANNER : BANNER_LIGHT, x + (i - 1.5) * (w / 4), y - long / 2, z);
  }
}

function flames(k: Kit, x: number, y: number, z: number, s: number): void {
  for (const [dx, dz, h] of [[0, 0, 1.1], [0.2, 0.1, 0.7], [-0.2, -0.05, 0.75]]) k.add(new THREE.ConeGeometry(0.2 * s, h * s, 5), 0xffffff, x + dx * s, y + (h * s) / 2, z + dz * s);
}

/** A row of sharpened stakes along x, from `a` to `b`. */
function stakes(k: Kit, rng: () => number, a: number, b: number, y: number, z: number, h: number): void {
  const n = Math.round((b - a) / 0.5);
  for (let i = 0; i <= n; i++) {
    const [x, high] = [a + ((b - a) * i) / n, h * (0.88 + rng() * 0.24)];
    k.add(cyl(0.21, 0.19, high, 5), i % 2 ? BARK : BARK_DARK, x, y + high / 2, z).add(new THREE.ConeGeometry(0.2, 0.45, 5), TIP, x, y + high + 0.22, z);
  }
}

/** A lookout on four splayed legs, under a hide roof; looks toward +Z. */
export function watchtower(): FortWork {
  const [k, lit, rng] = [new Kit(), new Kit(), mulberry32(41)];
  const deck = 6.8;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    beam(k, [sx * 1.55, -0.4, sz * 1.55], [sx * 1.2, deck, sz * 1.2], 0.24, BARK, 0.2);
    beam(k, [sx * 1.25, deck, sz * 1.25], [sx * 1.25, deck + 2.7, sz * 1.25], 0.11, BARK_DARK);
  }
  for (const s of [-1, 1]) for (const [y0, y1] of [[1.2, 3.8], [3.8, 6.4]]) {
    const [a, b] = [1.5 - y0 * 0.05, 1.5 - y1 * 0.05];
    beam(k, [-a, y0, s * a], [b, y1, s * b], 0.09, BARK_DARK);
    beam(k, [s * a, y0, a], [s * b, y1, -b], 0.09, BARK_DARK);
  }
  for (let i = 0; i < 7; i++) k.box(0.5, 0.16, 3.7, i % 2 ? PLANK : PLANK_DARK, (i - 3) * 0.53, deck, 0);
  // A breastwork of boards, with shields hung on the side that looks in.
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const at = (i - 2.5) * 0.6;
    k.box(0.54, 1 + rng() * 0.3, 0.1, i % 2 ? PLANK : PLANK_DARK, at, deck + 0.6, s * 1.75);
    k.box(0.1, 1 + rng() * 0.3, 0.54, i % 2 ? PLANK_DARK : PLANK, s * 1.75, deck + 0.6, at);
  }
  for (const x of [-0.95, 0.95]) k.add(cyl(0.48, 0.48, 0.1, 9), BANNER, x, deck + 0.55, 1.87, Math.PI / 2).add(lump(0.16), GOLD, x, deck + 0.55, 1.95);
  skull(k, 0, deck + 0.75, 1.95, 0.8);
  // The roof, and a pennant over it.
  k.add(new THREE.ConeGeometry(2.75, 1.7, 4), HIDE_DARK, 0, deck + 3.45, 0, 0, Math.PI / 4).add(new THREE.ConeGeometry(2.1, 1.35, 4), HIDE, 0, deck + 3.75, 0, 0, Math.PI / 4);
  beam(k, [0, deck + 4, 0], [0, deck + 6.2, 0], 0.06, BARK_DARK);
  k.box(1.3, 0.55, 0.05, BANNER_LIGHT, 0.68, deck + 5.8, 0).box(0.6, 0.28, 0.05, BANNER, 1.6, deck + 5.85, 0);
  // A ladder up the back, and a fire bowl on the deck.
  for (const x of [-0.3, 0.3]) beam(k, [x, 0, -2.3], [x, deck + 0.8, -1.85], 0.06, BARK);
  for (let y = 0.5; y < deck; y += 0.55) k.box(0.6, 0.07, 0.07, PLANK, 0, y, -2.3 + (y / (deck + 0.8)) * 0.45);
  k.add(cyl(0.2, 0.42, 0.35, 8), IRON, 0, deck + 0.9, 0).add(cyl(0.09, 0.09, 0.7, 5), IRON, 0, deck + 0.4, 0);
  flames(lit, 0, deck + 1.05, 0, 0.9);
  return { still: k.build(), lit: lit.build() };
}

/** Two log bastions and a walk over the way between them; its doors stand open behind (-Z). `great`: the main gate. */
export function gatehouse(span: number, great: boolean): FortWork {
  const [k, lit, rng] = [new Kit(), new Kit(), mulberry32(span * 7 + (great ? 1 : 0))];
  const half = span / 2;
  const walk = great ? 7.6 : GATE_CLEAR + 0.35;
  const top = great ? 11 : 7.4;
  for (const e of [-1, 1]) {
    const x = e * (half + 1.5);
    // Four corner logs, boarded between, with a stake roof.
    for (const dx of [-1, 1]) for (const dz of [-1, 1]) k.add(cyl(0.46, 0.4, top + 0.4, 7), BARK_DARK, x + dx * 0.95, top / 2 - 0.2, dz * 1.35).add(new THREE.ConeGeometry(0.42, 1.2, 7), TIP, x + dx * 0.95, top + 0.6, dz * 1.35);
    for (let y = 0.4; y < top - 0.4; y += 0.62) k.box(1.9, 0.56, 2.7, (Math.round(y / 0.62) % 2 ? BARK : 0x6b4a30), x, y, 0, 0, 0, (rng() - 0.5) * 0.02);
    for (const y of [1.5, top - 1.2]) k.box(2.5, 0.26, 3.3, IRON, x, y, 0);
    for (const s of [-1, 1]) {
      rags(k, x, top - 1.5, s * 1.78, great ? 1.9 : 1.5, great ? 5 : 3);
      k.add(cyl(0.06, 0.06, 0.8, 5), IRON, x - e * 0.95, 3.4, s * 2, s * 0.5).add(cyl(0.16, 0.26, 0.3, 7), IRON, x - e * 0.95, 3.85, s * 2.2);
      flames(lit, x - e * 0.95, 3.95, s * 2.2, great ? 1 : 0.8);
    }
    // The door, folded back along the way.
    for (let i = 0; i < 6; i++) k.box(0.16, (great ? 6 : 4.6) + rng() * 0.3, 0.44, i % 2 ? PLANK : PLANK_DARK, e * (half - 0.02), great ? 3.05 : 2.35, -2 - i * 0.46);
    for (const y of great ? [1, 3.2, 5.2] : [1, 3.8]) k.box(0.24, 0.24, 2.7, IRON, e * (half - 0.02), y, -3.15);
    if (great) {
      // Boulders at its feet, tusks curving in over the way, a fire bowl on top.
      for (let i = 0; i < 5; i++) k.add(lump(0.6 + rng() * 0.3), i % 2 ? 0x6b625a : 0x59514b, x + (i - 2) * 0.55, 0.25, 1.9 + rng() * 0.2, rng(), rng(), rng());
      const curve = [[half + 0.3, 3.4], [half - 1.1, 4.7], [half - 1.7, 6.1], [half - 1.6, 7.3]];
      for (let i = 0; i < 3; i++) beam(k, [e * curve[i][0], curve[i][1] + 1.6, 1.9], [e * curve[i + 1][0], curve[i + 1][1] + 1.6, 2.1], 0.34 - i * 0.1, BONE, 0.24 - i * 0.1);
      k.add(cyl(0.5, 0.95, 0.7, 9), IRON, x, top + 0.5, 0);
      flames(lit, x, top + 0.8, 0, 2.2);
    }
  }
  // The walk: beams, planks, and stakes along both edges.
  for (const z of [-1.1, 1.1]) beam(k, [-half - 1, walk + 0.05, z], [half + 1, walk + 0.05, z], 0.3, BARK_DARK);
  const n = Math.round(span / 0.6);
  for (let i = 0; i < n; i++) k.box(span / n - 0.04, 0.12, 2.6, i % 2 ? PLANK : PLANK_DARK, -half + (i + 0.5) * (span / n), walk + 0.36, 0);
  for (const z of [-1.25, 1.25]) stakes(k, rng, -half + 0.2, half - 0.2, walk + 0.3, z, great ? 1.7 : 1);
  skull(k, 0, walk + 0.9, 1.6, great ? 2.4 : 1.3);
  if (great) {
    rags(k, 0, walk + 4.6, 0, 3.4, 2.8);
    for (const x of [-1.9, 1.9]) beam(k, [x, walk + 0.3, 0], [x, walk + 5.2, 0], 0.13, BARK_DARK);
    for (const x of [-half * 0.55, half * 0.55]) skull(k, x, walk + 0.5, 1.6, 1.1);
  }
  return { still: k.build(), lit: lit.build() };
}

/** A round tower of the keep; the great one stands behind the throne, crowned with horns. */
export function keepTower(great: boolean): FortWork {
  const [k, lit, rng] = [new Kit(), new Kit(), mulberry32(great ? 77 : 71)];
  const [r, h] = great ? [3.3, 40] : [2.5, 14.5];
  const shades = [0x5a4840, 0x66534a, 0x50403a, 0x5f4d45];
  // Courses of rough stone, a little narrower as they go up.
  const course = great ? 1.5 : 1.2;
  for (let y = -0.4, i = 0; y < h; y += course, i++) {
    const wide = r * (1.06 - 0.16 * (y / h)) + (i % 2 ? 0.07 : 0);
    k.add(new THREE.CylinderGeometry(wide * 0.985, wide, course, 12), shades[Math.floor(rng() * shades.length)], 0, y + course / 2, 0, 0, i * 0.26);
  }
  // Iron bands, a parapet of blocks on a wider ring, and a plum roof.
  for (const f of [0.34, 0.68]) k.add(cyl(r * 1.05, r * 1.05, 0.3, 12), IRON, 0, h * f, 0);
  k.add(cyl(r * 0.9, r * 1.24, great ? 2.4 : 1.1, 12), 0x4a3b36, 0, h + (great ? -0.25 : 0.4), 0).add(cyl(r * 1.26, r * 1.26, 0.4, 12), 0x6e5a50, 0, h + 1.1, 0);
  for (let i = 0; i < 8; i++) k.box(r * 0.5, 1.1, 0.5, 0x66534a, Math.sin((i / 8) * 6.283) * r * 1.13, h + 1.8, Math.cos((i / 8) * 6.283) * r * 1.13, 0, (i / 8) * 6.283);
  const roof = great ? 7 : 4.6;
  k.add(cyl(r * 0.8, r * 0.8, 1.6, 10), 0x4a3b36, 0, h + 2, 0).add(new THREE.ConeGeometry(r * 1.12, roof, 10), PLUM, 0, h + 2.7 + roof / 2, 0).add(lump(great ? 0.6 : 0.4), GOLD, 0, h + 2.9 + roof, 0);
  // Windows alight on every side, and banners down the front.
  for (const f of great ? [0.3, 0.44, 0.58, 0.72] : [0.55, 0.82]) for (let i = 0; i < 4; i++) {
    const [a, d] = [i * 1.5708 + (great ? 0 : 0.785), r * (1.07 - 0.16 * f)];
    k.box(great ? 1.3 : 1, great ? 2.3 : 1.7, 0.3, 0x3a2e2b, Math.sin(a) * d, h * f, Math.cos(a) * d, 0, a);
    lit.box(great ? 0.8 : 0.56, great ? 1.7 : 1.2, 0.12, 0xffffff, Math.sin(a) * (d + 0.15), h * f, Math.cos(a) * (d + 0.15), 0, a);
  }
  if (great) {
    // Horns either side of the crown, seen against the sky, and a skull between them.
    const horn = [[3.6, 1], [7, 2.6], [8.6, 6.4], [7.8, 10.6]];
    for (const e of [-1, 1]) for (let i = 0; i < 3; i++) beam(k, [e * horn[i][0], h + horn[i][1], 0], [e * horn[i + 1][0], h + horn[i + 1][1], 0], 0.95 - i * 0.29, BONE, 0.68 - i * 0.29);
    skull(k, 0, h + 1.4, r * 1.2, 3.6);
    for (const x of [-2.1, 2.1]) rags(k, x, h - 1.8, r * 0.95, 1.5, 9);
    // The watch-fires on its parapet, to be seen from the main gate.
    for (let i = 0; i < 6; i++) {
      const [x, z] = [Math.sin((i + 0.5) * 1.0472) * r * 1.2, Math.cos((i + 0.5) * 1.0472) * r * 1.2];
      k.add(cyl(0.3, 0.75, 0.7, 7), IRON, x, h + 2.2, z);
      flames(lit, x, h + 2.4, z, 2.4);
    }
  }
  return { still: k.build(), lit: lit.build() };
}

/** Haze thins what's far off but never quite swallows it: the keep shows over the whole fort. */
export function seenFromAfar<T extends THREE.Material>(mat: T, most: number): T {
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replace('gl_FragColor.rgb = mix', `fogFactor = min(fogFactor, ${most.toFixed(2)});\n\tgl_FragColor.rgb = mix`));
  };
  mat.customProgramCacheKey = () => `afar${most}`;
  return mat;
}

/**
 * The ledge's timbers: a log wall down its front, a planked deck and ramp, a fence of stakes, and a
 * gap in it between two posts with banners. Local: x up the ramp from 2 m before its foot, y from the
 * ground below, z across it, its front at `front` (1 or -1).
 */
export function ledgeWork(l: Ledge, front: 1 | -1): FortWork {
  const [k, lit, rng] = [new Kit(), new Kit(), mulberry32(0x1ed6e)];
  const size = (b: Ledge['deck']) => (l.up.x ? [b.x1 - b.x0, b.z1 - b.z0] : [b.z1 - b.z0, b.x1 - b.x0]);
  const [[long, deep], [run]] = [size(l.deck), size(l.ramp)];
  const [foot, top, end] = [2, 2 + run, 2 + run + long];
  const H = l.high;
  const at = l.up.x ? (l.gap.x - (l.up.x > 0 ? l.ramp.x0 : l.ramp.x1)) * l.up.x : (l.gap.z - (l.up.z > 0 ? l.ramp.z0 : l.ramp.z1)) * l.up.z;
  const gap = foot + at;
  const edge = (deep / 2) * front;
  const high = (x: number) => Math.min(H, Math.max(0, ((x - foot) / run) * H));
  const inGap = (x: number) => Math.abs(x - gap) < l.gap.half + 0.1;
  // The wall of logs, and stakes along its top (none before the gap).
  const n = Math.round((end - foot) / 0.42);
  for (let i = 0; i <= n; i++) {
    const x = foot + ((end - foot) * i) / n;
    const stake = x > foot + 1 && !inGap(x) && i % 2 === 0;
    const h = high(x) + (stake ? 0.75 + rng() * 0.2 : 0.08);
    const z = edge + front * 0.24;
    k.add(cyl(0.23, 0.21, h, 6), i % 3 ? BARK : BARK_DARK, x, h / 2, z);
    if (stake) k.add(new THREE.ConeGeometry(0.22, 0.42, 6), TIP, x, h + 0.2, z);
  }
  // Rails that hold them, up the ramp and along the deck.
  for (const y of [-0.5, -1.7]) beam(k, [top - 1, H + y, edge + front * 0.5], [end, H + y, edge + front * 0.5], 0.09, BARK_DARK);
  beam(k, [foot + 1, high(foot + 1) + 0.45, edge + front * 0.02], [top, H + 0.45, edge + front * 0.02], 0.07, PLANK_DARK);
  for (const [a, b] of [[top, gap - l.gap.half - 0.1], [gap + l.gap.half + 0.1, end]]) beam(k, [a, H + 0.45, edge + front * 0.02], [b, H + 0.45, edge + front * 0.02], 0.07, PLANK_DARK);
  // The deck, and the ramp with its treads.
  const boards = Math.round(long / 0.5);
  for (let i = 0; i < boards; i++) k.box(long / boards - 0.03, 0.14, deep + 0.1, i % 3 ? PLANK : PLANK_DARK, top + ((i + 0.5) * long) / boards, H - 0.03 + rng() * 0.02, 0);
  const tilt = Math.atan2(H, run);
  const steps = Math.round(run / 0.5);
  for (let i = 0; i < steps; i++) {
    const x = foot + ((i + 0.5) * run) / steps;
    k.box(run / steps / Math.cos(tilt) - 0.03, 0.14, deep + 0.1, i % 3 ? PLANK_DARK : PLANK, x, high(x) - 0.03, 0, 0, 0, tilt);
    if (i % 2) k.box(0.1, 0.08, deep - 0.6, BARK_DARK, x, high(x) + 0.07, 0, 0, 0, tilt);
  }
  // Where to jump: tall posts with banners, a fire on each, and boards out over the edge.
  for (const e of [-1, 1]) {
    const x = gap + e * (l.gap.half + 0.25);
    const z = edge + front * 0.3;
    k.add(cyl(0.24, 0.2, H + 2.1, 7), BARK_DARK, x, (H + 2.1) / 2, z).add(cyl(0.16, 0.34, 0.28, 8), IRON, x, H + 2.2, z);
    flames(lit, x, H + 2.3, z, 0.8);
    rags(k, x, H + 1.75, z + front * 0.3, 0.7, 2);
  }
  for (let i = -2; i <= 2; i++) k.box(0.42, 0.1, 1, i % 2 ? PLANK : PLANK_DARK, gap + i * 0.46, H + 0.02, edge + front * (0.35 + rng() * 0.12));
  // Skulls on stakes at the ramp's foot.
  const z = edge + front * 0.3;
  k.add(cyl(0.16, 0.13, 2.3, 6), BARK_DARK, foot, 1.15, z);
  skull(k, foot, 2.5, z, 0.8);
  return { still: k.build(), lit: lit.build() };
}
