import * as THREE from 'three';
import { Dungeon } from './dungeon';
import type { Level } from './levelgen';
import type { RoomDef } from './rooms';

/**
 * The next level, made ready while the party rests in an outpost: laid out, built and its materials
 * sent to the graphics card, a step at a time, so that walking into it takes a moment and not a stop.
 */
export class Ahead {
  readonly level: Level;
  private readonly room: RoomDef;
  private readonly shadows: number;
  private dungeon: Dungeon | null = null;
  private wait = 1.2; // (let the gate fall and the party look round first)

  constructor(room: RoomDef, level: Level, shadows: number) {
    this.room = room;
    this.level = level;
    this.shadows = shadows;
  }

  /** Does what's left to do, now and then; `now`: where the party still is. */
  step(dt: number, now: Dungeon, renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    if (this.dungeon || (this.wait -= dt) > 0) return;
    this.dungeon = new Dungeon(scene, this.room, this.level, this.shadows);
    now.leave(scene);
    renderer.compileAsync(scene, camera).catch(() => {});
    this.dungeon.leave(scene);
    now.enter(scene);
  }

  /** The party walks in. */
  take(scene: THREE.Scene): Dungeon {
    const d = this.dungeon ?? new Dungeon(scene, this.room, this.level, this.shadows);
    this.dungeon = null;
    d.enter(scene);
    return d;
  }

  /** Not needed after all. */
  drop(scene: THREE.Scene): void {
    this.dungeon?.dispose(scene);
    this.dungeon = null;
  }
}
