import * as THREE from 'three';
import { TILE } from '../game/walkmap';
import { COURT_HALF, edge, HALF, type Bridge } from './bridge';
import { IRON, bareTree, beam, boulder, cyl, lump, type Yard } from './outpostKit';
import { ROPE_DOWN, ROPE_OUT } from './rope';
import { Kit } from './works';

/** The Great Bridge, as it's built: the old dwarves' viaduct, the ravine under it and the stockade gate that shuts its far end. */

const STONE = [0x8f8f92, 0x828389, 0x9a9a9b, 0x777a82];
const [TRIM, DARK, DEEP_ROCK] = [0xaaa9a6, 0x5b5e66, 0x50525a];
const [BANNER, BANNER_DARK, STAKE] = [0xc8282c, 0xa31c22, 0x5a3d28];
/** What the ravine is full of: the colour of the chapel's night air. */
export const MIST = 0x33435a;
/** How far down (m) it hides everything. */
export const MIST_DEEP = 21;
/** A span of the viaduct, from pier to pier (m), and how thick the roadway is. */
const BAY = 20;
const THICK = 1.1;

const pick = (rng: () => number, of: readonly number[]) => of[Math.floor(rng() * of.length)];

/** What's further down sinks into the mist. */
function sunk(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const [p, tone] = [geo.getAttribute('position'), geo.getAttribute('color')];
  const [mist, c] = [new THREE.Color(MIST), new THREE.Color()];
  for (let i = 0; i < p.count; i++) {
    const k = THREE.MathUtils.smoothstep(-p.getY(i), 3, MIST_DEEP - 2);
    c.setRGB(tone.getX(i), tone.getY(i), tone.getZ(i)).lerp(mist, k);
    tone.setXYZ(i, c.r, c.g, c.b);
  }
  return geo;
}

/** The roadway from z1 north to z0, its low walls, and the broken edges where they're gone. */
function roadway(b: Bridge, rng: () => number, z0: number, z1: number): THREE.BufferGeometry {
  const k = new Kit();
  const mid = (z0 + z1) / 2;
  for (let z = z1 - TILE / 2; z > z0; z -= TILE) {
    if (z > b.broken.z0 && z < b.broken.z1) continue;
    const at = z - mid;
    const [w, e] = [edge(b, -1, z), edge(b, 1, z)];
    k.box(w + e, THICK, TILE, DARK, (e - w) / 2, -THICK / 2, at);
    // Slabs, worn and uneven.
    for (const dz of [-0.5, 0.5]) for (let x = -w; x < e - 0.1; ) {
      const wide = Math.min(e - x, 1.1 + rng() * 0.9);
      if (rng() > 0.03) k.box(wide - 0.07, 0.08, 0.92, pick(rng, STONE), x + wide / 2, 0.015 + rng() * 0.03, at + dz, 0, (rng() - 0.5) * 0.02);
      x += wide;
    }
    for (const side of [-1, 1]) {
      const out = edge(b, side, z);
      const gap = b.gaps.find((g) => g.side === side && z > g.z0 && z < g.z1);
      if (gap) {
        // Broken stone sticks out where the wall went.
        for (let i = 0; i < 3; i++) k.box(0.5 + rng() * 0.5, 0.3 + rng() * 0.4, 0.4 + rng() * 0.4, pick(rng, STONE), side * (out - 0.1 + rng() * 0.15), -0.4 - rng() * 0.4, at + (i - 1) * 0.65, rng() * 0.4, rng(), rng() * 0.4);
        if (rng() < 0.7) k.box(0.5, 0.34, 0.6, pick(rng, STONE), side * (out - 0.8 - rng() * 0.5), 0.17, at + (rng() - 0.5), rng() * 0.3, rng() * 3, 0);
        continue;
      }
      // Taken down where the rope goes over.
      if (side === b.rope.side && Math.abs(z - b.rope.z) < 1) {
        k.box(0.7, 0.3, TILE, STONE[3], side * (out + 0.15), -0.2, at);
        continue;
      }
      // The wall, lower where it's about to give out.
      const near = Math.min(Math.max(b.broken.z0 - z, z - b.broken.z1), ...b.gaps.filter((g) => g.side === side).map((g) => Math.max(g.z0 - z, z - g.z1)));
      const worn = near < TILE;
      k.box(0.7, 0.4, TILE, STONE[3], side * (out + 0.15), -0.15, at);
      for (const dz of [-0.5, 0.5]) {
        if (worn && rng() < 0.35) continue;
        k.box(0.5, 0.62, 0.95, pick(rng, STONE), side * (out + 0.1), 0.36, at + dz, 0, (rng() - 0.5) * 0.05);
        if (!worn) k.box(0.66, 0.2, 0.97, TRIM, side * (out + 0.1), 0.78, at + dz, 0, 0, (rng() - 0.5) * 0.04);
      }
    }
  }
  return k.build();
}

/** One bay: a pier at its south end, and the arch north from it. Seen from the bends of the wall, and from either rim. */
function bay(rng: () => number): THREE.BufferGeometry {
  const k = new Kit();
  const [half, foot] = [BAY / 2, 1.7];
  const s = new THREE.Shape();
  s.moveTo(-half, -THICK).lineTo(half, -THICK).lineTo(half, -13).lineTo(half - foot, -13);
  s.absarc(0, -13, half - foot, 0, Math.PI, false);
  s.lineTo(-half, -13).lineTo(-half, -THICK);
  const arch = new THREE.ExtrudeGeometry(s, { depth: 5.6, bevelEnabled: false, curveSegments: 9 }).translate(0, 0, -2.8).rotateY(Math.PI / 2);
  k.add(arch, STONE[1]);
  k.box(6.6, MIST_DEEP, 3.4, STONE[3], 0, -THICK - MIST_DEEP / 2, half);
  for (const side of [-1, 1]) k.box(1.2, MIST_DEEP, 2.2, STONE[0], side * 3.7, -THICK - 0.8 - MIST_DEEP / 2, half);
  k.box(7.6, 0.5, 4.2, TRIM, 0, -13, half);
  // The ring of the arch, picked out in paler stone.
  for (let i = 0; i < 11; i++) {
    const a = ((i + 0.5) / 11) * Math.PI;
    for (const side of [-1, 1]) k.box(0.3, 0.9, 2.1, i % 2 ? TRIM : STONE[2], side * 2.85, -13 + Math.sin(a) * (half - foot + 0.3), Math.cos(a) * (half - foot + 0.3), Math.PI / 2 - a + (rng() - 0.5) * 0.02);
  }
  return sunk(k.build());
}

/** The bay that fell in: a pier at each end with what's left of the arch, and torn stone along both lips. */
function ruin(b: Bridge, rng: () => number): THREE.BufferGeometry {
  const k = new Kit();
  const half = BAY / 2;
  const lip = (b.broken.z1 - b.broken.z0) / 2;
  for (const e of [-1, 1]) {
    const s = new THREE.Shape();
    s.moveTo(e * half, -THICK).lineTo(e * half, -13).lineTo(e * 8.3, -13);
    for (const a of [0.15, 0.3, 0.45, 0.6, 0.7]) s.lineTo(e * Math.cos(a) * 8.3, -13 + Math.sin(a) * 8.3);
    s.lineTo(e * 5.6, -5.6).lineTo(e * 6.6, -4).lineTo(e * 5.7, -2.6).lineTo(e * (lip + 0.3), -THICK);
    k.add(new THREE.ExtrudeGeometry(s, { depth: 5.6, bevelEnabled: false }).translate(0, 0, -2.8).rotateY(Math.PI / 2), STONE[1]);
    k.box(6.6, MIST_DEEP, 3.4, STONE[3], 0, -THICK - MIST_DEEP / 2, e * half);
    for (const side of [-1, 1]) k.box(1.2, MIST_DEEP, 2.2, STONE[0], side * 3.7, -THICK - 0.8 - MIST_DEEP / 2, e * half);
    k.box(7.6, 0.5, 4.2, TRIM, 0, -13, e * half);
    // The lip: slabs hanging out over nothing, none as long as the next.
    for (let x = -HALF + 0.3; x < HALF; x += 0.55 + rng() * 0.5) {
      const out = rng() ** 2 * 1.5;
      k.box(0.5 + rng() * 0.6, 0.35 + rng() * 0.6, 0.7 + out, pick(rng, STONE), x, -0.32 - rng() * 0.5, e * (lip + 0.25 - out / 2), e * rng() * 0.16, (rng() - 0.5) * 0.4, (rng() - 0.5) * 0.12);
    }
    for (let i = 0; i < 9; i++) boulder(k, rng, pick(rng, STONE), (rng() - 0.5) * 9, 0.14, e * (lip + 0.7 + rng() * 2), 0.2 + rng() * 0.32);
  }
  return sunk(k.build());
}

const [HEMP, HEMP_DARK] = [0xc9a468, 0x9c7a48];

/** The rope: made fast to a post, over the edge, and down into the mist, knotted all the way. Its hole in the wall is at z 0; `side`: which way is out. */
function rope(side: number): THREE.BufferGeometry {
  const k = new Kit();
  const [post, lip] = [side * (HALF - 0.6), side * (HALF + 0.55)];
  k.add(cyl(0.2, 0.17, 1.5, 7), STAKE, post, 0.7, -1.15, 0.05, 0, -side * 0.12).box(0.7, 0.2, 0.7, STONE[0], post, 0.08, -1.15, 0, 0.3);
  for (const y of [0.5, 0.62, 0.74, 0.86]) k.add(new THREE.TorusGeometry(0.22, 0.06, 5, 10).rotateX(Math.PI / 2), y > 0.7 ? HEMP : HEMP_DARK, post, y, -1.15);
  for (let i = 0; i < 3; i++) k.add(new THREE.TorusGeometry(0.42 - i * 0.07, 0.06, 5, 14).rotateX(Math.PI / 2), i % 2 ? HEMP_DARK : HEMP, side * (HALF - 1.5), 0.1 + i * 0.09, -1.5);
  beam(k, [post, 0.66, -1.1], [lip, 0.08, 0], 0.06, HEMP);
  beam(k, [lip, 0.08, 0], [side * ROPE_OUT, -0.6, 0], 0.06, HEMP);
  const end = -ROPE_DOWN - 0.5;
  for (let y = -0.6; y > end; y -= 0.9) {
    const sway = (at: number) => Math.sin(at * 0.7) * 0.05;
    beam(k, [side * ROPE_OUT, y, sway(y)], [side * ROPE_OUT, Math.max(end, y - 0.9), sway(y - 0.9)], 0.06, HEMP);
    k.add(lump(0.12), HEMP_DARK, side * ROPE_OUT, y, sway(y));
  }
  k.add(new THREE.ConeGeometry(0.14, 0.4, 6), HEMP_DARK, side * ROPE_OUT, end - 0.1, 0);
  return sunk(k.build());
}

/** What carries the court out over the drop: corbels, step by step. */
function corbels(): THREE.BufferGeometry {
  const k = new Kit();
  for (let i = 0; i < 4; i++) k.box(2 * (COURT_HALF - i * 1.6), 0.9, 11.4 - i * 0.9, STONE[i % 4], 0, -THICK - 0.45 - i * 0.9, 0);
  return k.build();
}

/** One of the old dwarf kings, leaning on his hammer; time took the other one's head. */
function oldKing(rng: () => number, whole: boolean): THREE.BufferGeometry {
  const [k, c, d] = [new Kit(), 0x9c9b98, 0x7e7f84];
  k.box(3, 0.6, 3, STONE[3], 0, 0.3, 0).box(2.5, 0.8, 2.5, STONE[1], 0, 1, 0).box(2.7, 0.2, 2.7, TRIM, 0, 1.5, 0);
  k.add(cyl(1.12, 0.86, 2.4, 9), c, 0, 2.8, 0).add(cyl(0.95, 1.0, 1.1, 9), c, 0, 4.4, 0).box(2.0, 0.24, 1.5, d, 0, 3.7, 0);
  for (const e of [-1, 1]) {
    k.add(lump(0.55), d, e * 1.0, 4.8, 0);
    beam(k, [e * 1.05, 4.7, 0.1], [e * 0.18, 3.6, 1.05], 0.3, c, 0.22);
    k.box(0.5, 0.3, 0.8, d, e * 0.5, 1.75, 0.8);
  }
  k.box(0.2, 1.9, 0.2, d, 0, 2.7, 1.12).box(1.5, 0.62, 0.62, d, 0, 1.92, 1.12);
  if (!whole) {
    k.add(cyl(0.5, 0.34, 0.3, 7), d, 0, 5.1, 0, 0.2, 0, 0.15);
    for (let i = 0; i < 4; i++) boulder(k, rng, pick(rng, STONE), -1.9 + i * 0.5, 0.15, 1.9 + rng() * 0.5, 0.22 + rng() * 0.2);
    return k.build();
  }
  k.add(new THREE.IcosahedronGeometry(0.62, 1), c, 0, 5.55, 0.05).box(0.22, 0.3, 0.3, d, 0, 5.5, 0.66);
  for (const e of [-1, 1]) k.box(0.4, 0.14, 0.2, d, e * 0.27, 5.72, 0.58, 0, 0, -e * 0.2);
  for (let i = 0; i < 5; i++) k.box(0.27, 1.5 - Math.abs(i - 2) * 0.28, 0.3, i % 2 ? d : c, (i - 2) * 0.26, 4.75 + Math.abs(i - 2) * 0.1, 0.72 + (i === 2 ? 0.08 : 0), -0.12);
  k.add(cyl(0.66, 0.7, 0.3, 8), d, 0, 6.02, 0);
  for (let i = 0; i < 8; i++) k.box(0.2, 0.34, 0.12, d, Math.sin(i * 0.785) * 0.66, 6.3, Math.cos(i * 0.785) * 0.66, 0, i * 0.785);
  return k.build();
}

/** The ravine's side, facing the bridge along +z, and the broken rocks along its rim. */
function cliff(rng: () => number, long: number): THREE.BufferGeometry {
  const k = new Kit();
  const [a, b] = [rng() * 6, rng() * 6];
  const face = new THREE.PlaneGeometry(long, MIST_DEEP + 3, Math.round(long / 3), 7).translate(0, -(MIST_DEEP + 3) / 2, 0);
  const p = face.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i), p.getY(i)];
    const down = -y / MIST_DEEP;
    p.setZ(i, down < 0.01 ? 0.3 : 0.6 + down * 4 + 1.3 * Math.sin(x * 0.42 + a + y * 0.2) + 0.9 * Math.sin(x * 1.1 + b - y * 0.5));
  }
  k.add(face, DEEP_ROCK);
  for (let x = -long / 2; x < long / 2; x += 2.6 + rng() * 2) {
    if (Math.abs(x) < 8) continue;
    boulder(k, rng, pick(rng, [DEEP_ROCK, 0x5c5d63, 0x474a53]), x, -0.3, -0.6 - rng() * 1.4, 0.9 + rng() * 1.1, 0.9 + rng() * 0.6);
  }
  for (const e of [-1, 1]) for (const [x, y, r] of [[6.8, -0.7, 1.4], [6.2, -3, 1.6], [7.6, -5.4, 2.2]]) boulder(k, rng, 0x5c5d63, e * x, y, 1, r);
  return sunk(k.build());
}

/** The orcs' stakes along their rim, a banner here and there. */
function stockade(rng: () => number, from: number, to: number): THREE.BufferGeometry {
  const k = new Kit();
  for (let x = from; x < to; x += 0.95) {
    const h = 4.4 + rng() * 1.2;
    k.add(cyl(0.46, 0.4, h, 6), pick(rng, [STAKE, 0x6b4a30, 0x4f3524]), x, h / 2 - 0.1, (rng() - 0.5) * 0.3, 0, rng() * 3).add(new THREE.ConeGeometry(0.4, 1.1, 6), 0x8a6440, x, h + 0.4, 0);
  }
  for (let x = from + 4; x < to - 2; x += 9) {
    k.box(1.9, 0.14, 0.14, 0x4a3222, x, 4.5, 0.6);
    for (let i = 0; i < 4; i++) {
      const long = 2.9 - [0.1, 0.5, 0.2, 0.7][i];
      k.box(0.42, long, 0.06, i % 2 ? BANNER_DARK : BANNER, x - 0.63 + i * 0.42, 4.45 - long / 2, 0.62);
    }
  }
  return k.build();
}

/** An orc banner on a pole lashed to the bridge's wall. */
function banner(rng: () => number): THREE.BufferGeometry {
  const k = new Kit();
  beam(k, [0, 0, 0], [0.1, 5.6, 0], 0.09, 0x4a3222);
  k.box(0.1, 0.1, 1.5, 0x4a3222, 0.1, 5.2, 0).add(new THREE.ConeGeometry(0.12, 0.5, 5), IRON, 0.1, 5.8, 0);
  for (let i = 0; i < 4; i++) {
    const long = 1.9 + rng() * 0.8;
    k.box(0.05, long, 0.34, i % 2 ? BANNER_DARK : BANNER, 0.12, 5.15 - long / 2, -0.51 + i * 0.34);
  }
  return k.build();
}

/** What shuts the gate: sharpened logs on iron bands, a skull in the middle. Nobody has come over the bridge since it fell in. */
export function gateBars(): THREE.BufferGeometry {
  const k = new Kit();
  for (let i = -4; i <= 4; i++) k.add(cyl(0.38, 0.34, 4.6, 7), i % 2 ? STAKE : 0x6b4a30, i * 0.78, 2.3, 0, 0, i).add(new THREE.ConeGeometry(0.34, 1, 7), 0x9a7048, i * 0.78, 5.1, 0);
  for (const y of [1.1, 3.5]) k.box(7.2, 0.3, 0.2, IRON, 0, y, 0.36);
  k.add(new THREE.IcosahedronGeometry(0.62, 1), 0xe6dcc2, 0, 2.5, 0.5).box(0.64, 0.4, 0.5, 0xcfc4a6, 0, 1.95, 0.6);
  for (const e of [-1, 1]) k.add(lump(0.16), 0x1a0f12, e * 0.24, 2.5, 1.02).add(new THREE.ConeGeometry(0.15, 0.9, 5), 0xb89a6a, e * 0.8, 2.85, 0.5, 0, 0, -e * 0.9);
  return k.build();
}

/** Puts the bridge, the ravine and both rims into the yard of the outpost at (o.x, o.z). */
export function greatBridge(b: Bridge, o: { x: number; z: number }, { put, fire, light, works }: Yard, rng: () => number): void {
  const at = (z: number) => z - o.z;
  const span = b.from - b.to;
  for (let i = 0; i < span / BAY; i++) {
    const [z1, z0] = [b.from - i * BAY, b.from - (i + 1) * BAY];
    put(roadway(b, rng, z0, z1), 0, at((z0 + z1) / 2));
    put(i === span / BAY - 1 ? ruin(b, rng) : bay(rng), 0, at((z0 + z1) / 2));
  }
  const court = at((b.court.z0 + b.court.z1) / 2);
  put(corbels(), 0, court);
  for (const e of [-1, 1]) put(oldKing(rng, e < 0), e * 7.2, court, -e * 1.2, 0, [0, 0, 1.7]);
  // His head lies where it fell.
  const head = new Kit();
  head.add(new THREE.IcosahedronGeometry(0.62, 1), 0x9c9b98, 0, 0.5, 0).add(cyl(0.66, 0.7, 0.3, 8), 0x7e7f84, 0.44, 0.6, 0, 0, 0, -1.3).box(1.2, 0.5, 0.8, 0x7e7f84, -0.7, 0.3, 0.2, 0, 0.2, 0.2);
  put(head.build(), 5.2, court + 3, 0.7, 0, [0, 0, 0.8]);

  const { side } = b.rope;
  put(rope(side), 0, at(b.rope.z), 0, 0, [side * (HALF - 0.6), -1.15, 0.3]);
  // The chapel folk's lanterns as far as the court, and one by the rope: somebody has gone down it. Between them the orcs' torches and banners.
  for (const [e, z] of [[1, -4], [-1, -26], [1, -48], [side, b.rope.z - b.from + 1.7]] as const) {
    const post = new Kit().box(0.7, 1.2, 0.7, STONE[0], 0, 0.6, 0).box(0.86, 0.18, 0.86, TRIM, 0, 1.26, 0).box(0.5, 0.08, 0.5, IRON, 0, 1.98, 0);
    for (const x of [-0.2, 0.2]) for (const y of [-0.2, 0.2]) post.box(0.05, 0.6, 0.05, IRON, x, 1.65, y);
    put(post.build(), e * (HALF - 0.1), at(b.from) + z, 0, 0, [0, 0, 0.45]);
    light(new Kit().box(0.3, 0.46, 0.3, 0xffffff, 0, 1.62, 0).build(), e * (HALF - 0.1), at(b.from) + z, 0, 0xffc460);
    fire(e * (HALF - 0.4), 1.9, at(b.from) + z, 0.9, 12, 13, 0);
  }
  for (const [e, z] of [[-1, -72], [-side, -84], [side, -98], [-side, -118.6]] as const) {
    put(banner(rng), e * (HALF + 0.05), at(b.from) + z, e > 0 ? Math.PI : 0);
    const torch = new Kit();
    beam(torch, [0, 0, 0], [0, 2.1, 0], 0.08, STAKE);
    torch.add(cyl(0.12, 0.24, 0.3, 7), IRON, 0, 2.2, 0);
    put(torch.build(), e * (HALF - 0.3), at(b.from) + z + 1.4, 0, 0, [0, 0, 0.3]);
    fire(e * (HALF - 0.3), 2.5, at(b.from) + z + 1.4, 1.2, 15, 14, 0, 0xff9040);
  }

  // Both sides of the ravine, in lengths, so that only what's near is drawn.
  for (const x of [-60, 0, 60]) {
    put(cliff(rng, 60), x, at(b.from) + 0.2, Math.PI);
    put(cliff(rng, 60), x, at(b.to) - 0.2, 0);
  }
  for (const [x0, x1] of [[-72, -42], [-42, -12.5], [12.5, 42], [42, 72]]) put(stockade(rng, x0 - (x0 + x1) / 2, x1 - (x0 + x1) / 2), (x0 + x1) / 2, at(b.to) - 5);
  for (const [x, h] of [[-9, 6], [10.5, 7.5], [-19, 8], [24, 7], [-46, 8], [50, 7.5]]) put(bareTree(rng, h, 0x4c4038), x, at(b.from) + 2.2, rng() * 6);
  works.mist = { x0: o.x - 130, x1: o.x + 130, z0: b.to - 1, z1: b.from + 1 };
}
