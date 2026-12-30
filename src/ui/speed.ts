import type * as THREE from 'three';

/** The speed meter: a line in the corner with how smoothly the game runs here, for finding out why it doesn't. Off unless turned on in the settings. */
const KEY = 'elf-and-crab:speed';

export function speedShown(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

let on: boolean | null = null;

export function setSpeedShown(show: boolean): void {
  on = show;
  try {
    localStorage.setItem(KEY, show ? '1' : '0');
  } catch {
    // only until the page is closed, then
  }
}

export class SpeedMeter {
  private el: HTMLElement | null = null;
  private readonly root: HTMLElement;
  private frames = 0;
  private time = 0;
  private slowest = 0;

  constructor(root: HTMLElement) {
    this.root = root;
  }

  /** Once a frame. `more`: what else there is to say (how sharp, how far behind the hero). */
  frame(dt: number, renderer: THREE.WebGLRenderer, more: () => string): void {
    on ??= speedShown();
    if (!on) {
      this.el?.remove();
      this.el = null;
      return;
    }
    this.frames++;
    this.time += dt;
    this.slowest = Math.max(this.slowest, dt);
    if (this.time < 1) return;
    if (!this.el) {
      this.el = document.createElement('div');
      this.el.className = 'speed-meter';
      this.root.append(this.el);
    }
    const { calls, triangles } = renderer.info.render;
    this.el.textContent = `${Math.round(this.frames / this.time)} fps · slowest ${Math.round(this.slowest * 1000)} ms · ${calls} draws, ${Math.round(triangles / 1000)}k · ${more()}`;
    this.frames = this.time = this.slowest = 0;
  }
}
