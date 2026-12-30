import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../util/rng';
import { painted } from './scatter';
import type { SurfaceUniforms } from './surface';

/**
 * Small life: dragonflies over the water, bees at the flowers, beetles and ladybirds in the grass, moths
 * round the lamps; and what starts up from under your feet, grasshoppers and little birds. For the eye only.
 */

/** Marks a wing: it beats round the body's middle line. */
const wing = (geo: THREE.BufferGeometry, color: number): THREE.BufferGeometry => {
  const g = painted(geo, color);
  const n = g.getAttribute('position').count;
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(new Float32Array(n).fill(1), 1));
  return g;
};
const part = (geo: THREE.BufferGeometry, color: number, tint = 0): THREE.BufferGeometry => {
  const g = painted(geo, color, tint);
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count), 1));
  return g;
};
/** A flat leaf-shaped wing out to one side. */
const blade = (side: number, long: number, wide: number, turn: number, z: number) =>
  new THREE.CircleGeometry(0.5, 6).rotateX(-Math.PI / 2).scale(long, 1, wide).translate((side * long) / 2, 0, 0).rotateY(side * turn).translate(0, 0.01, z);

function dragonfly(): THREE.BufferGeometry {
  const parts = [
    part(new THREE.CylinderGeometry(0.012, 0.022, 0.34, 5).rotateX(Math.PI / 2).translate(0, 0, -0.17), 0xffffff, 1),
    part(new THREE.SphereGeometry(0.036, 6, 4).scale(1, 1, 1.5).translate(0, 0, 0.03), 0xffffff, 1),
    part(new THREE.SphereGeometry(0.034, 6, 4).translate(0, 0.005, 0.1), 0x20342c),
  ];
  for (const s of [-1, 1]) parts.push(wing(blade(s, 0.27, 0.06, 0.12, 0.05), 0xe2f8ff), wing(blade(s, 0.24, 0.07, -0.2, -0.01), 0xc8ecf6));
  return mergeGeometries(parts)!;
}

function bee(): THREE.BufferGeometry {
  const parts = [0xffc02a, 0x2a1c10, 0xffc02a, 0x2a1c10].map((c, i) => part(new THREE.SphereGeometry([0.036, 0.046, 0.042, 0.028][i], 6, 4).translate(0, 0, 0.045 - i * 0.032), c));
  for (const s of [-1, 1]) parts.push(wing(blade(s, 0.1, 0.05, -0.3, 0.02), 0xf2fbff));
  return mergeGeometries(parts)!;
}

function moth(): THREE.BufferGeometry {
  const parts = [part(new THREE.CylinderGeometry(0.012, 0.014, 0.1, 5).rotateX(Math.PI / 2), 0x8a7458)];
  for (const s of [-1, 1]) parts.push(wing(blade(s, 0.12, 0.1, -0.15, 0.02), 0xe6d8b8), wing(blade(s, 0.08, 0.07, -0.6, -0.03), 0xc9b48c));
  return mergeGeometries(parts)!;
}

/** A shell on six legs; `spots` makes it a ladybird. */
function beetle(spots: boolean): THREE.BufferGeometry {
  const parts = [
    part(new THREE.SphereGeometry(0.075, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.85, 0.8, spots ? 1 : 1.3).translate(0, 0.018, 0), 0xffffff, 1),
    part(new THREE.SphereGeometry(0.034, 6, 4).translate(0, 0.028, spots ? 0.078 : 0.1), 0x15110f),
  ];
  for (const s of [-1, 1]) {
    for (const z of [-0.045, 0, 0.045]) parts.push(part(new THREE.BoxGeometry(0.06, 0.009, 0.01).rotateZ(-s * 0.35).translate(s * 0.075, 0.014, z), 0x15110f));
    if (spots) for (const [x, z] of [[0.03, 0.028], [0.036, -0.026]]) parts.push(part(new THREE.SphereGeometry(0.014, 5, 3).translate(s * x, 0.067, z), 0x15110f));
  }
  return mergeGeometries(parts)!;
}

export const INSECTS = { dragonfly, bee, moth, ladybird: () => beetle(true), beetle: () => beetle(false) };

/** How each goes about: moves a second, the part of a move it's under way, how far it strays (m), how it bobs, wingbeats, and how far off it can be seen. */
const WAYS = {
  dragonfly: { pace: 0.75, share: 0.35, stray: 2.4, bob: 0.25, beat: 46, seen: 30 },
  bee: { pace: 0.8, share: 0.5, stray: 1.1, bob: 0.1, beat: 60, seen: 20 },
  moth: { pace: 2.2, share: 1, stray: 0.6, bob: 0.3, beat: 24, seen: 26 },
  crawler: { pace: 0.3, share: 0.6, stray: 0.7, bob: 0, beat: 0, seen: 20 },
};

/** Each keeps about its own place, going from one spot to another there and resting between: all in the shader. */
export function insectMaterial(way: keyof typeof WAYS, u: SurfaceUniforms): THREE.MeshStandardMaterial {
  const w = WAYS[way];
  const f = (n: number) => n.toFixed(3);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide, flatShading: true });
  mat.customProgramCacheKey = () => `insect-${way}`;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: u.uTime, uFocus: u.uFocus });
    s.vertexShader =
      `attribute float aTint, aWing; uniform float uTime; uniform vec3 uFocus;
      vec3 spotOf(float k, float seed) { return fract(sin(vec3(k * 12.99 + seed, k * 78.23 + seed * 1.7, k * 37.72 + seed * 2.3)) * 4375.85) * 2.0 - 1.0; }\n` +
      s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = color * mix(vec3(1.0), instanceColor, aTint);').replace(
        '#include <begin_vertex>',
        `vec3 home = instanceMatrix[3].xyz;
        float size = length(instanceMatrix[1].xyz);
        float seed = fract(home.x * 0.713 + home.z * 0.377) * 40.0;
        float t = uTime * ${f(w.pace)} * (0.8 + 0.01 * seed) + seed;
        float k = floor(t), go = clamp(fract(t) / ${f(w.share)}, 0.0, 1.0);
        vec3 from = spotOf(k, seed), to = spotOf(k + 1.0, seed);
        vec3 gone = mix(from, to, go * go * (3.0 - 2.0 * go)) * vec3(${f(w.stray)}, ${f(w.bob)}, ${f(w.stray)});
        /* it turns to where it goes next while it rests */
        vec3 next = spotOf(k + 2.0, seed) - to;
        vec2 way0 = normalize((to - from).xz + 0.001), way1 = normalize(next.xz + 0.001);
        vec2 way = normalize(mix(way0, way1, smoothstep(0.75, 1.0, fract(t)) * ${w.share < 1 ? '1.0' : '0.5'}) + 0.0001);
        float beat = sin(uTime * ${f(w.beat)} + seed) * 0.75 * aWing;
        vec3 transformed = vec3(position.x * cos(beat), position.y + abs(position.x) * sin(beat), position.z);
        transformed.xz = vec2(transformed.x * way.y + transformed.z * way.x, transformed.z * way.y - transformed.x * way.x);
        transformed *= 1.0 - smoothstep(${f(w.seen * 0.75)}, ${f(w.seen)}, distance(home.xz, uFocus.xz));
        gone.y += ${f(w.bob * 0.3)} * sin(uTime * 3.0 + seed);
        /* (the copies are placed with a turn of their own: undo it for the way) */
        transformed += transpose(mat3(instanceMatrix)) * gone / (size * size);`,
      );
  };
  return mat;
}

// ── What starts up when you come near ───────────────────────────────────────────────────────────

const STARTS = {
  /** `shy`: how near you may come; `speed` away, `up`: how it climbs, `lasts`: s in the air. */
  bird: { shy: 7, speed: 7.5, up: 3.6, lasts: 4 },
  hopper: { shy: 2.4, speed: 4.6, up: 3.4, lasts: 0.62 },
};

function bird(): THREE.BufferGeometry {
  const parts = [
    part(new THREE.SphereGeometry(0.1, 8, 6).scale(0.85, 0.9, 1.35).translate(0, 0.13, 0), 0xffffff, 1),
    part(new THREE.SphereGeometry(0.068, 7, 5).translate(0, 0.225, 0.1), 0xffffff, 1),
    part(new THREE.SphereGeometry(0.075, 7, 5).scale(0.8, 0.9, 1.1).translate(0, 0.115, 0.05), 0xf6e6c8),
    part(new THREE.ConeGeometry(0.02, 0.06, 4).rotateX(Math.PI / 2).translate(0, 0.22, 0.185), 0xf0a030),
    part(new THREE.BoxGeometry(0.06, 0.012, 0.15).rotateX(0.25).translate(0, 0.15, -0.19), 0x5b4a3c),
  ];
  for (const s of [-1, 1]) {
    parts.push(part(new THREE.SphereGeometry(0.013, 4, 3).translate(s * 0.055, 0.24, 0.13), 0x15110f), part(new THREE.CylinderGeometry(0.007, 0.007, 0.07, 3).translate(s * 0.035, 0.03, 0), 0xc07a30));
    parts.push(wing(new THREE.CircleGeometry(0.5, 5).rotateX(-Math.PI / 2).scale(0.24, 1, 0.13).translate(s * 0.14, 0.16, -0.01), 0x6b5646));
  }
  return mergeGeometries(parts)!;
}
function hopper(): THREE.BufferGeometry {
  const parts = [part(new THREE.CapsuleGeometry(0.03, 0.13, 2, 6).rotateX(Math.PI / 2 - 0.2).translate(0, 0.06, 0), 0xffffff, 1), part(new THREE.SphereGeometry(0.034, 6, 4).translate(0, 0.082, 0.09), 0xffffff, 1)];
  for (const s of [-1, 1]) parts.push(part(new THREE.BoxGeometry(0.012, 0.13, 0.02).rotateX(-0.75).translate(s * 0.042, 0.08, -0.06), 0x4d6e22), part(new THREE.SphereGeometry(0.011, 4, 3).translate(s * 0.026, 0.1, 0.1), 0x15110f));
  return mergeGeometries(parts)!;
}

interface Shy {
  home: { x: number; z: number };
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Seconds in the air (−1: on the ground). */
  air: number;
  /** Hidden till you've gone away (a bird that has flown). */
  gone: boolean;
  seed: number;
}

/** Birds pecking about that fly off, or grasshoppers that leap aside. */
export class Startled {
  readonly mesh: THREE.InstancedMesh;
  readonly all: Shy[];
  private readonly kind: keyof typeof STARTS;
  private readonly air: THREE.InstancedBufferAttribute;
  private readonly tints: THREE.Color[];
  private readonly free: (x: number, z: number) => boolean;

  constructor(kind: keyof typeof STARTS, homes: readonly { x: number; z: number }[], colors: readonly number[], u: SurfaceUniforms, free: (x: number, z: number) => boolean) {
    this.kind = kind;
    this.free = free;
    const rng = mulberry32(homes.length * 31 + kind.length);
    this.all = homes.map((home) => ({ home, x: home.x, y: 0, z: home.z, yaw: rng() * 6.28, air: -1, gone: false, seed: rng() * 20 }));
    const geo = kind === 'bird' ? bird() : hopper();
    this.air = new THREE.InstancedBufferAttribute(new Float32Array(homes.length), 1).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aAir', this.air);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, flatShading: true });
    mat.customProgramCacheKey = () => 'startled';
    mat.onBeforeCompile = (s) => {
      s.uniforms.uTime = u.uTime;
      s.vertexShader =
        'attribute float aTint, aWing, aAir; uniform float uTime;\n' +
        s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = color * mix(vec3(1.0), instanceColor, aTint);').replace(
          '#include <begin_vertex>',
          `vec3 transformed = position;
          /* wings: folded to the sides on the ground, beating in the air */
          float beat = mix(-1.35, sin(uTime * 34.0 + instanceMatrix[3].x) * 1.0, aAir) * aWing;
          float out_ = max(0.0, abs(position.x) - 0.03) * aWing;
          transformed.x -= sign(position.x) * out_ * (1.0 - cos(beat)) - sign(position.x) * 0.045 * aWing * (1.0 - aAir);
          transformed.y += out_ * sin(beat);`,
        );
    };
    this.mesh = new THREE.InstancedMesh(geo, mat, homes.length);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.tints = homes.map((_, i) => new THREE.Color(colors[i % colors.length]));
    this.tints.forEach((c, i) => this.mesh.setColorAt(i, c));
    this.mesh.count = 0;
  }

  update(focus: { x: number; z: number }, time: number, dt: number): void {
    const way = STARTS[this.kind];
    const isBird = this.kind === 'bird';
    let n = 0; // (only those about are drawn)
    this.all.forEach((s, i) => {
      const d = Math.hypot(s.x - focus.x, s.z - focus.z);
      const seen = d < (isBird ? 45 : 22);
      if (s.gone && Math.hypot(s.home.x - focus.x, s.home.z - focus.z) > 30) Object.assign(s, { x: s.home.x, y: 0, z: s.home.z, gone: false });
      if (!seen || s.gone) {
        // (Out of sight in the air: it has got away.)
        if (s.air >= 0) Object.assign(s, { air: -1, y: 0, gone: true });
        return;
      }
      if (s.air < 0 && d < way.shy * (0.8 + (s.seed % 1) * 0.4)) {
        s.air = 0;
        s.yaw = Math.atan2(s.x - focus.x, s.z - focus.z) + Math.sin(s.seed * 9) * 0.7;
      }
      let [size, pitch] = [1, 0];
      if (s.air >= 0) {
        s.air += dt;
        const step = way.speed * dt;
        const [x, z] = [s.x + Math.sin(s.yaw) * step, s.z + Math.cos(s.yaw) * step];
        // (Birds are soon over everything; a grasshopper lands short of what's in its way.)
        if (isBird || this.free(x, z)) [s.x, s.z] = [x, z];
        const k = s.air / way.lasts;
        s.y = isBird ? way.up * s.air * Math.min(1, 0.5 + s.air) : way.up * s.air * (1 - k);
        pitch = isBird ? -0.35 : (k - 0.5) * 1.2;
        if (isBird) size = 1 - THREE.MathUtils.smoothstep(k, 0.75, 1);
        if (k >= 1) Object.assign(s, { air: -1, y: 0, gone: isBird });
      } else {
        // Pecking, a hop and a turn now and then.
        const beat = (time * 0.7 + s.seed) % 4;
        if (isBird) pitch = beat < 1.6 ? Math.max(0, Math.sin(beat * 12)) * 0.75 : 0;
        if (beat > 3.6) {
          s.yaw += dt * (Math.sin(s.seed * 7 + Math.floor(time * 0.7 + s.seed)) > 0 ? 3 : -3);
          if (isBird) s.y = Math.abs(Math.sin((beat - 3.6) * 15.7)) * 0.06;
        } else s.y = 0;
      }
      this.air.array[n] = s.air >= 0 ? 1 : 0;
      this.mesh.setColorAt(n, this.tints[i]);
      this.mesh.setMatrixAt(n++, M.compose(P.set(s.x, s.y, s.z), Q.setFromEuler(E.set(pitch, s.yaw, 0, 'YXZ')), S.setScalar(Math.max(0.001, size * (isBird ? 1.15 : 1.1)))));
    });
    this.mesh.count = n;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.air.needsUpdate = this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const [M, P, Q, E, S] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Euler(), new THREE.Vector3()];
