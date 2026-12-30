import * as THREE from 'three';
import { Dungeon } from './dungeon';
import type { Level } from './levelgen';
import type { RoomDef } from './rooms';

/** How long the building goes on at a time (ms). */
const PIECE = 10;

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
    void this.build(now, renderer, scene, camera);
  }

  /** Builds it, out of sight; done once the graphics card has its materials. */
  async build(now: Dungeon, renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): Promise<void> {
    if (this.dungeon) return;
    const next = (this.dungeon = new Dungeon(scene, this.room, this.level, this.shadows, true));
    next.leave(scene);
    now.enter(scene);
    // A piece now, a piece in the next moment, with the party's own place put back in between.
    for (let more = true; more; ) {
      await new Promise((done) => setTimeout(done, 8));
      if (this.dungeon !== next) return; // (taken, or not needed after all)
      next.enter(scene);
      for (const from = performance.now(); more && performance.now() - from < PIECE; ) more = next.buildOn();
      if (more) next.leave(scene);
      else now.leave(scene);
      if (more) now.enter(scene);
    }
    const sent = renderer.compileAsync(scene, camera).catch(() => {});
    next.leave(scene);
    now.enter(scene);
    await sent;
  }

  /** The party walks in. */
  take(scene: THREE.Scene): Dungeon {
    const d = this.dungeon ?? new Dungeon(scene, this.room, this.level, this.shadows);
    this.dungeon = null;
    d.enter(scene);
    while (d.buildOn()); // (what's left of it, if they were quick)
    return d;
  }

  /** Not needed after all. */
  drop(scene: THREE.Scene): void {
    this.dungeon?.dispose(scene);
    this.dungeon = null;
  }
}
