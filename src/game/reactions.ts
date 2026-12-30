import * as THREE from 'three';

/**
 * How monsters react: a flinch when hit and a proper death, shared by every monster's visual.
 * Driven only by the pose's `flash` (1 at a hit, fading out) and `death` (0 → 1 while dying), so
 * the familiar's tablet plays the same animations from the snapshot.
 */

/** Seconds a death takes (guardians go down slower). */
export const DEATH_SECONDS = 1.35;
export const BOSS_DEATH_SECONDS = 2.4;
/** The Ash King doesn't die: he gathers himself and flies away. */
export const FLIGHT_SECONDS = 8.5;

/**
 * topple: buckle, keel over sideways and lie there (walkers and four-legged beasts)
 * flip: hop, and land on its back (beetles)
 * slump: go limp and sag where it is (snakes)
 * timber: tip over backwards in one piece, and bounce once (treants)
 * wilt: sink down and fold up (plants)
 * float: drift upward, swell and fade out (ghosts)
 * splat: flatten into a puddle (oozes, slimes)
 * crumble: shake, then crumble down into the ground (elementals)
 * burrow: sink straight back into the ground (worms)
 * (All then crumble away: sculpt.ts.)
 */
export type DeathStyle = 'topple' | 'flip' | 'slump' | 'timber' | 'wilt' | 'float' | 'splat' | 'crumble' | 'burrow';

/**
 * A creature's own weight: it turns and gets going a little after its brain does, and leans into its
 * turns. (Only how it's drawn; where it is and which way it strikes is the pose's.)
 */
export class Heft {
  yaw = 0;
  speed = 0;
  /** Turning left (+) or right (−), about −1 … 1. */
  lean = 0;

  step(yaw: number, speed: number, dt: number, quick = 13): void {
    if (dt <= 0) {
      [this.yaw, this.speed, this.lean] = [yaw, speed, 0];
      return;
    }
    const off = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
    const turn = off * (1 - Math.exp(-quick * dt));
    this.yaw += turn;
    this.speed = THREE.MathUtils.damp(this.speed, speed, speed > this.speed ? 9 : 14, dt);
    this.lean = THREE.MathUtils.damp(this.lean, THREE.MathUtils.clamp(turn / dt / 5, -1, 1), 8, dt);
  }
}

/** How long a heavy blow holds the pose of whoever took it (s). Only the pose: they can still move. */
export const HEAVY_HOLD = 0.055;
/** A foe's flash fades by this much a second; a heavy blow starts it higher, so the flinch is held (and deeper) for HEAVY_HOLD. */
export const FLASH_FADE = 5;
export const HEAVY_FLASH = 1 + FLASH_FADE * HEAVY_HOLD;
/** A blow this many times a plain hit is a heavy one (a critical hit, a strong skill or spell). */
export const HEAVY_HIT = 1.7;
/** A guardian stands for this long (s) before it falls. */
const BOSS_HOLD = 0.28;

/** How far a foe has fallen (0 … 1), so long after its last blow. */
export function deathShare(seconds: number, boss: boolean): number {
  return clamp01(boss ? (seconds - BOSS_HOLD) / BOSS_DEATH_SECONDS : seconds / DEATH_SECONDS);
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeIn = (x: number) => x * x;
const easeOut = (x: number) => 1 - (1 - x) * (1 - x);

/**
 * Hit and death on the whole monster (`group`, already placed and turned for this frame): sets
 * its tilt and scale each frame. `seed` varies which way it falls; `half`: how far (m) its side (or, on
 * its back, its back) is from its middle, so it lies on the ground and not in it.
 */
export function applyReaction(group: THREE.Object3D, flash: number, death: number, style: DeathStyle, time: number, seed: number, half = 0.3): void {
  group.rotation.order = 'YXZ'; // tilts in the monster's own frame, after its facing
  group.rotation.x = 0;
  group.rotation.z = 0;
  group.scale.setScalar(1);
  if (death > 0) applyDeath(group, death, style, time, seed, half);
  else if (flash > 0) applyHit(group, flash);
}

/** The flinch: tips back away from the blow, squashes and hops a little, then springs back. */
function applyHit(group: THREE.Object3D, high: number): void {
  const flash = Math.min(1, high);
  const k = Math.sin(flash * Math.PI * 0.5) * (1 + (high - flash) * 2);
  group.rotation.x = -0.3 * k;
  group.position.y += 0.12 * Math.sin(flash * Math.PI);
  const squash = 0.14 * k;
  group.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
}

function applyDeath(group: THREE.Object3D, death: number, style: DeathStyle, time: number, seed: number, half: number): void {
  const t = clamp01(death);
  const side = seed % 2 < 1 ? 1 : -1;
  // A puddle dries up over the last quarter.
  const vanish = 1 - easeIn(clamp01((t - 0.75) / 0.25));
  switch (style) {
    case 'topple': {
      // Stagger, buckle, keel over, and settle with a small bounce.
      const rear = Math.sin(clamp01(t / 0.16) * Math.PI);
      const fall = easeIn(clamp01((t - 0.1) / 0.3));
      const settle = t > 0.4 && t < 0.56 ? Math.sin(((t - 0.4) / 0.16) * Math.PI) * 0.09 : 0;
      group.rotation.x = -0.2 * rear;
      group.rotation.z = side * (fall * 1.5 - settle);
      group.position.y += rear * 0.12 + Math.sin(fall * 1.5) * half;
      break;
    }
    case 'flip': {
      const over = easeOut(clamp01(t / 0.34));
      const rock = t > 0.34 ? Math.sin((t - 0.34) * 34) * 0.22 * (1 - clamp01((t - 0.34) / 0.3)) : 0;
      group.rotation.z = side * (over * Math.PI + rock);
      group.position.y += Math.sin(over * Math.PI) * 0.9 + over * half;
      break;
    }
    case 'slump': {
      const down = easeOut(clamp01(t / 0.4));
      group.scale.set(1 + down * 0.12, 1 - down * 0.25, 1 + down * 0.12);
      break;
    }
    case 'timber': {
      const shake = t < 0.2 ? Math.sin(time * 40) * 0.03 : 0;
      const fall = easeIn(clamp01((t - 0.14) / 0.34));
      const bounce = t > 0.48 && t < 0.62 ? Math.sin(((t - 0.48) / 0.14) * Math.PI) * 0.1 : 0;
      group.rotation.x = -(fall * 1.5 - bounce);
      group.rotation.z = shake;
      group.position.y += Math.sin(fall * 1.5) * half;
      break;
    }
    case 'wilt': {
      const down = easeOut(clamp01(t / 0.5));
      group.rotation.z = side * down * 0.25;
      group.scale.set(1 + down * 0.1, 1 - down * 0.45, 1 + down * 0.1);
      break;
    }
    case 'float': {
      group.position.y += easeOut(t) * 2.2;
      group.rotation.y += t * 3;
      group.scale.setScalar(Math.max(0.001, (1 + t * 0.35) * (1 - easeIn(clamp01((t - 0.4) / 0.6)))));
      break;
    }
    case 'splat': {
      const flat = easeOut(clamp01(t / 0.45));
      group.scale.set(Math.max(0.001, (1 + flat * 0.7) * vanish), Math.max(0.02, 1 - flat * 0.88), Math.max(0.001, (1 + flat * 0.7) * vanish));
      break;
    }
    case 'crumble': {
      // Shudder in place, then fall in on itself.
      const shake = t < 0.45 ? (1 - t / 0.45) * 0.08 : 0;
      group.position.x += Math.sin(time * 60 + seed) * shake;
      group.position.z += Math.cos(time * 53 + seed) * shake;
      const down = easeIn(clamp01((t - 0.35) / 0.65));
      group.position.y -= down * 0.6;
      group.rotation.z = side * down * 0.35;
      group.scale.set(Math.max(0.001, 1 - down * 0.5), Math.max(0.001, 1 - down), Math.max(0.001, 1 - down * 0.5));
      break;
    }
    case 'burrow': {
      group.position.y -= easeIn(t) * 3;
      group.rotation.x = 0.3 * t;
      group.scale.setScalar(Math.max(0.001, 1 - easeIn(clamp01((t - 0.6) / 0.4))));
      break;
    }
  }
}
