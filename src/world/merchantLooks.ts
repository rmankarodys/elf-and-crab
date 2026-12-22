import * as THREE from 'three';
import { Sculpt, ball, block, crystal, drum, hoop, limb, skirt, spike, type V } from '../game/sculpt';
import type { RoomFeature } from './rooms';

/** The merchant's look in each level: his clothes, his hat, what's on his back, and the tent he pitches. */

interface Tools {
  put: (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, turn?: V) => THREE.Mesh;
  mat: (color: number, extra?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial;
}

export interface Look {
  coat: number;
  coatDark: number;
  trim: number;
  /** The counter cloth, his scarf. */
  accent: number;
  /** His lantern, gems and sign. */
  glow: number;
  wood: number;
  woodDark: number;
  rug: number;
  hat: (s: Sculpt) => void;
  /** Something of the level on his pack. */
  pack: (s: Sculpt) => void;
  /** The roof (its middle at 0, its edge about y 2.5, 2.8 m out). */
  roof: (t: Tools) => void;
  /** What holds it up, and the back wall. */
  posts: (t: Tools) => void;
}

const SKIN = 0xc9a06a;
const NOSE = 0xc07a52;
const BEARD = 0xe9e2d2;
const BONE = 0xe8dfc6;
const POSTS = [0.8, -0.8, Math.PI / 2, -Math.PI / 2];
const postAt = (a: number): [number, number] => [Math.sin(a) * 2.38, Math.cos(a) * 2.45 * (Math.abs(a) < 1 ? 0.55 : 1)];

/** Cloth hanging from a point or a ring, with a torn hem. */
function cloth(y1: number, r1: number, y2: number, r2: number, points: number, jag: number): THREE.BufferGeometry {
  const g = skirt(y1, r1, y2, r2, points, jag, { squash: 1 }).toNonIndexed();
  g.computeVertexNormals();
  return g;
}

/** A back wall round the north side. */
function wall(r = 2.45, h = 2.7): THREE.BufferGeometry {
  return new THREE.CylinderGeometry(r, r + 0.08, h, 10, 1, true, Math.PI / 2, Math.PI);
}

export const LOOKS: Record<RoomFeature, Look> = {
  // A toadstool with a door: moss and leaves.
  woodland: {
    coat: 0x4f7a35,
    coatDark: 0x32522a,
    trim: 0xd9b04a,
    accent: 0xa8452c,
    glow: 0xffd060,
    wood: 0x7c5638,
    woodDark: 0x50351f,
    rug: 0x5c7a34,
    hat: (s) => {
      s.put('head', limb([[0, 1.72, 0, 0.5, 0.5], [0, 1.84, 0, 0.45, 0.45], [0, 2.02, -0.02, 0.27, 0.27], [0, 2.1, -0.02, 0.06, 0.06]], { radial: 14, steps: 3 }), (_, n) => (n.y < -0.3 ? 0xf0e2c4 : 0xc8362c));
      for (const [x, y, z, r] of [[0, 1.97, 0.3, 0.075], [0.3, 1.88, 0.27, 0.065], [-0.29, 1.92, 0.22, 0.08], [0.16, 2.06, 0.06, 0.06], [-0.4, 1.84, -0.08, 0.06], [0.42, 1.84, -0.04, 0.055]]) s.put('head', ball([x, y, z], [r, r * 0.6, r], [0, 0, 0], 8), 0xfff4dc, { ink: false });
    },
    pack: (s) => {
      for (const [x, y, h] of [[-0.2, 1.72, 0.3], [0.08, 1.74, 0.42], [0.28, 1.7, 0.24]]) {
        s.put('body', drum([x, y, -0.52], [x, y + h, -0.52], 0.045), 0xf0e2c4).put('body', ball([x, y + h, -0.52], [0.13, 0.08, 0.13], [0, 0, 0], 9), 0xe0903a);
      }
    },
    roof: ({ put, mat }) => {
      const cap = new THREE.LatheGeometry([[2.95, 0], [2.9, 0.3], [2.5, 0.85], [1.7, 1.4], [0.8, 1.7], [0.01, 1.78]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
      put(cap, mat(0xc8362c, { side: THREE.DoubleSide }), 0, 2.45, 0);
      put(new THREE.ConeGeometry(2.9, 0.45, 18, 1, true).rotateX(Math.PI), mat(0xf0dfb8, { side: THREE.DoubleSide }), 0, 2.35, 0);
      const spot = mat(0xfff4dc);
      for (const [a, r, y, k] of [[0.2, 2.55, 3.28, 0.34], [1.1, 2.3, 3.42, 0.26], [-0.75, 2.4, 3.36, 0.3], [-1.6, 2.5, 3.3, 0.32], [0.55, 1.5, 3.95, 0.3], [-0.35, 1.35, 4.02, 0.24], [2.3, 2.3, 3.4, 0.33], [-2.5, 2.2, 3.45, 0.3]]) put(new THREE.SphereGeometry(k, 8, 5).scale(1, 0.45, 1), spot, Math.sin(a) * r, y, Math.cos(a) * r, [Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7]);
    },
    posts: ({ put, mat }) => {
      put(wall(), mat(0x6d8a45, { side: THREE.DoubleSide }), 0, 1.35, 0);
      const [stem, leaf] = [mat(0xe6d5ae), mat(0x5f9a3c)];
      POSTS.forEach((a, i) => {
        const [x, z] = postAt(a);
        put(new THREE.CylinderGeometry(0.11, 0.17, 3.1, 7), stem, x, 1.55, z);
        for (let k = 0; k < 4; k++) put(new THREE.SphereGeometry(0.17, 5, 4).scale(1, 0.3, 0.6), leaf, x + Math.sin(k * 2 + i) * 0.16, 0.7 + k * 0.6, z + 0.1, [0.3, k * 2, 0.5]);
      });
      for (const [x, h] of [[2.95, 0.5], [3.2, 0.32], [-3.0, 0.42]]) {
        put(new THREE.CylinderGeometry(0.06, 0.09, h, 6), stem, x, h / 2, 1.5);
        put(new THREE.SphereGeometry(0.22, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xc8362c), x, h - 0.03, 1.5);
      }
    },
  },
  // A geode split open: violet cloth under crystals that light themselves.
  crystals: {
    coat: 0x5a3f9a,
    coatDark: 0x36265f,
    trim: 0xb9c6ea,
    accent: 0x2a2150,
    glow: 0x8fe0ff,
    wood: 0x4c4468,
    woodDark: 0x2f2944,
    rug: 0x352a5c,
    hat: (s) => {
      s.put('head', drum([0, 1.73, 0], [0, 1.78, 0], 0.4, 0.36, 6), 0x36265f);
      for (const [x, z, h, r, c] of [[0, 0, 0.62, 0.17, 0xc48bff], [0.2, 0.08, 0.4, 0.1, 0x8fe0ff], [-0.2, 0.06, 0.46, 0.11, 0x9a70ff], [0.1, -0.2, 0.42, 0.1, 0xc48bff], [-0.12, -0.18, 0.34, 0.09, 0x8fe0ff]]) s.put('head', crystal([x, 1.76, z], [x * 1.9, 1.76 + h, z * 1.7], r), c, { flat: true });
    },
    pack: (s) => {
      for (const [x, h, c] of [[-0.26, 0.5, 0x8fe0ff], [0.02, 0.74, 0xc48bff], [0.27, 0.44, 0x9a70ff]]) s.put('body', crystal([x, 1.5, -0.56], [x * 1.6, 1.5 + h, -0.74], 0.13), c, { flat: true });
    },
    roof: ({ put, mat }) => {
      put(cloth(4.2, 0.25, 2.45, 2.85, 9, 0.3), mat(0x4a3688, { side: THREE.DoubleSide }), 0, 0, 0);
      const gem = [0xb478ff, 0x7ad8ff, 0x8a5cf0].map((c) => mat(c, { emissive: c, emissiveIntensity: 0.65, roughness: 0.25 }));
      put(crystal([0, 0, 0], [0, 1.5, 0], 0.4), gem[0], 0, 3.95, 0);
      for (let i = 0; i < 5; i++) put(crystal([0, 0, 0], [0, 0.85, 0], 0.2), gem[(i + 1) % 3], Math.sin(i * 1.26) * 0.42, 4.0, Math.cos(i * 1.26) * 0.42, [Math.cos(i * 1.26) * 0.6, 0, -Math.sin(i * 1.26) * 0.6]);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        put(crystal([0, 0, 0], [0, 0.55 + (i % 3) * 0.18, 0], 0.16), gem[i % 3], Math.sin(a) * 2.6, 2.6, Math.cos(a) * 2.6, [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5]);
      }
    },
    posts: ({ put, mat }) => {
      put(wall(), mat(0x3a2e66, { side: THREE.DoubleSide }), 0, 1.35, 0);
      const [stone, a1] = [mat(0x4c4468), mat(0x8fe0ff, { emissive: 0x58b8ff, emissiveIntensity: 0.7 })];
      POSTS.forEach((a, i) => {
        const [x, z] = postAt(a);
        put(crystal([0, 0, 0], [0, 3.3, 0], 0.2), stone, x, 0, z, [0, i, 0]);
        put(crystal([0, 0, 0], [0, 0.8, 0], 0.17), a1, x + 0.24 * Math.sign(x), 0, z + 0.12, [0.2, 0, -0.35 * Math.sign(x)]);
      });
      for (const [x, h] of [[3.0, 1.0], [3.35, 0.6], [-3.05, 0.85]]) put(crystal([0, 0, 0], [0, h, 0], 0.24), mat(0xb478ff, { emissive: 0x7a3ae0, emissiveIntensity: 0.6 }), x, 0, 1.4, [0, 0, -0.15 * Math.sign(x)]);
    },
  },
  // A tattered bier of ribs and candles.
  brazier: {
    coat: 0x3c3a44,
    coatDark: 0x24222b,
    trim: 0xc8b070,
    accent: 0x5c1f30,
    glow: 0x8ff0b8,
    wood: 0x5a4c40,
    woodDark: 0x332a24,
    rug: 0x4a1f2c,
    hat: (s) => {
      // A hood, and a raven's skull on it for company.
      s.put('head', limb([[0, 1.36, -0.08, 0.31, 0.27], [0, 1.6, -0.07, 0.33, 0.31], [0, 1.82, -0.08, 0.27, 0.28], [0, 2.0, -0.18, 0.13, 0.15], [0, 2.06, -0.4, 0.04, 0.04]], { radial: 12, steps: 3 }), (p) => (p.z > 0.14 ? 0x15131a : 0x24222b));
      s.put('head', ball([0, 2.0, 0.03], [0.14, 0.13, 0.16], [0, 0, 0], 10), BONE).put('head', spike([0, 1.97, 0.15], [0, 1.88, 0.4], 0.06), 0x3a332c);
      s.both((k) => s.put('head', ball([k * 0.075, 2.02, 0.16], [0.04, 0.045, 0.03], [0, 0, 0], 7), 0x15110f, { ink: false }));
    },
    pack: (s) => {
      for (const [x, h] of [[-0.26, 0.2], [0, 0.32], [0.24, 0.16]]) s.put('body', drum([x, 1.6, -0.55], [x, 1.66 + h, -0.55], 0.06), 0xf0e6cc).put('body', spike([x, 1.67 + h, -0.55], [x, 1.86 + h, -0.55], 0.04), 0x8ff0b8, { ink: false });
    },
    roof: ({ put, mat }) => {
      const black = mat(0x35323e, { side: THREE.DoubleSide });
      put(cloth(4.9, 0.1, 2.3, 2.9, 13, 0.55), black, 0, 0, 0);
      put(cloth(4.6, 0.35, 3.55, 1.6, 9, 0.4), mat(0x5c1f30, { side: THREE.DoubleSide }), 0, 0.02, 0);
      const bone = mat(BONE);
      put(new THREE.SphereGeometry(0.3, 9, 7), bone, 0, 5.05, 0);
      put(new THREE.BoxGeometry(0.3, 0.2, 0.26), bone, 0, 4.82, 0.1);
      for (const k of [-1, 1]) put(new THREE.SphereGeometry(0.08, 6, 5), mat(0x8ff0b8, { emissive: 0x50e090, emissiveIntensity: 1.4 }), k * 0.12, 5.05, 0.26);
    },
    posts: ({ put, mat }) => {
      put(cloth(2.75, 2.35, 0.05, 2.5, 15, 0.35).applyMatrix4(new THREE.Matrix4()), mat(0x2c2a34, { side: THREE.BackSide }), 0, 0, -0.35);
      const [bone, wax, fire] = [mat(BONE), mat(0xf0e6cc), mat(0x8ff0b8, { emissive: 0x60f0a0, emissiveIntensity: 1.6 })];
      POSTS.forEach((a) => {
        // Great ribs, curving in overhead.
        const [x, z] = postAt(a);
        const g = limb([[x, 0, z, 0.15], [x * 1.13, 1.1, z * 1.1, 0.14], [x * 1.05, 2.2, z, 0.11], [x * 0.7, 3.1, z * 0.7, 0.05]], { radial: 6, steps: 4 }).toNonIndexed();
        g.computeVertexNormals();
        put(g, bone, 0, 0, 0);
      });
      for (const [x, z, h] of [[2.9, 1.5, 0.5], [3.15, 1.3, 0.3], [-3.0, 1.5, 0.4], [-2.8, 1.75, 0.24], [0.15, 1.2, -0.84], [0.0, 1.32, -0.92]]) {
        const [y, tall] = h < 0 ? [0.87, 1.1 + h] : [0, h];
        put(new THREE.CylinderGeometry(0.07, 0.09, tall, 7), wax, x, y + tall / 2, z);
        put(new THREE.ConeGeometry(0.05, 0.17, 5), fire, x, y + tall + 0.09, z);
      }
    },
  },
  // A war-camp hide tent, tusks and all.
  throne: {
    coat: 0x8a4a2a,
    coatDark: 0x553020,
    trim: 0xb8b2a4,
    accent: 0xa02a22,
    glow: 0xffa040,
    wood: 0x6a4a2e,
    woodDark: 0x412c1c,
    rug: 0x7a3a24,
    hat: (s) => {
      s.put('head', limb([[0, 1.7, 0, 0.3, 0.3], [0, 1.88, 0, 0.27, 0.27], [0, 2.0, 0, 0.13, 0.13]], { radial: 12, steps: 3 }), 0x6e6a66).put('head', hoop([0, 1.74, 0], 0.29, 0.07), 0x9a7450);
      s.both((k) => s.put('head', limb([[k * 0.24, 1.82, 0, 0.08], [k * 0.48, 1.88, 0.02, 0.07], [k * 0.62, 2.1, 0.06, 0.045], [k * 0.58, 2.34, 0.1, 0.008]], { radial: 7, steps: 3 }), BONE));
      s.put('head', spike([0, 1.95, 0], [0, 2.22, 0], 0.06), 0xb8b2a4);
    },
    pack: (s) => {
      s.put('body', drum([-0.35, 1.0, -0.72], [0.4, 2.15, -0.72], 0.035), 0x412c1c).put('body', block([0.42, 2.12, -0.72], [0.34, 0.3, 0.05], [0, 0, -0.55]), 0x8c8f96);
      s.put('body', ball([0, 1.3, -0.86], [0.22, 0.22, 0.05], [0, 0, 0], 10), 0xa02a22).put('body', ball([0, 1.3, -0.91], 0.06, [0, 0, 0], 8), 0xb8b2a4);
    },
    roof: ({ put, mat }) => {
      put(cloth(4.4, 0.3, 2.4, 2.95, 7, 0.28), mat(0x9a6a42, { side: THREE.DoubleSide }), 0, 0, 0);
      put(cloth(4.42, 0.32, 3.4, 1.65, 7, 0.35), mat(0x6e452a, { side: THREE.DoubleSide }), 0, 0.03, 0);
      const [bone, red] = [mat(BONE), mat(0xa02a22, { side: THREE.DoubleSide })];
      for (const k of [-1, 1]) {
        const g = limb([[k * 0.5, 3.7, 0, 0.13], [k * 0.05, 4.5, 0, 0.12], [k * -0.55, 5.2, 0, 0.08], [k * -1.1, 5.5, 0, 0.02]], { radial: 7, steps: 4 }).toNonIndexed();
        g.computeVertexNormals();
        put(g, bone, 0, 0, k * 0.1);
        put(new THREE.PlaneGeometry(0.55, 1.1), red, k * 2.35, 2.05, 1.7, [0, k * 0.5, 0]);
      }
    },
    posts: ({ put, mat }) => {
      put(wall(), mat(0x7c5434, { side: THREE.DoubleSide }), 0, 1.35, 0);
      const [log, bone, iron] = [mat(0x5a3d26), mat(BONE), mat(0x6e6a66)];
      POSTS.forEach((a) => {
        const [x, z] = postAt(a);
        put(new THREE.CylinderGeometry(0.13, 0.15, 3.2, 6), log, x, 1.6, z);
        put(new THREE.ConeGeometry(0.15, 0.4, 6), log, x, 3.35, z);
        put(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 8), iron, x, 1.1, z);
      });
      for (const k of [-1, 1]) for (let i = 0; i < 3; i++) put(new THREE.ConeGeometry(0.1, 0.95, 6), bone, k * (2.95 + i * 0.22), 0.45, 1.6 - i * 0.35, [0.35, 0, -k * 0.35]);
    },
  },
  // A giant's scallop shell, coral and pearls.
  puddles: {
    coat: 0x2f7a80,
    coatDark: 0x1d4a55,
    trim: 0xf0c8a8,
    accent: 0xe07a68,
    glow: 0x70f0e0,
    wood: 0x6a7470,
    woodDark: 0x3e4a4c,
    rug: 0x1f5a64,
    hat: (s) => {
      // An octopus that likes it up there.
      s.put('head', ball([0, 2.0, -0.04], [0.33, 0.34, 0.32], [-0.2, 0, 0], 14), 0xe07a68);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.39;
        const [x, z] = [Math.sin(a), Math.cos(a)];
        s.put('head', limb([[x * 0.2, 1.84, z * 0.2, 0.085], [x * 0.36, 1.73, z * 0.35, 0.07], [x * 0.47, 1.75, z * 0.45, 0.05], [x * 0.52, 1.86, z * 0.5, 0.015]], { radial: 6, steps: 3 }), i % 2 ? 0xe07a68 : 0xd0685a);
      }
      s.both((k) => s.put('head', ball([k * 0.12, 2.0, 0.27], [0.07, 0.08, 0.04], [0, 0, 0], 8), 0xfff6e0, { ink: false }).put('head', ball([k * 0.12, 1.99, 0.305], [0.04, 0.025, 0.02], [0, 0, 0], 7), 0x1c120d, { ink: false }));
    },
    pack: (s) => {
      s.put('body', hoop([0, 1.35, -0.84], 0.26, 0.06, { turn: [Math.PI / 2, 0, 0] }), 0xf0c8a8);
      s.put('body', ball([0.05, 1.78, -0.5], [0.3, 0.12, 0.13], [0, 0.2, 0.1], 10), 0x70a8b0).put('body', spike([-0.2, 1.76, -0.5], [-0.48, 1.86, -0.48], 0.12, [0, 0, 0], 0.3), 0x4a8890);
    },
    roof: ({ put, mat }) => {
      // Fluted like a scallop.
      const g = new THREE.SphereGeometry(2.95, 44, 9, 0, Math.PI * 2, 0, Math.PI / 2);
      const p = g.getAttribute('position');
      const colors = new Float32Array(p.count * 3);
      const [ca, cb] = [new THREE.Color(0xf6d8c4), new THREE.Color(0xe08a78)];
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
        const rib = Math.cos(Math.atan2(x, z) * 11);
        const out = Math.hypot(x, z) / 2.95;
        const k = 1 + rib * 0.07 * out;
        p.setXYZ(i, x * k, y * 0.62 * (1 + rib * 0.04), z * k);
        ca.clone().lerp(cb, rib > 0 ? 0.1 : 0.85).toArray(colors, i * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      g.computeVertexNormals();
      put(g, mat(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), 0, 2.45, 0);
      put(new THREE.SphereGeometry(0.32, 10, 8), mat(0xfff4ee, { emissive: 0x70f0e0, emissiveIntensity: 0.35, roughness: 0.2 }), 0, 4.5, 0);
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * Math.PI * 2;
        put(new THREE.SphereGeometry(0.1, 7, 5), mat(0xfff4ee), Math.sin(a) * 3.02, 2.38, Math.cos(a) * 3.02);
      }
    },
    posts: ({ put, mat }) => {
      put(wall(), mat(0x2f6a72, { side: THREE.DoubleSide }), 0, 1.35, 0);
      const coral = mat(0xe07a68);
      const branch = (points: Parameters<typeof limb>[0]) => {
        const g = limb(points, { radial: 6, steps: 3 }).toNonIndexed();
        g.computeVertexNormals();
        return g;
      };
      POSTS.forEach((a, i) => {
        const [x, z] = postAt(a);
        put(branch([[0, 0, 0, 0.17], [0.1, 1, 0, 0.13], [-0.06, 2, 0, 0.12], [0, 3.1, 0, 0.1]]), coral, x, 0, z, [0, i * 1.6, 0]);
        put(branch([[0.08, 1.1, 0, 0.09], [0.4, 1.4, 0, 0.08], [0.46, 1.8, 0, 0.05]]), coral, x, 0, z, [0, i * 1.6 + (x > 0 ? 0 : Math.PI), 0]);
      });
      for (const [x, z, k] of [[2.95, 1.55, 1], [3.25, 1.2, 0.7], [-3.0, 1.5, 0.9]]) put(new THREE.ConeGeometry(0.2 * k, 0.6 * k, 7), mat(0xf0c8a8), x, 0.16, z, [0, 0, 1.3 * Math.sign(x)]);
    },
  },
  // A smith's pagoda of black iron over coals.
  lava: {
    coat: 0x3a3236,
    coatDark: 0x231c20,
    trim: 0xe07a2a,
    accent: 0x8a2a14,
    glow: 0xff7a2a,
    wood: 0x4a4046,
    woodDark: 0x2a2428,
    rug: 0x3a1c18,
    hat: (s) => {
      // A crown of iron with a fire in it, goggles pushed up.
      s.put('head', drum([0, 1.72, 0], [0, 1.88, 0], 0.27, 0.33, 10), 0x3f3b44).put('head', hoop([0, 1.74, 0], 0.285, 0.035), 0xe07a2a);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        s.put('head', spike([Math.sin(a) * 0.3, 1.86, Math.cos(a) * 0.3], [Math.sin(a) * 0.38, 2.08, Math.cos(a) * 0.38], 0.055, [0, 0, 0], 0.5), 0x3f3b44);
        s.put('head', spike([Math.sin(a + 0.4) * 0.14, 1.85, Math.cos(a + 0.4) * 0.14], [Math.sin(a + 0.4) * 0.12, 2.24 + (i % 3) * 0.1, Math.cos(a + 0.4) * 0.12], 0.1, [Math.sin(a) * 0.06, 0, 0.04]), i % 2 ? 0xff9a2a : 0xffd050, { ink: false });
      }
      s.both((k) => s.put('head', drum([k * 0.11, 1.79, 0.24], [k * 0.12, 1.81, 0.35], 0.095, 0.095, 10), 0xe07a2a).put('head', drum([k * 0.12, 1.81, 0.345], [k * 0.12, 1.812, 0.362], 0.07, 0.07, 10), 0x2a4a5a, { ink: false }));
    },
    pack: (s) => {
      s.put('body', drum([0, 0.95, -0.72], [0, 1.6, -0.72], 0.26, 0.2, 8), 0x3f3b44).put('body', hoop([0, 1.2, -0.72], 0.25, 0.035), 0xe07a2a).put('body', drum([0.12, 1.55, -0.72], [0.12, 2.1, -0.76], 0.07, 0.09, 8), 0x3f3b44);
      s.put('body', ball([0, 1.36, -0.93], [0.1, 0.08, 0.04], [0, 0, 0], 8), 0xffb040, { ink: false });
    },
    roof: ({ put, mat }) => {
      const [iron, ember] = [mat(0x45404a, { side: THREE.DoubleSide, roughness: 0.5 }), mat(0xff7a2a, { emissive: 0xff5a10, emissiveIntensity: 1.1 })];
      for (const [y, r, top, h] of [[2.45, 3.1, 1.2, 0.95], [3.55, 1.9, 0.12, 1.25]]) {
        put(new THREE.CylinderGeometry(top, r, h, 6, 1, true), iron, 0, y + h / 2, 0, [0, Math.PI / 6, 0]);
        put(new THREE.TorusGeometry(r * 0.985, 0.055, 4, 6).rotateX(Math.PI / 2), ember, 0, y, 0);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
          put(new THREE.ConeGeometry(0.1, 0.55, 5), iron, Math.sin(a) * r * 1.02, y + 0.17, Math.cos(a) * r * 1.02, [Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7]);
        }
      }
      put(new THREE.CylinderGeometry(1.2, 1.2, 0.35, 6, 1, true), ember, 0, 3.5, 0, [0, Math.PI / 6, 0]);
      put(new THREE.ConeGeometry(0.2, 0.7, 6), ember, 0, 5.0, 0);
    },
    posts: ({ put, mat }) => {
      put(wall(), mat(0x3a2a2c, { side: THREE.DoubleSide }), 0, 1.35, 0);
      const [rock, iron, hot] = [mat(0x3c363e), mat(0x55505a, { roughness: 0.5 }), mat(0xff8a30, { emissive: 0xff5a10, emissiveIntensity: 1.4 })];
      POSTS.forEach((a) => {
        const [x, z] = postAt(a);
        for (let k = 0; k < 3; k++) put(new THREE.CylinderGeometry(0.2 - k * 0.02, 0.2 - k * 0.02, 1.0, 6), rock, x, 0.5 + k * 1.03, z, [0, k * 0.3, 0]);
        for (const y of [1.02, 2.05]) put(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 6), hot, x, y, z);
      });
      // An anvil, and a bowl of coals.
      put(new THREE.BoxGeometry(0.7, 0.22, 0.32), iron, -3.05, 0.72, 1.5, [0, 0.3, 0]);
      put(new THREE.CylinderGeometry(0.16, 0.26, 0.62, 6), rock, -3.05, 0.31, 1.5);
      put(new THREE.CylinderGeometry(0.4, 0.2, 0.35, 8), iron, 3.05, 0.6, 1.5);
      put(new THREE.CylinderGeometry(0.08, 0.2, 0.45, 6), iron, 3.05, 0.22, 1.5);
      put(new THREE.IcosahedronGeometry(0.3, 0).scale(1, 0.5, 1), hot, 3.05, 0.8, 1.5);
    },
  },
  // (No merchant comes to the dragon's lair.)
  get dragonlair() {
    return LOOKS.lava;
  },
};

/** The merchant: a stooped old peddler of the hidden folk, long ears, longer nose, a beard to his belt and his shop on his back. Feet on y = 0, facing +Z. */
export function merchant(l: Look): Sculpt {
  const s = new Sculpt();
  // A layered robe, its front panel in his colours; curled shoes.
  s.put('body', skirt(1.0, 0.36, 0.05, 0.6, 9, 0.09, { squash: 0.85 }), l.coatDark);
  s.put('body', skirt(1.02, 0.4, 0.42, 0.56, 7, 0.14, { squash: 0.86 }), l.coat);
  s.put('body', limb([[0, 0.72, 0.03, 0.43, 0.4], [0, 0.98, 0.05, 0.43, 0.4], [0, 1.28, 0, 0.3, 0.26]], { radial: 12, steps: 3 }), l.coat);
  s.both((k) => s.put('body', limb([[k * 0.2, 0.08, 0.4, 0.11, 0.09], [k * 0.23, 0.08, 0.62, 0.09, 0.07], [k * 0.24, 0.2, 0.76, 0.035, 0.035]], { radial: 7, steps: 3 }), l.trim));
  s.put('body', hoop([0, 0.78, 0.03], 0.45, 0.055, { squash: 0.94 }), l.woodDark);
  for (const [x, c] of [[-0.3, 0xd8323a], [-0.14, 0x4fc060], [0.3, 0x5a8af0]]) s.put('body', ball([x, 0.68, 0.45 - Math.abs(x) * 0.3], [0.065, 0.075, 0.065], [0, 0, 0], 8), c).put('body', drum([x, 0.74, 0.45 - Math.abs(x) * 0.3], [x, 0.81, 0.45 - Math.abs(x) * 0.3], 0.028), 0xe8dcc0, { ink: false });
  s.put('body', limb([[-0.34, 1.26, 0.08, 0.1], [0, 1.2, 0.27, 0.11], [0.34, 1.26, 0.08, 0.1], [0.2, 1.3, -0.22, 0.1], [-0.2, 1.3, -0.22, 0.1], [-0.34, 1.26, 0.08, 0.1]], { radial: 7, steps: 3 }), l.accent);
  // The pack, with the level's own wares on it, and a lantern on a crook over his shoulder.
  s.put('body', ball([0, 1.12, -0.52], [0.46, 0.55, 0.36], [0.1, 0, 0], 10), l.wood).put('body', limb([[-0.5, 1.6, -0.5, 0.12], [0.5, 1.6, -0.5, 0.12]], { radial: 8, steps: 1 }), l.accent);
  s.put('body', limb([[0.42, 0.9, -0.5, 0.035], [0.5, 1.9, -0.45, 0.035], [0.62, 2.25, -0.2, 0.03], [0.72, 2.12, 0.02, 0.025]], { radial: 6, steps: 4 }), l.woodDark);
  s.put('body', ball([0.73, 1.93, 0.04], [0.09, 0.12, 0.09], [0, 0, 0], 8), l.glow).put('body', drum([0.73, 2.03, 0.04], [0.73, 2.1, 0.04], 0.1, 0.03, 6), l.woodDark);
  l.pack(s);

  s.bone('head', [0, 1.38, 0.05]);
  s.put('head', ball([0, 1.58, 0.05], [0.25, 0.26, 0.25], [0, 0, 0], 14), SKIN);
  // Two long braids of beard, and moustaches out to his ears.
  s.put('head', limb([[0, 1.5, 0.15, 0.22, 0.13], [0, 1.32, 0.27, 0.2, 0.13], [0, 1.08, 0.37, 0.12, 0.09], [0, 0.86, 0.46, 0.04, 0.04]], { radial: 9, steps: 3 }), BEARD);
  s.put('head', hoop([0, 1.0, 0.4], 0.1, 0.03, { turn: [0.3, 0, 0] }), l.trim);
  s.put('head', limb([[0, 1.62, 0.27, 0.05, 0.05], [0, 1.57, 0.4, 0.07, 0.065], [0, 1.5, 0.5, 0.065, 0.06]], { radial: 8, steps: 3 }), NOSE);
  s.both((k) => {
    s.put('head', limb([[k * 0.03, 1.49, 0.32, 0.05], [k * 0.18, 1.45, 0.3, 0.045], [k * 0.34, 1.54, 0.2, 0.008]], { radial: 6 }), BEARD);
    s.put('head', ball([k * 0.105, 1.645, 0.255], [0.052, 0.056, 0.03], [0, 0, 0], 10), 0x1c120d, { ink: false }).put('head', ball([k * 0.105, 1.645, 0.272], [0.038, 0.042, 0.024], [0, 0, 0], 9), 0xffd23a, { ink: false }).put('head', ball([k * 0.1, 1.645, 0.29], [0.014, 0.03, 0.012], [0, 0, 0], 6), 0x1c120d, { ink: false });
    s.put('head', limb([[k * 0.03, 1.7, 0.29, 0.035], [k * 0.14, 1.745, 0.27, 0.035], [k * 0.27, 1.79, 0.18, 0.01]], { radial: 5, steps: 2 }), BEARD, { ink: false });
    // Ears like a hare's, laid sideways, with a ring in each.
    s.put('head', spike([k * 0.2, 1.58, 0.02], [k * 0.72, 1.76, -0.1], 0.12, [0, 0.03, 0], 0.4, 7), SKIN).put('head', spike([k * 0.24, 1.59, 0.06], [k * 0.6, 1.71, -0.04], 0.065, [0, 0.03, 0], 0.3, 6), NOSE, { ink: false });
    s.put('head', hoop([k * 0.42, 1.55, 0.02], 0.05, 0.014, { turn: [Math.PI / 2, 0, 0] }), 0xffd24a, { ink: false });
  });
  l.hat(s);

  s.both((k) => {
    const [a, e, h]: V[] = [[k * 0.33, 1.2, 0], [k * 0.54, 0.98, 0.12], [k * 0.44, 0.96, 0.44]];
    s.bone(`arm_${k}`, a).bone(`forearm_${k}`, e, `arm_${k}`);
    s.put(`arm_${k}`, limb([[...a, 0.13], [...e, 0.13]], { radial: 8 }), l.coat);
    // Wide sleeves, long knuckly fingers.
    s.put(`forearm_${k}`, limb([[...e, 0.12], [h[0], h[1], h[2] - 0.1, 0.18]], { radial: 9 }), l.coat).put(`forearm_${k}`, hoop([h[0], h[1], h[2] - 0.03], 0.16, 0.03, { turn: [1.45, 0, 0] }), l.trim).put(`forearm_${k}`, ball(h, 0.09, [0, 0, 0], 8), SKIN);
    for (const f of [-1, 0, 1]) s.put(`forearm_${k}`, limb([[h[0] + f * 0.05, h[1], h[2] + 0.05, 0.03], [h[0] + f * 0.07, h[1] + 0.02, h[2] + 0.14, 0.027], [h[0] + f * 0.07, h[1] - 0.03, h[2] + 0.2, 0.016]], { radial: 5 }), SKIN, { ink: false });
  });
  return s;
}
