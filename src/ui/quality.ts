import type * as THREE from 'three';

/** Fewer frames a second than this is felt: the picture gets a little softer until it's smooth again. */
const SMOOTH = 54;
/** How much softer at each step, and never below this many pixels to a point on the screen. */
const SOFTER = 0.8;
const SOFTEST = 1;

/**
 * Automatic quality: watches the frame rate and, when the device can't keep it smooth for a few seconds,
 * lowers the render resolution a step at a time. If that isn't enough and it's really struggling (under
 * ~40 fps, 50 on the tablet), shadows go too. Fast devices never notice it.
 */
export class AutoQuality {
  private readonly renderer: THREE.WebGLRenderer;
  private frames = 0;
  private elapsed = 0;
  private slowFor = 0;
  /** Seconds to ignore at the start (loading, shader compiling). */
  private warmup = 4;

  /** Below this many frames a second counts as struggling. */
  private readonly enough: number;

  constructor(renderer: THREE.WebGLRenderer, enough = 40) {
    this.enough = enough;
    this.renderer = renderer;
  }

  /** Call once per rendered frame with the real frame time (seconds). */
  frame(dt: number): void {
    const sharp = this.renderer.getPixelRatio();
    const soft = sharp <= SOFTEST;
    if ((soft && !this.renderer.shadowMap.enabled) || dt <= 0 || dt > 0.5) return; // done, or a pause / tab switch
    if (this.warmup > 0) {
      this.warmup -= dt;
      return;
    }
    this.frames++;
    this.elapsed += dt;
    if (this.elapsed < 1) return;
    const fps = this.frames / this.elapsed;
    this.frames = 0;
    this.elapsed = 0;
    // (One good second among bad ones doesn't make it smooth.)
    this.slowFor = Math.max(0, this.slowFor + (fps < (soft ? this.enough : SMOOTH) ? 1 : -0.5));
    if (this.slowFor < 3) return;
    this.slowFor = 0;
    if (!soft) {
      this.renderer.setPixelRatio(Math.max(SOFTEST, sharp * SOFTER));
      console.info(`[quality] running at ${fps.toFixed(0)} fps — lowering resolution`);
    } else {
      this.renderer.shadowMap.enabled = false;
      console.info(`[quality] still ${fps.toFixed(0)} fps — turning shadows off`);
    }
    this.warmup = 2;
  }
}
