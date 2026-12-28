import * as THREE from 'three';
import { mulberry32 } from '../util/rng';
import { stores } from './minersPost';
import { dragonGate } from './outpostGates';
import {
  BARK, BARK_DARK, BONE, IRON, PLANK, PLANK_DARK, RED, bareTree, beam, cyl, fieldTent, greatFire, guards, lanterns, lump, pavedRing, paving, plot, solidBox,
  yard, type OutpostWorks,
} from './outpostKit';
import type { Outpost } from './outposts';
import { Kit } from './works';

const STONE = [0x726a6a, 0x645c5e, 0x807676, 0x575052];
const CANVAS = [0xa89478, 0x94806a, 0xb8a488];
const [STEEL, GOLD, CHAR] = [0x9aa0ac, 0xe0b04a, 0x2a2426];

const pick = (rng: () => number, of: readonly number[]) => of[Math.floor(rng() * of.length)];

/** The watchtower: round, scorched, its crown bitten off on one side, a beacon burning on top. The door is to the south. */
const HIGH = 11;
function watchtower(rng: () => number): { body: THREE.BufferGeometry; lit: THREE.BufferGeometry; beacon: THREE.BufferGeometry } {
  const [k, lit, beacon] = [new Kit(), new Kit(), new Kit()];
  for (let row = 0; row < 14; row++) for (let i = 0; i < 14; i++) {
    const a = ((i + (row % 2) / 2) / 14) * 6.283;
    if (row > 9 && Math.sin(a - 0.9) > 0.35 + (13 - row) * 0.18) continue; // (what the dragon took)
    const r = 3.3 - row * 0.05;
    k.box(1.46 - row * 0.02, 0.77, 0.8, row > 7 && rng() < 0.4 ? CHAR : pick(rng, STONE), Math.sin(a) * r, 0.4 + row * 0.79, Math.cos(a) * r, 0, a + (rng() - 0.5) * 0.03);
  }
  k.add(new THREE.CylinderGeometry(2.5, 2.5, 0.2, 14), PLANK_DARK, 0, HIGH - 0.9, 0);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * 6.283;
    if (Math.sin(a - 0.9) > 0.3) continue;
    if (i % 2) k.box(0.9, 0.9, 0.7, pick(rng, STONE), Math.sin(a) * 2.75, HIGH + 0.4, Math.cos(a) * 2.75, 0, a);
  }
  for (const y of [3.8, 7.6]) k.add(new THREE.TorusGeometry(3.4 - y * 0.05, 0.16, 5, 20).rotateX(Math.PI / 2), 0x807676, 0, y, 0);
  k.box(1.7, 2.6, 0.5, 0x807676, 0, 1.3, 3.45).box(1.2, 2.2, 0.3, 0x4a3222, 0, 1.1, 3.62);
  for (const y of [0.5, 1.6]) k.box(1.1, 0.12, 0.06, IRON, 0, y, 3.8);
  for (const [a, y] of [[0, 5.2], [0.8, 3.2], [-0.7, 6.8]]) {
    const r = 3.55 - y * 0.05;
    k.box(0.7, 1.5, 0.3, 0x807676, Math.sin(a) * r, y, Math.cos(a) * r, 0, a);
    lit.box(0.32, 1.1, 0.06, 0xffffff, Math.sin(a) * (r + 0.17), y, Math.cos(a) * (r + 0.17), 0, a);
  }
  // Props holding up the broken side; the beacon's basket; the banner that still flies.
  for (const a of [0.5, 1.3, 2.1]) beam(k, [Math.sin(a) * 5.6, 0, Math.cos(a) * 5.6], [Math.sin(a) * 3.3, 5.4, Math.cos(a) * 3.3], 0.17, BARK);
  k.add(cyl(0.3, 0.9, 1.1, 8), IRON, -0.5, HIGH + 0.2, 0);
  for (let i = 0; i < 6; i++) beacon.add(new THREE.ConeGeometry(0.42, 1.7 + rng() * 0.9, 5), 0xffffff, -0.5 + Math.sin(i * 1.047) * 0.45, HIGH + 1.5, Math.cos(i * 1.047) * 0.45, (rng() - 0.5) * 0.3, 0, (rng() - 0.5) * 0.3);
  beam(k, [-1.9, HIGH - 0.8, 1.2], [-1.9, HIGH + 4.6, 1.2], 0.09, BARK);
  for (let i = 0; i < 5; i++) k.box(0.5, 1.5 - [0, 0.1, 0.3, 0.2, 0.7][i], 0.05, i === 2 ? GOLD : RED, -1.6 + i * 0.5, HIGH + 3.7 + Math.sin(i) * 0.08, 1.2 + Math.sin(i * 1.2) * 0.14);
  for (let i = 0; i < 9; i++) k.box(0.9, 0.6, 0.7, pick(rng, STONE), 4.2 + rng() * 1.6, 0.25, 0.4 + rng() * 2.6, rng() * 0.4, rng() * 3, rng() * 0.4);
  return { body: k.build(), lit: lit.build(), beacon: beacon.build() };
}

/** A great crossbow on wheels, aimed north and up. */
function ballista(): THREE.BufferGeometry {
  const k = new Kit();
  for (const e of [-1, 1]) {
    k.box(0.24, 0.26, 3.4, BARK_DARK, e * 0.6, 0.7, 0).add(new THREE.TorusGeometry(0.6, 0.1, 5, 14).rotateY(Math.PI / 2), BARK, e * 0.95, 0.62, 0.7);
    for (let i = 0; i < 3; i++) k.box(0.08, 1.15, 0.08, BARK, e * 0.95, 0.62, 0.7, i * 1.047);
    beam(k, [e * 0.6, 0.8, 0.8], [e * 0.24, 1.8, -0.2], 0.12, BARK);
    // The bow's arms and the string.
    beam(k, [0, 2.25, -1.4], [e * 1.5, 2.3, -1.15], 0.14, STEEL, 0.1);
    beam(k, [e * 1.5, 2.3, -1.15], [e * 2.4, 2.2, -0.5], 0.1, STEEL, 0.05);
    beam(k, [e * 2.4, 2.2, -0.5], [0, 1.75, 0.9], 0.025, 0xcbb890);
  }
  k.box(0.4, 0.34, 4, PLANK, 0, 1.85, -0.1, 0.24).box(0.6, 0.14, 0.4, IRON, 0, 2.25, -1.4, 0.24);
  beam(k, [0, 1.75, 1.0], [0, 2.75, -2.7], 0.07, BARK_DARK);
  k.add(new THREE.ConeGeometry(0.17, 0.6, 4), STEEL, 0, 2.86, -3.0, -Math.PI / 2 + 0.25);
  k.add(cyl(0.2, 0.2, 1.4, 8), IRON, 0, 1.4, 1.5, 0, 0, Math.PI / 2);
  return k.build();
}

/** Crossed stakes along x, sharpened. */
function barricade(rng: () => number, n: number): THREE.BufferGeometry {
  const k = new Kit();
  beam(k, [-n * 0.4, 0.85, 0], [n * 0.4, 0.85, 0], 0.13, BARK_DARK);
  for (let i = 0; i < n; i++) for (const e of [-1, 1]) {
    const x = (i - (n - 1) / 2) * 0.75 + e * 0.1;
    beam(k, [x, 0, e * 0.75], [x, 1.75, -e * 0.7], 0.1, rng() < 0.25 ? CHAR : BARK);
    beam(k, [x, 1.72, -e * 0.68], [x, 2.1, -e * 0.98], 0.1, 0xc79a62, 0.01);
  }
  return k.build();
}

/** A breastwork of sandbags along x, three high. */
function sandbags(rng: () => number, long: number): THREE.BufferGeometry {
  const k = new Kit();
  for (let row = 0; row < 3; row++) {
    const n = Math.round(long / 0.62) - row;
    for (let i = 0; i < n; i++) for (const e of row < 2 ? [-1, 1] : [0]) k.add(new THREE.SphereGeometry(0.36, 7, 5).scale(1, 0.52, 0.72), pick(rng, [0x9a845e, 0x87724f, 0xa8926a]), (i - (n - 1) / 2) * 0.62 + (rng() - 0.5) * 0.06, 0.18 + row * 0.29, e * 0.24, 0, (rng() - 0.5) * 0.3, 0);
  }
  return k.build();
}

/** The captain's table: a map held down with a dagger, little figures on it. */
function warTable(): THREE.BufferGeometry {
  const k = new Kit().box(2.9, 0.12, 1.7, PLANK, 0, 0.92, 0);
  for (const x of [-1.2, 1.2]) for (const z of [-0.6, 0.6]) k.box(0.16, 0.9, 0.16, BARK_DARK, x, 0.45, z);
  k.box(2.2, 0.03, 1.25, 0xe4d6b0, 0, 1.0, 0, 0, 0.06).box(0.9, 0.02, 0.5, 0xc2a878, -0.4, 1.02, 0.1, 0, 0.3).box(0.5, 0.02, 0.4, 0x8a6a5a, 0.6, 1.02, -0.25);
  for (const [x, z, c] of [[-0.6, 0.2, 0x3a6a9a], [-0.4, 0.4, 0x3a6a9a], [-0.2, 0.15, 0x3a6a9a], [0.6, -0.25, RED]] as const) k.add(new THREE.ConeGeometry(0.07, 0.24, 6), c, x, 1.14, z);
  beam(k, [1.0, 1.0, 0.45], [1.06, 1.42, 0.5], 0.03, GOLD);
  k.add(cyl(0.06, 0.06, 0.3, 6), 0xf4ecd6, -1.1, 1.13, -0.4).add(cyl(0.1, 0.09, 0.2, 8), STEEL, 1.15, 1.08, -0.4);
  return k.build();
}

/** Swords set in the ground with the helmets of the fallen; a lantern by each. */
function fallen(rng: () => number): { body: THREE.BufferGeometry; lit: THREE.BufferGeometry } {
  const [k, lit] = [new Kit(), new Kit()];
  for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) {
    const [x, z] = [(i - 1.5) * 1.7, (r - 0.5) * 2.6];
    for (let j = 0; j < 7; j++) k.add(lump(0.22), pick(rng, STONE), x + Math.sin(j * 0.9) * 0.5, 0.08, z + 0.7 + Math.cos(j * 0.9) * 0.75);
    k.box(0.1, 1.2, 0.04, STEEL, x, 0.55, z, (rng() - 0.5) * 0.14, 0, (rng() - 0.5) * 0.14).box(0.42, 0.08, 0.08, GOLD, x, 1.12, z);
    k.add(new THREE.SphereGeometry(0.21, 9, 5, 0, 6.3, 0, 1.7), STEEL, x, 1.36, z).add(cyl(0.29, 0.29, 0.04, 10), 0x747a88, x, 1.34, z);
    if (rng() < 0.6) {
      k.add(cyl(0.07, 0.06, 0.2, 6), 0xf4ecd6, x + 0.35, 0.1, z + 0.3);
      lit.add(new THREE.ConeGeometry(0.055, 0.17, 5), 0xffffff, x + 0.35, 0.28, z + 0.3);
    }
  }
  return { body: k.build(), lit: lit.build() };
}

/** Something the dragon left: a shed claw as long as a man, on trestles, a rope round it. */
function claw(): THREE.BufferGeometry {
  const k = new Kit();
  for (const x of [-0.9, 0.9]) for (const e of [-1, 1]) beam(k, [x, 0, e * 0.5], [x, 0.95, -e * 0.1], 0.07, BARK);
  const p = [[-1.6, 1.15], [-0.7, 1.35], [0.3, 1.35], [1.2, 1.1], [1.9, 0.6]];
  for (let i = 0; i < 4; i++) beam(k, [p[i][0], p[i][1], 0], [p[i + 1][0], p[i + 1][1], 0], 0.4 - i * 0.09, i ? 0x3a2f34 : 0x5a4448, 0.31 - i * 0.09);
  for (const x of [-0.7, 0.3]) k.add(new THREE.TorusGeometry(0.4, 0.05, 5, 12).rotateY(Math.PI / 2), 0xcbb890, x, 1.32, 0);
  return k.build();
}

/** Spears and shields ready to hand; a straw man to strike at. */
function arms(rng: () => number): THREE.BufferGeometry {
  const k = new Kit();
  for (const x of [-1.4, 1.4]) for (const e of [-1, 1]) beam(k, [x, 0, e * 0.5], [x, 1.5, 0], 0.07, BARK_DARK);
  beam(k, [-1.6, 1.45, 0], [1.6, 1.45, 0], 0.07, BARK);
  for (let i = 0; i < 6; i++) {
    const x = -1.2 + i * 0.48;
    beam(k, [x, 0, 0.55], [x, 2.4, -0.25], 0.035, PLANK);
    k.add(new THREE.ConeGeometry(0.08, 0.36, 4), STEEL, x, 2.55, -0.3, -0.3);
  }
  for (const x of [-0.8, 0.5]) k.box(0.62, 0.85, 0.08, pick(rng, [RED, 0x3a5a80]), x, 0.5, 0.75, -0.25).add(lump(0.11), GOLD, x, 0.52, 0.83);
  return k.build();
}
function strawMan(): THREE.BufferGeometry {
  const k = new Kit().add(cyl(0.09, 0.09, 1.9, 6), BARK, 0, 0.95, 0).box(1.5, 0.12, 0.12, BARK, 0, 1.5, 0).add(cyl(0.3, 0.38, 0.9, 9), 0xc8a656, 0, 1.3, 0).add(lump(0.24), 0xd8b868, 0, 2.05, 0);
  for (const y of [1.05, 1.5]) k.add(new THREE.TorusGeometry(0.36, 0.04, 4, 10).rotateX(Math.PI / 2), 0x6a4a30, 0, y, 0);
  k.add(new THREE.SphereGeometry(0.26, 9, 5, 0, 6.3, 0, 1.6), 0x747a88, 0, 2.12, 0);
  return k.build();
}

/** The Last Watch, between the Lava Chamber and the Ash King's Lair: a battered tower in falling ash, and those who stayed. */
export function lastWatch(o: Outpost, seed: number): OutpostWorks {
  const rng = mulberry32(seed ^ 0x1a57);
  const y = yard(o);
  const { works: w, put, light, fire, person } = y;
  const gz = o.gate.z - o.z;
  w.ash = { x: o.x, z: o.z, r: o.r + 4 };

  greatFire(y, rng, CHAR);
  put(pavedRing(rng, STONE), 0, 0);
  put(paving(rng, o.r + 1, 6.8, 3.2, STONE), 0, 0);
  put(paving(rng, -6.8, gz + 6, 3.2, STONE), 0, 0);

  // The gate in: rough posts, shields of the companies that held here.
  const way = new Kit();
  for (const e of [-1, 1]) {
    beam(way, [e * 3.3, 0, 0], [e * 3.1, 5, 0], 0.36, BARK_DARK, 0.3);
    way.add(new THREE.ConeGeometry(0.32, 0.9, 7), 0x8a6a48, e * 3.08, 5.4, 0).add(new THREE.TorusGeometry(0.36, 0.07, 5, 10).rotateX(Math.PI / 2), IRON, e * 3.2, 2.4, 0);
    for (let i = 0; i < 4; i++) way.box(0.4, 2.6 - [0.2, 0.7, 0, 0.9][i], 0.05, i % 2 ? RED : 0x84281f, e * 4.4 + (i - 1.5) * 0.4, 4.3 - (2.6 - [0.2, 0.7, 0, 0.9][i]) / 2, 0.1);
  }
  beam(way, [-5.4, 4.4, 0], [5.4, 4.4, 0], 0.22, BARK);
  for (const [x, c] of [[-1.7, 0x3a5a80], [0, RED], [1.7, 0x4a6a3a]] as const) way.box(0.95, 1.1, 0.12, STEEL, x, 4.6, 0.26).box(0.78, 0.92, 0.14, c, x, 4.62, 0.28).add(new THREE.ConeGeometry(0.67, 0.5, 4).rotateX(Math.PI), STEEL, x, 3.85, 0.26, 0, Math.PI / 4).add(lump(0.14), GOLD, x, 4.62, 0.4);
  put(way.build(), 0, o.r - 3.6, 0, 0, [-3.3, 0, 0.6], [3.3, 0, 0.6]);

  const [tx, tz, tt] = [-14.4, -14.6, 0.65];
  const t = watchtower(rng);
  put(t.body, tx, tz, tt, 3.4, [0, 0, 2.6], [0, 2, 2.1], [2.4, 1, 2], [-2, 0, 2], [0, -2, 2], [4.8, 1.8, 1.6]);
  light(t.lit, tx, tz, tt, 0xffb24a);
  light(t.beacon, tx, tz, tt, 0xff8a28);
  fire(tx, HIGH + 1.6, tz, 4, 40, 30, 0.5);
  w.smoke.push({ x: o.x + tx, y: HIGH + 3, z: o.z + tz });

  // Ready for whatever comes out of the gate.
  put(ballista(), 8.4, -14.8, 0.35, 0, [0, 0.8, 1.2], [0, -0.8, 1.1]);
  put(ballista(), -6.6, -19.6, -0.2, 0, [0, 0.8, 1.2], [0, -0.8, 1.1]);
  for (const [x, z, a, n] of [[7.6, -21, 0.15, 5], [-10.8, -22, 0, 4], [21.6, -9.4, -1.1, 5]]) put(barricade(rng, n), x, z, a, 0, ...Array.from({ length: n }, (_, i): [number, number, number] => [(i - (n - 1) / 2) * 0.75, 0, 0.75]));

  put(sandbags(rng, 3.4), 13.6, -18.2, -0.45, 0, [-1.35, 0, 0.6], [-0.45, 0, 0.6], [0.45, 0, 0.6], [1.35, 0, 0.6]);
  y.vault(0.9);

  // The camp: tents, the captain's table, arms.
  for (const [x, z, a, W] of [[-17.2, 9.4, 1.9, 5], [17, 9.6, -1.9, 5], [-10.4, 18.4, 2.7, 4]]) {
    put(fieldTent(rng, W, 4.4, 2.9, CANVAS), x, z, a, 0, ...solidBox(W * 0.85, 3.8, 1.1));
  }
  put(warTable(), -17.4, 1.8, 1.2, 0, [-0.8, 0, 1.0], [0.8, 0, 1.0]);
  put(arms(rng), 19.8, 1.6, -1.4, 0, [-1, 0, 0.75], [0, 0, 0.75], [1, 0, 0.75]);
  for (const [x, z] of [[10.4, 16.4], [13.2, 17.4]]) put(strawMan(), x, z, -2.4 + rng(), 0, [0, 0, 0.6]);
  put(claw(), 20.2, -4.2, -1.2, 0, [-0.9, 0, 0.8], [0.7, 0, 0.8]);
  put(stores(rng), -21.2, 3.6, 1.4, 0, [-0.8, 0.1, 0.7], [0.2, 0.2, 0.8], [1.1, 0, 0.5]);
  const bell = new Kit();
  for (const e of [-1, 1]) beam(bell, [e * 1.1, 0, 0], [e * 0.9, 3.2, 0], 0.13, BARK);
  beam(bell, [-1.3, 3.1, 0], [1.3, 3.1, 0], 0.14, BARK_DARK);
  bell.add(new THREE.CylinderGeometry(0.28, 0.66, 0.95, 10), GOLD, 0, 2.4, 0).add(lump(0.13), IRON, 0, 1.9, 0);
  put(bell.build(), 5.4, 17.6, -0.3, 0, [-1.1, 0, 0.4], [1.1, 0, 0.4]);

  const f = fallen(rng);
  put(f.body, 15.2, -12.4, -0.6, 0, ...[-1.5, -0.5, 0.5, 1.5].flatMap((i) => [-0.5, 0.5].map((r): [number, number, number] => [i * 1.7, r * 2.6 + 0.3, 0.7])));
  light(f.lit, 15.2, -12.4, -0.6, 0xffc860);
  fire(14.6, 1.0, -11.4, 0, 9, 9, 0);

  // Trees burnt where they stood, and old bones.
  for (const [x, z, h] of [[-22.4, -6.4, 7.5], [22.8, 6, 7], [-22.4, 13.6, 8], [15.4, 20.6, 6.5]]) put(bareTree(rng, h, CHAR), x, z, rng() * 6, 0, [0, 0, 0.5]);
  const ribs = new Kit();
  for (let i = 0; i < 5; i++) for (const e of [-1, 1]) {
    beam(ribs, [0, 0.4, i * 0.8 - 1.6], [e * 1.1, 1.6 - Math.abs(i - 2) * 0.2, i * 0.8 - 1.6], 0.11, BONE);
    beam(ribs, [e * 1.1, 1.6 - Math.abs(i - 2) * 0.2, i * 0.8 - 1.6], [e * 0.6, 2.6 - Math.abs(i - 2) * 0.35, i * 0.8 - 1.6], 0.1, BONE, 0.04);
  }
  put(ribs.build(), -4.8, 22, 1.3, 0, [0, -0.8, 1.0], [0, 0.8, 1.0]);
  put(plot(rng, 4, 3), 22, 13.6, -1.3, 0, [0, -0.7, 1.0]);

  lanterns(y, [[-3, 14.5], [3, 9.6], [-3, -9.6], [3, -17.5], [-3, -23]]);

  const gate = dragonGate(rng);
  put(gate.rock, 0, gz - 0.2, 0, 0, [-5.9, 2.3, 0.8], [5.9, 2.3, 0.8], [-5.2, 0.8, 1], [5.2, 0.8, 1]);
  light(gate.glow, 0, gz - 0.2, 0, 0xff6a20);
  fire(0, 2.8, gz + 2.2, 0, 32, 18, 0, 0xff6a28);
  w.dark = { geo: gate.dark, x: o.x, z: o.gate.z - 0.2 };

  guards(y, [2.3, o.r - 1.9, 0.12], [3.7, gz + 4, 0.3]);
  person('captain', 'stand', -15.4, 0.7, -1.1);
  person('soldier', 'stand', -15, 3.6, -2.2);
  person('soldier', 'guard', 6.2, -12, Math.PI + 0.3);
  person('soldier', 'walk', 8.6, 6.4, 0, [8.6, -9.4]);
  person('guard', 'stand', -9.6, -9.4, 0.7);
  person('huntress', 'stand', 11, 13.6, -0.2);
  person('elder', 'sit', Math.sin(3.98) * 3.85, Math.cos(3.98) * 3.85, 3.98 - Math.PI);
  return w;
}
