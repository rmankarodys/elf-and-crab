import type * as THREE from 'three';

/** How long one push of the camera lasts (s), and how far a full one goes (m; about 0.3 % of the picture's height). */
const SECONDS = 0.1;
const REACH = 0.045;
const KEY = 'elf-crab.camera-push';

/** Whether big blows push the camera: the player's choice, or else what their device asks for. */
export function cameraPushOn(): boolean {
  try {
    const kept = localStorage.getItem(KEY);
    if (kept) return kept === 'on';
  } catch {
    // (no storage here)
  }
  return typeof matchMedia === 'undefined' || !matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function setCameraPush(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // (no storage here)
  }
}

/** One small push of the camera for a big blow, out and back, instead of a rattle. `strength`: about 0 … 1. */
export class CameraPush {
  private t = SECONDS;
  private size = 0;
  private angle = 0;

  push(strength: number): void {
    // (Something that goes on and on doesn't start it over and over.)
    if (strength <= 0 || (this.t < SECONDS && strength <= this.size)) return;
    this.t = 0;
    this.size = Math.min(1, strength);
    this.angle += 2.4;
  }

  /** Where the camera is pushed to just now. */
  step(dt: number, out: THREE.Vector3): THREE.Vector3 {
    this.t = Math.min(SECONDS, this.t + dt);
    const k = cameraPushOn() ? Math.sin((this.t / SECONDS) * Math.PI) * this.size * REACH : 0;
    return out.set(Math.cos(this.angle) * 0.5 * k, -k, Math.sin(this.angle) * 0.5 * k);
  }
}
