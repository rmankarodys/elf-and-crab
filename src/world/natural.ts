import * as THREE from 'three';
import { mulberry32 } from '../util/rng';
import { noiseTexture } from './surface';

/**
 * What makes the Woodland's shapes look grown rather than cut: the wind in the crowns and the reeds, and
 * leaves, bark and stone drawn on the plain facets (from the same noise as the ground, so nothing is loaded).
 */

export interface Wind {
  uTime: { value: number };
}

/** In the instance's own space: how the wind (in the world) pushes `transformed`, by `strength` metres. */
const push = (strength: string) => /* glsl */ `{
  vec3 root = instanceMatrix[3].xyz;
  float gust = sin(uTime * 0.9 + root.x * 0.11 + root.z * 0.07) + 0.4 * sin(uTime * 2.3 + root.x * 0.7);
  vec3 way = vec3(0.9, 0.0, 0.35) * gust * (${strength});
  mat3 turn = mat3(instanceMatrix);
  transformed += (way * turn) / dot(turn[0], turn[0]);
}`;

const TREE = /* glsl */ `#include <begin_vertex>
  {
    float up = clamp(position.y / 9.0, 0.0, 1.5);
    ${push('0.13 * up * up')}
    /* the leaves stir by themselves */
    transformed += aLeaf * 0.045 * vec3(sin(uTime * 2.7 + position.y * 1.9 + position.z), sin(uTime * 2.1 + position.x * 1.7), cos(uTime * 2.4 + position.x + position.y));
  }`;
const STEM = /* glsl */ `#include <begin_vertex>
  ${push('0.09 * position.y * position.y')}`;

/** Trees sway from the root up, and their shadows with them. */
export function swayTree(shader: { vertexShader: string; uniforms: Record<string, unknown> }, wind: Wind): void {
  shader.uniforms.uTime = wind.uTime;
  shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', TREE);
}

/** Ferns, flowers and reeds bend. */
export function swayStem(shader: { vertexShader: string; uniforms: Record<string, unknown> }, wind: Wind): void {
  shader.uniforms.uTime = wind.uTime;
  shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace('#include <begin_vertex>', STEM);
}

/** What a swaying tree's shadow is drawn with. */
export function treeShadow(wind: Wind): THREE.MeshDepthMaterial {
  const mat = new THREE.MeshDepthMaterial();
  mat.customProgramCacheKey = () => 'forest-tree-shadow';
  mat.onBeforeCompile = (shader) => {
    swayTree(shader, wind);
    shader.vertexShader = 'attribute float aLeaf;\n' + shader.vertexShader;
  };
  return mat;
}

/** `vGrain.xyz`: where on the thing this is (m), so what's drawn on it moves with it; `vSide`: which way it faces there. */
export const GRAIN_VERTEX = 'varying vec3 vGrain; varying vec3 vSide;\n';
export const grainAt = (instanced: boolean) =>
  instanced
    ? 'vGrain = position * length(instanceMatrix[1].xyz) + instanceMatrix[3].xzx * 0.37; vSide = normal;'
    : 'vGrain = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)) + modelMatrix[3].xzx * 0.37; vSide = normal;';

const LEAVES = 512;
let leaves: THREE.DataTexture | null = null;
/** A tile (6 m) of leaves lying over each other, as how light it is there (of 1.5). */
function leafTexture(): THREE.DataTexture {
  if (leaves) return leaves;
  const rng = mulberry32(41);
  const light = new Float32Array(LEAVES * LEAVES).fill(0.84);
  // Deepest first: how many to a row, the darkest and the lightest, and how many of them there are.
  for (const [n, dark, bright, share] of [[12, 0.74, 0.96, 1], [14, 0.88, 1.14, 1], [10, 1.12, 1.32, 0.65]]) {
    const cell = LEAVES / n;
    for (let r = 0; r < n; r++)
      for (let c = 0; c < n; c++) {
        const [turn, dx, dy, tone, there] = [rng() * Math.PI * 2, rng(), rng(), rng(), rng()];
        if (there > share) continue;
        const [cx, cy] = [(c + 0.5 * (r % 2) + 0.5 + (dx - 0.5) * 0.24) * cell, (r + 0.5 + (dy - 0.5) * 0.24) * cell];
        const [cos, sin] = [Math.cos(turn) / cell, Math.sin(turn) / cell];
        const reach = Math.ceil(cell * 0.5);
        for (let y = -reach; y <= reach; y++)
          for (let x = -reach; x <= reach; x++) {
            const along = x * cos + y * sin;
            const across = Math.abs(y * cos - x * sin);
            const k = THREE.MathUtils.smoothstep(0.23 * (1 - along * along * 5.6) - across, -0.04, 0.04);
            if (!k) continue;
            const o = ((Math.floor(cy) + y + LEAVES) % LEAVES) * LEAVES + ((Math.floor(cx) + x + LEAVES) % LEAVES);
            light[o] += (dark + (bright - dark) * tone - light[o]) * k;
          }
      }
  }
  leaves = new THREE.DataTexture(Uint8Array.from(light, (v) => (v / 1.5) * 255), LEAVES, LEAVES, THREE.RedFormat);
  leaves.wrapS = leaves.wrapT = THREE.RepeatWrapping;
  leaves.magFilter = THREE.LinearFilter;
  leaves.minFilter = THREE.LinearMipmapLinearFilter;
  leaves.generateMipmaps = true;
  leaves.anisotropy = 2;
  leaves.needsUpdate = true;
  return leaves;
}

/** What `GRAIN` draws from. */
export const grainUniforms = () => ({ uGrain: { value: noiseTexture() }, uLeaves: { value: leafTexture() } });

export const GRAIN = /* glsl */ `
varying vec3 vGrain; varying vec3 vSide;
uniform sampler2D uGrain, uLeaves;
vec2 flatOn(vec3 p, vec3 n) { vec3 a = abs(n); return a.y > a.x && a.y > a.z ? p.xz : a.x > a.z ? p.zy : p.xy; }
/* leaves over leaves: the deep ones dark, the outer ones catching the light */
vec3 leafy(vec3 col) {
  vec2 p = flatOn(vGrain, vSide);
  float shade = texture2D(uLeaves, p / 6.0).r * 1.5 + 0.2 * (texture2D(uGrain, p / 7.0).r - 0.5);
  return col * shade * mix(vec3(1.0), vec3(1.06, 1.03, 0.82), clamp(shade - 1.0, 0.0, 0.3) * 3.0);
}
/* bark: long furrows round the trunk (\`girth\`: its radius, m) */
vec3 barky(vec3 col, float girth) {
  float round = atan(vSide.z, vSide.x) * girth + (vGrain.x * vSide.z - vGrain.z * vSide.x);
  float bend = (texture2D(uGrain, vGrain.yx / 9.0).r - 0.5) * 0.25;
  float furrow = texture2D(uGrain, vec2((round + bend) / 1.5, vGrain.y / 13.0)).a * 0.5 + texture2D(uGrain, vec2((round + bend) / 3.2, vGrain.y / 24.0) + 0.3).r * 0.9;
  float worn = texture2D(uGrain, vec2(round / 6.0, vGrain.y / 8.0)).r;
  return col * (0.72 + 0.45 * smoothstep(0.42, 0.85, furrow)) * (0.82 + 0.36 * worn);
}
/* stone: worn blotches and a few cracks; moss on what faces up */
vec3 stony(vec3 col, float moss) {
  vec2 p = flatOn(vGrain, vSide);
  vec4 big = texture2D(uGrain, p / 5.3);
  vec4 small = texture2D(uGrain, p.yx / 1.7 + 0.2);
  col *= (0.74 + 0.5 * big.r) * (0.86 + 0.26 * small.a) * mix(0.62, 1.0, smoothstep(0.0, 0.05, big.g));
  float green = moss * smoothstep(0.35, 0.8, vSide.y + (big.r - 0.5) * 1.6);
  return mix(col, vec3(0.1, 0.17, 0.035) * (0.7 + 0.6 * small.b), green * 0.85);
}
`;

const DRAWN = {
  leaf: 'leafy(diffuseColor.rgb)',
  stone: 'stony(diffuseColor.rgb, 0.0)',
  mossy: 'stony(diffuseColor.rgb, 1.0)',
  bark: 'barky(diffuseColor.rgb, 1.7)',
};

/** Draws leaves, stone or bark on a plain material's facets. */
export function grown(mat: THREE.MeshStandardMaterial, as: keyof typeof DRAWN): THREE.MeshStandardMaterial {
  mat.customProgramCacheKey = () => `grown-${as}`;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, grainUniforms());
    shader.vertexShader = GRAIN_VERTEX + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n${grainAt(true)}\n#else\n${grainAt(false)}\n#endif`);
    shader.fragmentShader = GRAIN + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = ${DRAWN[as]};`);
  };
  return mat;
}
