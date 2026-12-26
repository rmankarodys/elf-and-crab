import * as THREE from 'three';
import type { Circle } from '../game/combat';
import type { FolkPlan } from '../player/folk';
import { mulberry32 } from '../util/rng';
import type { Outpost } from './outposts';
import { Kit } from './works';

/** What stands in an outpost, for the level to put up (dungeon.ts). */
export interface OutpostWorks {
  /** Built things, each one shape; `wide`: how far from its middle (m) it can hide someone (0: too low to). */
  still: { geo: THREE.BufferGeometry; x: number; z: number; turn: number; wide: number }[];
  /** Things that glow, in the same place as their building. */
  lit: { geo: THREE.BufferGeometry; x: number; z: number; turn: number; color: number }[];
  blocks: Circle[];
  fires: { x: number; y: number; z: number; size: number; intensity: number; reach: number; loud: number }[];
  smoke: { x: number; y: number; z: number }[];
  folk: FolkPlan[];
}

const [BARK, BARK_DARK, LOG_END, PLANK, PLANK_DARK] = [0x7b5533, 0x5d3f26, 0xc79a62, 0x94683f, 0x6d4a2c];
const [HIDE, HIDE_LIGHT, HIDE_DARK] = [0xb98d5d, 0xd9b684, 0x8a6440];
const [ROCK, ROCK_DARK, MOSS] = [0x827d74, 0x5f5b56, 0x6c8a3a];
const [IRON, BONE, RED] = [0x3b3a40, 0xe6dcc2, 0xa8382e];

const cyl = (r1: number, r2: number, h: number, n = 7) => new THREE.CylinderGeometry(r2, r1, h, n);
const lump = (r: number) => new THREE.IcosahedronGeometry(r, 0);

/** A log along x with pale sawn ends. */
function log(k: Kit, long: number, r: number, color: number, x: number, y: number, z: number, ry = 0): void {
  k.add(cyl(r, r, long, 8), color, x, y, z, 0, ry, Math.PI / 2);
  for (const e of [-1, 1]) k.add(cyl(r * 0.84, r * 0.84, 0.02, 8), LOG_END, x + Math.cos(ry) * e * (long / 2 + 0.005), y, z - Math.sin(ry) * e * (long / 2 + 0.005), 0, ry, Math.PI / 2);
}

function antlers(k: Kit, x: number, y: number, z: number, s = 1): void {
  k.add(lump(0.16 * s), BONE, x, y, z);
  for (const e of [-1, 1]) {
    k.add(cyl(0.045 * s, 0.035 * s, 0.6 * s, 5), BONE, x + e * 0.27 * s, y + 0.22 * s, z, 0, 0, -e * 0.85);
    for (const [u, h] of [[0.32, 0.34], [0.46, 0.44], [0.55, 0.3]]) k.add(new THREE.ConeGeometry(0.035 * s, h * s, 5), BONE, x + e * u * s, y + (0.36 + (u - 0.3) * 0.6 + h * 0.3) * s, z, 0, 0, e * 0.18);
  }
}

/** A cabin of whole logs, its door and porch to the south. */
function lodge(rng: () => number, w: number, d: number, high: number): { body: THREE.BufferGeometry; lit: THREE.BufferGeometry } {
  const [k, glow] = [new Kit(), new Kit()];
  const [r, tint] = [0.21, () => (rng() < 0.4 ? BARK_DARK : rng() < 0.5 ? BARK : 0x87603b)];
  const rows = Math.round(high / (r * 1.85));
  // Rough stones to stand on.
  k.box(w + 0.5, 0.24, d + 0.5, ROCK_DARK, 0, 0.12, 0);
  for (let i = 0; i < 16; i++) {
    const side = i % 4;
    const u = rng() - 0.5;
    k.add(lump(0.2 + rng() * 0.12), rng() < 0.5 ? ROCK : ROCK_DARK, side < 2 ? u * w : (side === 2 ? -1 : 1) * (w / 2 + 0.25), 0.12, side < 2 ? (side ? -1 : 1) * (d / 2 + 0.25) : u * d, rng(), rng(), rng());
  }
  for (let i = 0; i < rows; i++) {
    const y = 0.3 + r + i * r * 1.85;
    for (const e of [-1, 1]) log(k, w + 0.7, r, tint(), 0, y, e * (d / 2 - 0.1));
    for (const e of [-1, 1]) log(k, d + 0.6, r, tint(), e * (w / 2 - 0.1), y + r * 0.9, 0, Math.PI / 2);
  }
  const eaves = 0.3 + rows * r * 1.85 + 0.1;
  const rise = d * 0.42;
  // The gables, then a roof of overlapping boards, mossy here and there.
  for (const e of [-1, 1]) for (let i = 0; i < 5; i++) k.box(0.2, rise / 5, d * (1 - (i + 0.5) / 5), i % 2 ? PLANK_DARK : PLANK, e * (w / 2 - 0.12), eaves + (rise * (i + 0.5)) / 5, 0);
  const slope = Math.atan2(rise, d / 2);
  const long = Math.hypot(rise, d / 2) + 0.75;
  for (const e of [-1, 1])
    for (let c = 0; c < 6; c++) {
      const at = ((c + 0.5) / 6) * long;
      const n = 11 + (c % 2);
      for (let i = 0; i < n; i++) {
        const bw = (w + 1.3) / n;
        const mossy = rng() < 0.04 + c * 0.025;
        k.box(bw * 0.97, 0.09, long / 6 + 0.14, mossy ? 0x5d6340 : [0x5b4a3d, 0x6a5646, 0x625040, 0x73604e][Math.floor(rng() * 4)], -w / 2 - 0.65 + bw * (i + 0.5), eaves + rise + 0.16 - Math.sin(slope) * at + (6 - c) * 0.012 + rng() * 0.03, e * Math.cos(slope) * at, e * (slope - 0.05), 0, (rng() - 0.5) * 0.02);
      }
    }
  log(k, w + 1.5, 0.13, BARK_DARK, 0, eaves + rise + 0.22, 0);
  // The door in its frame, windows with a light behind them.
  const f = d / 2 + 0.12;
  k.box(1.24, 2.02, 0.16, PLANK_DARK, 0, 1.28, f).box(1.0, 1.85, 0.12, PLANK, 0, 1.22, f + 0.06);
  for (const x of [-0.25, 0.25]) k.box(0.03, 1.8, 0.02, BARK_DARK, x, 1.22, f + 0.125);
  for (const y of [0.7, 1.75]) k.box(0.9, 0.09, 0.03, IRON, 0, y, f + 0.13);
  k.add(new THREE.TorusGeometry(0.075, 0.02, 4, 10), IRON, 0.34, 1.22, f + 0.15);
  for (const e of [-1, 1]) {
    const x = e * w * 0.33;
    k.box(0.95, 0.85, 0.14, PLANK_DARK, x, 1.55, f + 0.02);
    glow.box(0.74, 0.64, 0.05, 0xffffff, x, 1.55, f + 0.08);
    k.box(0.06, 0.66, 0.05, PLANK_DARK, x, 1.55, f + 0.115).box(0.76, 0.06, 0.05, PLANK_DARK, x, 1.55, f + 0.115);
    k.box(0.34, 0.86, 0.06, RED, x - 0.66, 1.55, f + 0.08, 0, 0.25).box(0.34, 0.86, 0.06, RED, x + 0.66, 1.55, f + 0.08, 0, -0.25);
    k.box(1.1, 0.16, 0.28, PLANK, x, 1.06, f + 0.2);
    for (let i = 0; i < 6; i++) k.add(lump(0.1), [0xf2c84b, 0xe8637a, 0x5f8a35, 0xf4efe0][i % 4], x - 0.42 + i * 0.17, 1.2 + (i % 2) * 0.05, f + 0.22);
  }
  antlers(k, 0, 2.62, f + 0.12, 1.15);
  k.box(1.7, 0.14, 0.9, PLANK, 0, 0.2, f + 0.5).box(1.3, 0.12, 0.45, PLANK_DARK, 0, 0.08, f + 1.1);
  // A stone chimney.
  for (let i = 0; i < 9; i++) k.box(0.85 - i * 0.02, 0.5, 0.85 - i * 0.02, i % 2 ? ROCK : ROCK_DARK, w * 0.3 + (rng() - 0.5) * 0.05, eaves - 0.6 + i * 0.42, -d * 0.22, 0, (rng() - 0.5) * 0.12);
  return { body: k.build(), lit: glow.build() };
}

/** A hide tent on crossed poles, open to the south. */
function tent(rng: () => number, r: number, high: number): THREE.BufferGeometry {
  const k = new Kit();
  const n = 9;
  const top = new THREE.Vector3(0, high, 0);
  for (let i = 0; i < n; i++) {
    const [a, b] = [((i + 0.5) / n) * Math.PI * 2, ((i + 1.5) / n) * Math.PI * 2];
    const open = i === n - 1; // faces +z
    const p = (t: number, y: number, out = 1) => new THREE.Vector3(Math.sin(t) * r * (1 - y / high) * out, y, Math.cos(t) * r * (1 - y / high) * out);
    // The pole at this corner, crossing the others at the top.
    const foot = p(a, 0, 1.04);
    const tip = top.clone().multiplyScalar(1.22).sub(foot.clone().multiplyScalar(0.2)).setY(high * 1.2);
    const way = tip.clone().sub(foot);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()));
    k.add(cyl(0.05, 0.035, way.length(), 5), BARK_DARK, (foot.x + tip.x) / 2, (foot.y + tip.y) / 2, (foot.z + tip.z) / 2, e.x, e.y, e.z);
    const sew = (q: THREE.Vector3[], color: number) => {
      const g = new THREE.BufferGeometry().setFromPoints([q[0], q[1], q[2], q[0], q[2], q[3]]);
      g.computeVertexNormals();
      k.add(g, color);
    };
    const hides = [HIDE, HIDE_LIGHT, 0xa87c4e, HIDE_DARK];
    for (const [y0, y1] of [[0.02, high * 0.42], [high * 0.42, high * 0.94]]) {
      if (open && y0 < 0.1) continue;
      sew([p(a, y0), p(b, y0), p(b, y1), p(a, y1)], hides[Math.floor(rng() * 4)]);
    }
    if (open) {
      // The flap, tied back.
      sew([p(a, 0.02), p(a + 0.16, 0.02, 1.16), p(a + 0.2, high * 0.3, 1.1), p(a, high * 0.42)], HIDE_LIGHT);
      sew([p(b - 0.16, 0.02, 1.16), p(b, 0.02), p(b, high * 0.42), p(b - 0.2, high * 0.3, 1.1)], HIDE_LIGHT);
    }
    // Red marks along the hem.
    if (!open) sew([p(a, 0.34, 1.012), p(b, 0.34, 1.012), p(b, 0.5, 1.012), p(a, 0.5, 1.012)], RED);
    k.add(lump(0.15), i % 2 ? ROCK : ROCK_DARK, foot.x * 1.06, 0.07, foot.z * 1.06);
  }
  // Furs to sleep on.
  k.box(1.5, 0.14, 2, 0x6d5a4c, 0, 0.09, -r * 0.2).box(1.2, 0.1, 0.5, 0xc9bcae, 0, 0.2, -r * 0.55);
  return k.build();
}

/** The look-out by the way in. */
function tower(): THREE.BufferGeometry {
  const k = new Kit();
  const h = 5.2;
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.add(cyl(0.17, 0.13, h + 2.2, 7), BARK, x * 1.25, (h + 2.2) / 2, z * 1.25, z * -0.035, 0, x * 0.035);
  for (const y of [1.2, 2.9]) for (const e of [-1, 1]) {
    k.add(cyl(0.07, 0.07, 3.3, 5), BARK_DARK, 0, y + 0.7, e * 1.3, 0, 0, e * 0.95);
    k.add(cyl(0.07, 0.07, 3.3, 5), BARK_DARK, e * 1.3, y + 0.7, 0, e * 0.95, 0, 0);
  }
  for (let i = 0; i < 8; i++) k.box(0.42, 0.1, 3.4, i % 2 ? PLANK : PLANK_DARK, -1.54 + i * 0.44, h, 0);
  for (const e of [-1, 1]) for (const y of [0.5, 0.95]) k.box(3.2, 0.1, 0.09, BARK, 0, h + y, e * 1.55).box(0.09, 0.1, 3.2, BARK, e * 1.55, h + y, 0);
  k.add(new THREE.ConeGeometry(2.75, 1.5, 4, 1).rotateY(Math.PI / 4), 0x6a5646, 0, h + 2.9, 0).add(new THREE.ConeGeometry(2.0, 1.15, 4, 1).rotateY(Math.PI / 4), 0x5b4a3d, 0, h + 3.35, 0);
  for (const e of [-1, 1]) k.add(cyl(0.05, 0.05, h, 5), BARK_DARK, e * 0.28, h / 2, 1.75, -0.03);
  for (let i = 0; i < 11; i++) k.add(cyl(0.035, 0.035, 0.62, 5), PLANK, 0, 0.35 + i * 0.46, 1.78, 0, 0, Math.PI / 2);
  // A horn to sound, and a pennant.
  k.add(new THREE.ConeGeometry(0.13, 0.6, 7), BONE, 1.1, h + 1.1, 1.6, 0.4, 0, 1.2);
  k.add(cyl(0.04, 0.03, 1.8, 5), BARK_DARK, 0, h + 4.6, 0).box(1.1, 0.5, 0.04, RED, 0.58, h + 5.15, 0, 0, 0, -0.06).box(0.5, 0.24, 0.04, RED, 1.3, h + 5.02, 0, 0, 0, -0.1);
  return k.build();
}

/** A hide stretched on a frame to dry. */
function stretched(color: number): THREE.BufferGeometry {
  const k = new Kit();
  for (const e of [-1, 1]) k.add(cyl(0.06, 0.05, 2.4, 6), BARK, e * 0.85, 1.15, 0, -0.12);
  for (const y of [0.35, 2.05]) k.add(cyl(0.05, 0.05, 2.0, 6), BARK_DARK, 0, y, -(y - 1.15) * 0.12, 0, 0, Math.PI / 2);
  const g = new THREE.BufferGeometry().setFromPoints([[0, 1.9], [0.32, 1.72], [0.66, 1.88], [0.5, 1.4], [0.56, 0.95], [0.68, 0.55], [0.3, 0.72], [0, 0.5], [-0.3, 0.72], [-0.68, 0.55], [-0.56, 0.95], [-0.5, 1.4], [-0.66, 1.88], [-0.32, 1.72]].map(([x, y]) => new THREE.Vector3(x, y, -(y - 1.15) * 0.12 + 0.03)));
  g.setIndex(Array.from({ length: 12 }, (_, i) => [0, i + 1, i + 2]).flat().reverse());
  g.computeVertexNormals();
  k.add(g, color);
  for (const [x, y] of [[0.7, 1.9], [-0.7, 1.9], [0.72, 0.52], [-0.72, 0.52]]) k.box(0.3, 0.02, 0.02, BONE, x, y, 0.03, 0, 0, x * y > 0 ? 0.6 : -0.6);
  return k.build();
}

/** A straw butt with painted rings, arrows in it. */
function target(): THREE.BufferGeometry {
  const k = new Kit();
  for (const e of [-1, 1]) k.add(cyl(0.05, 0.05, 1.9, 5), BARK_DARK, e * 0.42, 0.85, -0.18, -0.22, 0, e * 0.1);
  [[0.72, 0xd8b45e], [0.56, 0xf1ead8], [0.4, 0xb6362b], [0.24, 0xf1ead8], [0.11, 0xb6362b]].forEach(([r, c], i) => k.add(cyl(r, r, 0.2 + i * 0.012, 18), c, 0, 1.12, i * 0.008, Math.PI / 2 - 0.12));
  for (const [x, y, t] of [[0.1, 1.2, 0.1], [-0.25, 1.02, -0.12], [0.03, 1.08, 0.04]]) k.add(cyl(0.013, 0.013, 0.7, 4), 0xe0cda0, x, y, 0.42, Math.PI / 2 - 0.12, 0, t).box(0.1, 0.012, 0.14, RED, x, y + 0.04, 0.72).box(0.012, 0.1, 0.14, RED, x, y + 0.04, 0.72);
  return k.build();
}

/** A hand cart with a load of furs and a barrel. */
function cart(): THREE.BufferGeometry {
  const k = new Kit();
  for (let i = 0; i < 5; i++) k.box(0.32, 0.08, 2.3, i % 2 ? PLANK : PLANK_DARK, -0.66 + i * 0.33, 0.78, 0);
  for (const e of [-1, 1]) {
    k.box(0.08, 0.42, 2.3, PLANK, e * 0.84, 1.02, 0).box(0.09, 0.09, 1.7, BARK, e * 0.62, 0.72, 1.85, 0.16);
    k.add(new THREE.TorusGeometry(0.62, 0.075, 5, 16), PLANK_DARK, e * 1.02, 0.66, -0.2, 0, Math.PI / 2).add(cyl(0.13, 0.13, 0.2, 8), IRON, e * 1.02, 0.66, -0.2, 0, 0, Math.PI / 2);
    for (let i = 0; i < 4; i++) k.box(0.06, 1.2, 0.07, PLANK, e * 1.02, 0.66, -0.2, (i / 4) * Math.PI);
  }
  k.box(1.6, 0.42, 0.08, PLANK_DARK, 0, 1.02, -1.12);
  for (const [i, c] of [HIDE, 0x6d5a4c, HIDE_LIGHT, 0x8d837a].entries()) k.box(1.25 - i * 0.08, 0.13, 1.0, c, -0.05, 0.9 + i * 0.13, -0.4, 0, i * 0.09);
  barrel(k, 0.3, 0.82, 0.65, 0.85);
  return k.build();
}

function barrel(k: Kit, x: number, y: number, z: number, s = 1): void {
  k.add(cyl(0.3 * s, 0.37 * s, 0.42 * s, 10), PLANK, x, y + 0.21 * s, z).add(cyl(0.37 * s, 0.3 * s, 0.42 * s, 10), PLANK, x, y + 0.63 * s, z);
  for (const h of [0.16, 0.68]) k.add(cyl(0.355 * s, 0.355 * s, 0.06, 10), IRON, x, y + h * s, z);
  k.add(cyl(0.27 * s, 0.27 * s, 0.02, 10), PLANK_DARK, x, y + 0.85 * s, z);
}

function woodpile(rng: () => number): THREE.BufferGeometry {
  const k = new Kit();
  for (let row = 0; row < 4; row++) for (let i = 0; i < 7 - row; i++) log(k, 1.3 + rng() * 0.15, 0.19, rng() < 0.5 ? BARK : BARK_DARK, (rng() - 0.5) * 0.12, 0.2 + row * 0.32, -1.15 + row * 0.19 + i * 0.38);
  return k.build();
}

/** The block, a log on it, chips all round. */
function block(rng: () => number): THREE.BufferGeometry {
  const k = new Kit();
  k.add(cyl(0.46, 0.42, 0.55, 10), BARK, 0, 0.27, 0).add(cyl(0.39, 0.39, 0.02, 10), LOG_END, 0, 0.56, 0);
  k.add(cyl(0.15, 0.15, 0.4, 8), BARK_DARK, 0, 0.77, 0).add(cyl(0.125, 0.125, 0.02, 8), LOG_END, 0, 0.98, 0);
  for (let i = 0; i < 16; i++) k.box(0.2, 0.04, 0.08, LOG_END, (rng() - 0.5) * 2.4, 0.03, (rng() - 0.5) * 2.2, 0, rng() * 3);
  return k.build();
}

/** A plot marked out for something to come: pegs, a rope, and timber laid ready. */
function plot(rng: () => number, w: number, d: number): THREE.BufferGeometry {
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

/** Sharpened stakes in a row along x, up to the gate. */
function stakes(rng: () => number, n: number): THREE.BufferGeometry {
  const k = new Kit();
  for (let i = 0; i < n; i++) {
    const h = 2.5 + rng() * 0.6;
    const x = (i - (n - 1) / 2) * 0.46;
    k.add(cyl(0.22, 0.2, h, 7), rng() < 0.5 ? BARK : BARK_DARK, x, h / 2, 0, (rng() - 0.5) * 0.06, 0, (rng() - 0.5) * 0.06).add(new THREE.ConeGeometry(0.21, 0.5, 7), LOG_END, x, h + 0.24, 0);
  }
  for (const y of [0.9, 1.9]) log(k, n * 0.46 + 0.2, 0.08, BARK_DARK, 0, y, 0.24);
  return k.build();
}

/** The arch over the way in: two trunks, a beam, great antlers and hanging furs. */
function arch(): THREE.BufferGeometry {
  const k = new Kit();
  for (const e of [-1, 1]) {
    k.add(cyl(0.34, 0.27, 4.9, 8), BARK, e * 3.1, 2.45, 0);
    k.add(lump(0.4), ROCK, e * 3.4, 0.15, 0.3).add(lump(0.3), ROCK_DARK, e * 2.8, 0.1, 0.35);
    k.box(0.75, 1.5, 0.05, RED, e * 2.0, 3.55, 0.2, 0, 0, e * 0.03).box(0.5, 0.5, 0.06, HIDE_LIGHT, e * 2.0, 3.65, 0.21, 0, 0, Math.PI / 4);
  }
  log(k, 7.6, 0.25, BARK_DARK, 0, 4.55, 0);
  antlers(k, 0, 5.0, 0.15, 2.3);
  return k.build();
}

const lamppost = (): THREE.BufferGeometry => new Kit().add(cyl(0.09, 0.07, 2.7, 6), BARK, 0, 1.35, 0).add(cyl(0.05, 0.05, 0.8, 5), BARK_DARK, 0.3, 2.55, 0, 0, 0, Math.PI / 2).add(new THREE.ConeGeometry(0.2, 0.16, 6), IRON, 0.6, 2.4, 0).add(cyl(0.12, 0.12, 0.04, 6), IRON, 0.6, 2.02, 0).build();
const lamp = (): THREE.BufferGeometry => new Kit().add(cyl(0.1, 0.13, 0.32, 6), 0xffffff, 0.6, 2.2, 0).build();

/**
 * The first few metres of the Crystal Cave, as seen through its mouth: purple rock, light running in the
 * ground, great crystals, growing dim further in. (It brings its own light: no lamp of the camp reaches it.)
 */
function crystalView(k: Kit, rng: () => number): void {
  const DEEP = 15;
  const c = new THREE.Color();
  const dim = (color: number, z: number, side = 1) => c.set(color).multiplyScalar(side * (1 - 0.62 * Math.min(1, -z / DEEP))).getHex();
  // The ground, in flagstones of rock, and the light between them.
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) {
    const z = -0.4 - (i + 0.5) * (DEEP / 9);
    k.box(1.75, 0.06, DEEP / 9 + 0.1, dim([0x4d4288, 0x463b7c, 0x554996, 0x40366f][Math.floor(rng() * 4)], z), (j - 4) * 1.7, 0.05, z, 0, (rng() - 0.5) * 0.12);
  }
  for (let v = 0; v < 6; v++) {
    let [x, z] = [(v - 2.5) * 2 + rng(), -0.2];
    while (z > -DEEP) {
      const [nx, nz] = [THREE.MathUtils.clamp(x + (rng() - 0.5) * 2.2, -6.5, 6.5), z - 0.7 - rng() * 0.9];
      k.box(Math.hypot(nx - x, nz - z) + 0.05, 0.03, 0.07, dim(v % 2 ? 0x62dcf0 : 0xc46cf0, z * 0.6), (x + nx) / 2, 0.1, (z + nz) / 2, 0, -Math.atan2(nz - z, nx - x));
      [x, z] = [nx, nz];
    }
  }
  // Walls and roof: big rough rocks, each face its own shade.
  const rock = (x: number, y: number, z: number, r: number) => k.add(new THREE.IcosahedronGeometry(r, 0), dim([0x3f3579, 0x4a3f8c, 0x362d69, 0x574a9c][Math.floor(rng() * 4)], z), x, y, z, rng() * 3, rng() * 3, rng() * 3);
  for (let z = -1.5; z > -DEEP; z -= 2.1) for (const e of [-1, 1]) for (const [x, y] of [[6.7, 1], [6.8, 3.4], [5.6, 5.4]]) rock(e * (x + rng() * 0.4), y + rng() * 0.4, z, 1.6 + rng() * 0.4);
  for (let z = -2; z > -DEEP; z -= 2.4) for (const x of [-3.4, 0, 3.4]) rock(x + rng() * 0.6, 7 + rng() * 0.4, z, 1.8);
  k.box(13, 8, 0.1, 0x17122f, 0, 3.8, -DEEP - 1.4);
  for (let i = 0; i < 7; i++) rock((i - 3) * 2.2, 0.7 + rng() * 1.6, -DEEP - 0.4, 1.5 + rng() * 0.6);
  // Crystals, one great one among them, and glowing mushrooms.
  const shard = (x: number, z: number, h: number, color: number, lean = 0) => {
    const r = 0.16 + h * 0.13;
    k.add(cyl(r, r * 0.92, h, 6), dim(color, z * 0.5), x, h / 2, z, 0, rng(), lean).add(new THREE.ConeGeometry(r * 0.92, h * 0.4, 6), dim(0xffffff, z * 0.5, 0.96), x - Math.sin(lean) * h * 0.7, h / 2 + Math.cos(lean) * h * 0.7, z, 0, rng(), lean);
  };
  for (const [x, z, h, color] of [[-2.6, -7, 3.1, 0xc79bff], [3.4, -4.6, 1.9, 0x8fe0ff], [-4.6, -3.2, 1.6, 0x8fe0ff], [1.6, -10.5, 2.6, 0xe59bff], [4.9, -9, 2.4, 0xc79bff]]) {
    shard(x, z, h, color);
    shard(x + 0.55, z + 0.25, h * 0.5, color, -0.4);
    shard(x - 0.5, z + 0.3, h * 0.42, color, 0.45);
  }
  for (const [x, z, s] of [[2.5, -2.4, 0.5], [2.95, -2.8, 0.34], [-3.2, -4.9, 0.55], [0.3, -6.6, 0.42]]) k.add(cyl(0.07 * s * 2, 0.05 * s * 2, s, 6), dim(0xe4f6ff, z), x, s / 2, z).add(new THREE.SphereGeometry(s * 0.55, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), dim(0x7ff0dc, z * 0.5), x, s, z);
}

/** The mountain's foot, and the mouth of the cave in it. */
function cave(rng: () => number): { rock: THREE.BufferGeometry; dark: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const [k, dark, glow] = [new Kit(), new Kit(), new Kit()];
  const tint = () => [0xa39c90, 0x8d877d, 0x979084, 0x857f76][Math.floor(rng() * 4)];
  const stone = (x: number, y: number, z: number, r: number, tall = 1) => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const p = g.getAttribute('position');
    const [a, b] = [rng() * 6, rng() * 6];
    for (let i = 0; i < p.count; i++) {
      const [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)];
      const n = r * (1 + 0.16 * Math.sin(px * 4 + a) + 0.16 * Math.sin(py * 5 + pz * 3 + b));
      p.setXYZ(i, px * n, py * n * tall, pz * n);
    }
    k.add(g, tint(), x, y, z, (rng() - 0.5) * 0.5, rng() * 3, (rng() - 0.5) * 0.5);
  };
  // Shoulders either side of the mouth, a brow over it, and the crag rising behind.
  for (const e of [-1, 1]) {
    for (const [x, y, z, r, t] of [[5.7, 1.2, 0.6, 1.9, 1.2], [5.5, 3.9, -0.4, 1.7, 1.1], [7.0, 1.6, 0.2, 2.6, 1.25], [10.2, 1.2, 0.4, 2.7, 1], [13.4, 0.8, 0.8, 2.5, 0.9], [7.2, 5.2, -2.0, 2.9, 1], [11.4, 4.2, -2.6, 3.4, 1]]) stone(e * (x + rng() * 0.4), y, z, r, t);
    // (Close behind them, so nothing of the cave shows through the cracks.)
    for (const [x, y, z, r] of [[8.6, 3, -2.6, 2.6], [6.6, 6.6, -2.4, 2.4], [8.8, 6.4, -4.6, 2.8], [4.6, 8.4, -2.2, 2.2], [9.4, 1.4, -3.4, 2.6]]) stone(e * x, y, z, r);
    k.add(lump(0.5), MOSS, e * 6.2, 4.0, 1.4).add(lump(0.7), MOSS, e * 9.6, 3.6, 1.6);
  }
  for (const [x, y, z, r] of [[-3.2, 6.6, 0.1, 1.7], [-1, 7.0, 0.2, 1.7], [1.2, 7.1, 0.2, 1.8], [3.3, 6.6, 0.1, 1.7], [0, 8.2, -1.2, 2.3], [-3.8, 9.6, -3, 3.2], [3.6, 9.9, -3.2, 3.4], [0, 11.4, -4.4, 3.6], [-7.5, 7.6, -5, 3.8], [7.8, 7.8, -5, 3.8]]) stone(x, y, z, r);
  for (const [x, l] of [[-1.7, 0.9], [-0.9, 0.5], [0.3, 0.7], [1.5, 1.0], [0.9, 0.4]]) k.add(new THREE.ConeGeometry(0.2, l, 5).rotateX(Math.PI), ROCK_DARK, x * 1.5, 5.5 - l / 2, 0.5);
  crystalView(dark, rng);
  for (const [x, z, h, t] of [[-4.2, 0.6, 1.7, 0.25], [-3.8, 1.3, 0.9, 0.5], [4.2, 0.7, 1.4, -0.3], [3.9, 1.4, 0.7, -0.55], [-4.7, 1.4, 1.1, 0.05]]) glow.add(new THREE.OctahedronGeometry(0.3, 0).scale(1, h * 2, 1), 0xffffff, x, h * 0.45, z, 0, 0, t);
  // Nothing lights what's inside, so its faces are shaded here: bright toward the camp, dark away from it.
  const inside = dark.build();
  const [p, tone] = [inside.getAttribute('position'), inside.getAttribute('color')];
  const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const from = new THREE.Vector3(-0.55, 0.62, 0.56);
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    const n = b.fromBufferAttribute(p, i + 1).sub(a).cross(c.fromBufferAttribute(p, i + 2).sub(a)).normalize();
    const f = 0.74 + 0.36 * n.dot(from);
    for (let j = i; j < i + 3; j++) tone.setXYZ(j, tone.getX(j) * f, tone.getY(j) * f, tone.getZ(j) * f);
  }
  return { rock: k.build(), dark: inside, glow: glow.build() };
}

/** The Hunters' Camp, between the Woodland and the Crystal Cave: log cabins and hide tents round a great fire, at the foot of the mountain. */
export function huntersCamp(o: Outpost, seed: number): OutpostWorks & { dark: { geo: THREE.BufferGeometry; x: number; z: number } } {
  const rng = mulberry32(seed ^ 0xca3b);
  const w: OutpostWorks = { still: [], lit: [], blocks: [], fires: [], smoke: [], folk: [] };
  const put = (geo: THREE.BufferGeometry, x: number, z: number, turn = 0, wide = 0, ...blocks: [x: number, z: number, r: number][]) => {
    w.still.push({ geo, x: o.x + x, z: o.z + z, turn, wide });
    // (Blocks are given in the thing's own directions.)
    for (const [bx, bz, r] of blocks) w.blocks.push({ x: o.x + x + bx * Math.cos(turn) + bz * Math.sin(turn), z: o.z + z - bx * Math.sin(turn) + bz * Math.cos(turn), radius: r });
  };
  const light = (geo: THREE.BufferGeometry, x: number, z: number, turn: number, color: number) => w.lit.push({ geo, x: o.x + x, z: o.z + z, turn, color });
  const fire = (x: number, y: number, z: number, size: number, intensity: number, reach: number, loud: number) => w.fires.push({ x: o.x + x, y, z: o.z + z, size, intensity, reach, loud });
  const person = (look: FolkPlan['look'], task: FolkPlan['task'], x: number, z: number, turn: number, to?: [number, number]) => w.folk.push({ look, task, x: o.x + x, z: o.z + z, turn, ...(to ? { to: { x: o.x + to[0], z: o.z + to[1] } } : {}) });

  // The great fire, ringed with stones, and logs to sit on.
  const hearth = new Kit();
  for (let i = 0; i < 12; i++) hearth.add(lump(0.3 + rng() * 0.1), i % 2 ? ROCK : ROCK_DARK, Math.sin((i / 12) * 6.283) * 1.25, 0.12, Math.cos((i / 12) * 6.283) * 1.25, rng(), rng(), rng());
  for (let i = 0; i < 6; i++) hearth.add(cyl(0.13, 0.1, 1.7, 6), i % 2 ? BARK_DARK : 0x3a2a1e, Math.sin(i * 1.047) * 0.42, 0.62, Math.cos(i * 1.047) * 0.42, -Math.cos(i * 1.047) * 0.62, 0, Math.sin(i * 1.047) * 0.62);
  put(hearth.build(), 0, 0, 0, 0, [0, 0, 1.5]);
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
    log(seat, 2.1, 0.27, BARK, 0, 0.27, 0);
    put(seat.build(), Math.sin(a) * 3.9, Math.cos(a) * 3.9, a, 0, [-0.6, 0, 0.35], [0, 0, 0.35], [0.6, 0, 0.35]);
  }

  // Two cabins.
  for (const [x, z, turn, W, D, H] of [[-15.5, 10.5, 1.05, 6.6, 4.8, 2.5], [15.8, 9.5, -1.1, 5.6, 4.4, 2.35]]) {
    const { body, lit } = lodge(rng, W, D, H);
    put(body, x, z, turn, 4.6, [-W * 0.33, -0.6, D * 0.42], [0, -0.6, D * 0.42], [W * 0.33, -0.6, D * 0.42], [-W * 0.33, 0.7, D * 0.4], [0, 0.7, D * 0.4], [W * 0.33, 0.7, D * 0.4]);
    light(lit, x, z, turn, 0xffb24a);
    const [cx, cz] = [W * 0.3, -D * 0.22];
    w.smoke.push({ x: o.x + x + cx * Math.cos(turn) + cz * Math.sin(turn), y: H + 3.4, z: o.z + z - cx * Math.sin(turn) + cz * Math.cos(turn) });
  }
  // Tents to the north, facing the fire.
  for (const [x, z, r, h] of [[-9.5, -16.5, 2.5, 4.1], [-17.8, -10.5, 2.1, 3.5], [9.2, -17.2, 2.3, 3.8]]) put(tent(rng, r, h), x, z, Math.atan2(-x, -z), 2.6, [0, -0.2, r * 0.92]);

  put(tower(), 8.8, 19.5, 0, 2.4, [0, 0, 1.9]);
  put(arch(), 0, o.r - 3.6, 0, 0, [-3.1, 0, 0.5], [3.1, 0, 0.5]);
  for (const e of [-1, 1]) put(stakes(rng, 9), e * 5.6, o.r - 3.3, -e * 0.16, 0, [-1.6, 0, 0.6], [-0.6, 0, 0.6], [0.5, 0, 0.6], [1.6, 0, 0.6]);

  // Work going on: hides drying, a pot over its own fire, wood to split, a range to shoot at.
  for (const [x, z, t, c] of [[-21.5, 0.8, 1.35, HIDE], [-21.2, 3.9, 1.6, 0x8d837a], [-20.6, -2.4, 1.15, HIDE_LIGHT]]) put(stretched(c), x, z, t, 0, [-0.6, 0, 0.45], [0.6, 0, 0.45]);
  for (const [x, z] of [[21.3, -3.2], [22, 0.2], [21.4, 3.4]]) put(target(), x, z, -Math.PI / 2 + (rng() - 0.5) * 0.2, 0, [0, 0, 0.75]);
  const pot = new Kit();
  for (let i = 0; i < 3; i++) pot.add(cyl(0.05, 0.04, 2.5, 5), BARK_DARK, Math.sin(i * 2.094) * 0.5, 1.15, Math.cos(i * 2.094) * 0.5, -Math.cos(i * 2.094) * 0.42, 0, Math.sin(i * 2.094) * 0.42);
  pot.add(new THREE.SphereGeometry(0.46, 10, 7, 0, Math.PI * 2, Math.PI * 0.32, Math.PI * 0.68), IRON, 0, 0.92, 0).add(cyl(0.38, 0.38, 0.02, 10), 0xa8622c, 0, 1.04, 0).add(new THREE.TorusGeometry(0.4, 0.045, 5, 14).rotateX(Math.PI / 2), IRON, 0, 1.09, 0);
  for (const [x, c] of [[-0.14, 0xd8733a], [0.12, 0xe8d08a], [0.02, 0x6c8a3a]]) pot.add(lump(0.07), c, x, 1.06, x * 1.4);
  for (let i = 0; i < 7; i++) pot.add(lump(0.17), i % 2 ? ROCK : ROCK_DARK, Math.sin(i * 0.9) * 0.62, 0.07, Math.cos(i * 0.9) * 0.62);
  put(pot.build(), -8.6, 13.2, 0, 0, [0, 0, 0.75]);
  fire(-8.6, 0.42, 13.2, 1.1, 14, 12, 0.5);
  w.smoke.push({ x: o.x - 8.6, y: 1.2, z: o.z + 13.2 });
  const table = new Kit().box(2.0, 0.1, 0.95, PLANK, 0, 0.86, 0);
  for (const x of [-0.8, 0.8]) table.box(0.12, 0.84, 0.8, PLANK_DARK, x, 0.42, 0);
  for (const [x, z, c] of [[-0.6, 0.1, 0xd8733a], [-0.45, -0.12, 0xd8733a], [0.1, 0.15, 0x6c8a3a], [0.3, 0, 0x6c8a3a]]) table.add(lump(0.11), c, x, 0.98, z);
  table.add(cyl(0.16, 0.22, 0.12, 9), BONE, 0.68, 0.97, -0.1).box(0.42, 0.04, 0.3, LOG_END, -0.12, 0.93, -0.2);
  put(table.build(), -11.3, 15.6, 0.5, 0, [-0.6, 0, 0.55], [0.6, 0, 0.55]);
  put(woodpile(rng), 17.8, 15.6, 0.7, 0, [0, -0.8, 0.8], [0, 0, 0.8], [0, 0.8, 0.8]);
  put(block(rng), 12.6, 14.8, 0, 0, [0, 0, 0.5]);
  put(cart(), 15.5, -9.8, 2.2, 0, [0, -0.5, 1.05], [0, 0.9, 0.95]);
  const stores = new Kit();
  barrel(stores, 0, 0, 0);
  barrel(stores, 0.85, 0, 0.25, 0.92);
  stores.box(0.8, 0.7, 0.8, PLANK, -0.95, 0.35, 0.1, 0, 0.3).box(0.6, 0.5, 0.6, PLANK_DARK, -0.9, 0.95, 0.08, 0, -0.2);
  put(stores.build(), -17.6, -4.2, 0.9, 0, [-0.8, 0, 0.6], [0.4, 0, 0.7]);

  // Room for more to come.
  put(plot(rng, 5, 3.8), 18.6, -14.5, -0.75, 0, [0, -0.7, 1.0]);
  put(plot(rng, 4.6, 3.6), -14.2, 20, 0.5, 0, [0, -0.7, 0.9]);

  // Lanterns along the road.
  for (const [x, z] of [[-3, 14.5], [3, 9.6], [-3, -10], [3, -15.5], [-3, -21.5]]) {
    const turn = x < 0 ? 0 : Math.PI;
    put(lamppost(), x, z, turn, 0, [0, 0, 0.2]);
    light(lamp(), x, z, turn, 0xffc460);
    fire(x + (x < 0 ? 0.6 : -0.6), 2.2, z, 0.9, 11, 11, 0);
  }

  // The cave, and the way on through it.
  const mouth = cave(rng);
  const gz = o.gate.z - o.z;
  put(mouth.rock, 0, gz - 0.2, 0, 0);
  light(mouth.glow, 0, gz - 0.2, 0, 0xb98aff);
  fire(0, 1.8, gz + 0.6, 0, 30, 17, 0);
  w.fires[w.fires.length - 1].size = 0;

  person('guard', 'stand', 8.8, 20.2, -0.35);
  w.folk[w.folk.length - 1].up = 5.25;
  // A pair of soldiers at the way in, and one at the way on.
  for (const [x, z, turn] of [[2.3, o.r - 1.9, 0.12], [3.9, gz + 3.6, 0.3]]) for (const e of [-1, 1]) {
    person('soldier', 'guard', e * x, z, -e * turn);
    w.blocks.push({ x: o.x + e * x, z: o.z + z, radius: 0.4 });
  }
  person('huntress', 'walk', 17.2, -0.5, 0, [8.2, -11.5]);
  person('elder', 'sit', Math.sin(3.98) * 3.85, Math.cos(3.98) * 3.85, 3.98 - Math.PI);
  person('cook', 'stir', -7.7, 13.9, -2.25);
  person('woodcutter', 'chop', 12.6 - 0.95 * Math.sin(-0.6), 14.8 - 0.95 * Math.cos(-0.6), -0.6);
  return { ...w, dark: { geo: mouth.dark, x: o.x, z: o.gate.z - 0.2 } };
}
