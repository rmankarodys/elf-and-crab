import * as THREE from 'three';
import { mulberry32 } from '../util/rng';
import { beam, boulder, cyl, lump } from './outpostKit';
import { Kit } from './works';

/**
 * The Fallen King: the head of a colossal stone dwarf king, lying on its side in the river by the dock. The old dwarves
 * carved him, like the kings at their Forge (dwarfForge.ts): the same crown, braided beard and hammer. For the eye only.
 */

const [STONE, STONE_DARK, STONE_LIGHT] = [0x8d877c, 0x6c665d, 0xa19a8d];
const [OLD_GOLD, HOLLOW, FOAM] = [0xa3843f, 0x2c2a28, 0xcfe2df];
const [MOSS, MOSS_LIGHT] = [new THREE.Color(0x4f6b30), new THREE.Color(0x74893f)];

/** How much larger he lies than he's carved below (m). */
const SIZE = 1.35;

/** Wears a carving down: rough where it was smooth, moss where the rain falls on it, dark and slimy at the water. */
function weather(geo: THREE.BufferGeometry, moss: number): THREE.BufferGeometry {
  const [p, tone] = [geo.getAttribute('position'), geo.getAttribute('color')];
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    p.setXYZ(i, x + 0.09 * Math.sin(y * 2.3 + z * 1.7), y + 0.09 * Math.sin(z * 2.1 + x * 1.9), z + 0.09 * Math.sin(x * 2.6 + y * 1.3));
  }
  geo.computeVertexNormals();
  const n = geo.getAttribute('normal');
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    const [x, y, z] = [0, 1, 2].map((a) => (p.getComponent(i, a) + p.getComponent(i + 1, a) + p.getComponent(i + 2, a)) / 3);
    const patch = 0.5 + 0.28 * Math.sin(x * 0.9 + 1) + 0.28 * Math.sin(z * 1.1 + x * 0.4);
    const grown = y > 0.6 && n.getY(i) > 0.45 && patch > 1 - moss;
    for (let j = i; j < i + 3; j++) {
      c.fromBufferAttribute(tone, j);
      if (grown) c.lerp(patch > 1.15 - moss ? MOSS : MOSS_LIGHT, 0.85);
      c.multiplyScalar(0.62 + 0.38 * THREE.MathUtils.smoothstep(y, 0.2, 1.5)).multiplyScalar(0.95 + 0.1 * Math.sin(i * 1.7));
      tone.setXYZ(j, c.r, c.g, c.b);
    }
  }
  return geo;
}

/** The head as it once stood, looking along +Z with its chin at the origin. */
function head(rng: () => number): THREE.BufferGeometry {
  const k = new Kit();
  // The skull: a ball, squared off as a mason would.
  const ball = new THREE.IcosahedronGeometry(1, 4);
  const p = ball.getAttribute('position');
  const square = (v: number) => Math.sign(v) * Math.abs(v) ** 0.72;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, square(p.getX(i)) * 3.2 * (1 - 0.1 * p.getY(i)), square(p.getY(i)) * 4.3, square(p.getZ(i)) * 3.2);
  k.add(ball, STONE, 0, 4.3, 0);
  // The face: heavy brows over closed eyes, cheeks, a broad nose.
  for (const e of [-1, 1]) {
    k.add(lump(1).scale(1.25, 0.95, 0.5), HOLLOW, e * 1.42, 4.85, 2.9);
    k.box(2.6, 0.8, 1.25, STONE_LIGHT, e * 1.5, 5.85, 3.15, 0.15, e * 0.2, e * 0.2);
    k.add(new THREE.SphereGeometry(0.8, 10, 7).scale(1.1, 0.66, 0.6), STONE, e * 1.42, 4.85, 3.05).box(1.6, 0.14, 0.3, HOLLOW, e * 1.42, 4.6, 3.45, 0, e * 0.2, -e * 0.1);
    k.add(lump(1.05).scale(1, 0.75, 0.8), STONE, e * 2.05, 3.55, 2.6);
    k.add(lump(0.9).scale(0.5, 1.2, 0.8), STONE_DARK, e * 3.35, 4.6, 0.1);
    // Moustaches, sweeping down and out.
    beam(k, [e * 0.15, 2.65, 3.75], [e * 1.7, 2.15, 3.55], 0.55, STONE_DARK, 0.72);
    beam(k, [e * 1.7, 2.15, 3.55], [e * 2.75, 0.5, 3.0], 0.72, STONE_DARK, 0.42);
    beam(k, [e * 2.75, 0.5, 3.0], [e * 3.1, -1.1, 2.9], 0.42, STONE_DARK, 0.12);
  }
  k.box(0.85, 2.3, 1.0, STONE_LIGHT, 0, 4.5, 3.5, -0.2).add(lump(0.95).scale(1.0, 0.7, 0.85), STONE_LIGHT, 0, 3.3, 4.0).box(1.6, 0.3, 0.5, HOLLOW, 0, 1.95, 3.35);
  // The crown: a band, a rim, stones set in it, points (two broken off).
  k.add(cyl(3.62, 3.75, 1.5, 16), OLD_GOLD, 0, 7.35, 0).add(cyl(3.85, 3.85, 0.3, 16), 0x86692e, 0, 6.65, 0).add(cyl(3.9, 3.9, 0.26, 16), 0x86692e, 0, 8.05, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const broken = i === 2 || i === 6;
    k.add(broken ? cyl(0.7, 0.5, 0.6, 4) : new THREE.ConeGeometry(0.72, 2.5, 4), OLD_GOLD, Math.sin(a) * 3.35, broken ? 8.4 : 9.3, Math.cos(a) * 3.35, 0, a);
    k.add(new THREE.OctahedronGeometry(0.42, 0), i % 2 ? 0x3f6f78 : 0x7a3a34, Math.sin(a) * 3.75, 7.35, Math.cos(a) * 3.75);
  }
  // The beard: long locks side by side, a worn gold ring round each, their ends cut to a point.
  for (const [x, long, z, r] of [[0, 9.2, 3.0, 1.0], [-1.45, 8.0, 2.75, 0.95], [1.45, 7.6, 2.75, 0.95], [-2.65, 5.6, 1.9, 0.85], [2.65, 6.2, 1.9, 0.85]]) {
    const at = (t: number): [number, number, number] => [x * (1 + t * 0.22) + Math.sin(t * 5 + x) * 0.3 * t, 1.7 - t * long, z + 0.35 - t * 1.1];
    const cuts = [0, 0.28, 0.55, 0.74, 0.8, 1];
    const wide = [r, r * 0.95, r * 0.82, r * 0.62, r * 0.7, 0.08];
    for (let i = 0; i + 1 < cuts.length; i++) {
      beam(k, at(cuts[i]), at(cuts[i + 1]), wide[i], x === 0 || i === 4 ? STONE : i % 2 ? STONE_DARK : STONE, wide[i + 1]);
      // (Two grooves down each lock.)
      if (i < 3) for (const e of [-1, 1]) {
        const [p0, p1] = [at(cuts[i]), at(cuts[i + 1])];
        beam(k, [p0[0] + e * 0.3 * wide[i], p0[1], p0[2] + 0.84 * wide[i]], [p1[0] + e * 0.3 * wide[i + 1], p1[1], p1[2] + 0.84 * wide[i + 1]], 0.08, HOLLOW);
      }
    }
    const ring = at(0.77);
    k.add(cyl(r * 0.8, r * 0.8, 0.7, 8), OLD_GOLD, ...ring, -0.12);
  }
  // Where the neck broke, and the cracks it left.
  for (let i = 0; i < 7; i++) boulder(k, rng, i % 2 ? STONE_DARK : STONE, (i - 3) * 0.85, 0.3 + rng() * 0.8, -1.2 - rng() * 1.6, 1 + rng() * 0.4);
  const crack = (points: [number, number, number][]) => points.slice(1).forEach((q, i) => beam(k, points[i], q, 0.09, HOLLOW));
  crack([[-0.5, 6.6, 3.3], [-0.9, 6.1, 3.72], [-0.45, 5.3, 3.6], [-0.85, 4.5, 3.5], [-1.9, 3.9, 3.45]]);
  crack([[3.05, 6.4, 1.6], [3.3, 5.4, 1.2], [3.12, 4.2, 1.7], [3.05, 3.2, 1.3]]);
  return k.build();
}

/** The king as he lies: crown upstream (−X), beard trailing in the current, his face (+Z) turned a little to the sky. The water is at 0. */
export function fallenKing(seed: number): THREE.BufferGeometry {
  const geo = head(mulberry32(seed ^ 0x416));
  geo.translate(0, -4.3, 0).rotateZ(-1.32).rotateX(-0.3).scale(SIZE, SIZE, SIZE).translate(0, 2.2, 0);
  return weather(geo, 0.42).scale(-1, 1, 1);
}

/** His hammer, standing out of the water where it fell, and what else broke off. */
export function kingsHammer(seed: number): THREE.BufferGeometry {
  const rng = mulberry32(seed ^ 0x4a3);
  const k = new Kit();
  k.box(5.4, 2.7, 2.7, STONE, 0, 0, 0).box(0.8, 2.95, 2.95, OLD_GOLD, 0, 0, 0);
  for (const e of [-1, 1]) k.box(0.5, 2.95, 2.95, STONE_DARK, e * 2.6, 0, 0).add(new THREE.OctahedronGeometry(0.55, 0), 0x3f6f78, e * 1.45, 0, 1.4);
  k.add(cyl(0.55, 0.5, 5, 8), STONE_DARK, 0, 3.4, 0);
  for (let i = 0; i < 4; i++) k.add(new THREE.TorusGeometry(0.56, 0.12, 5, 9).rotateX(Math.PI / 2), OLD_GOLD, 0, 2.1 + i * 0.95, 0);
  const geo = k.build().rotateZ(0.62).rotateX(-0.2).translate(0, 0.5, 0);
  const rubble = new Kit();
  for (const [x, z, r] of [[-5, 2, 1], [4.5, -2.4, 1.3], [6, 1.6, 0.8]]) boulder(rubble, rng, STONE_DARK, x, 0.1, z, r);
  return weather(new Kit().addBuilt(geo).addBuilt(rubble.build()).build(), 0.6);
}

/** White water where the current meets him: along his crown, and streaming off the beard. */
export function kingsWake(seed: number): THREE.BufferGeometry {
  const rng = mulberry32(seed ^ 0x77e);
  const k = new Kit();
  const fleck = (x: number, z: number, long: number, wide: number) => k.add(new THREE.CircleGeometry(1, 7).rotateX(-Math.PI / 2).scale(long, 1, wide), FOAM, x, 0.09 + rng() * 0.02, z);
  for (let i = 0; i < 13; i++) fleck(5.6 + rng() * 0.5 - Math.abs(i - 6) * 0.22, (i - 6) * 0.72, 0.35 + rng() * 0.3, 0.3 + rng() * 0.2);
  for (let i = 0; i < 16; i++) fleck(4 - i * 0.62, 3.9 + rng() * 0.5, 0.4 + rng() * 0.35, 0.13 + rng() * 0.1);
  for (let i = 0; i < 18; i++) fleck(-9 - rng() * 4, (rng() - 0.3) * 7, 0.7 + rng() * 1.2, 0.08 + rng() * 0.08);
  return k.build().scale(-SIZE, 1, SIZE);
}
