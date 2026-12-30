import * as THREE from 'three';
import { GRAIN, GRAIN_VERTEX, grainAt, grainUniforms, swayStem, swayTree, treeShadow, type Wind } from './natural';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../util/rng';

/**
 * The Woodland's trees: tall oaks, pines, birches and ancient giants, their crowns above your head.
 * Thousands stand in a level, so each kind is one shape drawn many times, in squares that are only
 * drawn when near. A tree in the way of the camera loses its crown (and, right in front of the hero,
 * its trunk down to the knee) for as long as it is.
 */
export type TreeKind = 'oak' | 'oak2' | 'pine' | 'birch' | 'ancient';

export interface Tree {
  kind: TreeKind;
  x: number;
  z: number;
  scale: number;
  turn: number;
  /** The leaves' colour. */
  leaf: THREE.Color;
}

/** Trees are drawn in squares this wide (m), out to this far from the focus. */
const SQUARE = 24;
const FAR = 84;
/** On a tablet, trees further off than this are drawn in few faces (and so are all their shadows). */
const PLAIN = 44;

const c = new THREE.Color();

/** Paints a part: its colour from bottom to top, a little uneven, and whether it is leaves (tinted per tree). */
function paint(geo: THREE.BufferGeometry, low: number, high: number, leaf: boolean, rng: () => number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  const p = g.getAttribute('position');
  const color = new Float32Array(p.count * 3);
  const [a, b] = [new THREE.Color(low), new THREE.Color(high)];
  for (let i = 0; i < p.count; i += 3) {
    // One shade a face.
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
    c.lerpColors(a, b, (y - min.y) / (max.y - min.y || 1)).multiplyScalar(0.93 + rng() * 0.14);
    for (let k = 0; k < 3; k++) c.toArray(color, (i + k) * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  // (A clump of leaves is moved by the wind as one piece, round its middle.)
  const mid = min.clone().add(max).multiplyScalar(0.5);
  g.setAttribute('aClump', new THREE.BufferAttribute(new Float32Array(p.count * 3).map((_, i) => (leaf ? mid.getComponent(i % 3) : 0)), 3));
  g.setAttribute('aLeaf', new THREE.BufferAttribute(new Float32Array(p.count).fill(leaf ? 1 : 0), 1));
  return g;
}

/** A lump of leaves: a ball pushed in and out. */
function clump(r: number, x: number, y: number, z: number, rng: () => number, squash = 0.78, faces = 1): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, faces);
  const p = g.getAttribute('position');
  const [a, b] = [rng() * 6, rng() * 6];
  for (let i = 0; i < p.count; i++) {
    // (The same push for every copy of a corner, so it stays closed.)
    const [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)];
    const k = r * (1 + 0.13 * Math.sin(px * 5.1 + a) + 0.13 * Math.sin(pz * 4.7 + py * 3.3 + b));
    p.setXYZ(i, px * k, py * k * squash, pz * k);
  }
  return g.translate(x, y, z);
}

/** A trunk from the ground to `h`, flaring into roots. */
function trunk(h: number, top: number, foot: number, roots: number, rng: () => number, bend = 0.25): THREE.BufferGeometry[] {
  const g = new THREE.CylinderGeometry(top, foot, h, 8, 4).translate(0, h / 2, 0);
  const p = g.getAttribute('position');
  const [bx, bz] = [(rng() - 0.5) * bend, (rng() - 0.5) * bend];
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / h;
    p.setX(i, p.getX(i) + Math.sin(t * 3) * bx);
    p.setZ(i, p.getZ(i) + Math.sin(t * 3) * bz);
  }
  const parts = [g];
  for (let i = 0; i < roots; i++) {
    const a = (i / roots) * Math.PI * 2 + rng() * 0.7;
    const len = foot * (2 + rng() * 0.8);
    parts.push(new THREE.ConeGeometry(foot * 0.42, len, 5).rotateX(Math.PI / 2 + 0.42).translate(0, foot * 0.35, foot * 0.7 + len * 0.28).rotateY(a));
  }
  return parts;
}

/** A bough from the trunk out to a clump. */
function bough(y: number, x: number, ty: number, z: number, r: number): THREE.BufferGeometry {
  const from = new THREE.Vector3(0, y, 0);
  const to = new THREE.Vector3(x, ty, z);
  const way = to.clone().sub(from);
  const g = new THREE.CylinderGeometry(r * 0.5, r, way.length(), 5).translate(0, way.length() / 2, 0);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate(0, y, 0);
}

const MOSS = 0x57802c;

type Spots = readonly (readonly [number, number, number, number])[];
/** Where the clumps of a crown are (x, y, z) and how big. */
const CROWNS: Record<Exclude<TreeKind, 'pine'>, Spots> = {
  oak: [[0, 6.9, 0, 1.9], [1.7, 5.8, 0.5, 1.45], [-1.5, 5.9, 0.8, 1.5], [0.2, 5.7, -1.7, 1.4], [-0.5, 5.5, 1.8, 1.15]],
  oak2: [[0.2, 8, 0, 1.7], [1.4, 6.5, -0.7, 1.35], [-1.5, 6.9, -0.4, 1.4], [0.3, 6.3, 1.5, 1.3], [-0.9, 5.2, 1.2, 0.8]],
  birch: [[0, 8, 0, 1.25], [0.75, 6.9, 0.4, 1.05], [-0.8, 6.6, -0.3, 1.05], [0.1, 5.9, -0.8, 0.8], [-0.2, 5.6, 0.8, 0.75]],
  ancient: [[0, 10.9, 0, 2.9], [3.1, 9.3, 0.6, 2.2], [-2.9, 9.5, 1.2, 2.3], [0.5, 9.1, -3.1, 2.2], [-0.8, 8.9, 3.2, 2], [2.2, 7.9, 2.6, 1.3], [-2.4, 8.1, -2.2, 1.5]],
};

function treeGeometry(kind: TreeKind): THREE.BufferGeometry {
  const rng = mulberry32({ oak: 11, oak2: 23, pine: 37, birch: 41, ancient: 59 }[kind]);
  const parts: THREE.BufferGeometry[] = [];
  const wood = (list: THREE.BufferGeometry[], low: number, high: number) => list.forEach((g) => parts.push(paint(g, low, high, false, rng)));
  // (Leaves are painted in greys: each tree brings its own colour. Dark underneath, sunlit on top.)
  const leaves = (g: THREE.BufferGeometry, low = 0x7c7c7c, high = 0xffffff) => parts.push(paint(g, low, high, true, rng));
  switch (kind) {
    case 'oak':
    case 'oak2': {
      const h = kind === 'oak' ? 5.4 : 6.3;
      wood(trunk(h, 0.26, 0.46, 5, rng), 0x7d6638, 0xa87a4a);
      const spots = CROWNS[kind];
      wood(spots.slice(1).map(([x, y, z]) => bough(h * 0.72, x * 0.8, y - 0.3, z * 0.8, 0.15)), 0x946a40, 0xa87a4a);
      for (const [x, y, z, r] of spots) leaves(clump(r, x, y, z, rng));
      break;
    }
    case 'pine':
      wood(trunk(9, 0.12, 0.4, 4, rng, 0.1), 0x70523a, 0x8f6644);
      for (let i = 0; i < 5; i++) {
        const w = 2.3 - i * 0.4;
        const g = new THREE.ConeGeometry(w, 2.7 - i * 0.18, 9, 1).translate(0, 4.4 + i * 1.5, 0).rotateY(i * 0.9);
        const p = g.getAttribute('position');
        // A ragged hem.
        for (let k = 0; k < p.count; k++) if (p.getY(k) < 3.3 + i * 1.6) p.setY(k, p.getY(k) - 0.28 * Math.abs(Math.sin(Math.atan2(p.getZ(k), p.getX(k)) * 4.5)));
        leaves(g, 0x6a6a6a, 0xf4f4f4);
      }
      break;
    case 'birch':
      wood(trunk(6.6, 0.13, 0.25, 3, rng, 0.5), 0xc9c2b0, 0xe6e1d4);
      // Dark bands on the bark.
      for (let i = 0; i < 6; i++) wood([new THREE.CylinderGeometry(0.236 - i * 0.017, 0.24 - i * 0.017, 0.09, 8, 1, true, rng() * 6, 2.6).translate(0, 0.8 + i * 0.85, 0)], 0x3c362e, 0x3c362e);
      for (const [x, y, z, r] of CROWNS.birch) leaves(clump(r, x, y, z, rng, 1), 0x8c8c8c);
      break;
    case 'ancient': {
      // One of the old ones: a mossy trunk three men couldn't reach round, great roots, a roof of leaves.
      const h = 8.5;
      wood(trunk(h, 0.85, 1.35, 8, rng, 0.6), 0x7a6640, 0xac7e4c);
      for (let i = 0; i < 7; i++) {
        const a = rng() * 6.3;
        const y = 0.25 + rng() * 2.6;
        const r = 1.28 - y * 0.055;
        wood([clump(0.42 + rng() * 0.3, Math.sin(a) * r, y, Math.cos(a) * r, rng, 0.7)], MOSS, 0x86b03c);
      }
      const spots = CROWNS.ancient;
      wood(spots.slice(1).map(([x, y, z]) => bough(h * 0.66, x * 0.85, y - 0.4, z * 0.85, 0.34)), 0x946c42, 0xac7e4c);
      for (const [x, y, z, r] of spots) leaves(clump(r, x, y, z, rng));
      break;
    }
  }
  const g = mergeGeometries(parts.map((q) => (q.index ? q.toNonIndexed() : q)))!;
  for (const q of parts) q.dispose();
  return g;
}

/** How wide a tree's crown is (m), for telling what's in the way. */
const CROWN: Record<TreeKind, number> = { oak: 2.6, oak2: 2.4, pine: 2, birch: 1.6, ancient: 4.8 };
const TRUNK: Record<TreeKind, number> = { oak: 0.45, oak2: 0.45, pine: 0.4, birch: 0.25, ancient: 1.4 };

/**
 * Leaves take the tree's own colour; crown and trunk thin out by `aClear` (x: crown, y: trunk),
 * in a fine speckle, so nothing needs sorting or turns to glass.
 */
function treeMaterial(wind: Wind): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
  mat.customProgramCacheKey = () => 'forest-tree';
  mat.onBeforeCompile = (shader) => {
    swayTree(shader, wind);
    Object.assign(shader.uniforms, grainUniforms());
    shader.vertexShader =
      GRAIN_VERTEX +
      'attribute float aLeaf; attribute vec2 aClear; varying vec4 vClear;\n' +
      shader.vertexShader.replace(
        '#include <color_vertex>',
        `#include <color_vertex>
        vColor.rgb = color * mix(vec3(1.0), instanceColor, aLeaf);
        ${grainAt(true)}
        vClear = vec4(aClear, aLeaf, position.y * length(instanceMatrix[1].xyz));`,
      );
    shader.fragmentShader =
      GRAIN +
      'varying vec4 vClear;\n' +
      shader.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vClear.z > 0.5 ? leafy(diffuseColor.rgb) : barky(diffuseColor.rgb, 0.5);')
        // Sunlight comes through leaves: their shaded sides glow a little instead of going black.
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += step(0.5, vClear.z) * diffuseColor.rgb * vec3(0.3, 0.34, 0.12);')
        .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        {
          float gone = max(vClear.x * max(step(0.5, vClear.z), smoothstep(3.3, 4.3, vClear.w)), vClear.y * smoothstep(0.7, 1.2, vClear.w));
          if (gone > 0.003 && gone > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.002) discard;
        }`,
      );
  };
  return mat;
}

/** The same tree from far away: a bare trunk and its crown, in few faces. */
function plainTree(kind: TreeKind): THREE.BufferGeometry {
  const rng = mulberry32(7);
  const [h, top, foot, low, high] = ({ oak: [5.4, 0.26, 0.46, 0x7d6638, 0xa87a4a], oak2: [6.3, 0.26, 0.46, 0x7d6638, 0xa87a4a], pine: [9, 0.12, 0.4, 0x70523a, 0x8f6644], birch: [6.6, 0.13, 0.25, 0xc9c2b0, 0xe6e1d4], ancient: [8.5, 0.85, 1.35, 0x7a6640, 0xac7e4c] } as const)[kind];
  const parts = [paint(new THREE.CylinderGeometry(top, foot, h, 5, 1, true).translate(0, h / 2, 0), low, high, false, rng)];
  if (kind === 'pine') {
    for (let i = 0; i < 5; i++) parts.push(paint(new THREE.ConeGeometry(2.3 - i * 0.4, 2.7 - i * 0.18, 6).translate(0, 4.3 + i * 1.5, 0).rotateY(i * 0.9), 0x6a6a6a, 0xf4f4f4, true, rng));
  } else {
    for (const [x, y, z, r] of CROWNS[kind]) parts.push(paint(clump(r * 1.06, x, y, z, rng, kind === 'birch' ? 1 : 0.78, 0), kind === 'birch' ? 0x8c8c8c : 0x7c7c7c, 0xffffff, true, rng));
  }
  const g = mergeGeometries(parts)!;
  for (const q of parts) q.dispose();
  return g;
}

interface Stand {
  mesh: THREE.InstancedMesh;
  clear: THREE.InstancedBufferAttribute;
  trees: Tree[];
  /** On a tablet: how much of its shape is the full tree; the rest is the plain one. */
  full: number;
  x: number;
  z: number;
}

export class Forest {
  readonly group = new THREE.Group();
  private readonly stands: Stand[] = [];
  private readonly material: THREE.MeshStandardMaterial;

  /** `light`: a tablet, which gets plain trees far off, and plain shadows. */
  constructor(trees: readonly Tree[], wind: Wind = { uTime: { value: 0 } }, light = false) {
    this.material = treeMaterial(wind);
    const shadow = treeShadow(wind);
    const by = new Map<string, Tree[]>();
    for (const t of trees) {
      const k = `${t.kind}:${Math.floor(t.x / SQUARE)}:${Math.floor(t.z / SQUARE)}`;
      const list = by.get(k);
      if (list) list.push(t);
      else by.set(k, [t]);
    }
    const shapes = new Map<TreeKind, { geo: THREE.BufferGeometry; full: number }>();
    const [m4, q, up, at, size] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Vector3()];
    for (const list of by.values()) {
      const { kind } = list[0];
      let shape = shapes.get(kind);
      if (!shape) {
        const tree = treeGeometry(kind);
        shapes.set(kind, (shape = { geo: light ? mergeGeometries([tree, plainTree(kind)])! : tree, full: light ? tree.getAttribute('position').count : 0 }));
      }
      // (The shape is shared; only the clearing is each stand's own.)
      const geo = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(shape.geo.attributes)) geo.setAttribute(name, a);
      const clear = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 2), 2);
      clear.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aClear', clear);
      const mesh = new THREE.InstancedMesh(geo, this.material, list.length);
      let [sx, sz] = [0, 0];
      list.forEach((t, i) => {
        mesh.setMatrixAt(i, m4.compose(at.set(t.x, 0, t.z), q.setFromAxisAngle(up, t.turn), size.setScalar(t.scale)));
        mesh.setColorAt(i, t.leaf);
        sx += t.x;
        sz += t.z;
      });
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.customDepthMaterial = shadow;
      const { full } = shape;
      if (full) {
        // (Its shadow is always the plain tree's: that part of the shape is chosen just for that.)
        const [before, after] = [mesh.onBeforeShadow, mesh.onAfterShadow];
        let was = { start: 0, count: full };
        geo.setDrawRange(0, full);
        mesh.onBeforeShadow = function (...a) {
          before.apply(this, a);
          was = { start: geo.drawRange.start, count: geo.drawRange.count };
          geo.setDrawRange(full, Infinity);
        };
        mesh.onAfterShadow = function (...a) {
          geo.setDrawRange(was.start, was.count);
          after.apply(this, a);
        };
      }
      mesh.computeBoundingSphere();
      this.group.add(mesh);
      this.stands.push({ mesh, clear, trees: list, full, x: sx / list.length, z: sz / list.length });
    }
  }

  /** Draws only the squares near (x, z). */
  cull(x: number, z: number): void {
    for (const s of this.stands) {
      const d = Math.max(Math.abs(s.x - x), Math.abs(s.z - z));
      s.mesh.visible = d < FAR;
      if (s.full) s.mesh.geometry.setDrawRange(d < PLAIN ? 0 : s.full, d < PLAIN ? s.full : Infinity);
    }
  }

  /** Clears the crowns between the camera and what it follows, and trunks right in front of it. */
  clearView(camera: THREE.Vector3, focus: THREE.Vector3, dt: number): void {
    const [lx, lz] = [camera.x - focus.x, camera.z - focus.z];
    const len = Math.hypot(lx, lz) || 1;
    const ease = 1 - Math.exp(-9 * dt);
    for (const s of this.stands) {
      if (Math.abs(s.x - focus.x) > 60 || Math.abs(s.z - focus.z) > 60) continue;
      const a = s.clear.array as Float32Array;
      let changed = false;
      s.trees.forEach((t, i) => {
        const [dx, dz] = [t.x - focus.x, t.z - focus.z];
        const along = (dx * lx + dz * lz) / len;
        const aside = Math.abs(dx * lz - dz * lx) / len;
        const crown = CROWN[t.kind] * t.scale;
        // What the camera looks through widens toward it.
        const near = Math.max(0, Math.min(1, along / len));
        const wasClear = a[i * 2] > 0.5 ? 0.6 : 0; // (no flicker at the edge of it)
        const hides = along > -crown - 0.5 - wasClear && along < len + crown + 2 && aside < crown + 1.2 + 4.5 * near + wasClear;
        const front = along > 0 && along < len && aside < TRUNK[t.kind] * t.scale + 0.8 + (a[i * 2 + 1] > 0.5 ? 0.3 : 0);
        for (const [k, on] of [[i * 2, hides], [i * 2 + 1, front]] as const) {
          const want = on ? 1 : 0;
          if (a[k] === want) continue;
          a[k] += (want - a[k]) * ease;
          if (Math.abs(a[k] - want) < 0.02) a[k] = want;
          changed = true;
        }
      });
      if (changed) s.clear.needsUpdate = true;
    }
  }
}

/** Which tree grows somewhere, and how it looks: mostly green, a few turning gold. */
export function someTree(rng: () => number, x: number, z: number, ancient = false): Tree {
  const k = rng();
  const kind: TreeKind = ancient ? 'ancient' : k < 0.34 ? 'oak' : k < 0.62 ? 'oak2' : k < 0.86 ? 'pine' : 'birch';
  const gold = rng();
  const leaf = new THREE.Color();
  if (kind === 'pine') leaf.setHSL(0.38 + (rng() - 0.5) * 0.06, 0.5, 0.2 + rng() * 0.07);
  else if (kind === 'birch') leaf.setHSL(gold < 0.35 ? 0.14 : 0.23 + rng() * 0.04, 0.58, 0.38);
  else if (gold < 0.07) leaf.setHSL(0.12 + rng() * 0.03, 0.62, 0.4);
  else leaf.setHSL(0.285 + (rng() - 0.5) * 0.09, 0.62, 0.23 + rng() * 0.11);
  return { kind, x, z, scale: (ancient ? 0.9 : 0.82) + rng() * (ancient ? 0.3 : 0.45), turn: rng() * Math.PI * 2, leaf };
}

/** Lit from above on both faces (a frond's underside would turn black). */
export function fernMaterial(wind: Wind): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => 'forest-fern';
  mat.onBeforeCompile = (shader) => {
    swayStem(shader, wind);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  return mat;
}

/** Ferns under the trees: arching fronds, to walk through. */
export function fernGeometry(): THREE.BufferGeometry {
  const rng = mulberry32(5);
  const points: number[] = [];
  const color: number[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng() * 0.4;
    const len = 0.75 + rng() * 0.35;
    const [ux, uz] = [Math.cos(a), Math.sin(a)];
    // A frond: a narrow leaf in three steps, rising and drooping at its tip.
    const row = [[0, 0.02, 0.02], [0.4, 0.42, 0.15], [0.75, 0.5, 0.11], [1, 0.36, 0]].map(([d, y, w]) => [d * len, y * len * 1.3, w] as const);
    for (let k = 0; k < 3; k++) {
      const [[d0, y0, w0], [d1, y1, w1]] = [row[k], row[k + 1]];
      const at = (d: number, y: number, w: number) => [ux * d - uz * w, y, uz * d + ux * w];
      for (const v of [at(d0, y0, -w0), at(d1, y1, -w1), at(d1, y1, w1), at(d0, y0, -w0), at(d1, y1, w1), at(d0, y0, w0)]) points.push(...v);
      const s = 0.55 + k * 0.2;
      for (let v = 0; v < 6; v++) color.push(s, s, s);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(points.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); // lit like the ground
  return g;
}
