import * as THREE from 'three';
import { ELEMENT_COLOR, ELEMENTS, type Element } from './spells';

const POOL = 48;
const LIFE = 0.8;

interface Num {
  sprite: THREE.Sprite;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  age: number;
  vx: number;
  size: number;
}

export type NumberKind = 'hit' | 'big' | 'hurt' | 'gold' | 'pure' | Element;
/** The kinds as sent to the tablet (index = wire code: append only). */
export const NUMBER_CODES: NumberKind[] = ['hit', 'big', 'hurt', ...ELEMENTS, 'pure'];
/** Added to the code of a number that was largely resisted. */
export const RESISTED = 32;

/**
 * Floating damage numbers: pop up over whatever was hit, drift up and fade. Heavy hits are bigger
 * and orange; damage to the elf is red. Pooled sprites with small canvas textures.
 */
export class DamageNumbers {
  readonly group = new THREE.Group();
  private readonly nums: Num[] = [];
  private next = 0;

  constructor() {
    for (let i = 0; i < POOL; i++) {
      const canvas = typeof document === 'undefined' ? null : document.createElement('canvas');
      if (!canvas) break; // tests (no DOM): numbers just don't show
      canvas.width = 128;
      canvas.height = 64;
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false }));
      sprite.visible = false;
      sprite.renderOrder = 10;
      this.group.add(sprite);
      this.nums.push({ sprite, canvas, texture, age: LIFE, vx: 0, size: 1 });
    }
  }

  /** Shows `amount` (or a word: "Headshot!") at (x, y, z). `kind`: 'hit' (enemy), 'big' (heavy hit on an enemy), 'hurt' (the elf), 'gold' (+coins), or an element (magic, in its colour). `resisted`: the foe shrugged off a good part of it (smaller, with a shield). */
  show(amount: number | string, x: number, y: number, z: number, kind: NumberKind = 'hit', resisted = false): void {
    if (!this.nums.length || (typeof amount === 'number' && amount <= 0)) return;
    const n = this.nums[this.next];
    this.next = (this.next + 1) % this.nums.length;
    const magic = kind in ELEMENT_COLOR;
    const ctx = n.canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 128, 64);
    ctx.font = `900 ${typeof amount === 'string' ? 25 : resisted ? 34 : kind === 'hit' ? 40 : magic ? 44 : 50}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(20, 10, 10, 0.9)';
    const text = typeof amount === 'string' ? amount : kind === 'gold' ? `+${Math.round(amount)}` : `${Math.round(amount)}${resisted ? '🛡' : ''}`;
    // (A long name is written smaller, on a bigger sign.)
    const long = Math.max(1, ctx.measureText(text).width / 116);
    if (long > 1) ctx.font = `900 ${Math.floor(25 / long)}px system-ui, sans-serif`;
    ctx.lineWidth = 8 / long;
    ctx.strokeText(text, 64, 34);
    ctx.fillStyle = magic ? `#${ELEMENT_COLOR[kind as Element].toString(16).padStart(6, '0')}` : kind === 'hurt' ? '#ff5050' : kind === 'big' ? '#ffb02e' : kind === 'gold' ? '#ffd24a' : kind === 'pure' ? '#9cc4ff' : '#ffffff';
    ctx.fillText(text, 64, 34);
    n.texture.needsUpdate = true;
    n.sprite.position.set(x + (Math.random() - 0.5) * 0.4, y, z);
    n.size = typeof amount === 'string' ? 1.5 * long : kind === 'hit' || kind === 'gold' ? 0.9 : magic ? 1.05 : 1.3;
    n.vx = (Math.random() - 0.5) * 0.8;
    n.age = 0;
    n.sprite.visible = true;
  }

  update(dt: number): void {
    for (const n of this.nums) {
      if (n.age >= LIFE) continue;
      n.age += dt;
      const k = n.age / LIFE;
      n.sprite.position.y += dt * (2.2 - k * 1.8);
      n.sprite.position.x += n.vx * dt;
      const pop = k < 0.15 ? 0.6 + (k / 0.15) * 0.6 : 1.2 - (k - 0.15) * 0.25; // a quick pop, then settle
      n.sprite.scale.set(n.size * pop * 2, n.size * pop, 1);
      n.sprite.material.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      if (n.age >= LIFE) n.sprite.visible = false;
    }
  }
}
