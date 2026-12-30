import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { creatureMaterial, monsterOutline } from '../player/toon';

/**
 * Sculpting monsters in code: soft limbs, balls and spikes, each painted and hung on a bone. All the
 * shapes of one bone become a single mesh (colours in its vertices) with one outline, so a whole
 * monster is a handful of meshes. Everything is in the model's own space: metres, feet on y = 0, facing +Z.
 */

export type V = readonly [number, number, number];
/** A colour, or one chosen per face from where it is and which way it looks (crisp edges, like cut paper). */
export type Paint = number | ((p: THREE.Vector3, n: THREE.Vector3) => number);
/** A point of a limb: where, and its radius across and (if different) the other way. */
export type LimbPoint = readonly [x: number, y: number, z: number, r: number, r2?: number];

export interface Bone {
  name: string;
  parent: string | null;
  at: THREE.Vector3;
  paint: THREE.BufferGeometry | null;
  ink: THREE.BufferGeometry | null;
}

/**
 * The bosses are hewn, not modelled in clay: while one is made, limbs get few flat sides and straight runs, balls become
 * bevelled blocks, and every facet stays sharp.
 */
let hewn = false;
export function hew(make: () => Sculpt): Sculpt {
  const before = hewn;
  hewn = true;
  try {
    return make();
  } finally {
    hewn = before;
  }
}
/** Shapes that must stay round (eyes, lights) even on a boss. */
export function smooth<A>(make: () => A): A {
  const before = hewn;
  hewn = false;
  try {
    return make();
  } finally {
    hewn = before;
  }
}
/** Round a bevelled square: its eight corners, long sides facing front, back and out. */
const BEVEL = [0.52, 1.05, 2.09, 2.62, 3.66, 4.19, 5.24, 5.76];
/** Each facet of a boss in one of four tones, by where it looks: top, sides, turned away, under. */
const tone = (n: THREE.Vector3): number => {
  const k = n.y * 0.8 + n.z * 0.3 + n.x * 0.35;
  return k > 0.62 ? 1.22 : k > 0.12 ? 1 : k > -0.4 ? 0.8 : 0.62;
};

const vec = (v: V) => new THREE.Vector3(v[0], v[1], v[2]);

/** A smooth limb through points, rounded at both ends. The first radius is across (x for upright or forward limbs). */
export function limb(points: readonly LimbPoint[], { radial = 10, steps = 2, round = 1 }: { radial?: number; steps?: number; round?: number } = {}): THREE.BufferGeometry {
  const key = points.map(([x, y, z, r, r2]) => [x, y, z, r, r2 ?? r]);
  if (hewn) {
    radial = radial >= 9 ? 8 : radial >= 7 ? 6 : Math.min(radial, 5);
    steps = radial === 8 ? Math.min(steps, 2) : 1;
    round = Math.min(round, 0.4);
  }
  const n = key.length - 1;
  const sample = (u: number): number[] => {
    const i = Math.min(n - 1, Math.max(0, Math.floor(u)));
    const t = u - i;
    const [a, b, c, d] = [key[Math.max(0, i - 1)], key[i], key[i + 1], key[Math.min(n, i + 2)]];
    if (hewn) return b.map((v, k) => v + (c[k] - v) * t); // straight from point to point
    return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t));
  };
  const span = new THREE.Vector3(key[n][0] - key[0][0], key[n][1] - key[0][1], key[n][2] - key[0][2]);
  const ref = Math.abs(span.y) > Math.hypot(span.x, span.z) ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const rings: { c: THREE.Vector3; t: THREE.Vector3; r: number; r2: number }[] = [];
  const total = n * steps;
  for (let i = 0; i <= total; i++) {
    const u = i / steps;
    const s = sample(u);
    const [p, q] = [sample(Math.max(0, u - 0.05)), sample(Math.min(n, u + 0.05))];
    rings.push({ c: new THREE.Vector3(s[0], s[1], s[2]), t: new THREE.Vector3(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize(), r: Math.max(0.003, s[3]), r2: Math.max(0.003, s[4]) });
  }
  // Rounded ends.
  const cap = (ring: (typeof rings)[number], way: number) =>
    [0.55, 1].map((k) => {
      const w = Math.max(0.02, Math.cos((k * Math.PI) / 2));
      return { c: ring.c.clone().addScaledVector(ring.t, way * Math.sin((k * Math.PI) / 2) * Math.min(ring.r, ring.r2) * round), t: ring.t, r: ring.r * w, r2: ring.r2 * w };
    });
  const all = [...cap(rings[0], -1).reverse(), ...rings, ...cap(rings[rings.length - 1], 1)];
  const pos: number[] = [];
  const idx: number[] = [];
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  for (const ring of all) {
    side.crossVectors(ref, ring.t);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    up.crossVectors(ring.t, side);
    for (let j = 0; j < radial; j++) {
      const a = hewn && radial === 8 ? BEVEL[j] : ((j + 0.5) / radial) * Math.PI * 2;
      const out = hewn ? 1.08 : 1;
      const [x, y] = [Math.cos(a) * ring.r * out, Math.sin(a) * ring.r2 * out];
      pos.push(ring.c.x + side.x * x + up.x * y, ring.c.y + side.y * x + up.y * y, ring.c.z + side.z * x + up.z * y);
    }
  }
  for (let i = 0; i < all.length - 1; i++)
    for (let j = 0; j < radial; j++) {
      const [a, b] = [i * radial + j, i * radial + ((j + 1) % radial)];
      idx.push(a, b, a + radial, b, b + radial, a + radial);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.userData.quads = true;
  return geo;
}

/** A ball as a boss has it: a block with its edges and corners cut off. */
function boulder(detail: number): THREE.BufferGeometry {
  const rings = detail >= 7 ? [[-0.95, 0.66], [-0.58, 1.04], [0.5, 1.04], [0.95, 0.68]] : [[-0.96, 0.4], [-0.1, 1.04], [0.96, 0.4]];
  const angles = detail >= 7 ? BEVEL : [0.52, 1.57, 2.62, 3.67, 4.71, 5.76];
  const n = angles.length;
  const pos = rings.flatMap(([y, r]) => angles.flatMap((a) => [Math.sin(a) * r, y, Math.cos(a) * r]));
  const idx: number[] = [];
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < n; j++) {
      const [a, b] = [i * n + j, i * n + ((j + 1) % n)];
      idx.push(a, b, b + n, a, b + n, a + n);
    }
  const top = (rings.length - 1) * n;
  for (let j = 1; j < n - 1; j++) idx.push(0, j + 1, j, top, top + j, top + j + 1);
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  return geo;
}

export function ball(at: V, r: number | V, turn: V = [0, 0, 0], detail = 12): THREE.BufferGeometry {
  const s = typeof r === 'number' ? [r, r, r] : r;
  return (hewn ? boulder(detail) : new THREE.SphereGeometry(1, detail, Math.round(detail * 0.7))).applyMatrix4(
    new THREE.Matrix4().compose(vec(at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(s[0], s[1], s[2])),
  );
}

/** A pointed horn, tuft or thorn from `a` to `b`, its middle pushed by `bend`; `flat` thins it one way. */
export function spike(a: V, b: V, r: number, bend: V = [0, 0, 0], flat = 1, radial = 5): THREE.BufferGeometry {
  const m = (k: number) => (a[k] + b[k]) / 2 + bend[k];
  return limb([[a[0], a[1], a[2], r, r * flat], [m(0), m(1), m(2), r * 0.62, r * 0.62 * flat], [b[0], b[1], b[2], 0.005]], { radial, steps: radial > 3 ? 2 : 1, round: 0.4 }); // (three-sided: the little ones)
}

/** A drum or cone from `a` to `b` with hard edges (pipes, barrels, handles). */
export function drum(a: V, b: V, r1: number, r2 = r1, sides = 10): THREE.BufferGeometry {
  const [A, B] = [vec(a), vec(b)];
  const geo = new THREE.CylinderGeometry(r2, r1, A.distanceTo(B), sides);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  return geo.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
}

export function block(at: V, size: V, turn: V = [0, 0, 0]): THREE.BufferGeometry {
  return new THREE.BoxGeometry(...size).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(vec(at)));
}

/** A ring round the y axis (before `turn`), squashed front to back by `squash`. */
export function hoop(at: V, r: number, thick: number, { turn = [0, 0, 0], squash = 1 }: { turn?: V; squash?: number } = {}): THREE.BufferGeometry {
  return new THREE.TorusGeometry(r, thick, hewn ? 4 : 5, hewn ? 9 : 14)
    .rotateX(Math.PI / 2)
    .scale(1, 1, squash)
    .applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(vec(at)));
}

/** Hanging cloth round the y axis: from radius `r1` at `y1` to `r2` at `y2`, the hem cut into `points` rags `jag` deep. */
export function skirt(y1: number, r1: number, y2: number, r2: number, points: number, jag: number, { squash = 0.8, x = 0, z = 0 }: { squash?: number; x?: number; z?: number } = {}): THREE.BufferGeometry {
  const n = points * 2;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2;
      const r = r1 + (r2 - r1) * Math.sqrt(i / 2) * (i === 2 && j % 2 ? 0.97 : 1);
      pos.push(x + Math.sin(a) * r, y1 + ((y2 - y1) * i) / 2 + (i === 2 && j % 2 ? jag : 0), z + Math.cos(a) * r * squash);
    }
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < n; j++) {
      const [a, b] = [i * n + j, i * n + ((j + 1) % n)];
      idx.push(a, a + n, b, b, a + n, b + n);
    }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.userData.quads = true;
  return geo;
}

/** A crystal standing on `a`, its point at `b`: six facets. */
export function crystal(a: V, b: V, r: number): THREE.BufferGeometry {
  const [A, B] = [vec(a), vec(b)];
  const h = A.distanceTo(B);
  const geo = new THREE.LatheGeometry([new THREE.Vector2(r * 0.7, 0), new THREE.Vector2(r, h * 0.58), new THREE.Vector2(0.004, h)], 6);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  return geo.translate(A.x, A.y, A.z);
}

/** Where a ray from outside, looking back along `dir` at `through`, first meets the shape. */
export function surface(geo: THREE.BufferGeometry, through: V, dir: V): THREE.Vector3 {
  const d = vec(dir).normalize();
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const hit = new THREE.Raycaster(vec(through).addScaledVector(d, 10), d.clone().negate()).intersectObject(mesh)[0];
  return hit ? hit.point : vec(through);
}

/** A flat marking (points in the z–y plane, seen from the side) laid onto the +x or −x flank of a shape. */
export function marking(points: readonly (readonly [number, number])[], onto: THREE.BufferGeometry, side: number, lift = 0.014): THREE.BufferGeometry {
  let geo: THREE.BufferGeometry = new THREE.ShapeGeometry(new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)))).toNonIndexed();
  // Split the triangles, so the marking bends with the body.
  for (let pass = 0; pass < 2; pass++) {
    const p = geo.getAttribute('position');
    const out: number[] = [];
    const v = (i: number) => new THREE.Vector3().fromBufferAttribute(p, i);
    for (let i = 0; i < p.count; i += 3) {
      const [a, b, c] = [v(i), v(i + 1), v(i + 2)];
      const [ab, bc, ca] = [a.clone().lerp(b, 0.5), b.clone().lerp(c, 0.5), c.clone().lerp(a, 0.5)];
      for (const t of [a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca]) out.push(t.x, t.y, t.z);
    }
    geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  }
  const p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [z, y] = [p.getX(i), p.getY(i)];
    const at = surface(onto, [0, y, z], [side, 0, 0]);
    p.setXYZ(i, at.x + side * lift, y, z);
  }
  if (side > 0) {
    // Mirrored: turn the faces back outward.
    for (let i = 0; i < p.count; i += 3) {
      const [bx, by, bz, cx, cy, cz] = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1), p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)];
      p.setXYZ(i + 1, cx, cy, cz);
      p.setXYZ(i + 2, bx, by, bz);
    }
  }
  return geo;
}

/** Space lying on a shape where `through` + `dir` meets it: x right, y up, z out. */
function facing(onto: THREE.BufferGeometry, through: V, dir: V): THREE.Matrix4 {
  const n = vec(dir).normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(n);
  if (right.lengthSq() < 1e-4) right.set(1, 0, 0);
  right.normalize();
  return new THREE.Matrix4().makeBasis(right, n.clone().cross(right), n).setPosition(surface(onto, through, dir));
}

export class Sculpt {
  private readonly bones = new Map<string, { parent: string | null; at: THREE.Vector3; paint: THREE.BufferGeometry[]; ink: THREE.BufferGeometry[] }>();

  constructor() {
    this.bones.set('body', { parent: null, at: new THREE.Vector3(), paint: [], ink: [] });
  }

  /** A new joint at `at` (model space). */
  bone(name: string, at: V, parent = 'body'): this {
    this.bones.set(name, { parent, at: vec(at), paint: [], ink: [] });
    return this;
  }

  /** Hangs a shape on a bone. `ink: false` for small details; `flat` keeps the facets. */
  put(bone: string, geo: THREE.BufferGeometry, paint: Paint, { ink = true, flat = hewn }: { ink?: boolean; flat?: boolean } = {}): this {
    const quads = !!geo.userData.quads;
    const bare = geo.clone();
    bare.deleteAttribute('uv');
    bare.deleteAttribute('normal');
    const soft = mergeVertices(bare, 1e-4);
    soft.computeVertexNormals();
    const g = soft.toNonIndexed();
    if (flat) g.computeVertexNormals();
    const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
    const colors = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    const [mid, look, v] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const step = quads ? 6 : 3;
    for (let i = 0; i < p.count; i += step) {
      if (typeof paint === 'number' && !(hewn && flat)) c.set(paint);
      else {
        mid.set(0, 0, 0);
        look.set(0, 0, 0);
        for (let k = i; k < i + step; k++) {
          mid.add(v.fromBufferAttribute(p, k));
          look.add(v.fromBufferAttribute(n, k));
        }
        c.set(typeof paint === 'number' ? paint : paint(mid.divideScalar(step), look.normalize()));
        if (hewn && flat && !bone.endsWith('glow')) c.multiplyScalar(tone(look.normalize()));
      }
      for (let k = i; k < i + step; k++) c.toArray(colors, k * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const b = this.bones.get(bone)!;
    b.paint.push(g);
    if (ink) b.ink.push(soft);
    return this;
  }

  both(fn: (side: 1 | -1) => void): this {
    fn(-1);
    fn(1);
    return this;
  }

  /** An angry cartoon eye on `head`, looking along `dir` from `through`; the lid slants down to the nose, and is lifted by `wide` (friendly, wide awake). */
  eye(bone: string, head: THREE.BufferGeometry, side: number, through: V, dir: V, r: number, { white = 0xfffdf2, lid = 0x222222, slant = 0.5, tall = 1, wide = 0 }: { white?: number; lid?: number; slant?: number; tall?: number; wide?: number } = {}): this {
    const sides = hewn ? 8 : 12;
    return smooth(() => this.roundEye(bone, head, side, through, dir, r, { white, lid, slant, tall, wide }, sides));
  }
  private roundEye(bone: string, head: THREE.BufferGeometry, side: number, through: V, dir: V, r: number, { white, lid, slant, tall, wide }: { white: number; lid: number; slant: number; tall: number; wide: number }, sides: number): this {
    const basis = facing(head, through, dir);
    const lay = (g: THREE.BufferGeometry, color: number) => this.put(bone, g.applyMatrix4(basis), color, { ink: false });
    lay(ball([0, 0, 0], [r * 1.16, r * 1.14 * tall, r * 0.34], [0, 0, 0], sides), 0x15110f);
    lay(ball([0, 0, r * 0.06], [r, r * 0.98 * tall, r * 0.4], [0, 0, 0], sides), white);
    lay(ball([-side * r * 0.24, -r * 0.1, r * 0.3], [r * 0.46, r * 0.56 * tall, r * 0.24], [0, 0, 0], sides - 2), 0x0d0b0d);
    lay(ball([-side * r * 0.24 + r * 0.16, r * 0.1, r * 0.52], r * 0.11, [0, 0, 0], 6), 0xffffff);
    const cap = new THREE.SphereGeometry(1, sides, sides > 8 ? 5 : 3, 0, Math.PI * 2, 0, Math.PI * 0.44).applyMatrix4(
      new THREE.Matrix4().compose(new THREE.Vector3(0, r * (wide - 0.02), -r * wide * 0.3), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), side * slant), new THREE.Vector3(r * 1.26, r * 1.24 * tall, r * 0.74)),
    );
    return lay(cap, lid);
  }

  /** A flat patch of colour lying on a shape: `size` is its half-width and half-height, `turn` spins it. */
  patch(bone: string, onto: THREE.BufferGeometry, through: V, dir: V, size: readonly [number, number], color: number, { turn = 0, lift = 0.25, sides = 12, ink = false }: { turn?: number; lift?: number; sides?: number; ink?: boolean } = {}): this {
    return this.put(bone, ball([0, 0, 0], [size[0], size[1], Math.min(size[0], size[1]) * lift], [0, 0, turn], sides).applyMatrix4(facing(onto, through, dir)), color, { ink });
  }

  build(): Bone[] {
    return [...this.bones].map(([name, b]) => {
      const move = (list: THREE.BufferGeometry[]) => (list.length ? mergeGeometries(list).translate(-b.at.x, -b.at.y, -b.at.z) : null);
      return { name, parent: b.parent, at: b.at, paint: move(b.paint), ink: move(b.ink) };
    });
  }
}

/** On a tablet a monster's shadow is made by its biggest parts only (this many). */
const SHADOW_PARTS = 3;
let plain = false;
export function plainShadows(on: boolean): void {
  plain = on;
}

/** Puts a sculpted monster together under `root` (sharing its shapes) and returns its joints and its own material. */
export function assemble(model: readonly Bone[], root: THREE.Object3D): { joints: Map<string, THREE.Group>; material: THREE.MeshToonMaterial } {
  const material = creatureMaterial();
  const [skins, lines]: THREE.Mesh[][] = [[], []];
  const casts = plain ? new Set([...model].sort((a, b) => (b.paint?.getAttribute('position').count ?? 0) - (a.paint?.getAttribute('position').count ?? 0)).slice(0, SHADOW_PARTS)) : null;
  Object.assign(material.userData, { skins, lines });
  const joints = new Map<string, THREE.Group>();
  const at = new Map(model.map((b) => [b.name, b.at]));
  for (const b of model) {
    const joint = new THREE.Group();
    joint.position.copy(b.at);
    if (b.parent) joint.position.sub(at.get(b.parent)!);
    (b.parent ? joints.get(b.parent)! : root).add(joint);
    joints.set(b.name, joint);
    if (b.paint) {
      const mesh = new THREE.Mesh(b.paint, material);
      mesh.castShadow = !casts || casts.has(b);
      if (mesh.castShadow) skins.push(mesh);
      joint.add(mesh);
    }
    if (b.ink) {
      const hull = new THREE.Mesh(b.ink, monsterOutline());
      hull.userData.outline = true;
      hull.raycast = () => {};
      lines.push(hull);
      joint.add(hull);
    }
  }
  return { joints, material };
}

const WHITE = new THREE.Color(0xffffff);
const CALM_TINT = new THREE.Color(0xf0a8ff);
const STUN_TINT = new THREE.Color(0xb0d4ff);
const FLASH = new THREE.Color(0xff3a26);
const POP = new THREE.Color(0xfff1dc);

/** From here on in a death (of 1), the body crumbles away. */
const CRUMBLES = 0.62;

/** How far through its death it is (0 … 1): it lies there a moment, then crumbles away. `faded`: a ghost, half there. */
export function crumble(m: THREE.Material, death: number, faded = 0): void {
  const { gone, skins, lines } = m.userData as { gone: { value: number }; skins: THREE.Mesh[]; lines: THREE.Mesh[] };
  const k = Math.max(faded, (death - CRUMBLES) / (1 - CRUMBLES));
  if (k === gone.value) return;
  gone.value = k;
  // (All monsters share one outline, which can't crumble; and shadows don't either.)
  for (const l of lines) l.visible = k === 0;
  for (const s of skins) s.castShadow = k < 0.5;
}

/** A sculpted monster's hit flash, and its tint while stunned or calmed. */
export function moodTint(m: THREE.MeshToonMaterial, stunned: boolean, calm: boolean, flash: number, glow: THREE.Color | null = null, stone = false): void {
  if (stone) {
    // Grey all over: hardly any of its own colours left.
    m.color.setHex(0x4e4b46);
    m.emissive.setHex(flash > 0.5 ? 0xffffff : 0x8d877c);
    m.emissiveIntensity = 0.55;
    return;
  }
  const tint = stunned ? STUN_TINT : calm ? CALM_TINT : null;
  m.color.copy(WHITE);
  if (tint) m.color.lerp(tint, 0.5);
  if (flash > 0) {
    // A blink of white, then a blush that fades.
    m.emissive.copy(flash > 0.75 ? POP : FLASH);
    m.emissiveIntensity = flash > 0.75 ? 0.55 : flash * 0.7;
  } else {
    m.emissive.copy(tint ?? glow ?? WHITE);
    m.emissiveIntensity = tint ? 0.22 : glow ? 1 : 0;
  }
}
