import type * as THREE from 'three';

/** Fewer frames a second than this is felt: the picture gets a little softer until it's smooth again. */
const SMOOTH = 54;
/** How much softer at each step, and never below this many pixels to a point on the screen. */
const SOFTER = 0.8;
const SOFTEST = 1;
/** On a tablet that can't hold 60: this many a second, evenly (better than now 55, now 35). Fewer than `STEADY_LEAST` even then: no shadows. */
const STEADY = 30;
const STEADY_LEAST = 26;

const KEY = 'elf-and-crab:quality';
/** After so long a tablet tries one step better again (it may have been hot, or saving its battery). */
const RETRY = 7 * 24 * 3600 * 1000;
type Store = Pick<Storage, 'getItem' | 'setItem'>;

function browserStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * Automatic quality: watches the frame rate and, when the device can't keep it smooth for a few seconds,
 * lowers the render resolution a step at a time. If that isn't enough and it's really struggling (under
 * `enough`), shadows go too. Fast devices never notice it.
 *
 * On a tablet there's a step before that, a steady 30 frames a second, and what was found is remembered, so the
 * next time starts smooth.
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
  private readonly tablet: boolean;
  private readonly store: Store | null;
  /** How many steps down from its best. */
  private steps = 0;
  private steady = false;
  private last = -Infinity;

  constructor(renderer: THREE.WebGLRenderer, enough = 40, tablet = false, store: Store | null = tablet ? browserStore() : null) {
    this.enough = enough;
    this.renderer = renderer;
    this.tablet = tablet;
    this.store = store;
    for (let n = this.remembered(); n > 0 && this.down(); n--);
  }

  /** A steady 30: is this frame to be left out? */
  skips(timestamp: number): boolean {
    if (!this.steady) return false;
    if (timestamp - this.last < 1000 / STEADY - 5) return true;
    this.last = timestamp;
    return false;
  }

  /** A level has just been built: the next moments say nothing about the device. */
  settle(): void {
    this.warmup = Math.max(this.warmup, 3);
    this.frames = this.elapsed = 0;
  }

  /** In a few words, for the speed meter. */
  get state(): string {
    return `sharpness ${this.renderer.getPixelRatio().toFixed(1)}${this.steady ? ', steady 30' : ''}${this.renderer.shadowMap.enabled ? '' : ', no shadows'}`;
  }

  /** Call once per rendered frame with the real frame time (seconds). */
  frame(dt: number): void {
    const soft = this.renderer.getPixelRatio() <= SOFTEST;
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
    this.slowFor = Math.max(0, this.slowFor + (fps < (this.steady ? STEADY_LEAST : soft ? this.enough : SMOOTH) ? 1 : -0.5));
    if (this.slowFor < 3) return;
    this.slowFor = 0;
    this.down();
    console.info(`[quality] ${fps.toFixed(0)} fps, now: ${this.state}`);
    this.remember();
    this.warmup = 2;
  }

  /** The next step down (false: there's none left). */
  private down(): boolean {
    const sharp = this.renderer.getPixelRatio();
    if (sharp > SOFTEST) this.renderer.setPixelRatio(Math.max(SOFTEST, sharp * SOFTER));
    else if (this.tablet && !this.steady) this.steady = true;
    else if (this.renderer.shadowMap.enabled) this.renderer.shadowMap.enabled = false;
    else return false;
    this.steps++;
    return true;
  }

  private remembered(): number {
    try {
      const { steps, at } = JSON.parse(this.store?.getItem(KEY) ?? '{}') as { steps?: number; at?: number };
      if (typeof steps !== 'number' || typeof at !== 'number' || !(steps > 0)) return 0;
      return Date.now() - at > RETRY ? steps - 1 : steps;
    } catch {
      return 0;
    }
  }

  private remember(): void {
    try {
      this.store?.setItem(KEY, JSON.stringify({ steps: this.steps, at: Date.now() }));
    } catch {
      // not kept: it finds out again next time
    }
  }
}
