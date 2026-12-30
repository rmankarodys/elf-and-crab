import * as THREE from 'three';
import { mulberry32 } from '../util/rng';
import { rails, stores, table } from './minersPost';
import { deepDoor } from './outpostGates';
import {
  BARK, BARK_DARK, BONE, IRON, PLANK, PLANK_DARK, barrel, beam, cyl, greatFire, guards, jeweller, lanterns, lump, pavedRing, paving, plot, solidBox, yard,
  type OutpostWorks,
} from './outpostKit';
import type { Outpost } from './outposts';
import { Kit } from './works';

const STONE = [0x776c62, 0x685e56, 0x857a6e, 0x5c534d];
const [GOLD, STEEL, RUST, COPPER] = [0xd8a23c, 0xa8aeb8, 0x8a5234, 0xb8683a];
const [EMBER, RUNE] = [0xff7a24, 0x6fe0d0];

const pick = (rng: () => number, of: readonly number[]) => of[Math.floor(rng() * of.length)];

/** The great furnace: a stepped tower of stone with a face, its mouth full of fire, a hood and two chimneys. It faces south. */
function furnace(rng: () => number): { body: THREE.BufferGeometry; fire: THREE.BufferGeometry; hot: THREE.BufferGeometry } {
  const [k, fire, hot] = [new Kit(), new Kit(), new Kit()];
  for (let row = 0; row < 9; row++) {
    const w = 8 - Math.floor(row / 3) * 1.5;
    const d = 5.6 - Math.floor(row / 3) * 1.1;
    const n = Math.round(w / 1.3);
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * (w / n) - w / 2;
      if (row < 4 && Math.abs(x) < 1.7) continue;
      k.box(w / n - 0.05, 0.8, 0.9, pick(rng, STONE), x, 0.42 + row * 0.82, d / 2, 0, (rng() - 0.5) * 0.03);
    }
    k.box(w - 0.1, 0.8, d - 0.2, STONE[3], 0, 0.42 + row * 0.82, -0.3);
    if (row % 3 === 2) k.box(w + 0.3, 0.26, d + 0.4, GOLD, 0, 0.9 + row * 0.82, 0);
  }
  // The mouth: pillars, a lintel, flames behind a grate.
  for (const e of [-1, 1]) k.box(0.7, 3.2, 1.2, 0x857a6e, e * 1.9, 1.6, 3.0).box(0.85, 0.3, 1.35, GOLD, e * 1.9, 2.9, 3.0);
  k.box(5.2, 0.9, 1.3, 0x857a6e, 0, 3.6, 3.0);
  hot.box(3.2, 2.9, 0.1, 0xffffff, 0, 1.6, 2.75);
  for (let i = 0; i < 6; i++) fire.add(new THREE.ConeGeometry(0.42, 1.5 + rng() * 0.7, 5), 0xffffff, (i - 2.5) * 0.5, 1.0, 3.0 + rng() * 0.2);
  for (let i = 0; i < 5; i++) k.box(0.1, 1.0, 0.1, IRON, (i - 2) * 0.6, 0.55, 3.55);
  k.box(3.2, 0.1, 0.14, IRON, 0, 1.05, 3.55);
  // The face over it.
  for (const e of [-1, 1]) {
    hot.box(0.8, 0.32, 0.1, 0xffffff, e * 1.1, 5.35, 2.72, 0, 0, e * 0.2);
    k.box(1.3, 0.35, 0.6, 0x857a6e, e * 1.1, 5.8, 2.6, 0, 0, e * 0.2);
    beam(k, [e * 2.9, 6.3, 1.5], [e * 4.4, 7.9, 1.5], 0.42, BONE, 0.06);
    // Chimneys, banded.
    k.add(cyl(0.85, 0.7, 6.4, 8), STONE[1], e * 1.7, 10, -0.8);
    for (const y of [8.2, 10.6, 12.8]) k.add(cyl(0.95, 0.95, 0.3, 8), y > 12 ? GOLD : RUST, e * 1.7, y, -0.8);
    // Bellows on each side.
    k.box(1.6, 0.16, 2.6, PLANK, e * 5.1, 1.5, 1.2, 0.1).box(1.6, 0.16, 2.6, PLANK_DARK, e * 5.1, 0.6, 1.2, -0.1).box(1.35, 0.8, 2.2, 0x6a4028, e * 5.1, 1.05, 1.2);
    beam(k, [e * 4.6, 1.0, 2.2], [e * 2.4, 0.8, 2.9], 0.16, COPPER);
    beam(k, [e * 5.1, 1.6, 2.2], [e * 5.1, 2.6, 3.7], 0.07, BARK);
  }
  k.box(0.6, 0.9, 0.7, 0x857a6e, 0, 4.9, 2.8);
  return { body: k.build(), fire: fire.build(), hot: hot.build() };
}

/** An anvil on a stump, a glowing bar on it. */
function anvil(): { body: THREE.BufferGeometry; hot: THREE.BufferGeometry } {
  const k = new Kit().add(cyl(0.6, 0.52, 0.6, 9), BARK_DARK, 0, 0.3, 0).add(new THREE.TorusGeometry(0.57, 0.05, 4, 12).rotateX(Math.PI / 2), IRON, 0, 0.42, 0);
  k.box(0.7, 0.14, 0.42, IRON, 0, 0.67, 0).box(0.4, 0.2, 0.3, IRON, 0, 0.83, 0).box(1.0, 0.2, 0.42, 0x5a5a64, 0, 1.02, 0).add(new THREE.ConeGeometry(0.17, 0.55, 7), 0x5a5a64, 0.75, 1.03, 0, 0, 0, -Math.PI / 2);
  return { body: k.build(), hot: new Kit().box(0.8, 0.07, 0.12, 0xffffff, -0.1, 1.16, 0.02, 0, 0.35).build() };
}

/** Weapons and shields on a stand against the wall. */
function rack(rng: () => number): THREE.BufferGeometry {
  const k = new Kit();
  for (const x of [-1.6, 1.6]) k.box(0.2, 2.1, 0.2, BARK_DARK, x, 1.05, 0).box(0.24, 0.12, 0.9, BARK_DARK, x, 0.06, 0);
  for (const y of [0.55, 1.6]) k.box(3.4, 0.14, 0.18, BARK, 0, y, 0);
  for (let i = 0; i < 5; i++) {
    const x = -1.25 + i * 0.62;
    k.add(cyl(0.035, 0.035, 2.0, 6), PLANK, x, 1.05, 0.2, -0.08);
    if (i % 2) for (const e of [-1, 1]) k.box(0.3, 0.42, 0.05, STEEL, x + e * 0.2, 1.85, 0.12, 0, 0, e * 0.25);
    else k.box(0.4, 0.3, 0.26, i === 2 ? GOLD : STEEL, x, 1.95, 0.12);
  }
  for (const x of [-0.95, 0.9]) k.add(cyl(0.42, 0.42, 0.08, 10), pick(rng, [0x8a3a2c, 0x2f6a78]), x, 0.62, 0.34, Math.PI / 2 - 0.15).add(lump(0.12), GOLD, x, 0.64, 0.42);
  return k.build();
}

/** A dwarf king in stone, both hands on his hammer. */
function statue(): THREE.BufferGeometry {
  const k = new Kit();
  const [c, d, l] = [0x857a6e, 0x6a6058, 0x988c7f];
  k.box(3, 0.5, 2.6, d, 0, 0.25, 0).box(2.5, 0.7, 2.1, c, 0, 0.85, 0).box(2.6, 0.14, 2.2, GOLD, 0, 1.24, 0);
  for (const e of [-1, 1]) {
    k.box(0.7, 1.3, 0.8, d, e * 0.48, 1.95, 0).box(0.8, 0.4, 1.1, c, e * 0.48, 1.5, 0.12);
    k.add(new THREE.DodecahedronGeometry(0.62, 0), l, e * 1.15, 4.25, 0).box(0.55, 1.3, 0.55, c, e * 1.2, 3.5, 0.2, -0.35, 0, e * 0.1).box(0.5, 0.5, 1.0, d, e * 0.75, 2.9, 0.75, 0, -e * 0.5);
  }
  k.box(1.9, 2.0, 1.2, c, 0, 3.5, 0).box(2.0, 0.34, 1.3, GOLD, 0, 2.72, 0).box(1.1, 1.0, 1.0, l, 0, 5.0, 0.1).box(1.2, 0.24, 1.1, d, 0, 5.2, 0.2).box(0.26, 0.4, 0.3, l, 0, 4.95, 0.66);
  k.add(cyl(0.72, 0.6, 0.6, 8), GOLD, 0, 5.65, 0.08);
  for (let i = 0; i < 5; i++) k.add(new THREE.ConeGeometry(0.14, 0.45, 4), GOLD, Math.sin((i - 2) * 0.6) * 0.58, 6.1, 0.08 + Math.cos((i - 2) * 0.6) * 0.5);
  for (const [x, long] of [[0, 1.9], [-0.36, 1.5], [0.36, 1.5]]) k.box(0.34, long, 0.36, x ? d : l, x, 4.6 - long / 2, 0.72).box(0.38, 0.12, 0.4, GOLD, x, 4.6 - long * 0.8, 0.72);
  k.box(0.2, 2.4, 0.2, BARK_DARK, 0, 2.5, 1.12).box(1.3, 0.7, 0.75, d, 0, 1.68, 1.15).box(0.2, 0.74, 0.8, GOLD, 0, 1.68, 1.15);
  return k.build();
}

/** The front of a dwarf's home cut in the rock: a round door, two lit windows. It faces south. */
function hallFront(rng: () => number): { body: THREE.BufferGeometry; lit: THREE.BufferGeometry } {
  const [k, lit] = [new Kit(), new Kit()];
  for (let row = 0; row < 6; row++) for (let i = 0; i < 6; i++) k.box(1.26, 0.82, 1.2, pick(rng, STONE), (i - 2.5) * 1.3 + (row % 2 ? 0.2 : -0.2), 0.42 + row * 0.84, -0.4);
  for (const e of [-1, 1]) {
    k.box(0.9, 5, 1.1, 0x857a6e, e * 3.9, 2.5, 0.1).box(1.1, 0.4, 1.3, GOLD, e * 3.9, 4.4, 0.1).box(1.1, 0.5, 1.3, STONE[3], e * 3.9, 0.25, 0.1);
    k.box(1.3, 1.1, 0.2, STONE[3], e * 2.35, 2.3, 0.22);
    lit.box(1.0, 0.8, 0.06, 0xffffff, e * 2.35, 2.3, 0.33);
    k.box(0.08, 0.84, 0.08, IRON, e * 2.35, 2.3, 0.38).box(1.0, 0.08, 0.08, IRON, e * 2.35, 2.3, 0.38);
    k.box(4.6, 0.6, 1.3, 0x857a6e, e * 2.0, 5.9, 0.1, 0, 0, -e * 0.32);
  }
  k.add(new THREE.OctahedronGeometry(0.5, 0), GOLD, 0, 6.0, 0.8);
  k.add(new THREE.CylinderGeometry(1.45, 1.45, 0.3, 16).rotateX(Math.PI / 2), 0x857a6e, 0, 1.5, 0.2).add(new THREE.CylinderGeometry(1.2, 1.2, 0.34, 16).rotateX(Math.PI / 2), 0x2f6a5c, 0, 1.45, 0.24);
  for (const x of [-0.6, 0, 0.6]) k.box(0.06, 2.0, 0.05, 0x1f4a40, x, 1.45, 0.43);
  k.add(new THREE.TorusGeometry(0.2, 0.05, 5, 12), GOLD, 0, 1.45, 0.46).box(3, 0.16, 1.1, STONE[2], 0, 0.08, 0.9);
  return { body: k.build(), lit: lit.build() };
}

/** The trip hammer, driven by its water wheel: beam, head and block. */
function tripHammer(): { body: THREE.BufferGeometry; wheel: THREE.BufferGeometry } {
  const k = new Kit().box(1.5, 1, 1.5, STONE[1], 2.2, 0.5, 0).box(1.1, 0.3, 1.1, IRON, 2.2, 1.12, 0);
  for (const e of [-1, 1]) k.box(0.4, 2.7, 0.4, BARK, 0, 1.35, e * 0.7).box(0.4, 2.5, 0.4, BARK, -2.6, 1.25, e * 0.8);
  k.add(cyl(0.14, 0.14, 2, 8), IRON, 0, 2.3, 0, Math.PI / 2);
  beam(k, [-1.9, 1.9, 0], [2.5, 2.75, 0], 0.22, BARK_DARK);
  k.box(0.85, 1.1, 0.85, 0x5a5a64, 2.2, 2.35, 0, 0, 0, 0.19).box(0.95, 0.16, 0.95, GOLD, 2.16, 2.7, 0, 0, 0, 0.19);
  k.add(cyl(0.22, 0.22, 2.7, 8), IRON, -2.6, 1.95, 0.2, Math.PI / 2);
  const wheel = new Kit();
  for (const z of [-0.3, 0.3]) wheel.add(new THREE.TorusGeometry(1.7, 0.1, 5, 18), BARK_DARK, 0, 0, z);
  for (let i = 0; i < 4; i++) wheel.box(3.3, 0.14, 0.14, BARK, 0, 0, 0, 0, 0, (i / 4) * Math.PI);
  for (let i = 0; i < 12; i++) wheel.box(0.5, 0.08, 0.7, PLANK, Math.cos((i / 12) * 6.283) * 1.6, Math.sin((i / 12) * 6.283) * 1.6, 0, 0, 0, (i / 12) * 6.283);
  return { body: k.build(), wheel: wheel.build() };
}

/** The Dwarf Forge, between the Flooded Hall and the Lava Chamber: a dry hall of the old dwarves where the hammers never rest. */
export function dwarfForge(o: Outpost, seed: number): OutpostWorks {
  const rng = mulberry32(seed ^ 0xf049);
  const y = yard(o);
  const { works: w, put, light, fire, person } = y;
  const gz = o.gate.z - o.z;

  greatFire(y, rng, STONE[1]);
  put(pavedRing(rng, STONE), 0, 0);
  put(paving(rng, o.r + 1, 6.8, 3.6, STONE), 0, 0);
  put(paving(rng, -6.8, gz + 6, 3.6, STONE), 0, 0);

  // The gate in: two squared pillars under a beam with crossed hammers.
  const way = new Kit();
  for (const e of [-1, 1]) {
    way.box(1, 5, 1, 0x857a6e, e * 3.4, 2.5, 0).box(1.3, 0.6, 1.3, STONE[3], e * 3.4, 0.3, 0).box(1.2, 0.24, 1.2, GOLD, e * 3.4, 4.3, 0);
    beam(way, [e * 1.0, 5.5, 0.55], [-e * 0.8, 7.1, 0.55 + e * 0.06], 0.1, BARK_DARK);
    way.box(0.95, 0.55, 0.5, STEEL, -e * 0.85, 7.15, 0.55 + e * 0.06, 0, 0, e * 0.85);
  }
  way.box(9, 0.9, 1.1, 0x857a6e, 0, 5.4, 0).box(9.2, 0.16, 1.2, GOLD, 0, 5.0, 0);
  put(way.build(), 0, o.r - 3.6, 0, 0, [-3.5, 0, 0.8], [3.5, 0, 0.8]);

  // The furnace, its anvils, coal and quenching trough.
  const [fx, fz, ft] = [-14.6, -15.4, 0.62];
  const f = furnace(rng);
  put(f.body, fx, fz, ft, 4.8, ...solidBox(8.4, 6, 1.5), [-5.1, 1.3, 1.1], [5.1, 1.3, 1.1]);
  light(f.hot, fx, fz, ft, 0xff5a14);
  light(f.fire, fx, fz, ft, 0xffb040);
  fire(fx + Math.sin(ft) * 5, 2, fz + Math.cos(ft) * 5, 0, 44, 20, 0.7, 0xff8030);
  for (const e of [-1, 1]) w.smoke.push({ x: o.x + fx + e * 1.7 * Math.cos(ft) - 0.8 * Math.sin(ft), y: 13.4, z: o.z + fz - e * 1.7 * Math.sin(ft) - 0.8 * Math.cos(ft) });
  for (const [x, z, t] of [[-6.6, -12.2, 0.3], [-15.4, 3.4, 1.2]]) {
    const a = anvil();
    put(a.body, x, z, t, 0, [0, 0, 0.75]);
    light(a.hot, x, z, t, EMBER);
  }
  const trough = new Kit().box(2.4, 0.7, 1, BARK_DARK, 0, 0.35, 0).box(2.1, 0.06, 0.76, 0x2a7a86, 0, 0.68, 0);
  for (const x of [-0.9, 0.9]) trough.box(0.12, 0.78, 1.08, IRON, x, 0.37, 0);
  put(trough.build(), -6.4, -16.8, 0.5, 0, [-0.7, 0, 0.7], [0.7, 0, 0.7]);
  y.vault(0.76);
  const coal = new Kit();
  for (let i = 0; i < 40; i++) coal.add(lump(0.16 + rng() * 0.18), pick(rng, [0x25222a, 0x302c34, 0x1c1a20]), (rng() - 0.5) * 2.4 * (1 - i / 60), 0.12 + (i / 40) * 0.8, (rng() - 0.5) * 2 * (1 - i / 60), rng(), rng());
  put(coal.build(), -21.6, -8.8, 0, 0, [0, 0, 1.3]);

  // The trip hammer and its wheel.
  const hammer = tripHammer();
  const [hx, hz, ht] = [14.6, -15.2, -0.55];
  put(hammer.body, hx, hz, ht, 1.8, [-2.6, 0, 1.4], [0, 0, 1.1], [2.2, 0, 1.2]);
  w.wheels.push({ geo: hammer.wheel, x: o.x + hx - 2.6 * Math.cos(ht) + 1.55 * Math.sin(ht), y: 1.95, z: o.z + hz + 2.6 * Math.sin(ht) + 1.55 * Math.cos(ht), turn: ht, speed: 0.8 });
  fire(hx, 3.2, hz + 1.8, 0, 12, 11, 0);

  // The kings before the deep door.
  for (const e of [-1, 1]) {
    put(statue(), e * 7.6, -21.4, -e * 0.25, 1.4, [0, 0, 1.7]);
    const [slab, rune] = [new Kit().box(1.2, 2.5, 0.6, STONE[1], 0, 1.25, 0).box(1.4, 0.3, 0.8, STONE[3], 0, 0.15, 0).add(new THREE.ConeGeometry(0.85, 0.6, 4), STONE[1], 0, 2.7, 0, 0, Math.PI / 4), new Kit()];
    for (const [y0, t] of [[2.1, 0.5], [1.6, -0.5], [1.1, 0.4]]) rune.box(0.1, 0.4, 0.05, 0xffffff, 0.08, y0, 0.32, 0, 0, t).box(0.1, 0.36, 0.05, 0xffffff, -0.1, y0, 0.32, 0, 0, -t * 1.4);
    put(slab.build(), e * 5.4, 16.6, -e * 0.3, 0, [0, 0, 0.8]);
    light(rune.build(), e * 5.4, 16.6, -e * 0.3, RUNE);
  }

  // Homes in the rock, to the east and the west.
  for (const [x, z, t] of [[22.6, 4.4, -Math.PI / 2 - 0.12], [-19.8, 12.2, 2.05 - 0.1]]) {
    const h = hallFront(rng);
    put(h.body, x, z, t, 0, ...[-3.4, -2.1, -0.7, 0.7, 2.1, 3.4].map((u): [number, number, number] => [u, -0.2, 0.95]));
    light(h.lit, x, z, t, 0xffb24a);
    fire(x + Math.sin(t) * 1.6, 2.6, z + Math.cos(t) * 1.6, 0, 13, 11, 0);
  }

  put(table(), 12.6, 13.4, -0.5, 0, [-0.8, 0, 1.0], [0.8, 0, 1.0]);
  y.vault(0.92);
  const kegs = new Kit();
  for (const [x, u, z] of [[-0.8, 0, 0], [0, 0, 0], [0.8, 0, 0], [-0.4, 0.86, 0], [0.4, 0.86, 0]]) barrel(kegs, x, u, z);
  put(kegs.build(), 16.4, 16.4, -0.7, 0, [-0.6, 0, 0.6], [0.6, 0, 0.6]);
  put(rack(rng), -9.8, 16.8, 0.4, 0, [-1.2, 0, 0.6], [0, 0, 0.6], [1.2, 0, 0.6]);
  put(rack(rng), 20, -8.4, -1.1, 0, [-1.2, 0, 0.6], [0, 0, 0.6], [1.2, 0, 0.6]);
  put(stores(rng), 9.6, 19.6, -0.3, 0, [-0.8, 0.1, 0.7], [0.2, 0.2, 0.8], [1.1, 0, 0.5]);
  // Ore comes in by rail from the east.
  const v = (x: number, z: number) => new THREE.Vector3(x, 0, z);
  put(rails(rng, [v(24, -3), v(19, -4), v(14.5, -9.8), v(9, -11), v(0, -11.6), v(-4.4, -12.6)].reverse()), 0, 0);
  const cart = new Kit().box(1.7, 0.7, 1.1, RUST, 0, 0.8, 0).box(1.86, 0.12, 1.26, IRON, 0, 1.18, 0);
  for (const x of [-0.5, 0.5]) for (const e of [-1, 1]) cart.add(cyl(0.26, 0.26, 0.1, 10), IRON, x, 0.34, e * 0.52, Math.PI / 2);
  for (let i = 0; i < 9; i++) cart.add(lump(0.24), pick(rng, [0x7a6a5c, GOLD, 0x5c534d]), (rng() - 0.5) * 1.2, 1.25, (rng() - 0.5) * 0.7, rng(), rng());
  put(cart.build(), 7.6, -11.2, 0.1, 0, [-0.4, 0, 0.75], [0.4, 0, 0.75]);
  put(plot(rng, 4.2, 3.2), -10.6, 21, 0.4, 0, [0, -0.7, 1.0]);

  lanterns(y, [[-3.2, 13.4], [3.2, 9.6], [-3.2, -9.2], [3.2, -15.4], [-3.2, -20.6]]);

  const gate = deepDoor(rng);
  put(gate.rock, 0, gz - 0.2, 0, 0, [-6.2, 2, 0.8], [6.2, 2, 0.8], [-4.3, 0.2, 0.9], [4.3, 0.2, 0.9]);
  light(gate.glow, 0, gz - 0.2, 0, 0xffa030);
  fire(0, 2.6, gz + 2, 0, 30, 18, 0, 0xff7a30);
  w.dark = { geo: gate.dark, x: o.x, z: o.gate.z - 0.2 };

  jeweller(y);
  guards(y, [2.3, o.r - 1.9, 0.12], [3.6, gz + 4, 0.3]);
  person('smith', 'chop', -6.2, -10.8, Math.PI + 0.25);
  person('smith', 'chop', -13.9, 4.1, -1.95);
  person('smith', 'stand', 12.4, -11.6, -0.4);
  person('smith', 'walk', 8.2, 6, 0, [8, -6.6]);
  person('smith', 'sit', Math.sin(3.98) * 3.85, Math.cos(3.98) * 3.85, 3.98 - Math.PI);
  person('smith', 'stand', 10.6, 11.6, 0.7);
  return w;
}
