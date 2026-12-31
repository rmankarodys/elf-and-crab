import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../util/rng';
import { POST, type Hanging } from './hangings';
import { solid } from './hills';

/** How long it falls (s), and how far up the beam and what hangs from it are (m). */
export const FALL = 0.32;
const [BEAM, HANGS] = [3.3, 1.65];
const DROP = BEAM - HANGS - 0.45;
/** How high a great tree's crown takes the rope in (m). */
const CROWN = 7.6;

const paint = (geo: THREE.BufferGeometry, color: number): THREE.BufferGeometry => {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const c = new THREE.Color(color);
  g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: g.getAttribute('position').count * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
  return g;
};
const merged = (parts: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(parts)!;
  g.computeVertexNormals();
  return g;
};

function postGeometry(): THREE.BufferGeometry {
  const strut = new THREE.BoxGeometry(0.1, 1.1, 0.1).rotateX(-Math.PI / 4).translate(0, BEAM - 0.4, POST - 0.42);
  return merged([
    paint(new THREE.CylinderGeometry(0.1, 0.15, BEAM + 0.3, 6).translate(0, (BEAM + 0.3) / 2, POST), 0x6b4a2c),
    paint(new THREE.BoxGeometry(0.15, 0.15, POST + 0.5).translate(0, BEAM, POST / 2), 0x7a5633),
    paint(strut, 0x5a3d24),
    ...[0, 2.1, 4.2].map((a) => paint(new THREE.DodecahedronGeometry(0.22).translate(Math.sin(a) * 0.24, 0.08, POST + Math.cos(a) * 0.24), 0x77736c)),
  ]);
}

/** Each hangs with its top at 0. */
const SHAPES: Record<Hanging['kind'], () => THREE.BufferGeometry> = {
  lamp: () =>
    merged([
      paint(new THREE.ConeGeometry(0.42, 0.3, 6).translate(0, -0.15, 0), 0x3b3530),
      paint(new THREE.CylinderGeometry(0.36, 0.28, 0.1, 6).translate(0, -0.82, 0), 0x3b3530),
      ...[0, 1, 2, 3, 4, 5].map((i) => paint(new THREE.BoxGeometry(0.05, 0.5, 0.05).translate(Math.sin((i * Math.PI) / 3) * 0.31, -0.54, Math.cos((i * Math.PI) / 3) * 0.31), 0x3b3530)),
    ]),
  stones: () => {
    const rng = mulberry32(5);
    const rocks = Array.from({ length: 11 }, (_, i) => {
      const a = i * 2.4;
      const r = i < 1 ? 0 : 0.36;
      return paint(new THREE.DodecahedronGeometry(0.25 + rng() * 0.1).rotateY(rng() * 6).translate(Math.sin(a) * r, -0.9 + (i % 3) * 0.28, Math.cos(a) * r), [0x8c8780, 0x76716b, 0x9b958c][i % 3]);
    });
    // The net: rings round them, and cords up to the knot.
    const cords = Array.from({ length: 6 }, (_, i) => paint(new THREE.CylinderGeometry(0.025, 0.025, 0.62, 4).rotateZ(-0.95).translate(0.3, -0.18, 0).rotateY((i * Math.PI) / 3), 0xc9a86a));
    const rings = [[-0.42, 0.6], [-0.72, 0.68], [-1, 0.56]].map(([y, r]) => paint(new THREE.TorusGeometry(r, 0.03, 4, 12).rotateX(Math.PI / 2).translate(0, y, 0), 0xc9a86a));
    return merged([...rocks, ...cords, ...rings]);
  },
  bell: () =>
    merged([
      paint(new THREE.LatheGeometry([[0, 0], [0.18, -0.02], [0.27, -0.16], [0.31, -0.48], [0.42, -0.72], [0.47, -0.82], [0.41, -0.82], [0.26, -0.5], [0, -0.3]].map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 12), 0xd9a441),
      paint(new THREE.SphereGeometry(0.1, 6, 5).translate(0, -0.86, 0), 0x5b4322),
    ]),
};

interface Hung {
  h: Hanging;
  group: THREE.Group;
  swing: THREE.Group;
  thing: THREE.Mesh;
  /** How high the rope is tied (m), and how long it is. */
  top: number;
  drop: number;
  rope: THREE.Mesh;
  fire: THREE.Mesh | null;
  /** How hard it swings, and since when it falls (s; −1: it hangs). */
  sway: number;
  falls: number;
}

/** The posts and what hangs on them, as the hero's side or the tablet says they are. */
export class Hangings {
  readonly all: Hung[];
  /** The lamp's flame at `i` went out. */
  out: (i: number) => void = () => {};

  constructor(list: readonly Hanging[], flame: number) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, side: THREE.DoubleSide });
    const lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(flame).lerp(new THREE.Color(0xfff2c8), 0.55) });
    const cord = new THREE.MeshStandardMaterial({ color: 0xc9a86a, roughness: 1 });
    const post = list.some((h) => !h.tree) ? postGeometry() : null;
    const shapes = new Map<Hanging['kind'], THREE.BufferGeometry>();
    const rope = new THREE.CylinderGeometry(0.035, 0.035, 1, 5).translate(0, -0.5, 0);
    const core = new THREE.SphereGeometry(0.22, 8, 6).translate(0, -0.55, 0);
    this.all = list.map((h) => {
      const group = solid(new THREE.Group());
      group.position.set(h.x, 0, h.z);
      group.rotation.y = h.yaw;
      const swing = new THREE.Group();
      const top = h.tree ? CROWN : BEAM;
      const drop = top - BEAM + DROP;
      swing.position.y = top;
      if (!shapes.has(h.kind)) shapes.set(h.kind, SHAPES[h.kind]());
      const thing = new THREE.Mesh(shapes.get(h.kind), mat);
      thing.position.y = -drop;
      const line = new THREE.Mesh(rope, cord);
      line.scale.y = drop;
      swing.add(line, thing);
      const fire = h.kind === 'lamp' ? new THREE.Mesh(core, lit) : null;
      if (fire) thing.add(fire);
      // (In a tree the rope goes up into the leaves: the boughs are the tree's own, and fade with it.)
      if (!h.tree) group.add(new THREE.Mesh(post!, mat));
      group.add(swing);
      group.traverse((o) => (o.castShadow = o.receiveShadow = o !== fire));
      return { h, group, swing, thing, top, drop, rope: line, fire, sway: 0, falls: -1 };
    });
  }

  /** Struck: a bell swings, anything else comes down. */
  strike(i: number): void {
    const one = this.all[i];
    if (!one || one.falls >= 0) return;
    if (one.h.kind === 'bell') one.sway = 1;
    else one.falls = 0;
  }

  /** Those that are down already (bits), for a tablet that joins later. */
  showFallen(bits: number): void {
    this.all.forEach((one, i) => {
      if (bits & (1 << i) && one.falls < 0) one.falls = FALL;
    });
  }

  update(time: number, dt: number): void {
    this.all.forEach((one, i) => {
      if (!one.group.visible && one.falls < 0) return;
      one.sway = Math.max(0, one.sway - dt / 3);
      one.swing.rotation.x = (Math.sin(time * 1.3 + i * 2) * 0.035 * BEAM) / one.top + Math.sin(time * 7) * 0.55 * one.sway * one.sway;
      if (one.falls < 0 || one.rope.scale.y === 0.35) return;
      // Cut: the end of the rope is left, and it drops, faster and faster.
      one.falls += dt;
      const k = Math.min(1, one.falls / FALL);
      const from = -one.drop;
      one.thing.position.y = from + (-one.top + 0.55 - from) * k * k;
      if (k < 1) return;
      one.rope.scale.y = 0.35;
      one.thing.position.y = -one.top + (one.h.kind === 'lamp' ? 0.34 : 0.46);
      one.thing.rotation.set(one.h.kind === 'lamp' ? 1.35 : 0, i, 0);
      one.thing.scale.set(one.h.kind === 'lamp' ? 1 : 1.5, one.h.kind === 'lamp' ? 0.6 : 0.42, one.h.kind === 'lamp' ? 1 : 1.5);
      if (one.fire) one.fire.visible = false;
      this.out(i);
    });
  }
}
