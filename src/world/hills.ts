import { MILL, TOWER } from './annexes';
import * as THREE from 'three';
import { TILE } from '../game/walkmap';
import { heightOf, raised, RIM, type Storey } from './storey';
import { mulberry32 } from '../util/rng';
import type { Level, LevelTheme } from './levelgen';
import { CLIMB } from './outposts';
import { pastBank, RIVER_WIDTH } from './river';

/**
 * Hills and valleys. The game itself is played on a flat map (walking, aiming, arrows and monsters never
 * ask how high anything is); the land is raised only as it's drawn. Every material's shader lifts each
 * point by the height of the land under it, so the ground, the trees on it, whoever walks there, the
 * rings painted on it all follow it together. (Shots don't: they fly straight over it, game/flight.ts.) (Whoever walks there rises in one
 * piece, see `solid`: lifted point by point, a body would be pulled askew on a slope.) Heights are measured from where the
 * camera's hero stands, so that one is always at 0 and the camera needn't know either.
 *
 * The heights come from the level's seed: the tablet makes the same hills.
 */

/** How the land lies in each kind of level: metres up and down, how wide its hills are, and whether the halls are level floors with ramps between. */
const LAND: Record<LevelTheme['layout'], { rise: number; wide: number; terraces?: boolean; islands?: boolean } | null> = {
  forest: { rise: 6.5, wide: 58 },
  cavern: { rise: 3.6, wide: 46 },
  crypt: { rise: 0, wide: 60 }, // (built level: only its stairs lead up and down)
  fortress: { rise: 3.4, wide: 60, terraces: true },
  open: { rise: 3.4, wide: 34, islands: true },
  halls: { rise: 5, wide: 60, terraces: true },
  lair: { rise: 1.8, wide: 50 },
  practice: null,
};
/** No slope is steeper than this (m up per m). */
export const STEEPEST = 0.42;
/** Nor is any ramp up to the upper storey (they rise 3 m over 10): a sharper step than this is a ledge. */
export const RAMP = 0.35;
/** What needs level ground round it. */
const LEVEL_PROPS = new Set(['pool', 'lavapit', 'throne', 'sarcophagus', 'tent', 'campfire', 'boiler', 'landmark']);

const UPRIGHT = new Set(['pillar', 'spire', 'brazier']);

export interface Hills {
  cols: number;
  rows: number;
  originX: number;
  originZ: number;
  /** The height at every corner of the tiles, row by row. */
  at: Float32Array;
  /** How high the river's water stands. */
  water?: number;
  /** The upper storey: that much on top of all this, with sheer sides. */
  storey?: Storey;
}

/** Smooth noise, −1 … 1, its bumps `wide` m apart. */
function rolling(rng: () => number, wide: number): (x: number, z: number) => number {
  const lattice = Float32Array.from({ length: 1024 }, () => rng() * 2 - 1);
  const at = (i: number, j: number) => lattice[(((i % 32) + 32) % 32) * 32 + (((j % 32) + 32) % 32)];
  const s = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, z) => {
    const [fx, fz] = [x / wide, z / wide];
    const [i, j] = [Math.floor(fx), Math.floor(fz)];
    const [u, v] = [s(fx - i), s(fz - j)];
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}

export function makeHills(level: Level, layout: LevelTheme['layout']): Hills | null {
  const land = LAND[layout];
  if (!land) return null;
  const { map } = level;
  const { river } = level;
  // (The river's far bank lies beyond the map.)
  const [cols, rows] = [map.cols + 1 + (river ? 26 : 0), map.rows + 1];
  const h: Hills = { cols, rows, originX: map.originX, originZ: map.originZ, at: new Float32Array(cols * rows) };
  const rng = mulberry32(level.seed ^ 0x4111);
  const [big, small] = [rolling(rng, land.wide), rolling(rng, land.wide * 0.45)];
  const halls = level.halls.map((hall) => ({ ...hall, y: big(hall.x, hall.z) * 1.4 }));
  const each = (fn: (x: number, z: number, i: number) => void) => {
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) fn(h.originX + c * TILE, h.originZ + r * TILE, r * cols + c);
  };

  each((x, z, i) => {
    let y = big(x, z) + small(x, z) * 0.35;
    if (land.terraces) {
      // Each hall keeps to its own height; what lies between runs from one to the next.
      let [sum, weight] = [0, 0];
      for (const hall of halls) {
        const w = 1 / (Math.max(0, Math.hypot(x - hall.x, z - hall.z) - hall.r) + 1) ** 3;
        sum += hall.y * w;
        weight += w;
      }
      y = sum / weight + small(x, z) * 0.06;
    }
    // (Dry mounds rising out of flat water.)
    if (land.islands) y = Math.max(0, y - 0.28) ** 1.2;
    h.at[i] = y * land.rise;
  });

  // A brook runs along the bottom of a valley.
  if (level.brook?.length) {
    const brook = level.brook;
    const low = brook.map((p) => heightIn(h, p.x, p.z));
    // Water doesn't climb: the bed is levelled out along its length.
    const mean = low.reduce((a, b) => a + b, 0) / low.length;
    const bed = low.map((_, i) => {
      const near = low.slice(Math.max(0, i - 12), i + 13);
      return Math.min(mean, near.reduce((a, b) => a + b, 0) / near.length) * 0.5 + mean * 0.5 - 2.2;
    });
    each((x, z, i) => {
      let [best, y] = [Infinity, 0];
      brook.forEach((p, k) => {
        const d = Math.hypot(p.x - x, p.z - z);
        if (d < best) [best, y] = [d, bed[k]];
      });
      h.at[i] += (y - h.at[i]) * (1 - THREE.MathUtils.smoothstep(best, 3, 20));
    });
  }

  // The river lies lower than all the land beside it; its bed falls away from the bank.
  if (river) {
    const shore = river.bank.filter((_, i) => i % 5 === 0).map((p) => heightIn(h, p.x - 4, p.z));
    const mouth = level.brook?.at(-1);
    const water = (h.water = Math.min(shore.reduce((a, b) => a + b, 0) / shore.length - 1.8, mouth ? heightIn(h, mouth.x, mouth.z) - 0.15 : Infinity));
    each((x, z, i) => {
      const off = pastBank(river, x, z);
      if (off < -34) return;
      const { smoothstep } = THREE.MathUtils;
      if (off < 0) h.at[i] = Math.max(water + 0.15, h.at[i] + (water + 0.15 - h.at[i]) * (1 - smoothstep(-off, 1, 34)));
      else if (off < RIVER_WIDTH - 5) h.at[i] = water + 0.15 - 0.25 * Math.min(off, 7.2);
      else h.at[i] = water - 1.65 + 2 * smoothstep(off, RIVER_WIDTH - 5, RIVER_WIDTH + 1) + 1.6 * smoothstep(off, RIVER_WIDTH, RIVER_WIDTH + 16);
    });
  }

  // Level ground where people arrive and leave, round the pools, the chests and the great trees.
  const level_ = (x: number, z: number, r: number, soft: number, y = heightIn(h, x, z)) => {
    each((px, pz, i) => {
      const d = Math.hypot(px - x, pz - z);
      if (d < r + soft) h.at[i] += (y - h.at[i]) * (1 - THREE.MathUtils.smoothstep(d, r, r + soft));
    });
  };
  const spots: [number, number, number, number][] = [[level.start.x, level.start.z, 5, 10]];
  for (const p of level.props) if (LEVEL_PROPS.has(p.kind)) spots.push([p.x, p.z, p.r + 1, 5]);
  for (const c of level.chests) spots.push([c.x, c.z, 2, 4]);
  if (level.exit) spots.push([level.exit.x, level.exit.z, 9, 12]);
  // Nowhere too steep: neighbours pull each other along (but not what's `held`: the land round it gives way).
  const held = new Uint8Array(cols * rows);
  const ease = () => {
    const most = STEEPEST * TILE * 0.98;
    for (let pass = 0; pass < 80; pass++) {
      let steep = false;
      const pull = (a: number, b: number) => {
        const over = Math.abs(h.at[a] - h.at[b]) - most;
        if (over <= 0) return;
        if (held[a] && held[b]) return;
        const by = Math.sign(h.at[a] - h.at[b]) * (over + 0.002);
        if (!held[a]) h.at[a] -= held[b] ? by : by / 2;
        if (!held[b]) h.at[b] += held[a] ? by : by / 2;
        steep = true;
      };
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) {
          const i = r * cols + c;
          if (c + 1 < cols) pull(i, i + 1);
          if (r + 1 < rows) pull(i, i + cols);
        }
      if (!steep) break;
    }
  };
  // (Tall straight things would lean on a slope.)
  const upright = level.props.filter((p) => UPRIGHT.has(p.kind));
  if (land.islands) {
    // The water lies still: nothing by the walls (the falls), the door or the pools may rise out of it.
    for (const [x, z, r, soft] of spots) each((px, pz, i) => (h.at[i] *= THREE.MathUtils.smoothstep(Math.hypot(px - x, pz - z), r, r + soft)));
    each((x, z, i) => {
      let near = 9;
      for (let dx = -8; dx <= 8; dx += 2) for (let dz = -8; dz <= 8; dz += 2) if (!map.isFloor(map.col(x + dx), map.row(z + dz))) near = Math.min(near, Math.hypot(dx, dz));
      h.at[i] *= THREE.MathUtils.smoothstep(near, 2, 8);
    });
    // (Quests keep their feet dry: each on a low island.)
    for (const p of level.quests ?? []) each((x, z, i) => (h.at[i] += (0.5 - h.at[i]) * (1 - THREE.MathUtils.smoothstep(Math.hypot(x - p.x, z - p.z), p.r, p.r + 3))));
  } else for (const s of [...spots, ...(level.quests ?? []).filter((p) => !level.annexes?.some((a) => a.quest === p)).map((p): [number, number, number, number] => [p.x, p.z, p.r + 1, 6])]) level_(...s);
  // (An outpost lies as high as the gate that leads to it.)
  if (level.outpost && level.exit) level_(level.outpost.x, level.outpost.z, level.outpost.r + (level.outpost.kind === 'dock' ? CLIMB.rows * TILE + 18 : 6), 10, land.islands ? 0.6 : heightIn(h, level.exit.x, level.exit.z)); // (out of the water, where the level lies under it)
  if (level.outpost) level_(level.outpost.gate.x, level.outpost.gate.z - 8, 15, 8, heightIn(h, level.outpost.x, level.outpost.z)); // (and what's seen of the next level through its way on)
  // (Up the secret passage, to the top of the mountain.)
  if (level.outpost?.kind === 'dock' && level.exit) {
    const [foot, top] = [level.exit.z - 4, level.outpost.z + level.outpost.r + 3];
    each((_x, z, i) => (h.at[i] += CLIMB.high * THREE.MathUtils.clamp((foot - z) / (foot - top), 0, 1)));
  }
  // (Both rims of the ravine lie as high as the bridge; what's down in it is drawn below them.)
  const over = level.outpost?.bridge;
  if (over) {
    const y = heightIn(h, level.outpost!.x, level.outpost!.z);
    each((_x, z, i) => (h.at[i] += (y - h.at[i]) * (1 - THREE.MathUtils.smoothstep(Math.max(over.to - z, z - over.from), 8, 24))));
  }
  for (const p of upright) level_(p.x, p.z, p.r + 1.5, 4);
  // (What's built up stands on fairly level ground.)
  for (const f of level.storey?.pads ?? []) {
    const y = heightIn(h, (f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2);
    each((x, z, i) => {
      const d = Math.hypot(Math.max(f.x0 - x, 0, x - f.x1), Math.max(f.z0 - z, 0, z - f.z1));
      if (d < 10) h.at[i] += (y - h.at[i]) * (1 - THREE.MathUtils.smoothstep(d, 1, 10));
    });
  }
  if (level.annexes?.length) {
    const mill = level.annexes.find((a) => a.kind === 'mill')?.doors[0].out;
    // (As high as the brook's bank by its door.)
    const high = mill ? heightIn(h, mill.x, mill.z + 1.6) + 0.1 : 0;
    // Caves are flat (their doors on even ground; one by the mill as high as the mill).
    for (const a of level.annexes) for (const d of a.doors) if (a.kind !== 'mill') level_(d.out.x, d.out.z, 3.4, 4, mill && Math.hypot(d.out.x - mill.x, d.out.z - mill.z) < 24 ? high : undefined);
    // The mill and its tower stand level with the brook: last of all, so that nothing near them tilts the ground again.
    if (mill) {
      const [hx, hz] = [mill.x - MILL.door, mill.z - MILL.d - 0.7];
      const [tx, tz] = [mill.x + TOWER.fromDoor.x, mill.z + TOWER.fromDoor.z];
      each((x, z, i) => {
        const d = Math.min(Math.hypot(Math.max(0, Math.abs(x - hx) - MILL.w), Math.max(0, z - mill.z - 1.6, hz - MILL.d - z)), Math.hypot(Math.max(0, Math.abs(x - tx) - 1.8), Math.max(0, Math.abs(z - tz) - 1.8)));
        h.at[i] += (high - h.at[i]) * (1 - THREE.MathUtils.smoothstep(d, 2.5, 13));
        if (d < 2) held[i] = 1;
      });
    }
    const to = level.annexes[0].box.z0;
    each((_x, z, i) => (h.at[i] *= 1 - THREE.MathUtils.smoothstep(z, to - 44, to - 14)));
  }
  ease();
  if (level.storey) h.storey = level.storey;
  return h;
}

/** The height of the land at (x, z), as the shader reads it. */
function heightIn(h: Hills, x: number, z: number): number {
  const c = Math.min(h.cols - 1.001, Math.max(0, (x - h.originX) / TILE));
  const r = Math.min(h.rows - 1.001, Math.max(0, (z - h.originZ) / TILE));
  const [i, j] = [Math.floor(c), Math.floor(r)];
  const [u, v] = [c - i, r - j];
  const o = j * h.cols + i;
  return (h.at[o] * (1 - u) + h.at[o + 1] * u) * (1 - v) + (h.at[o + h.cols] * (1 - u) + h.at[o + h.cols + 1] * u) * v;
}

// ── The land everything stands on now ───────────────────────────────────────────────────────────

let current: Hills | null = null;

/** What every material shares: never copied, so a new land shows everywhere at once. */
const shared = <T extends { clone(): unknown }>(v: T): T => Object.assign(v, { clone: () => v });
const flat = () => new Uint16Array(1);
const texture = shared(new THREE.DataTexture(flat(), 1, 1, THREE.RedFormat, THREE.HalfFloatType));
texture.minFilter = texture.magFilter = THREE.LinearFilter;
texture.needsUpdate = true;
/** The corner (x, z) of the land, and one over its size. */
const place = shared(new THREE.Vector4(0, 0, 1, 1));
/** x: the height that counts as 0. */
const base = shared(new THREE.Vector2());
/** The upper storey, a texel per tile: its height at the tile's corner, how it rises along x and along z, and its `rim`. */
const floors = shared(new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType));
floors.needsUpdate = true;
/** Its corner (x, z), and its size in tiles (0: there's none). */
const plan = shared(new THREE.Vector4());
export const HILL_UNIFORMS = { uHills: { value: texture }, uHillMap: { value: place }, uHillBase: { value: base }, uFloors: { value: floors }, uPlan: { value: plan } };

/** Everything drawn from now on stands on `h` (null: flat ground). */
export function setHills(h: Hills | null): void {
  current = h;
  const [cols, rows] = h ? [h.cols, h.rows] : [1, 1];
  if (texture.image.width !== cols || texture.image.height !== rows) texture.dispose(); // (another size needs a new one on the card)
  texture.image = { data: h ? Uint16Array.from(h.at, (y) => THREE.DataUtils.toHalfFloat(y)) : flat(), width: cols, height: rows };
  texture.needsUpdate = true;
  // (The middle of the first and last texel lie on the corners.)
  if (h) place.set(h.originX - TILE / 2, h.originZ - TILE / 2, 1 / (cols * TILE), 1 / (rows * TILE));
  else place.set(0, 0, 1, 1);
  base.x = 0;
  const up = h?.storey;
  if (!up) return void plan.set(0, 0, 0, 0);
  if (floors.image.width !== up.cols || floors.image.height !== up.rows) floors.dispose();
  const data = new Uint16Array(up.cols * up.rows * 4);
  up.at.forEach((k, i) => {
    if (!k) return;
    const [x, z] = [up.originX + (i % up.cols) * TILE, up.originZ + Math.floor(i / up.cols) * TILE];
    const [a, b, c] = [heightOf(up, i, x, z), heightOf(up, i, x + TILE, z), heightOf(up, i, x, z + TILE)];
    data.set([a, b - a, c - a, up.rim[i]].map((v) => THREE.DataUtils.toHalfFloat(v)), i * 4);
  });
  floors.image = { data, width: up.cols, height: up.rows };
  floors.needsUpdate = true;
  plan.set(up.originX, up.originZ, up.cols, up.rows);
}

/** The land's height there, on the upper storey if there is one. */
function topIn(h: Hills, x: number, z: number): number {
  return heightIn(h, x, z) + raised(h.storey, x, z);
}

/** How far the upper storey raises (x, z). */
export function storeyAt(x: number, z: number): number {
  return raised(current?.storey, x, z);
}

/** The height of the land at (x, z), from wherever it was last measured (`standAt`). */
export function hillAt(x: number, z: number): number {
  return current ? topIn(current, x, z) - base.x : 0;
}

/** How far the land at (x, z) rises above the level's own zero (still water stands there). */
export function landAt(x: number, z: number): number {
  return current ? topIn(current, x, z) : 0;
}

/** How high the river's water stands above the level's own zero. */
export function riverAt(): number {
  return current?.water ?? 0;
}

/** Heights are measured from here on: where whoever the camera follows stands. `up`: how far up the storey that counts as (a camera that glides over its edge). */
export function standAt(x: number, z: number, up = storeyAt(x, z)): void {
  base.x = current ? heightIn(current, x, z) + up : 0;
}

/** For the vertex shader: `hillAt(xz)`, and `hillSlope(xz)`, the way the land faces there. */
const GLSL = /* glsl */ `
uniform highp sampler2D uHills; uniform highp vec4 uHillMap; uniform highp vec2 uHillBase;
uniform highp sampler2D uFloors; uniform highp vec4 uPlan;
float softHill(vec2 p) { return texture2D(uHills, (p - uHillMap.xy) * uHillMap.zw).r - uHillBase.x; }
/* (The same as raised() in storey.ts.) */
float storeyAt(vec2 p) {
  if (uPlan.z < 1.0) return 0.0;
  vec2 q = (p - uPlan.xy) / ${TILE}.0;
  vec2 t = floor(q);
  if (t.x < 0.0 || t.y < 0.0 || t.x >= uPlan.z || t.y >= uPlan.w) return 0.0;
  vec4 s = texelFetch(uFloors, ivec2(t), 0);
  vec2 f = q - t;
  int dx = f.x < ${RIM} ? -1 : f.x > 1.0 - ${RIM} ? 1 : 0, dz = f.y < ${RIM} ? -1 : f.y > 1.0 - ${RIM} ? 1 : 0;
  if ((dx != 0 || dz != 0) && (int(s.a + 0.5) & ((1 << (4 + dx)) | (1 << (4 + dz * 3)) | (1 << (4 + dz * 3 + dx)))) != 0) return 0.0;
  return s.r + s.g * f.x + s.b * f.y;
}
float hillAt(vec2 p) { return softHill(p) + storeyAt(p); }
vec3 hillSlope(vec2 p) {
  return normalize(vec3(softHill(p - vec2(2.0, 0.0)) - softHill(p + vec2(2.0, 0.0)), 4.0, softHill(p - vec2(0.0, 2.0)) - softHill(p + vec2(0.0, 2.0))));
}
/* How far to lift the point \`at\` (in the world) of what \`model\` places. Something solid goes up with the land under its middle, but its feet (near the ground) with what's under them. One of many alike (\`root\`: its own middle) stands on one floor or the other, never torn between them. */
float hillLift(mat4 model, vec4 at, vec4 root) {
  float up = storeyAt(root.w > 0.5 ? root.xz : at.xz);
  if (model[2].w < 0.5) return softHill(at.xz) + up;
  vec2 middle = vec2(model[0].w, model[1].w);
  if (model[2].w > 1.5) return hillAt(middle);
  /* (Feet follow a ramp; one that sticks out over a ledge, or in under it, stays on the body's own floor.) */
  float floorOf = storeyAt(middle);
  if (abs(up - floorOf) > ${RAMP} * distance(at.xz, middle) + 0.02) up = floorOf;
  return mix(softHill(at.xz) + up, softHill(middle) + floorOf, smoothstep(0.05, 0.6, at.y));
}
float hillLift(mat4 model, vec4 at) { return hillLift(model, at, vec4(0.0)); }
`;
const ROOT = 'vec4 rootOf = vec4(0.0);\n#ifdef USE_INSTANCING\nrootOf = vec4((modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz, 1.0);\n#endif';
const LIFT = '(viewMatrix * vec4(0.0, hillLift(modelMatrix, modelMatrix * AT, rootOf), 0.0, 0.0)).xyz';

/** Marks a creature's root: everything in it rises with the land in one piece, instead of point by point. (Its own position is the middle that counts: never a group left at 0, 0 with things all over the level in it, or they're stretched.) */
export function solid<T extends THREE.Object3D>(root: T): T {
  root.userData.solid = true;
  return root;
}

/** Like `solid`, but its feet go up with the rest: something built on level ground, whatever the land does under it. */
export function whole<T extends THREE.Object3D>(root: T): T {
  root.userData.whole = true;
  return solid(root);
}

/** Like `whole`, for one part of a building that stands with the rest of it: they all go up with the land at (x, z), so nothing bends or comes apart. */
export function partOf<T extends THREE.Object3D>(root: T, x: number, z: number): T {
  root.userData.middle = { x, z };
  return whole(root);
}

/**
 * The shader hears where a solid thing's middle is through the last row of its world matrix, which is
 * always 0 0 0 1 (and is again once it's drawn): x, z, and a 1 to say so (2: its feet, too).
 */
function tellMiddle(o: THREE.Object3D): void {
  let root: THREE.Object3D | null = o;
  while (root && !root.userData.solid) root = root.parent;
  if (!root) return;
  const m = o.matrixWorld.elements;
  const { x, z } = root.userData.middle ?? { x: root.matrixWorld.elements[12], z: root.matrixWorld.elements[14] };
  [m[3], m[7], m[11]] = [x, z, root.userData.whole ? 2 : 1];
}
function forgetMiddle(o: THREE.Object3D): void {
  const m = o.matrixWorld.elements;
  m[3] = m[7] = m[11] = 0;
}

/** Something that doesn't follow the land: still water, level at the land's zero. */
export function lieLevel(shader: { vertexShader: string }): void {
  const still = (chunk: string) => (THREE.ShaderChunk as Record<string, string>)[chunk].replace(/hillLift\([^()]*\)/, '-uHillBase.x');
  shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', still('project_vertex')).replace('#include <worldpos_vertex>', still('worldpos_vertex'));
}

let installed = false;
/** Teaches every material to stand on the land. Once, before anything is drawn. */
function install(): void {
  if (installed) return;
  installed = true;
  const chunk = THREE.ShaderChunk as Record<string, string>;
  const swap = (text: string, from: string, to: string) => {
    if (!text.includes(from)) throw new Error('hills: three.js changed its shaders');
    return text.replace(from, to);
  };
  chunk.common += GLSL;
  chunk.project_vertex = swap(chunk.project_vertex, 'mvPosition = modelViewMatrix * mvPosition;', `${ROOT}\nvec3 lifted = ${LIFT.replace('AT', 'mvPosition')};\nmvPosition = modelViewMatrix * mvPosition;\nmvPosition.xyz += lifted;`);
  chunk.worldpos_vertex = swap(chunk.worldpos_vertex, 'worldPosition = modelMatrix * worldPosition;', `worldPosition = modelMatrix * worldPosition;\n{\n${ROOT}\nworldPosition.y += hillLift(modelMatrix, worldPosition, rootOf);\n}\nworldPosition.w = 1.0;`);
  const lib = THREE.ShaderLib as unknown as Record<string, { vertexShader: string; uniforms: Record<string, unknown> }>;
  lib.sprite.vertexShader = swap(lib.sprite.vertexShader, 'vec4 mvPosition = modelViewMatrix[ 3 ];', 'vec4 mvPosition = modelViewMatrix[ 3 ];\nmvPosition.xyz += (viewMatrix * vec4(0.0, hillAt(modelMatrix[3].xz), 0.0, 0.0)).xyz;');
  for (const s of Object.values(lib)) Object.assign(s.uniforms, HILL_UNIFORMS);

  // What's in the picture is looked up where it's drawn: up or down with the land under its middle
  // (the land may lie differently under its edges, by a slope's worth.
  // A solid thing goes by the land under its own middle, whichever part of it is asked about.)
  let middle: THREE.Object3D | null = null;
  const inView = THREE.Frustum.prototype.intersectsObject;
  THREE.Frustum.prototype.intersectsObject = function (o: THREE.Object3D): boolean {
    middle = current ? o : null;
    while (middle && !middle.userData.solid) middle = middle.parent;
    const seen = inView.call(this, o);
    middle = null;
    return seen;
  };
  THREE.Frustum.prototype.intersectsSphere = function (sphere: THREE.Sphere): boolean {
    const { x, y, z } = sphere.center;
    const at = middle?.matrixWorld.elements;
    const own = middle?.userData.middle;
    const up = current ? y + hillAt(own ? own.x : at ? at[12] : x, own ? own.z : at ? at[14] : z) : y;
    const reach = -sphere.radius - (current ? Math.min(12, sphere.radius * STEEPEST) : 0);
    for (const { normal: n, constant } of this.planes) if (n.x * x + n.y * up + n.z * z + constant < reach) return false;
    return true;
  };
  // (The model-view matrix is worked out before these are called, so the row only reaches the shader.)
  THREE.Material.prototype.onBeforeRender = (_r, _s, _c, _g, o) => tellMiddle(o as unknown as THREE.Object3D);
  THREE.Object3D.prototype.onAfterRender = function () { forgetMiddle(this); };
  THREE.Object3D.prototype.onBeforeShadow = function () { tellMiddle(this); };
  THREE.Object3D.prototype.onAfterShadow = function () { forgetMiddle(this); };

  // Lamps stand on the land, too.
  const update = THREE.Object3D.prototype.updateMatrixWorld;
  THREE.PointLight.prototype.updateMatrixWorld = function (this: THREE.PointLight) {
    update.call(this, true);
    const m = this.matrixWorld.elements;
    m[13] += hillAt(m[12], m[14]);
  };
}
install();

/** A flat round patch that can bend with the land (a plain circle is only its middle and its rim). */
export function patchGeometry(r: number, segments = 48, rings = 7): THREE.BufferGeometry {
  return new THREE.RingGeometry(0.0001, r, segments, rings).rotateX(-Math.PI / 2);
}
