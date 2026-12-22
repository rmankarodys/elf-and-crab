import * as THREE from 'three';
import { Sculpt, assemble, ball, block, drum, hoop, limb, skirt, spike, type Bone, type Paint, type V } from '../game/sculpt';
import { ELEMENT_COLOR, type Element } from '../game/spells';
import { MONSTER_NO_OUTLINE, toonify } from '../player/toon';
import { glowTexture } from '../util/glow';
import type { RoomFeature } from './rooms';

/** What the statue blocks (m), and how close to it the hero prays. */
export const SHRINE_RADIUS = 1.5;
export const PRAY_REACH = 4.2;

/** How deep it lies before it rises, and how long that takes (s). */
const BURIED = 6.4;
const RISE = 2.2;

/** The stone it's cut from in each level, what has settled on it (moss, frost, ash), and its inlay. */
const STONES: Record<RoomFeature, { stone: number; dark: number; settled: number; inlay: number }> = {
  woodland: { stone: 0x9aa08e, dark: 0x6a7262, settled: 0x6f9a48, inlay: 0xe0b84a },
  crystals: { stone: 0x8a80b8, dark: 0x544c80, settled: 0xb4a8e8, inlay: 0xbfe8ff },
  brazier: { stone: 0xc2b89e, dark: 0x857a66, settled: 0xddd4bc, inlay: 0xc8a050 },
  throne: { stone: 0xb08a66, dark: 0x74563e, settled: 0xcaa884, inlay: 0xd86a3a },
  puddles: { stone: 0x6f9a98, dark: 0x446664, settled: 0x58b89a, inlay: 0xf0c8a8 },
  lava: { stone: 0x58525c, dark: 0x343038, settled: 0x7c747c, inlay: 0xff7a2a },
  dragonlair: { stone: 0x58525c, dark: 0x343038, settled: 0x7c747c, inlay: 0xff7a2a },
};

const LIT = 0xbfa4ff;

/** The god of magic: hooded, long-bearded, four-armed: two hands hold an open book, two are raised. Feet on y = 0, facing +Z. */
function god(at: (typeof STONES)[RoomFeature]): Sculpt {
  const s = new Sculpt();
  // Stone: what's settled lies on top, the folds and undersides are dark.
  const stone: Paint = (_, n) => (n.y > 0.72 ? at.settled : n.y < -0.35 ? at.dark : at.stone);
  const fold: Paint = (p, n) => (Math.sin(Math.atan2(p.x, p.z) * 11) < -0.25 || n.y < -0.35 ? at.dark : at.stone);
  // Robes to the ground.
  s.put('body', limb([[0, 0.05, 0, 0.78, 0.66], [0, 0.6, 0, 0.62, 0.52], [0, 1.4, 0, 0.45, 0.36], [0, 2.0, 0.02, 0.5, 0.36], [0, 2.4, 0, 0.42, 0.3]], { radial: 22, steps: 4, round: 0.2 }), fold);
  s.put('body', limb([[0, 1.32, 0.3, 0.16, 0.12], [0, 0.7, 0.5, 0.18, 0.08], [0, 0.12, 0.66, 0.22, 0.06]], { radial: 8, steps: 3 }), at.inlay);
  s.put('body', hoop([0, 1.38, 0], 0.46, 0.06, { squash: 0.8 }), at.inlay);
  // A mantle on broad shoulders.
  s.put('body', skirt(2.52, 0.24, 1.98, 0.82, 11, 0.12, { squash: 0.62 }), stone);
  s.both((k) => s.put('body', ball([k * 0.66, 2.24, 0], [0.22, 0.17, 0.24], [0, 0, k * -0.3], 10), at.inlay));

  // Head bowed a little over the book.
  s.put('body', ball([0, 2.78, 0.08], [0.25, 0.3, 0.26], [0.15, 0, 0], 14), stone);
  s.put('body', limb([[0, 2.45, -0.06, 0.32, 0.26], [0, 2.8, -0.08, 0.35, 0.3], [0, 3.08, -0.06, 0.26, 0.27], [0, 3.28, -0.16, 0.08, 0.1]], { radial: 14, steps: 4 }), (p, n) => (p.z > 0.12 && n.z > 0.2 && p.y < 3.02 ? at.dark : n.y > 0.6 ? at.settled : at.stone));
  s.put('body', ball([0, 2.78, 0.15], [0.21, 0.25, 0.2], [0.15, 0, 0], 14), at.stone, { ink: false });
  s.put('body', limb([[0, 2.86, 0.33, 0.035, 0.03], [0, 2.75, 0.4, 0.05, 0.045]], { radial: 6 }), at.stone, { ink: false });
  s.both((k) => {
    s.put('body', limb([[k * 0.03, 2.89, 0.345, 0.035], [k * 0.17, 2.93, 0.28, 0.03]], { radial: 5, steps: 1 }), at.dark, { ink: false });
    s.put('body', ball([k * 0.09, 2.83, 0.335], [0.05, 0.024, 0.025], [0, 0, k * 0.12], 8), 0xe8dcff, { ink: false });
    s.put('body', limb([[k * 0.03, 2.68, 0.35, 0.05], [k * 0.14, 2.6, 0.32, 0.045], [k * 0.2, 2.44, 0.3, 0.01]], { radial: 6, steps: 3 }), stone);
  });
  s.put('body', limb([[0, 2.62, 0.26, 0.17, 0.1], [0, 2.36, 0.38, 0.16, 0.1], [0, 2.08, 0.42, 0.1, 0.07], [0, 1.84, 0.42, 0.03, 0.03]], { radial: 9, steps: 4 }), (p) => (Math.sin(p.x * 60) > 0.3 ? at.dark : at.stone));
  // A third eye, a crown of rays, a ring behind it all.
  s.put('body', ball([0, 2.98, 0.29], [0.04, 0.055, 0.03], [0, 0, 0], 8), LIT, { ink: false });
  for (let i = -3; i <= 3; i++) s.put('body', spike([Math.sin(i * 0.36) * 0.28, 3.02 + Math.cos(i * 0.36) * 0.1, 0.06], [Math.sin(i * 0.36) * 0.62, 3.02 + Math.cos(i * 0.36) * (i % 2 ? 0.52 : 0.74), -0.02], 0.055, [0, 0, 0], 0.6), at.inlay);
  s.put('body', hoop([0, 2.9, -0.3], 0.98, 0.055, { turn: [Math.PI / 2, 0, 0] }), at.inlay);

  s.both((k) => {
    // The raised pair, palms up.
    const up: V = [k * 1.12, 2.86, 0.3];
    s.put('body', limb([[k * 0.5, 2.18, -0.02, 0.19], [k * 0.92, 2.02, 0.06, 0.18], [k * 1.08, 2.4, 0.2, 0.2]], { radial: 9, steps: 4 }), stone);
    s.put('body', limb([[k * 1.05, 2.36, 0.19, 0.09], [up[0], up[1] - 0.12, up[2], 0.075]], { radial: 7 }), at.stone).put('body', ball([up[0], up[1] - 0.05, up[2]], [0.14, 0.06, 0.14], [0, 0, 0], 9), at.stone);
    for (let f = 0; f < 5; f++) {
      const a = (f / 5) * Math.PI * 2;
      s.put('body', limb([[up[0] + Math.sin(a) * 0.12, up[1] - 0.04, up[2] + Math.cos(a) * 0.12, 0.035], [up[0] + Math.sin(a) * 0.2, up[1] + 0.09, up[2] + Math.cos(a) * 0.2, 0.022]], { radial: 5 }), at.stone, { ink: false });
    }
    // The pair with the book.
    s.put('body', limb([[k * 0.44, 1.98, 0.08, 0.17], [k * 0.62, 1.62, 0.24, 0.16], [k * 0.4, 1.62, 0.62, 0.17]], { radial: 9, steps: 4 }), stone);
    s.put('body', ball([k * 0.34, 1.6, 0.76], [0.11, 0.07, 0.12], [0, 0, 0], 8), at.stone);
    s.put('body', block([k * 0.225, 1.72, 0.8], [0.45, 0.05, 0.56], [0.42, 0, k * 0.22]), at.dark).put('body', block([k * 0.215, 1.765, 0.805], [0.4, 0.05, 0.5], [0.42, 0, k * 0.22]), 0xe8dcff, { ink: false });
  });
  return s;
}

const made = new Map<RoomFeature, Bone[]>();

/** The god of magic's statue: it rises by the exit once the guardian has fallen, the elements circling it. Heroes choose their spells before it. */
export class Shrine {
  readonly group = new THREE.Group();
  private readonly statue = new THREE.Group();
  private readonly orbs: { obj: THREE.Mesh; glow: THREE.Sprite }[] = [];
  private readonly runes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private raised = false;
  private t = 0;

  constructor(feature: RoomFeature) {
    const at = STONES[feature];
    const mat = (color: number, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra });
    const base = new THREE.Group();
    const step = (r: number, h: number, y: number, m: THREE.Material) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r, h, 8), m);
      mesh.position.y = y;
      mesh.rotation.y = Math.PI / 8;
      mesh.castShadow = mesh.receiveShadow = true;
      base.add(mesh);
    };
    step(1.62, 0.3, 0.15, mat(at.dark));
    step(1.3, 0.35, 0.46, mat(at.stone));
    step(1.34, 0.08, 0.67, mat(at.inlay));
    step(1.05, 0.4, 0.88, mat(at.stone));
    // Bowls for offerings.
    for (const k of [-1, 1]) {
      const bowl = new THREE.Mesh(drum([0, 0, 0], [0, 0.22, 0], 0.12, 0.26, 9), mat(at.inlay));
      bowl.position.set(k * 1.05, 0.3, 0.95);
      base.add(bowl);
    }
    toonify(base, MONSTER_NO_OUTLINE);
    const figure = new THREE.Group();
    figure.position.y = 1.06;
    let bones = made.get(feature);
    if (!bones) made.set(feature, (bones = god(at).build()));
    assemble(bones, figure);
    this.statue.add(base, figure);
    this.statue.scale.setScalar(1.12);
    this.group.add(this.statue);

    // The elements: fire and ice in his raised hands, the others round the ring behind his head.
    for (const e of ['fire', 'ice', 'electric', 'earth', 'light'] as Element[]) {
      const color = ELEMENT_COLOR[e];
      const obj = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 1), new THREE.MeshBasicMaterial({ color }));
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.scale.setScalar(1.1);
      obj.add(glow);
      this.statue.add(obj);
      this.orbs.push({ obj, glow });
    }
    // Rings of light on the ground round it.
    for (const [r, w, seg] of [[2.15, 0.07, 64], [2.6, 0.13, 10]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - w, r + w, seg).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: LIT, transparent: true, opacity: 0, depthWrite: false }));
      ring.position.y = 0.05;
      this.group.add(ring);
      this.runes.push(ring);
    }
    // (Drawn from the start, a speck under the floor: its materials are ready before it rises.)
    this.group.scale.setScalar(0.001);
    this.group.position.y = -1;
  }

  /** It rises at (x, z). */
  raise(x: number, z: number): void {
    if (this.raised) return;
    this.raised = true;
    this.group.position.set(x, 0, z);
    this.group.scale.setScalar(1);
  }

  update(dt: number, time: number): void {
    if (!this.raised) return;
    this.t += dt;
    const k = Math.min(1, this.t / RISE);
    const shake = k < 1 ? Math.sin(time * 70) * 0.03 : 0;
    this.statue.position.set(shake, -BURIED * (1 - k) ** 2, 0);
    // The magic wakes once it stands.
    const lit = THREE.MathUtils.smoothstep(this.t, RISE * 0.8, RISE + 0.8);
    this.orbs.forEach(({ obj, glow }, i) => {
      obj.scale.setScalar(Math.max(0.001, lit));
      if (i < 2) obj.position.set((i ? 1 : -1) * 1.12, 4.12 + Math.sin(time * 2 + i * 2) * 0.05, 0.3);
      else {
        const a = time * 0.7 + (i / 3) * Math.PI * 2;
        obj.position.set(Math.sin(a) * 0.98, 3.96 + Math.cos(a) * 0.98, -0.3);
      }
      glow.material.opacity = 0.75 + Math.sin(time * 5 + i) * 0.2;
    });
    this.runes.forEach((r, i) => {
      r.material.opacity = lit * (0.55 + Math.sin(time * 2.4 + i) * 0.2);
      r.rotation.y = time * (i ? -0.25 : 0.15);
    });
  }
}
