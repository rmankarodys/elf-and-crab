import { pastBank, RIVER_WIDTH, type River } from './river';
import { lieLevel } from './hills';
import * as THREE from 'three';
import { TILE, type WalkMap } from '../game/walkmap';
import { mulberry32 } from '../util/rng';
import { WIND } from './natural';

/**
 * What the levels' ground, walls and water are made of. The ground is one continuous sheet, painted
 * in the shader from its place in the world (so there are no tiles and no seams): grass and trails,
 * cave rock, flagstones, trodden earth or cracked basalt. Two small textures drive it: a repeating
 * noise, and a map of how far each spot is from the nearest wall.
 */
export type Ground = 'grass' | 'rock' | 'flagstone' | 'earth' | 'flooded' | 'basalt';
const GROUNDS: Ground[] = ['grass', 'rock', 'flagstone', 'earth', 'flooded', 'basalt'];

/** Shared by every surface of a level; the dungeon moves the time and focus on. */
export interface SurfaceUniforms {
  uTime: { value: number };
  uFocus: { value: THREE.Vector3 };
  uNoise: { value: THREE.Texture };
  uEdge: { value: THREE.Texture };
  /** The level's corner (x, z) and size (m). */
  uMap: { value: THREE.Vector4 };
  /** A paved hall in the orcs' camp: its centre (x, z) and half its width (0: none). */
  uKeep: { value: THREE.Vector3 };
}

const NOISE = 256;
let noise: THREE.DataTexture | null = null;

/** Repeating noise. R: soft clouds, G: distance to the nearest crack of a stone pattern, B: a shade per stone, A: fine grain. */
export function noiseTexture(): THREE.DataTexture {
  if (noise) return noise;
  const rng = mulberry32(77);
  const lattice = Float32Array.from({ length: 64 * 64 }, () => rng());
  const wave = (x: number, y: number, n: number, off: number) => {
    const fx = (x / NOISE) * n;
    const fy = (y / NOISE) * n;
    const [ix, iy] = [Math.floor(fx), Math.floor(fy)];
    const s = (t: number) => t * t * (3 - 2 * t);
    const [tx, ty] = [s(fx - ix), s(fy - iy)];
    const at = (a: number, b: number) => lattice[(((b % n) + off) % 64) * 64 + (a % n)];
    return (at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty;
  };
  const CELLS = 8;
  const points = Array.from({ length: CELLS * CELLS }, () => [0.12 + rng() * 0.76, 0.12 + rng() * 0.76, rng()]);
  const data = new Uint8Array(NOISE * NOISE * 4);
  for (let y = 0; y < NOISE; y++)
    for (let x = 0; x < NOISE; x++) {
      const cloud = wave(x, y, 4, 0) * 0.5 + wave(x, y, 8, 11) * 0.27 + wave(x, y, 16, 23) * 0.15 + wave(x, y, 32, 5) * 0.08;
      const px = (x / NOISE) * CELLS;
      const py = (y / NOISE) * CELLS;
      let [d1, d2, shade] = [9, 9, 0];
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const cx = Math.floor(px) + i;
          const cy = Math.floor(py) + j;
          const p = points[((cy + CELLS) % CELLS) * CELLS + ((cx + CELLS) % CELLS)];
          const d = Math.hypot(cx + p[0] - px, cy + p[1] - py);
          if (d < d1) [d2, d1, shade] = [d1, d, p[2]];
          else if (d < d2) d2 = d;
        }
      const o = (y * NOISE + x) * 4;
      data[o] = THREE.MathUtils.clamp((cloud - 0.2) / 0.6, 0, 1) * 255;
      data[o + 1] = Math.min(1, d2 - d1) * 255;
      data[o + 2] = shade * 255;
      data[o + 3] = (wave(x, y, 64, 31) * 0.6 + rng() * 0.4) * 255;
    }
  noise = new THREE.DataTexture(data, NOISE, NOISE, THREE.RGBAFormat);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = THREE.LinearFilter;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps = true;
  noise.anisotropy = 4;
  noise.needsUpdate = true;
  return noise;
}

/** Tiles from each tile to the nearest of the other kind (a two-pass sweep), up to `max`. */
export function distances(map: WalkMap, from: 'wall' | 'floor', max = 8): Float32Array {
  const { cols, rows } = map;
  const d = new Float32Array(cols * rows).fill(max);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (map.isFloor(c, r) === (from === 'floor')) d[r * cols + c] = 0;
  const relax = (c: number, r: number, dc: number, dr: number, cost: number) => {
    const [cc, rr] = [c + dc, r + dr];
    if (cc < 0 || rr < 0 || cc >= cols || rr >= rows) return;
    const i = r * cols + c;
    d[i] = Math.min(d[i], d[rr * cols + cc] + cost);
  };
  const D = Math.SQRT2;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (const [x, y, k] of [[-1, 0, 1], [0, -1, 1], [-1, -1, D], [1, -1, D]]) relax(c, r, x, y, k);
  for (let r = rows - 1; r >= 0; r--) for (let c = cols - 1; c >= 0; c--) for (const [x, y, k] of [[1, 0, 1], [0, 1, 1], [1, 1, D], [-1, 1, D]]) relax(c, r, x, y, k);
  return d;
}

/** Metres from every tile to the nearest point of `lines` (at most 8). */
function fromLines(map: WalkMap, lines: readonly (readonly { x: number; z: number }[])[]): Float32Array {
  const d = new Float32Array(map.cols * map.rows).fill(8);
  for (const line of lines)
    for (const p of line)
      for (let r = map.row(p.z) - 5; r <= map.row(p.z) + 5; r++)
        for (let c = map.col(p.x) - 5; c <= map.col(p.x) + 5; c++) {
          if (c < 0 || r < 0 || c >= map.cols || r >= map.rows) continue;
          const q = map.centre(c, r);
          const i = r * map.cols + c;
          d[i] = Math.min(d[i], Math.hypot(q.x - p.x, q.z - p.z));
        }
  return d;
}

/** `trails` and `brook`: the Woodland's footpaths and the stream across it. */
export function surfaceUniforms(map: WalkMap, trails: readonly (readonly { x: number; z: number }[])[] = [], brook: readonly { x: number; z: number }[] = [], river?: River): SurfaceUniforms {
  const inside = distances(map, 'wall');
  const outside = distances(map, 'floor');
  const [path, water] = [fromLines(map, trails), fromLines(map, [brook])];
  // The river's edge is painted like the brook's. (Beyond the map, on its far bank, all is dry: the last column stands for it.)
  if (river)
    for (let i = 0; i < water.length; i++) {
      const p = map.centre(i % map.cols, Math.floor(i / map.cols));
      water[i] = i % map.cols === map.cols - 1 ? 8 : Math.min(water[i], Math.max(0, 2 - pastBank(river, p.x, p.z)));
    }
  const data = new Uint8Array(map.cols * map.rows * 4);
  for (let i = 0; i < inside.length; i++) {
    data[i * 4] = (inside[i] / 8) * 255;
    data[i * 4 + 1] = (outside[i] / 8) * 255;
    data[i * 4 + 2] = (path[i] / 8) * 255;
    data[i * 4 + 3] = (water[i] / 8) * 255;
    if (river && i % map.cols === map.cols - 1) data.set([255, 0, 255], i * 4); // (open grass)
  }
  const edge = new THREE.DataTexture(data, map.cols, map.rows, THREE.RGBAFormat);
  edge.magFilter = edge.minFilter = THREE.LinearFilter;
  edge.needsUpdate = true;
  return {
    uTime: { value: 0 },
    uFocus: { value: new THREE.Vector3() },
    uNoise: { value: noiseTexture() },
    uEdge: { value: edge },
    uMap: { value: new THREE.Vector4(map.originX, map.originZ, map.cols * TILE, map.rows * TILE) },
    uKeep: { value: new THREE.Vector3() },
  };
}

const COMMON = /* glsl */ `
uniform float uTime; uniform vec3 uFocus; uniform sampler2D uNoise, uEdge; uniform vec4 uMap; uniform vec3 uKeep;
float hash1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
/* x: tiles to the nearest wall, y: tiles from the floor (inside the walls) */
vec2 edgeAt(vec2 p) { return texture2D(uEdge, (p - uMap.xy) / uMap.zw).rg * 8.0; }
/* The Woodland's ground: x lawn shade, y how much of a trail is here, z leaf litter by the trees */
vec3 meadow(vec2 p) {
  float a = texture2D(uNoise, p / 61.0).r;
  float b = texture2D(uNoise, p.yx / 23.0 + 0.37).r;
  float c = texture2D(uNoise, p / 9.0 + 0.71).r;
  vec2 e = edgeAt(p + (vec2(b, c) - 0.5) * 3.0);
  float path = texture2D(uEdge, (p - uMap.xy) / uMap.zw).b * 8.0 + (c - 0.5) * 1.6 + (b - 0.5) * 1.2;
  float trail = 1.0 - smoothstep(1.0, 1.9, path);
  return vec3(a * 0.5 + b * 0.35 + c * 0.15, trail, 1.0 - smoothstep(0.3, 2.2, e.x + (c - 0.5) * 1.5));
}
vec3 lawn(vec3 m) {
  vec3 g = mix(vec3(0.055, 0.135, 0.03), vec3(0.12, 0.245, 0.045), smoothstep(0.3, 0.55, m.x));
  return mix(g, vec3(0.215, 0.33, 0.06), smoothstep(0.52, 0.72, m.x));
}
/* Metres from the middle of the brook, its banks uneven */
float brookAt(vec2 p) {
  return texture2D(uEdge, (p - uMap.xy) / uMap.zw).a * 8.0 + (texture2D(uNoise, p / 9.0 + 0.71).r - 0.5) * 1.5 + (texture2D(uNoise, p / 23.0).r - 0.5) * 1.4;
}
/* Cut stones in staggered rows. x: 0 in the joints, 1 on the stone; y: a shade per stone */
vec2 stones(vec2 p, vec2 size, float joint) {
  float row = floor(p.y / size.y);
  float x = p.x / size.x + hash1(vec2(row, 3.0));
  float col = floor(x);
  vec2 f = vec2(fract(x), fract(p.y / size.y));
  /* some stones are split in two */
  float cut = 0.35 + 0.3 * hash1(vec2(col, row + 9.0));
  if (hash1(vec2(col + 5.0, row)) > 0.55) { if (f.x < cut) f.x /= cut; else { f.x = (f.x - cut) / (1.0 - cut); col += 0.5; } }
  vec2 d = min(f, 1.0 - f) * size;
  float w = max(joint, fwidth(p.x) + fwidth(p.y));
  return vec2(smoothstep(joint * 0.4, w * 1.6, min(d.x, d.y)), hash1(vec2(col * 2.0, row)));
}
`;

const PAINT: Record<Ground, string> = {
  grass: /* glsl */ `
    vec3 m = meadow(p);
    float grain = texture2D(uNoise, p / 2.7).a;
    vec3 col = lawn(m) * (0.88 + 0.24 * grain);
    vec3 dirt = mix(vec3(0.19, 0.115, 0.055), vec3(0.3, 0.2, 0.1), texture2D(uNoise, p / 6.0).r) * (0.85 + 0.3 * grain);
    col = mix(col, dirt, m.y * 0.85);
    vec3 litter = mix(vec3(0.07, 0.075, 0.025), vec3(0.17, 0.1, 0.035), smoothstep(0.55, 0.7, texture2D(uNoise, p / 3.1 + 0.2).a));
    /* leaves lie under the trees too, in patches */
    float under = smoothstep(0.5, 0.64, texture2D(uNoise, p / 31.0 + 0.6).r) * (1.0 - m.y);
    col = mix(col, litter, max(m.z * 0.75, under * 0.5));
    /* the brook: pebbled banks, clear shallow water running east */
    float w = brookAt(p);
    if (w < 4.2) {
      vec4 peb = texture2D(uNoise, p / 3.4);
      vec3 bank = mix(vec3(0.15, 0.105, 0.055), vec3(0.3, 0.27, 0.2) * (0.55 + 0.7 * peb.b), smoothstep(0.1, 0.3, peb.g) * smoothstep(0.35, 0.6, peb.b));
      col = mix(col, bank, 1.0 - smoothstep(2.4, 3.3, w));
      vec2 run = vec2(-uTime * 0.075, sin(uTime * 0.4) * 0.006);
      float ra = texture2D(uNoise, p * vec2(0.6, 1.4) / 12.0 + run).r;
      vec3 deep = mix(vec3(0.085, 0.2, 0.17), vec3(0.03, 0.12, 0.13), 1.0 - smoothstep(0.3, 1.7, w));
      float light = 1.0 - smoothstep(0.0, 0.1, texture2D(uNoise, p * vec2(0.6, 1.2) / 10.0 + run * 1.3 + (ra - 0.5) * 0.2).g);
      deep = mix(deep, vec3(0.22, 0.4, 0.38), light * smoothstep(0.35, 0.65, ra) * 0.6);
      /* the sun, glinting on the ripples */
      float spark = step(0.8, texture2D(uNoise, p / 5.3 + run * 1.6).a) * smoothstep(0.55, 0.8, texture2D(uNoise, p.yx / 4.1 + run.yx * 2.3).a);
      glow += vec3(1.0, 0.93, 0.7) * spark * (1.0 - smoothstep(1.3, 1.9, w)) * smoothstep(0.45, 0.65, ra) * 0.9;
      float foam = (1.0 - smoothstep(0.0, 0.3, abs(w - 1.95 - 0.15 * sin(uTime + p.x)))) * smoothstep(0.4, 0.55, ra);
      deep = mix(deep, vec3(0.6, 0.75, 0.75), foam * 0.7);
      col = mix(col, deep, 1.0 - smoothstep(2.0, 2.35, w));
    }`,
  rock: /* glsl */ `
    vec4 big = texture2D(uNoise, p / 21.0 + (n.r - 0.5) * 0.09);
    vec4 small = texture2D(uNoise, p.yx / 8.3 + (n.r - 0.5) * 0.12);
    /* broken rock: cracks that come and go, never a full pattern */
    float crack = (1.0 - smoothstep(0.01, 0.07, big.g)) * smoothstep(0.42, 0.6, n.r);
    crack = max(crack, (1.0 - smoothstep(0.02, 0.1, small.g)) * smoothstep(0.55, 0.7, fine.r) * 0.6);
    vec3 col = mix(uTint, uTint.bgr * vec3(0.55, 1.1, 1.5), smoothstep(0.45, 0.75, big.r) * 0.35);
    col *= (0.7 + 0.22 * big.b + 0.2 * small.b + 0.5 * (n.r - 0.5)) * (0.86 + 0.28 * fine.a);
    col *= 1.0 - 0.6 * crack;
    float vein = smoothstep(0.52, 0.68, texture2D(uNoise, p / 83.0).r) * (1.0 - smoothstep(0.0, 0.045, big.g));
    glow += mix(vec3(0.05, 0.6, 0.75), vec3(0.45, 0.12, 0.85), smoothstep(0.35, 0.65, n.r)) * vein * (0.75 + 0.25 * sin(uTime * 1.3 + p.x * 0.3));
    col *= mix(0.45, 1.0, smoothstep(0.3, 2.4, e.x));`,
  flagstone: /* glsl */ `
    vec2 s = stones(p, vec2(3.1, 1.9), 0.05);
    float worn = texture2D(uNoise, p / 11.0).r;
    vec3 col = uTint * (0.82 + 0.3 * s.y + 0.4 * (worn - 0.5)) * (0.92 + 0.16 * fine.a);
    float moss = smoothstep(0.62, 0.8, n.r + 0.32 * (1.0 - smoothstep(0.4, 2.4, e.x)) + 0.12 * (1.0 - s.x));
    vec3 joint = mix(uTint * 0.3, vec3(0.05, 0.1, 0.05), 0.5);
    col = mix(joint, col, s.x);
    col = mix(col, vec3(0.07, 0.15, 0.075) * (0.8 + 0.4 * fine.a), moss * 0.7);
    col *= mix(0.55, 1.0, smoothstep(0.2, 1.7, e.x));`,
  earth: /* glsl */ `
    float trod = smoothstep(1.2, 3.6, e.x + (n.r - 0.5) * 3.0);
    vec3 col = mix(uTint * 0.62, uTint * 1.15, trod) * (0.8 + 0.4 * n.r) * (0.86 + 0.28 * fine.a);
    /* worn wheel ruts, dry grass where nobody walks, small stones */
    float rut = texture2D(uNoise, vec2((p.x + 5.0 * n.r + 2.5 * sin(p.y * 0.07)) / 9.0, p.y / 90.0)).r;
    col *= 1.0 - 0.22 * trod * smoothstep(0.62, 0.72, rut);
    float straw = smoothstep(0.6, 0.72, texture2D(uNoise, p / 17.0 + 0.5).r) * smoothstep(0.35, 0.6, fine.a);
    col = mix(col, vec3(0.3, 0.22, 0.09), straw * 0.45);
    vec4 peb = texture2D(uNoise, p / 9.0);
    col = mix(col, vec3(0.2, 0.17, 0.15), step(0.9, peb.b) * smoothstep(0.42, 0.55, peb.g) * 0.8);
    /* the throne hall: big warm slabs, soil blown in at the gates */
    vec2 k = abs(p - uKeep.xy);
    float inside = uKeep.z > 0.0 ? 1.0 - smoothstep(-0.6, 1.2, max(k.x, k.y) - uKeep.z + (n.r - 0.5) * 2.0) : 0.0;
    vec2 s = stones(p, vec2(2.9, 2.0), 0.05);
    vec3 slab = vec3(0.2, 0.145, 0.125) * (0.8 + 0.35 * s.y + 0.4 * (n.r - 0.5)) * (0.92 + 0.16 * fine.a) * mix(0.35, 1.0, s.x);
    slab *= mix(0.6, 1.0, smoothstep(0.2, 1.8, e.x));
    col = mix(col, slab, inside);`,
  flooded: /* glsl */ `
    vec2 s = stones(p, vec2(3.6, 2.4), 0.07);
    vec3 col = uTint * (0.8 + 0.3 * s.y) * (0.9 + 0.2 * fine.a) * mix(0.45, 1.0, s.x);
    col = mix(col, vec3(0.1, 0.13, 0.09), smoothstep(0.5, 0.75, n.r) * 0.7);
    col *= mix(0.6, 1.0, smoothstep(0.2, 2.0, e.x));`,
  basalt: /* glsl */ `
    vec4 big = texture2D(uNoise, p / 38.0 + (n.r - 0.5) * 0.025);
    float heat = smoothstep(0.42, 0.66, texture2D(uNoise, p / 71.0 + 0.21).r) * smoothstep(0.4, 1.8, e.x);
    float w = 0.035 + 0.05 * heat;
    float crack = 1.0 - smoothstep(w * 0.5, w * 1.5, big.g);
    vec3 col = uTint * (0.6 + 0.6 * big.b + 0.4 * (n.r - 0.5)) * (0.85 + 0.3 * fine.a);
    col = mix(col, uTint * 0.15, crack);
    float flow = 0.7 + 0.3 * sin(uTime * 0.9 + n.r * 9.0 + p.x * 0.15);
    glow += mix(vec3(0.75, 0.07, 0.0), vec3(1.6, 0.55, 0.08), 1.0 - smoothstep(0.0, w * 0.8, big.g)) * crack * heat * flow;
    glow += vec3(0.22, 0.025, 0.0) * heat * (1.0 - smoothstep(0.0, 0.24, big.g));`,
};

/** Paints a standard material from its place in the world: `code` sets `col`, and may add to `glow`. */
function painted(params: THREE.MeshStandardMaterialParameters, key: string, u: SurfaceUniforms, extra: Record<string, { value: unknown }>, declare: string, code: string): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial(params);
  mat.customProgramCacheKey = () => 'surface-' + key;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u, extra);
    shader.vertexShader =
      'varying vec3 vWorld; varying vec3 vFace;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vWorld = (modelMatrix * wp).xyz; vFace = normal;`,
      );
    shader.fragmentShader =
      'varying vec3 vWorld; varying vec3 vFace;\n' +
      COMMON +
      declare +
      shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\nvec3 glow = vec3(0.0);\n${code}`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += glow;');
  };
  return mat;
}

/** Lights the ground by the way the land faces (a little more than it does: the hills should show). */
function facingSlope(mat: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const compile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    compile.call(mat, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `${SLOPE('position')}\nvec3 objectNormal = normalize(vec3(land.x * 1.7, land.y, land.z * 1.7));`);
  };
  return mat;
}
const SLOPE = (at: string) => `vec3 land = hillSlope((modelMatrix * vec4(${at}, 1.0)).xz);`;

/** The ground of the whole level, `tint` its stone or soil. Beyond the walls it sinks into the dark (indoors). */
export function groundMaterial(kind: Ground, tint: THREE.Color, beyond: THREE.Color, u: SurfaceUniforms): THREE.MeshStandardMaterial {
  return facingSlope(painted(
    { roughness: 0.95 },
    `ground-${GROUNDS.indexOf(kind)}`,
    u,
    { uTint: { value: tint }, uBeyond: { value: beyond } },
    'uniform vec3 uTint, uBeyond;\n',
    `{
      vec2 p = vWorld.xz;
      vec4 n = texture2D(uNoise, p / 27.0);
      vec4 fine = texture2D(uNoise, p.yx / 3.3);
      vec2 e = edgeAt(p + (n.rb - 0.5) * 1.2);
      ${PAINT[kind]}
      diffuseColor.rgb = mix(col, uBeyond, smoothstep(1.5, 5.0, e.y));
    }`,
  ));
}

/** The Woodland's banks (banks.ts): grass above and below, bare earth where they're steep. */
export function bankMaterial(u: SurfaceUniforms): THREE.MeshStandardMaterial {
  const mat = painted(
    { roughness: 0.95 },
    'bank',
    u,
    {},
    '',
    `{
      vec2 p = vWorld.xz;
      vec4 n = texture2D(uNoise, p / 27.0);
      vec4 fine = texture2D(uNoise, p.yx / 3.3);
      vec2 e = edgeAt(p + (n.rb - 0.5) * 1.2);
      ${PAINT.grass}
      float rough = texture2D(uNoise, p / 5.3).r;
      float bare = smoothstep(0.42, 0.72, 1.0 - vFace.y + (rough - 0.5) * 0.7);
      float tone = texture2D(uNoise, vec2(p.x + p.y, p.x - p.y) / 7.0).r;
      vec3 soil = mix(vec3(0.115, 0.07, 0.035), vec3(0.235, 0.15, 0.075), smoothstep(0.3, 0.7, tone)) * (0.8 + 0.4 * grain);
      soil = mix(soil, vec3(0.105, 0.17, 0.04), smoothstep(0.52, 0.66, fine.r) * 0.7);
      col = mix(col, soil, bare * 0.92);
      diffuseColor.rgb = col;
    }`,
  );
  const compile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    compile.call(mat, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <beginnormal_vertex>', `${SLOPE('position')}\nvec3 objectNormal = normalize(normal + vec3(land.x * 1.7, land.y - 1.0, land.z * 1.7));`);
  };
  return mat;
}

/** Walls of cut stone (`size`: one stone, m): staggered courses, with `foot` colour creeping up from the ground. */
export function masonryMaterial(size: [number, number], foot: THREE.Color, footHeight: number, ember: number, u: SurfaceUniforms): THREE.MeshStandardMaterial {
  return painted(
    { color: 0xffffff, roughness: 0.95 },
    'masonry',
    u,
    { uStone: { value: new THREE.Vector2(...size) }, uFoot: { value: foot }, uFootHeight: { value: footHeight }, uEmber: { value: ember } },
    'uniform vec2 uStone; uniform vec3 uFoot; uniform float uFootHeight, uEmber;\n',
    `{
      vec3 a = abs(vFace);
      vec2 p = a.y > 0.5 ? vWorld.xz : a.x > 0.5 ? vWorld.zy : vWorld.xy;
      vec2 s = stones(p, uStone, 0.045);
      float cloud = texture2D(uNoise, (vWorld.xz + vWorld.y * vec2(0.7, 1.3)) / 13.0).r;
      float fine = texture2D(uNoise, p / 3.1).a;
      diffuseColor.rgb *= (0.8 + 0.32 * s.y + 0.3 * (cloud - 0.5)) * (0.9 + 0.2 * fine) * mix(0.55, 1.0, s.x);
      float up = 1.0 - smoothstep(0.0, uFootHeight * (0.5 + cloud), vWorld.y);
      diffuseColor.rgb = mix(diffuseColor.rgb, uFoot * (0.7 + 0.6 * fine), up * 0.75);
      glow += vec3(1.3, 0.28, 0.03) * uEmber * 0.16 * pow(1.0 - smoothstep(0.0, 1.7, vWorld.y), 2.0) * smoothstep(0.35, 0.7, cloud);
    }`,
  );
}

/** Walls of cooled lava: dark columns, ash on their tops, fire glowing at the foot and in cracks running up. */
export function basaltMaterial(ember: number, u: SurfaceUniforms): THREE.MeshStandardMaterial {
  return painted(
    { color: 0xffffff, roughness: 0.92, flatShading: true },
    'basalt-wall',
    u,
    { uEmber: { value: ember } },
    'uniform float uEmber;\n',
    `{
      vec2 side = vec2((vWorld.x + vWorld.z) * 0.7, vWorld.y);
      float cloud = texture2D(uNoise, (vWorld.xz + vWorld.y * vec2(0.7, 1.3)) / 13.0).r;
      float fine = texture2D(uNoise, side / 3.1).a;
      vec4 split = texture2D(uNoise, side * vec2(1.0, 0.55) / 17.0);
      float top = step(0.5, vFace.y);
      diffuseColor.rgb *= (0.72 + 0.35 * cloud + 0.3 * split.b) * (0.86 + 0.28 * fine);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.35 + 0.015, top);
      float crack = (1.0 - smoothstep(0.012, 0.05, split.g)) * (1.0 - top);
      diffuseColor.rgb *= 1.0 - 0.6 * crack;
      float hot = smoothstep(0.5, 0.66, texture2D(uNoise, vWorld.xz / 47.0 + 0.4).r) * (1.0 - smoothstep(0.8, 5.5, vWorld.y));
      glow += vec3(1.5, 0.38, 0.05) * uEmber * crack * hot * (0.75 + 0.25 * sin(uTime * 1.1 + vWorld.x * 0.4 + vWorld.z * 0.3));
      glow += vec3(1.3, 0.26, 0.03) * uEmber * 0.22 * pow(1.0 - smoothstep(0.0, 1.9, vWorld.y), 2.0) * smoothstep(0.3, 0.7, cloud);
    }`,
  );
}

/** Lava running down a wall: bright streaks sliding over a darker crust. */
export function lavaFallMaterial(u: SurfaceUniforms): THREE.MeshStandardMaterial {
  return painted(
    { color: 0x2a0802, roughness: 0.8, side: THREE.DoubleSide },
    'lava-fall',
    u,
    {},
    '',
    `{
      vec2 q = vec2((vWorld.x + vWorld.z) / 5.0, vWorld.y / 26.0 + uTime * 0.045);
      float a = texture2D(uNoise, q).r;
      float b = texture2D(uNoise, q * vec2(2.3, 1.7) + vec2(0.3, uTime * 0.03)).r;
      float heat = smoothstep(0.3, 0.68, a * 0.6 + b * 0.4);
      glow += mix(vec3(0.42, 0.035, 0.002), vec3(1.25, 0.36, 0.04), heat);
    }`,
  );
}

/** How far the camera is from what it follows (m): shared by everything that fades. */
export const clearTo = { value: 1e6 };

/**
 * Fades only what is nearer the camera than what it follows (`clearTo`): the wood behind the hero stays.
 * Keeps the lowest part of something solid while the rest of it fades (up to `from` m; gone by `to`):
 * what hides the hero clears, but a tree still has its trunk and a wall its foot, so you can always
 * see where you can't walk.
 */
export function keepFoot(mat: THREE.Material, from: number, to: number): void {
  const [compile, key] = [mat.onBeforeCompile, mat.customProgramCacheKey()];
  mat.customProgramCacheKey = () => `${key}-foot${from}-${to}`;
  mat.onBeforeCompile = (shader, renderer) => {
    compile.call(mat, shader, renderer);
    shader.uniforms.uClearTo = clearTo;
    shader.vertexShader =
      'varying float vFootY;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 fp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          fp = instanceMatrix * fp;
        #endif
        vFootY = (modelMatrix * fp).y;`,
      );
    shader.fragmentShader =
      'varying float vFootY; uniform float uClearTo;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `diffuseColor.a = mix(1.0, diffuseColor.a, smoothstep(${from.toFixed(2)}, ${to.toFixed(2)}, vFootY) * (1.0 - smoothstep(uClearTo - 0.5, uClearTo + 1.5, length(vViewPosition))));
        if (diffuseColor.a < 0.02) discard;
        #include <opaque_fragment>`,
      );
  };
}

/** The Flooded Hall's water: clear at the walls and deeper out, with light playing in it and foam along the edges. */
export function waterMaterial(u: SurfaceUniforms): THREE.MeshStandardMaterial {
  const mat = painted(
    { roughness: 0.12, metalness: 0.1, transparent: true, depthWrite: false },
    'water',
    u,
    {},
    '',
    `{
      vec2 p = vWorld.xz;
      vec2 drift = vec2(uTime * 0.012, uTime * 0.008);
      float a = texture2D(uNoise, p / 19.0 + drift).r;
      float b = texture2D(uNoise, p.yx / 14.0 - drift * 1.4).r;
      vec2 e = edgeAt(p + (vec2(a, b) - 0.5) * 2.0);
      float deep = smoothstep(0.6, 4.5, e.x + (a - 0.5) * 2.0);
      vec3 col = mix(vec3(0.07, 0.26, 0.27), vec3(0.015, 0.105, 0.15), deep);
      float lines = texture2D(uNoise, p / 15.0 + (vec2(a, b) - 0.5) * 0.22 + drift).g;
      float light = 1.0 - smoothstep(0.0, 0.085, lines);
      col += vec3(0.1, 0.26, 0.26) * light * (0.35 + 0.65 * a);
      float foam = (1.0 - smoothstep(0.05, 0.5, abs(e.x - 0.75 - 0.18 * sin(uTime * 0.9 + a * 12.0)))) * smoothstep(0.4, 0.62, b);
      col = mix(col, vec3(0.62, 0.8, 0.8), foam * 0.6);
      diffuseColor = vec4(col, mix(0.55, 0.86, deep) + 0.2 * foam);
    }`,
  );
  const compile = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    compile.call(mat, shader, renderer);
    lieLevel(shader);
    // It covers most of the screen, over a floor that's lit already: the lamps are left to that (a fifth of all the drawing).
    const lit = THREE.ShaderChunk.lights_fragment_begin.replace('( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )', '0');
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', lit);
  };
  return mat;
}

/**
 * The river: a strip whose vertex colours say how far across it a point is (r: 0 at the near bank … 1 at the far one).
 * It runs north, faster in the middle, clear at the edges and dark where it's deep, with foam along its banks.
 */
export function riverMaterial(u: SurfaceUniforms, wide = RIVER_WIDTH): THREE.MeshStandardMaterial {
  const mat = painted(
    { roughness: 0.14, metalness: 0.1, transparent: true, depthWrite: false, vertexColors: true },
    `river-${wide}`,
    u,
    {},
    '',
    `{
      vec2 p = vWorld.xz;
      float w = vColor.r * ${wide.toFixed(1)};
      float edge = min(w, ${wide.toFixed(1)} - w);
      vec2 q = vec2(w, p.y);
      float a = texture2D(uNoise, q * vec2(1.0, 0.45) / 17.0 + vec2(0.0, -uTime * 0.045)).r;
      float b = texture2D(uNoise, q * vec2(1.5, 0.5) / 11.0 + vec2(a * 0.12, -uTime * 0.1)).r;
      float deep = smoothstep(0.8, 6.5, edge + (a - 0.5) * 2.5);
      vec3 col = mix(vec3(0.075, 0.22, 0.2), vec3(0.018, 0.115, 0.16), deep);
      /* long streaks of light, carried along: south, down from the mountains */
      float lines = texture2D(uNoise, q * vec2(1.25, 0.4) / 12.0 + vec2((b - 0.5) * 0.16, -uTime * 0.085)).g;
      float light = 1.0 - smoothstep(0.0, 0.1, lines);
      col += vec3(0.12, 0.25, 0.25) * light * (0.25 + 0.75 * a);
      float spark = step(0.8, texture2D(uNoise, q / 5.3 + vec2(0.0, -uTime * 0.12)).a) * smoothstep(0.58, 0.8, texture2D(uNoise, q.yx / 4.1 + vec2(-uTime * 0.15, 0.0)).a);
      glow += vec3(1.0, 0.93, 0.7) * spark * smoothstep(0.45, 0.65, b) * 0.7;
      float foam = (1.0 - smoothstep(0.05, 0.42, abs(edge - 0.55 - 0.3 * a - 0.12 * sin(uTime * 1.3 + p.y * 0.7)))) * smoothstep(0.42, 0.6, b);
      foam = max(foam, smoothstep(0.7, 0.8, b) * deep * 0.5);
      col = mix(col, vec3(0.66, 0.82, 0.82), foam * 0.65);
      diffuseColor = vec4(col, (mix(0.45, 0.93, deep) + 0.2 * foam) * smoothstep(0.0, 0.35, edge));
    }`,
  );
  return level(mat);
}

/** Lies level at the land's zero (plus its own height), instead of following the hills. */
export function level<T extends THREE.Material>(mat: T): T {
  const compile = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => key + '-level';
  mat.onBeforeCompile = (shader, renderer) => {
    compile.call(mat, shader, renderer);
    lieLevel(shader);
  };
  return mat;
}

/**
 * Long grass: one patch of `count` tufts that wraps round the focus as it moves, so it's thick near
 * the camera and costs one draw. Tufts keep off the trails and out of the trees, and sway.
 */
export function meadowGrass(count: number, u: SurfaceUniforms): THREE.InstancedMesh {
  const rng = mulberry32(4242);
  const points: number[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng();
    const [x, z] = [Math.cos(a) * 0.13, Math.sin(a) * 0.13];
    const [sx, sz] = [Math.sin(a) * 0.045, -Math.cos(a) * 0.045];
    const h = 0.3 + rng() * 0.3;
    points.push(x - sx, 0, z - sz, x + sx, 0, z + sz, x * 2.4, h, z * 2.4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(points.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); // lit like the ground it stands on
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => 'surface-meadow';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${COMMON.replace(/\/\* Cut stones[\s\S]*$/, '')}\n${WIND}\nvarying vec3 vBlade;`)
      .replace(
        '#include <begin_vertex>',
        `vec2 home = instanceMatrix[3].xz;
        vec2 at = uFocus.xz + mod(home - uFocus.xz + 32.0, 64.0) - 32.0;
        vec3 m = meadow(at);
        float grow = (1.0 - smoothstep(0.15, 0.5, m.y)) * smoothstep(0.7, 1.4, edgeAt(at).x) * smoothstep(2.6, 3.6, brookAt(at)) * smoothstep(0.3, 0.5, m.x);
        /* (none on the lip of a bank: it's lower there than the storey itself) */
        float floorHere = storeyAt(at);
        grow *= 1.0 - step(0.7, max(max(abs(storeyAt(at + vec2(0.6, 0.0)) - floorHere), abs(storeyAt(at - vec2(0.6, 0.0)) - floorHere)), max(abs(storeyAt(at + vec2(0.0, 0.6)) - floorHere), abs(storeyAt(at - vec2(0.0, 0.6)) - floorHere))));
        grow *= 1.0 - smoothstep(26.0, 32.0, max(abs(at.x - uFocus.x), abs(at.y - uFocus.z)));
        vec3 transformed = position * grow;
        float blow = windAt(at);
        float sway = blow * 1.1 + (0.3 + blow) * (0.3 * sin(uTime * 2.1 + at.x * 0.6 + at.y * 0.3) + 0.15 * sin(uTime * 4.3 + at.x));
        /* (in the world: each tuft is turned its own way) */
        vec2 bend = WIND_WAY * position.y * position.y * sway * 0.6 * grow;
        vBlade = lawn(m) * (1.0 + 1.0 * position.y);
        vec2 slide = at - home;
        vNormal = normalize((viewMatrix * vec4(hillSlope(at) * vec3(1.7, 1.0, 1.7), 0.0)).xyz);`,
      )
      // The wrap is in world space; the instance matrix (a turn and a size) comes before it.
      .replace(
        '#include <project_vertex>',
        `vec4 bladeAt = instanceMatrix * vec4(transformed, 1.0);
        bladeAt.xz += slide + bend;
        bladeAt.y += hillAt(at);
        vec4 mvPosition = viewMatrix * bladeAt;
        gl_Position = projectionMatrix * mvPosition;`,
      )
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition = bladeAt;');
    shader.fragmentShader = 'varying vec3 vBlade;\n' + shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vBlade;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const s = 0.7 + rng() * 0.8;
    mesh.setMatrixAt(i, m4.makeRotationY(rng() * 6.3).scale(new THREE.Vector3(s, s, s)).setPosition(rng() * 64, 0, rng() * 64));
  }
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return mesh;
}

/** Leaves drifting down round the focus: one draw, moved in the shader (from the golden-hour experiment). */
export function fallingLeaves(count: number, u: SurfaceUniforms): THREE.InstancedMesh {
  const rng = mulberry32(99);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.17, -0.08, 0.04, 0, 0, 0, 0.14, 0.08, 0.04, 0], 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => 'surface-leaves';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: u.uTime, uFocus: u.uFocus });
    shader.vertexShader =
      'uniform float uTime; uniform vec3 uFocus;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `vec3 home = instanceMatrix[3].xyz;
        float t = uTime * (0.55 + 0.2 * sin(home.y)) + home.y;
        float a = t * 2.1;
        vec3 transformed = position;
        transformed.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * transformed.yz;
        transformed.xz = mat2(cos(t), sin(t), -sin(t), cos(t)) * transformed.xz;
        float h = 9.0 - mod(t, 9.0);
        vec2 off = mod(home.xz + vec2(0.93, 0.36) * uTime * (1.1 + 0.4 * sin(home.y)) - uFocus.xz + 23.0, 46.0) - 23.0; /* (down the wind) */
        transformed *= smoothstep(0.0, 1.0, min(h, 9.0 - h)) * (1.0 - smoothstep(18.0, 22.0, length(off)));
        vec3 place = vec3(uFocus.x + off.x + 1.5 * sin(t), h, uFocus.z + off.y + 0.8 * cos(t * 1.4));
        transformed *= smoothstep(5.0, 9.0, distance(place, cameraPosition)); /* (none right before the lens) */
        transformed += place - home;`,
      );
  };
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const colors = [0xffbd42, 0xd8c850, 0xe47d2c, 0xa9c04c];
  for (let i = 0; i < count; i++) {
    mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(46 * rng(), 30 * rng(), 46 * rng()));
    mesh.setColorAt(i, new THREE.Color(colors[i % colors.length]));
  }
  mesh.frustumCulled = false;
  return mesh;
}
