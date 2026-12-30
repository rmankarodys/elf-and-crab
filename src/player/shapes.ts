/**
 * Shapes the Knight and the Barbarian are cut from (knightLook.ts, barbarianLook.ts), in the style of the Elf's gear:
 * flat faces, sharp edges, layered plates and cloth. Metres.
 */
import * as T from 'three';
import { limb, surface, type Paint, type Sculpt, type V } from '../game/sculpt';

/** What gear he wears, for his linen (linen.ts) to leave out what it takes the place of; `cloth`, `hands`: colours that come with it. */
export interface Dressed {
  worn(slot: 'helmet' | 'armor' | 'cape' | 'belt' | 'gloves' | 'pants' | 'boots' | 'offhand'): boolean;
  /** The cloth under the armour worn. */
  cloth?: number;
  /** Its sleeves, close round the arms (none: they're bare below its shoulders). */
  sleeves?: number;
  /** Palms and fingers of the gloves worn. */
  hands?: readonly [palm: number, fingers: number];
  /** The cape's colour and its clasp's, for the collar that holds it on a shirt. */
  clasp?: readonly [cloth: number, metal: number];
  /** The helmet leaves his hair to be seen (a circlet), or takes all of it in (a hood). */
  hair?: 'free' | 'hidden';
}
/** No gear at all. */
export const BARE: Dressed = { worn: () => false };

export const suffix = (k: number) => (k < 0 ? 'R' : 'L');
/** Elbow and wrist at rest. `sx`: how far out the shoulders sit. */
export const arm = (sx: number, k: number): [V, V] => [[k * (sx + 0.07), 1.2, -0.03], k < 0 ? [-(sx + 0.05), 0.97, 0.13] : [sx + 0.08, 0.95, 0.05]];
export const mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** Anything shapes can be hung on: a hero, or a piece of gear. */
export interface Pen { put(bone: string, geo: T.BufferGeometry, paint: Paint, o?: { ink?: boolean }): Pen; both(fn: (k: 1 | -1) => void): unknown }

export type P2 = readonly [number, number];

/** A sheet with some thickness over `us` x `ts`: `at` says where, `thick` (m) goes inward along the normal. */
export function drape(at: (u: number, t: number) => V, us: readonly number[], ts: readonly number[], thick = 0.012): T.BufferGeometry {
  const [n, m] = [us.length, ts.length], front = ts.flatMap((t) => us.map((u) => new T.Vector3(...at(u, t))));
  const g = new T.BufferGeometry(), idx: number[] = [];
  for (let r = 1; r < m; r++) for (let c = 1; c < n; c++) { const d = r * n + c; idx.push(d - n - 1, d - 1, d, d - n - 1, d, d - n); }
  g.setAttribute('position', new T.Float32BufferAttribute(front.flatMap((v) => v.toArray()), 3)); g.setIndex(idx); g.computeVertexNormals();
  const no = g.getAttribute('normal'), back = front.map((v, i) => v.clone().addScaledVector(new T.Vector3().fromBufferAttribute(no, i), -thick));
  const B = n * m, all = [...idx]; for (let i = 0; i < idx.length; i += 6) all.push(B + idx[i], B + idx[i + 2], B + idx[i + 1], B + idx[i + 3], B + idx[i + 5], B + idx[i + 4]);
  const loop = [...Array(m - 1).keys()].map((r) => r * n).concat([...Array(n - 1).keys()].map((c) => (m - 1) * n + c), [...Array(m - 1).keys()].map((r) => (m - r) * n - 1), [...Array(n - 1).keys()].map((c) => n - 1 - c));
  loop.forEach((p, i) => { const q = loop[(i + 1) % loop.length]; all.push(p, B + p, B + q, p, B + q, q); });
  const out = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([...front, ...back].flatMap((v) => v.toArray()), 3)); out.setIndex(all); out.userData.quads = true;
  return out;
}
/** Steps from a to b. */
export const run = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
/** Between rows of numbers, straight. */
export const along = (rows: readonly (readonly number[])[], t: number): number[] => { const i = Math.min(rows.length - 2, Math.floor(t * (rows.length - 1))), f = t * (rows.length - 1) - i; return rows[i].map((v, k) => v + (rows[i + 1][k] - v) * f); };
/** A flat plate: an outline (counter-clockwise from outside) and how thick; bulged by `dome` in its middle. */
export function plate(points: readonly V[], thick: number, dome = 0): T.BufferGeometry {
  const v = points.map((p) => new T.Vector3(...p)), mid = v.reduce((a, b) => a.add(b), new T.Vector3()).divideScalar(v.length), n = new T.Vector3();
  v.forEach((p, i) => n.add(p.clone().sub(mid).cross(v[(i + 1) % v.length].clone().sub(mid)))); n.normalize();
  const all = [...v, mid.clone().addScaledVector(n, dome), ...v.map((p) => p.clone().addScaledVector(n, -thick))], c = v.length, idx: number[] = [];
  for (let i = 0; i < c; i++) { const j = (i + 1) % c; idx.push(i, j, c, i, c + 1 + i, c + 1 + j, i, c + 1 + j, j); if (i > 1) idx.push(c + 1, c + 1 + i, c + i); }
  const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(all.flatMap((p) => p.toArray()), 3)); g.setIndex(idx);
  return g;
}
/** Where the front (or back) of a shape is at x, y. */
export const on = (geo: T.BufferGeometry, x: number, y: number, lift: number, way = 1): V => { const p = surface(geo, [x, y, 0], [0, 0, way]); return [x, y, p.z + lift * way]; };
/** A flat shape laid on the front of another, and a line of trim. */
export const lay = (geo: T.BufferGeometry, points: readonly P2[], lift = 0.012, thick = 0.02, dome = 0) => plate(points.map(([x, y]) => on(geo, x, y, lift)), thick, dome);
export function piping(geo: T.BufferGeometry, points: readonly P2[], wide: number, lift = 0.014, way = 1): T.BufferGeometry {
  const side = points.map(([x, y], i) => { const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x, y, (-(b[1] - a[1]) / d) * wide, ((b[0] - a[0]) / d) * wide]; });
  return drape((u, t) => { const [x, y, nx, ny] = along(side, t); return on(geo, x + nx * u * way, y + ny * u * way, lift, way); }, [-0.5, 0.5], run(0, 1, points.length - 1), 0.016);
}
/** A lock of hair, a plume, a beard: a ridge down its middle, its edges sharp. `out`: which way it faces. */
export function lock(points: readonly (readonly [x: number, y: number, z: number, wide: number, deep: number])[], out: V, steps = 1): T.BufferGeometry {
  const face = new T.Vector3(...out).normalize(), rows = run(0, 1, (points.length - 1) * steps).map((t) => along(points, t)), pos: number[] = [], idx: number[] = [];
  rows.forEach((r, i) => {
    const [a, b] = [rows[Math.max(0, i - 1)], rows[Math.min(rows.length - 1, i + 1)]], dir = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const across = face.clone().cross(dir).normalize(), up = dir.clone().cross(across).normalize();
    for (const [p, q] of [[1, 0], [0.12, 1], [-1, 0], [0, -0.7]]) pos.push(...[0, 1, 2].map((k) => r[k] + across.getComponent(k) * p * r[3] + up.getComponent(k) * q * r[4]));
    if (i) for (let j = 0; j < 4; j++) { const [c, d] = [i * 4 - 4 + j, i * 4 - 4 + ((j + 1) % 4)]; idx.push(c, d + 4, d, c, c + 4, d + 4); }
  });
  const e = (rows.length - 1) * 4; idx.push(0, 1, 2, 0, 2, 3, e, e + 2, e + 1, e, e + 3, e + 2);
  const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.userData.quads = false;
  // Whichever way it was wound, outside is outside.
  g.computeBoundingSphere(); let vol = 0; const v = (i: number) => new T.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
  for (let i = 0; i < idx.length; i += 3) vol += v(idx[i]).dot(v(idx[i + 1]).cross(v(idx[i + 2])));
  if (vol < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); }
  return g;
}
/** A band round the y axis at (0, y, z): from angle a to b (0 = front). */
export const shell = (rows: readonly (readonly [y: number, rx: number, rz: number, z: number])[], a: number, b: number, n: number, thick = 0.014) =>
  drape((u, t) => { const [y, rx, rz, z] = along(rows, t); return [Math.sin(u) * rx, y, z + Math.cos(u) * rz]; }, run(a, b, n), run(0, 1, rows.length - 1), thick);

/** The right hand: a fist round an upright grip at `w`. */
export function fist(s: Sculpt, w: V, palm: number, fingers: number, size = 1): void {
  const p = (x: number, y: number, z: number): V => [w[0] + x * size, w[1] + y * size, w[2] + z * size];
  s.put('wrR', limb([[...p(-0.034, 0.058, -0.012), 0.03 * size, 0.045 * size], [...p(-0.036, -0.055, -0.008), 0.028 * size, 0.042 * size]], { radial: 9, steps: 1, round: 0.3 }), palm);
  for (let i = 0; i < 4; i++) { const y = 0.05 - i * 0.034, r = (i === 3 ? 0.0165 : 0.0185) * size; s.put('wrR', limb([[...p(-0.045, y, 0.026), r], [...p(-0.012, y, 0.054), r], [...p(0.034, y, 0.04), r * 0.96], [...p(0.044, y, 0.004), r * 0.85]], { radial: 5, steps: 1 }), fingers); }
  s.put('wrR', limb([[...p(-0.02, 0.066, -0.012), 0.021 * size], [...p(0.012, 0.074, 0.03), 0.02 * size], [...p(0.042, 0.066, 0.052), 0.016 * size]], { radial: 5, steps: 1 }), palm);
}
/** The left hand: open, the fingers a little bent. */
export function open(s: Sculpt, e: V, w: V, palm: number, fingers: number, size = 1): void {
  const down = new T.Vector3(w[0] - e[0], w[1] - e[1], w[2] - e[2]).normalize(), out = new T.Vector3(1, 0, 0.12).normalize(), fore = out.clone().cross(down).normalize().negate();
  const p = (d: number, f: number, o: number): V => new T.Vector3(...w).addScaledVector(down, d * size).addScaledVector(fore, f * size).addScaledVector(out, o * size).toArray();
  s.put('wrL', limb([[...p(-0.03, 0, 0), 0.03 * size, 0.034 * size], [...p(0.02, 0, 0.002), 0.025 * size, 0.05 * size], [...p(0.07, 0, 0), 0.021 * size, 0.046 * size]], { radial: 9, steps: 1, round: 0.2 }), palm);
  [[0.034, 0.066], [0.0115, 0.078], [-0.0115, 0.072], [-0.034, 0.056]].forEach(([f, long]) => s.put('wrL', limb([[...p(0.066, f, 0), 0.0155 * size], [...p(0.074 + long * 0.52, f * 1.04, -0.006), 0.0145 * size], [...p(0.07 + long, f * 1.02, -0.03), 0.0115 * size]], { radial: 5, steps: 1 }), fingers));
  s.put('wrL', limb([[...p(0.0, 0.036, -0.006), 0.019 * size], [...p(0.036, 0.064, -0.02), 0.0165 * size], [...p(0.074, 0.066, -0.03), 0.012 * size]], { radial: 5, steps: 1 }), fingers);
}
