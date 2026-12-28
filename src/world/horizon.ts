import * as THREE from 'three';
import { mulberry32 } from '../util/rng';
import { level as lieStill } from './surface';
import { Kit } from './works';

/**
 * What's seen far away from the places under open sky, where it lies on the map of the land: mountains, the Ash King's
 * peak smoking to the north (nearer at each stop), and Udech among its fields south of the Woodland. For the eye only.
 *
 * It all stands where it truly would, hundreds of metres off, so it grows and shifts as you walk. It's drawn after
 * everything near and behind all of it (its depth is pushed to the very back), so what's hidden costs nothing; its
 * light and haze are painted into its corners: no lamps, shadows or pictures.
 */

/** The land it surrounds (m). */
export interface Bounds {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

type Point = [number, number, number];

/** The same in every run: the lay of the land doesn't change. */
const SEED = 0x7a11;
const SUN = new THREE.Vector3(-0.5, 0.65, 0.45).normalize();
const [SNOW, ROCK, ASH, LAVA] = [0xf2f6fa, 0x7f97ad, 0x5b5560, 0xff7a2a];
const [GOLD, GOLD_DARK, FIELD] = [0xe6bd58, 0xcf9f45, 0x8fae55];
const [TIMBER, TIMBER_DARK, SLATE, SLATE_LIGHT] = [0xa87447, 0x7a5233, 0x4e6078, 0x647891];
/** How far south of the Woodland Udech lies (m), and how high its hill is. */
export const UDECH = { away: 330, aside: -70, high: 62 };

interface Range {
  away: number;
  /** How high it stands to the north, east and west, and south (m). */
  high: [north: number, side: number, south: number];
  parts: number;
  color: number;
  haze: number;
  /** How ragged its crest is (0 … 1). */
  rough: number;
  snow?: number;
}

/** How much of it is there (0: only the air), and the air's colour now. */
interface Show {
  uShow: { value: number };
  uAir: { value: THREE.Color };
}

interface Look {
  /** The colour of the air there: the fog's, which everything far fades into. */
  air: number;
  /** The sky high up. */
  high: number;
  /** The light on the land. */
  tint: number;
  /** The Ash King's peak: how far north and east (m), how high, and how hazy. */
  peak: { away: number; east: number; high: number; haze: number; /** You stand at its foot: its slopes spread this much wider, rough and close. */ foot?: number };
  /** The ranges, far ones first. */
  ranges: Range[];
  clouds?: { color: number; haze: number };
  stars?: boolean;
  /** Udech to the south; the Great Bridge to the north, high over the fort. */
  udech?: boolean;
  bridge?: boolean;
}

export type View = 'forest' | 'chapel' | 'fort' | 'dock' | 'watch';

const LOOKS: Record<View, Look> = {
  forest: {
    air: 0xa8cfd0, high: 0x6fa9cf, tint: 0xffffff, udech: true, clouds: { color: 0xffffff, haze: 0.42 },
    peak: { away: 2100, east: 130, high: 720, haze: 0.3 },
    ranges: [
      { away: 1050, high: [235, 130, 60], parts: 84, color: ROCK, haze: 0.42, rough: 0.6, snow: 185 },
      { away: 580, high: [92, 66, 34], parts: 90, color: 0x5d8a80, haze: 0.4, rough: 0.35 },
      // (The woods going on: their treetops, right behind the last trees.)
      { away: 130, high: [30, 24, 12], parts: 230, color: 0x5c8f52, haze: 0.42, rough: 0.45 },
    ],
  },
  // Night, high on a spur: dark ridges, and a red glow over the peak.
  chapel: {
    air: 0x33435a, high: 0x0d1530, tint: 0x5f78a8, stars: true, clouds: { color: 0x8fa3c8, haze: 0.62 },
    peak: { away: 1500, east: 170, high: 430, haze: 0.3 },
    ranges: [
      { away: 850, high: [140, 130, 50], parts: 80, color: 0x7088a8, haze: 0.3, rough: 0.65, snow: 115 },
      { away: 420, high: [50, 60, 20], parts: 84, color: 0x44566c, haze: 0.32, rough: 0.5 },
    ],
  },
  // Red rock round the rim of the plateau, and the old bridge high over the northern wall.
  fort: {
    air: 0x3c2a28, high: 0x7a4636, tint: 0xd8a088, bridge: true, clouds: { color: 0xc07a5c, haze: 0.55 },
    peak: { away: 1300, east: -230, high: 410, haze: 0.3 },
    ranges: [
      { away: 760, high: [130, 160, 100], parts: 76, color: 0x8a5648, haze: 0.4, rough: 0.5 },
      { away: 330, high: [44, 74, 44], parts: 80, color: 0x7a4030, haze: 0.38, rough: 0.6 },
    ],
  },
  // On the mountain itself: cliffs close by to the north, and open air to the south.
  dock: {
    air: 0x5f6678, high: 0x3f5578, tint: 0xd8c0b8, clouds: { color: 0xffc8a4, haze: 0.45 },
    peak: { away: 1000, east: -200, high: 335, haze: 0.28 },
    ranges: [
      { away: 640, high: [112, 110, 30], parts: 76, color: 0x76849a, haze: 0.34, rough: 0.65, snow: 92 },
      { away: 300, high: [40, 48, 13], parts: 80, color: 0x586a64, haze: 0.34, rough: 0.5 },
    ],
  },
  // At the peak's very foot: its black slopes fill the north, and all the land that was crossed lies far below.
  watch: {
    air: 0x4a2a24, high: 0x170d12, tint: 0x5e4040, clouds: { color: 0x6a4640, haze: 0.4 },
    peak: { away: 400, east: 45, high: 172, haze: 0.04, foot: 2.25 },
    ranges: [
      { away: 600, high: [40, 110, 36], parts: 76, color: 0x5a4444, haze: 0.4, rough: 0.7 },
      { away: 260, high: [6, 58, 12], parts: 84, color: 0x3a2a2c, haze: 0.3, rough: 0.7 },
    ],
  },
};

/** Triangles in the order they're to be painted, far ones first. */
class Canvas {
  readonly at: number[] = [];
  readonly color: number[] = [];
  private readonly fog: THREE.Color;
  private readonly tint: THREE.Color;
  private readonly show: Show;

  constructor(look: Look, show: Show) {
    this.show = show;
    this.fog = new THREE.Color(look.air);
    this.tint = new THREE.Color(look.tint);
  }

  /** A triangle, lit, seen through `haze` (0 … 1), and thicker still down in the valleys (below `clear` m). */
  tri(p: Point[], colors: THREE.Color[], haze: number, clear: number, glow = false): void {
    const [a, b, c] = p.map((q) => new THREE.Vector3(...q));
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const light = glow ? 1 : 0.74 + 0.36 * Math.max(-0.4, n.dot(SUN));
    p.forEach((q, i) => {
      const low = 1 - THREE.MathUtils.smoothstep(q[1], clear * 0.08, clear);
      const seen = (glow ? colors[i].clone() : colors[i].clone().multiply(this.tint).multiplyScalar(light)).lerp(this.fog, Math.min(1, haze + (1 - haze) * low));
      this.at.push(...q);
      this.color.push(seen.r, seen.g, seen.b);
    });
  }

  /** Something built, colours and all. */
  put(geo: THREE.BufferGeometry, haze: number, clear: number, glow = false): void {
    const [p, c] = [geo.getAttribute('position'), geo.getAttribute('color')];
    for (let i = 0; i < p.count; i += 3)
      this.tri([0, 1, 2].map((k): Point => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]), [0, 1, 2].map((k) => new THREE.Color().fromBufferAttribute(c, i + k)), haze, clear, glow);
    geo.dispose();
  }

  mesh(order: number): THREE.Mesh {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false, depthWrite: false });
    mat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\ngl_Position.z = gl_Position.w * 0.99999;');
      Object.assign(shader.uniforms, this.show);
      shader.fragmentShader = `uniform vec3 uAir;\nuniform float uShow;\n${shader.fragmentShader.replace('#include <colorspace_fragment>', 'gl_FragColor.rgb = mix(uAir, gl_FragColor.rgb, uShow);\n#include <colorspace_fragment>')}`;
    };
    mat.customProgramCacheKey = () => 'horizon';
    const mesh = new THREE.Mesh(geo, lieStill(mat));
    mesh.frustumCulled = false; // (it's all round)
    mesh.renderOrder = order;
    return mesh;
  }
}

/** Where something `away` m outside the land lies, `turn` radians round from south (east is a quarter turn). */
const outside = (b: Bounds, turn: number, away: number): [number, number] => [
  (b.x0 + b.x1) / 2 + Math.sin(turn) * ((b.x1 - b.x0) / 2 + away),
  (b.z0 + b.z1) / 2 + Math.cos(turn) * ((b.z1 - b.z0) / 2 + away),
];

/** A range of hills or mountains all the way round: a crest, a shoulder and a foot, facing in. */
function range(c: Canvas, b: Bounds, rng: () => number, r: Range): void {
  const n = r.parts;
  const waves = [2, 5, 11].map((k) => [k, rng() * 6.3]);
  const crest: Point[] = [], shoulder: Point[] = [], foot: Point[] = [];
  for (let i = 0; i < n; i++) {
    const turn = ((i + (rng() - 0.5) * 0.5) / n) * Math.PI * 2;
    const south = Math.cos(turn);
    const base = r.high[1] + (south < 0 ? (r.high[0] - r.high[1]) * -south : (r.high[2] - r.high[1]) * south);
    const roll = waves.reduce((s, [k, at], j) => s + Math.sin(turn * k + at) * [0.14, 0.12, 0.08][j], 0);
    const h = base * (1 + roll + (i % 2 ? 1 : -1) * r.rough * (0.35 + rng() * 0.65) * 0.5);
    const [x, z] = outside(b, turn, r.away);
    crest.push([x, h, z]);
    const [sx, sz] = outside(b, turn + (rng() - 0.5) * 0.03, r.away - h * (0.5 + rng() * 0.4));
    shoulder.push([sx, h * (0.35 + rng() * 0.25), sz]);
    const [fx, fz] = outside(b, turn, r.away - h * 1.5);
    foot.push([fx, -40, fz]);
  }
  const [stone, snow] = [new THREE.Color(r.color), new THREE.Color(SNOW)];
  const tone = (p: Point) => (r.snow ? stone.clone().lerp(snow, THREE.MathUtils.smoothstep(p[1], r.snow, r.snow * 1.25)) : stone);
  const clear = Math.max(...r.high) * 0.55;
  const face = (...p: Point[]) => c.tri(p, p.map(tone), r.haze, clear);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    face(crest[i], crest[j], shoulder[i]);
    face(crest[j], shoulder[j], shoulder[i]);
    face(shoulder[i], shoulder[j], foot[i]);
    face(shoulder[j], foot[j], foot[i]);
  }
}

/** The Ash King's peak: a broken crater with fire in it, lava down its flanks, and its smoke drifting east. */
function ashPeak(c: Canvas, x: number, z: number, high: number, haze: number, rng: () => number, foot = 0): void {
  // The smoke, behind it and over it.
  const smoke = new Kit();
  for (let i = 11; i >= 0; i--) smoke.add(new THREE.IcosahedronGeometry(high * (0.085 + i * 0.012) * (0.8 + rng() * 0.5), 1), foot && i < 4 ? [0xff9a50, 0xf0743a, 0xc8583a, 0xa05a4c][i] : i % 2 ? 0x77727c : 0x8b8690, x + high * (0.03 + i * 0.013 * i * 0.55 + i * 0.05), high * (1.03 + i * 0.062 - i * i * 0.0016), z - high * 0.1, rng() * 3, rng() * 3);
  c.put(smoke.build(), haze, 1);
  const wide = high * (foot || 1);
  const n = foot ? 34 : 18;
  const ring = (r: number, y: number, rough: number): Point[] => Array.from({ length: n }, (_, i) => {
    const a = ((i + (foot ? (rng() - 0.5) * 0.8 : 0)) / n) * Math.PI * 2;
    const k = 1 + (rng() - 0.5) * rough;
    return [x + Math.sin(a) * r * k, y * (1 + (rng() - 0.5) * rough * 0.45), z + Math.cos(a) * r * k];
  });
  const rings = [ring(wide * 0.13, high, 0.3), ring(wide * 0.27, high * 0.68, 0.24), ring(wide * 0.5, high * 0.34, 0.2), ring(wide * 0.95, -40, 0.1)];
  // (From close by, two more steps in its slopes.)
  if (foot) rings.splice(1, 3, ring(wide * 0.2, high * 0.8, 0.16), ring(wide * 0.31, high * 0.58, 0.2), ring(wide * 0.47, high * 0.36, 0.2), ring(wide * 0.7, high * 0.15, 0.16), ring(wide * 0.98, -40, 0.08));
  const clear = high * (foot ? 0.1 : 0.45);
  const [ash, dark, ember, fire] = [ASH, 0x4a4450, 0xa8685c, LAVA].map((q) => new THREE.Color(q));
  // (The far lip of the crater, glowing.)
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (Math.cos(((i + 0.5) / n) * Math.PI * 2) < 0) c.tri([rings[0][j], rings[0][i], [x, high * 0.86, z]], [fire, fire, fire], 0.12, 1, true);
  }
  // (Seen from the south: its sides first, its face last.)
  const order = Array.from({ length: n }, (_, i) => i).sort((p, q) => Math.cos(((p + 0.5) / n) * Math.PI * 2) - Math.cos(((q + 0.5) / n) * Math.PI * 2));
  for (const i of order) {
    const j = (i + 1) % n;
    for (let k = rings.length - 2; k >= 0; k--) {
      const [a, b] = [rings[k], rings[k + 1]];
      const col = foot ? [ember, ash, dark, ash, ember, dark, ash][(i * 3 + k * 2) % 7] : (i + k) % 3 ? ash : dark;
      c.tri([a[i], b[i], a[j]], [col, col, col], haze, clear);
      c.tri([a[j], b[i], b[j]], [col, col, col], haze, clear);
    }
  }
  // The lava: thin streams from the lip, forking.
  for (const [i, reach] of foot ? [[32, 3], [0, 5], [3, 4], [6, 2], [29, 1]] : [[17, 1], [1, 2], [3, 1]]) {
    for (let k = 0; k < reach; k++) {
      const [p, q] = [rings[k][i], rings[k + 1][i]];
      const thin = foot ? 0.0022 : 0.006;
      const [w0, w1] = [high * (0.016 - k * thin), high * ((foot ? 0.0138 : 0.01) - k * thin)];
      const lift = 3; // (toward the south, clear of the slope)
      c.tri([[p[0] - w0, p[1], p[2] + lift], [q[0] - w1, q[1], q[2] + lift], [p[0] + w0, p[1], p[2] + lift]], [fire, fire, fire], 0.1 + k * (foot ? 0.06 : 0.15), 1, true);
      c.tri([[p[0] + w0, p[1], p[2] + lift], [q[0] - w1, q[1], q[2] + lift], [q[0] + w1, q[1], q[2] + lift]], [fire, fire, fire], 0.1 + k * (foot ? 0.06 : 0.15), 1, true);
    }
  }
}

/** Udech, seen from the north: terraces of grain up its hill, orchards in flower, timber houses, and the tall tiered roof of its church. */
function udech(c: Canvas, x: number, z: number, high: number, rng: () => number): void {
  const [haze, clear] = [0.2, high * 0.5];
  // The terraces, each a step up and in: from the top down, as the lower ones stand before the higher.
  const steps = 7;
  const n = 22;
  const wide = (i: number) => 235 - i * 25;
  const at = (i: number, k: number): [number, number] => {
    const a = (k / n) * Math.PI * 2;
    const r = wide(i) * (1 + 0.07 * Math.sin(a * 3 + i * 0.7) + 0.04 * Math.sin(a * 5 + i));
    return [x + Math.sin(a) * r * 1.25, z - Math.cos(a) * r * 0.62];
  };
  const tones = [GOLD, GOLD_DARK, GOLD, FIELD].map((t) => new THREE.Color(t));
  for (let i = steps - 1; i >= 0; i--) {
    const [y, foot] = [(high * (i + 1)) / steps, i ? (high * i) / steps : -40];
    for (let k = 0; k < n; k++) {
      const [[ax, az], [bx, bz]] = [at(i, k), at(i, k + 1)];
      const tone = tones[(i * 3 + Math.floor(k / 2)) % 4];
      c.tri([[x, y, z], [ax, y, az], [bx, y, bz]].reverse() as Point[], [tone, tone, tone], haze, clear);
      if (az > z && bz > z) continue; // (its far side)
      const [p, q, r, s]: Point[] = [[ax, y, az], [bx, y, bz], [ax, foot, az], [bx, foot, bz]];
      c.tri([p, q, r], [tone, tone, tone], haze, clear);
      c.tri([q, s, r], [tone, tone, tone], haze, clear);
    }
  }
  // What stands on it, the furthest first.
  const things: [z: number, geo: THREE.BufferGeometry][] = [];
  const house = (hx: number, hz: number, w: number, y: number) => {
    const k = new Kit();
    const [d, h] = [w * 0.72, w * 0.55];
    k.box(w, h, d, rng() < 0.5 ? TIMBER : TIMBER_DARK, 0, h / 2, 0);
    // (A roof of four slopes.)
    k.add(new THREE.ConeGeometry(0.86, 1, 4, 1).rotateY(Math.PI / 4).scale(w, w * 0.6, d), rng() < 0.3 ? 0xa8563a : rng() < 0.5 ? SLATE : SLATE_LIGHT, 0, h + w * 0.3, 0);
    for (const e of [-1, 1]) k.box(w * 0.16, h * 0.36, 0.3, 0xffd98a, e * w * 0.24, h * 0.5, -d / 2 - 0.2);
    things.push([hz, k.build().rotateY((rng() - 0.5) * 0.5).translate(x + hx, y, z + hz)]);
  };
  const tree = (tx: number, tz: number, y: number, s: number) => {
    const k = new Kit().add(new THREE.CylinderGeometry(0.7, 0.9, 5, 4), TIMBER_DARK, 0, 2.5, 0);
    k.add(new THREE.IcosahedronGeometry(4.2, 0).scale(1.15, 0.85, 1.15), [0xf6d3dc, 0xfbf3ee, 0xf0b9c8][Math.floor(rng() * 3)], 0, 7, 0, 0, rng() * 3);
    things.push([tz, k.build().scale(s, s, s).translate(x + tx, y, z + tz)]);
  };
  const top = high;
  for (const [hx, hz, w] of [[-62, 2, 15], [-40, -14, 17], [-22, 12, 14], [32, -10, 17], [52, 8, 15], [70, -6, 13], [18, 16, 14], [-78, -10, 12]]) house(hx, hz, w, top);
  // The church: roof upon roof, each smaller, and a cross.
  const church = new Kit();
  let y = 0;
  for (const [w, h, roof] of [[21, 11, 9], [14, 7, 8], [8.5, 6, 7], [4.5, 5, 13]]) {
    church.box(w, h, w, w > 20 ? TIMBER : TIMBER_DARK, 0, y + h / 2, 0);
    church.add(new THREE.CylinderGeometry(w * 0.32, w * 0.98, roof, 4, 1).rotateY(Math.PI / 4), w > 10 ? SLATE : SLATE_LIGHT, 0, y + h + roof / 2, 0);
    y += h + roof * 0.72;
  }
  church.box(0.9, 8, 0.9, 0xe8c060, 0, y + 5, 0).box(4.4, 0.9, 0.9, 0xe8c060, 0, y + 6.6, 0);
  church.box(4, 6.5, 0.4, 0x3a2a20, 0, 3.2, -10.6);
  things.push([-4, church.build().translate(x + 3, top, z - 4)]);
  for (let i = 0; i < 26; i++) {
    const [a, step] = [(rng() - 0.5) * 2.3, 1 + Math.floor(rng() * (steps - 2))];
    const r = wide(step) - 12;
    tree(Math.sin(a) * r * 1.2, -Math.cos(a) * r * 0.58, (high * (step + 1)) / steps, 1 + rng() * 0.5);
  }
  things.sort((p, q) => q[0] - p[0]);
  for (const [, geo] of things) c.put(geo, haze, 1);
}

/** The Great Bridge, high over the fort: the old dwarves' arches, from the chapel's side to the dock's. */
function viaduct(c: Canvas, x: number, z: number): void {
  const k = new Kit();
  const [deck, bay, half] = [96, 50, 6];
  const [stone, dark] = [0x9a9490, 0x7d7876];
  for (let i = -half; i <= half; i++) {
    k.box(9, deck + 60, 10, i % 2 ? stone : dark, i * bay, (deck - 60) / 2, 0);
    if (i === half) break;
    // The arch, in wedges from pier to pier.
    const n = 8;
    const r = bay / 2 - 4;
    const arch = new THREE.Shape().moveTo(-bay / 2, deck).lineTo(-bay / 2, deck - r - 3).lineTo(-r, deck - r - 3);
    for (let a = 0; a <= n; a++) arch.lineTo(-r * Math.cos((a / n) * Math.PI), deck - r - 3 + r * Math.sin((a / n) * Math.PI) * 0.92);
    arch.lineTo(bay / 2, deck - r - 3).lineTo(bay / 2, deck);
    k.add(new THREE.ShapeGeometry(arch), i % 2 ? stone : dark, (i + 0.5) * bay, 0, 4);
  }
  k.box(bay * half * 2 + 20, 5, 12, stone, 0, deck + 2, 0);
  c.put(k.build().rotateY(0.12).translate(x, 0, z), 0.34, 40);
}

/** The sky: the air's own colour at the bottom, deeper above; by night with stars and the moon. */
function sky(look: Look, show: Show, rng: () => number): THREE.Mesh {
  const c = new Canvas(look, show);
  const g = new THREE.SphereGeometry(5000, 24, 20).toNonIndexed();
  const p = g.getAttribute('position');
  const [low, high] = [new THREE.Color(look.air), new THREE.Color(look.high)];
  // (Turned inside out: seen from within.)
  for (let i = 0; i < p.count; i += 3) for (const k of [0, 2, 1]) {
    c.at.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k));
    const t = low.clone().lerp(high, THREE.MathUtils.smoothstep(p.getY(i + k) / 5000, 0.02, 0.75));
    c.color.push(t.r, t.g, t.b);
  }
  g.dispose();
  if (!look.stars) return c.mesh(20);
  const [side, up, at] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const disc = (turn: number, rise: number, r: number, n: number, color: number, shine: number) => {
    at.set(Math.sin(turn) * Math.cos(rise), Math.sin(rise), Math.cos(turn) * Math.cos(rise)).multiplyScalar(4800);
    side.crossVectors(at, THREE.Object3D.DEFAULT_UP).normalize();
    up.crossVectors(side, at).normalize();
    const tone = low.clone().lerp(new THREE.Color(color), shine);
    for (let i = 0; i < n; i++) for (const a of [0, i, i + 1].map((q, k) => (k ? (q / n) * Math.PI * 2 : null))) {
      const [u, v] = a === null ? [0, 0] : [Math.cos(a) * r, Math.sin(a) * r];
      c.at.push(at.x + side.x * u + up.x * v, at.y + side.y * u + up.y * v, at.z + side.z * u + up.z * v);
      c.color.push(tone.r, tone.g, tone.b);
    }
  };
  for (let i = 0; i < 260; i++) disc(rng() * Math.PI * 2, 0.16 + rng() * 1.2, 8 + rng() * rng() * 12, 3, rng() < 0.2 ? 0xffe6c0 : 0xdfe9ff, 0.55 + rng() * 0.45);
  disc(Math.PI + 0.5, 0.34, 330, 20, 0x9fb4dc, 0.16);
  disc(Math.PI + 0.5, 0.34, 170, 20, 0xf2f5ff, 0.95);
  return c.mesh(20);
}

/** A few heaped clouds, flat below. */
function clouds(b: Bounds, look: Look, show: Show, rng: () => number): THREE.Mesh {
  const c = new Canvas(look, show);
  for (let i = 0; i < 9; i++) {
    const [x, z] = outside(b, (i / 9) * Math.PI * 2 + rng() * 0.4, 1500 + rng() * 500);
    const [y, s] = [560 + rng() * 420, 60 + rng() * 45];
    const k = new Kit();
    for (let j = 0; j < 5; j++) {
      const u = j - 2;
      const g = new THREE.IcosahedronGeometry(s * (1.15 - Math.abs(u) * 0.24), 1);
      const at = g.getAttribute('position');
      for (let v = 0; v < at.count; v++) at.setY(v, Math.max(-s * 0.16, at.getY(v) * 0.62));
      k.add(g, look.clouds!.color, u * s * 0.95, 0, (rng() - 0.5) * s * 0.4);
    }
    c.put(k.build().rotateY(Math.atan2(x, z)).translate(x, y, z), look.clouds!.haze, 1);
  }
  return c.mesh(21);
}

export class Horizon {
  readonly parts: THREE.Mesh[];
  /** The clouds, which go round very slowly (none on a tablet). */
  readonly clouds: THREE.Mesh | null;
  private readonly show: Show = { uShow: { value: 1 }, uAir: { value: new THREE.Color() } };

  constructor(b: Bounds, view: View, light: boolean) {
    const rng = mulberry32(SEED);
    const look = LOOKS[view];
    const land = new Canvas(look, this.show);
    const [x, z] = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
    ashPeak(land, x + look.peak.east, b.z0 - look.peak.away, look.peak.high, look.peak.haze, rng, look.peak.foot);
    look.ranges.forEach((r, i) => {
      // (The nearest one stands before the village and the bridge.)
      if (i === look.ranges.length - 1) {
        if (look.udech) udech(land, x + UDECH.aside, b.z1 + UDECH.away, UDECH.high, rng);
        if (look.bridge) viaduct(land, x + 40, b.z0 - 210);
      }
      range(land, b, rng, r);
    });
    this.clouds = light || !look.clouds ? null : clouds(b, look, this.show, rng);
    this.clouds?.position.set(x, 0, z);
    this.clouds?.geometry.translate(-x, 0, -z);
    const dome = sky(look, this.show, rng);
    dome.position.set(x, 0, z);
    this.parts = [dome, ...(this.clouds ? [this.clouds] : []), land.mesh(22)];
  }

  /** `share`: how much of it is to be seen (0: only the `air`). */
  update(time: number, share: number, air: THREE.Color): void {
    for (const p of this.parts) p.visible = share > 0.004;
    this.show.uShow.value = share;
    this.show.uAir.value.copy(air);
    if (this.clouds) this.clouds.rotation.y = time * 0.0012;
  }
}
