import * as THREE from 'three';
import { mulberry32 } from '../util/rng';
import {
  BARK, BARK_DARK, BONE, IRON, LOG_END, PLANK, PLANK_DARK, ROCK, ROCK_DARK,
  barrel, boulder, cyl, greatFire, guards, lanterns, log, lump, plot, shadeInside, yard, type OutpostWorks,
} from './outpostKit';
import type { Outpost } from './outposts';
import { Kit } from './works';

const [STEEL, RUST, BRASS] = [0x8b909c, 0x8a5234, 0xc99a3e];
const [SLATE, SLATE_DARK] = [0x5d6272, 0x454957];
const [CANVAS, CANVAS_DARK] = [0xc9b387, 0x9c8659];
const [TEAL, TEAL_DARK] = [0x1f6f78, 0x154c55];
const [VIOLET, BLUE] = [0xb06aff, 0x5fb4ff];
/** The cut stone of the crypt. */
const PALE = [0xa89f90, 0x978e80, 0xb3aa9a, 0x8b8276];

/** A six-sided crystal standing at (x, z), leaning. */
export function shard(k: Kit, x: number, y: number, z: number, h: number, lean = 0, tip = 0, turn = 0): void {
  const r = 0.1 + h * 0.12;
  const e = new THREE.Euler(tip, turn, lean);
  const up = new THREE.Vector3(0, 1, 0).applyEuler(e);
  k.add(cyl(r * 0.85, r, h, 6), 0xffffff, x + (up.x * h) / 2, y + (up.y * h) / 2, z + (up.z * h) / 2, tip, turn, lean);
  k.add(new THREE.ConeGeometry(r, h * 0.45, 6), 0xffffff, x + up.x * h * 1.225, y + up.y * h * 1.225, z + up.z * h * 1.225, tip, turn, lean);
}

/** A pickaxe standing (or lying) along y, its head at the top. */
export function pickaxe(k: Kit, x: number, y: number, z: number, long: number, rz: number, rx = 0): void {
  const up = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(rx, 0, rz));
  const at = (u: number) => [x + up.x * u, y + up.y * u, z + up.z * u] as const;
  k.add(cyl(long * 0.028, long * 0.024, long, 6), BARK, ...at(long / 2), rx, 0, rz);
  const [hx, hy, hz] = at(long * 0.94);
  k.box(long * 0.12, long * 0.09, long * 0.08, IRON, hx, hy, hz, rx, 0, rz);
  for (const e of [-1, 1]) {
    const out = new THREE.Vector3(e * long * 0.22, -long * 0.045, 0).applyEuler(new THREE.Euler(rx, 0, rz));
    k.add(new THREE.ConeGeometry(long * 0.045, long * 0.36, 4), STEEL, hx + out.x, hy + out.y, hz + out.z, rx, 0, rz - e * (Math.PI / 2 + 0.28));
  }
}

/** Miners' lodgings: a stone foot, plank walls between squared posts, a slate roof and an iron stove pipe. The door is to the south. */
function bunkhouse(rng: () => number, w: number, d: number, high: number): { body: THREE.BufferGeometry; lit: THREE.BufferGeometry } {
  const [k, glow] = [new Kit(), new Kit()];
  const foot = 0.85;
  k.box(w - 0.1, foot, d - 0.1, ROCK_DARK, 0, foot / 2, 0);
  for (let row = 0; row < 2; row++) for (const [long, across, along] of [[w, d, true], [d, w, false]] as const) for (const e of [-1, 1]) {
    const n = Math.round(long / 0.8);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5 + (row ? 0.25 : -0.05)) * (long / n) - long / 2;
      const c = [ROCK, ROCK_DARK, 0x746f6b, 0x6a6a74][Math.floor(rng() * 4)];
      k.box(along ? long / n - 0.05 : 0.2, foot / 2 - 0.04, along ? 0.2 : long / n - 0.05, c, along ? u : e * across * 0.5, foot * (0.25 + row * 0.5), along ? e * across * 0.5 : u, 0, (rng() - 0.5) * 0.06);
    }
  }
  const tint = () => (rng() < 0.35 ? PLANK_DARK : rng() < 0.5 ? PLANK : 0x84613f);
  for (const e of [-1, 1]) {
    for (let i = 0, n = Math.round(w / 0.36); i < n; i++) k.box(w / n - 0.03, high - foot, 0.1, tint(), (i + 0.5) * (w / n) - w / 2, (high + foot) / 2, e * (d / 2 - 0.02));
    for (let i = 0, n = Math.round(d / 0.36); i < n; i++) k.box(0.1, high - foot, d / n - 0.03, tint(), e * (w / 2 - 0.02), (high + foot) / 2, (i + 0.5) * (d / n) - d / 2);
    for (const x of [-1, 1]) k.box(0.26, high + 0.1, 0.26, BARK_DARK, x * (w / 2), high / 2, e * (d / 2));
    k.box(w + 0.3, 0.2, 0.24, BARK_DARK, 0, high, e * (d / 2));
  }
  // Gables, and a roof of slates, one row over the next.
  const rise = d * 0.36;
  for (const e of [-1, 1]) for (let i = 0; i < 5; i++) k.box(0.14, rise / 5, d * (1 - (i + 0.5) / 5), i % 2 ? PLANK_DARK : PLANK, e * (w / 2 - 0.05), high + 0.1 + (rise * (i + 0.5)) / 5, 0);
  const slope = Math.atan2(rise, d / 2);
  const long = Math.hypot(rise, d / 2) + 0.55;
  for (const e of [-1, 1]) for (let c = 0; c < 6; c++) {
    const at = ((c + 0.5) / 6) * long;
    const n = 10 + (c % 2);
    for (let i = 0; i < n; i++) {
      const bw = (w + 1) / n;
      k.box(bw * 0.95, 0.07, long / 6 + 0.12, [SLATE, SLATE_DARK, 0x6b7082, 0x525768][Math.floor(rng() * 4)], -w / 2 - 0.5 + bw * (i + 0.5), high + 0.1 + rise + 0.12 - Math.sin(slope) * at + (6 - c) * 0.012 + rng() * 0.025, e * Math.cos(slope) * at, e * (slope - 0.05), 0, 0);
    }
  }
  k.box(w + 1.1, 0.16, 0.3, BARK_DARK, 0, high + rise + 0.24, 0);
  // Door, a step, windows with a light behind them, a board with crossed picks.
  const f = d / 2 + 0.06;
  k.box(1.3, 2.05, 0.16, BARK_DARK, 0, 1.1, f).box(1.02, 1.86, 0.12, 0x7a5a3a, 0, 1.04, f + 0.06);
  for (const y of [0.55, 1.55]) k.box(0.95, 0.1, 0.04, IRON, 0, y, f + 0.13);
  k.add(new THREE.TorusGeometry(0.075, 0.02, 4, 10), BRASS, 0.34, 1.05, f + 0.15);
  k.box(1.6, 0.16, 0.8, ROCK, 0, 0.08, f + 0.45);
  for (const e of [-1, 1]) {
    const x = e * w * 0.33;
    k.box(1.0, 0.86, 0.14, BARK_DARK, x, 1.55, f);
    glow.box(0.8, 0.66, 0.05, 0xffffff, x, 1.55, f + 0.06);
    k.box(0.06, 0.68, 0.05, BARK_DARK, x, 1.55, f + 0.1).box(0.82, 0.06, 0.05, BARK_DARK, x, 1.55, f + 0.1);
  }
  k.box(1.0, 0.62, 0.08, PLANK, 0, 2.5, f + 0.1);
  for (const e of [-1, 1]) pickaxe(k, -e * 0.24, 2.24, f + 0.19, 0.6, -e * 0.7);
  // The stove pipe.
  k.add(cyl(0.17, 0.17, 2.4, 8), IRON, w * 0.3, high + rise * 0.7 + 0.6, -d * 0.2).add(new THREE.ConeGeometry(0.32, 0.26, 8), RUST, w * 0.3, high + rise * 0.7 + 2.0, -d * 0.2).add(cyl(0.21, 0.21, 0.1, 8), RUST, w * 0.3, high + rise * 0.7 + 1.1, -d * 0.2);
  return { body: k.build(), lit: glow.build() };
}

/** The headframe over the shaft: its bucket hangs full of crystals. (Its wheel turns: `wheel`.) */
const FRAME = 7.4;
function headframe(): { body: THREE.BufferGeometry; ore: THREE.BufferGeometry } {
  const [k, ore] = [new Kit(), new Kit()];
  // The shaft, boarded round.
  k.add(new THREE.CylinderGeometry(1.45, 1.45, 0.04, 14), 0x07060c, 0, 0.1, 0);
  for (const e of [-1, 1]) k.box(3.8, 0.42, 0.34, PLANK_DARK, 0, 0.21, e * 1.65).box(0.34, 0.42, 3.0, PLANK, e * 1.72, 0.21, 0);
  // Four legs leaning in, braced, a floor and a roof up top.
  const leg = (x0: number, z0: number, x1: number, z1: number, y1: number, r: number, color: number, y0 = 0) => {
    const [a, b] = [new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)];
    const way = b.clone().sub(a);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()));
    k.add(cyl(r, r * 0.85, way.length(), 6), color, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, e.x, e.y, e.z);
  };
  for (const x of [-1, 1]) for (const z of [-1, 1]) leg(x * 2.1, z * 1.9, x * 0.75, z * 0.6, FRAME, 0.2, BARK);
  const wide = (y: number) => [2.1 - (1.35 * y) / FRAME, 1.9 - (1.3 * y) / FRAME];
  for (const [y0, y1] of [[0.6, 3.1], [3.1, 5.4]]) {
    const [[ax, az], [bx, bz]] = [wide(y0), wide(y1)];
    for (const e of [-1, 1]) {
      leg(-ax, e * az, bx, e * bz, y1, 0.08, BARK_DARK, y0);
      leg(e * ax, az, e * bx, -bz, y1, 0.08, BARK_DARK, y0);
      k.box(bx * 2 + 0.3, 0.16, 0.16, PLANK_DARK, 0, y1, e * bz).box(0.16, 0.16, bz * 2 + 0.3, PLANK_DARK, e * bx, y1, 0);
    }
  }
  // A slanting stay to the winch.
  for (const e of [-1, 1]) leg(e * 0.9, 4.6, e * 0.55, 0.5, FRAME - 0.5, 0.15, BARK);
  k.add(cyl(0.42, 0.42, 1.5, 10), RUST, 0, 0.75, 4.2, 0, 0, Math.PI / 2);
  for (const e of [-1, 1]) k.add(cyl(0.6, 0.6, 0.1, 12), IRON, e * 0.8, 0.75, 4.2, 0, 0, Math.PI / 2).box(0.2, 1.0, 0.5, BARK_DARK, e * 1.02, 0.5, 4.2);
  leg(0, 3.9, 0, 0.9, FRAME + 0.6, 0.03, BONE, 1.1);
  // The rope and the bucket, heaped with crystals.
  k.add(cyl(0.03, 0.03, FRAME - 2.6, 4), BONE, 0, (FRAME + 2.8) / 2, 0);
  k.add(cyl(0.46, 0.62, 0.95, 10), PLANK_DARK, 0, 1.75, 0).add(cyl(0.6, 0.62, 0.1, 10), IRON, 0, 2.1, 0).add(cyl(0.52, 0.54, 0.1, 10), IRON, 0, 1.5, 0);
  for (const e of [-1, 1]) leg(e * 0.55, 0, 0, 0, 2.9, 0.03, IRON, 2.2);
  for (const [x, z, h, lean] of [[0, 0, 0.55, 0.05], [0.26, 0.1, 0.4, -0.5], [-0.25, 0.08, 0.42, 0.5], [0.05, -0.25, 0.35, 0.2]]) shard(ore, x, 2.05, z, h, lean);
  return { body: k.build(), ore: ore.build() };
}

export function wheel(): THREE.BufferGeometry {
  const k = new Kit().add(new THREE.TorusGeometry(0.95, 0.09, 6, 20), IRON).add(cyl(0.16, 0.16, 0.5, 8), RUST, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 4; i++) k.box(0.08, 1.85, 0.08, RUST, 0, 0, 0, 0, 0, (i / 4) * Math.PI);
  return k.build();
}

/** The mouth of a working tunnel: props and a beam against the rock, dark behind. It opens to the south. */
function tunnel(rng: () => number): THREE.BufferGeometry {
  const k = new Kit();
  k.box(3.4, 3.3, 0.1, 0x06050b, 0, 1.65, -1.1);
  for (const [z, s] of [[0.2, 1], [-0.75, 0.94]]) {
    for (const e of [-1, 1]) k.box(0.38, 3.2 * s, 0.38, BARK, e * 1.72 * s, 1.6 * s, z, 0, 0, e * 0.05);
    k.box(4.5 * s, 0.42, 0.42, BARK_DARK, 0, 3.35 * s, z);
  }
  for (const e of [-1, 1]) k.box(0.2, 1.1, 0.2, PLANK_DARK, e * 1.25, 2.85, 0.22, 0, 0, e * 0.8);
  for (const [x, y, z, r] of [[-2.9, 1.0, -0.5, 1.3], [2.9, 1.1, -0.5, 1.35], [-2.6, 3.2, -0.7, 1.3], [2.6, 3.3, -0.7, 1.3], [0, 4.4, -0.6, 1.4], [-1.4, 4.2, -0.6, 1.2], [1.4, 4.3, -0.7, 1.2]]) boulder(k, rng, [0x4d4470, 0x584e7e, 0x443c64][Math.floor(rng() * 3)], x, y, z, r);
  return k.build();
}

/** Rails on their sleepers along `path` (bends eased by its many points). */
export function rails(rng: () => number, path: THREE.Vector3[]): THREE.BufferGeometry {
  const k = new Kit();
  const curve = new THREE.CatmullRomCurve3(path);
  const n = Math.round(curve.getLength() / 0.8);
  for (let i = 0; i < n; i++) {
    const [p, q] = [curve.getPointAt(i / n), curve.getPointAt((i + 1) / n)];
    const turn = -Math.atan2(q.z - p.z, q.x - p.x);
    const [mx, mz] = [(p.x + q.x) / 2, (p.z + q.z) / 2];
    k.box(0.24, 0.07, 1.7, rng() < 0.5 ? PLANK_DARK : BARK_DARK, mx, 0.05, mz, 0, turn + (rng() - 0.5) * 0.08);
    for (const e of [-1, 1]) k.box(0.86, 0.08, 0.08, STEEL, mx + Math.sin(turn) * e * 0.5, 0.12, mz + Math.cos(turn) * e * 0.5, 0, turn);
  }
  return k.build();
}

/** A tub on wheels for the rails (along x), heaped with rock or crystals. */
export function tub(rng: () => number, crystals: boolean): { body: THREE.BufferGeometry; ore: THREE.BufferGeometry | null } {
  const [k, ore] = [new Kit(), new Kit()];
  k.box(1.7, 0.12, 1.0, BARK_DARK, 0, 0.42, 0);
  for (const e of [-1, 1]) {
    for (let i = 0; i < 3; i++) k.box(1.7 + i * 0.09, 0.25, 0.08, i % 2 ? PLANK : PLANK_DARK, 0, 0.6 + i * 0.26, e * (0.5 + i * 0.05), e * 0.18).box(0.08, 0.25, 1.0 + i * 0.09, i % 2 ? PLANK_DARK : PLANK, e * (0.84 + i * 0.04), 0.6 + i * 0.26, 0, 0, 0, -e * 0.15);
    k.box(1.98, 0.09, 0.1, IRON, 0, 1.24, e * 0.63).box(0.1, 0.09, 1.3, IRON, e * 0.96, 1.24, 0);
    for (const x of [-0.55, 0.55]) k.add(cyl(0.26, 0.26, 0.09, 12), IRON, x, 0.38, e * 0.52, Math.PI / 2).add(cyl(0.09, 0.09, 0.14, 8), RUST, x, 0.38, e * 0.53, Math.PI / 2);
  }
  k.box(1.7, 0.1, 1.05, ROCK_DARK, 0, 1.08, 0);
  for (let i = 0; i < 9; i++) k.add(lump(0.2 + rng() * 0.12), rng() < 0.5 ? ROCK : 0x4d4470, (rng() - 0.5) * 1.4, 1.18 + rng() * 0.1, (rng() - 0.5) * 0.8, rng(), rng(), rng());
  if (crystals) for (const [x, z, h, lean] of [[-0.45, 0.1, 0.5, 0.35], [0, -0.1, 0.72, -0.1], [0.42, 0.12, 0.45, -0.5], [0.15, 0.25, 0.36, 0.3], [-0.2, -0.26, 0.4, 0.2]]) shard(ore, x, 1.12, z, h, lean);
  return { body: k.build(), ore: crystals ? ore.build() : null };
}

/** A great vein of crystal in the rock, a scaffold up its side. It faces south. */
function vein(rng: () => number): { body: THREE.BufferGeometry; ore: THREE.BufferGeometry } {
  const [k, ore] = [new Kit(), new Kit()];
  for (const [x, y, z, r] of [[-1.6, 0.6, -0.6, 1.5], [1.5, 0.7, -0.7, 1.6], [0, 1.2, -1.2, 1.9], [-2.6, 0.4, -0.2, 1.0]]) boulder(k, rng, [0x4d4470, 0x584e7e, 0x443c64][Math.floor(rng() * 3)], x, y, z, r);
  for (const [x, z, h, lean, tip] of [[0, -0.2, 3.1, 0.06, 0.12], [-0.95, 0.1, 2.0, 0.38, 0.2], [0.95, 0.0, 2.3, -0.32, 0.15], [-1.7, 0.4, 1.1, 0.6, 0.3], [1.8, 0.4, 1.2, -0.6, 0.3], [0.35, 0.55, 1.0, -0.15, 0.5]]) shard(ore, x, 0.25, z, h, lean, tip);
  // The scaffold: poles, two floors of boards, a ladder.
  for (const x of [2.5, 4.3]) for (const z of [-0.6, 0.9]) k.add(cyl(0.09, 0.08, 4.4, 6), BARK, x, 2.2, z);
  for (const y of [1.7, 3.3]) for (let i = 0; i < 5; i++) k.box(2.2, 0.08, 0.3, i % 2 ? PLANK : PLANK_DARK, 3.4, y, -0.5 + i * 0.33);
  k.add(cyl(0.05, 0.05, 2.6, 5), BARK_DARK, 3.4, 2.5, 0.92, 0, 0, 0.85);
  for (const e of [-1, 1]) k.add(cyl(0.045, 0.045, 3.7, 5), BARK_DARK, 3.0 + e * 0.25, 1.75, 1.25, -0.1);
  for (let i = 0; i < 8; i++) k.box(0.5, 0.05, 0.05, PLANK, 3.0, 0.35 + i * 0.42, 1.38 - i * 0.042);
  // Chips on the ground.
  for (let i = 0; i < 12; i++) ore.add(new THREE.OctahedronGeometry(0.07 + rng() * 0.08, 0), 0xffffff, (rng() - 0.5) * 3.4, 0.07, 1.0 + rng() * 1.4, rng() * 3, rng() * 3);
  return { body: k.build(), ore: ore.build() };
}

/** An iron stove with a pot on it and its pipe going up. */
export function stove(): { body: THREE.BufferGeometry; lit: THREE.BufferGeometry } {
  const k = new Kit().box(1.2, 0.72, 0.85, IRON, 0, 0.52, 0).box(1.32, 0.09, 0.96, 0x2a292e, 0, 0.92, 0);
  for (const x of [-0.5, 0.5]) for (const z of [-0.33, 0.33]) k.box(0.1, 0.2, 0.1, 0x2a292e, x, 0.1, z);
  k.add(cyl(0.12, 0.12, 2.6, 8), IRON, 0.36, 2.2, -0.26).add(new THREE.ConeGeometry(0.24, 0.2, 8), RUST, 0.36, 3.6, -0.26).add(cyl(0.16, 0.16, 0.08, 8), RUST, 0.36, 2.0, -0.26);
  k.add(cyl(0.3, 0.36, 0.36, 10), RUST, -0.24, 1.14, 0.05).add(cyl(0.32, 0.32, 0.02, 10), 0xb5682c, -0.24, 1.31, 0.05).add(new THREE.TorusGeometry(0.35, 0.035, 5, 14).rotateX(Math.PI / 2), 0x2a292e, -0.24, 1.32, 0.05);
  for (const [x, z, c] of [[-0.34, 0.12, 0xd8733a], [-0.12, 0.0, 0xe8d08a], [-0.24, 0.18, 0x8aa04a]]) k.add(lump(0.06), c, x, 1.33, z);
  return { body: k.build(), lit: new Kit().box(0.5, 0.3, 0.04, 0xffffff, 0, 0.5, 0.44).build() };
}

/** A long table with benches, mugs and bread. */
export function table(): THREE.BufferGeometry {
  const k = new Kit().box(2.6, 0.1, 0.95, PLANK, 0, 0.84, 0);
  for (const x of [-1, 1]) k.box(0.12, 0.8, 0.8, PLANK_DARK, x, 0.4, 0);
  for (const e of [-1, 1]) {
    k.box(2.5, 0.08, 0.34, PLANK_DARK, 0, 0.46, e * 0.95);
    for (const x of [-0.9, 0.9]) k.box(0.1, 0.44, 0.3, BARK_DARK, x, 0.22, e * 0.95);
  }
  for (const [x, z] of [[-0.9, 0.2], [-0.2, -0.24], [0.5, 0.25], [0.95, -0.15]]) k.add(cyl(0.08, 0.085, 0.19, 8), STEEL, x, 0.98, z).add(cyl(0.07, 0.07, 0.02, 8), 0xf1e6c8, x, 1.08, z);
  k.add(lump(0.17), 0xb9793a, 0.15, 0.97, 0.05).add(lump(0.14), 0xc98a48, -0.55, 0.96, -0.05).add(cyl(0.05, 0.05, 0.16, 6), 0xf4ecd6, 0.85, 0.96, 0.25);
  return k.build();
}

/** Where crystals are cleaned and sorted by colour: a bench under a canvas roof. */
function sorting(rng: () => number): { body: THREE.BufferGeometry; ore: [THREE.BufferGeometry, number][] } {
  const k = new Kit();
  for (const x of [-1.9, 1.9]) k.add(cyl(0.1, 0.08, 2.9, 6), BARK, x, 1.45, -1.1).add(cyl(0.1, 0.08, 2.4, 6), BARK, x, 1.2, 1.2);
  for (let i = 0; i < 9; i++) k.box(0.52, 0.05, 2.9, i % 2 ? CANVAS : TEAL, -2.08 + i * 0.52, 2.72, 0.05, 0.19);
  for (let i = 0; i < 9; i++) k.box(0.5, 0.3, 0.04, i % 2 ? CANVAS_DARK : TEAL_DARK, -2.08 + i * 0.52, 2.3, 1.48);
  k.box(3.2, 0.1, 1.0, PLANK, 0, 0.9, -0.1);
  for (const x of [-1.4, 0, 1.4]) k.box(0.12, 0.86, 0.85, PLANK_DARK, x, 0.43, -0.1);
  const ore = [VIOLET, BLUE, 0xff7ad0].map((color, i): [THREE.BufferGeometry, number] => {
    const [heap, x] = [new Kit(), -1.05 + i * 1.05];
    k.box(0.85, 0.06, 0.7, PLANK_DARK, x, 0.97, -0.1);
    for (const e of [-1, 1]) k.box(0.85, 0.2, 0.05, BARK, x, 1.05, -0.1 + e * 0.35).box(0.05, 0.2, 0.7, BARK, x + e * 0.42, 1.05, -0.1);
    for (let j = 0; j < 7; j++) heap.add(new THREE.OctahedronGeometry(0.1 + rng() * 0.05, 0).scale(1, 1.5, 1), 0xffffff, x + (rng() - 0.5) * 0.55, 1.1 + rng() * 0.08, -0.1 + (rng() - 0.5) * 0.4, rng() * 3, rng() * 3);
    return [heap.build(), color];
  });
  // A brass scale on the end.
  k.add(cyl(0.12, 0.05, 0.05, 8), BRASS, 1.45, 0.98, 0.2);
  return { body: k.build(), ore };
}

/** Crates, sacks and barrels; spare tools leaning on them. */
export function stores(rng: () => number): THREE.BufferGeometry {
  const k = new Kit();
  for (const [x, y, z, s, t] of [[-0.9, 0, 0, 0.9, 0.2], [-0.85, 0.9, 0, 0.7, -0.25], [0.15, 0, -0.25, 0.8, -0.1]]) {
    k.box(s, s, s, PLANK, x, y + s / 2, z, 0, t);
    for (const e of [-1, 1]) k.box(s + 0.05, 0.1, s + 0.05, PLANK_DARK, x, y + s / 2 + e * (s / 2 - 0.05), z, 0, t);
  }
  barrel(k, 1.15, 0, -0.1);
  for (const [x, z, s] of [[0.2, 0.65, 1], [0.75, 0.75, 0.85], [-0.45, 0.85, 0.9]]) k.add(new THREE.SphereGeometry(0.33 * s, 8, 6).scale(1, 1.15, 0.85), rng() < 0.5 ? CANVAS : CANVAS_DARK, x, 0.33 * s, z, 0, rng() * 3).add(new THREE.ConeGeometry(0.13 * s, 0.22, 6).rotateX(Math.PI), CANVAS, x, 0.76 * s, z);
  pickaxe(k, -1.5, 0.02, 0.35, 1.4, -0.22, -0.12);
  return k.build();
}

/** The timbered frame over the way in, with crossed picks and the post's board. */
function gateway(): THREE.BufferGeometry {
  const k = new Kit();
  for (const e of [-1, 1]) {
    k.box(0.6, 4.7, 0.6, BARK, e * 3.1, 2.35, 0).box(0.8, 0.5, 0.8, ROCK_DARK, e * 3.1, 0.25, 0);
    k.box(0.28, 1.9, 0.28, PLANK_DARK, e * 2.45, 3.9, 0, 0, 0, e * 0.78);
    for (const y of [1.3, 3.0]) k.box(0.68, 0.14, 0.68, IRON, e * 3.1, y, 0);
    // Lanterns hang from the beam.
    k.add(cyl(0.02, 0.02, 0.5, 4), IRON, e * 3.72, 4.3, 0.1).add(new THREE.ConeGeometry(0.22, 0.18, 6), IRON, e * 3.72, 4.0, 0.1).add(cyl(0.15, 0.15, 0.04, 6), IRON, e * 3.72, 3.56, 0.1);
  }
  k.box(8.4, 0.6, 0.62, BARK_DARK, 0, 4.8, 0);
  k.box(2.6, 1.15, 0.14, PLANK, 0, 5.6, 0.1).box(2.8, 0.12, 0.2, BARK_DARK, 0, 6.2, 0.1).box(2.8, 0.12, 0.2, BARK_DARK, 0, 5.02, 0.1);
  for (const e of [-1, 1]) pickaxe(k, -e * 0.62, 4.98, 0.3 + e * 0.05, 1.6, -e * 0.78);
  return k.build();
}

/** A low wall of rough stones along x, to either side of the gate. */
export function drystone(rng: () => number, n: number): THREE.BufferGeometry {
  const k = new Kit();
  for (let row = 0; row < 2; row++) for (let i = 0; i < n - row; i++) k.add(new THREE.DodecahedronGeometry(0.42, 0).scale(1.1, 0.72, 0.9), [ROCK, ROCK_DARK, 0x6e6a7c, 0x5a5670][Math.floor(rng() * 4)], (i - (n - row - 1) / 2) * 0.72 + (rng() - 0.5) * 0.1, 0.26 + row * 0.5, (rng() - 0.5) * 0.12, rng() * 0.4, rng() * 3, rng() * 0.4);
  return k.build();
}

/** Boards laid along the road: a walk through the mud and stones. */
export function boardwalk(rng: () => number, from: number, to: number): THREE.BufferGeometry {
  const k = new Kit();
  for (let z = from; z > to; z -= 0.42) k.box(2.5 + rng() * 0.35, 0.06, 0.37, [PLANK, PLANK_DARK, 0x84613f, 0x77573a][Math.floor(rng() * 4)], (rng() - 0.5) * 0.2, 0.035 + rng() * 0.012, z, 0, (rng() - 0.5) * 0.05);
  return k.build();
}

/** A skull carved in relief, `s` metres wide, facing south. */
function skull(k: Kit, x: number, y: number, z: number, s: number, color = 0xc9c0ae): void {
  k.add(new THREE.IcosahedronGeometry(0.5 * s, 1).scale(1, 0.95, 0.6), color, x, y, z).box(0.55 * s, 0.35 * s, 0.4 * s, color, x, y - 0.5 * s, z + 0.03 * s);
  for (const e of [-1, 1]) k.add(new THREE.IcosahedronGeometry(0.15 * s, 0), 0x14181a, x + e * 0.2 * s, y - 0.05 * s, z + 0.25 * s);
  k.add(new THREE.ConeGeometry(0.07 * s, 0.14 * s, 3), 0x14181a, x, y - 0.25 * s, z + 0.27 * s);
  for (let i = -1; i <= 1; i++) k.box(0.03 * s, 0.22 * s, 0.03 * s, 0x2a2c2c, x + i * 0.13 * s, y - 0.56 * s, z + 0.23 * s);
}

/**
 * The first hall of the Crypt, as seen through its broken wall: pale flagstones, pillars, burial niches
 * with candles, a stone coffin and a green light burning at the far end.
 */
function cryptView(k: Kit, rng: () => number): void {
  const DEEP = 16;
  const c = new THREE.Color();
  const cold = new THREE.Color(0x0d2a26);
  const dim = (color: number, z: number) => c.set(color).lerp(cold, 0.34 + 0.5 * Math.min(1, -z / DEEP)).multiplyScalar(0.62).getHex();
  const pale = () => PALE[Math.floor(rng() * PALE.length)];
  for (let i = 0; i < 9; i++) for (let j = 0; j < 8; j++) {
    const z = -0.4 - (i + 0.5) * (DEEP / 9);
    k.box(1.54, 0.06, DEEP / 9 - 0.06, dim(pale(), z), (j - 3.5) * 1.6, 0.05, z);
  }
  k.box(13, 0.04, DEEP, 0x1c2624, 0, 0.02, -DEEP / 2 - 0.3);
  // A worn teal carpet up the middle.
  for (let i = 0; i < 8; i++) k.box(2.1 - (i === 0 ? 0.4 : 0), 0.03, DEEP / 9, dim(i % 2 ? 0x2a8088 : 0x246f78, -1 - i * 1.7), (rng() - 0.5) * 0.06, 0.1, -1 - i * 1.7);
  for (const e of [-1, 1]) {
    // Courses of cut stone, a pillar every few metres, niches between them.
    for (let row = 0; row < 8; row++) for (let i = 0; i < 8; i++) {
      const z = -0.6 - (i + (row % 2 ? 0.25 : 0.75)) * 2;
      k.box(0.5, 0.92, 1.94, dim(pale(), z), e * 6.4, 0.5 + row * 0.95, z);
    }
    for (const z of [-2.4, -6.6, -10.8, -15]) {
      k.box(1.3, 0.5, 1.3, dim(0xb3aa9a, z), e * 4.9, 0.25, z).add(cyl(0.48, 0.42, 5.4, 8), dim(0xa89f90, z), e * 4.9, 3.1, z).box(1.2, 0.45, 1.2, dim(0xb3aa9a, z), e * 4.9, 5.9, z);
      k.box(3.2, 0.5, 0.7, dim(0x8b8276, z), e * 3.6, 6.7, z, 0, 0, -e * 0.42).box(3.0, 0.5, 0.7, dim(0x8b8276, z), e * 1.2, 7.5, z, 0, 0, -e * 0.14);
    }
    for (const z of [-4.5, -8.7, -12.9]) {
      for (const y of [1.5, 3.4]) k.box(0.14, 1.2, 1.9, 0x0b1514, e * 6.12, y, z).box(0.3, 0.14, 2.1, dim(0xc4bba9, z), e * 6.05, y - 0.66, z);
      skull(k, e * 5.9, 1.25, z - 0.3, 0.55, dim(0xe6dcc2, z * 0.6));
      for (const [dz, h] of [[0.3, 0.34], [0.52, 0.22], [0.12, 0.2]]) k.add(cyl(0.06, 0.055, h, 6), dim(0xf4ecd6, z * 0.4), e * 5.95, 0.92 + h / 2, z + dz).add(new THREE.ConeGeometry(0.05, 0.17, 5), 0xffc860, e * 5.95, 1.0 + h, z + dz);
    }
    // Candles gathered at the pillars' feet.
    for (const [dx, dz, h] of [[-0.9, 0.2, 0.5], [-0.7, 0.55, 0.32], [-1.1, 0.5, 0.24]]) for (const z of [-2.4, -6.6]) k.add(cyl(0.08, 0.07, h, 6), dim(0xf4ecd6, z * 0.4), e * (4.9 + dx), 0.08 + h / 2, z + dz).add(new THREE.ConeGeometry(0.06, 0.2, 5), 0xffc860, e * (4.9 + dx), 0.18 + h, z + dz);
  }
  // The far end: steps, a coffin, a hooded shape in stone, and the green light behind.
  k.box(13.4, 9, 0.2, 0x0c1f1c, 0, 4.4, -DEEP - 1);
  for (const [r, color] of [[3.3, 0x14453a], [2.6, 0x1f7a60], [1.8, 0x3fcf98], [0.9, 0xb6ffdc]]) k.add(new THREE.CircleGeometry(r, 20), color, 0, 4.0, -DEEP - 0.85 + (3.3 - r) * 0.05);
  for (let i = 0; i < 3; i++) k.box(7 - i * 1.2, 0.4, 3.4 - i * 0.7, dim(PALE[i], -9), 0, 0.2 + i * 0.4, -DEEP + 1.4 - i * 0.3);
  k.box(2.7, 0.95, 1.25, dim(0xb3aa9a, -7), 0, 1.65, -DEEP + 0.9).box(3.0, 0.28, 1.5, dim(0xc4bba9, -7), 0, 2.25, -DEEP + 0.9);
  skull(k, 0, 1.75, -DEEP + 1.58, 0.75, dim(0xc4bba9, -5));
}

/** The old wall of the Crypt, laid bare by the miners: an arch of cut stone, skull and banners, in the living rock. */
function cryptGate(rng: () => number): { rock: THREE.BufferGeometry; dark: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const [k, dark, glow] = [new Kit(), new Kit(), new Kit()];
  const [R, SPRING] = [3.9, 2.9]; // the arch's radius, and where it starts from
  const pale = () => PALE[Math.floor(rng() * PALE.length)];
  // Courses of stone, open under the arch, their ends and top broken off.
  for (let row = 0; row < 11; row++) {
    const y = 0.4 + row * 0.8;
    const most = 8.2 - Math.max(0, row - 5) * 0.75;
    for (let i = -7; i <= 7; i++) {
      const x = i * 1.25 + (row % 2 ? 0.6 : 0);
      if (Math.abs(x) > most + rng() * 0.8) continue;
      const over = y + 0.4 - SPRING;
      if (over <= 0 ? Math.abs(x) < R + 0.55 : Math.hypot(Math.max(0, Math.abs(x) - 0.5), over) < R + 0.3) continue;
      k.box(1.2, 0.76, 0.95 + rng() * 0.12, pale(), x, y, -0.35, 0, (rng() - 0.5) * 0.03);
    }
  }
  // The arch itself: two pillars and a ring of wedges, the keystone a skull.
  for (const e of [-1, 1]) {
    k.box(1.5, 0.6, 1.6, 0x978e80, e * (R + 0.25), 0.3, 0.1).box(1.35, 0.4, 1.45, 0xc4bba9, e * (R + 0.25), SPRING - 0.1, 0.1);
    for (let i = 0; i < 3; i++) k.box(1.05, 0.7, 1.15, PALE[(i + 2) % 4], e * (R + 0.25), 0.95 + i * 0.72, 0.1, 0, (rng() - 0.5) * 0.04);
  }
  for (let i = 0; i < 13; i++) {
    const a = ((i + 0.5) / 13) * Math.PI;
    k.box(0.98, 0.92, 1.15, i % 2 ? 0xb3aa9a : 0xa1988a, Math.cos(a) * (R + 0.25), SPRING + 0.1 + Math.sin(a) * (R + 0.25), 0.1, 0, 0, a);
  }
  skull(k, 0, SPRING + R + 0.75, 0.85, 1.7);
  // Torn banners with a skull on each.
  for (const e of [-1, 1]) {
    k.add(cyl(0.05, 0.05, 1.7, 6), IRON, e * 6.35, 5.5, 0.35, 0, 0, Math.PI / 2);
    for (let i = 0; i < 4; i++) k.box(0.36, 3.0 - [0.1, 0.5, 0.2, 0.75][i], 0.05, i % 2 ? TEAL : TEAL_DARK, e * 6.35 - 0.54 + i * 0.36, 5.45 - (3.0 - [0.1, 0.5, 0.2, 0.75][i]) / 2, 0.36 + (i % 2) * 0.02);
    skull(k, e * 6.35, 4.5, 0.42, 0.62, BONE);
  }
  // Fire bowls on stone stands: green flames.
  for (const e of [-1, 1]) {
    k.box(1.0, 0.3, 1.0, 0x8b8276, e * 5.3, 0.15, 2.0).box(0.62, 1.1, 0.62, 0xa89f90, e * 5.3, 0.8, 2.0).add(cyl(0.32, 0.62, 0.42, 8), IRON, e * 5.3, 1.55, 2.0);
    for (const [dx, dz, h] of [[0, 0, 1.1], [0.2, 0.1, 0.7], [-0.2, -0.05, 0.75]]) glow.add(new THREE.ConeGeometry(0.2, h, 5), 0xffffff, e * 5.3 + dx, 1.7 + h / 2, 2.0 + dz);
  }
  // The rock it was dug out of, and stones pulled from the wall.
  const tint = () => [0x4d4470, 0x584e7e, 0x443c64, 0x62588a][Math.floor(rng() * 4)];
  for (const e of [-1, 1]) for (const [x, y, z, r] of [[9.6, 1.2, 0.2, 2.2], [12.4, 1.0, 0.9, 2.3], [9.4, 4.0, -0.6, 2.2], [12.6, 4.2, -1.0, 2.8], [8.4, 6.8, -0.9, 2.1], [11.4, 7.6, -2.0, 2.8], [14.8, 2.2, 1.4, 2.4]]) boulder(k, rng, tint(), e * (x + rng() * 0.3), y, z, r);
  for (const [x, y, z, r] of [[-5.6, 9.2, -0.8, 2.0], [5.7, 9.3, -0.8, 2.1], [-2.4, 10.4, -1.0, 2.2], [2.5, 10.5, -1.0, 2.2], [0, 11.2, -1.8, 2.4]]) boulder(k, rng, tint(), x, y, z, r);
  for (const [x, z, t, y] of [[-5.9, 4.0, 0.4, 0.33], [-5.2, 4.7, 1.2, 0.33], [-5.6, 4.3, 0.8, 0.96], [6.1, 4.6, 0.3, 0.33], [5.3, 5.3, -0.5, 0.33]]) k.box(1.1, 0.64, 0.8, pale(), x, y, z, 0, t);
  cryptView(dark, rng);
  return { rock: k.build(), dark: shadeInside(dark.build()), glow: glow.build() };
}

/** The Miners' Post, between the Crystal Cave and the Crypt: lodgings, a shaft and rails in a great cavern, where the miners broke through into something old. */
export function minersPost(o: Outpost, seed: number): OutpostWorks {
  const rng = mulberry32(seed ^ 0x314e);
  const y = yard(o);
  const { works: w, put, light, fire, person } = y;
  const gz = o.gate.z - o.z;

  greatFire(y, rng, BARK);
  put(boardwalk(rng, o.r - 1, 6.2), 0, 0);
  put(boardwalk(rng, -6.2, gz + 6), 0, 0);

  // Lodgings either side.
  for (const [x, z, turn, W, D, H] of [[-15.5, 10.5, 1.05, 7.0, 4.6, 2.7], [15.8, 9.5, -1.1, 6.0, 4.4, 2.6]]) {
    const { body, lit } = bunkhouse(rng, W, D, H);
    put(body, x, z, turn, 4.6, [-W * 0.33, -0.6, D * 0.42], [0, -0.6, D * 0.42], [W * 0.33, -0.6, D * 0.42], [-W * 0.33, 0.7, D * 0.4], [0, 0.7, D * 0.4], [W * 0.33, 0.7, D * 0.4]);
    light(lit, x, z, turn, 0xffb24a);
    const [cx, cz] = [W * 0.3, -D * 0.2];
    w.smoke.push({ x: o.x + x + cx * Math.cos(turn) + cz * Math.sin(turn), y: H + 3.0, z: o.z + z - cx * Math.sin(turn) + cz * Math.cos(turn) });
  }

  // The gate: a timbered frame, a stone wall to either side.
  put(gateway(), 0, o.r - 3.6, 0, 0, [-3.1, 0, 0.5], [3.1, 0, 0.5]);
  const hung = new Kit();
  for (const e of [-1, 1]) hung.add(cyl(0.12, 0.15, 0.36, 6), 0xffffff, e * 3.72, 3.76, 0.1);
  light(hung.build(), 0, o.r - 3.6, 0, 0xffc460);
  fire(0, 3.7, o.r - 3.2, 0, 16, 13, 0);
  for (const e of [-1, 1]) {
    put(drystone(rng, 6), e * 5.8, o.r - 3.4, -e * 0.16, 0, [-1.5, 0, 0.6], [-0.5, 0, 0.6], [0.5, 0, 0.6], [1.5, 0, 0.6]);
    y.vault(0.98);
  }

  // The shaft, its headframe and its turning wheel.
  const [hx, hz, ht] = [-11.5, -17, 0.65];
  const head = headframe();
  put(head.body, hx, hz, ht, 3.2, [0, 0, 2.3], [0, 4.2, 1.0]);
  light(head.ore, hx, hz, ht, VIOLET);
  w.wheels.push({ geo: wheel(), x: o.x + hx, y: FRAME + 0.75, z: o.z + hz, turn: ht + Math.PI / 2, speed: 0.9 });
  fire(hx, 2.4, hz, 0, 14, 11, 0, 0xb98aff);

  // Rails from the working tunnel, past the bench, over the road to the shaft.
  const [tx, tz] = [24.6, -10.5];
  put(tunnel(rng), tx, tz, -Math.PI / 2 + 0.25, 0, [-1.9, 0, 0.7], [1.9, 0, 0.7], [0, -0.9, 1.2]);
  const v = (x: number, z: number) => new THREE.Vector3(x, 0, z);
  put(rails(rng, [v(tx + 0.8, tz), v(20, -11.2), v(14, -12.4), v(7, -13.4), v(0, -14), v(-5, -14.8), v(-8, -15.7)]), 0, 0);
  for (const [x, z, turn, full] of [[19.2, -11.4, 0.17, 1], [-6.4, -15.2, 0.3, 1], [9.4, -13.1, 0.15, 0]]) {
    const t = tub(rng, !!full);
    put(t.body, x, z, turn, 0, [-0.45, 0, 0.75], [0.45, 0, 0.75]);
    if (t.ore) light(t.ore, x, z, turn, x > 0 ? BLUE : VIOLET);
  }
  const bench = sorting(rng);
  put(bench.body, 14.4, -17.8, -0.5, 2.4, [-1.3, 0, 0.8], [0, 0, 0.8], [1.3, 0, 0.8]);
  for (const [geo, color] of bench.ore) light(geo, 14.4, -17.8, -0.5, color);

  // The great vein in the west wall, and its scaffold.
  const seam = vein(rng);
  const [sx, sz, st] = [-23.8, 0.6, Math.PI / 2 - 0.05];
  put(seam.body, sx, sz, st, 0, [-1.6, -0.2, 1.3], [0, -0.2, 1.5], [1.6, -0.2, 1.3], [3.4, 0.2, 1.2]);
  light(seam.ore, sx, sz, st, VIOLET);
  fire(sx + 1.4, 2.0, sz, 0, 26, 15, 0, 0xb070ff);

  // A stove, a table, stores.
  const s = stove();
  put(s.body, -8.6, 14.6, 0.35, 0, [-0.2, 0, 0.75], [0.25, 0, 0.75]);
  light(s.lit, -8.6, 14.6, 0.35, 0xff7a24);
  fire(-8.4, 0.7, 15.3, 0, 12, 9, 0.4);
  w.smoke.push({ x: o.x - 8.35, y: 3.7, z: o.z + 14.3 });
  put(table(), -10.4, 18.4, 0.25, 0, [-0.8, 0, 1.0], [0.8, 0, 1.0]);
  y.vault(0.92);
  put(stores(rng), 9.2, 19.4, -0.3, 0, [-0.8, 0.1, 0.7], [0.2, 0.2, 0.8], [1.1, 0, 0.5]);
  put(stores(rng), -18.8, -8.6, 1.1, 0, [-0.8, 0.1, 0.7], [0.2, 0.2, 0.8], [1.1, 0, 0.5]);
  const props = new Kit();
  for (let row = 0; row < 3; row++) for (let i = 0; i < 5 - row; i++) log(props, 2.6, 0.2, (i + row) % 2 ? BARK : 0x87603b, 0, 0.21 + row * 0.34, -0.8 + row * 0.2 + i * 0.4);
  put(props.build(), 21.2, 3.2, 1.45, 0, [-0.8, 0, 0.9], [0.8, 0, 0.9]);
  y.vault(1);
  const chock = new Kit().add(cyl(0.12, 0.1, 0.02, 8), LOG_END, 0, 0.01, 0);
  boulder(chock, rng, 0x584e7e, 0, 0.35, 0, 0.75);
  boulder(chock, rng, 0x443c64, 0.7, 0.2, 0.3, 0.45);
  put(chock.build(), 21.6, -3.4, 0, 0, [0, 0, 0.8]);
  const loose = new Kit();
  shard(loose, -0.15, 0.7, 0.1, 0.6, 0.3);
  shard(loose, 0.2, 0.7, 0, 0.42, -0.35);
  light(loose.build(), 21.6, -3.4, 0, BLUE);

  // Room for more to come.
  put(plot(rng, 4.6, 3.4), 16.5, 17.6, -0.75, 0, [0, -0.7, 1.0]);

  lanterns(y, [[-3, 14.5], [3, 9.6], [-3, -9.6], [3, -17.5], [-3, -21.8]]);

  // The way on, into the Crypt.
  const gate = cryptGate(rng);
  put(gate.rock, 0, gz - 0.2, 0, 0, [-5.3, 2, 0.6], [5.3, 2, 0.6]);
  light(gate.glow, 0, gz - 0.2, 0, 0x4dffa8);
  fire(0, 2.4, gz + 1.8, 0, 26, 17, 0, 0x6dffb0);
  w.dark = { geo: gate.dark, x: o.x, z: o.gate.z - 0.2 };

  guards(y, [2.3, o.r - 1.9, 0.12], [3.7, gz + 3.4, 0.3]);
  person('foreman', 'stand', 11.7, -15.6, -0.6);
  person('miner', 'chop', sx + 2.3, sz - 0.9, -Math.PI / 2);
  person('miner', 'chop', 20.4, -2.7, 2.1);
  person('hauler', 'walk', 9, 5, 0, [8, -10.6]);
  person('elder', 'sit', Math.sin(3.98) * 3.85, Math.cos(3.98) * 3.85, 3.98 - Math.PI);
  person('cook', 'stir', -8.1, 15.75, -2.85);
  return w;
}
