import { DOOR_TIMES, standOff } from '../../player/doors';
import { annexAt, DOOR_REACH } from '../../world/annexes';
import type { DoorPlan } from '../../world/annexDoors';
import type { Game } from '../Game';

/** So long until he has stepped up to the door (s). */
const STEP = 0.3;
/** No awake foe may be this near (m, from its edge) when he starts. */
const CLEAR = 2.5;

/** The hero at a door: F opens it, and nothing can hit him while he does. */
export class Doorway {
  private readonly g: Game;
  private at: { plan: DoorPlan; t: number; from: { x: number; z: number }; to: { x: number; z: number } } | null = null;
  private heldBefore = false;
  /** What F would do. */
  prompt: string | null = null;

  constructor(g: Game) {
    this.g = g;
  }

  reset(): void {
    this.at = null;
    this.prompt = null;
  }

  /** How far along the open door is, for its picture. */
  get opening(): { kind: DoorPlan['kind']; k: number } | null {
    const { at } = this;
    return at && { kind: at.plan.kind, k: Math.min(1, Math.max(0, at.t - STEP) / DOOR_TIMES[at.plan.kind].open.time) };
  }

  /** One step. `shut`: doors that can't be opened yet. Returns the door he goes through now. */
  step(dt: number, plans: readonly DoorPlan[], shut: (p: DoorPlan) => boolean): DoorPlan | null {
    const { player, interactHeld } = this.g;
    const pressed = interactHeld && !this.heldBefore;
    this.heldBefore = interactHeld;
    if (this.at) return this.open(dt, this.at);
    this.prompt = null;
    const p = player.position;
    const here = annexAt(this.g.level, p.x, p.z);
    const plan = player.busy ? undefined : plans.find((d) => (here ? d.inside && d.annex === here : !d.inside) && !shut(d) && Math.hypot(p.x - (here ? d.door.in : d.door.out).x, p.z - (here ? d.door.in : d.door.out).z) < DOOR_REACH + 0.35);
    if (!plan) return null;
    this.prompt = here ? 'Open the door and go out' : 'Open the door';
    if (!pressed) return null;
    if (this.g.enemies.all.some((e) => e.alive && !e.hidden && !e.inert && !e.harmless && !this.g.enemies.isAsleep(e) && Math.hypot(e.x - p.x, e.z - p.z) < CLEAR + e.radius)) {
      this.g.hud.toast('Not now: a monster is too close!', 0xffa060);
      return null;
    }
    // (A bear or a giant has no hand for it: he just goes through.)
    if (!player.canClimb()) return plan;
    const off = standOff(plan.kind, player.build);
    this.at = { plan, t: 0, from: { x: p.x, z: p.z }, to: { x: plan.x - Math.sin(plan.yaw) * off, z: plan.z - Math.cos(plan.yaw) * off } };
    this.prompt = null;
    this.open(0, this.at);
    return null;
  }

  private open(dt: number, at: NonNullable<Doorway['at']>): DoorPlan | null {
    const { player } = this.g;
    const { time, free } = DOOR_TIMES[at.plan.kind].open;
    const was = at.t;
    at.t += dt;
    const k = Math.min(1, at.t / STEP);
    const s = k * k * (3 - 2 * k);
    player.rope = {
      x: at.from.x + (at.to.x - at.from.x) * s, y: 0, z: at.from.z + (at.to.z - at.from.z) * s,
      yaw: at.plan.yaw, hold: at.t > STEP ? 1 : 0, reach: this.opening!.k, on: at.plan.kind, over: false,
    };
    const goes = STEP + free * time;
    return was < goes && at.t >= goes ? at.plan : null;
  }
}
