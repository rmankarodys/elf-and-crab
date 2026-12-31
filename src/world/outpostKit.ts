import { logBlocks, type Log } from './logs';
import * as THREE from 'three';
import type { Circle } from '../game/combat';
import type { FolkPlan } from '../player/folk';
import { Kit } from './works';

/** What every outpost is made with: the great fire, lanterns, guards, and the shapes they share. */

/** What stands in an outpost, for the level to put up (dungeon.ts). */
export interface OutpostWorks {
  /** Built things, each one shape; `wide`: how far from its middle (m) it can hide someone (0: too low to). */
  still: { geo: THREE.BufferGeometry; x: number; z: number; turn: number; wide: number }[];
  /** One building in several parts: what's `r` m round (x, z) goes up with the land there in one piece. */
  building?: { x: number; z: number; r: number };
  /** Things that glow, in the same place as their building. */
  lit: { geo: THREE.BufferGeometry; x: number; z: number; turn: number; color: number }[];
  /** Wheels, turning about their own middle (radians a second). */
  wheels: { geo: THREE.BufferGeometry; x: number; y: number; z: number; turn: number; speed: number; mill?: true }[];
  /** What's seen of the next level through the way on: it brings its own light. */
  dark: { geo: THREE.BufferGeometry; x: number; z: number } | null;
  blocks: Circle[];
  /** Low enough to jump over: the seats round the fire. */
  logs: Log[];
  /** `size` 0: a light with no flame to see. `color`: of the light (else a warm fire's). */
  fires: { x: number; y: number; z: number; size: number; intensity: number; reach: number; loud: number; color?: number }[];
  smoke: { x: number; y: number; z: number }[];
  folk: FolkPlan[];
  /** Where the jeweller stands. */
  jeweller?: { x: number; z: number };
  /** A painted picture (a file in public/art) on something standing there: `y` its middle, `out` how far before the thing's own middle; it clears away as that does (`wide`). */
  picture?: { file: string; x: number; y: number; z: number; out: number; turn: number; w: number; h: number; wide: number };
  /** A river, level with the shore, flowing south. */
  water?: { x0: number; x1: number; z0: number; z1: number };
  /** Mist lying deep in a ravine. */
  mist?: { x0: number; x1: number; z0: number; z1: number };
}

export const [BARK, BARK_DARK, LOG_END, PLANK, PLANK_DARK] = [0x7b5533, 0x5d3f26, 0xc79a62, 0x94683f, 0x6d4a2c];
export const [HIDE, HIDE_LIGHT, HIDE_DARK] = [0xb98d5d, 0xd9b684, 0x8a6440];
export const [ROCK, ROCK_DARK, MOSS] = [0x827d74, 0x5f5b56, 0x6c8a3a];
export const [IRON, BONE, RED] = [0x3b3a40, 0xe6dcc2, 0xa8382e];

export const cyl = (r1: number, r2: number, h: number, n = 7) => new THREE.CylinderGeometry(r2, r1, h, n);
export const lump = (r: number) => new THREE.IcosahedronGeometry(r, 0);

/** A log along x with pale sawn ends. */
export function log(k: Kit, long: number, r: number, color: number, x: number, y: number, z: number, ry = 0): void {
  k.add(cyl(r, r, long, 8), color, x, y, z, 0, ry, Math.PI / 2);
  for (const e of [-1, 1]) k.add(cyl(r * 0.84, r * 0.84, 0.02, 8), LOG_END, x + Math.cos(ry) * e * (long / 2 + 0.005), y, z - Math.sin(ry) * e * (long / 2 + 0.005), 0, ry, Math.PI / 2);
}

export function barrel(k: Kit, x: number, y: number, z: number, s = 1): void {
  k.add(cyl(0.3 * s, 0.37 * s, 0.42 * s, 10), PLANK, x, y + 0.21 * s, z).add(cyl(0.37 * s, 0.3 * s, 0.42 * s, 10), PLANK, x, y + 0.63 * s, z);
  for (const h of [0.16, 0.68]) k.add(cyl(0.355 * s, 0.355 * s, 0.06, 10), IRON, x, y + h * s, z);
  k.add(cyl(0.27 * s, 0.27 * s, 0.02, 10), PLANK_DARK, x, y + 0.85 * s, z);
}

/** A plot marked out for something to come: pegs, a rope, and timber laid ready. */
export function plot(rng: () => number, w: number, d: number): THREE.BufferGeometry {
  const k = new Kit();
  const corners = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [x / 2, z / 2]);
  corners.forEach(([x, z], i) => {
    const [x2, z2] = corners[(i + 1) % 4];
    k.add(cyl(0.07, 0.06, 0.95, 5), BARK, x, 0.42, z, (rng() - 0.5) * 0.2, 0, (rng() - 0.5) * 0.2).box(0.24, 0.16, 0.02, RED, x + 0.12, 0.8, z);
    if (i === 2) return; // (open to the south)
    const along = Math.atan2(z2 - z, x2 - x);
    const long = Math.hypot(x2 - x, z2 - z);
    for (const e of [0.25, 0.75]) k.add(cyl(0.018, 0.018, long / 2, 4), BONE, x + (x2 - x) * e, 0.64, z + (z2 - z) * e, 0, -along, Math.PI / 2 + (e < 0.5 ? -0.05 : 0.05));
  });
  for (let i = 0; i < 5; i++) log(k, w * 0.62, 0.17, i % 2 ? BARK : BARK_DARK, (rng() - 0.5) * 0.3, i < 3 ? 0.17 : 0.46, -d * 0.24 + (i < 3 ? i * 0.36 : 0.18 + (i - 3) * 0.36));
  for (let i = 0; i < 4; i++) k.box(w * 0.5, 0.07, 0.3, i % 2 ? PLANK : PLANK_DARK, w * 0.05, 0.05 + i * 0.075, d * 0.24, 0, (rng() - 0.5) * 0.12);
  return k.build();
}

const lamppost = (): THREE.BufferGeometry => new Kit().add(cyl(0.09, 0.07, 2.7, 6), BARK, 0, 1.35, 0).add(cyl(0.05, 0.05, 0.8, 5), BARK_DARK, 0.3, 2.55, 0, 0, 0, Math.PI / 2).add(new THREE.ConeGeometry(0.2, 0.16, 6), IRON, 0.6, 2.4, 0).add(cyl(0.12, 0.12, 0.04, 6), IRON, 0.6, 2.02, 0).build();
const lamp = (): THREE.BufferGeometry => new Kit().add(cyl(0.1, 0.13, 0.32, 6), 0xffffff, 0.6, 2.2, 0).build();

/** A rough boulder. */
export function boulder(k: Kit, rng: () => number, color: number, x: number, y: number, z: number, r: number, tall = 1): void {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.getAttribute('position');
  const [a, b] = [rng() * 6, rng() * 6];
  for (let i = 0; i < p.count; i++) {
    const [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)];
    const n = r * (1 + 0.16 * Math.sin(px * 4 + a) + 0.16 * Math.sin(py * 5 + pz * 3 + b));
    p.setXYZ(i, px * n, py * n * tall, pz * n);
  }
  k.add(g, color, x, y, z, (rng() - 0.5) * 0.5, rng() * 3, (rng() - 0.5) * 0.5);
}

/** Nothing lights what's seen of the next level, so its faces are shaded here: bright toward the camp, dark away from it. */
export function shadeInside(inside: THREE.BufferGeometry): THREE.BufferGeometry {
  const [p, tone] = [inside.getAttribute('position'), inside.getAttribute('color')];
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const from = new THREE.Vector3(-0.55, 0.62, 0.56);
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    const n = b.fromBufferAttribute(p, i + 1).sub(a).cross(c.fromBufferAttribute(p, i + 2).sub(a)).normalize();
    const f = 0.74 + 0.36 * n.dot(from);
    for (let j = i; j < i + 3; j++) tone.setXYZ(j, tone.getX(j) * f, tone.getY(j) * f, tone.getZ(j) * f);
  }
  return inside;
}

/** Puts things up in an outpost: everything is given from the middle of its square. */
export interface Yard {
  works: OutpostWorks;
  /** (`blocks`, what can't be walked through, are given in the thing's own directions.) */
  put(geo: THREE.BufferGeometry, x: number, z: number, turn?: number, wide?: number, ...blocks: [x: number, z: number, r: number][]): void;
  /** What was put down last can be vaulted, `high` m up: over its long sides, if its blocks stand in a row. */
  vault(high: number): void;
  light(geo: THREE.BufferGeometry, x: number, z: number, turn: number, color: number): void;
  fire(x: number, y: number, z: number, size: number, intensity: number, reach: number, loud: number, color?: number): void;
  person(look: FolkPlan['look'], task: FolkPlan['task'], x: number, z: number, turn: number, to?: [number, number]): void;
}

export function yard(o: { x: number; z: number }): Yard {
  const works: OutpostWorks = { still: [], lit: [], wheels: [], dark: null, blocks: [], logs: [], fires: [], smoke: [], folk: [] };
  let last = 0;
  return {
    works,
    put: (geo, x, z, turn = 0, wide = 0, ...blocks) => {
      works.still.push({ geo, x: o.x + x, z: o.z + z, turn, wide });
      last = works.blocks.length;
      for (const [bx, bz, r] of blocks) works.blocks.push({ x: o.x + x + bx * Math.cos(turn) + bz * Math.sin(turn), z: o.z + z - bx * Math.sin(turn) + bz * Math.cos(turn), radius: r });
    },
    vault: (high) => {
      const row = works.blocks.slice(last);
      const [a, b] = [row[0], row[row.length - 1]];
      const long = Math.hypot(b.x - a.x, b.z - a.z);
      const vault = { high, piece: row, ...(long > 0.1 ? { along: { x: (b.x - a.x) / long, z: (b.z - a.z) / long } } : {}) };
      for (const c of row) c.vault = vault;
    },
    light: (geo, x, z, turn, color) => void works.lit.push({ geo, x: o.x + x, z: o.z + z, turn, color }),
    fire: (x, y, z, size, intensity, reach, loud, color) => void works.fires.push({ x: o.x + x, y, z: o.z + z, size, intensity, reach, loud, ...(color === undefined ? {} : { color }) }),
    person: (look, task, x, z, turn, to) => void works.folk.push({ look, task, x: o.x + x, z: o.z + z, turn, ...(to ? { to: { x: o.x + to[0], z: o.z + to[1] } } : {}) }),
  };
}

/** The great fire in the middle that heals, ringed with stones, and logs to sit on. */
export function greatFire({ works, put, light, fire }: Yard, rng: () => number, seats: number): void {
  const hearth = new Kit();
  for (let i = 0; i < 12; i++) hearth.add(lump(0.3 + rng() * 0.1), i % 2 ? ROCK : ROCK_DARK, Math.sin((i / 12) * 6.283) * 1.25, 0.12, Math.cos((i / 12) * 6.283) * 1.25, rng(), rng(), rng());
  for (let i = 0; i < 6; i++) hearth.add(cyl(0.13, 0.1, 1.7, 6), i % 2 ? BARK_DARK : 0x3a2a1e, Math.sin(i * 1.047) * 0.42, 0.62, Math.cos(i * 1.047) * 0.42, -Math.cos(i * 1.047) * 0.62, 0, Math.sin(i * 1.047) * 0.62);
  put(hearth.build(), 0, 0, 0, 0, [0, 0, 1.5]);
  works.blocks[works.blocks.length - 1].low = true; // (shots fly through the flames)
  const flame = (n: number, r: number, h: number, wide: number) => {
    const k = new Kit();
    for (let i = 0; i < n; i++) k.add(new THREE.ConeGeometry(wide, h * (0.75 + rng() * 0.4), 5), 0xffffff, Math.sin((i / n) * 6.283) * r, 0.25 + h * 0.45, Math.cos((i / n) * 6.283) * r, (rng() - 0.5) * 0.3, rng() * 3, (rng() - 0.5) * 0.3);
    return k.build();
  };
  light(flame(6, 0.38, 1.25, 0.3), 0, 0, 0, 0xff6a1c);
  light(flame(3, 0.14, 1.75, 0.24), 0, 0, 0, 0xffc040);
  fire(0, 1.15, 0, 3.4, 34, 26, 1);
  for (const a of [0.85, 2.3, 3.98, 5.43]) {
    const seat = new Kit();
    log(seat, 2.1, 0.27, seats, 0, 0.27, 0);
    put(seat.build(), Math.sin(a) * 3.9, Math.cos(a) * 3.9, a);
    const at = works.still[works.still.length - 1];
    const lying: Log = { x: at.x, z: at.z, yaw: a, long: 2.1, high: 0.54, birch: false, far: 2.6 }; // (not into the fire)
    works.logs.push(lying);
    works.blocks.push(...logBlocks(lying));
  }
}

/** How close to the front of his bench he can be talked to (m). */
export const JEWELLER_REACH = 2.6;

/** The jeweller at his bench: a dwarf of the forge who travels with his tools. The same open spot is kept for him in every outpost from the Old Chapel on. */
export function jeweller({ works, put, light, fire, person }: Yard): void {
  const [x, z] = [-8, 7.5];
  const GOLD = 0xe0b04a;
  const bench = new Kit().box(1.9, 0.1, 0.72, PLANK, 0, 0.72, 0).box(1.7, 0.42, 0.06, PLANK_DARK, 0, 0.46, 0.27);
  for (const a of [-1, 1]) for (const b of [-1, 1]) bench.box(0.1, 0.7, 0.1, BARK_DARK, a * 0.85, 0.35, b * 0.27);
  // A purple cloth with rings on it, a little anvil, a vice and a box of stones.
  bench.box(0.72, 0.02, 0.5, 0x6a3a7a, 0.08, 0.78, 0.04);
  for (const [i, c] of [0xd8323a, 0x3a78e0, 0x4fc060].entries()) bench.add(new THREE.TorusGeometry(0.055, 0.016, 5, 12), GOLD, -0.12 + i * 0.2, 0.85, 0.1).add(new THREE.OctahedronGeometry(0.036, 0), c, -0.12 + i * 0.2, 0.925, 0.1);
  bench.box(0.12, 0.12, 0.12, IRON, -0.62, 0.83, 0.02).box(0.3, 0.07, 0.14, IRON, -0.62, 0.92, 0.02);
  bench.box(0.3, 0.12, 0.24, BARK, 0.72, 0.83, 0.02).box(0.3, 0.02, 0.24, GOLD, 0.72, 0.95, -0.12, -1.1);
  for (let i = 0; i < 5; i++) bench.add(new THREE.OctahedronGeometry(0.045, 0), [0xd8323a, 0x3a78e0, 0xf0c040, 0x4fc060, 0xb060e0][i], 0.63 + (i % 3) * 0.09, 0.91, -0.02 + (i > 2 ? 0.08 : 0), 0, i, 0);
  // His sign: a great gilded ring on a post.
  bench.add(cyl(0.06, 0.05, 2.1, 6), BARK, 1.25, 1.05, -0.1).add(new THREE.TorusGeometry(0.24, 0.05, 6, 16), GOLD, 1.25, 2.25, -0.1);
  put(bench.build(), x, z + 0.75, 0, 0, [-0.6, 0, 0.45], [0, 0, 0.45], [0.6, 0, 0.45], [1.25, -0.1, 0.2]);
  light(new Kit().add(new THREE.OctahedronGeometry(0.14, 0), 0xffffff, 1.25, 2.6, -0.1).build(), x, z + 0.75, 0, 0xff9ecb);
  fire(x + 1.25, 2.6, z + 1.2, 0, 9, 8, 0, 0xffc890);
  person('jeweller', 'stand', x, z, 0);
  const at = works.folk[works.folk.length - 1];
  works.blocks.push({ x: at.x, z: at.z, radius: 0.4 });
  works.jeweller = { x: at.x, z: at.z };
}

/** Lanterns on posts along the road. */
export function lanterns({ put, light, fire }: Yard, at: [number, number][]): void {
  for (const [x, z] of at) {
    const turn = x < 0 ? 0 : Math.PI;
    put(lamppost(), x, z, turn, 0, [0, 0, 0.2]);
    light(lamp(), x, z, turn, 0xffc460);
    fire(x + (x < 0 ? 0.6 : -0.6), 2.2, z, 0.9, 11, 11, 0);
  }
}

/** A pair of soldiers at each gate: how far to either side, how far north or south, and how much they turn in. */
export function guards({ works, person }: Yard, ...gates: [x: number, z: number, turn: number][]): void {
  for (const [x, z, turn] of gates) for (const e of [-1, 1]) {
    person('soldier', 'guard', e * x, z, -e * turn);
    const at = works.folk[works.folk.length - 1];
    works.blocks.push({ x: at.x, z: at.z, radius: 0.4 });
  }
}

/** A round beam from `a` to `b`. */
export function beam(k: Kit, a: readonly [number, number, number], b: readonly [number, number, number], r: number, color: number, end = r): void {
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
  const way = to.clone().sub(from);
  const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()));
  k.add(cyl(r, end, way.length(), 6), color, (from.x + to.x) / 2, (from.y + to.y) / 2, (from.z + to.z) / 2, e.x, e.y, e.z);
}

/** Slabs laid along the road (z from `from` down to `to`), `wide` m across. */
export function paving(rng: () => number, from: number, to: number, wide: number, colors: readonly number[]): THREE.BufferGeometry {
  const k = new Kit();
  for (let z = from; z > to; z -= 0.95) {
    const cut = (rng() - 0.5) * wide * 0.4;
    for (const [a, b] of [[-wide / 2, cut], [cut, wide / 2]]) k.box(b - a - 0.08, 0.08, 0.87, colors[Math.floor(rng() * colors.length)], (a + b) / 2 + (rng() - 0.5) * 0.1, 0.035 + rng() * 0.02, z, 0, (rng() - 0.5) * 0.04);
  }
  return k.build();
}

/** A ring of slabs round the fire, for the road to come into. */
export function pavedRing(rng: () => number, colors: readonly number[]): THREE.BufferGeometry {
  const k = new Kit();
  for (const r of [2.2, 5.1, 6.1]) for (let i = 0, n = Math.round(r * 5.2); i < n; i++) k.box(1.12, 0.08, 0.9, colors[Math.floor(rng() * colors.length)], Math.sin((i / n) * 6.283) * r, 0.03 + rng() * 0.025, Math.cos((i / n) * 6.283) * r, 0, (i / n) * 6.283 + (rng() - 0.5) * 0.06);
  return k.build();
}

/** A tree with nothing on it, about `h` m high. */
export function bareTree(rng: () => number, h: number, color: number): THREE.BufferGeometry {
  const k = new Kit();
  const grow = (x: number, y: number, z: number, long: number, r: number, lean: number, way: number, left: number) => {
    const to = [x + Math.sin(way) * Math.sin(lean) * long, y + Math.cos(lean) * long, z + Math.cos(way) * Math.sin(lean) * long] as const;
    beam(k, [x, y, z], to, r, color, r * 0.66);
    if (left) for (let i = 0, n = left > 1 ? 3 : 2; i < n; i++) grow(...to, long * (0.58 + rng() * 0.16), r * 0.62, Math.min(1.35, lean + 0.35 + rng() * 0.4), way + (i / n) * 6.283 + rng(), left - 1);
  };
  grow(0, -0.1, 0, h * 0.4, h * 0.045, 0.08, rng() * 6, 3);
  return k.build();
}

/** A pine, about `h` m high. */
export function pine(rng: () => number, h: number): THREE.BufferGeometry {
  const k = new Kit().add(cyl(h * 0.045, h * 0.03, h * 0.4, 6), BARK_DARK, 0, h * 0.18, 0);
  for (let i = 0; i < 4; i++) k.add(new THREE.ConeGeometry(h * (0.25 - i * 0.047), h * 0.34, 7), [0x2f4a34, 0x365540, 0x3e6047, 0x48704f][i], 0, h * (0.36 + i * 0.18), 0, 0, rng() * 3);
  return k.build();
}

/** A ridge tent of stitched hides or canvas, open to the south. */
export function fieldTent(rng: () => number, w: number, d: number, h: number, cloth: readonly number[]): THREE.BufferGeometry {
  const k = new Kit();
  const slope = Math.atan2(h, w / 2);
  const long = Math.hypot(h, w / 2) + 0.25;
  for (const e of [-1, 1]) for (let i = 0; i < 5; i++) k.box(long, 0.06, d / 5 - 0.02, cloth[Math.floor(rng() * cloth.length)], e * w * 0.255, h * 0.49, -d / 2 + (i + 0.5) * (d / 5), 0, 0, -e * slope);
  for (const z of [-1, 1]) for (const e of [-1, 1]) beam(k, [e * w * 0.52, 0, (z * d) / 2], [-e * 0.18, h + 0.4, (z * d) / 2], 0.07, BARK);
  for (let i = 0; i < 6; i++) k.box(0.1, h * (0.95 - Math.abs(i - 2.5) * 0.3), 0.04, cloth[i % cloth.length], (i - 2.5) * w * 0.14, h * (0.95 - Math.abs(i - 2.5) * 0.3) * 0.5, -d / 2 + 0.1);
  k.box(w * 0.8, h * 0.8, 0.05, 0x120e0c, 0, h * 0.38, -d / 2 + 0.2).box(w * 0.5, 0.18, d * 0.6, HIDE_DARK, 0, 0.1, 0).box(w * 0.42, 0.1, d * 0.5, cloth[0], 0, 0.22, 0);
  return k.build();
}

/** Something standing on a grid of circles too big to walk through: `w` × `d` m, `r` each. */
export function solidBox(w: number, d: number, r = 0.9): [number, number, number][] {
  const out: [number, number, number][] = [];
  const [nx, nz] = [Math.max(1, Math.ceil((w - r) / (r * 1.5))), Math.max(1, Math.ceil((d - r) / (r * 1.5)))];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) out.push([nx > 1 ? -w / 2 + r + (i * (w - 2 * r)) / (nx - 1) : 0, nz > 1 ? -d / 2 + r + (j * (d - 2 * r)) / (nz - 1) : 0, r]);
  return out;
}
