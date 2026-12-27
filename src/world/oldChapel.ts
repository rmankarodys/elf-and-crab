import * as THREE from 'three';
import { mulberry32 } from '../util/rng';
import { gateBars, greatBridge } from './greatBridge';
import { warCampGate } from './outpostGates';
import {
  BARK, BARK_DARK, HIDE, HIDE_DARK, HIDE_LIGHT, IRON, MOSS, PLANK, PLANK_DARK, bareTree, beam, boulder, cyl, fieldTent, greatFire, guards, lanterns, lump,
  pavedRing, paving, plot, solidBox, yard, type OutpostWorks,
} from './outpostKit';
import type { Outpost } from './outposts';
import { Kit } from './works';

const STONE = [0x9a9484, 0x8b8677, 0xa8a292, 0x7e7a6e];
const [TRIM, SLATE, GOLD, WAX] = [0xbdb6a4, 0x4d5866, 0xc99a3e, 0xf4ecd6];
const CANDLE = 0xffc860;

const pick = (rng: () => number, of: readonly number[]) => of[Math.floor(rng() * of.length)];

/** A pointed window, its glass lit from behind. */
function window_(k: Kit, glass: Kit, x: number, y: number, z: number, w: number, h: number): void {
  k.box(w + 0.4, h + 0.2, 0.2, TRIM, x, y, z).add(new THREE.CylinderGeometry((w + 0.4) / 2, (w + 0.4) / 2, 0.2, 3).rotateX(Math.PI / 2).rotateZ(Math.PI), TRIM, x, y + h / 2 + 0.15, z);
  glass.box(w, h, 0.06, 0xffffff, x, y, z + 0.1);
  k.box(0.08, h, 0.08, 0x3a3f46, x, y, z + 0.14);
  for (const u of [-0.25, 0.1]) k.box(w, 0.07, 0.08, 0x3a3f46, x, y + u * h, z + 0.14);
}

/** The chapel: its front and tower still stand, its far end has fallen in. The door is to the south. */
const [WIDE, LONG, TOWER] = [8.4, 9.4, 11.5];
function chapel(rng: () => number): { body: THREE.BufferGeometry; glass: THREE.BufferGeometry; rose: THREE.BufferGeometry } {
  const [k, glass, rose] = [new Kit(), new Kit(), new Kit()];
  const f = LONG / 2;
  // Walls in courses; to the north they crumble.
  for (let row = 0; row < 7; row++) {
    const y = 0.4 + row * 0.8;
    for (const e of [-1, 1]) for (let i = 0; i < 7; i++) {
      const z = f - 0.7 - (i + (row % 2 ? 0.25 : 0)) * 1.34;
      if (row > 6.5 - Math.max(0, i - 2) * (e > 0 ? 1.5 : 1.0)) continue;
      k.box(0.8, 0.77, 1.3, pick(rng, STONE), (e * WIDE) / 2, y, z, 0, (rng() - 0.5) * 0.03);
    }
    for (let i = 0; i < 7; i++) k.box(1.18, 0.77, 0.8, pick(rng, STONE), (i - 3) * 1.2, y, f);
  }
  for (let row = 0; row < 5; row++) for (let i = 0; i < 6 - row; i++) k.box(1.18, 0.77, 0.8, pick(rng, STONE), (i - (5 - row) / 2) * 1.2, 6 + row * 0.8, f);
  for (const e of [-1, 1]) for (const z of [f - 0.4, f - 3.6]) k.box(0.8, 4.4, 1.0, STONE[1], e * (WIDE / 2 + 0.6), 2.2, z).box(0.8, 1.2, 1.0, STONE[3], e * (WIDE / 2 + 0.35), 4.8, z, 0, 0, e * 0.5);
  // What's left of the roof: slates over the front half, bare rafters behind.
  const [rise, slope] = [3.6, Math.atan2(3.6, WIDE / 2)];
  const long = Math.hypot(rise, WIDE / 2) + 0.5;
  for (const e of [-1, 1]) {
    for (let c = 0; c < 6; c++) for (let i = 0; i < 6; i++) {
      if (i > 3 && rng() < 0.65) continue;
      const at = ((c + 0.5) / 6) * long;
      k.box(long / 6 + 0.1, 0.08, 0.86, pick(rng, [SLATE, 0x576373, 0x434d59]), e * Math.cos(slope) * at, 5.7 + rise - Math.sin(slope) * at + (6 - c) * 0.02, f - 0.4 - i * 0.88, 0, 0, -e * (slope - 0.03));
    }
    for (const z of [f - 4.4, f - 5.8, f - 7.4]) beam(k, [e * WIDE * 0.5, 5.3, z], [0, 5.5 + rise, z], 0.12, BARK_DARK);
  }
  beam(k, [0, 5.6 + rise, f], [0, 5.4 + rise, f - 6.6], 0.14, BARK_DARK);
  // The door, the rose window, two tall windows.
  const z = f + 0.42;
  k.box(2.6, 3.1, 0.24, TRIM, 0, 1.55, z).box(1.9, 2.7, 0.3, 0x5c3c26, 0, 1.35, z + 0.04).box(0.08, 2.7, 0.34, 0x2f2018, 0, 1.35, z + 0.05);
  k.add(new THREE.CylinderGeometry(1.3, 1.3, 0.24, 12, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), TRIM, 0, 3.05, z);
  for (const y of [0.6, 2.0]) for (const e of [-1, 1]) k.box(0.8, 0.12, 0.05, IRON, e * 0.48, y, z + 0.21);
  k.box(3.4, 0.16, 1.4, STONE[2], 0, 0.08, z + 0.6).box(2.8, 0.16, 0.9, STONE[0], 0, 0.22, z + 0.45);
  k.add(new THREE.TorusGeometry(1.2, 0.2, 6, 20), TRIM, 0, 5.6, z);
  rose.add(new THREE.CircleGeometry(1.15, 20), 0xffffff, 0, 5.6, z + 0.03);
  for (let i = 0; i < 4; i++) k.box(2.3, 0.1, 0.1, TRIM, 0, 5.6, z + 0.1, 0, 0, (i / 4) * Math.PI);
  k.add(new THREE.TorusGeometry(0.42, 0.07, 5, 14), TRIM, 0, 5.6, z + 0.12);
  for (const e of [-1, 1]) window_(k, glass, e * 2.75, 2.9, z - 0.02, 0.85, 2.2);
  // The bell tower on the east corner, its pointed roof askew.
  const [tx, tz] = [WIDE / 2 + 1.5, f - 1.2];
  for (let row = 0; row < 10; row++) for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) for (const u of [-0.7, 0.7]) k.box(a ? 0.6 : 1.38, 0.79, a ? 1.38 : 0.6, pick(rng, STONE), tx + a * 1.2 + (b ? u : 0), 0.4 + row * 0.8, tz + b * 1.2 + (a ? u : 0));
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(0.5, 2.2, 0.5, TRIM, tx + a * 1.2, 9.1, tz + b * 1.2);
  k.box(3.2, 0.3, 3.2, TRIM, tx, 8.1, tz).box(3.3, 0.35, 3.3, TRIM, tx, 10.3, tz).add(new THREE.ConeGeometry(2.4, 3.4, 4), SLATE, tx + 0.1, TOWER + 0.6, tz, 0.05, Math.PI / 4, -0.07);
  k.add(new THREE.CylinderGeometry(0.3, 0.7, 0.9, 10), GOLD, tx, 9.2, tz).add(lump(0.14), IRON, tx, 8.7, tz).box(2.4, 0.16, 0.16, BARK_DARK, tx, 9.8, tz);
  window_(k, glass, tx, 5.4, tz + 1.42, 0.55, 1.5);
  // Ivy and fallen blocks.
  for (let i = 0; i < 26; i++) k.add(lump(0.2 + rng() * 0.28), rng() < 0.6 ? MOSS : 0x4f6a34, -WIDE / 2 - 0.1 + rng() * 1.6, 0.2 + rng() * rng() * 5.4, z - 0.02);
  for (let i = 0; i < 9; i++) k.box(1.0, 0.6, 0.7, pick(rng, STONE), (rng() - 0.5) * 7, 0.25 + rng() * 0.2, -f + 0.6 + rng() * 2.2, rng() * 0.4, rng() * 3, rng() * 0.4);
  return { body: k.build(), glass: glass.build(), rose: rose.build() };
}

/** Headstones, leaning; fresh flowers on some. */
function graves(rng: () => number, rows: number, across: number): { body: THREE.BufferGeometry; candles: THREE.BufferGeometry } {
  const [k, candles] = [new Kit(), new Kit()];
  for (let r = 0; r < rows; r++) for (let i = 0; i < across; i++) {
    const [x, z, lean, turn] = [(i - (across - 1) / 2) * 2.1 + (rng() - 0.5) * 0.3, (r - (rows - 1) / 2) * 2.7, (rng() - 0.5) * 0.24, (rng() - 0.5) * 0.3];
    const kind = Math.floor(rng() * 3);
    const c = pick(rng, STONE);
    if (kind === 0) k.box(0.9, 1.1, 0.2, c, x, 0.5, z, 0, turn, lean).add(cyl(0.45, 0.45, 0.2, 12), c, x - Math.sin(lean) * 1.05, 1.03, z, Math.PI / 2, 0, lean);
    else if (kind === 1) k.box(0.24, 1.5, 0.2, c, x, 0.7, z, 0, turn, lean).box(0.9, 0.24, 0.2, c, x - Math.sin(lean) * 1.0, 1.05, z, 0, turn, lean);
    else k.box(0.76, 1.3, 0.24, c, x, 0.6, z, 0, turn, lean).add(new THREE.ConeGeometry(0.54, 0.4, 4), c, x - Math.sin(lean) * 1.4, 1.42, z, 0, Math.PI / 4, lean);
    k.add(new THREE.SphereGeometry(0.62, 7, 4).scale(0.8, 0.25, 1.5), 0x55603a, x, 0.02, z + 0.95);
    if (rng() < 0.55) {
      k.add(cyl(0.07, 0.06, 0.24, 6), WAX, x + 0.4, 0.12, z + 0.4);
      candles.add(new THREE.ConeGeometry(0.06, 0.18, 5), 0xffffff, x + 0.4, 0.33, z + 0.4);
    } else for (let j = 0; j < 4; j++) k.add(lump(0.08), [0xe8e2f4, 0xc78ae0, 0xf4d060][j % 3], x + (rng() - 0.5) * 0.4, 0.2, z + 0.5 + rng() * 0.3);
  }
  return { body: k.build(), candles: candles.build() };
}

/** An iron fence along x with a spike on every bar. */
function railing(long: number): THREE.BufferGeometry {
  const k = new Kit();
  for (let x = -long / 2; x <= long / 2 + 0.01; x += 0.42) k.box(0.06, 1.2, 0.06, IRON, x, 0.62, 0).add(new THREE.ConeGeometry(0.07, 0.2, 4), IRON, x, 1.3, 0);
  for (const y of [0.3, 1.0]) k.box(long, 0.07, 0.07, IRON, 0, y, 0);
  for (const e of [-1, 1]) k.box(0.46, 1.5, 0.46, STONE[0], (e * long) / 2, 0.75, 0).box(0.6, 0.16, 0.6, TRIM, (e * long) / 2, 1.55, 0);
  return k.build();
}

/** A stone angel with folded wings, hands on a sword. */
function angel(): THREE.BufferGeometry {
  const [k, c, d] = [new Kit(), 0xb4ae9e, 0x9a9484];
  k.box(1.9, 0.4, 1.9, d, 0, 0.2, 0).box(1.4, 0.9, 1.4, c, 0, 0.8, 0).box(1.6, 0.2, 1.6, TRIM, 0, 1.32, 0);
  k.add(cyl(0.6, 0.3, 1.8, 9), c, 0, 2.3, 0).add(cyl(0.3, 0.38, 0.6, 9), c, 0, 3.4, 0).add(lump(0.26), c, 0, 4.0, 0.04).add(new THREE.ConeGeometry(0.34, 0.5, 8), d, 0, 4.16, -0.06);
  for (const e of [-1, 1]) {
    beam(k, [e * 0.38, 3.55, 0], [e * 0.1, 2.85, 0.42], 0.12, c);
    for (let i = 0; i < 4; i++) k.box(0.3, 2.2 - i * 0.34, 0.1, i % 2 ? c : d, e * (0.34 + i * 0.22), 3.25 - i * 0.08, -0.34 - i * 0.03, 0, -e * 0.25, -e * (0.1 + i * 0.09));
  }
  k.box(0.12, 1.5, 0.05, d, 0, 2.1, 0.46).box(0.5, 0.1, 0.09, d, 0, 2.82, 0.46);
  return k.build();
}

function well(): THREE.BufferGeometry {
  const k = new Kit();
  for (let row = 0; row < 3; row++) for (let i = 0; i < 10; i++) k.box(0.72, 0.32, 0.36, STONE[(i + row) % 4], Math.sin(((i + row / 2) / 10) * 6.283) * 1.05, 0.18 + row * 0.33, Math.cos(((i + row / 2) / 10) * 6.283) * 1.05, 0, ((i + row / 2) / 10) * 6.283);
  k.add(new THREE.CylinderGeometry(0.9, 0.9, 0.04, 14), 0x15323a, 0, 0.7, 0);
  for (const e of [-1, 1]) k.box(0.18, 2.3, 0.18, BARK, e * 1.15, 1.5, 0).box(1.9, 0.1, 1.2, SLATE, e * 0.62, 2.95, 0, 0, 0, -e * 0.6);
  k.add(cyl(0.12, 0.12, 2.3, 8), PLANK_DARK, 0, 2.2, 0, 0, 0, Math.PI / 2).add(cyl(0.02, 0.02, 0.9, 4), 0xcbb890, 0, 1.75, 0).add(cyl(0.2, 0.26, 0.36, 9), PLANK, 0, 1.2, 0);
  return k.build();
}

/** Tiers of candles before a small stone shrine. */
function candleShrine(rng: () => number): { body: THREE.BufferGeometry; lit: THREE.BufferGeometry } {
  const [k, lit] = [new Kit(), new Kit()];
  k.box(2.6, 0.5, 1.3, STONE[1], 0, 0.25, 0).box(2.2, 0.4, 0.8, STONE[0], 0, 0.7, -0.2).box(1.8, 0.4, 0.4, STONE[2], 0, 1.1, -0.36).box(1.1, 1.5, 0.24, TRIM, 0, 1.9, -0.5).add(new THREE.ConeGeometry(0.85, 0.6, 4), TRIM, 0, 2.9, -0.5, 0, Math.PI / 4).add(new THREE.TorusGeometry(0.3, 0.06, 5, 14), GOLD, 0, 2.05, -0.34);
  for (const [n, y, z] of [[7, 0.5, 0.45], [6, 0.9, 0.02], [4, 1.3, -0.3]]) for (let i = 0; i < n; i++) {
    const [h, x] = [0.14 + rng() * 0.26, (i - (n - 1) / 2) * 0.33];
    k.add(cyl(0.075, 0.065, h, 6), WAX, x, y + h / 2, z);
    lit.add(new THREE.ConeGeometry(0.06, 0.2, 5), 0xffffff, x, y + h + 0.1, z);
  }
  return { body: k.build(), lit: lit.build() };
}

/** The Old Chapel, between the Crypt and the Orc Fort: where its stairs come out under the open sky, the chapel folk keep the graves and the last candles. The way on is over the Great Bridge. */
export function oldChapel(o: Outpost, seed: number): OutpostWorks {
  const rng = mulberry32(seed ^ 0xc4a9);
  const y = yard(o);
  const { put, light, fire, person } = y;
  const gz = o.gate.z - o.z;
  const bridge = o.bridge!;
  const rim = bridge.from - o.z;

  greatFire(y, rng, STONE[1]);
  put(pavedRing(rng, STONE), 0, 0);
  put(paving(rng, o.r + 1, 6.8, 3.2, STONE), 0, 0);
  put(paving(rng, -6.8, rim, 3.2, STONE), 0, 0);

  // The way up out of the Crypt: a broken arch.
  const arch = new Kit();
  for (const e of [-1, 1]) for (let i = 0; i < 6 - (e > 0 ? 2 : 0); i++) arch.box(1.1, 0.78, 1.1, pick(rng, STONE), e * 3.3, 0.4 + i * 0.8, 0, 0, (rng() - 0.5) * 0.08);
  for (const a of [2.95, 2.6, 2.25]) arch.box(0.95, 0.9, 1.0, TRIM, Math.cos(a) * 3.3, 4.5 + Math.sin(a) * 2.4, 0, 0, 0, a);
  for (const [x, z] of [[2.9, 1.2], [4.2, 0.9], [4.0, -0.9]]) arch.box(0.95, 0.7, 0.85, pick(rng, STONE), x + 0.8, 0.3, z, 0.2, rng() * 3, 0.1);
  put(arch.build(), 0, o.r - 3.6, 0, 0, [-3.3, 0, 0.8], [3.6, 0, 1.2]);

  const [cx, cz, ct] = [-13.2, -14.8, 0.5];
  const c = chapel(rng);
  put(c.body, cx, cz, ct, 5.4, ...solidBox(9.6, 10.4, 1.4), [5.7, 3.5, 1.9]);
  light(c.glass, cx, cz, ct, CANDLE);
  light(c.rose, cx, cz, ct, 0x7fb8ff);
  fire(cx + Math.sin(ct) * 7, 2.6, cz + Math.cos(ct) * 7, 0, 20, 14, 0, 0xffc070);

  // The graves, behind their fence, and the angel over them.
  const g = graves(rng, 3, 4);
  put(g.body, 13.2, -14.4, -0.25, 0, ...[-1, 0, 1].flatMap((r) => [-1.5, -0.5, 0.5, 1.5].map((i): [number, number, number] => [i * 2.1, r * 2.7, 0.55])));
  light(g.candles, 13.2, -14.4, -0.25, CANDLE);
  put(railing(7.2), 11.6, -9.6, -0.25, 0, ...[-3, -2, -1, 0, 1, 2, 3].map((x): [number, number, number] => [x * 1.15, 0, 0.5]));
  put(angel(), 6.2, -18.6, -0.1, 0, [0, 0, 1.3]);
  fire(12.6, 1.2, -12.6, 0, 11, 12, 0, 0xffc070);

  const s = candleShrine(rng);
  put(s.body, -20.6, 3.4, 1.4, 0, [-0.7, 0, 0.8], [0.7, 0, 0.8]);
  light(s.lit, -20.6, 3.4, 1.4, CANDLE);
  fire(-19.6, 1.6, 3.6, 0, 14, 10, 0, 0xffb860);

  put(well(), 19.6, 2.6, 0.4, 0, [0, 0, 1.5]);
  // People driven from their homes sleep here.
  for (const [x, z, t, w] of [[-15.6, 11.8, 2.2, 4], [15.4, 12.6, -2.3, 4.4]]) put(fieldTent(rng, w, 4, 2.6, [HIDE, HIDE_LIGHT, HIDE_DARK]), x, z, t, 0, ...solidBox(3.6, 3.6, 1.1));
  const cart = new Kit().box(2.6, 0.14, 1.4, PLANK, 0, 0.8, 0);
  for (const e of [-1, 1]) {
    cart.box(2.6, 0.4, 0.09, PLANK_DARK, 0, 1.05, e * 0.7).add(new THREE.TorusGeometry(0.55, 0.08, 5, 14), BARK_DARK, -0.3, 0.6, e * 0.86);
    for (let i = 0; i < 3; i++) cart.box(1.1, 0.07, 0.07, BARK_DARK, -0.3, 0.6, e * 0.86, 0, 0, i * 1.047);
    beam(cart, [1.3, 0.8, e * 0.45], [3.0, 0.1, e * 0.35], 0.06, BARK);
  }
  for (const [x, z, h] of [[-0.7, 0.2, 0.5], [0.2, -0.2, 0.6], [0.7, 0.25, 0.4]]) cart.add(new THREE.SphereGeometry(0.42, 8, 6).scale(1, h * 1.5, 0.9), rng() < 0.5 ? HIDE_LIGHT : 0xb8a47a, x, 1.1, z);
  put(cart.build(), 9.8, 18.6, 0.5, 0, [-0.7, 0, 0.95], [0.6, 0, 0.95]);
  put(plot(rng, 4.4, 3.2), -9.4, 18.6, 0.5, 0, [0, -0.7, 1.0]);

  // Bare trees round the edge, and stones out of the walls.
  for (const [x, z, h] of [[-21.4, -5, 8.5], [21.6, -8.2, 9], [-20.4, 14.2, 7.5], [22, 8.8, 8], [5.4, 22.2, 7], [-23.4, 8.6, 7]]) put(bareTree(rng, h, pick(rng, [0x4c4038, 0x5a4b40])), x, z, rng() * 6, 0, [0, 0, 0.5]);
  const loose = new Kit();
  for (let i = 0; i < 5; i++) boulder(loose, rng, pick(rng, STONE), (rng() - 0.5) * 2.4, 0.2, (rng() - 0.5) * 1.6, 0.35 + rng() * 0.35);
  put(loose.build(), 21.2, -2.2, 0, 0, [0, 0, 1.4]);

  lanterns(y, [[-3, 15], [3, 10], [-3, -10.4], [3, -14.6], [-3, -21.4]]);

  const gate = warCampGate(rng);
  put(gate.rock, 0, gz - 0.2, 0, 0, [-5.3, 2, 0.6], [5.3, 2, 0.6]);
  light(gate.glow, 0, gz - 0.2, 0, 0xff8a30);
  fire(0, 2.4, gz + 2, 0, 28, 17, 0, 0xff9040);
  y.works.bars = { geo: gateBars(), x: o.x, z: o.gate.z + 0.2 };
  greatBridge(bridge, o, y, mulberry32(seed ^ 0xb21d));
  y.works.dark = { geo: gate.dark, x: o.x, z: o.gate.z - 0.2 };

  guards(y, [2.3, o.r - 1.9, 0.12], [3.7, rim + 3.6, 0.3]);
  person('monk', 'stand', -7.4, -8.6, 0.5);
  person('monk', 'walk', 8.6, -3, 0, [8.4, 8]);
  person('hauler', 'stand', 17.4, 5, -2.2);
  person('elder', 'sit', Math.sin(3.98) * 3.85, Math.cos(3.98) * 3.85, 3.98 - Math.PI);
  person('huntress', 'stand', -11.8, 13.6, 2.4);
  person('monk', 'stand', -17.9, 4.2, -1.75);
  return y.works;
}
