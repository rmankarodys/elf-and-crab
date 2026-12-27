import * as THREE from 'three';
import { Sculpt, ball, block, crystal, drum, hoop, limb, skirt, spike, type V } from '../game/sculpt';
import type { RoomFeature } from './rooms';

/** The merchant (public/art/merchant.webp is his portrait), and the tent he pitches in each level. */

interface Tools {
  put: (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, turn?: V) => THREE.Mesh;
  mat: (color: number, extra?: Partial<THREE.MeshStandardMaterialParameters>) => THREE.MeshStandardMaterial;
}

export interface Look {
  trim: number;
  /** The counter cloth. */
  accent: number;
  /** The lantern, gems and sign. */
  glow: number;
  wood: number;
  woodDark: number;
  rug: number;
  /** The roof (its middle at 0, its edge about y 2.5, 2.8 m out). */
  roof: (t: Tools) => void;
  /** What holds it up, and the back wall. */
  posts: (t: Tools) => void;
}

const SKIN = 0x6f9e14;
const SHIRT = 0xdcc290;
const VEST = 0x8e1a24;
const GOLD = 0xe8a83a;
const LEATHER = 0x70402a;
const DARK = 0x2a1a1c;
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
    trim: 0xd9b04a,
    accent: 0xa8452c,
    glow: 0xffd060,
    wood: 0x7c5638,
    woodDark: 0x50351f,
    rug: 0x5c7a34,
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
    trim: 0xb9c6ea,
    accent: 0x2a2150,
    glow: 0x8fe0ff,
    wood: 0x4c4468,
    woodDark: 0x2f2944,
    rug: 0x352a5c,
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
    trim: 0xc8b070,
    accent: 0x5c1f30,
    glow: 0x8ff0b8,
    wood: 0x5a4c40,
    woodDark: 0x332a24,
    rug: 0x4a1f2c,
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
    trim: 0xb8b2a4,
    accent: 0xa02a22,
    glow: 0xffa040,
    wood: 0x6a4a2e,
    woodDark: 0x412c1c,
    rug: 0x7a3a24,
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
    trim: 0xf0c8a8,
    accent: 0xe07a68,
    glow: 0x70f0e0,
    wood: 0x6a7470,
    woodDark: 0x3e4a4c,
    rug: 0x1f5a64,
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
    trim: 0xe07a2a,
    accent: 0x8a2a14,
    glow: 0xff7a2a,
    wood: 0x4a4046,
    woodDark: 0x2a2428,
    rug: 0x3a1c18,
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

/** The merchant: a grinning goblin in a red waistcoat, goggles on his cap, leaning on his counter with his chin in his hand. Feet on y = 0, facing +Z. */
export function merchant(): Sculpt {
  const s = new Sculpt();
  // Trousers and boots (seen from behind the counter), the shirt, and the waistcoat open over it.
  s.both((k) => s.put('body', limb([[k * 0.15, 0.66, 0, 0.17], [k * 0.18, 0.2, 0, 0.13]], { radial: 8 }), DARK).put('body', ball([k * 0.19, 0.1, 0.07], [0.13, 0.11, 0.21], [0, 0, 0], 9), LEATHER));
  s.put('body', limb([[0, 0.6, 0, 0.3, 0.23], [0, 0.88, 0, 0.29, 0.22], [0, 1.16, 0, 0.3, 0.2], [0, 1.27, 0, 0.14, 0.13]], { radial: 14, steps: 3 }), (p) => (p.z > 0.06 && Math.abs(p.x) < 0.03 + Math.max(0, p.y - 0.72) * 0.26 ? SHIRT : VEST));
  s.both((k) => {
    s.put('body', limb([[k * 0.05, 0.72, 0.235, 0.022], [k * 0.1, 0.94, 0.232, 0.022], [k * 0.17, 1.17, 0.17, 0.022], [k * 0.16, 1.27, 0.03, 0.022]], { radial: 5 }), GOLD, { ink: false });
    s.put('body', spike([k * 0.05, 1.27, 0.13], [k * 0.15, 1.1, 0.24], 0.07, [0, 0, 0.02], 0.5), SHIRT, { ink: false });
    s.put('body', hoop([k * 0.31, 1.15, 0], 0.13, 0.022, { turn: [0, 0, k * 1.15] }), GOLD, { ink: false });
  });
  s.put('body', hoop([0, 0.66, 0], 0.29, 0.05, { squash: 0.8 }), LEATHER);
  s.put('body', block([0, 0.67, 0.265], [0.17, 0.14, 0.05]), GOLD).put('body', block([0, 0.67, 0.285], [0.09, 0.07, 0.04]), DARK, { ink: false });

  s.bone('head', [0, 1.27, 0.03]);
  s.put('head', limb([[0, 1.32, 0.12, 0.13, 0.13], [0, 1.44, 0.08, 0.235, 0.22], [0, 1.6, 0.04, 0.265, 0.25], [0, 1.77, 0.02, 0.18, 0.18]], { radial: 14, steps: 3 }), SKIN);
  s.put('head', spike([0, 1.58, 0.25], [0, 1.535, 0.4], 0.06, [0, 0.02, 0], 0.9, 7), SKIN);
  // The leather cap, its goggles pushed up.
  s.put('head', limb([[0, 1.67, -0.04, 0.275, 0.265], [0, 1.8, -0.02, 0.23, 0.225], [0, 1.89, -0.02, 0.1, 0.1]], { radial: 14, steps: 3 }), LEATHER);
  // A wide grin with one fang.
  s.put('head', limb([[-0.17, 1.475, 0.215, 0.012, 0.012], [-0.08, 1.425, 0.27, 0.03, 0.055], [0.08, 1.425, 0.27, 0.03, 0.055], [0.17, 1.475, 0.215, 0.012, 0.012]], { radial: 8, steps: 3 }), DARK, { ink: false });
  s.put('head', limb([[-0.13, 1.468, 0.26, 0.012], [0, 1.45, 0.305, 0.02], [0.13, 1.468, 0.26, 0.012]], { radial: 5, steps: 3 }), 0xfff6e0, { ink: false }).put('head', spike([-0.08, 1.45, 0.3], [-0.08, 1.375, 0.312], 0.028), 0xfff6e0, { ink: false });
  s.both((k) => {
// Sly eyes, half shut, looking sideways.
    s.put('head', ball([k * 0.105, 1.6, 0.25], [0.062, 0.045, 0.034], [0, k * 0.3, 0], 10), 0xfff6e0, { ink: false }).put('head', ball([k * 0.105 + 0.022, 1.592, 0.274], [0.022, 0.028, 0.016], [0, 0, 0], 8), DARK, { ink: false });
    s.put('head', ball([k * 0.105, 1.628, 0.25], [0.07, 0.032, 0.046], [0, k * 0.3, 0], 10), SKIN, { ink: false }).put('head', limb([[k * 0.04, 1.608, 0.287, 0.009], [k * 0.105, 1.612, 0.291, 0.012], [k * 0.175, 1.605, 0.25, 0.009]], { radial: 5, steps: 3 }), DARK, { ink: false });
    s.put('head', hoop([k * 0.4, 1.5, 0.04], 0.05, 0.014, { turn: [Math.PI / 2, 0, 0] }), GOLD);
    s.put('head', limb([[k * 0.04, 1.665, 0.28, 0.017], [k * 0.12, 1.695, 0.255, 0.021], [k * 0.2, 1.665, 0.195, 0.01]], { radial: 5, steps: 2 }), DARK, { ink: false });
    s.put('head', drum([k * 0.105, 1.83, 0.12], [k * 0.115, 1.9, 0.215], 0.09, 0.09, 12), GOLD).put('head', drum([k * 0.115, 1.896, 0.21], [k * 0.116, 1.906, 0.224], 0.06, 0.06, 12), 0x4a4668, { ink: false });
    // Great ears, orange inside.
    s.put('head', spike([k * 0.2, 1.53, 0.03], [k * 0.74, 1.78, -0.08], 0.07, [0, 0.02, 0], 2.5, 8), SKIN).put('head', spike([k * 0.25, 1.545, 0.075], [k * 0.65, 1.735, -0.01], 0.045, [0, 0.02, 0.012], 2.5, 7), 0xc87a28, { ink: false });
  });

  // His left elbow (k 1) on the counter and his chin in that hand; the other hand lies on the wood.
  s.both((k) => {
    const [a, e, h]: V[] = k > 0 ? [[0.32, 1.14, 0], [0.47, 0.71, 0.34], [0.25, 1.3, 0.27]] : [[-0.32, 1.14, 0], [-0.52, 0.8, 0.12], [-0.34, 0.67, 0.5]];
    const at = (m: number): V => [e[0] + (h[0] - e[0]) * m, e[1] + (h[1] - e[1]) * m, e[2] + (h[2] - e[2]) * m];
    s.bone(`arm_${k}`, a).bone(`forearm_${k}`, e, `arm_${k}`);
    s.put(`arm_${k}`, limb([[...a, 0.12], [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2 + 0.03, (a[2] + e[2]) / 2, 0.135]], { radial: 9 }), SHIRT).put(`arm_${k}`, limb([[...a, 0.07], [...e, 0.075]], { radial: 8 }), SKIN);
    s.put(`forearm_${k}`, limb([[...e, 0.08], [...h, 0.055]], { radial: 8 }), SKIN).put(`forearm_${k}`, drum(at(0.38), at(0.82), 0.095, 0.085, 9), LEATHER);
    s.put(`forearm_${k}`, ball(h, [0.085, 0.07, 0.085], [0, 0, 0], 9), SKIN);
    for (const f of [-1, 0, 1]) s.put(`forearm_${k}`, k > 0 ? limb([[h[0] + 0.02, h[1] + 0.02, h[2] + f * 0.05, 0.034], [h[0] + 0.03, h[1] + 0.14, h[2] - 0.02 + f * 0.05, 0.026]], { radial: 5 }) : limb([[h[0] + f * 0.055, h[1], h[2] + 0.05, 0.034], [h[0] + f * 0.07, h[1] - 0.02, h[2] + 0.17, 0.026]], { radial: 5 }), SKIN, { ink: false });
  });
  return s;
}
