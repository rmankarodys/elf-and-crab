import * as THREE from 'three';
import { mulberry32 } from '../util/rng';
import { BARK, BARK_DARK, beam, cyl, log as trunk, LOG_END, lump, MOSS } from './outpostKit';
import type { Log } from './logs';
import { Kit } from './works';

const [BIRCH, BIRCH_DARK, CAP] = [0xd8d4c4, 0x4a4640, 0xc98a4a];

/** A fallen tree, along x; `broken`: what's left once something big has gone through it. */
export function logGeometry(l: Log, broken = false): THREE.BufferGeometry {
  const rng = mulberry32(Math.floor(l.x * 31 + l.z * 17) >>> 0);
  const k = new Kit();
  const r = l.high / 2;
  const bark = l.birch ? BIRCH : BARK;
  if (broken) {
    for (const e of [-1, 1]) {
      const long = l.long * 0.2;
      trunk(k, long, r, bark, e * (l.long / 2 - long / 2 + 0.25), r * 0.8, e * 0.2, e * 0.5);
    }
    for (let i = 0; i < 12; i++) k.box(0.25 + rng() * 0.5, 0.05, 0.08 + rng() * 0.1, rng() < 0.5 ? LOG_END : BARK_DARK, (rng() - 0.5) * l.long * 0.8, 0.04, (rng() - 0.5) * 2.4, 0, rng() * 3, 0);
    return k.build();
  }
  trunk(k, l.long, r, bark, 0, r * 0.94, 0);
  // Stubs of its boughs, clear of where he jumps.
  for (const [x, side] of [[-l.long * 0.36, 1], [l.long * 0.38, -1]]) beam(k, [x, r, side * r * 0.6], [x + 0.12, r + 0.22, side * (r + 0.3)], 0.075, l.birch ? BIRCH_DARK : BARK_DARK, 0.05);
  if (l.birch) {
    for (let i = 0; i < 9; i++) k.add(cyl(r * 1.012, r * 1.012, 0.035 + rng() * 0.05, 8), BIRCH_DARK, (rng() - 0.5) * l.long * 0.92, r * 0.94, 0, 0, 0, Math.PI / 2);
  } else {
    for (let i = 0; i < 7; i++) {
      const s = 0.16 + rng() * 0.14;
      const g = lump(s).scale(1.7, 0.4, 1);
      k.add(g, MOSS, (rng() - 0.5) * l.long * 0.85, r * 1.9, (rng() - 0.5) * r * 0.7, 0, rng() * 0.5, 0);
    }
  }
  for (let i = 0; i < 4; i++) k.add(cyl(0.1, 0.13, 0.035, 7), CAP, l.long * (0.12 + i * 0.05), r * (0.8 + (i % 2) * 0.45), r * 0.97);
  return k.build();
}
