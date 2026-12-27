import * as THREE from 'three';
import type { Annex, Spot } from './annexes';
import { pickaxe, shard, stores, tub } from './minersPost';
import { BARK, BARK_DARK, IRON, PLANK, PLANK_DARK, barrel, beam, boulder, cyl, yard, type OutpostWorks, type Yard } from './outpostKit';
import { Kit } from './works';

/** What stands in the Lost Mine (annexes.ts) and at its two mouths: props, lanterns, veins of crystal, and what the miners left. */

const [VIOLET, BLUE, PINK] = [0xa060ff, 0x4aa4ff, 0xff70c8];
const STONE = [0x4d4470, 0x584e7e, 0x443c64];

/** A lantern hanging from an iron hook on a post. */
export function lantern({ put, light, fire }: Yard, x: number, z: number, e: number, strength = 15): void {
  put(new Kit().add(cyl(0.1, 0.08, 2.7, 6), BARK, 0, 1.35, 0).add(cyl(0.035, 0.035, 0.6, 5), IRON, e * 0.27, 2.6, 0, 0, 0, Math.PI / 2).add(new THREE.ConeGeometry(0.17, 0.14, 6), IRON, e * 0.52, 2.5, 0).add(cyl(0.12, 0.12, 0.05, 6), IRON, e * 0.52, 2.1, 0).build(), x, z);
  light(new Kit().add(cyl(0.09, 0.11, 0.3, 6), 0xffffff, e * 0.52, 2.28, 0).build(), x, z, 0, 0xffc460);
  fire(x + e * 0.52, 2.28, z + 0.2, 0.8, strength, 12, 0);
}

/** A set of props over the way from one side to the other: two posts, a beam, and struts between. `turn`: which way it's walked. */
function props(rng: () => number, half: number): THREE.BufferGeometry {
  const k = new Kit();
  for (const e of [-1, 1]) {
    k.add(cyl(0.2, 0.17, 3.3, 7), BARK, e * half, 1.65, 0, 0, 0, e * 0.05);
    beam(k, [e * (half - 0.05), 2.2, 0], [e * (half - 0.95), 3.2, 0], 0.09, BARK_DARK);
  }
  k.add(cyl(0.21, 0.19, half * 2 + 0.8, 7), BARK_DARK, 0, 3.4, 0, 0, 0, Math.PI / 2 + (rng() - 0.5) * 0.05);
  return k.build();
}

/** A vein of crystal broken open in the rock, chips below it. It faces `turn`. */
function vein(y: Yard, rng: () => number, p: Spot, turn: number, color: number, big: number, lit: boolean): void {
  const [rock, ore] = [new Kit(), new Kit()];
  for (let i = 0; i < 4; i++) boulder(rock, rng, STONE[i % 3], (i - 1.5) * 0.7 * big, 0.2 + rng() * 0.4, -0.35 * big - rng() * 0.4, (0.35 + rng() * 0.25) * big);
  for (let i = 0; i < 5; i++) shard(ore, (i - 2) * 0.45 * big, 0.15, (rng() - 0.5) * 0.4, (1.25 - Math.abs(i - 2) * 0.32 + rng() * 0.4) * big, -(i - 2) * 0.2, 0.15 + rng() * 0.3);
  for (let i = 0; i < 6; i++) ore.add(new THREE.OctahedronGeometry(0.06 + rng() * 0.07, 0), 0xffffff, (rng() - 0.5) * 2 * big, 0.07, 0.6 + rng() * 0.8, rng() * 3, rng() * 3);
  y.put(rock.build(), p.x, p.z, turn);
  y.light(ore.build(), p.x, p.z, turn, color);
  if (lit) y.fire(p.x + Math.sin(turn) * 0.8, 1.3, p.z + Math.cos(turn) * 0.8, 0, 15, 12, 0, color);
}

/** Rock as a level's own walls are made of (`tint`: rooms.ts, wall): rough lumps, no two alike. */
export type Tint = readonly [h: number, s: number, l: number];
const CAVE: Tint = [0.7, 0.24, 0.27];
function rock(k: Kit, rng: () => number, tint: Tint, x: number, y: number, z: number, wide: number, high: number, tone = 1): void {
  const color = new THREE.Color().setHSL((tint[0] + (rng() - 0.5) * 0.06 + 1) % 1, tint[1], (tint[2] + (rng() - 0.5) * 0.07) * tone);
  // (Turned first, then stretched, as the walls' are.)
  const turned = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rng() * 3, rng() * 3, rng() * 3));
  k.add(new THREE.IcosahedronGeometry(1, 0).applyMatrix4(turned).scale(wide, high, wide), color.getHex(), x, y, z);
}

/** The outline of the hole, from the left foot over the top to the right: wider at the bottom, and never even. */
const HOLE: [number, number][] = [[-2.15, -0.1], [-2.3, 0.9], [-1.95, 1.9], [-1.5, 2.75], [-0.6, 3.35], [0.35, 3.2], [1.2, 2.85], [1.85, 2.1], [2.05, 1.1], [2.3, -0.1]];
/** How far the rock is open behind a mouth (dungeon.ts leaves its walls out there). */
export const MOUTH = { wide: 3, deep: 4.4 };

/** A cave's mouth in the rock face, open to the south: a ragged hole running back into the dark, the miners' props just inside. */
export function caveMouth(rng: () => number, tint: Tint = CAVE): THREE.BufferGeometry {
  const k = new Kit();
  // The throat: the hole's outline again and again, smaller and darker, to black.
  const rings = [0.3, -0.7, -1.7, -2.7, -3.6].map((z, i) => HOLE.map(([x, y]) => {
    const t = 1 - i * 0.09;
    const [jx, jy] = [(rng() - 0.5) * 0.35, (rng() - 0.5) * 0.3];
    return new THREE.Vector3(x * t + (i ? jx : 0), Math.max(-0.1, y * t + (i && y > 0 ? jy : 0)), z);
  }));
  const face = (color: number, ...points: THREE.Vector3[]) => {
    const g = new THREE.BufferGeometry().setFromPoints(points);
    g.computeVertexNormals();
    k.add(g, color);
  };
  const dark = [0x3a3452, 0x1f1b30, 0x0d0b16, 0x040308];
  for (let i = 0; i + 1 < rings.length; i++) {
    const [a, b] = [rings[i], rings[i + 1]];
    for (let j = 0; j + 1 < a.length; j++) face(dark[i], a[j], a[j + 1], b[j], a[j + 1], b[j + 1], b[j]);
    // (The floor goes dark with it.)
    if (i) {
      const [l, r] = [(v: THREE.Vector3[]) => v[0].clone().setY(0.04), (v: THREE.Vector3[]) => v[v.length - 1].clone().setY(0.04)];
      face(dark[i], l(a), r(a), l(b), r(a), r(b), l(b));
    }
  }
  const end = rings[rings.length - 1];
  for (let j = 1; j + 1 < end.length; j++) face(0x020104, end[0], end[j], end[j + 1]);
  // The lip: rocks around the hole, clear of it; bigger ones behind, to bury the throat in the hill.
  HOLE.forEach(([x, y], j) => {
    const d = Math.hypot(x, y - 1.2);
    const [ux, uy] = [x / d, (y - 1.2) / d];
    const w = 0.75 + rng() * 0.35;
    rock(k, rng, tint, x + ux * w * 0.8, Math.max(0.3, y + uy * w * 0.8), 0.1 + rng() * 0.45, w, w * (0.9 + rng() * 0.4));
    if (j % 2 === 0) rock(k, rng, tint, x + ux * 1.9, Math.max(0.8, y + uy * 1.7), -0.9 - rng() * 0.5, 1.4, 1.3 + rng() * 0.5);
  });
  for (const [x, y, z] of [[-1.7, 4.8, -2.2], [0.2, 5, -1.8], [1.8, 4.8, -2.4], [-3.6, 2.2, -2.8], [3.6, 2.3, -2.7], [-1, 3.6, -5.2], [1.2, 3.4, -5.2], [-1.4, 1.2, -5.5], [1.4, 1.2, -5.5]]) rock(k, rng, tint, x, y, z, 1.45, 1.5 + rng() * 0.4);
  // Teeth of rock hanging from the top; rubble fallen at the feet.
  for (const [x, y, h] of [[-1.05, 3.1, 0.7], [-0.2, 3.35, 0.5], [0.85, 3.05, 0.85]]) k.add(new THREE.ConeGeometry(0.2, h, 5), 0x453d63, x, y - h / 2 + 0.15, 0.25, Math.PI, rng() * 3, 0);
  for (let i = 0; i < 7; i++) {
    const e = i % 2 ? 1 : -1;
    const w = 0.16 + rng() * 0.24;
    rock(k, rng, tint, e * (1.9 + rng() * 1.3), w * 0.5, 1 + rng() * 0.9, w, w);
  }
  // The miners' props, a little way in and none too straight.
  for (const [e, x, lean] of [[-1, -1.45, 0.07], [1, 1.5, 0.03]]) {
    k.add(cyl(0.17, 0.2, 2.6, 7), BARK, x, 1.3, -0.55, 0, 0, -e * lean);
    beam(k, [x, 1.75, -0.55], [x - e * 0.65, 2.5, -0.55], 0.08, BARK_DARK);
  }
  k.add(cyl(0.17, 0.2, 3.5, 7), BARK_DARK, 0, 2.62, -0.55, 0, 0, Math.PI / 2 + 0.05);
  return k.build();
}

/** A lantern on a chain under the mouth's beam. */
export function hanging({ put, light, fire }: Yard, x: number, z: number): void {
  put(new Kit().add(cyl(0.02, 0.02, 0.4, 4), IRON, 0, 2.35, 0).add(new THREE.ConeGeometry(0.17, 0.14, 6), IRON, 0, 2.14, 0).add(cyl(0.12, 0.12, 0.05, 6), IRON, 0, 1.76, 0).build(), x, z);
  light(new Kit().add(cyl(0.09, 0.11, 0.3, 6), 0xffffff, 0, 1.93, 0).build(), x, z, 0, 0xffc460);
  fire(x, 1.93, z + 0.35, 0.8, 17, 13, 0);
}

/** A mouth from inside: daylight (such as the level has) in a frame of props, to the south (or the north). */
export function wayOut(y: Yard, rng: () => number, p: Spot, color = 0x6f62b4, north = false): void {
  const turn = north ? Math.PI : 0;
  const floor = new THREE.Color(color).multiplyScalar(0.5).getHex();
  y.put(props(rng, 1.5), p.x, p.z, turn);
  y.light(new Kit().box(2.7, 3, 0.05, 0xffffff, 0, 1.5, 0.4).build(), p.x, p.z, turn, color);
  y.light(new Kit().add(new THREE.CircleGeometry(1.5, 18).rotateX(-Math.PI / 2).scale(1, 1, 1.5), 0xffffff, 0, 0.07, -1.4).build(), p.x, p.z, turn, floor);
  y.fire(p.x, 2, p.z + (north ? 1.4 : -1.4), 0, 24, 14, 0, new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.5).getHex());
}

export function lostMine(a: Annex, walls: { x: number; z: number; dx: number; dz: number }[], rng: () => number): OutpostWorks {
  const y = yard({ x: 0, z: 0 });
  const rails = a.quest!.path;
  const off = (list: readonly Spot[], p: Spot) => list.reduce((d, q) => Math.min(d, Math.hypot(q.x - p.x, q.z - p.z)), Infinity);
  const [, hall, gallery, face] = a.rooms;

  // Both mouths, seen from the cave.
  a.doors.forEach((d, i) => {
    y.put(caveMouth(rng), d.out.x, d.out.z, 0, 0, [-2.6, 0.2, 0.7], [2.6, 0.2, 0.7]);
    hanging(y, d.out.x + 0.75, d.out.z - 0.4);
    const ore = new Kit();
    for (const [x, h, lean] of [[-3.2, 1.1, 0.35], [-2.85, 0.65, -0.2], [3.1, 0.85, -0.4]]) shard(ore, x, 0.1, 1.05, h, lean, 0.2);
    y.light(ore.build(), d.out.x, d.out.z, 0, i ? BLUE : VIOLET);
    const by = new Kit();
    if (i) for (let k = 0; k < 4; k++) by.box(0.24, 0.07, 1.7, k % 2 ? PLANK : PLANK_DARK, 0, 0.05, 0.2 + k * 0.7, 0, Math.PI / 2);
    else {
      pickaxe(by, 2.5, 0, 1.5, 1.2, -0.3);
      barrel(by, 3.3, 0, 2, 0.9);
    }
    y.put(by.build(), d.out.x, d.out.z, 0, 0, ...(i ? [] : [[3.3, 2, 0.4] as [number, number, number]]));
    wayOut(y, rng, d.in);
  });

  // Props along the way down, each square to it.
  for (let i = 0; i < 3; i++) {
    const [p, q] = [a.rooms[i], a.rooms[i + 1]];
    const long = Math.hypot(q.x - p.x, q.z - p.z);
    const free = long - p.r - q.r;
    const n = Math.max(1, Math.floor(free / 5));
    for (let k = 0; k < n; k++) {
      const t = (p.r + (free * (k + 0.5)) / n) / long;
      const at = { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t };
      // (The way winds a little: in the middle of what is open there.)
      const near = walls.filter((w) => Math.hypot(w.x - at.x, w.z - at.z) < 5);
      if (near.length) [at.x, at.z] = [near.reduce((s, w) => s + w.x, 0) / near.length, near.reduce((s, w) => s + w.z, 0) / near.length];
      const turn = Math.atan2(q.x - p.x, q.z - p.z);
      y.put(props(rng, 2.7), at.x, at.z, turn, 2.7);
    }
  }

  // Veins and rubble along the walls; lanterns where the rails run.
  const lamps: Spot[] = [];
  const veins: Spot[] = [];
  const doors = a.doors.map((d) => d.in);
  for (const w of walls) {
    const p = { x: w.x + w.dx * 0.6, z: w.z + w.dz * 0.6 };
    if (off(doors, w) < 4) continue;
    const track = off(rails, w);
    if (w.dz !== 1 && track > 2.2 && off(veins, p) > 8 && rng() < 0.4) {
      veins.push(p);
      vein(y, rng, p, Math.atan2(-w.dx, -w.dz), [VIOLET, BLUE, PINK][Math.floor(rng() * 3)], 0.7 + rng() * 0.45, veins.length % 2 === 0);
    } else if (track < 3 && track > 1.9 && off(lamps, p) > 13 && off(veins, p) > 3) {
      lamps.push(p);
      lantern(y, p.x, p.z, w.dx > 0 ? -1 : 1, 13);
    } else if (rng() < 0.1 && track > 2) {
      const k = new Kit();
      boulder(k, rng, STONE[Math.floor(rng() * 3)], 0, 0.1, 0, 0.3 + rng() * 0.35, 0.8);
      y.put(k.build(), p.x, p.z);
    }
  }

  // The hall: what was stored there. The gallery: a tub that never got out.
  y.put(stores(rng), hall.x + hall.r * 0.45, hall.z - hall.r * 0.55, 0.4, 0, [0, 0, 1.2]);
  lantern(y, hall.x - hall.r * 0.5, hall.z - hall.r * 0.5, 1);
  const lost = tub(rng, true);
  y.put(lost.body, gallery.x, gallery.z - gallery.r * 0.6, 0.5, 0, [0, 0, 1.1]);
  if (lost.ore) y.light(lost.ore, gallery.x, gallery.z - gallery.r * 0.6, 0.5, BLUE);

  // The face: the great vein they were after, picks still standing in front of it.
  const at = { x: face.x - Math.sign(face.x - a.quest!.x) * 0.5, z: face.z - face.r * 0.82 };
  vein(y, rng, at, 0, VIOLET, 2.1, true);
  y.works.blocks.push({ x: at.x, z: at.z - 0.2, radius: 1.8 });
  const left = new Kit();
  pickaxe(left, 0, 0, 0, 1.3, 0.35);
  pickaxe(left, 0.9, 0, 0.3, 1.2, -0.5);
  for (let i = 0; i < 3; i++) left.box(1.6, 0.08, 0.28, i % 2 ? PLANK : PLANK_DARK, 0.4, 0.05 + i * 0.09, 1.5, 0, (rng() - 0.5) * 0.3);
  y.put(left.build(), at.x + (a.prize.x < at.x ? 2.6 : -3.4), at.z + 1.6);
  for (const e of [-1, 1]) lantern(y, face.x + e * face.r * 0.72, face.z + face.r * 0.35, -e, 22);
  return y.works;
}
