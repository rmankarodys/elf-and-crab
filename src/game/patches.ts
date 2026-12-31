/**
 * Burning ground and poison, as living patches: low flames and sparks on scorched earth; bubbles and small puffs on a
 * green puddle. Made to be cheap: two draw calls a patch (the ground, and everything on it in one shape), and all the
 * motion is in the vertex shader. Nothing on it is see-through but the ground, so many on top of each other cost little.
 * What it means stays as it was: the bright rim is where it hurts (radius `r`), and nothing here decides anything.
 */
import * as THREE from 'three';

export type PatchKind = 'fire' | 'poison';
/** What a piece does (`aAt.w`). */
const [FLAME, SPARK, BUBBLE, PUFF] = [0, 1, 2, 3];
const FIRE_RAMP: [number, number][] = [[0, 0xffee8a], [0.3, 0xffc02a], [0.6, 0xff8412], [0.85, 0xf04a0a], [1, 0xb82408]];
const LOOK = {
  fire: { inner: 0x24100a, disc: 0x7a2008, rim: 0xff7a2a, edge: 0xffc65c },
  poison: { inner: 0x4f8f1c, disc: 0x2f5a12, rim: 0x8fd83e, edge: 0xe2ff96 },
} as const;

const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** The ground: a disc that bends with the land, and its rim (0.93 … 1.05 of `r`, as before). */
function groundOf(kind: PatchKind, r: number): THREE.BufferGeometry {
  const { inner, disc, rim, edge } = LOOK[kind];
  const rings: [number, number, number][] = [[0.001, inner, 0.85], [0.25, inner, 0.85], [0.5, kind === 'fire' ? 0x3a1409 : 0x3d7416, 0.85], [0.72, disc, 0.82], [0.93, disc, 0.82], [0.93, rim, 0.95], [1.0, rim, 0.95], [1.0, edge, 1], [1.05, edge, 0.9]];
  const n = 40;
  const [pos, col, index]: number[][] = [[], [], []];
  const c = new THREE.Color();
  rings.forEach(([k, color, alpha], j) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      // (Blotches inside; the rim is a true circle.)
      const out = j > 0 && j < 4 ? k * (1 + 0.1 * Math.sin(a * 3 + j * 2) + 0.06 * Math.sin(a * 7 + j)) : k;
      pos.push(Math.cos(a) * out * r, 0, Math.sin(a) * out * r);
      c.set(color);
      col.push(c.r, c.g, c.b, alpha);
      if (j && j !== 5 && j !== 7) index.push((j - 1) * n + i, (j - 1) * n + ((i + 1) % n), j * n + i, j * n + i, (j - 1) * n + ((i + 1) % n), j * n + ((i + 1) % n));
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  g.setIndex(index);
  return g;
}

/** Everything that stands on it, as one shape. Bigger patches get more flames, not bigger ones. */
function lifeOf(kind: PatchKind, r: number): THREE.BufferGeometry {
  const rnd = random(Math.round(r * 100) + (kind === 'fire' ? 1 : 2));
  const [pos, col, at, up, index]: number[][] = [[], [], [], [], []];
  const c = new THREE.Color();
  const piece = (x: number, z: number, what: number, tall: number, make: (v: (px: number, py: number, pz: number, h: number, color: THREE.Color) => number, tri: (a: number, b: number, d: number) => void) => void) => {
    const seed = rnd();
    make((px, py, pz, h, color) => {
      pos.push(px, py, pz);
      col.push(color.r, color.g, color.b);
      at.push(x, z, seed, what);
      up.push(h, tall);
      return pos.length / 3 - 1;
    }, (a, b, d) => index.push(a, b, d));
  };
  const ramp = (h: number) => {
    const i = Math.max(1, FIRE_RAMP.findIndex(([k]) => k >= h));
    const [[a, p], [b, q]] = [FIRE_RAMP[i - 1], FIRE_RAMP[i]];
    return c.set(p).lerp(new THREE.Color(q), (h - a) / (b - a));
  };
  const flame = (x: number, z: number, wide: number, tall: number) =>
    piece(x, z, FLAME, wide, (v, tri) => {
      const [sides, turn] = [5, rnd() * 6];
      const rows = [[0, 0.62], [0.24, 1], [0.52, 0.66], [0.78, 0.28]].map(([h, w]) =>
        Array.from({ length: sides }, (_, i) => v(Math.cos(turn + (i / sides) * Math.PI * 2) * wide * w, h * tall, Math.sin(turn + (i / sides) * Math.PI * 2) * wide * w, h, ramp(h))));
      const tip = v(0, tall, 0, 1, ramp(1));
      rows.forEach((row, j) => row.forEach((p, i) => {
        const [q, next] = [row[(i + 1) % sides], rows[j + 1]];
        if (next) {
          tri(p, next[i], q);
          tri(q, next[i], next[(i + 1) % sides]);
        } else tri(p, tip, q);
      }));
    });
  /** A ball (or, `half`, a dome) of `size`, darker below. */
  const ball = (x: number, z: number, what: number, size: number, light: number, dark: number, half: boolean, sides = 6) =>
    piece(x, z, what, size, (v, tri) => {
      const rows = (half ? [0, 0.38, 0.75] : [-0.7, 0, 0.7]).map((h) => Array.from({ length: sides }, (_, i) => {
        const [a, w] = [(i / sides) * Math.PI * 2, Math.sqrt(1 - h * h) * size];
        return v(Math.cos(a) * w, h * size, Math.sin(a) * w, 0, c.set(dark).lerp(new THREE.Color(light), (h + 0.7) / 1.4));
      }));
      const top = v(0, size, 0, 0, c.set(light));
      const low = half ? -1 : v(0, -size, 0, 0, c.set(dark));
      rows.forEach((row, j) => row.forEach((p, i) => {
        const [q, next] = [row[(i + 1) % sides], rows[j + 1]];
        if (next) {
          tri(p, next[i], q);
          tri(q, next[i], next[(i + 1) % sides]);
        } else tri(p, top, q);
        if (!j && low >= 0) tri(low, p, q);
      }));
    });
  const spot = (out: number, a: number): [number, number] => [Math.cos(a) * out, Math.sin(a) * out];
  /** `n` spots spread over the inside, as sunflower seeds are. */
  const inside = (n: number, far: number, fn: (x: number, z: number, i: number) => void) => {
    for (let i = 0; i < n; i++) fn(...spot(Math.sqrt((i + 0.5) / n) * r * far, i * 2.39996 + rnd() * 0.5), i);
  };
  const area = Math.PI * r * r;
  if (kind === 'fire') {
    const n = Math.round((Math.PI * 2 * r * 0.86) / 0.46);
    // (It burns high in some places and low in others, not evenly like candles on a cake.)
    const [lobes, turn, more] = [Math.max(3, Math.round(r * 2)), rnd() * 6, r > 3 ? 1.2 : 1];
    for (let i = 0; i < n; i++) {
      const a = ((i + rnd() * 0.7) / n) * Math.PI * 2;
      const high = (0.62 + 0.3 * Math.sin(a * lobes + turn) + 0.2 * Math.sin(a * (lobes * 2 + 1) - turn) + rnd() * 0.3) * more;
      flame(...spot(r * 0.88 - rnd() * 0.05 * r, a), 0.1 + 0.075 * high + rnd() * 0.03, 0.24 + 0.42 * high);
    }
    inside(Math.round(Math.min(44, area * 0.9)), 0.7, (x, z, i) => flame(x + (rnd() - 0.5) * 0.4, z + (rnd() - 0.5) * 0.4, (0.09 + rnd() * 0.05) * (i % 5 ? 1 : 1.5), (0.2 + rnd() * 0.2) * (i % 5 ? 1 : 1.7)));
    inside(Math.round(Math.min(26, 4 + area * 0.7)), 0.9, (x, z) => ball(x, z, SPARK, 0.022 + rnd() * 0.018, 0xffd65a, 0xff9a2a, false, 3));
  } else {
    inside(Math.round(Math.min(30, area * 0.8)), 0.8, (x, z, i) => ball(x + (rnd() - 0.5) * 0.3, z + (rnd() - 0.5) * 0.3, BUBBLE, i % 3 ? 0.09 + rnd() * 0.06 : 0.2 + rnd() * 0.08, 0xc4f56a, 0x3c7a14, true, 8));
    inside(Math.round(Math.min(18, area * 0.55)), 0.72, (x, z) => ball(x, z, PUFF, 0.15 + rnd() * 0.11, 0xa6dc58, 0x47801f, false, 8));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('aAt', new THREE.Float32BufferAttribute(at, 4));
  g.setAttribute('aUp', new THREE.Float32BufferAttribute(up, 2));
  g.setIndex(index);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.7, 0), Math.hypot(r * 1.05, 1.2));
  return g;
}

/** uLife: the time (s); how much of it is there (0 … 1); how much higher it burns just after it's lit. */
const HEAD = 'attribute vec4 aAt;\nattribute vec2 aUp;\nuniform vec3 uLife;\n';
const MOVE = `
{
  float t = uLife.x, seed = aAt.z, h = aUp.x;
  float s = clamp(uLife.y * 1.6 - seed * 0.6, 0.0, 1.0);
  vec3 p = transformed;
  if (aAt.w < 0.5) {
    p.xz *= 0.45 + 0.55 * s;
    p.y *= s * uLife.z * (1.0 + 0.2 * sin(t * 12.0 + seed * 50.0) + 0.1 * sin(t * 19.0 + seed * 90.0));
    float wave = h * 5.5 - t * 9.0 + seed * 40.0, far = pow(h, 1.4) * aUp.y * 0.9;
    p.x += far * sin(wave); p.z += far * 0.6 * cos(wave + 0.7);
  } else if (aAt.w < 1.5) {
    float k = fract(t * 0.6 + seed);
    p = p * sin(k * 3.14159) * s + vec3(sin(k * 7.0 + seed * 40.0) * 0.16, 0.2 + k * 1.4, cos(k * 6.0 + seed * 40.0) * 0.16);
  } else if (aAt.w < 2.5) {
    float k = fract(t * (0.5 + 0.5 * seed) + seed * 7.0), pop = clamp((k - 0.86) / 0.14, 0.0, 1.0);
    float size = sqrt(min(1.0, k / 0.86)) * s;
    p.xz *= size * (1.0 + 0.7 * pop); p.y *= size * (1.0 - pop);
  } else {
    float k = fract(t * 0.36 + seed);
    p = p * sin(k * 3.14159) * s + vec3(sin(t * 0.9 + seed * 40.0) * 0.12, 0.08 + k * 0.62, cos(t * 0.8 + seed * 30.0) * 0.12);
  }
  transformed = p + vec3(aAt.x, 0.0, aAt.y);
}`;

function lively(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const life = (m.userData.life = { value: new THREE.Vector3() });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uLife = life;
    // (On the land (hills.ts) each piece stands on one floor, the one under its own spot: a flame at a ledge isn't torn in two.)
    const stands = THREE.ShaderChunk.project_vertex.replace('rootOf = vec4(0.0);', 'rootOf = vec4((modelMatrix * vec4(aAt.x, 0.0, aAt.y, 1.0)).xyz, 1.0);');
    shader.vertexShader = HEAD + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>${MOVE}`).replace('#include <project_vertex>', stands);
  };
  m.customProgramCacheKey = () => 'living patch';
  return m;
}

/** Shapes are made for sizes this far apart (m), and stretched the rest of the way. */
const rounded = (r: number) => Math.max(0.5, Math.round(r * 10) / 10);
const [RISE, DIE] = [0.3, 0.5]; // (s)
const shapes = new Map<string, { ground: THREE.BufferGeometry; life: THREE.BufferGeometry }>();
export function shapesOf(kind: PatchKind, r: number): { ground: THREE.BufferGeometry; life: THREE.BufferGeometry } {
  const near = rounded(r);
  const key = `${kind} ${near}`;
  if (!shapes.has(key)) shapes.set(key, { ground: groundOf(kind, near), life: lifeOf(kind, near) });
  return shapes.get(key)!;
}
/** What the shader is told, `age` s after it was lit, `left` s before it's out. */
export const lifeAt = (kind: PatchKind, age: number, left: number, out: THREE.Vector3, clock = age): THREE.Vector3 =>
  out.set(clock, Math.max(0, Math.min(1, age / RISE, left / DIE)), kind === 'fire' ? 1 + 0.55 * Math.exp(-age * 5) : 1);

/** One patch. Give it back its place, radius and time every frame, as `SpringPools.sync` does with its own. */
export class LivingPatch {
  readonly group = new THREE.Group();
  readonly kind: PatchKind;
  private readonly ground: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly life: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  constructor(kind: PatchKind) {
    this.kind = kind;
    this.ground = new THREE.Mesh(undefined, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
    this.life = new THREE.Mesh(undefined, lively());
    this.ground.renderOrder = -1; // (first of the see-through things: never over the warning of an attack)
    this.group.add(this.ground, this.life);
  }

  /** Drawn, but nothing to be seen: for the shaders to be ready. */
  hide(): void {
    this.show(0, 0, 1, 0, 0, 0);
    this.group.scale.setScalar(0);
  }

  /** Whether it's drawn wherever one looks. */
  set always(on: boolean) {
    this.ground.frustumCulled = this.life.frustumCulled = !on;
  }

  show(x: number, z: number, r: number, age: number, left: number, time: number): void {
    const s = shapesOf(this.kind, r);
    this.ground.geometry = s.ground;
    this.life.geometry = s.life;
    this.group.position.set(x, 0.05, z);
    // (The rim shows exactly where it hurts.)
    this.group.scale.set(r / rounded(r), 1, r / rounded(r));
    const life = lifeAt(this.kind, age, left, this.life.material.userData.life.value, time);
    this.ground.material.opacity = life.y * (this.kind === 'fire' ? 0.93 + 0.07 * Math.sin(time * 9) : 1);
  }
}
