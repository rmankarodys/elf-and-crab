import * as THREE from 'three';
import type { Annex, Spot } from './annexes';
import { caveMouth, hanging, lantern, wayOut, type Tint } from './lostMine';
import { BARK, BARK_DARK, BONE, HIDE, HIDE_DARK, IRON, PLANK, PLANK_DARK, barrel, boulder, cyl, lump, yard, type OutpostWorks } from './outpostKit';
import { Kit } from './works';

/** What stands in the places of levels 3 to 7 (annexes.ts) and at their doors in the level. */

type Side = { x: number; z: number; dx: number; dz: number };
type Rng = () => number;
const [BRASS, GOLD, COPPER] = [0xb08a3c, 0xf0b840, 0xb8643a];

/** `tint`, a little lighter or darker each time. */
const shade = (tint: Tint, rng: Rng, tone = 1): number => new THREE.Color().setHSL(tint[0], tint[1], Math.min(0.9, tint[2] * tone * (0.82 + rng() * 0.36))).getHex();

/**
 * The front of a building let into a wall, open to the south: courses of stone (or logs) with a doorway
 * in the middle and the dark behind it. dungeon.ts leaves its own walls out there (MOUTH).
 */
function front(k: Kit, rng: Rng, tint: Tint, high: number, logs = false): void {
  const rows = Math.round(high / 0.55);
  for (let r = 0; r < rows; r++) {
    const y = (r + 0.5) * (high / rows);
    const tall = high / rows - 0.03;
    const door = y < 2.75;
    if (logs) {
      for (const [x, long] of door ? [[-2.2, 1.9], [2.2, 1.9]] : [[0, 6.4]]) k.add(cyl(tall / 2, tall / 2, long, 8), r % 2 ? BARK : BARK_DARK, x, y, -0.1 + (r % 2) * 0.05, 0, 0, Math.PI / 2);
      continue;
    }
    for (let x = -3.1 + (r % 2 ? 0 : -0.45); x < 3.1; ) {
      const long = 0.75 + rng() * 0.35;
      const [a, b] = [Math.max(-3.1, x), Math.min(3.1, x + long)];
      x += long;
      // (Cut off at the doorway.)
      for (const [from, to] of door ? [[a, Math.min(b, -1.2)], [Math.max(a, 1.2), b]] : [[a, b]]) if (to - from > 0.08) k.box(to - from - 0.03, tall, 0.7, shade(tint, rng), (from + to) / 2, y, -0.2 + rng() * 0.06);
    }
  }
  // Its body behind, and the way in: walls and floor going to black.
  const body = shade(tint, () => 0.5, 0.6);
  for (const e of [-1, 1]) k.box(1.9, high, 3.8, body, e * 2.15, high / 2, -2.4).box(0.06, 2.75, 2, 0x17131a, e * 1.18, 1.37, -1.4);
  k.box(6.2, high - 2.75, 3.8, body, 0, (high + 2.75) / 2, -2.4).box(2.4, 2.8, 0.1, 0x030204, 0, 1.4, -2.3).box(2.4, 0.05, 1.9, 0x0d0a10, 0, 0.04, -1.5);
}

/** Things to stand along the walls of a place, no closer than `gap` to each other, and clear of `keep`. */
function along(walls: Side[], rng: Rng, gap: number, keep: readonly (Spot & { r: number })[], put: (p: Spot, turn: number, n: number) => void): void {
  const done: Spot[] = [];
  for (const w of walls) {
    const p = { x: w.x + w.dx * 0.45, z: w.z + w.dz * 0.45 };
    if (w.dz === 1 || rng() < 0.3 || done.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < gap) || keep.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < q.r)) continue;
    put(p, Math.atan2(-w.dx, -w.dz), done.length);
    done.push(p);
  }
}
const doorsOf = (a: Annex, r = 3.5) => a.doors.map((d) => ({ ...d.in, r }));

// ── The Catacombs ───────────────────────────────────────────────────────────────────────────────

const PALE: Tint = [0.1, 0.1, 0.44];

function catacombs(a: Annex, walls: Side[], rng: Rng): OutpostWorks {
  const y = yard({ x: 0, z: 0 });
  const { out } = a.doors[0];
  // A mausoleum's front: steps, columns, a gable with a skull in it.
  const k = new Kit();
  front(k, rng, PALE, 3.7);
  for (const [i, w] of [[0, 4.2], [1, 3.6]] as const) k.box(w, 0.14 * (i + 1), 0.7, shade(PALE, rng, 1.1), 0, 0.07 * (i + 1), 1.1 - i * 0.6);
  for (const e of [-1, 1]) k.add(cyl(0.34, 0.28, 3.1, 10), shade(PALE, rng, 1.25), e * 1.75, 1.7, 0.45).box(0.9, 0.24, 0.9, shade(PALE, rng, 1.1), e * 1.75, 0.14, 0.45).box(0.86, 0.26, 0.86, shade(PALE, rng, 1.1), e * 1.75, 3.3, 0.45);
  k.box(6.6, 0.4, 1.5, shade(PALE, rng, 1.15), 0, 3.65, 0.1);
  const gable = new THREE.Shape([new THREE.Vector2(-3.2, 0), new THREE.Vector2(3.2, 0), new THREE.Vector2(0, 1.7)]);
  k.add(new THREE.ExtrudeGeometry(gable, { depth: 1, bevelEnabled: false }), shade(PALE, rng), 0, 3.85, -0.5);
  k.add(new THREE.SphereGeometry(0.36, 10, 8), BONE, 0, 4.5, 0.55).box(0.34, 0.2, 0.2, BONE, 0, 4.16, 0.68);
  for (const e of [-1, 1]) k.add(new THREE.SphereGeometry(0.1, 7, 6), 0x15101a, e * 0.14, 4.5, 0.87);
  y.put(k.build(), out.x, out.z, 0, 0, [-2.3, 0.3, 0.9], [2.3, 0.3, 0.9]);
  for (const e of [-1, 1]) {
    y.put(new Kit().add(cyl(0.3, 0.42, 0.7, 8), shade(PALE, rng), 0, 0.35, 0).add(cyl(0.05, 0.05, 0.3, 6), BONE, -0.1, 0.85, 0).add(cyl(0.05, 0.05, 0.45, 6), BONE, 0.12, 0.9, 0.05).build(), out.x + e * 2.9, out.z + 1.7, 0, 0, [0, 0, 0.35]);
    y.fire(out.x + e * 2.9, 1.25, out.z + 1.75, 0.8, 11, 10, 0, 0xffc070);
  }
  wayOut(y, rng, a.doors[0].in, 0x5f8a80);
  // Burial niches in the walls: a shelf, somebody on it. Bones and urns between.
  const keep = [...doorsOf(a), ...a.quest!.spots.map((p) => ({ ...p, r: 2.4 }))];
  along(walls, rng, 3.4, keep, (p, turn, n) => {
    const b = new Kit();
    if (n % 3 < 2) {
      b.box(2.2, 0.6, 0.85, shade(PALE, rng, 0.8), 0, 0.3, 0).box(2.3, 0.1, 0.95, shade(PALE, rng), 0, 0.65, 0);
      if (n % 3) b.add(new THREE.SphereGeometry(0.17, 8, 6), BONE, -0.75, 0.86, 0).add(cyl(0.05, 0.05, 1.1, 5), BONE, 0.1, 0.76, 0.05, 0, 0, Math.PI / 2).add(cyl(0.04, 0.04, 0.6, 5), BONE, 0.3, 0.76, -0.2, 0, 0.5, Math.PI / 2);
      else b.box(2.1, 0.32, 0.75, shade(PALE, rng, 1.1), 0, 0.86, 0, 0, 0.06);
      y.put(b.build(), p.x, p.z, turn, 0, [-0.6, 0, 0.5], [0.6, 0, 0.5]);
    } else {
      for (const [x, h] of [[-0.4, 0.6], [0.25, 0.8]]) b.add(cyl(0.16, 0.26, h * 0.7, 8), COPPER, x, h * 0.35, 0).add(cyl(0.26, 0.12, h * 0.3, 8), COPPER, x, h * 0.85, 0);
      for (let i = 0; i < 4; i++) b.add(new THREE.SphereGeometry(0.15, 7, 5), BONE, 0.65 + (i % 2) * 0.28, 0.13 + (i > 1 ? 0.2 : 0), 0.1 + rng() * 0.2);
      y.put(b.build(), p.x, p.z, turn, 0, [0, 0, 0.45]);
    }
  });
  // The lights: the brazier's, and each old lamp's (dark till it's lit: Dungeon.lamplight).
  y.fire(a.quest!.x, 1.9, a.quest!.z, 0, 42, 17, 0, 0xff9a40);
  for (const p of a.quest!.spots) y.fire(p.x, 2.3, p.z, 0, 38, 16, 0, 0xffa850);
  return y.works;
}

// ── The Orc Kitchen ─────────────────────────────────────────────────────────────────────────────

const LOGS: Tint = [0.07, 0.42, 0.26];

/** A sausage (or an onion string) of `n`, hanging. */
function strings(k: Kit, x: number, y: number, z: number, n: number, color: number): void {
  for (let i = 0; i < n; i++) k.add(new THREE.SphereGeometry(0.11, 7, 5).scale(0.8, 1.35, 0.8), color, x, y - i * 0.25, z);
}

function kitchen(a: Annex, walls: Side[], rng: Rng): OutpostWorks {
  const y = yard({ x: 0, z: 0 });
  const { out } = a.doors[0];
  // A log house: a hide roof, a smoking chimney, a pot for a sign.
  const k = new Kit();
  front(k, rng, LOGS, 3.5, true);
  for (const e of [-1, 1]) {
    k.box(3.9, 0.22, 4.8, e < 0 ? HIDE : HIDE_DARK, e * 1.72, 4.35, -1.9, 0, 0, -e * 0.5);
    k.add(cyl(0.2, 0.17, 3, 7), BARK, e * 1.35, 1.45, 0.3).add(new THREE.ConeGeometry(0.12, 0.9, 6), BONE, e * 0.5, 5.4, 0.4, 0, 0, -e * 0.55);
  }
  for (let i = 0; i < 4; i++) k.add(cyl(0.16, 0.16, 5.4 - i * 1.2, 7), i % 2 ? BARK : BARK_DARK, 0, 3.7 + i * 0.32, 0.1, 0, 0, Math.PI / 2);
  k.box(1.2, 2.6, 1.2, 0x6b625c, 1.7, 5.2, -2.6).box(1.4, 0.25, 1.4, 0x57504b, 1.7, 6.5, -2.6);
  k.add(cyl(0.1, 0.1, 1.6, 6), BARK_DARK, -1.9, 3, 0.9, Math.PI / 2).add(cyl(0.42, 0.3, 0.45, 10), IRON, -1.9, 2.4, 1.5).add(cyl(0.02, 0.02, 0.5, 4), IRON, -1.9, 2.8, 1.5);
  strings(k, 1.75, 2.7, 0.35, 5, 0xa84a34);
  strings(k, 2.3, 2.6, 0.35, 4, 0xe0c078);
  barrel(k, -2.7, 0, 1.2);
  y.put(k.build(), out.x, out.z, 0, 0, [-2.4, 0.3, 0.95], [2.4, 0.2, 0.95], [-2.7, 1.2, 0.45]);
  y.works.smoke.push({ x: out.x + 1.7, y: 6.8, z: out.z - 2.6 });
  hanging(y, out.x + 0.7, out.z + 0.35);
  wayOut(y, rng, a.doors[0].in, 0xffc890);
  // The hearth under the pot, tables, and what hangs over them.
  const pot = a.quest!;
  y.fire(pot.x, 0.6, pot.z + 0.9, 1.6, 26, 16, 1);
  for (const [x, z, turn] of [[-9.5, 4.5, 0], [9.5, 4.5, 0], [-9.5, -6, 0]]) {
    const t = new Kit().box(3.4, 0.14, 1.4, PLANK, 0, 0.95, 0);
    for (const e of [-1, 1]) for (const f of [-1, 1]) t.box(0.16, 0.9, 0.16, BARK_DARK, e * 1.5, 0.45, f * 0.5);
    t.add(new THREE.SphereGeometry(0.34, 9, 6).scale(1.3, 0.7, 0.9), 0xc07a48, -0.8, 1.2, 0).add(cyl(0.06, 0.06, 0.7, 6), BONE, -0.2, 1.2, 0, 0, 0, 1.4).add(cyl(0.3, 0.2, 0.2, 9), COPPER, 0.6, 1.12, 0.1).box(0.5, 0.05, 0.2, 0x9a98a4, 1.2, 1.05, -0.2, 0, 0.6);
    y.put(t.build(), pot.x + x, pot.z + z, turn, 0, [-1.1, 0, 0.75], [0, 0, 0.75], [1.1, 0, 0.75]);
  }
  const [, , larder, west, east] = a.rooms;
  const keep = [...doorsOf(a), ...pot.spots.map((p) => ({ ...p, r: 1.9 })), ...pot.path.map((p) => ({ ...p, r: 2.6 }))];
  along(walls, rng, 3, keep, (p, turn, n) => {
    const b = new Kit();
    if (n % 3 === 0) {
      for (const h of [0.5, 1.2, 1.9]) b.box(2.2, 0.08, 0.6, PLANK, 0, h, 0);
      for (const e of [-1, 1]) b.box(0.1, 2.2, 0.6, BARK_DARK, e * 1.08, 1.1, 0);
      for (let i = 0; i < 7; i++) b.add(cyl(0.12, 0.15, 0.32, 8), [0x9a5a3a, 0xc8a860, 0x6a7a4a][i % 3], -0.85 + (i % 4) * 0.55, (i > 3 ? 1.24 : 0.54) + 0.16, 0);
      y.put(b.build(), p.x, p.z, turn, 0, [-0.6, 0, 0.42], [0.6, 0, 0.42]);
    } else if (n % 3 === 1) {
      barrel(b, -0.4, 0, 0, 0.95);
      barrel(b, 0.45, 0, 0.1, 0.8);
      y.put(b.build(), p.x, p.z, turn, 0, [0, 0, 0.6]);
    } else {
      b.add(cyl(0.05, 0.05, 1.8, 5), BARK_DARK, 0, 2.7, 0, 0, 0, Math.PI / 2);
      strings(b, -0.6, 2.5, 0, 5, 0xa84a34);
      strings(b, 0, 2.5, 0, 3, 0xe0c078);
      strings(b, 0.6, 2.5, 0, 6, 0xa84a34);
      y.put(b.build(), p.x, p.z, turn);
    }
  });
  for (const [p, x, z] of [[larder, 0, -6], [west, 0, -5.5], [east, 0, -5.5], [a.rooms[1], -11, -8], [a.rooms[1], 11.3, 8]] as const) lantern(y, p.x + x, p.z + z, 1, 18);
  return y.works;
}

// ── The Pump House ──────────────────────────────────────────────────────────────────────────────

const DAMP: Tint = [0.52, 0.1, 0.38];

/** A big pipe through `points`, with collars at its bends. */
function pipe(k: Kit, points: [number, number, number][], r: number, color: number): void {
  for (let i = 0; i + 1 < points.length; i++) {
    const [p, q] = [new THREE.Vector3(...points[i]), new THREE.Vector3(...points[i + 1])];
    const d = q.clone().sub(p);
    const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
    const mid = p.clone().add(q).multiplyScalar(0.5);
    k.add(cyl(r, r, d.length(), 9), color, mid.x, mid.y, mid.z, turn.x, turn.y, turn.z);
    if (i) k.add(new THREE.SphereGeometry(r * 1.3, 9, 7), BRASS, p.x, p.y, p.z);
  }
}
const cog = (k: Kit, r: number, color: number, x: number, y: number, z: number): void => {
  k.add(cyl(r, r, 0.2, 14), color, x, y, z, Math.PI / 2).add(cyl(r * 0.3, r * 0.3, 0.3, 8), IRON, x, y, z, Math.PI / 2);
  for (let i = 0; i < 10; i++) k.box(r * 0.32, r * 0.26, 0.2, color, x + Math.cos(i * 0.628) * r * 1.1, y + Math.sin(i * 0.628) * r * 1.1, z, 0, 0, i * 0.628);
};

function pumps(a: Annex, walls: Side[], rng: Rng): OutpostWorks {
  const y = yard({ x: 0, z: 0 });
  a.doors.forEach((d) => {
    // A brick pump house: cogs over the door, pipes down both sides.
    const k = new Kit();
    front(k, rng, DAMP, 4.1);
    k.box(6.6, 0.3, 4.4, shade(DAMP, rng, 0.7), 0, 4.2, -2);
    cog(k, 0.55, COPPER, -0.45, 3.5, 0.35);
    cog(k, 0.36, BRASS, 0.55, 3.62, 0.35);
    pipe(k, [[-2.5, 4.9, -0.8], [-2.5, 4.9, 0.6], [-2.5, 0.5, 0.6], [-3.7, 0.5, 0.9]], 0.26, COPPER);
    pipe(k, [[2.4, 5.6, -1.4], [2.4, 3.2, 0.5], [2.4, 1.1, 0.5], [2.4, 0, 1]], 0.32, 0x6f8078);
    k.add(new THREE.TorusGeometry(0.4, 0.07, 6, 14), 0xa8382e, 2.4, 1.9, 0.95).add(cyl(0.05, 0.05, 0.5, 5), IRON, 2.4, 1.9, 0.75, Math.PI / 2);
    for (const e of [-1, 1]) k.box(0.3, 2.9, 0.3, BARK_DARK, e * 1.3, 1.45, 0.25);
    k.box(3, 0.32, 0.36, BARK, 0, 2.95, 0.25);
    y.put(k.build(), d.out.x, d.out.z, 0, 0, [-2.4, 0.3, 0.95], [2.4, 0.3, 0.95]);
    y.light(new Kit().add(new THREE.CircleGeometry(1.1, 16).rotateX(-Math.PI / 2).scale(1.3, 1, 0.8), 0xffffff, -3.6, 0.07, 1.7).build(), d.out.x, d.out.z, 0, 0x2a8aa8);
    hanging(y, d.out.x + 0.75, d.out.z + 0.55);
  });
  wayOut(y, rng, a.doors[0].in, 0x8fb8d0);
  wayOut(y, rng, a.doors[1].in, 0x8fb8d0, true);
  // Pipes and dials along the walls; a leak here and there.
  const q = a.quest!;
  const sluices = q.spots.map((p) => ({ x: p.x, z: p.z - 9, r: 4.5 }));
  const works = q.spots.flatMap((p) => [-1, 1].map((e) => ({ x: p.x + e * 7.5, z: p.z, r: 2.2 })));
  along(walls, rng, 3.6, [...doorsOf(a, 4), ...sluices, ...works, { ...q.path[0], r: 3.2 }], (p, turn, n) => {
    const k = new Kit();
    if (n % 3 === 1) {
      k.add(cyl(0.55, 0.55, 1.6, 12), COPPER, 0, 0.9, 0).add(new THREE.SphereGeometry(0.55, 12, 6, 0, 7, 0, 1.6), COPPER, 0, 1.7, 0);
      for (const h of [0.35, 1.5]) k.add(cyl(0.58, 0.58, 0.09, 12), BRASS, 0, h, 0);
      k.add(cyl(0.2, 0.2, 0.08, 12), BONE, 0, 1.1, 0.56, Math.PI / 2).box(0.03, 0.16, 0.03, 0xa8382e, 0.03, 1.15, 0.62, 0, 0, -0.6);
      y.put(k.build(), p.x, p.z, turn, 0, [0, 0, 0.62]);
    } else {
      pipe(k, [[-1.5, 2.6, -0.1], [-0.5, 2.6, -0.1], [-0.5, 1.1 + (n % 2) * 0.4, -0.1], [1.5, 1.1 + (n % 2) * 0.4, -0.1]], 0.16, n % 2 ? COPPER : 0x6f8078);
      if (n % 2) k.add(new THREE.TorusGeometry(0.28, 0.05, 6, 12), 0xa8382e, 0.5, 1.5, 0.2);
      y.put(k.build(), p.x, p.z, turn);
    }
  });
  for (const p of q.spots) for (const e of [-1, 1]) lantern(y, p.x + e * 7.9, p.z + 5.8, -e, 17);
  const last = a.rooms[4];
  y.fire(last.x + 4, 2.6, last.z, 0, 22, 15, 0, 0xa8e0ff);
  return y.works;
}

// ── The Golem Workshop ──────────────────────────────────────────────────────────────────────────

const EMBER_ROCK: Tint = [0.7, 0.07, 0.27];

/** A golem nobody finished: its chest and one arm, leaning on the wall. */
function unfinished(k: Kit, rng: Rng, s: number): void {
  boulder(k, rng, 0x6a6066, 0, 0.75 * s, 0, 0.75 * s, 1.1);
  k.box(0.55 * s, 0.5 * s, 0.5 * s, 0x786c72, 0.05, 1.75 * s, 0.1, 0.15, 0.2).box(0.42 * s, 1.3 * s, 0.46 * s, 0x5c5258, 0.95 * s, 0.75 * s, 0.1, 0, 0, 0.25);
  for (const e of [-1, 1]) k.box(0.1 * s, 0.07 * s, 0.05, 0x1a1418, 0.05 + e * 0.13 * s, 1.8 * s, 0.38 * s);
}

function workshop(a: Annex, walls: Side[], rng: Rng): OutpostWorks {
  const y = yard({ x: 0, z: 0 });
  a.doors.forEach((d, i) => {
    y.put(caveMouth(rng, EMBER_ROCK), d.out.x, d.out.z, 0, 0, [-2.6, 0.2, 0.7], [2.6, 0.2, 0.7]);
    hanging(y, d.out.x + 0.75, d.out.z - 0.4);
    const k = new Kit();
    unfinished(k, rng, i ? 0.8 : 1.05);
    y.put(k.build(), d.out.x + 3.6, d.out.z + 1.3, -0.5, 0, [0, 0, 0.9]);
    // Runes over the mouth.
    const runes = new Kit();
    for (let r = 0; r < 5; r++) {
      const t = (r - 2) * 0.42;
      runes.box(0.08, 0.42, 0.08, 0xffffff, Math.sin(t) * 2.6, 1.3 + Math.cos(t) * 2.9, 1.25, 0, 0, -t).box(0.24, 0.08, 0.08, 0xffffff, Math.sin(t) * 2.6 + 0.08, 1.3 + Math.cos(t) * 2.9 + (r % 2 ? 0.12 : -0.08), 1.25, 0, 0, 0.6 - t);
    }
    y.light(runes.build(), d.out.x, d.out.z, 0, 0xff8a40);
  });
  wayOut(y, rng, a.doors[0].in, 0xd08a60);
  wayOut(y, rng, a.doors[1].in, 0xd08a60, true);
  const q = a.quest!;
  // A bench by each pair of pieces, further out than they lie.
  for (let b = 0; b < 3; b++) {
    const [p, r] = [q.spots[b * 2], q.spots[b * 2 + 1]];
    const [mx, mz] = [(p.x + r.x) / 2 - q.x, (p.z + r.z) / 2 - q.z];
    const d = Math.hypot(mx, mz);
    const k = new Kit().box(3.6, 0.2, 1.1, 0x6b5a50, 0, 0.95, 0).box(3.2, 0.9, 0.8, 0x4a4044, 0, 0.45, 0);
    k.add(cyl(0.06, 0.06, 0.8, 6), BARK, -1.1, 1.15, 0.1, 0, 0.4, Math.PI / 2).box(0.24, 0.24, 0.4, IRON, -0.75, 1.17, -0.05, 0, 0.4).box(0.7, 0.03, 0.5, 0xd8c8a0, 0.2, 1.07, 0.1, 0, 0.2).box(0.5, 0.4, 0.4, [0x8b8078, 0xc05a28, 0x7fc4e0][b], 1.2, 1.25, 0, 0, 0.5);
    y.put(k.build(), q.x + (mx / d) * 10.6, q.z + (mz / d) * 10.6, Math.atan2(-mx, -mz), 0, [-1.2, 0, 0.7], [0, 0, 0.7], [1.2, 0, 0.7]);
  }
  // The forge, still warm; runes round the ring.
  const at = { x: q.x + 8.2, z: q.z - 8.2 };
  const forge = new Kit().box(2.6, 1, 2, 0x4a4044, 0, 0.5, 0).box(2.8, 0.2, 2.2, 0x5c5258, 0, 1.05, 0).box(1.4, 2.6, 1, 0x3c3438, 0, 2.3, -0.7);
  y.put(forge.build(), at.x, at.z, -0.75, 0, [-0.6, 0, 1.1], [0.6, 0, 1.1]);
  y.light(new Kit().add(lump(0.35), 0xffffff, -0.3, 1.15, 0.3).add(lump(0.28), 0xffffff, 0.3, 1.15, 0.4).build(), at.x, at.z, -0.75, 0xff6a20);
  y.fire(at.x - 0.4, 1.8, at.z + 0.5, 1.4, 30, 17, 1);
  const ring = new Kit();
  for (let i = 0; i < 10; i++) {
    const t = i * 0.628;
    ring.box(0.12, 0.03, 0.6, 0xffffff, Math.sin(t) * 3, 0.07, Math.cos(t) * 3, 0, t).box(0.4, 0.03, 0.12, 0xffffff, Math.sin(t) * 3 + Math.cos(t) * 0.1, 0.07, Math.cos(t) * 3, 0, t + (i % 3) * 0.5);
  }
  y.light(ring.build(), q.x, q.z, 0, 0xffa050);
  along(walls, rng, 5, [...doorsOf(a), ...q.spots.map((p) => ({ ...p, r: 4 })), { ...at, r: 3.5 }, { ...q.path[0], r: 6 }], (p, turn, n) => {
    const k = new Kit();
    if (n % 3 === 0) unfinished(k, rng, 0.75 + rng() * 0.3);
    else for (let i = 0; i < 4; i++) boulder(k, rng, i % 2 ? 0x5c5258 : 0x4c454a, (rng() - 0.5) * 1.3, 0.2, (rng() - 0.5) * 0.6, 0.25 + rng() * 0.25);
    y.put(k.build(), p.x, p.z, turn, 0, [0, 0, 0.7]);
  });
  for (const [r, x, z] of [[0, 3.6, -1], [1, -4, 0], [2, -8.5, 7.5], [2, -8.5, -7.5], [3, 4.5, 1]] as const) lantern(y, a.rooms[r].x + x, a.rooms[r].z + z, x > 0 ? -1 : 1, 18);
  return y.works;
}

// ── The Dwarves' Vault ──────────────────────────────────────────────────────────────────────────

const ASH_ROCK: Tint = [0.75, 0.07, 0.24];
const CUT: Tint = [0.03, 0.12, 0.34];

/** A square pillar, banded with gold. */
function pillar(k: Kit, rng: Rng, x: number, z: number, high: number, w = 1): void {
  k.box(w * 1.3, 0.35, w * 1.3, shade(CUT, rng, 0.9), x, 0.17, z).box(w, high, w, shade(CUT, rng), x, high / 2, z).box(w * 1.3, 0.35, w * 1.3, shade(CUT, rng, 1.1), x, high, z);
  for (const h of [0.6, high - 0.6]) k.box(w * 1.06, 0.14, w * 1.06, BRASS, x, h, z);
}
function coins(k: Kit, rng: Rng, wide: number): void {
  k.add(new THREE.ConeGeometry(wide, wide * 0.55, 9), GOLD, 0, wide * 0.27, 0);
  for (let i = 0; i < 12; i++) k.add(cyl(0.12, 0.12, 0.03, 8), i % 3 ? GOLD : BRASS, (rng() - 0.5) * wide * 2.4, 0.06 + rng() * 0.1, (rng() - 0.5) * wide * 2, rng() * 0.5, 0, rng() * 0.5);
}

function vault(a: Annex, walls: Side[], rng: Rng): OutpostWorks {
  const y = yard({ x: 0, z: 0 });
  const { out } = a.doors[0];
  // Cut into the raw rock: two banded pillars, a lintel, crossed hammers.
  const k = new Kit();
  for (const e of [-1, 1]) {
    pillar(k, rng, e * 1.9, 0.95, 3.6, 0.9);
    k.add(cyl(0.09, 0.09, 2, 6), BARK, 0, 4.6, 1.35, 0, 0, e * 0.8).box(0.42, 0.62, 0.42, GOLD, -e * 0.78, 5.35, 1.35, 0, 0, e * 0.8);
  }
  k.box(5.2, 0.6, 1.2, shade(CUT, rng, 1.1), 0, 4, 0.95).box(5.3, 0.12, 1.26, BRASS, 0, 3.85, 0.95);
  y.put(caveMouth(rng, ASH_ROCK), out.x, out.z);
  y.put(k.build(), out.x, out.z, 0, 0, [-2.3, 0.7, 0.95], [2.3, 0.7, 0.95]);
  for (const e of [-1, 1]) {
    y.put(new Kit().add(cyl(0.2, 0.35, 1, 8), shade(CUT, rng), 0, 0.5, 0).add(cyl(0.45, 0.3, 0.3, 8), BRASS, 0, 1.1, 0).build(), out.x + e * 3.4, out.z + 1.9, 0, 0, [0, 0, 0.45]);
    y.fire(out.x + e * 3.4, 1.7, out.z + 1.9, 1.2, 16, 13, 0);
  }
  wayOut(y, rng, a.doors[0].in, 0xd08a60);
  const q = a.quest!;
  const [, hall, hoard] = a.rooms;
  // Pillars down both rooms; braziers; the hoard.
  for (const [r, zs] of [[hall, [-6, 1, 8]], [hoard, [-7, 0, 7]]] as const)
    for (const z of zs) for (const e of [-1, 1]) {
      const p = new Kit();
      pillar(p, rng, 0, 0, 3.9);
      y.put(p.build(), r.x + e * 9.6, r.z + z, 0, 0.8, [0, 0, 0.8]);
    }
  const fires: [number, number][] = [[q.x - 7, q.z - 4], [q.x + 7, q.z - 4], [hoard.x - 7.5, hoard.z + 8], [hoard.x + 7.5, hoard.z + 8], [hoard.x - 3, hoard.z - 8.5], [hoard.x + 3, hoard.z - 8.5]];
  for (const [x, z] of fires) {
    y.put(new Kit().add(cyl(0.2, 0.35, 1, 8), shade(CUT, rng), 0, 0.5, 0).add(cyl(0.45, 0.3, 0.3, 8), BRASS, 0, 1.1, 0).build(), x, z, 0, 0, [0, 0, 0.45]);
    y.fire(x, 1.7, z, 1.2, 20, 14, 0);
  }
  const inHoard = (w: Side) => w.z < q.z - 14;
  along(walls.filter(inHoard), rng, 2.6, [...q.spots.map((p) => ({ ...p, r: 2.4 })), ...fires.map(([x, z]) => ({ x, z, r: 1.6 })), { x: q.x, z: q.z - 13, r: 4 }, ...[-7, 0, 7].flatMap((z) => [-1, 1].map((e) => ({ x: hoard.x + e * 9.6, z: hoard.z + z, r: 1.7 })))], (p, turn, n) => {
    const b = new Kit();
    if (n % 3 === 2) {
      b.box(1.5, 0.75, 0.9, PLANK_DARK, 0, 0.38, 0).box(1.56, 0.1, 0.96, BRASS, 0, 0.72, 0).box(1.2, 0.2, 0.6, GOLD, 0, 0.8, 0).box(1.5, 0.12, 0.9, PLANK, 0, 1.2, -0.5, -1.1);
    } else coins(b, rng, 0.7 + rng() * 0.45);
    y.put(b.build(), p.x, p.z, turn, 0, [0, 0, 0.8]);
  });
  return y.works;
}

/** Everything that stands in `a` and at its doors (levels 3 to 7). */
export function deepPlace(a: Annex, walls: Side[], rng: Rng): OutpostWorks {
  switch (a.kind) {
    case 'catacombs': return catacombs(a, walls, rng);
    case 'kitchen': return kitchen(a, walls, rng);
    case 'pumps': return pumps(a, walls, rng);
    case 'workshop': return workshop(a, walls, rng);
    default: return vault(a, walls, rng);
  }
}
