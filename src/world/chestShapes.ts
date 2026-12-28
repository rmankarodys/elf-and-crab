import * as THREE from 'three';
import { BARK, BARK_DARK, BONE, cyl, HIDE, IRON, LOG_END, lump, MOSS, PLANK, PLANK_DARK, RED, ROCK, ROCK_DARK } from './outpostKit';
import type { RoomFeature } from './rooms';
import { Kit } from './works';

/**
 * What treasure lies in: in every place something its people left behind (`made`), and something nobody
 * made (`wild`). Looks only: they're opened alike, block the way alike and hold the same. They face +z,
 * their lids hinged at the back.
 */
export interface ChestShape {
  name: string;
  body: THREE.BufferGeometry;
  /** Built round its hinge. */
  lid: THREE.BufferGeometry;
  hinge: [y: number, z: number];
  /** How far it opens (radians). */
  swing: number;
  /** What shines in it, and its colour. */
  lit: THREE.BufferGeometry;
  glow: number;
}

const [GOLD, COPPER, VERDIGRIS, SILK, SHELL, OBSIDIAN] = [0xe0b040, 0xb8683a, 0x4f8f7c, 0xd9d6cc, 0xc9a9a0, 0x2c262c];

/** The upper (or lower) half of a ball, cut level at y = 0. */
function dome(r: number, up: boolean, n = 9): THREE.BufferGeometry {
  return new THREE.SphereGeometry(r, n, 4, 0, Math.PI * 2, up ? 0 : Math.PI / 2, Math.PI / 2);
}

/** Gold heaped up to `y`, `r` wide. */
function hoard(y: number, r: number, flat = 1): THREE.BufferGeometry {
  const k = new Kit();
  k.add(dome(r, true, 8).scale(1, 0.35, flat), GOLD, 0, y, 0);
  for (let i = 0; i < 5; i++) k.add(cyl(0.09, 0.09, 0.03, 8), GOLD, Math.cos(i * 1.3) * r * 0.55, y + r * 0.3, Math.sin(i * 1.3) * r * 0.45 * flat, i, i, 0.4);
  return k.build();
}

/** A box `w` × `h` × `d` of boards, open above. */
function crate(k: Kit, w: number, h: number, d: number, board: number, dark: number): void {
  for (const [i, y] of [0, 1, 2].entries()) for (const s of [-1, 1]) {
    const at = (y + 0.5) * (h / 3);
    k.box(w, h / 3 - 0.02, 0.09, i % 2 ? dark : board, 0, at, s * (d / 2 - 0.045)).box(0.09, h / 3 - 0.02, d - 0.18, i % 2 ? board : dark, s * (w / 2 - 0.045), at, 0);
  }
  k.box(w - 0.1, 0.06, d - 0.1, dark, 0, 0.05, 0);
}

type Make = () => ChestShape;
const LOOKS: Partial<Record<RoomFeature, { made: Make; wild: Make }>> = {
  woodland: {
    // A forester's chest, bound in brass, a lantern beside it.
    made: () => {
      const [k, l] = [new Kit(), new Kit()];
      crate(k, 1.6, 0.85, 1, PLANK, PLANK_DARK);
      l.add(new THREE.CylinderGeometry(0.5, 0.5, 1.6, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), PLANK, 0, 0, 0.5);
      for (const x of [-0.55, 0.55]) {
        k.box(0.14, 0.87, 1.05, GOLD, x, 0.43, 0);
        l.add(new THREE.CylinderGeometry(0.53, 0.53, 0.14, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), GOLD, x, 0, 0.5);
      }
      l.box(0.24, 0.3, 0.1, GOLD, 0, -0.02, 1.03);
      k.add(lump(0.2), MOSS, -0.85, 0.08, 0.3).box(0.2, 0.05, 0.2, IRON, 1.02, 0.03, 0.35).box(0.2, 0.05, 0.2, IRON, 1.02, 0.36, 0.35).box(0.13, 0.28, 0.13, 0xffd890, 1.02, 0.19, 0.35);
      return { name: 'a forester’s chest', body: k.build(), lid: l.build(), hinge: [0.86, -0.5], swing: 1.9, lit: hoard(0.6, 0.62, 0.6), glow: 0xffd34d };
    },
    // A hollow stump, its top grown over with moss.
    wild: () => {
      const [k, l] = [new Kit(), new Kit()];
      k.add(new THREE.CylinderGeometry(0.62, 0.8, 0.85, 10, 1, true), BARK, 0, 0.42, 0).add(new THREE.CylinderGeometry(0.5, 0.5, 0.8, 10, 1, true), BARK_DARK, 0, 0.44, 0).add(new THREE.RingGeometry(0.5, 0.63, 10).rotateX(-Math.PI / 2), LOG_END, 0, 0.85, 0);
      for (let i = 0; i < 6; i++) {
        const a = i * 1.05 + 0.3;
        k.add(cyl(0.2, 0.07, 0.75, 5), i % 2 ? BARK : BARK_DARK, Math.cos(a) * 0.82, 0.12, Math.sin(a) * 0.82, Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25);
      }
      l.add(cyl(0.66, 0.6, 0.16, 10), BARK, 0, 0.08, 0.62).add(dome(0.6, true, 10).scale(1, 0.3, 1), MOSS, 0, 0.15, 0.62);
      for (const [x, y, z, s] of [[0.75, 0.42, 0.42, 1], [0.9, 0.2, 0.3, 0.7], [-0.7, 0.3, 0.55, 0.8]]) k.add(cyl(0.05 * s, 0.04 * s, 0.2 * s, 5), BONE, x, y, z).add(dome(0.15 * s, true, 7), RED, x, y + 0.08 * s, z);
      return { name: 'a hollow stump', body: k.build(), lid: l.build(), hinge: [0.86, -0.62], swing: 2.3, lit: hoard(0.62, 0.46), glow: 0xffd34d };
    },
  },
  crystals: {
    // A miner's tub of ore with a boarded top, his pick left leaning on it.
    made: () => {
      const [k, l] = [new Kit(), new Kit()];
      k.add(new THREE.CylinderGeometry(0.98, 0.72, 0.8, 4, 1, true).rotateY(Math.PI / 4).scale(1.1, 1, 0.8), IRON, 0, 0.5, 0).box(1.05, 0.06, 0.76, IRON, 0, 0.13, 0);
      for (const s of [-1, 1]) {
        k.box(1.62, 0.1, 0.09, COPPER, 0, 0.88, s * 0.57).box(0.09, 0.1, 1.2, COPPER, s * 0.78, 0.88, 0);
        for (const x of [-0.42, 0.42]) k.add(cyl(0.18, 0.18, 0.08, 9), ROCK_DARK, x, 0.18, s * 0.5, Math.PI / 2, 0, 0);
      }
      for (let i = 0; i < 4; i++) l.box(0.39, 0.08, 1.2, i % 2 ? PLANK : PLANK_DARK, -0.6 + i * 0.4, 0.05, 0.6);
      for (const z of [0.25, 0.95]) l.box(1.56, 0.06, 0.13, IRON, 0, 0.11, z);
      k.add(cyl(0.04, 0.035, 1.35, 5), PLANK, 0.95, 0.6, 0.45, 0, 0, 0.25).box(0.75, 0.09, 0.09, IRON, 0.79, 1.22, 0.45, 0, 0, 0.25);
      k.add(lump(0.17), 0x8a6cf0, -0.95, 0.1, 0.35).add(lump(0.11), 0x7fe0ff, -0.8, 0.07, 0.62);
      return { name: 'a miner’s tub', body: k.build(), lid: l.build(), hinge: [0.93, -0.6], swing: 1.8, lit: hoard(0.66, 0.55, 0.7), glow: 0xffd34d };
    },
    // A geode as big as a cauldron: the top swings up, and it's all crystal inside.
    wild: () => {
      const [k, l, g] = [new Kit(), new Kit(), new Kit()];
      k.add(dome(0.82, false), 0x4a4470, 0, 0.62, 0).add(dome(0.66, false), 0x9c5fe0, 0, 0.62, 0).add(new THREE.RingGeometry(0.64, 0.82, 9).rotateX(-Math.PI / 2), 0xd9c8f5, 0, 0.62, 0);
      l.add(dome(0.82, true).scale(1, 0.85, 1), 0x4a4470, 0, 0.01, 0.8).add(dome(0.66, true).scale(1, 0.8, 1), 0x9c5fe0, 0, 0.01, 0.8);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9;
        g.add(new THREE.ConeGeometry(0.1, 0.42 + (i % 3) * 0.12, 5), i % 2 ? 0xc79bff : 0x8fe6ff, Math.cos(a) * 0.36, 0.55, Math.sin(a) * 0.36, Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
      }
      for (const [x, z, r] of [[-0.8, 0.35, 0.26], [0.78, 0.45, 0.2], [0.7, -0.5, 0.3]]) k.add(lump(r), 0x3a3560, x, r * 0.4, z, x, z, 0);
      return { name: 'a great geode', body: k.build(), lid: l.build(), hinge: [0.63, -0.8], swing: 1.6, lit: g.build(), glow: 0xb48cff };
    },
  },
  brazier: {
    // A carved stone coffer.
    made: () => {
      const [k, l] = [new Kit(), new Kit()];
      const [pale, dark] = [0x9a8f80, 0x6f675d];
      k.box(1.7, 0.16, 1.15, dark, 0, 0.08, 0);
      for (const s of [-1, 1]) {
        k.box(1.5, 0.62, 0.14, pale, 0, 0.46, s * 0.43).box(0.14, 0.62, 0.74, pale, s * 0.68, 0.46, 0);
        for (const z of [-0.46, 0.46]) k.box(0.2, 0.7, 0.2, dark, s * 0.72, 0.46, z);
      }
      for (const x of [-0.35, 0.35]) k.add(new THREE.TorusGeometry(0.13, 0.035, 5, 10), GOLD, x, 0.48, 0.52);
      l.box(1.72, 0.14, 1.16, dark, 0, 0.07, 0.56).add(new THREE.CylinderGeometry(0.5, 0.82, 0.24, 4).rotateY(Math.PI / 4).scale(1.3, 1, 0.85), pale, 0, 0.25, 0.56).box(0.1, 0.05, 0.62, GOLD, 0, 0.39, 0.56).box(0.42, 0.05, 0.1, GOLD, 0, 0.39, 0.44);
      return { name: 'a stone coffer', body: k.build(), lid: l.build(), hinge: [0.8, -0.56], swing: 1.5, lit: hoard(0.55, 0.52, 0.65), glow: 0xffd34d };
    },
    // Something the spiders wrapped up.
    wild: () => {
      const [k, l] = [new Kit(), new Kit()];
      k.add(dome(0.72, false, 10).scale(1.1, 0.9, 1), SILK, 0, 0.58, 0).add(new THREE.CircleGeometry(0.76, 10).rotateX(-Math.PI / 2), 0x4a453f, 0, 0.5, 0);
      l.add(dome(0.74, true, 10).scale(1.1, 0.95, 1), SILK, 0, 0, 0.72);
      for (const [i, y] of [0.18, 0.4].entries()) l.add(new THREE.TorusGeometry(0.72 - i * 0.12, 0.035, 4, 12).rotateX(Math.PI / 2 + 0.2 - i * 0.5).scale(1.1, 1, 1), 0xb9b4a6, 0, y, 0.72);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9 + 0.2;
        k.add(cyl(0.025, 0.05, 0.62, 4), SILK, Math.cos(a) * 0.95, 0.19, Math.sin(a) * 0.9, -Math.sin(a) * 0.9, 0, Math.cos(a) * 0.9);
      }
      k.add(lump(0.15), BONE, 0.85, 0.12, 0.45).add(cyl(0.05, 0.05, 0.5, 5), BONE, -0.75, 0.06, 0.6, 0, 0.5, Math.PI / 2);
      return { name: 'a spiders’ cocoon', body: k.build(), lid: l.build(), hinge: [0.58, -0.72], swing: 1.7, lit: hoard(0.5, 0.55), glow: 0xffd34d };
    },
  },
  throne: {
    // An orc war chest: logs, iron and tusks.
    made: () => {
      const [k, l] = [new Kit(), new Kit()];
      for (const y of [0.17, 0.48, 0.76]) for (const s of [-1, 1]) k.add(cyl(0.16, 0.16, 1.7, 7), s * y > 0.3 ? BARK : BARK_DARK, 0, y, s * 0.45, 0, 0, Math.PI / 2).add(cyl(0.15, 0.15, 0.9, 7), BARK_DARK, s * 0.66, y, 0, Math.PI / 2, 0, 0);
      k.box(1.3, 0.08, 0.8, PLANK_DARK, 0, 0.1, 0);
      for (let i = 0; i < 4; i++) l.add(cyl(0.16, 0.16, 1.65, 7), i % 2 ? BARK : BARK_DARK, 0, 0.12, 0.14 + i * 0.28, 0, 0, Math.PI / 2);
      for (const x of [-0.5, 0.5]) {
        l.box(0.16, 0.07, 1.2, IRON, x, 0.28, 0.56);
        k.box(0.16, 0.85, 0.06, IRON, x, 0.45, 0.62);
        for (const z of [0.25, 0.8]) l.add(new THREE.ConeGeometry(0.07, 0.24, 5), IRON, x, 0.42, z);
        k.add(new THREE.ConeGeometry(0.1, 0.62, 6), BONE, x * 1.75, 0.75, 0.55, 0.35, 0, -Math.sign(x) * 0.45);
      }
      l.box(0.34, 0.42, 0.05, RED, 0, 0, 1.14).box(0.2, 0.09, 0.06, BONE, 0, 0.02, 1.15);
      return { name: 'an orc war chest', body: k.build(), lid: l.build(), hinge: [0.88, -0.56], swing: 1.75, lit: hoard(0.6, 0.5, 0.65), glow: 0xffd34d };
    },
    // The skull of a horned beast: something hoards in it.
    wild: () => {
      const [k, l, g] = [new Kit(), new Kit(), new Kit()];
      k.add(dome(0.66, false).scale(1, 0.55, 1.15), BONE, 0, 0.42, 0).add(new THREE.CircleGeometry(0.6, 9).rotateX(-Math.PI / 2).scale(1, 1, 1.15), 0x5a4a38, 0, 0.36, 0);
      l.add(lump(0.68).scale(1, 0.72, 0.95), BONE, 0, 0.4, 0.55).box(0.62, 0.36, 0.6, BONE, 0, 0.22, 1.18);
      for (const s of [-1, 1]) {
        l.add(lump(0.17), OBSIDIAN, s * 0.31, 0.42, 1.08).add(cyl(0.16, 0.1, 0.5, 6), HIDE, s * 0.75, 0.62, 0.45, 0, 0, -s * 1.1).add(new THREE.ConeGeometry(0.1, 0.55, 6), HIDE, s * 1.02, 0.95, 0.45, 0, 0, -s * 0.15);
        for (const z of [0.55, 0.75]) k.add(new THREE.ConeGeometry(0.06, 0.24, 5), BONE, s * 0.3, 0.5, z - 0.05);
        l.box(0.07, 0.1, 0.06, OBSIDIAN, s * 0.1, 0.3, 1.49);
      }
      g.addBuilt(hoard(0.4, 0.45, 1));
      k.add(cyl(0.05, 0.05, 0.55, 5), BONE, -0.75, 0.06, 0.55, 0, 0.7, Math.PI / 2).add(lump(0.2), ROCK, 0.8, 0.08, 0.4);
      return { name: 'a beast’s skull', body: k.build(), lid: l.build(), hinge: [0.42, -0.62], swing: 1.1, lit: g.build(), glow: 0xffd34d };
    },
  },
  puddles: {
    // A sea chest, its copper gone green, a rope round it.
    made: () => {
      const [k, l] = [new Kit(), new Kit()];
      crate(k, 1.6, 0.78, 1, 0x5e6a5c, 0x4a554c);
      for (const x of [-0.74, 0, 0.74]) {
        k.box(0.13, 0.8, 1.05, VERDIGRIS, x, 0.4, 0);
        l.box(0.13, 0.22, 1.07, VERDIGRIS, x, 0.12, 0.5);
      }
      l.box(1.6, 0.18, 1.02, 0x5e6a5c, 0, 0.1, 0.5).add(cyl(0.16, 0.16, 0.07, 9), COPPER, 0, 0.06, 1.06, Math.PI / 2, 0, 0);
      for (const y of [0.05, 0.13, 0.21]) k.add(new THREE.TorusGeometry(0.24 - y * 0.2, 0.045, 5, 12).rotateX(Math.PI / 2), HIDE, 0.98, y, 0.42);
      k.add(cyl(0.03, 0.06, 0.6, 4), 0x3f7a4c, -0.88, 0.28, 0.45, 0.1, 0, 0.2).add(cyl(0.03, 0.05, 0.42, 4), 0x4f8f56, -0.96, 0.2, 0.3, -0.2, 0, 0.3);
      return { name: 'a sea chest', body: k.build(), lid: l.build(), hinge: [0.79, -0.5], swing: 1.9, lit: hoard(0.56, 0.6, 0.6), glow: 0xffd34d };
    },
    // A giant clam, with a pearl among the gold.
    wild: () => {
      const [k, l, g] = [new Kit(), new Kit(), new Kit()];
      const half = (up: boolean, color: number, into: Kit, y: number, z: number, size = 1) => {
        for (let i = 0; i < 7; i++) {
          const a = -1.2 + i * 0.4;
          const long = (0.62 - Math.abs(i - 3) * 0.035) * size;
          into.add(dome(1, up, 7).scale(0.21, 0.42 * size, long), color, Math.sin(a) * long, y, z + Math.cos(a) * long, 0, a, 0);
        }
      };
      half(false, SHELL, k, 0.42, -0.62);
      half(true, SHELL, l, 0.02, 0);
      half(true, 0xf0dcd6, l, 0.01, 0.06, 0.88);
      k.add(new THREE.CircleGeometry(0.56, 9).rotateX(-Math.PI / 2), 0xb8728c, 0, 0.4, 0);
      k.add(cyl(0.2, 0.16, 0.5, 7), SHELL, 0, 0.36, -0.62, 0, 0, Math.PI / 2);
      g.add(new THREE.IcosahedronGeometry(0.24, 1), 0xf4f0ff, 0, 0.6, 0.12);
      for (let i = 0; i < 6; i++) g.add(cyl(0.09, 0.09, 0.03, 8), GOLD, Math.cos(i) * 0.36, 0.43, Math.sin(i) * 0.34, 0.2, 0, 0.2);
      k.add(lump(0.2), ROCK_DARK, -0.72, 0.08, 0.35).add(lump(0.14), 0xd07a5a, 0.75, 0.08, 0.42);
      return { name: 'a giant clam', body: k.build(), lid: l.build(), hinge: [0.42, -0.62], swing: 1.05, lit: g.build(), glow: 0xbfe8ff };
    },
  },
  lava: {
    // A smith's iron strongbox.
    made: () => {
      const [k, l] = [new Kit(), new Kit()];
      const [iron, edge] = [0x4c4850, 0x6e6874];
      for (const s of [-1, 1]) k.box(1.5, 0.8, 0.1, iron, 0, 0.5, s * 0.45).box(0.1, 0.8, 0.82, iron, s * 0.7, 0.5, 0);
      k.box(1.4, 0.08, 0.9, iron, 0, 0.14, 0);
      for (const x of [-0.74, 0.74]) for (const z of [-0.49, 0.49]) k.box(0.18, 0.92, 0.18, edge, x, 0.46, z);
      l.box(1.62, 0.16, 1.12, iron, 0, 0.08, 0.5).box(1.7, 0.08, 0.14, edge, 0, 0.18, 0.2).box(1.7, 0.08, 0.14, edge, 0, 0.18, 0.82);
      l.add(new THREE.TorusGeometry(0.22, 0.05, 6, 10), GOLD, 0, -0.16, 1.05).box(0.4, 0.06, 0.05, GOLD, 0, -0.16, 1.06).box(0.06, 0.4, 0.05, GOLD, 0, -0.16, 1.06);
      for (const x of [-0.5, 0.5]) for (const y of [0.3, 0.7]) k.add(lump(0.05), GOLD, x, y, 0.51);
      k.box(0.5, 0.16, 0.24, GOLD, 0.62, 0.08, 0.76, 0, 0.3, 0).add(cyl(0.035, 0.035, 0.7, 5), PLANK, -0.95, 0.35, 0.4, 0, 0, -0.25).box(0.34, 0.18, 0.18, IRON, -0.87, 0.7, 0.4, 0, 0, -0.25);
      return { name: 'a smith’s strongbox', body: k.build(), lid: l.build(), hinge: [0.92, -0.5], swing: 1.8, lit: hoard(0.66, 0.55, 0.65), glow: 0xffb040 };
    },
    // A bubble of lava gone hard, still hot at the seams.
    wild: () => {
      const [k, l, g] = [new Kit(), new Kit(), new Kit()];
      k.add(dome(0.8, false, 8), OBSIDIAN, 0, 0.55, 0).add(new THREE.RingGeometry(0.6, 0.8, 8).rotateX(-Math.PI / 2), 0x4a3a3a, 0, 0.55, 0);
      l.add(dome(0.8, true, 8).scale(1, 0.95, 1), OBSIDIAN, 0, 0.03, 0.78);
      for (let i = 0; i < 6; i++) k.add(new THREE.CylinderGeometry(0.16, 0.18, 0.25 + (i % 3) * 0.14, 6), i % 2 ? 0x3a3034 : 0x4a4246, Math.cos(i * 1.05) * 0.86, 0.12, Math.sin(i * 1.05) * 0.8, 0, i, 0);
      g.add(new THREE.CylinderGeometry(0.79, 0.79, 0.05, 8, 1, true), 0xff7a20, 0, 0.56, 0).add(dome(0.6, true, 8).scale(1, 0.3, 1), 0xff9a30, 0, 0.48, 0);
      for (let i = 0; i < 5; i++) g.add(new THREE.OctahedronGeometry(0.11), 0xffe08a, Math.cos(i * 1.26) * 0.34, 0.62, Math.sin(i * 1.26) * 0.34);
      return { name: 'a fire bubble', body: k.build(), lid: l.build(), hinge: [0.56, -0.78], swing: 1.6, lit: g.build(), glow: 0xff8a30 };
    },
  },
};

/** What the treasure of a place lies in. */
export function chestShape(feature: RoomFeature, wild: boolean): ChestShape {
  return (LOOKS[feature] ?? LOOKS.woodland!)[wild ? 'wild' : 'made']();
}

/** Is chest `i` of a level a wild one? By turns, so there are always both; which comes first goes by the seed. */
export const isWild = (seed: number, i: number): boolean => ((seed >>> 0) + i) % 2 === 1;
