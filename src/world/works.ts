import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Bigger built things for two levels: the chieftain's throne hall and the goblins' waterworks. Each is one merged mesh. */

/** Collects simple shapes, coloured per part, into a single geometry. */
export class Kit {
  private readonly parts: THREE.BufferGeometry[] = [];

  add(geo: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.deleteAttribute('uv');
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    const c = new THREE.Color(color);
    const n = g.getAttribute('position').count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(g);
    return this;
  }

  box(w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this {
    return this.add(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
  }

  /** Something built already, colours and all. */
  addBuilt(geo: THREE.BufferGeometry): this {
    this.parts.push(geo);
    return this;
  }

  build(): THREE.BufferGeometry {
    return mergeGeometries(this.parts);
  }
}

/** What they're all made of (colours are in the vertices). */
export const worksMaterial = (): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.7, metalness: 0.12, side: THREE.DoubleSide });

const WOOD = 0x80522e;
const WOOD_DARK = 0x573620;
const IRON = 0x3b3a40;
const COPPER = 0xb8683a;
const COPPER_DARK = 0x7d4428;
const BRASS = 0xd9a548;

// ── The throne hall ─────────────────────────────────────────────────────────────────────────────

const PLUM = 0x5b1f4c;
/** The horde's banners. */
const [BANNER, BANNER_DARK] = [0xa31c22, 0x6a1016];
const GOLD = 0xd8a83a;
const IVORY = 0xe6d9ba;

/** A curved tusk rising from the origin, leaning toward +X. */
function tusk(height: number, lean: number, radius: number): THREE.BufferGeometry {
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(lean * 1.25, height * 0.45, 0), new THREE.Vector3(lean * 0.45, height, 0));
  const geo = new THREE.TubeGeometry(curve, 8, 1, 6, false);
  const p = geo.getAttribute('position');
  const at = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 7) / 8;
    curve.getPointAt(t, at);
    const r = radius * (1 - t) + 0.02;
    p.setXYZ(i, at.x + (p.getX(i) - at.x) * r, at.y + (p.getY(i) - at.y) * r, at.z + (p.getZ(i) - at.z) * r);
  }
  geo.computeVertexNormals();
  return geo;
}

/** The chieftain's seat on its steps, tusks fanning out behind it. Faces +Z; about 7 m wide. */
export function throneGeometry(): THREE.BufferGeometry {
  const k = new Kit();
  const stone = 0x7b6a5e;
  k.box(8.4, 0.35, 5, stone, 0, 0.17, 0.2).box(6.8, 0.35, 4, 0x8a786a, 0, 0.52, -0.1).box(5.2, 0.35, 3, stone, 0, 0.87, -0.4);
  k.box(2, 0.06, 5.2, PLUM, 0, 1.08, 0.3).box(2, 0.06, 0.6, PLUM, 0, 0.73, 1.6).box(2, 0.06, 0.6, PLUM, 0, 0.38, 2.4);
  k.box(2.9, 0.7, 2.1, 0x4a4048, 0, 1.4, -0.7).box(2.4, 0.22, 1.8, PLUM, 0, 1.85, -0.6);
  k.box(3.1, 5, 0.6, 0x4a4048, 0, 3.55, -1.7).box(2.3, 3.8, 0.12, PLUM, 0, 3.6, -1.36);
  k.box(0.18, 3.9, 0.16, GOLD, -1.2, 3.6, -1.34).box(0.18, 3.9, 0.16, GOLD, 1.2, 3.6, -1.34).box(2.6, 0.18, 0.16, GOLD, 0, 5.5, -1.34);
  k.add(new THREE.ConeGeometry(1.75, 1.3, 4), 0x4a4048, 0, 6.6, -1.7, 0, Math.PI / 4).add(new THREE.OctahedronGeometry(0.42), GOLD, 0, 6.15, -1.2);
  for (const s of [-1, 1]) {
    k.box(0.55, 1.1, 2.1, 0x4a4048, s * 1.55, 1.9, -0.7).box(0.65, 0.16, 2.2, GOLD, s * 1.55, 2.5, -0.7);
    k.add(new THREE.DodecahedronGeometry(0.34), IVORY, s * 1.55, 2.75, 0.2);
    [[1.9, 7.4, 2.4], [2.9, 5.8, 2.5], [3.8, 4.1, 2.1]].forEach(([x, h, lean], i) => {
      const g = tusk(h, lean, 0.42 - i * 0.05);
      k.add(g, i === 1 ? 0xd3c39f : IVORY, s * x, 0.3, -1.6 + i * 0.2, 0, s < 0 ? Math.PI : 0);
    });
  }
  return k.build();
}

/** A long wall banner with a horned skull, hanging from its rail at the origin, facing +Z. */
export function bannerGeometry(): THREE.BufferGeometry {
  const k = new Kit();
  const cloth = (w: number, h: number, dip: number) => {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, 0).lineTo(w / 2, 0).lineTo(w / 2, -h).lineTo(0, -h - dip).lineTo(-w / 2, -h).closePath();
    return new THREE.ShapeGeometry(s);
  };
  k.add(cloth(2.3, 3.7, 0.8), GOLD, 0, 0, 0.1).add(cloth(2.05, 3.6, 0.7), BANNER, 0, 0, 0.13).add(cloth(1.5, 3.2, 0.5), BANNER_DARK, 0, -0.15, 0.15);
  k.box(2.7, 0.16, 0.16, WOOD_DARK, 0, 0.05, 0.12);
  const flat = (points: [number, number][], color: number, z: number) => k.add(new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))), color, 0, -1.9, z);
  flat([[-0.36, 0.3], [-0.42, -0.05], [-0.2, -0.3], [-0.17, -0.6], [0.17, -0.6], [0.2, -0.3], [0.42, -0.05], [0.36, 0.3], [0, 0.42]], IVORY, 0.18);
  for (const s of [-1, 1]) {
    flat([[s * 0.32, 0.28], [s * 0.72, 0.42], [s * 0.7, 0.95], [s * 0.52, 0.6], [s * 0.22, 0.38]], GOLD, 0.17);
    flat([[s * 0.09, 0], [s * 0.3, 0.1], [s * 0.26, -0.14]], BANNER_DARK, 0.2);
  }
  return k.build();
}

/** The carpet up to the throne, `length` m along Z, centred. */
export function carpetGeometry(length: number): THREE.BufferGeometry {
  const k = new Kit();
  k.box(4.6, 0.03, length, GOLD, 0, 0.015, 0).box(4.2, 0.04, length - 0.4, PLUM, 0, 0.02, 0).box(2.7, 0.05, length - 1.6, 0x702a5e, 0, 0.022, 0);
  for (let z = -length / 2 + 2; z < length / 2 - 1.5; z += 3) k.add(new THREE.CylinderGeometry(0.6, 0.6, 0.03, 4), GOLD, 0, 0.045, z);
  return k.build();
}

// ── The waterworks ──────────────────────────────────────────────────────────────────────────────

/** A water wheel turning about Z, centred on its axle. */
export function wheelGeometry(radius: number): THREE.BufferGeometry {
  const k = new Kit();
  for (const z of [-0.45, 0.45]) {
    k.add(new THREE.TorusGeometry(radius, 0.1, 4, 16), WOOD_DARK, 0, 0, z).add(new THREE.TorusGeometry(radius * 0.62, 0.07, 4, 12), WOOD_DARK, 0, 0, z);
    for (let i = 0; i < 4; i++) k.box(radius * 2, 0.14, 0.1, WOOD, 0, 0, z, 0, 0, (i / 4) * Math.PI);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.box(0.75, 0.07, 1, WOOD, Math.cos(a) * radius * 0.92, Math.sin(a) * radius * 0.92, 0, 0, 0, a + 0.25);
  }
  k.add(new THREE.CylinderGeometry(0.24, 0.24, 1.5, 8), IRON, 0, 0, 0, Math.PI / 2).add(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 8), BRASS, 0, 0, 0.72, Math.PI / 2);
  return k.build();
}

/** A riveted copper boiler with a gauge, a wheel valve and a chimney, about 1.6 m across its base. */
export function boilerGeometry(): THREE.BufferGeometry {
  const k = new Kit();
  k.add(new THREE.CylinderGeometry(1.5, 1.6, 0.5, 10), IRON, 0, 0.25, 0);
  k.add(new THREE.CylinderGeometry(1.25, 1.25, 2.6, 12), COPPER, 0, 1.8, 0).add(new THREE.SphereGeometry(1.25, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), COPPER, 0, 3.1, 0);
  for (const y of [0.8, 1.9, 3]) k.add(new THREE.TorusGeometry(1.28, 0.09, 4, 14), COPPER_DARK, 0, y, 0, Math.PI / 2);
  k.add(new THREE.CylinderGeometry(0.3, 0.34, 2.2, 8), COPPER_DARK, 0.35, 4.9, -0.2).add(new THREE.CylinderGeometry(0.46, 0.34, 0.35, 8), IRON, 0.35, 6.1, -0.2);
  // A side pipe, out and down into the water.
  k.add(new THREE.CylinderGeometry(0.2, 0.2, 1, 8), COPPER_DARK, -1.5, 2.4, 0, 0, 0, Math.PI / 2).add(new THREE.CylinderGeometry(0.2, 0.2, 2.5, 8), COPPER_DARK, -1.95, 1.2, 0).add(new THREE.SphereGeometry(0.27, 8, 6), BRASS, -1.95, 2.4, 0);
  // The gauge and the valve, on the camera's side.
  k.add(new THREE.CylinderGeometry(0.36, 0.36, 0.14, 12), BRASS, -0.35, 2.45, 1.24, Math.PI / 2).add(new THREE.CylinderGeometry(0.27, 0.27, 0.05, 12), 0xf0e8d0, -0.35, 2.45, 1.32, Math.PI / 2).box(0.05, 0.22, 0.03, 0xb02a20, -0.3, 2.5, 1.36, 0, 0, -0.6);
  k.add(new THREE.TorusGeometry(0.3, 0.06, 4, 10), 0xa8322a, 0.5, 1.5, 1.4).box(0.56, 0.06, 0.06, 0xa8322a, 0.5, 1.5, 1.4).box(0.06, 0.56, 0.06, 0xa8322a, 0.5, 1.5, 1.4);
  return k.build();
}

/** Pipework along a wall, `length` m along X, the wall behind at z = 0: a fat pipe, a thin one, and drops into the water. */
export function pipesGeometry(length: number, rng: () => number): THREE.BufferGeometry {
  const k = new Kit();
  const along = Math.PI / 2;
  const [hi, lo] = [3.5, 2.6];
  k.add(new THREE.CylinderGeometry(0.27, 0.27, length, 8), COPPER, 0, hi, 0.42, 0, 0, along).add(new THREE.CylinderGeometry(0.13, 0.13, length, 6), COPPER_DARK, 0, lo, 0.3, 0, 0, along);
  for (let x = -length / 2 + 0.3; x <= length / 2; x += 2.4) {
    k.add(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 8), BRASS, x, hi, 0.42, 0, 0, along).box(0.12, 1.4, 0.34, IRON, x + 0.5, 3.05, 0.18);
  }
  for (const s of [-1, 1]) {
    const x = s * (length / 2 - 0.1);
    k.add(new THREE.SphereGeometry(0.34, 8, 6), BRASS, x, hi, 0.42).add(new THREE.CylinderGeometry(0.27, 0.27, hi, 8), COPPER, x, hi / 2, 0.42).add(new THREE.CylinderGeometry(0.36, 0.36, 0.16, 8), BRASS, x, 1.3, 0.42);
  }
  const v = (rng() - 0.5) * length * 0.5;
  k.add(new THREE.TorusGeometry(0.34, 0.06, 4, 10), 0xa8322a, v, hi, 0.95).box(0.62, 0.06, 0.06, 0xa8322a, v, hi, 0.95).box(0.06, 0.62, 0.06, 0xa8322a, v, hi, 0.95).add(new THREE.CylinderGeometry(0.06, 0.06, 0.5, 6), IRON, v, hi, 0.75, Math.PI / 2);
  return k.build();
}

/** A plank gantry held up by braces on a wall (z = 0), `length` m along X, over head height, with a rail and crates. */
export function gantryGeometry(length: number, rng: () => number): THREE.BufferGeometry {
  const k = new Kit();
  const y = 3;
  for (let x = -length / 2 + 0.25; x < length / 2; x += 0.5) k.box(0.44, 0.12, 1.7 + rng() * 0.25, rng() < 0.4 ? WOOD_DARK : WOOD, x, y, 0.9, 0, (rng() - 0.5) * 0.06);
  k.box(length, 0.16, 0.16, WOOD_DARK, 0, y - 0.13, 1.55).box(length, 0.1, 0.1, WOOD, 0, y + 0.95, 1.65);
  for (let x = -length / 2 + 0.4; x <= length / 2; x += 2.3) {
    k.box(0.16, 0.16, 2.1, WOOD_DARK, x, y - 0.95, 0.75, -0.95).box(0.13, 1.1, 0.13, WOOD_DARK, x, y + 0.5, 1.65);
  }
  for (let i = 0; i < 2; i++) {
    const s = 0.6 + rng() * 0.3;
    const x = (rng() - 0.5) * (length - 1.4);
    if (rng() < 0.5) k.box(s, s, s, WOOD, x, y + 0.06 + s / 2, 0.6, 0, rng());
    else k.add(new THREE.CylinderGeometry(0.36, 0.36, 0.9, 9), WOOD_DARK, x, y + 0.5, 0.6).add(new THREE.TorusGeometry(0.37, 0.04, 4, 10), IRON, x, y + 0.6, 0.6, Math.PI / 2);
  }
  // The lantern's arm (its light is added by the level).
  k.box(0.08, 0.08, 0.9, IRON, 0, y + 0.95, 2).box(0.34, 0.1, 0.34, IRON, 0, y + 0.72, 2.4).box(0.24, 0.36, 0.24, 0xffcf70, 0, y + 0.47, 2.4).box(0.34, 0.08, 0.34, IRON, 0, y + 0.26, 2.4);
  return k.build();
}

/** A floating boardwalk, `length` m along Z, level with the water (everyone wades at that height). */
export function boardwalkGeometry(length: number, rng: () => number): THREE.BufferGeometry {
  const k = new Kit();
  for (let z = -length / 2 + 0.3; z < length / 2; z += 0.6) {
    if (rng() < 0.06) continue; // a missing plank
    k.box(2.5 + rng() * 0.3, 0.1, 0.52, rng() < 0.35 ? WOOD_DARK : WOOD, (rng() - 0.5) * 0.12, 0.25, z, 0, (rng() - 0.5) * 0.05);
  }
  for (const x of [-1.35, 1.35]) for (let z = -length / 2 + 0.6; z <= length / 2; z += 3.4) k.add(new THREE.CylinderGeometry(0.13, 0.15, 1.1, 6), WOOD_DARK, x, 0.45, z).add(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 6), IRON, x, 0.8, z);
  return k.build();
}
