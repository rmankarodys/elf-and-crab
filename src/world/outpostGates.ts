import * as THREE from 'three';
import { BONE, IRON, PLANK, PLANK_DARK, beam, boulder, cyl, lump, shadeInside } from './outpostKit';
import { Kit } from './works';

/** The ways on from the later outposts, and what's seen of the next level through each. They open to the south. */

export interface WayOn {
  rock: THREE.BufferGeometry;
  /** Seen through it: brings its own light. */
  dark: THREE.BufferGeometry;
  glow: THREE.BufferGeometry;
}

const DEEP = 16;
type Tint = (color: number, z: number) => number;

/** Colours sinking into `haze` the further back they lie. */
function haze(color: number, near: number, bright: number): Tint {
  const [c, far] = [new THREE.Color(), new THREE.Color(color)];
  return (tint, z) => c.set(tint).lerp(far, near + (0.9 - near) * Math.min(1, Math.max(0, -z / DEEP))).multiplyScalar(bright).getHex();
}

const pick = (rng: () => number, of: readonly number[]) => of[Math.floor(rng() * of.length)];

/** Courses of cut stone with an arch through them, on pillars; the top broken off. */
function archway(k: Kit, rng: () => number, stone: readonly number[], trim: number, high: number): void {
  const [R, SPRING] = [3.9, 2.9];
  for (let row = 0; row < high; row++) {
    const y = 0.4 + row * 0.8;
    const most = 8.6 - Math.max(0, row - 5) * 0.55;
    for (let i = -7; i <= 7; i++) {
      const x = i * 1.25 + (row % 2 ? 0.6 : 0);
      if (Math.abs(x) > most + rng() * 0.6) continue;
      const over = y + 0.4 - SPRING;
      if (over <= 0 ? Math.abs(x) < R + 0.55 : Math.hypot(Math.max(0, Math.abs(x) - 0.5), over) < R + 0.3) continue;
      k.box(1.2, 0.76, 0.95 + rng() * 0.12, pick(rng, stone), x, y, -0.35, 0, (rng() - 0.5) * 0.03);
    }
  }
  for (const e of [-1, 1]) {
    k.box(1.5, 0.6, 1.6, stone[1], e * (R + 0.25), 0.3, 0.1).box(1.35, 0.4, 1.45, trim, e * (R + 0.25), SPRING - 0.1, 0.1);
    for (let i = 0; i < 3; i++) k.box(1.05, 0.7, 1.15, stone[i % stone.length], e * (R + 0.25), 0.95 + i * 0.72, 0.1);
  }
  for (let i = 0; i < 13; i++) {
    const a = ((i + 0.5) / 13) * Math.PI;
    k.box(0.98, 0.92, 1.15, i % 2 ? trim : stone[0], Math.cos(a) * (R + 0.25), SPRING + 0.1 + Math.sin(a) * (R + 0.25), 0.1, 0, 0, a);
  }
}

/** The rock on either side, and over it if `over`. */
function crags(k: Kit, rng: () => number, tints: readonly number[], over: boolean): void {
  for (const e of [-1, 1]) for (const [x, y, z, r] of [[9.6, 1.2, 0.2, 2.2], [12.4, 1.0, 0.9, 2.3], [9.4, 4.0, -0.6, 2.2], [12.6, 4.2, -1.0, 2.8], [8.8, 6.6, -0.9, 2.0], [11.4, 7.4, -2.0, 2.7], [14.8, 2.2, 1.4, 2.4]]) boulder(k, rng, pick(rng, tints), e * (x + rng() * 0.3), y, z, r);
  if (over) for (const [x, y, z, r] of [[-5.6, 9.2, -0.8, 2.0], [5.7, 9.3, -0.8, 2.1], [-2.4, 10.4, -1.0, 2.2], [2.5, 10.5, -1.0, 2.2], [0, 11.2, -1.8, 2.4]]) boulder(k, rng, pick(rng, tints), x, y, z, r);
}

const flames = (glow: Kit, x: number, y: number, z: number, s = 1) => {
  for (const [dx, dz, h] of [[0, 0, 1.1], [0.2, 0.1, 0.7], [-0.2, -0.05, 0.75]]) glow.add(new THREE.ConeGeometry(0.2 * s, h * s, 5), 0xffffff, x + dx * s, y + (h * s) / 2, z + dz * s);
};

/** The orcs' stockade: great stakes, a beam with skulls and torn plum banners. Beyond it, their war camp at night. */
export function warCampGate(rng: () => number): WayOn {
  const [k, dark, glow] = [new Kit(), new Kit(), new Kit()];
  const wood = [0x6b4a30, 0x5a3d28, 0x7a5638];
  for (const e of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const [x, h] = [e * (4.5 + i * 0.95), 5.6 + rng() * 1.1 - i * 0.12];
      k.add(cyl(0.5, 0.44, h, 7), pick(rng, wood), x, h / 2 - 0.1, (rng() - 0.5) * 0.3 + i * 0.1, 0, rng() * 3, (rng() - 0.5) * 0.05).add(new THREE.ConeGeometry(0.44, 1.2, 7), 0x9a7048, x, h + 0.45, i * 0.1);
    }
    for (const y of [1.5, 3.9]) beam(k, [e * 4.2, y, 0.55], [e * 12.4, y, 1.35], 0.14, 0x4a3222);
    k.add(cyl(0.72, 0.6, 7.4, 8), 0x5a3d28, e * 3.95, 3.7, 0.2).add(new THREE.ConeGeometry(0.62, 1.7, 8), 0x9a7048, e * 3.95, 8.2, 0.2);
    for (const y of [1.6, 4.6]) k.add(new THREE.TorusGeometry(0.72, 0.11, 5, 12).rotateX(Math.PI / 2), IRON, e * 3.95, y, 0.2);
    // Tusks curving in from the posts.
    for (let i = 0; i < 4; i++) beam(k, [e * (3.4 - i * 0.42), 5.0 + [0, 0.5, 0.8, 0.9][i], 0.7 + i * 0.1], [e * (2.98 - i * 0.42), 5.0 + [0.5, 0.8, 0.9, 0.75][i], 0.8 + i * 0.1], 0.24 - i * 0.055, BONE, 0.185 - i * 0.055);
    for (let i = 0; i < 4; i++) k.box(0.4, 3.0 - [0.1, 0.6, 0.25, 0.8][i], 0.06, i % 2 ? 0x5b1f4c : 0x7a2a64, e * 6.4 - 0.6 + i * 0.4, 5.3 - (3.0 - [0.1, 0.6, 0.25, 0.8][i]) / 2, 1.2);
    k.box(1.8, 0.14, 0.14, 0x4a3222, e * 6.4, 5.35, 1.2);
    k.add(cyl(0.3, 0.2, 1.5, 6), 0x4a3222, e * 5.3, 0.75, 2).add(cyl(0.3, 0.6, 0.4, 8), IRON, e * 5.3, 1.6, 2);
    flames(glow, e * 5.3, 1.75, 2);
  }
  beam(k, [-4.9, 6.7, 0.2], [4.9, 6.7, 0.2], 0.42, 0x4a3222);
  for (const [x, s] of [[0, 1.5], [-2.1, 0.8], [2.1, 0.8]]) {
    k.add(new THREE.IcosahedronGeometry(0.5 * s, 1), BONE, x, 6.8, 0.75).box(0.5 * s, 0.34 * s, 0.4 * s, 0xcfc4a6, x, 6.35 - s * 0.1, 0.85);
    for (const e of [-1, 1]) k.add(lump(0.13 * s), 0x1a0f12, x + e * 0.2 * s, 6.78, 0.75 + 0.42 * s).add(new THREE.ConeGeometry(0.13 * s, 0.8 * s, 5), 0xb89a6a, x + e * 0.62 * s, 7.1, 0.75, 0, 0, -e * 0.7);
  }
  crags(k, rng, [0x4d4640, 0x5a5048, 0x443d3a], false);

  const dim = haze(0x4a2018, 0.12, 0.85);
  dark.box(16, 0.06, DEEP + 2, 0x4a3022, 0, 0.02, -DEEP / 2 - 0.4);
  for (let i = 0; i < 26; i++) dark.box(0.5 + rng(), 0.05, 0.4 + rng() * 0.6, dim(pick(rng, [0x6b4a30, 0x5a3a26]), -8), (rng() - 0.5) * 9, 0.06, -1 - rng() * 14, 0, rng() * 3);
  dark.box(24, 13, 0.1, 0x5a1f1c, 0, 6.4, -DEEP - 2.4).box(24, 5, 0.1, 0x8a3420, 0, 2.4, -DEEP - 2.3).box(24, 2.6, 0.1, 0xc85a24, 0, 1.2, -DEEP - 2.2);
  for (let i = 0; i < 24; i++) dark.add(cyl(0.42, 0.38, 3.8, 6), dim(0x5a3d28, -10), -10 + i * 0.86, 1.9 + rng() * 0.4, -DEEP + 1).add(new THREE.ConeGeometry(0.38, 1, 6), dim(0x7a5638, -10), -10 + i * 0.86, 4.5, -DEEP + 1);
  // The chieftain's hall over the stakes, its windows alight.
  dark.box(6, 7.5, 0.6, 0x2a1418, 1.2, 3.8, -DEEP - 0.6).add(new THREE.ConeGeometry(4.8, 3.2, 4), 0x35181c, 1.2, 9, -DEEP - 1, 0, Math.PI / 4);
  for (const x of [-0.4, 1.2, 2.8]) dark.box(0.6, 1.3, 0.1, 0xffb040, x, 6, -DEEP - 0.2);
  for (const e of [-1, 1]) for (const z of [-3.6, -9.4]) {
    // Hide tents, a fire between them, a banner over each.
    dark.add(new THREE.ConeGeometry(2.3, 3.8, 7), dim(z < -5 ? 0x9a5a34 : 0xa86a3c, z), e * 5.2, 1.9, z).box(1.0, 1.8, 0.1, 0x1a0c0a, e * 4.0, 0.9, z + 1.55, 0, -e * 0.6);
    for (let i = 0; i < 3; i++) beam(dark, [e * 5.2, 3.5, z], [e * 5.2 + Math.sin(i * 2.1) * 0.6, 4.7, z + Math.cos(i * 2.1) * 0.6], 0.06, dim(0x4a3222, z));
    beam(dark, [e * 3.1, 0, z + 2.2], [e * 3.1, 4.2, z + 2.2], 0.08, dim(0x4a3222, z));
    dark.box(1.1, 1.7, 0.06, dim(0x8a2f70, z), e * 3.1, 3.2, z + 2.3);
  }
  for (const [x, z] of [[-1.9, -6.3], [2.2, -11.8]]) {
    for (let i = 0; i < 6; i++) dark.add(lump(0.24), dim(0x6a5a50, z), x + Math.sin(i) * 0.8, 0.1, z + Math.cos(i) * 0.8);
    for (const [h, r, c] of [[1.7, 0.45, 0xff6a1c], [1.2, 0.26, 0xffd050]]) dark.add(new THREE.ConeGeometry(r, h, 6), c, x, h / 2, z + (c === 0xff6a1c ? 0 : 0.24));
  }
  return { rock: k.build(), dark: shadeInside(dark.build()), glow: glow.build() };
}

/** The Flooded Hall's old sluice: mossy stone, a raised grate, water trickling out over the sill. */
export function sluiceGate(rng: () => number): WayOn {
  const [k, dark, glow] = [new Kit(), new Kit(), new Kit()];
  archway(k, rng, [0x5d6f74, 0x4f6066, 0x68797c, 0x566a5e], 0x7d9092, 11);
  // The grate, wound up into the arch, on its chains; the wheel that winds it.
  for (let i = -4; i <= 4; i++) k.box(0.16, 1.7, 0.16, 0x6a4a38, i * 0.72, 5.75 - Math.abs(i) * 0.14, 0.2).add(new THREE.ConeGeometry(0.12, 0.4, 4).rotateX(Math.PI), IRON, i * 0.72, 4.72 - Math.abs(i) * 0.14, 0.2);
  for (const y of [5.2, 6]) k.box(6.2 - (y - 5) * 1.4, 0.16, 0.2, 0x6a4a38, 0, y, 0.2);
  for (const e of [-1, 1]) {
    beam(k, [e * 1.6, 6.4, 0.5], [e * 5.4, 3.2, 1.3], 0.05, IRON);
    k.add(new THREE.TorusGeometry(0.8, 0.12, 6, 14), 0x8a5a3a, e * 5.9, 2.5, 1.4);
    for (let i = 0; i < 3; i++) k.box(1.6, 0.1, 0.1, 0x8a5a3a, e * 5.9, 2.5, 1.4, 0, 0, i * 1.047);
    k.box(0.5, 2.4, 0.5, 0x4f6066, e * 5.9, 1.2, 0.9);
    // Copper pipes up the wall, and moss.
    k.add(cyl(0.3, 0.3, 6.6, 8), 0xa8643a, e * 7.6, 3.3, 0.7);
    for (const y of [1, 3.4, 5.8]) k.add(cyl(0.42, 0.42, 0.22, 8), 0xc99a3e, e * 7.6, y, 0.7);
    for (let i = 0; i < 6; i++) k.add(lump(0.3 + rng() * 0.25), pick(rng, [0x5c7a3c, 0x4a6a3a]), e * (4 + rng() * 4), 0.2 + rng() * 6.5, 0.35);
    glow.add(cyl(0.16, 0.2, 0.42, 6), 0xffffff, e * 4.9, 3.5, 1.4);
    k.box(0.1, 0.1, 1.2, IRON, e * 4.9, 3.95, 0.9).add(new THREE.ConeGeometry(0.28, 0.2, 6), IRON, e * 4.9, 3.8, 1.4);
  }
  crags(k, rng, [0x5a5f5c, 0x4c524f, 0x67695f], true);

  const dim = haze(0x103440, 0.16, 0.8);
  const stone = [0x6f8488, 0x5f7478, 0x7d9092];
  dark.box(14, 0.06, DEEP + 1, 0x14505c, 0, 0.03, -DEEP / 2 - 0.4);
  for (let i = 0; i < 30; i++) dark.box(0.7 + rng() * 1.6, 0.03, 0.09, pick(rng, [0x3f9aa4, 0x7fd0d4, 0x2a7a86]), (rng() - 0.5) * 11, 0.08, -0.6 - rng() * 15);
  for (const e of [-1, 1]) {
    for (let row = 0; row < 8; row++) for (let i = 0; i < 8; i++) dark.box(0.5, 0.92, 1.94, dim(pick(rng, stone), -(i + 0.5) * 2), e * 6.5, 0.5 + row * 0.95, -0.6 - (i + (row % 2 ? 0.25 : 0.75)) * 2);
    for (const z of [-4, -9.5]) dark.add(cyl(0.7, 0.55, 6.6, 8), dim(stone[2], z), e * 4.7, 3.3, z).add(cyl(0.95, 0.95, 0.5, 8), dim(stone[0], z), e * 4.7, 0.25, z).add(new THREE.TorusGeometry(0.62, 0.09, 5, 12).rotateX(Math.PI / 2), dim(0xc99a3e, z * 0.5), e * 4.7, 2.2, z);
    for (const [y, r, c] of [[4.4, 0.28, 0xc06c3a], [3.5, 0.15, 0x96502e]] as const) for (let i = 0; i < 4; i++) dark.add(cyl(r, r, 4, 7), dim(c, -2 - i * 4), e * 6.0, y, -2 - i * 4, Math.PI / 2);
    // Water falling down the walls.
    for (const z of [-6.8, -13]) for (let i = 0; i < 3; i++) dark.box(0.08, 6.4 - i, 0.42, [0x8fe0ea, 0x5fbccb, 0xc8f4f6][i], e * (6.1 - i * 0.06), 3.2 - i * 0.5, z + (i - 1) * 0.4);
    for (const z of [-6.8, -13]) for (let i = 0; i < 4; i++) dark.add(lump(0.26 + rng() * 0.2), 0xd6f6f6, e * (5.7 - rng() * 0.5), 0.14, z + (rng() - 0.5) * 1.6);
    dark.box(0.3, 0.42, 0.3, 0xffd070, e * 4.05, 2.9, -4);
  }
  dark.box(14, 9.4, 0.2, 0x0c2c36, 0, 4.6, -DEEP - 1);
  // A great wheel at the far end, half under water, light behind it.
  for (const [r, c] of [[4.2, 0x14505c], [3.2, 0x2a8a94], [2.1, 0x6fd6d0]]) dark.add(new THREE.CircleGeometry(r, 22), c, 0, 3.4, -DEEP - 0.8 + (4.2 - r) * 0.05);
  dark.add(new THREE.TorusGeometry(3, 0.24, 5, 20), 0x3a281c, 0, 2.6, -DEEP + 0.2).add(new THREE.TorusGeometry(1.7, 0.14, 5, 16), 0x3a281c, 0, 2.6, -DEEP + 0.2).add(cyl(0.4, 0.4, 0.8, 8), 0xc99a3e, 0, 2.6, -DEEP + 0.3, Math.PI / 2);
  for (let i = 0; i < 6; i++) dark.box(6.4, 0.2, 0.2, 0x4a3222, 0, 2.6, -DEEP + 0.25, 0, 0, (i / 6) * Math.PI);
  // A boardwalk leading in.
  for (let i = 0; i < 15; i++) dark.box(2.4 + rng() * 0.3, 0.1, 0.7, dim(pick(rng, [PLANK, PLANK_DARK]), -i), (rng() - 0.5) * 0.15, 0.16, -0.6 - i * 0.8, 0, (rng() - 0.5) * 0.05);
  return { rock: k.build(), dark: shadeInside(dark.build()), glow: glow.build() };
}

/** Six-sided columns of cooled lava standing together. */
function columns(k: Kit, rng: () => number, tints: readonly number[], at: readonly (readonly [number, number, number])[], z0 = 0): void {
  for (const [x, h, r] of at) k.add(new THREE.CylinderGeometry(r * 0.96, r, h, 6), pick(rng, tints), x, h / 2 - 0.1, z0 + (rng() - 0.5) * 0.9, (rng() - 0.5) * 0.04, rng(), (rng() - 0.5) * 0.04);
}

/** The dwarves' deep door: squared pillars with runes, a stone bearded head over it. Beyond it, the Lava Chamber. */
export function deepDoor(rng: () => number): WayOn {
  const [k, dark, glow] = [new Kit(), new Kit(), new Kit()];
  const stone = [0x6f655c, 0x625850, 0x7c7066, 0x5a524c];
  const GOLD = 0xd8a23c;
  for (let row = 0; row < 11; row++) for (let i = -7; i <= 7; i++) {
    const [x, y] = [i * 1.3 + (row % 2 ? 0.6 : 0), 0.42 + row * 0.84];
    if (Math.abs(x) > 9 || (Math.abs(x) < 4.3 && y < 6.2)) continue;
    k.box(1.26, 0.8, 1, pick(rng, stone), x, y, -0.4);
  }
  for (const e of [-1, 1]) {
    k.box(1.5, 6.4, 1.6, 0x7c7066, e * 4.3, 3.2, 0.1).box(1.9, 0.8, 2, 0x5a524c, e * 4.3, 0.4, 0.1).box(1.9, 0.6, 1.9, 0x8d8074, e * 4.3, 6.2, 0.1);
    for (const y of [1.0, 5.7]) k.box(1.6, 0.16, 1.7, GOLD, e * 4.3, y, 0.1);
    // Runes cut in the pillars, aglow.
    [[0.5, 0.2], [-0.4, 0.8], [0.3, 1.4], [-0.5, 2.1]].forEach(([tilt, y], i) => glow.box(0.12, 0.62, 0.05, 0xffffff, e * 4.3, 1.8 + y * 1.4, 0.92, 0, 0, tilt).box(0.12, 0.4, 0.05, 0xffffff, e * 4.3 + (i % 2 ? 0.18 : -0.18), 1.95 + y * 1.4, 0.92, 0, 0, -tilt * 1.6));
    // Corner braces.
    k.box(0.7, 2.2, 1.2, 0x625850, e * 3.2, 5.4, 0, 0, 0, e * 0.8);
    k.box(1.1, 1.0, 1.1, 0x5a524c, e * 6.2, 0.5, 2).add(cyl(0.4, 0.75, 0.5, 6), IRON, e * 6.2, 1.25, 2);
    flames(glow, e * 6.2, 1.4, 2, 1.15);
  }
  k.box(10.4, 1.2, 1.5, 0x7c7066, 0, 6.9, 0.05).box(10.6, 0.2, 1.6, GOLD, 0, 6.35, 0.05).box(10.6, 0.2, 1.6, GOLD, 0, 7.5, 0.05);
  // The head: brow, nose, eyes alight, a braided beard over the beam.
  k.box(2.6, 1.9, 1.3, 0x8d8074, 0, 8.8, 0.4).box(2.8, 0.5, 1.7, 0x7c7066, 0, 9.3, 0.5).box(0.5, 0.8, 0.5, 0x9a8c7e, 0, 8.7, 1.3).add(cyl(1.5, 1.1, 0.9, 8), GOLD, 0, 10.1, 0.35).add(new THREE.ConeGeometry(0.4, 1, 5), GOLD, 0, 10.9, 0.35);
  for (const e of [-1, 1]) {
    glow.box(0.5, 0.2, 0.1, 0xffffff, e * 0.7, 8.95, 1.12);
    beam(k, [e * 1.4, 9.8, 0.4], [e * 2.7, 10.9, 0.4], 0.3, BONE, 0.05);
    k.box(0.7, 2.1, 0.7, 0x6f655c, e * 0.95, 7.5, 0.95, 0, 0, e * 0.14).box(0.76, 0.18, 0.76, GOLD, e * 0.98, 7.0, 0.95, 0, 0, e * 0.14);
  }
  k.box(0.9, 2.7, 0.75, 0x7c7066, 0, 7.2, 1.05).box(0.96, 0.18, 0.82, GOLD, 0, 6.4, 1.05);
  crags(k, rng, [0x4c4648, 0x57504f, 0x423d40], true);

  const dim = haze(0x4a130a, 0.06, 0.9);
  dark.box(15, 0.05, DEEP + 1, 0x241a1c, 0, 0.02, -DEEP / 2 - 0.4);
  // A river of lava winding up the middle of the floor, a causeway of slabs beside it.
  for (let i = 0; i < 17; i++) {
    const [z, x] = [-0.8 - i, Math.sin(i * 0.55) * 1.5 + 2.2 - i * 0.12];
    dark.box(2.9, 0.05, 1.15, 0xb02a08, x, 0.06, z, 0, rng() * 0.3).box(2.0, 0.05, 1.1, 0xff6a14, x, 0.09, z, 0, rng() * 0.3).box(0.8, 0.05, 1.05, 0xffc040, x + (rng() - 0.5) * 0.5, 0.12, z, 0, rng() * 0.4);
    if (i < 15) dark.add(new THREE.CylinderGeometry(1.0, 1.05, 0.16, 6), dim(pick(rng, [0x5a4f52, 0x4a4246]), z * 0.6), -1.3 - Math.sin(i * 0.5) * 0.5, 0.1, z, 0, rng());
  }
  for (const e of [-1, 1]) for (let j = 0; j < 9; j++) columns(dark, rng, [dim(0x5a4f58, -j * 1.8), dim(0x4c434c, -j * 1.8), dim(0x685a5e, -j * 1.8)], [[e * (4.9 + rng() * 0.3), 2 + rng() * 2.4, 0.72], [e * (6 + rng() * 0.3), 5 + rng() * 2.6, 0.85]], -0.9 - j * 1.8);
  dark.box(16, 11, 0.2, 0x3a0e08, 0, 5.4, -DEEP - 1.4);
  for (const [r, c] of [[5, 0x5a1a0a], [3.6, 0xa03a10], [2.2, 0xf08024]]) dark.add(new THREE.CircleGeometry(r, 20), c, 0, 3.4, -DEEP - 1.2 + (5 - r) * 0.04);
  for (const [x, w] of [[-4, 1.2], [3.6, 1.7], [0.4, 0.9]]) dark.box(w, 9, 0.1, 0xd04a10, x, 4.5, -DEEP - 0.8).box(w * 0.5, 9, 0.1, 0xffb040, x + 0.1, 4.5, -DEEP - 0.7);
  columns(dark, rng, [0x2a1c20, 0x35242a], [[-6.4, 6, 0.9], [-5.2, 4, 0.8], [-2.4, 3, 0.8], [-1.2, 2, 0.7], [1.6, 2.4, 0.7], [2.4, 3.4, 0.8], [5.4, 5, 0.9], [6.5, 7, 0.9]], -DEEP);
  for (let i = 0; i < 22; i++) dark.add(new THREE.OctahedronGeometry(0.06 + rng() * 0.05, 0), 0xffa040, (rng() - 0.5) * 9, 0.6 + rng() * 6, -1 - rng() * 14);
  return { rock: k.build(), dark: shadeInside(dark.build()), glow: glow.build() };
}

/** The Ash King's door: a dragon's jaws in black basalt. Beyond it, stairs, runes, and two eyes in the dark. */
export function dragonGate(rng: () => number): WayOn {
  const [k, dark, glow] = [new Kit(), new Kit(), new Kit()];
  const black = [0x3a3036, 0x453a3e, 0x322a30, 0x50444a];
  for (const e of [-1, 1]) {
    columns(k, rng, black, [[4.7, 6.8, 0.85], [6.1, 8.2, 0.95], [7.6, 7.2, 0.9], [9.1, 8.8, 1.05], [10.8, 7.6, 1.05], [12.6, 9.2, 1.2]].map(([x, h, r]) => [e * x, h, r] as const), -0.3);
    columns(k, rng, black, [[5.5, 2.6, 0.75], [7.0, 3.4, 0.8], [8.6, 2.4, 0.8], [10.4, 3.6, 0.9]].map(([x, h, r]) => [e * x, h, r] as const), 1.0);
    // The cheek and the brow, an eye aglow, a horn sweeping back.
    k.box(1.6, 2.6, 2.2, 0x453a3e, e * 3.5, 6.8, 0.2, 0, 0, -e * 0.35).box(2.4, 0.7, 2.4, 0x50444a, e * 2.3, 8.6, 0.6, 0.15, 0, -e * 0.35);
    glow.add(new THREE.OctahedronGeometry(0.42, 0).scale(1.7, 0.7, 0.6), 0xffffff, e * 2.35, 8.0, 1.5, 0, 0, e * 0.35);
    const horn = [[2.8, 9.0, 0.2], [4.0, 10.2, -0.1], [5.4, 10.9, -0.4], [6.9, 11.0, -0.7], [8.2, 10.4, -0.9]] as const;
    for (let i = 0; i < 4; i++) beam(k, [e * horn[i][0], horn[i][1], horn[i][2]], [e * horn[i + 1][0], horn[i + 1][1], horn[i + 1][2]], 0.62 - i * 0.14, i % 2 ? 0x6a5a56 : 0x5a4c4a, 0.48 - i * 0.14);
    // Teeth, down from the jaw and up from the sill.
    for (const [x, h] of [[0.7, 1.0], [1.7, 1.5], [2.8, 1.9]]) k.add(new THREE.ConeGeometry(0.3, h, 5).rotateX(Math.PI), 0xcfc0a4, e * x, 6.5 - h / 2 - x * 0.12, 0.9);
    for (const [x, h] of [[3.55, 1.9], [4.3, 1.4]]) k.add(new THREE.ConeGeometry(0.34, h, 5), 0xcfc0a4, e * x, h / 2, 1.2, 0, 0, e * 0.12);
    k.box(1.0, 0.5, 1.0, 0x322a30, e * 5.9, 0.25, 2.3).add(cyl(0.35, 0.72, 0.6, 6), 0x453a3e, e * 5.9, 0.8, 2.3);
    flames(glow, e * 5.9, 1.0, 2.3, 1.3);
  }
  k.box(6.8, 1.5, 2.1, 0x453a3e, 0, 7.3, 0.4).box(2.2, 1.2, 2.6, 0x50444a, 0, 8.2, 0.9);
  for (const e of [-1, 1]) k.add(lump(0.2), 0x140c0e, e * 0.5, 8.0, 2.2);
  for (let i = 0; i < 4; i++) k.add(new THREE.ConeGeometry(0.35, 1.2 - i * 0.12, 4), 0x5a4c4a, 0, 9.2 + i * 0.1, 0.8 - i * 0.6);

  const dim = haze(0x3a0c08, 0.1, 0.85);
  dark.box(15, 0.05, DEEP + 1, 0x1c1418, 0, 0.02, -DEEP / 2 - 0.4);
  for (let i = 0; i < 15; i++) dark.box(3.4, 0.1, 0.92, dim(i % 2 ? 0x5a4a4e : 0x4c3e42, -i * 0.6), 0, 0.07 + Math.max(0, i - 8) * 0.22, -0.8 - i);
  for (const e of [-1, 1]) {
    for (let i = 0; i < 15; i++) dark.box(0.14, 0.06, 0.7, i % 3 ? 0xff6a1c : 0xffc050, e * 2.0, 0.1 + Math.max(0, i - 8) * 0.22, -0.8 - i);
    for (let j = 0; j < 8; j++) columns(dark, rng, [dim(0x4a3e46, -j * 2), dim(0x5a4a50, -j * 2)], [[e * (5.4 + rng() * 0.4), 4.5 + rng() * 3, 0.85], [e * (6.9 + rng() * 0.3), 7 + rng() * 2.5, 0.95]], -1 - j * 2);
    for (const z of [-3.4, -8, -12.6]) {
      dark.add(cyl(0.42, 0.3, 2.2, 6), dim(0x5a4a50, z), e * 3.5, 1.1, z).add(cyl(0.3, 0.6, 0.4, 6), dim(0x6a5a56, z), e * 3.5, 2.3, z);
      for (const [h, r, c] of [[1.4, 0.36, 0xff5a18], [0.95, 0.2, 0xffd050]]) dark.add(new THREE.ConeGeometry(r, h, 5), c, e * 3.5, 2.5 + h / 2, z + (c === 0xff5a18 ? 0 : 0.18));
    }
    dark.box(1.1, 10, 0.1, 0xb8380c, e * 6.2, 5, -DEEP - 0.4).box(0.5, 10, 0.1, 0xffa030, e * 6.2, 5, -DEEP - 0.3);
  }
  // Something vast lies at the top of the stairs.
  dark.box(17, 13, 0.2, 0x2a0a08, 0, 6.4, -DEEP - 1.4);
  for (const [r, c] of [[6, 0x4a120a], [4.6, 0x7a2410], [3.2, 0xb04a18]]) dark.add(new THREE.CircleGeometry(r, 22), c, 0, 5.4, -DEEP - 1.2 + (6 - r) * 0.04);
  const beast = 0x120608;
  dark.add(new THREE.IcosahedronGeometry(2.6, 1).scale(1.5, 0.8, 0.3), beast, 0, 3.4, -DEEP - 0.3).add(new THREE.IcosahedronGeometry(1.1, 1).scale(1, 1.1, 0.5), beast, 0, 6, -DEEP - 0.1).add(new THREE.ConeGeometry(0.8, 1.5, 5).rotateX(Math.PI), beast, 0, 4.9, -DEEP + 0.1);
  for (const e of [-1, 1]) {
    dark.add(new THREE.ConeGeometry(0.26, 1.9, 5), beast, e * 1.0, 7.3, -DEEP - 0.1, 0, 0, -e * 0.5).add(new THREE.OctahedronGeometry(0.24, 0).scale(1.6, 0.6, 0.5), 0xffd040, e * 0.46, 6.05, -DEEP + 0.55, 0, 0, e * 0.35);
    // Wings, half spread.
    beam(dark, [e * 1.6, 4.4, -DEEP - 0.4], [e * 4.4, 8.2, -DEEP - 0.6], 0.2, beast);
    for (const [x, y] of [[5.8, 5.6], [4.6, 4.2], [3.2, 3.4]]) beam(dark, [e * 4.4, 8.2, -DEEP - 0.6], [e * x, y, -DEEP - 0.6], 0.12, beast, 0.04);
    dark.add(new THREE.CircleGeometry(2.7, 3), 0x1a090a, e * 3.8, 5.8, -DEEP - 0.7, 0, 0, e * 0.9);
  }
  return { rock: k.build(), dark: shadeInside(dark.build()), glow: glow.build() };
}
