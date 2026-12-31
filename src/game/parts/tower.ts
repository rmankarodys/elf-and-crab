import * as THREE from 'three';
import { downLadder, upLadder } from '../../player/climb';
import { TOWER, type Annex, type Spot } from '../../world/annexes';
import { WATCH } from '../../world/watch';
import type { Game } from '../Game';
import { DOOR_FADE } from './shared';

/** This close to the foot of the ladder (m) he can take hold of it. */
const REACH = 1.6;
/** So long until he has stepped up to it (s). */
const STEP = 0.3;
/** The view is clear so long after he gets to the top (s): the dark has gone by then, and what's said about it can be read. */
const CLEAR = DOOR_FADE + 0.4 + 0.5;

/** A tower to climb and look out of. The ladder stands to the north of its foot. */
export interface Lookout {
  foot: Spot;
  high: number;
  /** Where it's seen from up there: its middle, how high the eyes are, and how far one can lean out to a side (m). */
  at: Spot;
  eye: number;
  lean: number;
  /** Which way he looks first. */
  yaw: number;
}

/** The Old Mill's tower: the ladder is in the mill, its window out in the forest. */
export function millTower(annex: Annex): Lookout {
  const door = annex.doors[0].out;
  // (First over the brook, the way the party came.)
  return { foot: annex.window!, high: TOWER.high, at: { x: door.x + TOWER.fromDoor.x, z: door.z + TOWER.fromDoor.z }, eye: TOWER.window + 0.1, lean: TOWER.lean, yaw: Math.PI };
}

/** The orcs' watchtower: up its ladder onto its deck. First to the keep in the north. */
export function orcTower(watch: Spot): Lookout {
  return { foot: { x: watch.x, z: watch.z + WATCH.foot }, high: WATCH.high, at: watch, eye: WATCH.eye, lean: WATCH.lean, yaw: 0 };
}

/** Up a tower's ladder, and a look out of it over the real level. */
export class Tower {
  private readonly g: Game;
  private state: 'below' | 'up' | 'top' | 'down' = 'below';
  private t = 0;
  private from = { x: 0, z: 0 };
  private heldBefore = false;
  private seen = false;

  constructor(g: Game) {
    this.g = g;
  }

  /** A new level, or he's gone from here by some other way. */
  reset(): void {
    this.state = 'below';
    if (this.g.lookout) this.look(null);
  }

  /** This step (`here`: he's where the ladder is; `free`: nobody's there to mind). Returns what F would do, whether he looks out, and whether he's only just begun to. */
  step(dt: number, tower: Lookout, here: boolean, free: boolean): { prompt: string | null; out: boolean; first: boolean } {
    const { player, interactHeld } = this.g;
    const pressed = interactHeld && !this.heldBefore;
    this.heldBefore = interactHeld;
    const { foot, high } = tower;
    const p = player.position;
    if (this.state !== 'below' && (!here || !player.rope || this.g.health <= 0)) {
      if (player.rope) player.letGo(foot.x, foot.z);
      this.reset();
      this.g.hud.fade.set(false);
    }
    if (this.state === 'below') {
      const near = here && free && !player.dashing && Math.hypot(p.x - foot.x, p.z - foot.z) < REACH;
      if (!near || !pressed) return { prompt: near ? 'Climb the ladder' : null, out: false, first: false };
      this.state = 'up';
      this.seen = false;
      this.t = 0;
      this.from = { x: p.x, z: p.z };
    }
    this.t += dt;
    if (this.state === 'top') {
      const looking = this.t >= DOOR_FADE + 0.4;
      if (!this.g.lookout && looking) {
        this.look(tower);
        this.g.hud.fade.set(false);
      } else if (!looking && this.t > 0.4) this.g.hud.fade.set(true);
      const out = !!this.g.lookout && this.t >= CLEAR;
      const first = out && !this.seen;
      this.seen ||= out;
      if (out && !first && pressed) {
        this.state = 'down';
        this.t = -DOOR_FADE;
        this.g.hud.fade.set(true);
      }
      return { prompt: out && this.state === 'top' ? 'Climb down' : null, out, first };
    }
    if (this.state === 'down' && this.g.lookout && this.t >= 0) {
      this.look(null);
      this.g.hud.fade.set(false);
    }
    const up = this.state === 'up';
    const at = up ? upLadder(high, Math.max(0, this.t - STEP)) : downLadder(high, Math.max(0, this.t));
    const k = up ? Math.min(1, this.t / STEP) : 1;
    player.rope = {
      x: this.from.x + (foot.x - this.from.x) * k, y: at.up, z: this.from.z + (foot.z - this.from.z) * k - at.ahead,
      yaw: Math.PI, hold: at.hold, reach: at.up, on: 'ladder', high, over: false,
    };
    if (up && this.t - STEP >= at.time) {
      this.state = 'top';
      this.t = 0;
    } else if (!up && this.t >= at.time) {
      player.letGo(foot.x, foot.z);
      this.state = 'below';
    }
    return { prompt: null, out: false, first: false };
  }

  /** Out of the tower, or (null) back on the ladder. */
  private look(tower: Lookout | null): void {
    const { g } = this;
    g.elf.group.visible = !tower; // (seen through his own eyes)
    if (tower) {
      g.lookout = new THREE.Vector3(tower.at.x, 0, tower.at.z);
      g.lookEye = tower.eye;
      g.lookLean = tower.lean;
      g.player.yaw = tower.yaw;
      g.player.pitch = 0.45;
    } else {
      g.lookout = null;
      g.player.yaw = 0.4;
    }
    g.dungeon.update(g.time, 0, g.lookout ?? g.player.position);
    g.quests.showWhere();
  }
}
