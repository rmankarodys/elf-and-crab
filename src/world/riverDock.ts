import * as THREE from 'three';
import { mulberry32 } from '../util/rng';
import { fallenKing, kingsHammer, kingsWake } from './fallenKing';
import { boardwalk, stores } from './minersPost';
import { sluiceGate } from './outpostGates';
import {
  BARK, BARK_DARK, IRON, PLANK, PLANK_DARK, RED, ROCK, ROCK_DARK, barrel, beam, boulder, cyl, greatFire, guards, lanterns, log, lump, pine, plot, solidBox,
  yard, type OutpostWorks, type Yard,
} from './outpostKit';
import { CLIMB, SHORE, type Outpost } from './outposts';
import { Kit } from './works';

const [SAIL, SAIL_DARK, ROPE] = [0xe4d6b4, 0xc2ae86, 0xcbb890];
const [HULL, HULL_DARK, PAINT] = [0x8a5a34, 0x62402a, 0x2f7f88];
const FISH = [0x8fb4c0, 0xa8c4c4, 0xc98a6a];

const pick = (rng: () => number, of: readonly number[]) => of[Math.floor(rng() * of.length)];

/** A hull along z, its bow to the north: `long` × `wide` m, its sides `high`. */
function hull(k: Kit, long: number, wide: number, high: number, trim: number): void {
  const at = (u: number) => (wide / 2) * Math.pow(Math.max(0, Math.sin(Math.PI * (0.16 + u * 0.84))), 0.62); // half its width, stern (0) to bow (1)
  const n = Math.round(long / 0.9);
  for (let i = 0; i < n; i++) {
    const [u0, u1] = [i / n, (i + 1) / n];
    const [z0, z1] = [long / 2 - u0 * long, long / 2 - u1 * long];
    const lift = (u: number) => 0.45 * high * (2 * u - 0.9) ** 4;
    for (const e of [-1, 1]) for (let row = 0; row < 3; row++) {
      const w = 0.72 + row * 0.14;
      const [x0, x1] = [e * at(u0) * w, e * at(u1) * w];
      const mid = (lift(u0) + lift(u1)) / 2;
      k.box(0.12, high / 3 + 0.04, Math.hypot(x1 - x0, z1 - z0) + 0.06, row === 2 ? trim : i % 2 ? HULL : HULL_DARK, (x0 + x1) / 2, mid + (high * (row + 0.5)) / 3, (z0 + z1) / 2, 0, Math.atan2(x1 - x0, z1 - z0), 0);
    }
    k.box(at((u0 + u1) / 2) * 1.5, 0.08, z0 - z1, i % 2 ? PLANK : PLANK_DARK, 0, high * 0.42, (z0 + z1) / 2);
  }
  k.box(at(0) * 1.9, high, 0.14, HULL_DARK, 0, high * 0.62, long / 2);
  beam(k, [0, 0, -long / 2 + 0.2], [0, high * 1.9, -long / 2 - 0.35], 0.13, HULL_DARK);
}

/** The river barge: a mast with its sail half furled, a cabin, cargo. */
function barge(rng: () => number): { body: THREE.BufferGeometry; lit: THREE.BufferGeometry } {
  const k = new Kit();
  hull(k, 11.5, 4.2, 1.5, PAINT);
  k.add(cyl(0.2, 0.13, 8.4, 8), BARK, 0, 4.7, -1).add(cyl(0.1, 0.1, 5.6, 7), BARK_DARK, 0, 7.4, -1, 0, 0, Math.PI / 2);
  for (let i = 0; i < 9; i++) k.box(0.58, 2.4 + Math.sin(i * 1.3) * 0.12, 0.07, i % 3 === 1 ? SAIL_DARK : SAIL, (i - 4) * 0.58, 6.1, -0.94 + Math.sin((i / 8) * Math.PI) * 0.5, 0.12);
  k.box(1.2, 1.2, 0.05, PAINT, 0, 6.2, -0.36, 0.12);
  for (const e of [-1, 1]) for (const z of [-4.8, 3]) beam(k, [0, 8.4, -1], [e * (z < 0 ? 0.5 : 1.7), 1.5, z], 0.025, ROPE);
  k.box(0.7, 0.4, 0.03, RED, 0.36, 8.7, -1);
  // The cabin at the stern, a rudder, crates and barrels before the mast.
  k.box(2.5, 1.5, 2.4, PLANK, 0, 1.5, 3.5).box(2.9, 0.14, 2.8, HULL_DARK, 0, 2.32, 3.5).box(0.8, 1.2, 0.08, HULL_DARK, 0.3, 1.35, 2.28);
  k.box(0.14, 2.2, 0.9, HULL_DARK, 0, 0.9, 6.1);
  barrel(k, -0.8, 0.66, 0.6, 0.9);
  barrel(k, -0.2, 0.66, 1.1, 0.8);
  k.box(0.9, 0.9, 0.9, PLANK_DARK, 0.75, 1.1, 0.5, 0, 0.3).box(0.8, 0.7, 0.8, PLANK, 0.1, 1.0, -2.8, 0, -0.2);
  for (let i = 0; i < 3; i++) k.add(new THREE.SphereGeometry(0.36, 8, 6).scale(1, 0.75, 1), 0xb8a47a, (i - 1) * 0.6, 0.95, -2.1 - rng() * 0.2);
  return { body: k.build(), lit: new Kit().box(0.5, 0.42, 0.05, 0xffffff, -0.6, 1.65, 2.28).add(cyl(0.12, 0.14, 0.3, 6), 0xffffff, 0, 2.6, -5.9).build() };
}

function rowboat(): THREE.BufferGeometry {
  const k = new Kit();
  hull(k, 4.2, 1.7, 0.62, 0xb8503a);
  for (const z of [-0.8, 0.6]) k.box(1.4, 0.08, 0.34, PLANK, 0, 0.5, z);
  for (const e of [-1, 1]) {
    beam(k, [e * 0.3, 0.62, 1.4], [e * 0.55, 0.72, -1.5], 0.035, BARK);
    k.box(0.2, 0.05, 0.6, PLANK, e * 0.57, 0.73, -1.7);
  }
  return k.build();
}

/** A landing stage out over the water, along x from its shore end at 0. */
function pier(rng: () => number, long: number): THREE.BufferGeometry {
  const k = new Kit();
  for (let x = 0.2; x < long; x += 0.44) k.box(0.4, 0.1, 2.5 + rng() * 0.2, pick(rng, [PLANK, PLANK_DARK, 0x84613f]), x, 0.44, 0, 0, (rng() - 0.5) * 0.04);
  for (let x = 0.6; x <= long; x += 2.6) for (const e of [-1, 1]) k.add(cyl(0.17, 0.15, 1.7, 7), BARK_DARK, x, 0.4, e * 1.25).add(new THREE.TorusGeometry(0.18, 0.05, 4, 9).rotateX(Math.PI / 2), ROPE, x, 0.95, e * 1.25);
  k.add(cyl(0.09, 0.07, 2.4, 6), BARK, long - 0.4, 1.6, -1.1);
  return k.build();
}

/** The boatman's house: planks on a stone foot, a roof of reeds, a porch to the south with an oar and a ring over the door. */
function boathouse(rng: () => number, w: number, d: number): { body: THREE.BufferGeometry; lit: THREE.BufferGeometry } {
  const [k, lit, high] = [new Kit(), new Kit(), 2.9];
  k.box(w + 0.2, 0.5, d + 0.2, ROCK_DARK, 0, 0.25, 0);
  for (const e of [-1, 1]) {
    for (let i = 0, n = Math.round(w / 0.42); i < n; i++) k.box(w / n - 0.03, high, 0.12, pick(rng, [0x6f8f94, 0x64838a, 0x7a999c]), (i + 0.5) * (w / n) - w / 2, 0.5 + high / 2, (e * d) / 2);
    for (let i = 0, n = Math.round(d / 0.42); i < n; i++) k.box(0.12, high, d / n - 0.03, pick(rng, [0x6f8f94, 0x64838a, 0x7a999c]), (e * w) / 2, 0.5 + high / 2, (i + 0.5) * (d / n) - d / 2);
    for (const x of [-1, 1]) k.box(0.28, high + 0.3, 0.28, SAIL, (x * w) / 2, 0.5 + high / 2, (e * d) / 2);
  }
  const rise = d * 0.44;
  for (const e of [-1, 1]) for (let i = 0; i < 6; i++) k.box(0.13, rise / 6, d * (1 - (i + 0.5) / 6), i % 2 ? 0x64838a : 0x6f8f94, e * (w / 2 - 0.05), 0.5 + high + (rise * (i + 0.5)) / 6, 0);
  const slope = Math.atan2(rise, d / 2);
  const long = Math.hypot(rise, d / 2) + 0.7;
  for (const e of [-1, 1]) for (let c = 0; c < 5; c++) {
    const at = ((c + 0.5) / 5) * long;
    k.box(w + 1.1 + rng() * 0.1, 0.24, long / 5 + 0.18, [0xa88a50, 0x98793f, 0xb4965a][c % 3], 0, 0.62 + high + rise - Math.sin(slope) * at + (5 - c) * 0.03, e * Math.cos(slope) * at, e * (slope - 0.05));
  }
  log(k, w + 1.3, 0.16, 0x7a5a30, 0, 0.85 + high + rise, 0);
  const f = d / 2 + 0.08;
  k.box(1.4, 2.3, 0.14, SAIL, 0, 1.65, f).box(1.1, 2.05, 0.12, 0xa8482f, 0, 1.55, f + 0.06).add(lump(0.06), 0xd8a848, 0.38, 1.5, f + 0.16);
  k.box(w, 0.14, 1.7, PLANK_DARK, 0, 0.42, f + 0.85).box(1.5, 0.2, 0.5, PLANK, 0, 0.16, f + 1.9);
  k.add(new THREE.TorusGeometry(0.42, 0.13, 7, 16), RED, 0, 3.25, f + 0.1).add(new THREE.TorusGeometry(0.42, 0.135, 7, 4, 0.5), SAIL, 0, 3.25, f + 0.1);
  for (const e of [-1, 1]) {
    k.box(1.1, 1.0, 0.12, SAIL, e * w * 0.32, 2.0, f);
    lit.box(0.86, 0.76, 0.05, 0xffffff, e * w * 0.32, 2.0, f + 0.05);
    k.box(0.06, 0.78, 0.05, SAIL, e * w * 0.32, 2.0, f + 0.09).box(1.2, 0.2, 0.32, HULL, e * w * 0.32, 1.4, f + 0.16);
    for (let i = 0; i < 4; i++) k.add(lump(0.12), [0xe06a5a, 0xf0c050, 0x6a9a4a, 0xe8e2f4][i], e * w * 0.32 + (i - 1.5) * 0.25, 1.58, f + 0.18);
    k.add(cyl(0.09, 0.09, 2.6, 6), BARK, e * (w / 2 - 0.2), 1.75, f + 1.55);
  }
  k.box(w + 0.6, 0.12, 2.0, 0x98793f, 0, 3.05, f + 0.95, 0.2);
  beam(k, [w * 0.5 + 0.2, 0.3, f + 0.9], [w * 0.5 + 0.05, 3.1, f + 0.2], 0.04, BARK);
  k.add(cyl(0.3, 0.36, 2.6, 6), ROCK, -w * 0.28, 1.4 + high + rise * 0.7, -d * 0.2);
  return { body: k.build(), lit: lit.build() };
}

/** Fish drying on a rack, and a net hung beside them. */
function dryingRack(rng: () => number): THREE.BufferGeometry {
  const k = new Kit();
  for (const x of [-2, 0, 2]) for (const e of [-1, 1]) beam(k, [x, 0, e * 0.6], [x, 2.2, 0], 0.06, BARK);
  for (const y of [1.4, 2.15]) beam(k, [-2.2, y, y < 2 ? 0.24 : 0], [2.2, y, y < 2 ? 0.24 : 0], 0.045, BARK_DARK);
  for (let i = 0; i < 7; i++) {
    const [x, c, y] = [-1.75 + i * 0.29, pick(rng, FISH), 1.12];
    k.add(new THREE.OctahedronGeometry(0.24, 0).scale(0.42, 1.1, 0.22), c, x, y, 0.26).add(new THREE.ConeGeometry(0.11, 0.18, 3), c, x, y - 0.3, 0.26);
  }
  for (let i = 0; i < 8; i++) k.box(0.02, 1.7 - Math.abs(i - 3.5) * 0.12, 0.02, ROPE, 0.35 + i * 0.23, 1.3, 0.06);
  for (let i = 0; i < 6; i++) k.box(1.7, 0.02, 0.02, ROPE, 1.15, 2.0 - i * 0.27, 0.06);
  for (let i = 0; i < 4; i++) k.add(lump(0.09), i % 2 ? RED : SAIL, 0.5 + i * 0.43, 0.5, 0.08);
  return k.build();
}

/** The landing crane, a crate on its hook. */
function crane(): THREE.BufferGeometry {
  const k = new Kit().box(1.9, 0.4, 1.9, ROCK_DARK, 0, 0.2, 0).add(cyl(0.28, 0.22, 5.2, 8), BARK, 0, 2.9, 0);
  beam(k, [-1.4, 4.6, 0], [4.2, 6.2, 0], 0.17, BARK_DARK);
  beam(k, [0, 2.4, 0], [2.4, 5.5, 0], 0.12, BARK);
  beam(k, [4.1, 6.1, 0], [4.1, 3.0, 0], 0.03, ROPE);
  beam(k, [4.1, 6.1, 0], [0.2, 1.4, 0.5], 0.025, ROPE);
  k.box(1.1, 0.95, 1.1, PLANK, 4.1, 2.1, 0, 0, 0.3).box(1.18, 0.1, 1.18, PLANK_DARK, 4.1, 2.5, 0, 0, 0.3).box(1.18, 0.1, 1.18, PLANK_DARK, 4.1, 1.7, 0, 0, 0.3);
  k.add(cyl(0.34, 0.34, 1.1, 9), PLANK_DARK, 0, 1.3, 0.6, 0, 0, Math.PI / 2).box(0.08, 0.9, 0.08, IRON, 0.62, 1.5, 0.6, 0.6).box(0.9, 0.8, 0.9, ROCK, -1.3, 4.3, 0);
  return k.build();
}

/** The river light: a white tower with red bands, its fire never out. */
function riverLight(): { body: THREE.BufferGeometry; lamp: THREE.BufferGeometry } {
  const k = new Kit().add(cyl(2.0, 1.8, 0.7, 10), ROCK_DARK, 0, 0.35, 0);
  for (let i = 0; i < 6; i++) k.add(cyl(1.5 - i * 0.12, 1.38 - i * 0.12, 1.25, 10), i % 2 ? 0xa8412f : 0xd8cfbb, 0, 1.3 + i * 1.25, 0);
  k.box(0.9, 1.7, 0.2, HULL_DARK, 0, 1.5, 1.42).box(0.4, 0.7, 0.2, 0x2a2622, 0, 4.6, 1.12);
  k.add(cyl(1.2, 1.2, 0.2, 10), PLANK_DARK, 0, 8.25, 0).add(new THREE.TorusGeometry(1.12, 0.05, 4, 14).rotateX(Math.PI / 2), IRON, 0, 8.95, 0).add(new THREE.ConeGeometry(1.15, 1.2, 10), 0xa8412f, 0, 10.5, 0).add(lump(0.16), 0xd8a848, 0, 11.2, 0);
  for (let i = 0; i < 6; i++) k.box(0.08, 1.6, 0.08, IRON, Math.sin(i * 1.047) * 0.75, 9.1, Math.cos(i * 1.047) * 0.75);
  return { body: k.build(), lamp: new Kit().add(cyl(0.5, 0.5, 1.2, 8), 0xffffff, 0, 9.1, 0).build() };
}

/** The dock's gate: two masts, a beam, an anchor hanging from it. */
function mastGate(): THREE.BufferGeometry {
  const way = new Kit();
  for (const e of [-1, 1]) {
    way.add(cyl(0.34, 0.26, 5.6, 8), BARK, e * 3.2, 2.8, 0).add(new THREE.TorusGeometry(0.34, 0.08, 5, 10).rotateX(Math.PI / 2), ROPE, e * 3.2, 1.4, 0).add(lump(0.34), 0xa8412f, e * 3.2, 5.7, 0);
    for (let i = 0; i < 5; i++) way.box(0.6, 0.4, 0.03, [RED, SAIL, PAINT][i % 3], e * (3.0 - i * 0.6), 4.45 - Math.sin((i / 5) * 3) * 0.3, 0.3, 0, 0, Math.PI / 4);
  }
  beam(way, [-3.7, 5, 0], [3.7, 5, 0], 0.2, BARK_DARK);
  way.add(cyl(0.08, 0.08, 1.7, 6), IRON, 0, 5.9, 0.1).add(new THREE.TorusGeometry(0.62, 0.1, 5, 12, Math.PI), IRON, 0, 5.75, 0.1, 0, 0, Math.PI).box(0.9, 0.12, 0.12, IRON, 0, 6.5, 0.1).add(new THREE.TorusGeometry(0.17, 0.05, 5, 10), IRON, 0, 6.85, 0.1);
  return way.build();
}

/** The end of the Great Bridge on this side: two old gateposts, a few metres of roadway, then nothing. It leads off to the north of itself. */
function bridgehead(rng: () => number): THREE.BufferGeometry {
  const k = new Kit();
  const stone = [0x8f8f92, 0x828389, 0x9a9a9b, 0x777a82];
  for (const e of [-1, 1]) {
    for (let i = 0; i < 6; i++) k.box(1.3 - i * 0.05, 0.86, 1.3 - i * 0.05, stone[i % 4], e * 3.4, 0.43 + i * 0.86, 0, 0, (rng() - 0.5) * 0.05);
    k.box(1.6, 0.3, 1.6, 0xaaa9a6, e * 3.4, 5.3, 0).add(new THREE.ConeGeometry(0.9, 1.1, 4), stone[1], e * 3.4, 6, 0, 0, Math.PI / 4).box(0.1, 0.1, 0.8, IRON, e * 3.4, 4.6, 0.7);
  }
  for (let z = 2.4; z > -2.2; z -= 0.95) for (let x = -2.6; x < 2.6; x += 1.32) if (z > -0.8 || rng() < 0.55) k.box(1.24, 0.12, 0.88, pick(rng, stone), x + 0.6, 0.06, z, 0, (rng() - 0.5) * 0.06);
  // Barred off, and what fell stacked beside it.
  for (const y of [0.7, 1.3]) k.box(5.6, 0.18, 0.1, y > 1 ? RED : SAIL, 0, y, -1.1, 0, 0, 0.03);
  for (const x of [-2.2, 2.2]) k.box(0.16, 1.7, 0.16, BARK_DARK, x, 0.85, -1.1);
  for (let i = 0; i < 6; i++) boulder(k, rng, pick(rng, stone), (rng() - 0.5) * 5, 0.3, -2.4 - rng() * 0.8, 0.5 + rng() * 0.5);
  return k.build();
}

/**
 * The dock as it's seen from the broken bridge, on the ravine's far rim `rim` m from the fire: its gate, the
 * boathouses with their windows lit, the river light, and the river falling over the edge into the mist.
 */
export function dockAfar({ put, light, fire }: Yard, rng: () => number, rim: number): void {
  put(mastGate(), 0, rim - 4.4);
  put(boardwalk(rng, 9, -9), 0, rim - 10);
  for (const [x, z, w, d, turn] of [[-13, -9.5, 6.4, 4.8, 0.3], [-25, -12, 5.2, 4, 0.55]] as const) {
    const house = boathouse(rng, w, d);
    put(house.body, x, rim + z, turn);
    light(house.lit, x, rim + z, turn, 0xffb24a);
  }
  fire(-12, 2.2, rim - 5.4, 0, 16, 14, 0);
  const tower = riverLight();
  put(tower.body, 9.6, rim - 8.4, -0.2);
  light(tower.lamp, 9.6, rim - 8.4, 0, 0xffe08a);
  fire(9.6, 9.2, rim - 8.4, 4.2, 34, 28, 0);
  // The river comes down past it, and over.
  const [river, foam] = [new Kit(), new Kit()];
  river.box(11, 0.1, 21, 0x3f7f92, 0, 0.06, -7);
  // (It leans out, clear of the rock.)
  for (let i = 0; i < 22; i++) {
    const [x, wide, out] = [-5.2 + i * 0.495, 0.5 + rng() * 0.12, Math.sin(i * 0.9) * 0.16];
    river.box(wide, 20, 0.3, pick(rng, [0x5fa3b4, 0x559aac, 0x6bb0c0]), x, -9.7, 5.4 + out, -0.2);
    if (i % 3 === 1) foam.box(0.12 + rng() * 0.14, 7 + rng() * 8, 0.1, 0xffffff, x, -7 - rng() * 3, 5.1 + out, -0.2);
    foam.box(0.4 + rng() * 0.4, 0.12, 0.4, 0xffffff, x, 0.12, 3.2 + rng() * 0.3);
  }
  put(river.build(), 24, rim);
  light(foam.build(), 24, rim, 0, 0xa8d4dc);
  for (const e of [-1, 1]) {
    const bank = new Kit();
    for (let i = 0; i < 5; i++) boulder(bank, rng, pick(rng, [ROCK, ROCK_DARK, 0x59625a]), (rng() - 0.5) * 1.6, 0.4, 0.2 - i * 3.2, 0.9 + rng() * 0.8);
    put(bank.build(), 24 + e * 6.6, rim);
  }
  for (const [x, z, h] of [[-33, -6, 9], [-19, -16, 8], [-6.6, -15, 9.5], [15.4, -14, 8.5], [34, -6, 9], [40, -12, 10], [-42, -10, 10], [-52, -6, 8.5], [52, -8, 9]]) put(pine(rng, h), x, rim + z);
  for (const x of [-4.4, 4.4]) {
    put(new Kit().add(cyl(0.12, 0.1, 2.6, 6), BARK, 0, 1.3, 0).box(0.44, 0.08, 0.44, IRON, 0, 2.98, 0).build(), x, rim - 2.4);
    light(new Kit().box(0.3, 0.4, 0.3, 0xffffff, 0, 2.76, 0).build(), x, rim - 2.4, 0, 0xffc460);
  }
  fire(0, 2.8, rim - 2.4, 0, 18, 16, 0);
}

/** The River Dock, between the Orc Fort and the Flooded Hall: boatmen, a barge at the quay, and the old sluice the river runs into. */
export function riverDock(o: Outpost, seed: number): OutpostWorks {
  const rng = mulberry32(seed ^ 0xd0c4);
  const y = yard(o);
  const { works: w, put, light, fire, person } = y;
  const gz = o.gate.z - o.z;

  greatFire(y, rng, BARK);
  put(boardwalk(rng, o.r + 1, 6.4), 0, 0);
  put(boardwalk(rng, -6.4, gz + 6), 0, 0);

  put(mastGate(), 0, o.r - 3.6, 0, 0, [-3.2, 0, 0.5], [3.2, 0, 0.5]);

  // The secret passage: steps cut in the rock, up from the fort. (The land lifts them; each is tipped to lie level.)
  const [steps, slope] = [new Kit(), CLIMB.high / 20];
  for (let i = 0; i < 26; i++) steps.box(5.8 + rng() * 0.3, 0.3, 0.84, pick(rng, [ROCK, 0x756f66, 0x8d877c]), 0, 0.06, (i - 12.5) * 0.86, -Math.atan(slope), (rng() - 0.5) * 0.03);
  put(steps.build(), 0, o.r + 15);
  for (const [x, z] of [[-2.5, 8], [2.5, 17]]) {
    const torch = new Kit();
    beam(torch, [0, 0, 0], [0, 2.1, 0], 0.08, BARK_DARK);
    put(torch.add(cyl(0.12, 0.24, 0.3, 7), IRON, 0, 2.2, 0).build(), x, o.r + z);
    fire(x, 2.5, o.r + z, 1.1, 15, 13, 0, 0xff9040);
  }

  // The river, the quay along it, and what's moored there.
  w.water = { x0: o.x + SHORE.x + 0.1, x1: o.x + SHORE.x + 46, z0: o.z - SHORE.z, z1: o.z + SHORE.z };
  const quay = new Kit();
  for (let z = -20; z <= 20; z += 0.46) quay.box(1.9, 0.1, 0.42, pick(rng, [PLANK, PLANK_DARK, 0x84613f]), 0, 0.09, z, 0, (rng() - 0.5) * 0.03);
  for (let z = -20; z <= 20; z += 2.5) quay.add(cyl(0.2, 0.18, 1.6, 7), BARK_DARK, 0.95, 0.35, z).add(new THREE.TorusGeometry(0.21, 0.055, 4, 9).rotateX(Math.PI / 2), ROPE, 0.95, 0.85, z);
  log(quay, 40, 0.17, BARK, 0.95, 0.16, 0, Math.PI / 2);
  put(quay.build(), SHORE.x - 0.7, 0);
  const b = barge(rng);
  put(b.body, 21.9, -1.4, 0.04);
  light(b.lit, 21.9, -1.4, 0.04, 0xffc460);
  fire(20.6, 1.9, -1.4, 0, 12, 11, 0);
  put(pier(rng, 9), SHORE.x - 0.4, -12.6);
  put(rowboat(), 21.4, -9.6, 0.5);
  put(rowboat(), 24.6, -15.6, -1.1);
  light(new Kit().add(cyl(0.13, 0.16, 0.36, 6), 0xffffff, 0, 2.95, 0).build(), SHORE.x + 8.2, -13.7, 0, 0xffc460);
  // The Fallen King, upstream, his face to the quay; his hammer behind him. A boat lies by him, its lantern on his cheek.
  put(fallenKing(seed), 34, 14.5, -Math.PI / 2 - 0.12);
  put(kingsWake(seed), 34, 14.5, -Math.PI / 2 - 0.12);
  put(kingsHammer(seed), 40, -13, -0.7);
  put(rowboat(), 24.4, 19.6, 0.35);
  light(new Kit().add(cyl(0.13, 0.16, 0.36, 6), 0xffffff, 0, 1.0, 0).build(), 23.9, 18.1, 0, 0xffc460);
  fire(25.4, 2.2, 16.6, 0, 30, 18, 0);
  // The far bank, dim.
  const bank = new Kit();
  for (let i = 0; i < 16; i++) boulder(bank, rng, pick(rng, [0x4c5650, 0x3f4a48, 0x59625a]), rng() * 4, 0.6 + rng(), (i - 7.5) * 4.6, 2 + rng() * 1.6, 1.1);
  put(bank.build(), 48, 0);
  for (let i = 0; i < 6; i++) put(pine(rng, 7 + rng() * 4), 45 + rng() * 5, (i - 2.5) * 11, 0);

  // Where the boatmen live and work.
  const house = boathouse(rng, 6.4, 4.8);
  put(house.body, -16, -14.4, 0.75, 4.6, ...solidBox(6.8, 5.2, 1.3), [-1.9, 3.2, 0.7], [1.9, 3.2, 0.7]);
  light(house.lit, -16, -14.4, 0.75, 0xffb24a);
  w.smoke.push({ x: o.x - 17.9, y: 7.2, z: o.z - 13.8 });
  const shed = boathouse(rng, 5.2, 4);
  put(shed.body, -17.4, 9.6, 1.5, 4, ...solidBox(5.6, 4.4, 1.2), [-1.5, 2.8, 0.7], [1.5, 2.8, 0.7]);
  light(shed.lit, -17.4, 9.6, 1.5, 0xffb24a);
  const tower = riverLight();
  put(tower.body, 11.6, -19.4, -0.4, 1.6, [0, 0, 2.1]);
  light(tower.lamp, 11.6, -19.4, 0, 0xffe08a);
  fire(11.6, 9.2, -19.4, 3.2, 30, 24, 0);

  put(crane(), 14.6, 5.6, -0.15, 0, [0, 0, 1.3]);
  put(stores(rng), 11, 17.4, -0.3, 0, [-0.8, 0.1, 0.7], [0.2, 0.2, 0.8], [1.1, 0, 0.5]);
  put(stores(rng), -20.6, 0.6, 1.4, 0, [-0.8, 0.1, 0.7], [0.2, 0.2, 0.8], [1.1, 0, 0.5]);
  put(dryingRack(rng), -8.8, 15.8, 0.35, 0, [-1.6, 0, 0.7], [0, 0, 0.7], [1.6, 0, 0.7]);
  put(dryingRack(rng), -7.6, -17.8, 0.2, 0, [-1.6, 0, 0.7], [0, 0, 0.7], [1.6, 0, 0.7]);
  // Yesterday's catch.
  const catch_ = new Kit();
  for (const [x, z] of [[0, 0], [1.1, 0.3]]) {
    catch_.add(cyl(0.5, 0.6, 0.5, 10), PLANK_DARK, x, 0.25, z).add(cyl(0.61, 0.61, 0.07, 10), IRON, x, 0.42, z);
    for (let i = 0; i < 6; i++) catch_.add(new THREE.OctahedronGeometry(0.24, 0).scale(1.2, 0.4, 0.5), pick(rng, FISH), x + (rng() - 0.5) * 0.5, 0.54 + rng() * 0.1, z + (rng() - 0.5) * 0.5, 0, rng() * 3, 0.2);
  }
  put(catch_.build(), 14.4, -10.2, 0.2, 0, [0.5, 0.1, 1.0]);
  // Where the Great Bridge came in, before it broke.
  put(bridgehead(rng), -22.4, 5, Math.PI / 2, 0, [-3.4, 0, 0.9], [3.4, 0, 0.9], [0, -2.4, 1.5]);
  light(new Kit().box(0.3, 0.46, 0.3, 0xffffff, -3.4, 4.2, 0.7).box(0.3, 0.46, 0.3, 0xffffff, 3.4, 4.2, 0.7).build(), -22.4, 5, Math.PI / 2, 0xffc460);
  put(plot(rng, 4.4, 3.2), -13.6, 18, 0.7, 0, [0, -0.7, 1.0]);

  for (const [x, z, h] of [[-22.8, -7.4, 9], [-23.6, 14.6, 8], [-5.6, 23.2, 7.5], [6.6, 23, 8.5], [-7.4, -23.4, 8]]) put(pine(rng, h), x, z, 0, 0, [0, 0, 0.7]);
  lanterns(y, [[-3, 14.5], [3, 9.6], [-3, -10], [3, -15], [-3, -21.4]]);

  const gate = sluiceGate(rng);
  put(gate.rock, 0, gz - 0.2, 0, 0, [-5.9, 1.4, 0.8], [5.9, 1.4, 0.8]);
  light(gate.glow, 0, gz - 0.2, 0, 0xffc460);
  fire(0, 2.6, gz + 2, 0, 26, 17, 0, 0x8fe0ea);
  w.dark = { geo: gate.dark, x: o.x, z: o.gate.z - 0.2 };

  guards(y, [2.3, o.r - 1.9, 0.12], [3.7, gz + 3.8, 0.3]);
  person('fisher', 'stand', -12.2, -11, 0.7);
  person('fisher', 'stand', 15.4, -7.4, 1.3);
  person('hauler', 'walk', 12, 10.6, 0, [7.6, -9.6]);
  person('cook', 'stand', -7.2, 13.8, 2.9);
  person('elder', 'sit', Math.sin(3.98) * 3.85, Math.cos(3.98) * 3.85, 3.98 - Math.PI);
  return w;
}
