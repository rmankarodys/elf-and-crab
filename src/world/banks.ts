import * as THREE from 'three';
import { TILE, type WalkMap } from '../game/walkmap';
import { mulberry32 } from '../util/rng';
import { BARK, beam, lump, MOSS, ROCK, ROCK_DARK } from './outpostKit';
import { heightOf, raised, SIDES, type Storey } from './storey';
import { Kit } from './works';

/**
 * The Woodland's high ground: no cliffs, but steep banks of grass and earth. The land there is drawn
 * from the storey's own heights, softened: the edge above rounds off, the foot runs out into the grass,
 * and corners are rounded. (Who can go where is still decided tile by tile: storey.ts.)
 */
const CELLS = 5;

/** A slow wobble, so no bank runs straight. */
const wobble = (x: number, z: number) => 0.5 * Math.sin(x * 0.9 + z * 0.37) + 0.5 * Math.sin(z * 1.13 - x * 0.51 + 2);

/** Where round a point the heights are taken: eight near, twelve further out. */
const NEAR = Array.from({ length: 8 }, (_, j) => [Math.cos((j * Math.PI) / 4) * 0.5, Math.sin((j * Math.PI) / 4) * 0.5]);
const ROUND = Array.from({ length: 12 }, (_, j) => [Math.cos((j * Math.PI) / 6 + 0.2), Math.sin((j * Math.PI) / 6 + 0.2)]);

/** How high the bank stands at (x, z): the storey's height, averaged over half a metre or so all round. */
export function bankHeight(s: Storey, x: number, z: number): number {
  const raw = (px: number, pz: number) => {
    const c = Math.floor((px - s.originX) / TILE);
    const r = Math.floor((pz - s.originZ) / TILE);
    const i = r * s.cols + c;
    return c < 0 || r < 0 || c >= s.cols || r >= s.rows || !s.at[i] ? 0 : heightOf(s, i, px, pz);
  };
  const k = wobble(x, z);
  const wide = 0.58 + 0.1 * k;
  const [cx, cz] = [x + 0.1 * Math.sin(z * 1.7), z + 0.1 * Math.sin(x * 1.9 + 1)];
  let sum = raw(cx, cz);
  for (const p of NEAR) sum += raw(cx + p[0] * wide, cz + p[1] * wide);
  for (const p of ROUND) sum += raw(cx + p[0] * wide, cz + p[1] * wide);
  return sum / 21;
}

/** Is tile (c, r) part of a bank: does anything next to it lie at another height? */
export function onBank(s: Storey, c: number, r: number): boolean {
  if (c < 1 || r < 1 || c >= s.cols - 1 || r >= s.rows - 1) return false;
  const k = s.at[r * s.cols + c];
  if (k > 1) return true;
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (s.at[(r + dr) * s.cols + c + dc] !== k) return true;
  return false;
}

/** The banks' ground in the tiles from (c0, r0) on (null: none here). */
export function bankGround(s: Storey, m: WalkMap, c0: number, r0: number, size: number): THREE.BufferGeometry | null {
  const [at, normals]: [number[], number[]] = [[], []];
  const step = TILE / CELLS;
  const known = new Map<string, [number, number, number, number]>();
  const point = (i: number, j: number): [number, number, number, number] => {
    const key = `${i}:${j}`;
    const old = known.get(key);
    if (old) return old;
    const [x, z] = [m.originX + i * step, m.originZ + j * step];
    const y = bankHeight(s, x, z);
    const e = 0.2;
    const n = new THREE.Vector3(bankHeight(s, x - e, z) - bankHeight(s, x + e, z), 2 * e, bankHeight(s, x, z - e) - bankHeight(s, x, z + e)).normalize();
    // (Where it's level with the ground, the ground itself shows.)
    const p: [number, number, number, number] = [y < 0.03 ? -0.04 : y, n.x, n.y, n.z];
    known.set(key, p);
    return p;
  };
  for (let r = r0; r < Math.min(r0 + size, m.rows); r++)
    for (let c = c0; c < Math.min(c0 + size, m.cols); c++) {
      if (!onBank(s, c, r)) continue;
      for (let j = 0; j < CELLS; j++) for (let i = 0; i < CELLS; i++) {
        const [a, b] = [c * CELLS + i, r * CELLS + j];
        const q = [[a, b], [a, b + 1], [a + 1, b], [a + 1, b], [a, b + 1], [a + 1, b + 1]] as const;
        if (q.every(([u, v]) => point(u, v)[0] < 0)) continue;
        for (const [u, v] of q) {
          const [y, nx, ny, nz] = point(u, v);
          const [x, z] = [m.originX + u * step, m.originZ + v * step];
          at.push(x, y - raised(s, x, z), z);
          normals.push(nx, ny, nz);
        }
      }
    }
  if (!at.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
  return geo;
}

/** What's in the banks: roots that hang out of them, and here and there a mossy stone at the foot. */
export function bankWork(s: Storey, m: WalkMap, c0: number, r0: number, size: number): { works: THREE.BufferGeometry | null; ferns: { x: number; z: number }[] } {
  const [k, rng] = [new Kit(), mulberry32(0xba2c ^ (r0 * 977 + c0))];
  const ferns: { x: number; z: number }[] = [];
  let some = false;
  for (let r = r0; r < Math.min(r0 + size, m.rows); r++)
    for (let c = c0; c < Math.min(c0 + size, m.cols); c++) {
      const i = r * m.cols + c;
      if (s.at[i] !== 1 || !m.tiles[i]) continue;
      const mid = m.centre(c, r);
      for (const [dx, dz] of SIDES) {
        if (!m.isFloor(c + dx, r + dz) || s.at[(r + dz) * m.cols + c + dx]) continue;
        const e = (rng() - 0.5) * 1.5;
        const put = (out: number, side = e): [number, number] => [mid.x + dx * (1 + out) + dz * side, mid.z + dz * (1 + out) + dx * side];
        const luck = rng();
        if (luck < 0.2) {
          // Roots, down over the bank.
          some = true;
          for (let j = 0, n = 2 + Math.floor(rng() * 2); j < n; j++) {
            const side = e + (j - 1) * 0.4;
            const line = [-0.55, -0.12, 0.14, 0.42 + rng() * 0.2].map((out, t): [number, number, number] => {
              const [x, z] = put(out, side + Math.sin(t * 1.7 + j) * 0.16);
              return [x, bankHeight(s, x, z) + (t === 1 ? 0.12 : 0.05), z];
            });
            for (let t = 0; t < 3; t++) beam(k, line[t], line[t + 1], 0.085 - t * 0.02, rng() < 0.6 ? 0x9a7048 : BARK, 0.07 - t * 0.02);
          }
        } else if (luck < 0.32) {
          some = true;
          for (let j = 0, n = 1 + Math.floor(rng() * 2); j < n; j++) {
            const [x, z] = put(0.3 + rng() * 0.15, e + j * 0.55);
            const big = 0.22 + rng() * 0.2;
            k.add(lump(big), rng() < 0.5 ? ROCK : ROCK_DARK, x, big * 0.4, z, rng() * 3, rng() * 3, 0).add(lump(big * 0.8), MOSS, x, big * 0.72, z, rng() * 3, rng() * 3, 0);
          }
        } else if (luck < 0.62) {
          const [x, z] = put(0.5 + rng() * 0.3);
          ferns.push({ x, z });
        }
      }
    }
  if (!some) return { works: null, ferns };
  const works = k.build();
  const p = works.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - raised(s, p.getX(i), p.getZ(i)));
  return { works, ferns };
}
