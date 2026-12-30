import * as THREE from 'three';
import { TILE, type WalkMap } from '../game/walkmap';
import { mulberry32 } from '../util/rng';
import { LADDER } from '../player/climb';
import { MILL, TOWER, type Annex, type AnnexKind, type Spot } from './annexes';
import type { Ground } from './surface';
import { deepPlace } from './deepPlaces';
import { lostMine } from './lostMine';
import { BARK, BARK_DARK, BONE, IRON, LOG_END, MOSS, PLANK, PLANK_DARK, ROCK, ROCK_DARK, barrel, boulder, cyl, log, lump, yard, type OutpostWorks, type Yard } from './outpostKit';
import { Kit } from './works';

/** What stands in and at the doors of the places to go into (annexes.ts): roots and glowing mushrooms, the mill, the foxes' nest. (The mine: lostMine.ts.) */

const [ROOT, ROOT_DARK, ROOT_LIGHT] = [0x7a5534, 0x563a24, 0x9a7048];
const [SACK, SACK_DARK, FLOUR] = [0xd6bf90, 0xb09768, 0xf2ead6];
const [WALL_LIME, SHINGLE, SHINGLE_DARK] = [0xe2d3b0, 0x7d4a34, 0x5f3728];
const STRAW = 0xd9b457;
const BOARDS = [0x8a6038, 0x7d5632, 0x855a36, 0x745030];

interface AnnexLook {
  fog: number;
  near: number;
  far: number;
  sun: number;
  sunColor: number;
  sky: number;
  lantern: number;
  lamp: number;
  wall: readonly [number, number, number];
  floor: number;
  high: number;
  /** What the walls are: rough rock (if not said), upright boards, or courses of cut stone. */
  made?: 'boards' | 'blocks';
  ground?: Ground;
}

/** A look for each place: its air, its light, its walls and what its floor is made of. */
export const ANNEX_LOOKS: Record<AnnexKind, AnnexLook> = {
  oak: { fog: 0x120c07, near: 13, far: 46, sun: 0.75, sunColor: 0xffc890, sky: 0.7, lantern: 0xffc070, lamp: 26, wall: [0.075, 0.42, 0.2], floor: 0x7d5a38, high: 3.4 },
  den: { fog: 0x06070d, near: 8, far: 30, sun: 0.22, sunColor: 0x8fa8ff, sky: 0.45, lantern: 0xffc45a, lamp: 70, wall: [0.06, 0.3, 0.13], floor: 0x5f4630, high: 3 },
  mill: { fog: 0x140e08, near: 18, far: 50, sun: 1.7, sunColor: 0xffd8a0, sky: 0.95, lantern: 0xffd090, lamp: 10, wall: [0.08, 0.4, 0.3], floor: 0x8a6238, high: 3.6, made: 'boards' },
  mine: { fog: 0x0c0916, near: 14, far: 48, sun: 0.7, sunColor: 0xb8a8ff, sky: 0.8, lantern: 0xffc070, lamp: 26, wall: [0.71, 0.2, 0.24], floor: 0x5a4c66, high: 3.6 },
  // (As good as no light but the flame: Dungeon.lamplight.)
  catacombs: { fog: 0x030304, near: 7, far: 30, sun: 0.05, sunColor: 0x8090b0, sky: 0.1, lantern: 0xffa850, lamp: 60, wall: [0.1, 0.1, 0.36], floor: 0x7a7264, high: 3.4, made: 'blocks', ground: 'flagstone' },
  kitchen: { fog: 0x170d08, near: 18, far: 50, sun: 1.2, sunColor: 0xffc890, sky: 0.85, lantern: 0xffc880, lamp: 12, wall: [0.07, 0.42, 0.25], floor: 0x7a5636, high: 3.6, made: 'boards' },
  pumps: { fog: 0x0a1216, near: 16, far: 50, sun: 0.9, sunColor: 0xa8d8f0, sky: 0.9, lantern: 0xffd090, lamp: 18, wall: [0.5, 0.1, 0.32], floor: 0x5c6c6c, high: 3.6, made: 'blocks', ground: 'flagstone' },
  workshop: { fog: 0x140b0a, near: 14, far: 48, sun: 0.7, sunColor: 0xffb890, sky: 0.75, lantern: 0xffb070, lamp: 24, wall: [0.02, 0.09, 0.24], floor: 0x54484a, high: 3.8, ground: 'basalt' },
  vault: { fog: 0x120a08, near: 16, far: 52, sun: 0.9, sunColor: 0xffc8a0, sky: 0.8, lantern: 0xffc070, lamp: 20, wall: [0.03, 0.12, 0.27], floor: 0x5e5254, high: 4, made: 'blocks', ground: 'flagstone' },
};

/** A root (or a branch) through `points`, thick at its start. */
function root(k: Kit, points: [number, number, number][], thick: number, color: number, sides = 6): void {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const steps = Math.max(5, Math.round(curve.getLength() * 1.6));
  const g = new THREE.TubeGeometry(curve, steps, 1, sides, false);
  const p = g.getAttribute('position');
  const at = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (sides + 1)) / steps;
    curve.getPointAt(t, at);
    const r = thick * (1 - t * 0.78) * (1 + 0.12 * Math.sin(t * 23 + i));
    p.setXYZ(i, at.x + (p.getX(i) - at.x) * r, at.y + (p.getY(i) - at.y) * r, at.z + (p.getZ(i) - at.z) * r);
  }
  k.add(g, color);
}

/** A way in among great roots, the dark behind it. It opens to the south. */
function rootMouth(rng: () => number, s = 1): THREE.BufferGeometry {
  const k = new Kit();
  k.add(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.35 * s, 2.1 * s, 0.75), 0x070403, 0, 0, -0.55);
  for (const e of [-1, 1]) {
    root(k, [[e * 0.35 * s, 2.9 * s, -0.9], [e * 1.15 * s, 2.35 * s, -0.15], [e * 1.5 * s, 1.1 * s, 0.25], [e * 1.75 * s, 0.1, 0.85], [e * 2.6 * s, -0.15, 1.7]], 0.42 * s, ROOT);
    root(k, [[e * 0.6 * s, 3.4 * s, -1.1], [e * 1.8 * s, 2.3 * s, -0.5], [e * 2.4 * s, 0.7, -0.1], [e * 3.4 * s, -0.1, 0.5]], 0.36 * s, ROOT_DARK);
    root(k, [[e * 0.1, 2.75 * s, -0.35], [e * 0.55 * s, 2.35 * s, 0.05], [e * 0.95 * s, 1.75 * s, 0.1], [e * 1.12 * s, 1.0 * s, 0.05]], 0.13 * s, ROOT_LIGHT);
  }
  root(k, [[-1.4 * s, 2.0 * s, 0], [-0.4 * s, 2.55 * s, 0.12], [0.5 * s, 2.5 * s, 0.1], [1.5 * s, 1.9 * s, 0]], 0.3 * s, ROOT_LIGHT);
  for (let i = 0; i < 9; i++) k.add(lump(0.2 + rng() * 0.18), i % 3 ? MOSS : 0x86a840, (rng() - 0.5) * 3.6 * s, 2.1 * s + rng() * 0.7, -0.4 + rng() * 0.3, rng(), rng(), rng());
  return k.build();
}

/** Daylight in a cave's mouth, seen from inside: an arch of roots, bright behind. `turn` 0: it's to the south. */
function wayOut({ put, light, fire }: Yard, rng: () => number, p: Spot, north: boolean): void {
  const k = new Kit();
  for (const e of [-1, 1]) root(k, [[e * 0.2, 2.9, 0.2], [e * 1.2, 2.4, 0], [e * 1.55, 1.2, 0], [e * 1.8, 0, -0.4], [e * 2.4, -0.1, -1.1]], 0.3, e < 0 ? ROOT : ROOT_DARK);
  for (let i = 0; i < 5; i++) k.add(lump(0.16 + rng() * 0.14), MOSS, (rng() - 0.5) * 2.6, 2.6 + rng() * 0.3, 0, rng(), rng(), rng());
  put(k.build(), p.x, p.z, north ? Math.PI : 0);
  light(new Kit().add(new THREE.CircleGeometry(1.45, 18).scale(1, 1.7, 1), 0xffffff, 0, 0.6, 0.35, 0, Math.PI, 0).build(), p.x, p.z, north ? Math.PI : 0, 0xfff0c4);
  light(new Kit().add(new THREE.CircleGeometry(1.5, 18).rotateX(-Math.PI / 2).scale(1, 1, 1.5), 0xffffff, 0, 0.07, -1.4).build(), p.x, p.z, north ? Math.PI : 0, 0x9a8650);
  fire(p.x, 2, p.z + (north ? 1.4 : -1.4), 0, 26, 15, 0, 0xffe6b0);
}

/** A few mushrooms that glow in the dark. */
function glowcaps({ put, light, fire }: Yard, rng: () => number, p: Spot, color: number, lamp: boolean): void {
  const [stems, caps] = [new Kit(), new Kit()];
  for (let i = 0, n = 3 + Math.floor(rng() * 4); i < n; i++) {
    const [x, z, h] = [(rng() - 0.5) * 1.3, (rng() - 0.5) * 1.1, 0.25 + rng() * rng() * 0.9];
    stems.add(cyl(0.05 + h * 0.05, 0.035 + h * 0.03, h, 6), 0xd9d2c0, x, h / 2, z);
    caps.add(new THREE.SphereGeometry(0.13 + h * 0.24, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.75, 1), 0xffffff, x, h - 0.03, z, (rng() - 0.5) * 0.4, 0, (rng() - 0.5) * 0.4);
  }
  put(stems.build(), p.x, p.z);
  light(caps.build(), p.x, p.z, 0, color);
  if (lamp) fire(p.x, 1.1, p.z, 0, 13, 11, 0, color);
}

/** The floor tiles of `a` beside a wall: [middle of the tile, toward the wall]. */
function sides(map: WalkMap, a: Annex): { x: number; z: number; dx: number; dz: number }[] {
  const out: { x: number; z: number; dx: number; dz: number }[] = [];
  for (let r = map.row(a.box.z0); r < map.row(a.box.z1); r++)
    for (let c = map.col(a.box.x0 + 1); c < map.col(a.box.x1 - 1); c++) {
      if (!map.isFloor(c, r)) continue;
      for (const [dx, dz] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) if (!map.isFloor(c + dx, r + dz)) out.push({ ...map.centre(c, r), dx, dz });
    }
  return out;
}

/** Roots down the walls of a cave and over its floor, stones, glowing mushrooms. */
function burrow(y: Yard, rng: () => number, map: WalkMap, a: Annex, high: number, thick: number, caps: number[], every: number): void {
  const walls = sides(map, a);
  const doors = a.doors.map((d) => d.in);
  const clear = (p: Spot, r: number) => doors.every((d) => Math.hypot(d.x - p.x, d.z - p.z) > r);
  // Roots, gathered by patches so that only those near are drawn.
  const patches = new Map<string, { k: Kit; x: number; z: number; n: number }>();
  const patch = (p: Spot) => {
    const key = `${Math.floor(p.x / 14)}:${Math.floor(p.z / 14)}`;
    let q = patches.get(key);
    if (!q) patches.set(key, (q = { k: new Kit(), x: p.x, z: p.z, n: 0 }));
    q.n++;
    return q;
  };
  for (const w of walls) {
    if (!clear(w, 3.4)) continue;
    const roll = rng();
    // (The south walls stand between the camera and the hero: only low things there.)
    if (w.dz !== 1 && roll < 0.34) {
      const q = patch(w);
      const [ox, oz] = [w.x - q.x, w.z - q.z];
      const [ax, az] = [w.dz, -w.dx]; // along the wall
      const at = (out: number, along: number, up: number): [number, number, number] => [ox + w.dx * (1 - out) + ax * along, up, oz + w.dz * (1 - out) + az * along];
      const lean = (rng() - 0.5) * 2.4;
      const t = thick * (0.6 + rng() * 0.8);
      root(q.k, [at(-0.5, -lean * 0.4, high + 0.5), at(0.05, 0, high * 0.75), at(0.2, lean * 0.4, high * 0.35), at(0.55, lean * 0.7, 0.1), at(1.2 + rng(), lean, -0.05)], t, [ROOT, ROOT_DARK, ROOT_LIGHT][Math.floor(rng() * 3)]);
      if (rng() < 0.5) root(q.k, [at(-0.4, lean * 0.5, high * 0.9), at(0.1, lean * 0.2, high * 0.5), at(0.3, -lean * 0.4, 0.15)], t * 0.45, ROOT_DARK, 5);
    } else if (roll > 0.8) {
      const q = patch(w);
      boulder(q.k, rng, rng() < 0.5 ? 0x5a4a3c : 0x6b5a4a, w.x - q.x + w.dx * 0.7, 0.1, w.z - q.z + w.dz * 0.7, 0.25 + rng() * 0.35, 0.8);
    } else if (roll > 0.8 - every && clear(w, 5)) glowcaps(y, rng, { x: w.x + w.dx * 0.55, z: w.z + w.dz * 0.55 }, caps[Math.floor(rng() * caps.length)], rng() < 0.6);
  }
  for (const q of patches.values()) y.put(q.k.build(), q.x, q.z);
}

/** Great roots reaching across the queen's hall, and the wreck she has made of it. */
function throneOfRoots(y: Yard, rng: () => number, at: Spot & { r: number }): void {
  const k = new Kit();
  // Behind the chest: the oak's own heart root, forked to either side.
  for (const e of [-1, 1]) {
    root(k, [[e * 0.5, 7, -3.4], [e * 1.6, 4.2, -2.6], [e * 2.6, 1.8, -1.6], [e * 3.6, 0.3, -0.2], [e * 5.4, -0.2, 0.7]], 0.95, ROOT);
    root(k, [[e * 1.6, 5.5, -3.2], [e * 3.8, 3.4, -2.4], [e * 5.6, 1.2, -1.2], [e * 7.2, -0.2, 0]], 0.6, ROOT_DARK);
  }
  root(k, [[0, 7.5, -3.6], [0.2, 4, -3], [-0.1, 1.5, -2.6], [0, -0.2, -2.2]], 1.15, ROOT_LIGHT);
  for (let i = 0; i < 12; i++) k.add(lump(0.25 + rng() * 0.3), i % 2 ? MOSS : 0x86a840, (rng() - 0.5) * 6, 0.4 + rng() * 2.4, -2 + rng() * 0.6, rng(), rng(), rng());
  y.put(k.build(), at.x, at.z - 9);
  for (let i = 0; i < 9; i++) {
    const t = rng() * 6.28;
    const bits = new Kit();
    for (let j = 0; j < 4; j++) bits.add(cyl(0.05, 0.03, 0.5 + rng() * 0.6, 5), j % 2 ? BONE : 0xb9a888, (rng() - 0.5) * 0.9, 0.07, (rng() - 0.5) * 0.9, Math.PI / 2, 0, rng() * 3);
    y.put(bits.build(), at.x + Math.sin(t) * at.r * 0.7, at.z + Math.cos(t) * at.r * 0.7);
  }
}

function underOak(a: Annex, map: WalkMap, rng: () => number): OutpostWorks {
  const y = yard({ x: 0, z: 0 });
  const door = a.doors[0];
  y.put(rootMouth(rng), door.out.x, door.out.z - 0.5, 0, 0, [-1.75, 0.3, 0.55], [1.75, 0.3, 0.55]);
  y.fire(door.out.x, 1.5, door.out.z + 0.8, 0, 12, 9, 0, 0xffb060);
  glowcaps(y, rng, { x: door.out.x - 2.7, z: door.out.z + 1 }, 0x10b080, false);
  glowcaps(y, rng, { x: door.out.x + 2.9, z: door.out.z + 0.8 }, 0x10b080, false);
  wayOut(y, rng, door.in, false);
  burrow(y, rng, map, a, 3.4, 0.26, [0x10b080, 0x1c86d8, 0x78b414], 0.11);
  const queen = a.rooms[3];
  throneOfRoots(y, rng, queen);
  for (const e of [-1, 1]) y.fire(queen.x + e * 6, 3, queen.z - 7, 0, 24, 18, 0, 0xffb050);
  return y.works;
}

/** A fox's burrow: a low mound of earth, grown over, with a dark way in under a root. It opens to the south. */
function foxHole(rng: () => number): THREE.BufferGeometry {
  const k = new Kit();
  const [EARTH, EARTH_DARK] = [0x7a5634, 0x5e4128];
  boulder(k, rng, EARTH, 0, 0.1, -1.15, 1.5, 0.95);
  for (const e of [-1, 1]) boulder(k, rng, EARTH_DARK, e * 1.15, 0, -0.65, 0.8, 0.95);
  // The way in, and the earth they have dug out of it.
  k.add(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.68, 1.02, 0.5), 0x070403, 0, 0, 0.2);
  k.add(new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.0, 0.1, 0.75), EARTH, 0.1, 0, 1.0);
  root(k, [[-1.5, 0, 0.35], [-0.88, 0.75, 0.52], [-0.1, 1.2, 0.56], [0.75, 0.85, 0.5], [1.15, 0.25, 0.6], [1.7, -0.1, 0.9]], 0.2, ROOT);
  root(k, [[0.5, 1.5, -0.3], [0.2, 1.3, 0.4], [0.72, 0.7, 0.62], [0.85, -0.05, 0.75]], 0.12, ROOT_LIGHT);
  for (const [x, z, r] of [[-1.05, 0.75, 0.24], [-1.45, 0.4, 0.32], [1.3, 0.35, 0.28], [0.95, 1.0, 0.15]]) boulder(k, rng, rng() < 0.5 ? ROCK : ROCK_DARK, x, 0.05, z, r, 0.8);
  for (let i = 0; i < 11; i++) {
    const [t, r] = [rng() * 6.28, rng() * 0.95];
    k.add(lump(0.24 + rng() * 0.2), i % 3 ? MOSS : 0x86a840, Math.sin(t) * r, 1.42 - r * r * 0.5, -1.2 + Math.cos(t) * r * 0.8, rng(), rng(), rng());
  }
  return k.build();
}

function foxDen(a: Annex, map: WalkMap, rng: () => number): OutpostWorks {
  const y = yard({ x: 0, z: 0 });
  // (The far one lets you out to the north, toward the guardian; it's turned a little, to be seen from the south as well.)
  const dig = mulberry32(a.box.x0 * 7 + a.box.z1);
  a.doors.forEach((d, i) => y.put(foxHole(dig), d.out.x, d.out.z + (i ? 0.45 : -0.6), i ? 2.1 : 0, 0, [0, -1.15, 1.2], [-1.2, -0.5, 0.6], [1.2, -0.5, 0.6]));
  wayOut(y, rng, a.doors[0].in, false);
  wayOut(y, rng, a.doors[1].in, true);
  burrow(y, rng, map, a, 3, 0.15, [0x2266d8, 0x4a48e0], 0.045);
  // The nest: straw and leaves in a ring, and things the foxes have carried home.
  const nest = new Kit();
  for (let i = 0; i < 46; i++) {
    const [t, r] = [rng() * 6.28, 1.0 + rng() * 0.75];
    nest.add(cyl(0.035, 0.02, 0.8 + rng() * 0.5, 4), [STRAW, 0xb98c3a, 0xc9743a][i % 3], Math.sin(t) * r, 0.1 + rng() * 0.22, Math.cos(t) * r, Math.PI / 2 + (rng() - 0.5) * 0.5, 0, -t + (rng() - 0.5));
  }
  nest.add(new THREE.CylinderGeometry(1.35, 1.5, 0.12, 14), 0xa9823e, 0, 0.05, 0);
  y.put(nest.build(), a.prize.x, a.prize.z);
  const loot = new Kit();
  loot.add(new THREE.TorusGeometry(0.22, 0.06, 6, 12), 0xd8a83a, 0.3, 0.08, 0.1, Math.PI / 2).add(cyl(0.09, 0.09, 0.4, 8), 0xa8382e, -0.3, 0.1, 0.25, 0, 0.6, Math.PI / 2).box(0.36, 0.1, 0.5, 0x6a4a2a, -0.1, 0.06, -0.35, 0, 0.5);
  y.put(loot.build(), a.prize.x + 2.4, a.prize.z - 1);
  y.fire(a.prize.x, 1.7, a.prize.z, 0, 24, 13, 0, 0xffc45a);
  return y.works;
}

// ── The mill ────────────────────────────────────────────────────────────────────────────────────

/** From outside: a stone foot, limewashed walls in a timber frame, a shingled roof. South is the front. */
function millHouse(rng: () => number): { body: THREE.BufferGeometry; lit: THREE.BufferGeometry } {
  const [k, lit] = [new Kit(), new Kit()];
  const [w, d, foot, high] = [MILL.w, MILL.d, 1.5, 5];
  k.box(w * 2 - 0.15, foot, d * 2 - 0.15, ROCK_DARK, 0, foot / 2 - 0.2, 0);
  for (const [along, across, turn] of [[w, d, 0], [d, w, 1]] as const) for (const e of [-1, 1]) for (let row = 0; row < 4; row++) {
    const n = Math.round(along * 2.2);
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5 + (row % 2 ? 0.25 : -0.1)) / n - 0.5) * along * 2;
      const c = [ROCK, ROCK_DARK, 0x8c8474, 0x6f6a60][Math.floor(rng() * 4)];
      const [x, z] = turn ? [e * across, u] : [u, e * across];
      k.box(turn ? 0.26 : (along * 2) / n - 0.05, foot / 4 - 0.03, turn ? (along * 2) / n - 0.05 : 0.26, c, x, (row + 0.5) * (foot / 4) - 0.02, z, 0, (rng() - 0.5) * 0.05);
    }
  }
  k.box(w * 2 - 0.1, high - foot, d * 2 - 0.1, WALL_LIME, 0, (high + foot) / 2, 0);
  const beam = (x0: number, y0: number, x1: number, y1: number, z: number, side = false, t = 0.24) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const a = Math.atan2(y1 - y0, x1 - x0);
    if (side) k.box(t, t, len, BARK_DARK, z, (y0 + y1) / 2, (x0 + x1) / 2, -a);
    else k.box(len, t, t, BARK_DARK, (x0 + x1) / 2, (y0 + y1) / 2, z, 0, 0, a);
  };
  for (const e of [-1, 1]) {
    for (const x of [-w, -w * 0.36, w * 0.06, w]) beam(x, foot, x, high, e * d);
    for (const y of [foot, 3.35, high]) { beam(-w, y, w, y, e * d); beam(-d, y, d, y, e * w, true); }
    beam(-w, foot, -w * 0.36, 3.35, e * d, false, 0.18);
    for (const z of [-d, 0, d]) beam(z, foot, z, high, e * w, true);
    beam(-d, 3.35, 0, high, e * w, true, 0.18);
    beam(d, 3.35, 0, high, e * w, true, 0.18);
  }
  // The roof: gables east and west, rows of shingles, sagging a little.
  const rise = 3.4;
  for (const e of [-1, 1]) for (let i = 0; i < 7; i++) k.box(0.16, rise / 7 + 0.01, d * 2 * (1 - (i + 0.5) / 7), i % 2 ? PLANK_DARK : PLANK, e * (w - 0.06), high + (rise * (i + 0.5)) / 7, 0);
  const slope = Math.atan2(rise, d);
  const long = Math.hypot(rise, d) + 0.7;
  for (const e of [-1, 1]) for (let c = 0; c < 8; c++) {
    const at = ((c + 0.5) / 8) * long;
    const n = 15 + (c % 2);
    for (let i = 0; i < n; i++) {
      if (rng() < 0.03) continue; // (one missing here and there)
      const bw = (w * 2 + 1.1) / n;
      const x = -w - 0.55 + bw * (i + 0.5);
      k.box(bw * 0.93, 0.08, long / 8 + 0.14, rng() < 0.12 ? MOSS : [SHINGLE, SHINGLE_DARK, 0x8c5740, 0x6c4030][Math.floor(rng() * 4)], x, high + rise + 0.16 - Math.sin(slope) * at + (8 - c) * 0.014 + rng() * 0.04 + (x / w) ** 2 * 0.12, e * Math.cos(slope) * at, e * (slope - 0.05));
    }
  }
  k.box(w * 2 + 1.2, 0.18, 0.3, BARK_DARK, 0, high + rise + 0.24, 0);
  // The door, a lamp over it, a landing on posts; the window up in the front, lit.
  const [dx, f] = [MILL.door, d + 0.06];
  k.box(1.9, 2.5, 0.2, BARK_DARK, dx, 1.25, f).box(1.5, 2.2, 0.16, 0x0a0705, dx, 1.12, f + 0.05).box(0.12, 2.15, 1.3, PLANK, dx + 0.82, 1.1, f + 0.7, 0, 0.25);
  for (let i = 0; i < 7; i++) k.box(2.6, 0.1, 0.24, i % 2 ? PLANK : PLANK_DARK, dx, 0.08, f + 0.2 + i * 0.27);
  for (const e of [-1, 1]) {
    const wx = e * w * 0.5 + 0.3;
    k.box(1.2, 1.1, 0.16, BARK_DARK, wx, 4.15, f);
    lit.box(0.95, 0.85, 0.06, 0xffffff, wx, 4.15, f + 0.08);
    k.box(0.07, 0.9, 0.06, BARK_DARK, wx, 4.15, f + 0.13).box(1, 0.07, 0.06, BARK_DARK, wx, 4.15, f + 0.13);
  }
  // Sacks and a barrel by the wall, a hoist under the gable.
  for (const [x, z, s] of [[w + 0.7, 1.2, 1], [w + 0.75, 0.3, 0.9]]) k.add(new THREE.SphereGeometry(0.5 * s, 9, 7).scale(0.9, 1.15, 0.75), SACK, x, 0.5 * s, z);
  barrel(k, w + 0.7, 0, -0.8);
  k.box(1.6, 0.18, 0.18, BARK_DARK, w + 0.6, high + 1.7, 0).add(cyl(0.025, 0.025, 2.4, 4), BONE, w + 1.25, high + 0.5, 0).add(new THREE.TorusGeometry(0.13, 0.04, 5, 9), IRON, w + 1.25, high - 0.8, 0);
  return { body: k.build(), lit: lit.build() };
}

/** The window in every wall of the mill's lookout: half its width, and its sill and lintel over the floor. Outside, inside and from up there it's the same one. */
const PANE = { wide: 0.85, sill: 0.55, lintel: 2, high: 2.4 };

/** A wall of the lookout: limewash in a timber frame, its window open, shutters folded back. Along x, facing +Z; `half` as long, standing on `floor`. `lit`: the light in the window, seen from outside only. */
function windowWall(k: Kit, lit: Kit | null, half: number, floor: number): void {
  const { wide } = PANE;
  const [sill, lintel, top] = [floor + PANE.sill, floor + PANE.lintel, floor + PANE.high];
  for (const e of [-1, 1]) {
    k.box(half - wide - 0.04, top - floor, 0.14, WALL_LIME, (e * (half + wide + 0.04)) / 2, (floor + top) / 2, 0);
    k.box(0.16, top - floor, 0.24, BARK_DARK, e * (wide + 0.08), (floor + top) / 2, 0);
    for (let i = 0; i < 2; i++) k.box(0.27, lintel - sill, 0.06, i ? PLANK : PLANK_DARK, e * (wide + 0.32 + i * 0.28), (sill + lintel) / 2, 0.16);
    for (const y of [sill + 0.25, lintel - 0.25]) k.box(0.56, 0.08, 0.04, IRON, e * (wide + 0.46), y, 0.2);
  }
  k.box(wide * 2, sill - floor, 0.14, WALL_LIME, 0, (floor + sill) / 2, 0).box(wide * 2, top - lintel, 0.14, WALL_LIME, 0, (lintel + top) / 2, 0);
  k.box(wide * 2 + 0.5, 0.14, 0.42, BARK_DARK, 0, sill - 0.02, 0.02).box(wide * 2 + 0.36, 0.16, 0.28, BARK_DARK, 0, lintel + 0.04, 0);
  for (const y of [floor, top]) k.box(half * 2 + 0.24, 0.24, 0.24, BARK_DARK, 0, y, 0);
  k.box(0.22, top - floor, 0.22, BARK_DARK, half, (floor + top) / 2, 0);
  lit?.add(new THREE.PlaneGeometry(wide * 2, lintel - sill), 0xffffff, 0, (sill + lintel) / 2, 0.03);
}

/** A small window in the shaft of the tower, facing +Z. */
function slitWindow(k: Kit, lit: Kit, y: number): void {
  k.box(0.75, 0.95, 0.14, BARK_DARK, 0, y, 0.04);
  lit.box(0.52, 0.72, 0.06, 0xffffff, 0, y, 0.1);
}

/** Turned to side `s` of the four, `d` out from the middle. */
const toSide = (g: THREE.BufferGeometry, s: number, d: number) => g.translate(0, 0, d).rotateY((s * Math.PI) / 2);

/** The mill's tower, built like the mill: a stone foot, limewashed walls in a timber frame, and a lookout under a pointed roof with a window on every side. */
function millTower(rng: () => number): { body: THREE.BufferGeometry; lit: THREE.BufferGeometry } {
  const [k, lit] = [new Kit(), new Kit()];
  const [w, foot, neck] = [TOWER.half, 2, TOWER.window - 1.25];
  const [out, top] = [w + 0.28, neck + PANE.high];
  k.box(w * 2 - 0.1, foot + 0.6, w * 2 - 0.1, ROCK_DARK, 0, foot / 2 - 0.3, 0).box(w * 2 - 0.05, neck - foot, w * 2 - 0.05, WALL_LIME, 0, (neck + foot) / 2, 0);
  /** Something on side `s` of the four: `u` along it, `y` up, `d` out from the middle. */
  const on = (s: number, kit: Kit, long: number, high: number, thick: number, color: number, u: number, y: number, d: number, tilt = 0) => {
    const [c, n] = [Math.round(Math.cos((s * Math.PI) / 2)), Math.round(Math.sin((s * Math.PI) / 2))];
    kit.addBuilt(new Kit().box(long, high, thick, color, u, y, d, 0, 0, tilt).build().applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(c, 0, -n), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n, 0, c))));
  };
  for (let s = 0; s < 4; s++) {
    for (let row = 0; row < 5; row++) for (let i = 0; i < 4; i++) {
      const long = (w * 2) / 4;
      on(s, k, long - 0.05, foot / 5 - 0.03, 0.24, [ROCK, ROCK_DARK, 0x8c8474, 0x6f6a60][Math.floor(rng() * 4)], (i - 1.5 + (row % 2 ? 0.16 : -0.1)) * long, (row + 0.5) * (foot / 5), w);
    }
    // Posts, rails and a brace on every floor of it.
    const mid = (foot + neck) / 2;
    for (const y of [foot, mid]) on(s, k, w * 2 + 0.2, 0.22, 0.22, BARK_DARK, 0, y, w);
    on(s, k, 0.22, neck - foot, 0.22, BARK_DARK, w, mid, w);
    const rise = mid - foot;
    for (const [i, y] of [foot, mid].entries()) on(s, k, Math.hypot(w * 2, rise) - 0.1, 0.16, 0.15, BARK_DARK, 0, y + rise / 2, w, (i ? -1 : 1) * Math.atan2(rise, w * 2));
    // The lookout stands out over it, on brackets.
    const [side, pane] = [new Kit(), new Kit()];
    windowWall(side, pane, out, neck);
    k.addBuilt(toSide(side.build(), s, out));
    lit.addBuilt(toSide(pane.build(), s, out));
    for (const e of [-1, 0, 1]) on(s, k, 0.16, 0.5, 0.3, BARK_DARK, e * (w - 0.15), neck - 0.3, w + 0.12);
  }
  // Its floor, with the hatch the ladder comes up through, and boards under the roof.
  for (let i = 0; i < 8; i++) {
    const [z, wide] = [(i - 3.5) * 0.44, 0.42];
    const c = i % 2 ? PLANK : PLANK_DARK;
    if (z > 0.2 && z < 1.2) for (const e of [-1, 1]) k.box(out - 0.45, 0.1, wide, c, (e * (out + 0.45)) / 2, neck + 0.02, z);
    else k.box(out * 2, 0.1, wide, c, 0, neck + 0.02, z);
    k.box(out * 2, 0.06, wide, i % 2 ? PLANK_DARK : BARK, 0, top - 0.02, z);
  }
  for (const e of [-1, 1]) k.box(0.1, 0.12, 1.1, BARK_DARK, e * 0.48, neck + 0.08, 0.7).box(1.06, 0.12, 0.1, BARK_DARK, 0, neck + 0.08, 0.7 + e * 0.55).box(0.08, 0.7, 0.1, BARK, e * (LADDER.wide / 2), neck + 0.2, 0.42);
  k.box(0.9, 0.04, 1.02, 0x1c140e, 0, neck - 0.1, 0.7);
  for (const x of [-0.8, 0.8]) k.box(0.16, 0.16, out * 2, BARK_DARK, x, top - 0.12, 0);
  // Small ones on the way up: in the front, and to the west.
  for (const s of [0, 3]) {
    const [side, pane] = [new Kit(), new Kit()];
    slitWindow(side, pane, 4.4);
    k.addBuilt(toSide(side.build(), s, w));
    lit.addBuilt(toSide(pane.build(), s, w));
  }
  // The roof: four sides of shingles up to a point, and a vane.
  const [wide, peak, rows] = [out + 0.5, 3, 8];
  k.add(new THREE.ConeGeometry(wide * 1.36, peak, 4, 1).rotateY(Math.PI / 4), SHINGLE_DARK, 0, top + peak / 2 - 0.02, 0);
  const slope = Math.atan2(peak, wide);
  for (let s = 0; s < 4; s++) for (let row = 0; row < rows; row++) {
    const t = (row + 0.5) / rows;
    const n = Math.max(1, Math.round((1 - t) * 8));
    const long = (wide * 2 * (1 - t)) / n;
    for (let i = 0; i < n; i++) {
      const a = (s * Math.PI) / 2;
      const [u, d] = [(i - (n - 1) / 2) * long, wide * (1 - t) + 0.02];
      const g = new THREE.BoxGeometry(long * 0.94, 0.08, Math.hypot(peak, wide) / rows + 0.12).applyMatrix4(new THREE.Matrix4().makeRotationX(slope).setPosition(u, top + peak * t + 0.05 + rng() * 0.03, d));
      k.add(g, rng() < 0.12 ? MOSS : [SHINGLE, SHINGLE_DARK, 0x8c5740, 0x6c4030][Math.floor(rng() * 4)], 0, 0, 0, 0, a, 0);
    }
  }
  k.add(cyl(0.05, 0.04, 1.1, 5), IRON, 0, top + peak + 0.4, 0).box(0.75, 0.05, 0.05, IRON, 0.1, top + peak + 0.65, 0).add(new THREE.ConeGeometry(0.15, 0.32, 4), IRON, 0.58, top + peak + 0.65, 0, 0, 0, -Math.PI / 2).box(0.26, 0.26, 0.03, IRON, -0.32, top + peak + 0.68, 0);
  return { body: k.build(), lit: lit.build() };
}

/** Its inside, off the mill's west wall, twice as wide as it looks: the same stone foot, limewash and timber, a ladder (`foot`: where one stands before it) up to the lookout's floor, and the lookout's windows over it. */
function towerInside(y: Yard, foot: Spot, rng: () => number): void {
  const [high, wall, half] = [TOWER.high, -2.12, 2.98];
  const edge = -LADDER.out - 0.08;
  const landing = new Kit();
  for (let i = 0; i < 6; i++) landing.box(5.9, 0.1, 0.27, i % 2 ? PLANK : PLANK_DARK, 0, high - 0.05, edge - 0.14 - i * 0.29);
  for (const e of [-1, 1]) {
    landing.box(0.22, high - 0.1, 0.22, BARK_DARK, e * 2.7, high / 2, edge - 0.15).box(0.2, 0.2, 1.7, BARK_DARK, e * 1.5, high - 0.2, edge - 0.85);
    // (A rail on either side of the ladder.)
    landing.box(0.12, 1, 0.12, BARK, e * 0.62, high + 0.5, edge - 0.06).box(0.12, 1, 0.12, BARK, e * 2.8, high + 0.5, edge - 0.06).box(2.3, 0.1, 0.12, PLANK, e * 1.71, high + 0.98, edge - 0.06).box(2.3, 0.08, 0.08, PLANK_DARK, e * 1.71, high + 0.52, edge - 0.06);
  }
  landing.box(5.9, 0.22, 0.2, BARK_DARK, 0, high - 0.2, edge - 0.12);
  // The ladder, to the measure his hands and feet go by (climb.ts).
  for (const e of [-1, 1]) landing.box(0.08, high + LADDER.rails, 0.1, BARK, e * (LADDER.wide / 2), (high + LADDER.rails) / 2, -LADDER.out);
  for (let h = LADDER.rung; h < high + 0.01; h += LADDER.rung) landing.add(cyl(0.032, 0.032, LADDER.wide, 6), LOG_END, 0, h, -LADDER.out, 0, 0, Math.PI / 2);
  y.put(landing.build(), foot.x, foot.z, 0, 0, [-2.3, -1.4, 0.75], [-0.95, -1.4, 0.75], [0.3, -1.5, 0.75], [1.2, -1.4, 0.75], [2.4, -1.4, 0.75]);
  /** A wall of it, facing in along +Z: the shaft from `from` up (its stone foot, if it reaches the ground), and the lookout's on top. */
  const side = (long: number, from: number): Kit => {
    const k = new Kit();
    const stone = from < 2 ? 2 : from;
    if (from < 2) for (let row = 0; row < 5; row++) for (let i = 0, n = Math.round(long * 1.4); i < n; i++) {
      const w = (long * 2) / n;
      k.box(w - 0.05, 0.37, 0.2, [ROCK, ROCK_DARK, 0x8c8474, 0x6f6a60][Math.floor(rng() * 4)], (i - (n - 1) / 2 + (row % 2 ? 0.16 : -0.1)) * w, (row + 0.5) * 0.4, rng() * 0.03);
    }
    k.box(long * 2, high - stone, 0.14, WALL_LIME, 0, (high + stone) / 2, 0).box(long * 2, 0.2, 0.22, BARK_DARK, 0, stone, 0.02);
    for (const e of [-1, 1]) k.box(0.2, high - stone, 0.22, BARK_DARK, e * (long - 0.1), (high + stone) / 2, 0.02);
    if (from < 2) k.box(Math.hypot(long * 2, high - stone) - 0.3, 0.15, 0.18, BARK_DARK, 0, (high + stone) / 2, 0, 0, 0, Math.atan2(high - stone, long * 2));
    const up = new Kit();
    windowWall(up, null, long, high);
    // (Its outside is on the other side of it.)
    return k.addBuilt(up.build().rotateY(Math.PI));
  };
  const day = (x: number, z: number, turn: number) => y.light(new Kit().box(PANE.wide * 2, PANE.lintel - PANE.sill, 0.04, 0xffffff, 0, high + (PANE.sill + PANE.lintel) / 2, -0.12).build(), x, z, turn, 0xcfe8ff);
  y.put(side(half, 0).build(), foot.x, foot.z + wall);
  day(foot.x, foot.z + wall, 0);
  // Its other walls (clear when they're in the way). To the east the way in from the mill stays open.
  for (const e of [-1, 1]) {
    const k = side(2, e < 0 ? 0 : 3.5);
    const [x, z] = [foot.x + e * half, foot.z - 0.2];
    if (e < 0) {
      const pane = new Kit();
      slitWindow(k, pane, 4.4);
      y.light(pane.build(), x, z, Math.PI / 2, 0xcfe8ff);
    }
    y.put(k.build(), x, z, -e * (Math.PI / 2), 2.4);
    day(x, z, -e * (Math.PI / 2));
  }
  y.put(sacks(rng, 5), foot.x - 2, foot.z - 1.4);
  y.fire(foot.x, high + 1.5, foot.z - 1.2, 0, 26, 15, 0, 0xcfe6ff);
  y.fire(foot.x + 0.6, 2.6, foot.z + 0.6, 0, 9, 9, 0, 0xffd9a0);
}

/** The wheel: two rims, spokes and paddles, turning about z. */
function millWheel(): THREE.BufferGeometry {
  const k = new Kit().add(cyl(0.24, 0.24, 1.5, 10), BARK_DARK, 0, 0, 0, Math.PI / 2);
  for (const z of [-0.5, 0.5]) {
    k.add(new THREE.TorusGeometry(2.05, 0.11, 6, 24), PLANK_DARK, 0, 0, z).add(new THREE.TorusGeometry(1.55, 0.07, 5, 24), PLANK_DARK, 0, 0, z);
    for (let i = 0; i < 6; i++) k.box(0.14, 4.1, 0.12, BARK, 0, 0, z, 0, 0, (i / 6) * Math.PI);
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.box(0.75, 0.08, 1.1, i % 3 ? PLANK : 0x6f8a4a, Math.cos(a) * 1.95, Math.sin(a) * 1.95, 0, 0, 0, a);
  }
  return k.build();
}

/** Sacks of flour in a heap. */
function sacks(rng: () => number, n: number): THREE.BufferGeometry {
  const k = new Kit();
  for (let i = 0; i < n; i++) {
    const row = i < Math.ceil(n * 0.65) ? 0 : 1;
    const t = (i / n) * 6.28 + rng();
    const r = row ? 0.3 : 0.7;
    k.add(new THREE.SphereGeometry(0.52, 9, 7).scale(1.05, 0.72, 0.8), i % 3 ? SACK : SACK_DARK, Math.sin(t) * r, 0.36 + row * 0.62, Math.cos(t) * r, (rng() - 0.5) * 0.4, rng() * 3, (rng() - 0.5) * 0.4);
    k.add(cyl(0.05, 0.12, 0.16, 6), SACK_DARK, Math.sin(t) * (r + 0.42), 0.46 + row * 0.62, Math.cos(t) * (r + 0.42), 0, 0, 1.2);
  }
  k.add(new THREE.CircleGeometry(1.2, 14).rotateX(-Math.PI / 2), FLOUR, 0.3, 0.06, 0.4);
  return k.build();
}

function oldMill(a: Annex, map: WalkMap, rng: () => number): OutpostWorks {
  const y = yard({ x: 0, z: 0 });
  const door = a.doors[0];
  // Outside, on the north bank.
  const [mx, mz] = [door.out.x - MILL.door, door.out.z - MILL.d - 0.7];
  const house = millHouse(rng);
  const wall: [number, number, number][] = [];
  for (let x = -MILL.w + 1.2; x <= MILL.w - 1.1; x += 1.4) for (const z of [-1.6, 0, 1.6]) wall.push([x, z, 1.55]);
  y.put(house.body, mx, mz, 0, 6, ...wall);
  y.light(house.lit, mx, mz, 0, 0xffb050);
  const [tx, tz] = [door.out.x + TOWER.fromDoor.x, door.out.z + TOWER.fromDoor.z];
  const tower = millTower(rng);
  y.put(tower.body, tx, tz, 0, 4.5, [0, 0, 1.7], [-0.9, -0.9, 0.8], [0.9, -0.9, 0.8], [-0.9, 0.9, 0.8], [0.9, 0.9, 0.8]);
  y.light(tower.lit, tx, tz, 0, 0xffb050);
  y.fire(tx, TOWER.window + 0.75, tz, 0, 7, 5, 0, 0xffd9a0); // (a lamp under the lookout's roof)
  // (The brook runs east under it.)
  y.works.wheels.push({ geo: millWheel(), x: mx - 1.7, y: 1.55, z: mz + MILL.d + 0.95, turn: 0, speed: 0.55, mill: true });
  y.works.blocks.push({ x: mx - 1.7, z: mz + MILL.d + 0.9, radius: 1.1 }, { x: mx - 3, z: mz + MILL.d + 0.9, radius: 0.9 });
  y.fire(door.out.x + 1.35, 2.7, door.out.z + 0.1, 0.8, 16, 12, 0);
  // Planks over the brook to the door.
  const bridge = new Kit();
  for (const e of [-1, 1]) log(bridge, 5.6, 0.16, BARK, e * 0.8, 0.12, 0, Math.PI / 2);
  for (let i = 0; i < 14; i++) bridge.box(2.3, 0.09, 0.36, i % 3 ? PLANK : PLANK_DARK, (rng() - 0.5) * 0.12, 0.3, -2.7 + i * 0.41, 0, (rng() - 0.5) * 0.06);
  y.put(bridge.build(), door.out.x, door.out.z + 3.1);

  // Inside: boards underfoot, laid across.
  for (let r = map.row(a.box.z0); r < map.row(a.box.z1); r += 4) {
    const k = new Kit();
    let any = false;
    for (let rr = r; rr < r + 4; rr++) for (let c = map.col(a.box.x0 + 1); c < map.col(a.box.x1 - 1); c++) {
      if (!map.isFloor(c, rr)) continue;
      any = true;
      const p = map.centre(c, rr);
      for (let i = 0; i < 4; i++) k.box(TILE, 0.05, TILE / 4 - 0.03, BOARDS[Math.floor(Math.abs(Math.sin((rr * 4 + i) * 12.9 + Math.floor((c * 2 + ((rr * 4 + i) * 7) % 9) / 6) * 78.2)) * 1000) % 4], p.x - a.box.x0, 0.05, p.z - map.centre(0, r).z - 0.75 + i * 0.5);
    }
    if (any) y.put(k.build(), a.box.x0, map.centre(0, r).z);
  }
  const at = (i: number) => a.blocks[i];
  // The millstones under their hopper, the great gear driving them.
  const stones = new Kit();
  stones.add(cyl(1.9, 1.9, 0.5, 18), PLANK_DARK, 0, 0.25, 0).add(cyl(1.6, 1.6, 0.42, 20), ROCK, 0, 0.72, 0).add(cyl(1.55, 1.55, 0.36, 20), 0x9a948a, 0, 1.14, 0).add(cyl(0.3, 0.3, 0.1, 10), 0x2a2622, 0, 1.33, 0);
  for (let i = 0; i < 8; i++) stones.box(1.1, 0.02, 0.05, ROCK_DARK, Math.cos(i * 0.785) * 0.85, 1.33, Math.sin(i * 0.785) * 0.85, 0, -i * 0.785);
  for (const e of [-1, 1]) for (const f of [-1, 1]) stones.box(0.2, 3.3, 0.2, BARK, e * 1.6, 1.65, f * 1.3, f * 0.06, 0, -e * 0.06);
  stones.add(new THREE.CylinderGeometry(1.25, 0.3, 1.1, 4, 1, true), PLANK, 0, 2.5, 0, 0, Math.PI / 4);
  y.put(stones.build(), at(0).x, at(0).z, 0, 2.4);
  const gear = new Kit().add(new THREE.TorusGeometry(1.35, 0.13, 6, 24), BARK).add(cyl(0.16, 0.16, 0.8, 8), BARK_DARK, 0, 0, 0, Math.PI / 2);
  for (let i = 0; i < 3; i++) gear.box(0.16, 2.7, 0.12, PLANK_DARK, 0, 0, 0, 0, 0, (i / 3) * Math.PI);
  for (let i = 0; i < 20; i++) gear.box(0.24, 0.13, 0.16, LOG_END, Math.cos((i / 20) * 6.283) * 1.52, Math.sin((i / 20) * 6.283) * 1.52, 0, 0, 0, (i / 20) * 6.283);
  y.works.wheels.push({ geo: gear.build(), x: at(0).x, y: 1.7, z: door.in.z + 0.05, turn: 0, speed: 0.6, mill: true });
  // (On the wheel's own axle, through the front wall; it turns the stones from there.)
  const long = door.in.z + 0.5 - at(0).z - 1.2;
  const axle = new Kit().add(cyl(0.17, 0.17, long, 8), BARK, 0, 1.7, 0, Math.PI / 2);
  for (const e of [-1, 1]) axle.box(0.2, 1.6, 0.2, BARK_DARK, e * 0.32, 0.8, 0).box(0.2, 0.2, 0.9, PLANK_DARK, e * 0.32, 0.1, 0);
  axle.box(0.95, 0.18, 0.24, BARK_DARK, 0, 1.45, 0);
  y.put(axle.build(), at(0).x, door.in.z + 0.5 - long / 2, 0, 0, [0, -0.7, 0.8], [0, 0.4, 0.8], [0, 1.3, 0.8]);
  y.put(sacks(rng, 8), at(1).x, at(1).z);
  y.put(sacks(rng, 6), at(2).x, at(2).z, 1.2);
  const barrels = new Kit();
  barrel(barrels, -0.35, 0, 0.2);
  barrel(barrels, 0.45, 0, -0.2, 0.9);
  y.put(barrels.build(), at(3).x, at(3).z);
  y.put(sacks(rng, 7), at(4).x, at(4).z, 0.5);
  y.put(barrels.build(), at(5).x, at(5).z, 1);
  // The wolves' bed.
  const bed = new Kit();
  for (let i = 0; i < 40; i++) bed.add(cyl(0.03, 0.02, 0.9, 4), i % 2 ? STRAW : 0xb98c3a, (rng() - 0.5) * 2.4, 0.08 + rng() * 0.14, (rng() - 0.5) * 2, Math.PI / 2, 0, rng() * 3);
  y.put(bed.build(), at(6).x, at(6).z);
  towerInside(y, a.window!, rng);
  // The door out, lanterns on the walls.
  const frame = new Kit();
  for (const e of [-1, 1]) frame.box(0.26, 2.6, 0.26, BARK_DARK, e * 1.1, 1.3, 0.3);
  frame.box(2.6, 0.26, 0.3, BARK_DARK, 0, 2.65, 0.3);
  y.put(frame.build(), door.in.x, door.in.z);
  y.light(new Kit().box(1.9, 2.4, 0.05, 0xffffff, 0, 1.25, 0.45).add(new THREE.PlaneGeometry(1.8, 2.4).rotateX(-Math.PI / 2), 0xffffff, 0, 0.09, -0.8).build(), door.in.x, door.in.z, 0, 0xffeec0);
  y.fire(door.in.x, 1.9, door.in.z - 1, 0, 20, 12, 0, 0xffe6b0);
  for (const [r, x, z] of [[0, -3.4, -8.2], [0, 9.6, -8.2], [0, -10.2, -4.4]] as const) {
    const p = a.rooms[r];
    y.put(new Kit().add(cyl(0.12, 0.12, 0.05, 6), IRON, 0, 2.2, 0).add(new THREE.ConeGeometry(0.2, 0.16, 6), IRON, 0, 2.62, 0).build(), p.x + x, p.z + z);
    y.light(new Kit().add(cyl(0.1, 0.13, 0.32, 6), 0xffffff, 0, 2.4, 0).build(), p.x + x, p.z + z, 0, 0xffc460);
    y.fire(p.x + x, 2.4, p.z + z + 0.4, 0.8, 16, 13, 0);
  }
  for (const b of a.blocks.slice(0, 6)) y.works.blocks.push({ x: b.x, z: b.z, radius: b.r - 0.15 });
  return y.works;
}

/** Everything that stands in `a` and at its doors. */
export function annexWorks(a: Annex, map: WalkMap, seed: number): OutpostWorks {
  const rng = mulberry32(seed ^ 0x0a4e ^ a.kind.charCodeAt(0));
  if (a.kind === 'mine') return lostMine(a, sides(map, a), rng);
  if (a.kind === 'oak') return underOak(a, map, rng);
  if (a.kind === 'mill') return oldMill(a, map, rng);
  return a.kind === 'den' ? foxDen(a, map, rng) : deepPlace(a, sides(map, a), rng);
}
