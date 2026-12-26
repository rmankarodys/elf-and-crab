import { HILL_UNIFORMS } from '../world/hills';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * The cartoon look: banded "toon" shading plus a dark outline, to match the creature
 * illustrations. Outlines are the classic inverted hull — a copy of each mesh drawn back-faces
 * only, pushed out along its normals — with the push scaled by distance to the camera, so the line
 * keeps the same width on screen up close, and is capped in world size so it stays light from far away.
 */

/** Light bands: shadow, mid, lit. */
function gradientMap(): THREE.DataTexture {
  const tones = new Uint8Array([125, 195, 255]);
  const tex = new THREE.DataTexture(tones, tones.length, 1, THREE.RedFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

let sharedGradient: THREE.DataTexture | null = null;

/** Outline width as an angle (radians of view; ~4 px on a 1080p screen up close)… */
const OUTLINE_WIDTH = 0.0055;
/** …but never thicker than this in the world (metres), so it stays light from the far game camera. */
const OUTLINE_MAX = 0.04;
const OUTLINE_COLOR = new THREE.Color(0x1d1410);

function outlineMaterial(width = OUTLINE_WIDTH, max = OUTLINE_MAX): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { ...HILL_UNIFORMS, uWidth: { value: width }, uMax: { value: max }, uColor: { value: OUTLINE_COLOR } },
    vertexShader: /* glsl */ `
      #include <common>
      uniform float uWidth;
      uniform float uMax;
      varying float vFar;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        mv.xyz += (viewMatrix * vec4(0.0, hillLift(modelMatrix, modelMatrix * vec4(position, 1.0)), 0.0, 0.0)).xyz;
        vec3 n = normalize(normalMatrix * normal);
        mv.xyz += n * min(uWidth * max(-mv.z, 0.5), uMax);
        vFar = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      varying float vFar;
      // (Far off, the fog has the creature: its outline mustn't be left hanging there.)
      void main() { if (vFar > 48.0) discard; gl_FragColor = vec4(uColor, 1.0); }`,
    side: THREE.BackSide,
  });
}

/** Toon shading for parts built in code with their colours in the vertices (and maybe a drawn face). */
export function paintMaterial(map: THREE.Texture | null = null): THREE.MeshToonMaterial {
  sharedGradient ??= gradientMap();
  return new THREE.MeshToonMaterial({ vertexColors: true, map, gradientMap: sharedGradient });
}

/** The rim's colour: daylight catching a creature's upper edges, so it stands out from the ground. */
const RIM = new THREE.Color(0.5, 0.52, 0.42);

/**
 * A sculpted monster's own material: toon shading, a rim of light along its upper edges, and `userData.gone`
 * (0 … 1), how much of it has crumbled away, with embers of `userData.ember` along the edge.
 */
export function creatureMaterial(): THREE.MeshToonMaterial {
  const mat = paintMaterial();
  const gone = { value: 0 };
  const ember = { value: new THREE.Color(1.2, 0.75, 0.3) };
  Object.assign(mat.userData, { gone, ember });
  mat.customProgramCacheKey = () => 'creature';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uGone: gone, uEmber: ember, uRim: { value: RIM } });
    shader.vertexShader = 'varying vec3 vSpot;\n' + shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;');
    shader.fragmentShader =
      `varying vec3 vSpot; uniform float uGone; uniform vec3 uEmber, uRim;
      float speck(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float lumps(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        vec2 o = vec2(0.0, 1.0);
        return mix(mix(mix(speck(i), speck(i + o.yxx), f.x), mix(speck(i + o.xyx), speck(i + o.yyx), f.x), f.y),
          mix(mix(speck(i + o.xxy), speck(i + o.yxy), f.x), mix(speck(i + o.xyy), speck(i + o.yyy), f.x), f.y), f.z);
      }\n` +
      shader.fragmentShader
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float left = 1.0;
        if (uGone > 0.0) { left = lumps(vSpot * 7.0) * 0.75 + lumps(vSpot * 19.0) * 0.25 - uGone; if (left < 0.0) discard; }`)
        .replace('#include <opaque_fragment>', `float rim = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
        outgoingLight += (diffuseColor.rgb + 0.05) * uRim * smoothstep(0.6, 0.72, rim) * smoothstep(-0.1, 0.5, normal.y);
        if (uGone > 0.0) outgoingLight = mix(uEmber, outgoingLight, smoothstep(0.02, 0.1, left));
        #include <opaque_fragment>`);
  };
  return mat;
}

let sharedOutline: THREE.ShaderMaterial | null = null;

/** The outline every sculpted monster shares. */
export function monsterOutline(): THREE.ShaderMaterial {
  return (sharedOutline ??= outlineMaterial());
}

/** The sculpted heroes' outline: a little lighter than the monsters', who are bigger. */
export function heroOutline(): THREE.ShaderMaterial {
  return outlineMaterial(0.0036, 0.02);
}

/** A finer outline than the monsters', for hulls that already have a little thickness of their own. */
export function inkMaterial(): THREE.ShaderMaterial {
  return outlineMaterial(0.0016, 0.014);
}

/**
 * Gives every mesh under `root` toon shading (keeping its colour and glow) and an outline, except
 * meshes whose names match `noOutline` (small face details would turn into blobs).
 */
export function toonify(root: THREE.Object3D, noOutline: RegExp): void {
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh && !o.userData.outline) meshes.push(o);
  });
  toonifyMeshes(meshes, noOutline);
}

/** Small parts and face details on the monsters that shouldn't get an outline. */
export const MONSTER_NO_OUTLINE =
  /eye|pupil|shine|brow|nostril|nose_hole|mouth|tooth|fang|tusk|rib_mark|stitch|cap_spot|blue_mark|bowstring|arrow_feather|shell_seam|goggle|clock_hand|face_glow|drop|spore|finger|thumb|bristle|^thorn_?\d|claw|spot/;

const vcKeys = new WeakMap<THREE.Material, object>();
/** A stand-in cache key for "this material, with vertex colours". */
function vertexColored(m: THREE.Material): object {
  let k = vcKeys.get(m);
  if (!k) vcKeys.set(m, (k = {}));
  return k;
}

/** `toonify` for a loose set of meshes (e.g. a model's parts, before they're rigged). */
export function toonifyMeshes(meshes: Iterable<THREE.Mesh>, noOutline: RegExp): void {
  sharedGradient ??= gradientMap();
  const toon = new Map<THREE.Material, THREE.MeshToonMaterial>();
  const outline = outlineMaterial();
  for (const mesh of meshes) {
    const src = mesh.material as THREE.MeshStandardMaterial;
    // Delivered models carry their colours in the vertices (scripts/models/prepare-hero.mjs).
    const vertexColors = !!mesh.geometry.getAttribute('color');
    const key = (vertexColors ? vertexColored(src) : src) as THREE.Material;
    let mat = toon.get(key);
    if (!mat) {
      mat = new THREE.MeshToonMaterial({ color: src.color, emissive: src.emissive, emissiveIntensity: src.emissiveIntensity, gradientMap: sharedGradient, side: src.side, vertexColors });
      if (src.transparent) {
        // Glass and water stay see-through.
        mat.transparent = true;
        mat.opacity = src.opacity;
        mat.depthWrite = false;
      }
      toon.set(key, mat);
    }
    mesh.material = mat;
    if (noOutline.test(mesh.name)) continue;
    const hull = new THREE.Mesh(hullGeometry(mesh.geometry), outline);
    hull.userData.outline = true;
    hull.castShadow = false;
    hull.receiveShadow = false;
    hull.raycast = () => {};
    mesh.add(hull);
  }
}

/**
 * The hull is pushed out along its normals. Faceted (flat-shaded, unindexed) models have a normal per
 * face, which would split the hull into loose triangles with gaps at every edge — so for those the
 * hull gets welded vertices and smooth normals.
 */
function hullGeometry(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  if (geo.index) return geo;
  const pos = new THREE.BufferGeometry();
  pos.setAttribute('position', geo.getAttribute('position'));
  const welded = mergeVertices(pos, 1e-4);
  welded.computeVertexNormals();
  return welded;
}

/**
 * Joins the toonified meshes under each joint of `root` into one (their colours go into the
 * vertices), and their outlines into another: a creature of a hundred parts is then drawn in a few
 * dozen goes. `keep`: parts that move by themselves.
 */
export function mergeParts(root: THREE.Object3D, keep: readonly THREE.Object3D[] = []): void {
  const joints: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) joints.push(o);
  });
  for (const joint of joints) {
    const groups = new Map<string, THREE.Mesh<THREE.BufferGeometry, THREE.MeshToonMaterial>[]>();
    for (const o of joint.children) {
      if (!(o instanceof THREE.Mesh) || keep.includes(o) || !(o.material instanceof THREE.MeshToonMaterial) || o.material.transparent || o.material.map || !o.geometry.getAttribute('normal')) continue;
      if (o.children.some((c) => !c.userData.outline)) continue;
      const m = o.material;
      const glow = m.emissiveIntensity > 0 && m.emissive.getHex() !== 0 ? `${m.emissive.getHex()}x${m.emissiveIntensity}` : '';
      const key = [glow, m.side, o.castShadow, o.receiveShadow, o.renderOrder].join();
      groups.set(key, [...(groups.get(key) ?? []), o]);
    }
    const hulls: THREE.BufferGeometry[] = [];
    let ink: THREE.Material | null = null;
    for (const meshes of groups.values()) {
      const painted = meshes.map((mesh) => {
        mesh.updateMatrix();
        for (const hull of mesh.children as THREE.Mesh[]) {
          ink = hull.material as THREE.Material;
          hull.updateMatrix();
          hulls.push(plain(hull.geometry, false).applyMatrix4(hull.matrix).applyMatrix4(mesh.matrix));
        }
        const g = plain(mesh.geometry, mesh.material.vertexColors);
        const { color } = mesh.material;
        const at = g.getAttribute('position').count;
        const own = g.getAttribute('color') as THREE.BufferAttribute | undefined;
        const c = new Float32Array(at * 3);
        for (let i = 0; i < at; i++) {
          c[i * 3] = color.r * (own?.getX(i) ?? 1);
          c[i * 3 + 1] = color.g * (own?.getY(i) ?? 1);
          c[i * 3 + 2] = color.b * (own?.getZ(i) ?? 1);
        }
        g.setAttribute('color', new THREE.BufferAttribute(c, 3));
        return g.applyMatrix4(mesh.matrix);
      });
      const first = meshes[0];
      const material = first.material.clone();
      material.color.setHex(0xffffff);
      material.vertexColors = true;
      const one = new THREE.Mesh(mergeGeometries(painted), material);
      one.castShadow = first.castShadow;
      one.receiveShadow = first.receiveShadow;
      one.renderOrder = first.renderOrder;
      joint.remove(...meshes);
      joint.add(one);
    }
    if (!hulls.length || !ink) continue;
    const hull = new THREE.Mesh(mergeGeometries(hulls), ink);
    hull.userData.outline = true;
    hull.raycast = () => {};
    joint.add(hull);
  }
}

/** A copy with just its shape (and colours), unindexed, so any can be joined with any. */
function plain(geo: THREE.BufferGeometry, colors: boolean): THREE.BufferGeometry {
  const from = geo.index ? geo.toNonIndexed() : geo;
  const g = new THREE.BufferGeometry();
  for (const name of colors ? ['position', 'normal', 'color'] : ['position', 'normal']) g.setAttribute(name, from.getAttribute(name).clone());
  return g;
}
