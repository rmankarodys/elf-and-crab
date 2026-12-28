import * as THREE from 'three';
import type { WalkMap } from '../game/walkmap';
import { TILE } from '../game/walkmap';
import { mulberry32 } from '../util/rng';
import { flames } from './fort';
import { BARK_DARK, cyl, IRON, lump } from './outpostKit';
import type { RoomFeature } from './rooms';
import { FACE, heightOf, raised, SIDES, type Storey } from './storey';
import { Kit } from './works';

/**
 * What the upper storey is made of: floors painted like the ground below, and sheer sides that suit the
 * place (cave rock, cut stone, logs, or columns of basalt; the Woodland's banks: banks.ts). Built in the level's own
 * coordinates; what the land's shader will lift (hills.ts) is taken off beforehand, so nothing is torn at a cliff.
 */
interface Look {
  side: 'rock' | 'stone' | 'logs' | 'basalt';
  /** Its colours (null: the walls' own). */
  color: [number, number] | null;
  banner: [number, number];
}
const LOOKS: Partial<Record<RoomFeature, Look>> & { brazier: Look } = {
  crystals: { side: 'rock', color: null, banner: [0x4a3f8c, 0x6354ae] },
  brazier: { side: 'stone', color: null, banner: [0x3b3550, 0x524a6c] },
  throne: { side: 'logs', color: [0x7b5533, 0x5d3f26], banner: [0xa31c22, 0xc8282c] },
  puddles: { side: 'stone', color: null, banner: [0xb87424, 0xd8923a] },
  lava: { side: 'basalt', color: null, banner: [0xb8481c, 0xd8642a] },
};

/** Flattened against a cliff that faces (dx, dz): it stands out `FACE` at most, so nobody at its foot is inside it; nor round a corner (`e`: how far along its tile it is). */
function against(geo: THREE.BufferGeometry, thick: number, dx: number, dz: number, e: number, turn: [number, number, number]): THREE.BufferGeometry {
  const flat = Math.min(1, (FACE - 0.02) / thick);
  geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...turn))).scale(dx ? flat : 1, 1, dz ? flat : 1);
  const p = geo.getAttribute('position');
  const [at, end] = [(dx + dz) * e, TILE / 2 + FACE - 0.02];
  for (let i = 0; i < p.count; i++) {
    const along = Math.min(end - at, Math.max(-end - at, dx ? p.getZ(i) : p.getX(i)));
    if (dx) p.setZ(i, along);
    else p.setX(i, along);
  }
  return geo;
}

/** Takes off what the shader will add. */
function settle(s: Storey, geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) - raised(s, p.getX(i), p.getZ(i)));
  return geo;
}

/** The floors up there, and the ramps, of the tiles from (c0, r0) on (null: none here). */
export function storeyFloor(s: Storey, m: WalkMap, c0: number, r0: number, size: number, skip?: (c: number, r: number) => boolean): THREE.BufferGeometry | null {
  const at: number[] = [];
  for (let r = r0; r < Math.min(r0 + size, m.rows); r++)
    for (let c = c0; c < Math.min(c0 + size, m.cols); c++) {
      const i = r * m.cols + c;
      if (!s.at[i] || skip?.(c, r)) continue;
      const [x, z] = [m.originX + c * TILE, m.originZ + r * TILE];
      const y = (dx: number, dz: number) => heightOf(s, i, x + dx, z + dz);
      const [a, b, d, e] = [[x, y(0, 0), z], [x + TILE, y(TILE, 0), z], [x, y(0, TILE), z + TILE], [x + TILE, y(TILE, TILE), z + TILE]];
      at.push(...a, ...d, ...b, ...b, ...d, ...e);
    }
  if (!at.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(at.map((_, i) => Number(i % 3 === 1)), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
  return settle(s, geo);
}

/** Its cliffs, steps, fences, gaps and lamps there. */
export function storeyWork(s: Storey, m: WalkMap, c0: number, r0: number, size: number, feature: RoomFeature, wall: THREE.Color): { still: THREE.BufferGeometry | null; lit: THREE.BufferGeometry | null } {
  const look = LOOKS[feature] ?? LOOKS.brazier;
  const [k, lit, rng] = [new Kit(), new Kit(), mulberry32(0x57e9 ^ (r0 * 977 + c0))];
  let [some, glows] = [false, false];
  const shade = (by: number) => wall.clone().offsetHSL((rng() - 0.5) * 0.03, 0, (rng() - 0.5) * 0.05).multiplyScalar(by).getHex();
  const color = (dark: boolean) => (look.color ? new THREE.Color(look.color[dark ? 1 : 0]).multiplyScalar(0.85 + rng() * 0.3).getHex() : shade(dark ? 0.8 : 1.1));
  const inside = (x: number, z: number) => {
    const [c, r] = [m.col(x) - c0, m.row(z) - r0];
    return c >= 0 && r >= 0 && c < size && r < size;
  };
  for (let r = r0; r < Math.min(r0 + size, m.rows); r++)
    for (let c = c0; c < Math.min(c0 + size, m.cols); c++) {
      const i = r * m.cols + c;
      if (!s.at[i]) continue;
      const mid = m.centre(c, r);
      for (const [dx, dz] of SIDES) {
        const n = (r + dz) * m.cols + c + dx;
        const flight = s.at[i] > 1 || s.at[n] > 1;
        // (The top of a flight meets the floor; its foot, the ground.)
        const [x, z] = [mid.x + dx, mid.z + dz];
        const end = (e: number, tile: number) => heightOf(s, tile, x + dz * e, z + dx * e);
        const [ha, hb] = [end(-1, i), end(1, i)];
        const [la, lb] = [end(-1, n), end(1, n)];
        if (ha - la < 0.05 && hb - lb < 0.05) continue;
        some = true;
        const h = (e: number) => ha + ((hb - ha) * (e + 1)) / 2;
        const low = Math.min(la, lb);
        // Behind everything, a plain dark face from the ground up.
        const face = new THREE.BufferGeometry();
        const [ax, az, bx, bz] = [x - dz, z - dx, x + dz, z + dx];
        face.setAttribute('position', new THREE.Float32BufferAttribute([ax, la, az, bx, lb, bz, bx, hb, bz, ax, la, az, bx, hb, bz, ax, ha, az], 3));
        face.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 6 }, () => [dx, 0, dz]).flat(), 3));
        k.add(face, color(true));
        if (!m.isFloor(c + dx, r + dz)) continue; // (the wall there hides the rest)
        const gap = s.fenced && s.gaps.some((g) => g.dx === dx && g.dz === dz && Math.abs((x - g.x) * dx + (z - g.z) * dz) < 0.1 && Math.abs((x - g.x) * dz + (z - g.z) * dx) < g.half);
        const fence = s.fenced && !gap && !(s.at[i] > 1 && Math.max(ha, hb) < 0.8) && !(flight && low > 0.05);
        const put = (e: number, out: number): [number, number] => [x + dz * e + dx * out, z + dx * e + dz * out];
        if (look.side === 'rock') {
          for (let j = 0; j < 3; j++) {
            const e = -0.7 + j * 0.7 + (rng() - 0.5) * 0.3;
            const tall = h(e);
            for (let y = 0.1; y < tall - 0.2; y += 0.95) {
              const [px, pz] = put(e, 0.02);
              const size = Math.min(0.62 + rng() * 0.3, Math.max(0.25, tall - y + 0.12));
              k.add(against(lump(size), size, dx, dz, e, [rng() * 3, rng() * 3, rng() * 3]), color(rng() < 0.45), px, y + size * 0.3, pz);
            }
          }
        } else if (look.side === 'stone') {
          for (let y = 0, row = 0; y < Math.max(ha, hb) - 0.1; row++, y += 0.6)
            for (const e of row % 2 ? [-0.5, 0.5] : [-0.75, 0, 0.75]) {
              const tall = Math.min(0.6, h(e) - y);
              if (tall < 0.12) continue;
              const [px, pz] = put(e, 0.02);
              const [long, thick] = [row % 2 ? 0.97 : e ? 0.47 : 0.97, 0.3 + rng() * 0.08];
              k.box(dz ? long : thick, tall - 0.03, dz ? thick : long, color(rng() < 0.4), px, y + tall / 2, pz);
            }
          if (fence) for (const [j, e] of [-0.5, 0.5].entries()) {
            const [px, pz] = put(e, -0.02);
            const tall = j ? 0.75 : 0.5;
            k.box(dz ? 0.95 : 0.4, tall, dz ? 0.4 : 0.95, shade(1.25), px, h(e) + tall / 2, pz);
          }
        } else if (look.side === 'logs') {
          for (let j = 0; j < 5; j++) {
            const e = -0.8 + j * 0.4;
            const stake = fence && (j + c + r) % 2 === 0;
            const tall = h(e) + (stake ? 0.75 + rng() * 0.2 : 0.08);
            const [px, pz] = put(e, 0.08);
            k.add(cyl(0.23, 0.21, tall, 6), color(rng() < 0.4), px, tall / 2, pz);
            if (stake) k.add(new THREE.ConeGeometry(0.22, 0.42, 6), 0x9a7048, px, tall + 0.2, pz);
          }
          if (fence) k.box(dz ? 2 : 0.12, 0.12, dz ? 0.12 : 2, 0x6d4a2c, x + dx * 0.05, (ha + hb) / 2 + 0.45, z + dz * 0.05, dx ? Math.atan2(ha - hb, 2) : 0, 0, dz ? Math.atan2(hb - ha, 2) * dz : 0);
        } else
          for (let j = 0; j < 3; j++) {
            const e = -0.66 + j * 0.66;
            const tall = Math.max(0.15, h(e) - 0.05 - rng() * 0.5 * Number(j !== 1));
            const [px, pz] = put(e, 0.02);
            k.add(against(new THREE.CylinderGeometry(0.4, 0.43, tall, 6), 0.43, dx, dz, e, [0, rng() * 3, 0]), color(rng() < 0.4), px, tall / 2, pz);
          }
      }
    }
  // Steps, where the stairs are cut or built; boards on the orcs' ramps.
  if (look.side === 'stone' || look.side === 'logs')
    for (const t of s.stairs) {
      if (!inside((t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2)) continue;
      some = true;
      const long = t.up.x ? t.x1 - t.x0 : t.z1 - t.z0;
      const wide = (t.up.x ? t.z1 - t.z0 : t.x1 - t.x0) - 0.1;
      const n = look.side === 'stone' ? 14 : 20;
      const tilt = Math.atan2(s.high, long);
      for (let i = 0; i < n; i++) {
        const d = ((i + 0.5) * long) / n;
        const [x, z] = [t.up.x ? (t.up.x > 0 ? t.x0 + d : t.x1 - d) : (t.x0 + t.x1) / 2, t.up.z ? (t.up.z > 0 ? t.z0 + d : t.z1 - d) : (t.z0 + t.z1) / 2];
        const y = (d / long) * s.high;
        if (look.side === 'stone') k.box(t.up.x ? long / n : wide, 0.3, t.up.x ? wide : long / n, shade(i % 2 ? 1.2 : 1.32), x, y - 0.02, z);
        else k.box(t.up.x ? long / n - 0.04 : wide, 0.12, t.up.x ? wide : long / n - 0.04, i % 3 ? 0x94683f : 0x7d5735, x, y + 0.02, z, t.up.z ? -tilt * t.up.z : 0, 0, t.up.x ? tilt * t.up.x : 0);
      }
    }
  // Where to jump: a tall post with a banner on either side, a fire on one.
  for (const g of s.gaps) {
    if (!inside(g.x - g.dx * 0.5, g.z - g.dz * 0.5)) continue;
    some = glows = true;
    for (const e of [-1, 1]) {
      const [x, z] = [g.x + g.dx * 0.35 + g.dz * e * (g.half + 0.25), g.z + g.dz * 0.35 + g.dx * e * (g.half + 0.25)];
      k.add(cyl(0.2, 0.17, s.high + 2.1, 6), BARK_DARK, x, (s.high + 2.1) / 2, z).add(cyl(0.14, 0.3, 0.26, 7), IRON, x, s.high + 2.2, z);
      if (e > 0) flames(lit, x, s.high + 2.3, z, 0.8);
      for (let i = 0; i < 3; i++) {
        const long = [1.7, 1.95, 1.5][i];
        const off = (i - 1) * 0.24;
        k.box(g.dz ? 0.24 : 0.06, long, g.dz ? 0.06 : 0.24, look.banner[i % 2], x + g.dz * off + g.dx * 0.26, s.high + 1.75 - long / 2, z + g.dx * off + g.dz * 0.26);
      }
    }
  }
  // Lamps along the passages: hung from a post.
  for (const l of s.lamps) {
    if (!inside(l.x, l.z)) continue;
    some = glows = true;
    const y = s.high;
    // (Against the wall, wherever that is.)
    const [dx, dz] = SIDES.find(([a, b]) => !m.floorAt(l.x + a * 3.2, l.z + b * 3.2)) ?? [1, 0];
    const [x, z] = [l.x + dx * 2.6, l.z + dz * 2.6];
    k.add(cyl(0.1, 0.08, 2.5, 6), BARK_DARK, x, y + 1.25, z).box(0.4, 0.07, 0.4, IRON, x, y + 2.42, z).box(0.4, 0.07, 0.4, IRON, x, y + 2.9, z);
    lit.box(0.26, 0.4, 0.26, 0xffffff, x, y + 2.66, z);
  }
  return { still: some ? settle(s, k.build()) : null, lit: glows ? settle(s, lit.build()) : null };
}
