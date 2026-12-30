import * as THREE from 'three';
import { glowTexture } from '../util/glow';
import { mulberry32 } from '../util/rng';
import type { Level } from './levelgen';

/**
 * The glowing trail of the opening's last picture: two strands of light, blue and violet, winding about each other
 * along the Woodland's footpath for the first few steps from where the hero arrives. For the eye only; made from the
 * level, so both screens have the same one.
 */

/** The colours, taken from the picture (public/art/tale-trail.webp): each strand's light, and its bright middle. */
const BLUE = [0x3fcef5, 0xb8fbff] as const;
const VIOLET = [0xa650f3, 0xe3c4ff] as const;
/** How wide the ribbon is (m; the strands take up the middle of it, their glow the rest), and how high over the ground. */
const WIDE = 2.6;
const HIGH = 0.09;
/** It begins and ends softly, over so many metres. */
const SOFT = [2, 5] as const;
/** How far it leads along the path before it ends (m). */
export const TRAIL_LONG = 15;
/** A spark of light for so many metres of it. */
const SPARK_EVERY = 1.4;

interface Spot { x: number; z: number }

/** The part of the footpath that glows: from the hero's feet, `TRAIL_LONG` on (none: a level without). */
export function trailWay(level: Pick<Level, 'trails' | 'start'>): Spot[] {
  const path = level.trails?.[0];
  if (!path?.length) return [];
  const way: Spot[] = [{ x: level.start.x, z: level.start.z }];
  let left = TRAIL_LONG;
  for (const p of path.slice(1)) {
    const from = way[way.length - 1];
    const step = Math.hypot(p.x - from.x, p.z - from.z);
    const k = Math.min(1, left / step);
    way.push({ x: from.x + (p.x - from.x) * k, z: from.z + (p.z - from.z) * k });
    if ((left -= step) <= 0) break;
  }
  return way;
}

const glsl = (hex: number) => `vec3(${new THREE.Color(hex).toArray().map((v) => v.toFixed(4)).join(', ')})`;

/** Null: this level has none. `uTime`: the level's own clock. */
export function magicTrail(level: Level, uTime: { value: number }): THREE.Group | null {
  const way = trailWay(level);
  if (way.length < 4) return null;
  const curve = new THREE.CatmullRomCurve3(way.map((p) => new THREE.Vector3(p.x, 0, p.z)));
  const long = curve.getLength();
  const n = Math.ceil(long / 0.6); // (short pieces: it bends with the land)
  const [at, uv, index]: number[][] = [[], [], []];
  const ACROSS = 4;
  const points = curve.getSpacedPoints(n);
  points.forEach((p, i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(n, i + 1)]];
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const [sx, sz] = [-(b.z - a.z) / len, (b.x - a.x) / len];
    for (let k = 0; k <= ACROSS; k++) {
      const u = (k / ACROSS) * 2 - 1;
      at.push(p.x + sx * u * (WIDE / 2), HIGH, p.z + sz * u * (WIDE / 2));
      uv.push(u, (i / n) * long);
      if (i < n && k < ACROSS) {
        const o = i * (ACROSS + 1) + k;
        index.push(o, o + ACROSS + 1, o + 1, o + 1, o + ACROSS + 1, o + ACROSS + 2);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geo.setAttribute('aWay', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  mat.customProgramCacheKey = () => 'magic-trail';
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTrailTime = uTime;
    s.uniforms.uTrailLong = { value: long };
    s.vertexShader = `attribute vec2 aWay;\nvarying vec2 vWay;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvWay = aWay;')}`;
    s.fragmentShader = `uniform float uTrailTime;\nuniform float uTrailLong;\nvarying vec2 vWay;\n${s.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        float run = vWay.y * 0.9 - uTrailTime * 0.8;
        float sway = 0.13 * sin(run * 0.8);
        float apart = 0.17 + 0.05 * sin(run * 0.53 + 1.0);
        vec2 off = abs(vec2(vWay.x - sway + apart, vWay.x - sway - apart));
        vec2 body = 1.0 - smoothstep(0.09, 0.17, off);
        vec2 core = 1.0 - smoothstep(0.0, 0.07, off);
        vec2 halo = exp(-off * off * 11.0) * 0.4;
        vec2 power = body + halo;
        float pulse = 0.9 + 0.1 * sin(vWay.y * 1.7 - uTrailTime * 4.0);
        vec3 blue = mix(${glsl(BLUE[0])}, ${glsl(BLUE[1])}, core.x * 0.7);
        vec3 violet = mix(${glsl(VIOLET[0])}, ${glsl(VIOLET[1])}, core.y * 0.6);
        diffuseColor.rgb = (blue * power.x + violet * power.y) / max(0.001, power.x + power.y);
        float edge = 1.0 - smoothstep(0.75, 1.0, abs(vWay.x));
        float ends = smoothstep(0.0, ${SOFT[0].toFixed(1)}, vWay.y) * (1.0 - smoothstep(uTrailLong - ${SOFT[1].toFixed(1)}, uTrailLong, vWay.y));
        diffuseColor.a = min(0.95, max(power.x, power.y)) * pulse * edge * ends;
      }`,
    )}`;
  };
  const ribbon = new THREE.Mesh(geo, mat);
  ribbon.frustumCulled = false; // (the land lifts it as it's drawn)
  ribbon.renderOrder = 1;

  // Sparks drift up out of it.
  const rng = mulberry32(level.seed ^ 0x7a11);
  const sparks = Math.floor(long / SPARK_EVERY);
  const [where, tint, phase]: number[][] = [[], [], []];
  for (let i = 0; i < sparks; i++) {
    const p = curve.getPointAt((i + rng()) / sparks);
    where.push(p.x + (rng() - 0.5) * 1.8, HIGH, p.z + (rng() - 0.5) * 1.8);
    tint.push(...new THREE.Color(rng() < 0.55 ? BLUE[0] : VIOLET[0]).toArray());
    phase.push(rng());
  }
  const dots = new THREE.BufferGeometry();
  dots.setAttribute('position', new THREE.Float32BufferAttribute(where, 3));
  dots.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  dots.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1));
  const glow = new THREE.PointsMaterial({ map: glowTexture(), size: 0.42, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  glow.customProgramCacheKey = () => 'magic-trail-sparks';
  glow.onBeforeCompile = (s) => {
    s.uniforms.uTrailTime = uTime;
    s.vertexShader = `uniform float uTrailTime;\nattribute float aPhase;\nvarying float vLife;\n${s.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vLife = fract(uTrailTime * 0.28 + aPhase);
      transformed.y += vLife * 1.3;`,
    )}`;
    s.fragmentShader = `varying float vLife;\n${s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= sin(vLife * 3.1416);')}`;
  };
  const motes = new THREE.Points(dots, glow);
  motes.frustumCulled = false;
  motes.renderOrder = 1;

  const group = new THREE.Group();
  group.name = 'magic-trail';
  group.add(ribbon, motes);
  return group;
}
