import { iconIndex } from '../icons';
import { drawIcon } from '../ui/icon';
import * as THREE from 'three';
import { glowTexture } from '../util/glow';
import { PING, PINGS, ULT, type PingKind } from './teamplay';

/** An emoji or a painted icon drawn on a canvas, as a sprite texture. */
function emojiTexture(emoji: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.font = '96px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const tex = new THREE.CanvasTexture(c);
  if (iconIndex(emoji) < 0) ctx.fillText(emoji, 64, 70);
  else drawIcon(ctx, emoji, 64, 64, 124, () => (tex.needsUpdate = true));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const textures = new Map<string, THREE.CanvasTexture>();
const texture = (emoji: string) => textures.get(emoji) ?? textures.set(emoji, emojiTexture(emoji)).get(emoji)!;

interface Ping {
  kind: PingKind;
  x: number;
  z: number;
  left: number;
  group: THREE.Group;
}

/**
 * The familiar's pings in the world (both screens): a big bobbing icon over the spot, a glow and a
 * pulsing ring on the ground, for PING.shows seconds. Hearts float up from the familiar instead.
 */
export class PingMarkers {
  readonly group = new THREE.Group();
  private readonly pings: Ping[] = [];
  private readonly ringGeo = new THREE.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2);

  add(kind: PingKind, x: number, z: number): void {
    const def = PINGS[kind];
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(def.icon), transparent: true, depthTest: false }));
    icon.scale.setScalar(kind === 'hearts' ? 1.1 : 1.6);
    icon.position.y = kind === 'hearts' ? 1.6 : 3.2;
    icon.renderOrder = 12;
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: def.color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.setScalar(3);
    glow.position.y = icon.position.y;
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    ring.position.y = 0.06;
    g.add(glow, icon, ...(kind === 'hearts' ? [] : [ring]));
    this.group.add(g);
    this.pings.push({ kind, x, z, left: PING.shows, group: g });
  }

  update(dt: number, time: number): void {
    for (let i = this.pings.length - 1; i >= 0; i--) {
      const p = this.pings[i];
      p.left -= dt;
      const age = PING.shows - p.left;
      const fade = Math.min(1, p.left / 0.6, age / 0.15);
      const [glow, icon, ring] = p.group.children as [THREE.Sprite, THREE.Sprite, THREE.Mesh?];
      if (p.kind === 'hearts') {
        icon.position.y = glow.position.y = 1.6 + age * 0.9;
        icon.material.rotation = Math.sin(time * 6) * 0.2;
      } else {
        icon.position.y = glow.position.y = 3.2 + Math.sin(time * 4) * 0.2;
        if (ring) {
          const k = (age * 1.4) % 1;
          ring.scale.setScalar(1 + k * 2.5);
          (ring.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k) * fade;
        }
      }
      icon.material.opacity = fade;
      glow.material.opacity = 0.6 * fade;
      if (p.left <= 0) {
        this.group.remove(p.group);
        this.pings.splice(i, 1);
      }
    }
  }

  /** For the minimap. */
  list(): { x: number; z: number; color: string; icon: string }[] {
    return this.pings.filter((p) => p.kind !== 'hearts').map((p) => ({ x: p.x, z: p.z, color: `#${PINGS[p.kind].color.toString(16).padStart(6, '0')}`, icon: PINGS[p.kind].icon }));
  }

  clear(): void {
    for (const p of this.pings) this.group.remove(p.group);
    this.pings.length = 0;
  }
}

/** A breaking wave from the side: [forward, up], from its back over the lip, down the hollow to the foot; and each point's colour. */
const CREST: [number, number, number][] = [
  [-2, 0, 0x1c6fae], [-1.35, 0.32, 0x1f7fc0], [-0.8, 0.85, 0x2a93d2], [-0.35, 1.45, 0x46ade2], [0.05, 1.86, 0x9fdcf6], [0.5, 2, 0xffffff], [0.92, 1.8, 0xffffff], [1.08, 1.45, 0xeafaff],
  [0.72, 1.5, 0x7fd0f0], [0.4, 1.22, 0x3fa6dc], [0.24, 0.8, 0x2a8ccc], [0.32, 0.4, 0x5cbde8], [0.62, 0.12, 0xffffff], [0.95, 0, 0xffffff],
];

/** The wave's body, `w` wide: uneven along its crest, lower and lagging at the ends. */
function crestGeometry(w: number, icy: boolean): THREE.BufferGeometry {
  const n = Math.max(8, Math.round(w * 2));
  const at: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const c = new THREE.Color();
  const ice = new THREE.Color(0xe6f8ff);
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * 2 - 1;
    const tall = Math.pow(1 - Math.pow(Math.abs(u), 3.2), 0.6) * (0.9 + 0.1 * Math.sin(i * 1.9) + 0.06 * Math.sin(i * 4.7)) + 0.02;
    const lag = -1.1 * u * u + 0.12 * Math.sin(i * 2.6);
    for (const [z, y, color] of CREST) {
      at.push((u * w) / 2, y * tall, z * (0.35 + 0.65 * tall) + lag);
      c.setHex(color);
      if (icy) c.lerp(ice, 0.55);
      colors.push(c.r, c.g, c.b);
    }
    if (!i) continue;
    const m = CREST.length;
    for (let j = 1; j < m; j++) {
      const [p, q2] = [(i - 1) * m + j - 1, i * m + j - 1];
      index.push(p, q2, p + 1, p + 1, q2, q2 + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/**
 * A tidal wave (both screens): a breaking wave rolling ULT.goldfish.length ahead of the goldfish
 * over `seconds`, then washing out. The hero's own (spells.ts) is a smaller one.
 */
export class TidalWave {
  readonly group = new THREE.Group();
  private readonly wall: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly foam: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly bubbles: { x: number; z: number; r: number; seed: number; top: boolean }[] = [];
  private readonly m = new THREE.Matrix4();
  private age = 0;
  private readonly seconds: number;
  private readonly length: number;

  /** `size`: the hero's own; pale when it's ice water. */
  constructor(x: number, z: number, heading: number, seconds: number, size: { width: number; length: number; height: number; icy: boolean } = { width: ULT.goldfish.width, length: ULT.goldfish.length, height: 1.5, icy: false }) {
    this.seconds = seconds;
    this.length = size.length;
    this.group.position.set(x, 0, z);
    this.group.rotation.y = heading;
    this.group.scale.y = size.height;
    const w = size.width;
    this.wall = new THREE.Mesh(
      crestGeometry(w, size.icy),
      new THREE.MeshStandardMaterial({ vertexColors: true, emissive: size.icy ? 0x3a7f9c : 0x0f5c86, emissiveIntensity: 0.4, transparent: true, opacity: 0.94, side: THREE.DoubleSide, roughness: 0.2, flatShading: true }),
    );
    // Spray along the lip, froth at the foot and in its wake.
    const count = Math.round(w * 7);
    this.foam = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xf4fcff, transparent: true, opacity: 0.95 }), count);
    this.foam.frustumCulled = false;
    for (let i = 0; i < count; i++) {
      const u = Math.random() * 2 - 1;
      const top = i % 5 < 2;
      this.bubbles.push({ x: (u * w * 0.94) / 2, z: -1.1 * u * u + (top ? 0.7 + Math.random() * 0.5 : i % 5 < 4 ? 0.7 + Math.random() * 0.6 : -2 - Math.random() * 1.6), r: 0.07 + Math.random() * (top ? 0.12 : 0.17), seed: Math.random() * 9, top: top && Math.abs(u) < 0.85 });
    }
    this.group.add(this.wall, this.foam);
    this.update(0);
  }

  /** Front of the wave (m from where it started) at this point. */
  get front(): number {
    return Math.min(1, this.age / this.seconds) * this.length;
  }

  get done(): boolean {
    return this.age >= this.seconds + 0.5;
  }

  update(dt: number): void {
    this.age += dt;
    const sink = Math.max(0, (this.age - this.seconds) / 0.5);
    this.wall.position.z = this.foam.position.z = this.front;
    const rise = Math.max(0.01, Math.min(1, this.age * 5) * (1 - sink));
    this.wall.scale.set(1, rise, 1);
    this.wall.material.opacity = 0.94 * (1 - sink);
    this.foam.material.opacity = 0.95 * (1 - sink);
    this.bubbles.forEach((b, i) => {
      const hop = Math.abs(Math.sin(this.age * 9 + b.seed));
      const r = b.r * (0.7 + 0.5 * hop);
      this.m.makeScale(r, r, r).setPosition(b.x, (b.top ? 1.75 * rise + hop * 0.45 : 0.08 + hop * 0.14) , b.z);
      this.foam.setMatrixAt(i, this.m);
    });
    this.foam.instanceMatrix.needsUpdate = true;
  }
}
