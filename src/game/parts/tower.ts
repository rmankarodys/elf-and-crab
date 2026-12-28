import * as THREE from 'three';
import { downLadder, upLadder } from '../../player/climb';
import { TOWER, type Annex } from '../../world/annexes';
import type { Game } from '../Game';
import { DOOR_FADE } from './shared';

/** This close to the foot of the ladder (m) he can take hold of it. */
const REACH = 1.6;
/** So long until he has stepped up to it (s). */
const STEP = 0.3;

/** The Old Mill's tower: up the ladder inside, and a look out of its window over the real forest. */
export class Tower {
  private readonly g: Game;
  private state: 'below' | 'up' | 'top' | 'down' = 'below';
  private t = 0;
  private from = { x: 0, z: 0 };
  private heldBefore = false;

  constructor(g: Game) {
    this.g = g;
  }

  /** A new level, or he's gone from here by some other way. */
  reset(): void {
    this.state = 'below';
    if (this.g.lookout) this.look(null);
  }

  /** This step in the mill (`free`: nobody's left in there to mind). Returns what F would do, and whether he looks out. */
  step(dt: number, annex: Annex, inside: boolean, free: boolean): { prompt: string | null; out: boolean } {
    const { player, interactHeld } = this.g;
    const pressed = interactHeld && !this.heldBefore;
    this.heldBefore = interactHeld;
    const foot = annex.window!;
    const p = player.position;
    if (this.state !== 'below' && (!inside || !player.rope || this.g.health <= 0)) {
      if (player.rope) player.letGo(foot.x, foot.z);
      this.reset();
    }
    if (this.state === 'below') {
      const near = inside && free && !player.dashing && Math.hypot(p.x - foot.x, p.z - foot.z) < REACH;
      if (!near || !pressed) return { prompt: near ? 'Climb the ladder' : null, out: false };
      this.state = 'up';
      this.t = 0;
      this.from = { x: p.x, z: p.z };
    }
    this.t += dt;
    if (this.state === 'top') {
      const looking = this.t >= DOOR_FADE + 0.4;
      if (!this.g.lookout && looking) {
        this.look(annex);
        this.g.hud.fade.set(false);
      } else if (!looking && this.t > 0.4) this.g.hud.fade.set(true);
      if (this.g.lookout && pressed) {
        this.state = 'down';
        this.t = -DOOR_FADE;
        this.g.hud.fade.set(true);
      }
      return { prompt: this.g.lookout && this.state === 'top' ? 'Climb down' : null, out: !!this.g.lookout };
    }
    if (this.state === 'down' && this.g.lookout && this.t >= 0) {
      this.look(null);
      this.g.hud.fade.set(false);
    }
    const up = this.state === 'up';
    const at = up ? upLadder(TOWER.high, Math.max(0, this.t - STEP)) : downLadder(TOWER.high, Math.max(0, this.t));
    const k = up ? Math.min(1, this.t / STEP) : 1;
    // (The ladder stands to the north.)
    player.rope = {
      x: this.from.x + (foot.x - this.from.x) * k, y: at.up, z: this.from.z + (foot.z - this.from.z) * k - at.ahead,
      yaw: Math.PI, hold: at.hold, reach: at.up, on: 'ladder', high: TOWER.high, over: false,
    };
    if (up && this.t - STEP >= at.time) {
      this.state = 'top';
      this.t = 0;
    } else if (!up && this.t >= at.time) {
      player.letGo(foot.x, foot.z);
      this.state = 'below';
    }
    return { prompt: null, out: false };
  }

  /** From the tower out in the forest, or (null) back inside. */
  private look(annex: Annex | null): void {
    const { g } = this;
    if (annex) {
      const door = annex.doors[0].out;
      g.lookout = new THREE.Vector3(door.x + TOWER.fromDoor.x, 0, door.z + TOWER.fromDoor.z);
      g.player.yaw = Math.PI; // (over the brook, the way the party came)
      g.player.pitch = 0.45;
      g.minimap?.setRows(0, g.level.map.row(g.level.annexes![0].box.z0));
    } else {
      g.lookout = null;
      g.player.yaw = 0.4;
    }
    g.dungeon.update(g.time, 0, g.lookout ?? g.player.position);
    if (!annex) g.quests.showWhere();
  }
}
