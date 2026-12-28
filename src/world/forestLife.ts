import { byEdge, raised } from './storey';
import { pastBank, VIEW } from './river';
import * as THREE from 'three';
import { swayStem, type Wind } from './natural';
import { INSECTS, insectMaterial, Startled } from './insects';
import { painted, scatter, type Copy } from './scatter';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MONSTER_NO_OUTLINE, toonify } from '../player/toon';
import { mulberry32 } from '../util/rng';
import type { Level } from './levelgen';
import { solid } from './hills';
import type { SurfaceUniforms } from './surface';

/**
 * What makes the Woodland a forest and not just trees: sunbeams, drifts of flowers, reeds and lilies
 * along the brook, butterflies, and deer that bolt when you come near. For the eye only: nothing here
 * is solid, and each screen has its own.
 */

/** Towards the sun (Dungeon's moon light, over the woods). */
const SUN = new THREE.Vector3(-24, 31, 14).normalize();

/** Parts with their own colours; only what's marked takes the colour of its copy. */
function tintMaterial(wind: Wind): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, flatShading: true });
  mat.customProgramCacheKey = () => 'forest-tint';
  mat.onBeforeCompile = (s) => {
    swayStem(s, wind);
    s.vertexShader = 'attribute float aTint;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb = color * mix(vec3(1.0), instanceColor, aTint);');
  };
  return mat;
}

const nearest = (line: readonly { x: number; z: number }[], x: number, z: number): number => Math.sqrt(line.reduce((b, p) => Math.min(b, (p.x - x) ** 2 + (p.z - z) ** 2), 1e9));

function flower(): THREE.BufferGeometry {
  const parts = [painted(new THREE.CylinderGeometry(0.018, 0.026, 0.42, 4).translate(0, 0.21, 0), 0x4c7a2c)];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    parts.push(painted(new THREE.CircleGeometry(0.085, 5).scale(0.75, 1.25, 1).rotateX(-1.15).translate(0, 0.44, -0.09).rotateY(a), 0xffffff, 1));
  }
  parts.push(painted(new THREE.OctahedronGeometry(0.045).translate(0, 0.45, 0), 0xffd24a));
  for (const s of [-1, 1]) parts.push(painted(new THREE.CircleGeometry(0.1, 4).scale(0.45, 1.4, 1).rotateX(-0.7).translate(0, 0.1, s * 0.09).rotateY(s), 0x568a32));
  return mergeGeometries(parts)!;
}

function reeds(): THREE.BufferGeometry {
  const rng = mulberry32(8);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const h = 0.9 + rng() * 0.8;
    const lean = (rng() - 0.5) * 0.4;
    const at: [number, number] = [(rng() - 0.5) * 0.8, (rng() - 0.5) * 0.5];
    parts.push(painted(new THREE.ConeGeometry(0.045, h, 3).translate(0, h / 2, 0).rotateZ(lean).translate(at[0], 0, at[1]), i % 2 ? 0x6f9440 : 0x587c34));
    if (i % 3 === 0) parts.push(painted(new THREE.CapsuleGeometry(0.055, 0.2, 2, 5).translate(0, h * 0.98, 0).rotateZ(lean).translate(at[0], 0, at[1]), 0x6b4224));
  }
  return mergeGeometries(parts)!;
}

function lily(bloom: boolean): THREE.BufferGeometry {
  const pad = (r: number, x: number, z: number, turn: number) => painted(new THREE.CylinderGeometry(r, r * 0.92, 0.03, 12, 1, false, turn, Math.PI * 1.8).translate(x, 0, z), 0x4f9a48);
  const parts = [pad(0.34, 0, 0, 0.4), pad(0.24, 0.52, 0.18, 2.6), pad(0.2, 0.12, -0.5, 4.4)];
  if (bloom)
    for (let i = 0; i < 12; i++) {
      const inner = i >= 7;
      parts.push(painted(new THREE.ConeGeometry(0.05, inner ? 0.17 : 0.22, 4).scale(1, 1, 0.5).translate(0, 0.1, 0).rotateX(inner ? 0.4 : 0.95).rotateY((i / (inner ? 5 : 7)) * Math.PI * 2).translate(0, 0.03, 0), 0xffffff, 1));
    }
  return mergeGeometries(parts)!;
}

/** Sunbeams: soft slanting strips that turn to face you, thin out close by and far off, and slowly breathe. */
function sunbeams(at: { x: number; z: number; w: number; h: number }[], u: SurfaceUniforms): THREE.InstancedMesh {
  const geo = new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, 0.5, 0);
  geo.setAttribute('aBeam', new THREE.InstancedBufferAttribute(new Float32Array(at.flatMap((b, i) => [b.w, b.h, (i * 1.7) % 6.28])), 3));
  const mat = new THREE.MeshBasicMaterial({ color: 0xffe9b0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  mat.customProgramCacheKey = () => 'forest-beam';
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = u.uTime;
    s.uniforms.uSun = { value: SUN };
    s.vertexShader =
      'attribute vec3 aBeam; uniform float uTime; uniform vec3 uSun; varying vec2 vBeam; varying float vGlow;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `vec3 foot = instanceMatrix[3].xyz;
        vec3 side = normalize(cross(uSun, cameraPosition - foot));
        vec3 transformed = side * position.x * aBeam.x * (1.0 - 0.35 * position.y) + uSun * position.y * aBeam.y;
        vBeam = vec2(position.x * 2.0, position.y);
        float away = distance(cameraPosition.xz, foot.xz);
        vGlow = smoothstep(7.0, 14.0, away) * (1.0 - smoothstep(38.0, 56.0, away)) * (0.7 + 0.3 * sin(uTime * 0.35 + aBeam.z));`,
      );
    s.fragmentShader =
      'varying vec2 vBeam; varying float vGlow;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float edge = 1.0 - vBeam.x * vBeam.x;
        diffuseColor.a = 0.42 * edge * edge * smoothstep(0.0, 0.12, vBeam.y) * (1.0 - smoothstep(0.45, 1.0, vBeam.y)) * vGlow;
        if (diffuseColor.a < 0.003) discard;
        #include <opaque_fragment>`,
      );
  };
  const mesh = new THREE.InstancedMesh(geo, mat, at.length);
  at.forEach((b, i) => mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(b.x, 0, b.z)));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}

/** Butterflies, always a few about wherever you look (like the leaves: fallingLeaves). */
function butterflies(count: number, u: SurfaceUniforms): THREE.InstancedMesh {
  const rng = mulberry32(123);
  // Two wings, hinged along z.
  const geo = new THREE.BufferGeometry();
  const wing = (s: number) => [0, 0, 0.1, s * 0.2, 0, 0.17, s * 0.17, 0, 0.0, 0, 0, 0.1, s * 0.17, 0, 0, 0, 0, -0.05, 0, 0, 0.02, s * 0.15, 0, -0.03, s * 0.09, 0, -0.16];
  geo.setAttribute('position', new THREE.Float32BufferAttribute([...wing(1), ...wing(-1)], 3));
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  mat.customProgramCacheKey = () => 'forest-butterfly';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uTime: u.uTime, uFocus: u.uFocus });
    s.vertexShader =
      'uniform float uTime; uniform vec3 uFocus;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `vec3 home = instanceMatrix[3].xyz;
        float t = uTime * 0.5 + home.y * 7.0;
        float flap = 0.25 + 1.05 * abs(sin(uTime * 11.0 + home.y * 20.0));
        vec3 transformed = vec3(position.x * cos(flap), abs(position.x) * sin(flap), position.z);
        // It wanders in loops, looking where it goes.
        vec2 way = vec2(cos(t) * 2.6 + cos(t * 2.3) * 1.6, -sin(t * 1.3) * 2.9);
        float a = atan(way.x, way.y);
        transformed.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * transformed.xz;
        vec2 off = mod(home.xz - uFocus.xz + 19.0, 38.0) - 19.0;
        transformed *= 1.0 - smoothstep(14.0, 18.0, length(off));
        transformed += vec3(uFocus.x + off.x + 2.6 * sin(t) + 0.7 * sin(t * 2.3), 0.9 + 0.5 * sin(t * 1.7) + 0.12 * sin(uTime * 6.0 + home.y), uFocus.z + off.y + 2.2 * cos(t * 1.3)) - home;`,
      );
  };
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const colors = [0xffd23c, 0x7cc4ff, 0xffffff, 0xff9a4a, 0xd9a0ff];
  for (let i = 0; i < count; i++) {
    mesh.setMatrixAt(i, new THREE.Matrix4().makeTranslation(rng() * 38, rng() * 6, rng() * 38));
    mesh.setColorAt(i, new THREE.Color(colors[i % colors.length]));
  }
  mesh.frustumCulled = false;
  return mesh;
}

const DEER = { herds: 7, shy: 10, speed: 9.5, flees: 3.2, seen: 48 };

/** A deer: it grazes, looks up, and leaps away from whoever comes near. */
class Deer {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly neck = new THREE.Group();
  private readonly legs: THREE.Group[] = [];
  private yaw: number;
  private flee = 0;
  private gait = 0;
  private readonly seed: number;

  constructor(x: number, z: number, stag: boolean, rng: () => number, mat: THREE.Material) {
    this.yaw = rng() * 6.3;
    this.seed = rng() * 20;
    // (One mesh for each part that moves.)
    const parts = new Map<THREE.Object3D, THREE.BufferGeometry[]>();
    const mats = { coat: 0xb0733c, pale: 0xf0e2c8, dark: 0x2c2018 };
    const mesh = (g: THREE.BufferGeometry, color: number, parent: THREE.Object3D) => parts.set(parent, [...(parts.get(parent) ?? []), painted(g, color)]);
    mesh(new THREE.CapsuleGeometry(0.27, 0.62, 4, 9).rotateX(Math.PI / 2).scale(0.88, 1.05, 1).translate(0, 0.98, 0), mats.coat, this.body);
    mesh(new THREE.SphereGeometry(0.15, 7, 5).scale(0.8, 1, 0.6).translate(0, 1.08, -0.58), mats.pale, this.body);
    this.neck.position.set(0, 1.12, 0.46);
    mesh(new THREE.CylinderGeometry(0.09, 0.17, 0.62, 7).translate(0, 0.28, 0).rotateX(0.35), mats.coat, this.neck);
    mesh(new THREE.CapsuleGeometry(0.115, 0.2, 3, 7).rotateX(Math.PI / 2 + 0.15).translate(0, 0.62, 0.32), mats.coat, this.neck);
    mesh(new THREE.SphereGeometry(0.055, 6, 4).translate(0, 0.59, 0.54), mats.dark, this.neck);
    for (const s of [-1, 1]) {
      mesh(new THREE.ConeGeometry(0.06, 0.25, 5).rotateZ(-s * 1.05).translate(s * 0.19, 0.76, 0.16), mats.coat, this.neck);
      mesh(new THREE.SphereGeometry(0.03, 5, 4).translate(s * 0.105, 0.67, 0.36), mats.dark, this.neck);
      if (!stag) continue;
      mesh(new THREE.CylinderGeometry(0.018, 0.032, 0.5, 5).translate(0, 0.25, 0).rotateZ(-s * 0.55).translate(s * 0.06, 0.74, 0.2), mats.pale, this.neck);
      mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.26, 4).translate(0, 0.13, 0).rotateX(0.7).translate(s * 0.2, 0.97, 0.2), mats.pale, this.neck);
      mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.24, 4).translate(0, 0.12, 0).rotateZ(s * 0.4).translate(s * 0.27, 1.08, 0.2), mats.pale, this.neck);
    }
    for (const [lx, lz] of [[-0.14, 0.34], [0.14, 0.34], [-0.14, -0.34], [0.14, -0.34]]) {
      const leg = new THREE.Group();
      leg.position.set(lx, 0.88, lz);
      mesh(new THREE.CylinderGeometry(0.075, 0.035, 0.82, 6).translate(0, -0.41, 0), mats.coat, leg);
      mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.08, 6).translate(0, -0.84, 0), mats.dark, leg);
      this.legs.push(leg);
      this.body.add(leg);
    }
    for (const [parent, list] of parts) {
      const o = new THREE.Mesh(mergeGeometries(list)!, mat);
      o.castShadow = true;
      parent.add(o);
    }
    this.body.add(this.neck);
    this.body.scale.setScalar(stag ? 1.12 : 0.95);
    this.group.add(this.body);
    this.group.position.set(x, 0, z);
    solid(this.group);
  }

  update(focus: { x: number; z: number }, time: number, dt: number, free: (x: number, z: number) => boolean): void {
    const p = this.group.position;
    const [dx, dz] = [p.x - focus.x, p.z - focus.z];
    const d = Math.hypot(dx, dz);
    this.group.visible = d < DEER.seen;
    if (!this.group.visible) return;
    if (d < DEER.shy) this.flee = DEER.flees;
    let speed = 0;
    if (this.flee > 0) {
      this.flee -= dt;
      // Away, round whatever is in the way.
      const away = Math.atan2(dx, dz);
      let [best, want] = [-9, this.yaw];
      for (let i = -4; i <= 4; i++) {
        const a = away + i * 0.38;
        const clear = [1.5, 3, 4.5].filter((r) => free(p.x + Math.sin(a) * r, p.z + Math.cos(a) * r)).length;
        const score = clear - Math.abs(i) * 0.22 + Math.cos(a - this.yaw) * 0.3;
        if (score > best) [best, want] = [score, a];
      }
      const turn = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw));
      this.yaw += turn * Math.min(1, dt * 7);
      speed = DEER.speed * Math.min(1, this.flee + 0.2);
      const [nx, nz] = [p.x + Math.sin(this.yaw) * speed * dt, p.z + Math.cos(this.yaw) * speed * dt];
      if (free(nx, nz)) [p.x, p.z] = [nx, nz];
    }
    this.gait += dt * speed;
    const leap = Math.sin(this.gait * 1.25);
    const run = speed / DEER.speed;
    this.group.rotation.y = this.yaw;
    this.body.position.y = Math.max(0, leap) * 0.55 * run;
    this.body.rotation.x = -Math.cos(this.gait * 1.25) * 0.2 * run;
    this.legs.forEach((l, i) => (l.rotation.x = run > 0.02 ? (i < 2 ? -1 : 1) * (0.25 + leap * 0.75) * run : 0));
    // Grazing, with a look round now and then.
    const up = run > 0.02 || Math.sin(time * 0.4 + this.seed) > 0.35;
    const to = up ? 0 : 1.75 + Math.sin(time * 3 + this.seed) * 0.05;
    this.neck.rotation.x += (to - this.neck.rotation.x) * Math.min(1, dt * (run ? 9 : 2.5));
    this.neck.rotation.y = up && !run ? Math.sin(time * 0.9 + this.seed) * 0.6 : 0;
  }
}

export class ForestLife {
  /** Drawn only within so far of the focus. */
  readonly near: [THREE.Object3D, number][] = [];
  /** Always about (they keep to the focus themselves). */
  readonly around: THREE.Object3D[] = [];
  private readonly deer: Deer[] = [];
  /** Little birds and grasshoppers. */
  readonly startled: Startled[] = [];
  private readonly level: Level;
  private readonly free: (x: number, z: number) => boolean;

  /** `light`: a tablet, which gets a little less of everything. */
  constructor(level: Level, light: boolean, u: SurfaceUniforms) {
    this.level = level;
    const rng = mulberry32(level.seed ^ 0xf10e);
    const m = level.map;
    const brook = level.brook ?? [];
    const trails = level.trails ?? [];
    const cave = level.annexes?.length ? level.annexes[0].box.z0 - 4 : Infinity;
    const big = level.props.filter((p) => p.r > 0.2);
    const byCliff = (x: number, z: number) => byEdge(level.storey, x, z, 1.2);
    const taken = (x: number, z: number, room: number) => big.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + room) || byCliff(x, z) || (level.annexes ?? []).some((a) => a.doors.some((d) => Math.hypot(d.out.x - x, d.out.z - z) < (a.kind === 'mill' ? 6 : 3)));
    const mill = level.annexes?.find((a) => a.kind === 'mill')?.doors[0].out;
    this.free = (x, z) => z < cave && pastBank(level.river, x, z) < -1 && m.clear(x, z, 0.8) && !byCliff(x, z) && !raised(level.storey, x, z) && !(mill && Math.hypot(mill.x - 1.5 - x, mill.z - 3 - z) < 8) && !big.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.r + 0.5) ** 2);
    const spot = (): { x: number; z: number } => {
      for (;;) {
        const p = m.randomFloor(rng, 1.5);
        if (p.z < cave && pastBank(level.river, p.x, p.z) < -1) return p;
      }
    };
    const paths = (x: number, z: number) => Math.min(...trails.map((t) => nearest(t, x, z)), nearest(brook, x, z));

    // Flowers in drifts, one or two colours to each.
    const flowers: Copy[] = [];
    const kinds = [[0x6f86ff, 0x9a86ff], [0xffffff, 0xffe9a0], [0xffd23c, 0xffb02e], [0xf08ad0, 0xffc4ea], [0xff6a50, 0xff9a5c]];
    for (let i = 0; i < (light ? 100 : 170); i++) {
      const at = spot();
      const colors = kinds[Math.floor(rng() * kinds.length)];
      const wide = 1.6 + rng() * 2.6;
      for (let k = 0, n = 10 + Math.floor(rng() * 18); k < n; k++) {
        const [a, r] = [rng() * 6.3, Math.sqrt(rng()) * wide];
        const [x, z] = [at.x + Math.sin(a) * r, at.z + Math.cos(a) * r * 0.7];
        if (!m.floorAt(x, z) || pastBank(level.river, x, z) > -1.6 || paths(x, z) < 1.9 || taken(x, z, 0.3)) continue;
        flowers.push({ x, z, size: 0.8 + rng() * 0.65, turn: rng() * 6, color: new THREE.Color(colors[rng() < 0.75 ? 0 : 1]) });
      }
    }
    const tinted = tintMaterial(u);
    const lay = (geo: THREE.BufferGeometry, copies: Copy[], far: number, shadow = false) => {
      for (const mesh of scatter(geo, tinted, copies)) {
        mesh.castShadow = shadow;
        this.near.push([mesh, far]);
      }
    };
    lay(flower(), flowers, 46);

    // The brook: reeds on its banks, lilies where it's quiet (not where a path or the bridge crosses).
    const [rushes, pads, blooms]: Copy[][] = [[], [], []];
    const white = new THREE.Color(0xffffff);
    brook.forEach((p) => {
      if (trails.some((t) => nearest(t, p.x, p.z) < 4.5) || taken(p.x, p.z, 0.8)) return;
      for (const side of [-1, 1]) {
        if (rng() < 0.42) rushes.push({ x: p.x + (rng() - 0.5) * 1.2, z: p.z + side * (1.75 + rng() * 0.5), size: 0.75 + rng() * 0.5, turn: rng() * 6, color: white });
        if (rng() < 0.14) (rng() < 0.5 ? blooms : pads).push({ x: p.x, y: 0.07, z: p.z + side * (0.7 + rng() * 0.4), size: 0.75 + rng() * 0.5, turn: rng() * 6, color: new THREE.Color(rng() < 0.5 ? 0xffc2dc : 0xffffff) });
      }
    });
    // The river: reeds in clumps along its edge, in the water and out, thinner where there's a view.
    for (const p of level.river?.bank ?? []) {
      if (!m.floorAt(p.x - 1, p.z) || p.z > cave) continue;
      const view = level.river!.views.some((v) => Math.abs(v - p.z) < VIEW - 3);
      const thick = 0.5 + 0.5 * Math.sin(p.z / 6.5) * Math.sin(p.z / 15.1 + 1);
      for (let k = 0; k < 5; k++) {
        const [x, z] = [p.x - 0.7 + rng() * 2, p.z + (rng() - 0.5) * 2.2];
        if (rng() < (view ? 0.07 : thick * 0.75) && !taken(x, z, 0.4) && nearest(brook, x, z) > 2.5) rushes.push({ x, z, size: 0.9 + rng() * 0.6, turn: rng() * 6, color: white });
      }
    }
    lay(reeds(), rushes, 60, true);
    lay(lily(false), pads, 50);
    lay(lily(true), blooms, 50);

    // Sunbeams in the gaps between the trees, two or three to a gap.
    const beams: { x: number; z: number; w: number; h: number }[] = [];
    for (let i = 0; i < (light ? 105 : 195); i++) {
      const at = spot();
      for (let k = 0, n = 2 + Math.floor(rng() * 2); k < n; k++) beams.push({ x: at.x + (rng() - 0.5) * 5, z: at.z + (rng() - 0.5) * 4, w: 0.8 + rng() * 1.8, h: 13 + rng() * 5 });
    }
    this.around.push(sunbeams(beams, u), butterflies(light ? 14 : 26, u));

    // Insects: dragonflies over the brook, bees at the flowers, beetles and ladybirds in the grass.
    const share = light ? 0.5 : 1;
    const swarm = (kind: keyof typeof INSECTS, way: Parameters<typeof insectMaterial>[0], copies: Copy[], far: number) => {
      for (const mesh of scatter(INSECTS[kind](), insectMaterial(way, u), copies)) {
        mesh.receiveShadow = false;
        mesh.boundingSphere!.radius += 3; // (they stray)
        this.near.push([mesh, far]);
      }
    };
    const one = (x: number, z: number, y: number, size: number, colors: number[]): Copy => ({ x, y, z, size: size * (0.85 + rng() * 0.3), turn: 0, color: new THREE.Color(colors[Math.floor(rng() * colors.length)]) });
    swarm('dragonfly', 'dragonfly', brook.filter(() => rng() < 0.3 * share).map((p) => one(p.x, p.z + (rng() - 0.5) * 2, 0.75 + rng() * 0.6, 1.25, [0x2fb8e8, 0x38d08a, 0xe8543a])), 40);
    swarm('bee', 'bee', flowers.filter(() => rng() < 0.11 * share).map((f) => one(f.x, f.z, 0.62, 1.15, [0xffffff])), 30);
    const ground = (n: number) => Array.from({ length: Math.round(n * share) }, spot).filter((p) => nearest(brook, p.x, p.z) > 3 && !taken(p.x, p.z, 0.9));
    swarm('ladybird', 'crawler', ground(420).map((p) => one(p.x, p.z, 0, 1.25, [0xe8301e, 0xf0701c])), 28);
    swarm('beetle', 'crawler', ground(420).map((p) => one(p.x, p.z, 0, 1.35, [0x2f8a5c, 0x3a5fb0, 0x6b3c8a, 0x7a4a22])), 28);
    const flocks = ground(60).flatMap((p) => Array.from({ length: 3 + Math.floor(rng() * 3) }, () => ({ x: p.x + (rng() - 0.5) * 3.4, z: p.z + (rng() - 0.5) * 3.4 }))).filter((p) => this.free(p.x, p.z));
    this.startled.push(
      new Startled('bird', flocks, [0xb08a62, 0x6f9fc8, 0xd97a4a], u, this.free),
      new Startled('hopper', ground(340).filter((p) => this.free(p.x, p.z)), [0x86b83a, 0x9ccb4a, 0xb0a045], u, this.free),
    );
    this.around.push(...this.startled.map((s) => s.mesh));

    // Deer, two or three together, away from where the level starts and from its guardian.
    const coat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    for (let i = 0, tries = 0; i < DEER.herds && tries < 200; tries++) {
      const at = spot();
      if (!this.free(at.x, at.z) || Math.hypot(at.x - level.start.x, at.z - level.start.z) < 22 || level.halls.some((h) => h.kind === 'boss' && Math.hypot(at.x - h.x, at.z - h.z) < h.r + 6) || this.deer.some((d) => d.group.position.distanceTo(new THREE.Vector3(at.x, 0, at.z)) < 30)) continue;
      i++;
      for (let k = 0; k < 2 + (i % 2); k++) {
        const [x, z] = k ? [at.x + (rng() - 0.5) * 5, at.z + (rng() - 0.5) * 5] : [at.x, at.z];
        if (!this.free(x, z)) continue;
        const d = new Deer(x, z, k === 0, rng, coat);
        toonify(d.group, MONSTER_NO_OUTLINE);
        this.deer.push(d);
      }
    }
  }

  /** The deer (for whoever draws them): they show themselves only when near. */
  get animals(): THREE.Object3D[] {
    return this.deer.map((d) => d.group);
  }

  update(focus: { x: number; z: number }, time: number, dt: number): void {
    if (this.level.annexes?.length && focus.z > this.level.annexes[0].box.z0) {
      for (const d of this.deer) d.group.visible = false;
      for (const s of this.startled) s.mesh.visible = false;
      return;
    }
    for (const d of this.deer) d.update(focus, time, dt, this.free);
    for (const s of this.startled) {
      s.mesh.visible = true;
      s.update(focus, time, dt);
    }
  }
}
