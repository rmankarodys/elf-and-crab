import { overLog } from '../world/logs';
import { fallen } from '../world/bridge';
import { CLINGS } from '../world/rope';
import { sleepHidden } from '../util/matrices';
import * as THREE from 'three';
import { angleDelta, sidewaysHeading } from '../player/crab';
import type { FamiliarBody } from '../player/beasts';
import { aloft, JUMP, raised, stepsOff } from '../world/storey';
import { clampToArena, keepSide, outOfReach, pushOutOfCircles, walkMap, type Circle, type Point } from './combat';
import type { Enemy } from './enemies';
import type { FamiliarCommand } from '../net/protocol';
import { downRoll } from './famBadge';
import { FamiliarLife } from './famlife';
import { FAMILIARS, POUNCE_WIDTH, SPELLS, SpellCooldowns, distanceToSegment, pounceLanding, type FamiliarKind, type SpellId } from './familiars';

const BITE_REACH = 1.0; // gap between body edges
const TURN_RATE = 10;
/** Joystick pushes shorter than this only turn the creature (sent by the tablet inside its dead zone). */
const TURN_ONLY = 0.05;
const LEAP_HEIGHT = 1.3;
/** A little one left alone this long (s) goes after the hero: setting off past `far`, stopping within `near` (m). */
const FOLLOW = { after: 0.8, far: 4, near: 2.2, speed: 9, lost: 26, stuck: 3 };

/** What a little one needs to look after itself. */
export interface Minder {
  hero: Point;
  /** The foe its spells go for, if one is near. */
  foe: Point | null;
  /** Stay put (it's solving a riddle). */
  hold: boolean;
  /** Is it clear straight to the hero? */
  clear(from: Point): boolean;
  /** The next step round the walls to the hero. */
  way(from: Point, radius: number): Point | null;
}

export interface CompanionResult {
  /** Enemy bitten / pinched this step, and how hard. */
  bitten: Enemy | null;
  biteDamage: number;
  /** Spells that went off this step (cooldowns already started). */
  cast: SpellId[];
  /** Slimes struck by an in-progress pounce this step (each once per pounce). */
  pounceHits: Enemy[];
  /** True on the step a pounce lands. */
  landed: boolean;
}

/**
 * The familiar: a creature (crab, capybara, wolf, goldfish or iguana) a second player steers from a tablet.
 * It walks to wherever they tap, bites slimes in reach on its own, and casts its spells on
 * request (cooldowns enforced here, on the hero's machine, which runs the game). Only present
 * while a familiar is connected and has picked a creature.
 */
export class Companion {
  readonly position = new THREE.Vector3();
  readonly cooldowns = new SpellCooldowns();
  /** From the familiar's gear: cooldowns × this, speed × that. */
  cooldownScale = 1;
  /** From its cards: each of its two spells' cooldowns × this. */
  readonly spellScale = [1, 1];
  readonly life = new FamiliarLife();
  speedScale = 1;
  private readonly bodies: Record<FamiliarKind, FamiliarBody>;
  private readonly velocity = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private hasTarget = false;
  /** Joystick direction × strength (0..1), or zero when the stick is let go. */
  private readonly steer = { x: 0, z: 0 };
  /** A tiny joystick push: turn on the spot to face this yaw. */
  private faceTo: number | null = null;
  /** Last tapped spot (kept after arriving, used to aim a pounce). */
  private lastTap: { x: number; z: number } | null = null;
  private heading = 0;
  private biteCooldown = 0;
  private queued: SpellId[] = [];
  /** Seconds since it was last steered; whether it's on its way to the hero, and for how long out of sight. */
  private idle = 0;
  private following = false;
  private lost = 0;
  private clock = 0;
  private _kind: FamiliarKind | null = null;
  /** Seconds since it stepped off the bridge (null: it hasn't). */
  falling: number | null = null;
  /** On the hero's back: where it holds on. */
  ride: { x: number; y: number; z: number; yaw: number } | null = null;
  private leap: { from: THREE.Vector3; to: THREE.Vector3; t: number; hit: Set<Enemy>; drop?: number } | null = null;
  private _height = 0;

  constructor(bodies: Record<FamiliarKind, FamiliarBody>) {
    this.bodies = bodies;
    for (const b of Object.values(bodies)) {
      b.group.visible = false;
      sleepHidden(b.group);
    }
  }

  get present(): boolean {
    return this._kind !== null;
  }

  get kind(): FamiliarKind | null {
    return this._kind;
  }

  /** Here and on its feet. */
  get able(): boolean {
    return this.present && this.life.up;
  }

  /** A little one going after the hero by itself (nobody steers it). */
  get trots(): boolean {
    return this.little && this.following;
  }
  get little(): boolean {
    return this.life.mode === 'little';
  }

  /** Jumping (a pounce, or down from high ground). */
  get aloft(): boolean {
    return this.leap !== null;
  }

  /** Off the hero's back, and down beside him at (x, z). */
  hopOff(x: number, z: number): void {
    if (!this._kind || !this.ride) return;
    const { x: x0, y, z: z0 } = this.ride;
    this.appear(this._kind, x0, z0);
    this.leap = { from: new THREE.Vector3(x0, 0, z0), to: new THREE.Vector3(x, 0, z), t: 0, hit: new Set(), drop: y };
    this._height = y;
  }

  /** Turns at once to face a spot. */
  face(p: Point): void {
    this.heading = Math.atan2(p.x - this.position.x, p.z - this.position.z);
  }

  get speed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  get facing(): number {
    return this.heading;
  }

  /** Height above the floor (during a pounce). */
  get height(): number {
    return this._height;
  }

  get body(): FamiliarBody | null {
    return this._kind ? this.bodies[this._kind] : null;
  }

  /** Brings in (or swaps to) a creature at (x, z). */
  appear(kind: FamiliarKind, x: number, z: number): void {
    if (this.body) this.body.group.visible = false;
    this._kind = kind;
    this.falling = null;
    this.ride = null;
    this.position.set(x, 0, z);
    this.velocity.set(0, 0, 0);
    this.hasTarget = false;
    this.lastTap = null;
    this.steer.x = this.steer.z = 0;
    this.queued = [];
    this.leap = null;
    this._height = 0;
    this.following = false;
    this.lost = 0;
    const g = this.bodies[kind].group;
    g.visible = true;
    g.rotation.x = g.rotation.z = 0;
    g.position.copy(this.position);
  }

  disappear(): void {
    if (this.body) this.body.group.visible = false;
    this._kind = null;
    this.leap = null;
  }

  /** Reset between runs: clears cooldowns and orders, keeps the creature. */
  reset(x: number, z: number): void {
    this.cooldowns.clear();
    this.biteCooldown = 0;
    this.life.restore();
    if (this._kind) this.appear(this._kind, x, z);
  }

  /** Applies a move or spell command from the familiar's tablet (already validated as well-formed). */
  command(c: FamiliarCommand): void {
    if (!this._kind) return;
    if (c.type === 'steer' ? c.dx || c.dz : c.type === 'move') this.idle = 0;
    if (c.type === 'spell') {
      if (FAMILIARS[this._kind].spells.includes(c.id)) this.queued.push(c.id);
      return;
    }
    if (c.type === 'steer') {
      // Joystick: run that way (a pounce goes where it's heading). A tiny push only turns it.
      const len = Math.hypot(c.dx, c.dz);
      this.faceTo = len > 0 && len < TURN_ONLY ? Math.atan2(c.dx, c.dz) : null;
      this.steer.x = len < TURN_ONLY ? 0 : c.dx;
      this.steer.z = len < TURN_ONLY ? 0 : c.dz;
      this.hasTarget = false;
      this.lastTap = null;
      return;
    }
    if (c.type !== 'move') return;
    this.target.set(c.x, 0, c.z);
    clampToArena(this.target, FAMILIARS[this._kind].radius);
    this.hasTarget = true;
    this.lastTap = { x: this.target.x, z: this.target.z };
  }

  /** `minder`: a little one looks after itself (null: it's steered and aimed). */
  update(dt: number, slimes: readonly Enemy[], obstacles: readonly Circle[], minder: Minder | null = null): CompanionResult {
    const result: CompanionResult = { bitten: null, biteDamage: 0, cast: [], pounceHits: [], landed: false };
    const kind = this._kind;
    if (!kind) return result;
    const def = FAMILIARS[kind];
    const body = this.bodies[kind];
    this.cooldowns.tick(dt);
    this.biteCooldown = Math.max(0, this.biteCooldown - dt);
    this.clock += dt;
    if (this.ride) {
      const { x, y, z, yaw } = this.ride;
      this.position.set(x, 0, z);
      this._height = y;
      this.heading = yaw;
      this.queued = [];
      this.hasTarget = false;
      this.velocity.set(0, 0, 0);
      const g = body.group;
      g.position.set(x, y, z);
      g.rotation.set(CLINGS, yaw, 0, 'YXZ');
      body.update(dt, 0, false);
      return result;
    }
    if (!this.life.up) {
      this.lieDown(body, dt);
      return result;
    }
    body.group.rotation.z = 0;
    body.knockedOut = false;
    if (this.falling !== null) {
      this.falling += dt;
      this._height = -fallen(this.falling);
      this.queued = [];
      this.hasTarget = false;
      this.velocity.set(0, 0, 0);
      body.group.position.set(this.position.x, this._height, this.position.z);
      body.update(dt, 0, true);
      return result;
    }

    // Spells requested since last step.
    for (const id of this.queued) {
      if (this.leap) continue; // can't cast mid-air
      if (!this.cooldowns.tryCast(id, this.cooldownScale * this.spellScale[def.spells.indexOf(id)])) continue;
      result.cast.push(id);
      body.pinch();
      if (minder?.foe) {
        this.face(minder.foe);
        this.lastTap = { x: minder.foe.x, z: minder.foe.z };
      }
      if (id === 'pounce') this.startPounce();
    }
    this.queued = [];

    if (this.leap) {
      this.updateLeap(dt, slimes, def.radius, obstacles, result);
    } else {
      const trot = minder ? this.follow(dt, minder, def.radius) : false;
      this.walk(dt, (trot ? Math.max(def.speed, FOLLOW.speed) : def.speed) * this.speedScale, def.radius, obstacles);
    }

    // Bite whatever's within reach, even on the move (not mid-leap).
    let prey: Enemy | null = null;
    if (!this.leap) {
      let best = BITE_REACH;
      for (const s of slimes) {
        if (!s.alive || s.hidden || outOfReach(s, this.position)) continue;
        const gap = Math.hypot(s.x - this.position.x, s.z - this.position.z) - s.radius - def.radius;
        if (gap < best) {
          best = gap;
          prey = s;
        }
      }
      if (prey && this.biteCooldown === 0) {
        this.biteCooldown = def.biteCooldown;
        body.pinch();
        result.bitten = prey;
        result.biteDamage = def.biteDamage;
      }
    }

    // Facing: crabs scuttle sideways; others face where they're going; all face prey when fighting.
    const speed = this.speed;
    const step = TURN_RATE * dt;
    if (this.leap) {
      this.heading = Math.atan2(this.leap.to.x - this.leap.from.x, this.leap.to.z - this.leap.from.z);
    } else if (speed > 0.4) {
      if (def.gait === 'sideways') this.heading = sidewaysHeading(this.heading, this.velocity.x, this.velocity.z, step);
      else this.heading += clamp(angleDelta(this.heading, Math.atan2(this.velocity.x, this.velocity.z)), -step, step);
    } else if (this.faceTo !== null) {
      if (def.gait === 'sideways') this.heading = sidewaysHeading(this.heading, Math.sin(this.faceTo), Math.cos(this.faceTo), step);
      else this.heading += clamp(angleDelta(this.heading, this.faceTo), -step, step);
    } else if (prey) {
      this.heading += clamp(angleDelta(this.heading, Math.atan2(prey.x - this.position.x, prey.z - this.position.z)), -step, step);
    }

    const g = body.group;
    g.position.set(this.position.x, this._height, this.position.z);
    g.rotation.y = this.heading;
    body.update(dt, this.leap ? 0 : speed, this.leap !== null);
    return result;
  }

  /** Out of health: no moving, no biting, no spells. */
  private lieDown(body: FamiliarBody, dt: number): void {
    this.queued = [];
    this.leap = null;
    this._height = 0;
    this.velocity.set(0, 0, 0);
    this.hasTarget = false;
    const g = body.group;
    const roll = downRoll(this.little, this.clock);
    g.position.set(this.position.x, 0, this.position.z);
    g.rotation.y = this.heading;
    g.rotation.z = roll;
    body.knockedOut = true;
    body.update(dt, 0, false);
  }

  /** Let go of, a little one trots after the hero, round the walls (true while it does). */
  private follow(dt: number, m: Minder, radius: number): boolean {
    this.idle += dt;
    const p = this.position;
    const d = Math.hypot(m.hero.x - p.x, m.hero.z - p.z);
    if (this.steer.x || this.steer.z || this.idle < FOLLOW.after || m.hold) {
      this.following = false;
      this.lost = 0;
      return false;
    }
    if (d > FOLLOW.far) this.following = true;
    if (d < FOLLOW.near) this.following = false;
    if (!this.following) {
      this.hasTarget = false;
      return false;
    }
    const clear = m.clear(p);
    this.lost = clear ? 0 : this.lost + dt;
    if (d > FOLLOW.lost || this.lost > FOLLOW.stuck) {
      this.appear(this._kind!, m.hero.x + 1.6, m.hero.z + 1.4);
      return false;
    }
    const to = clear ? m.hero : (m.way(p, radius) ?? m.hero);
    // (A step round a corner is only passed through: aim beyond it, so it doesn't slow down there.)
    const len = Math.hypot(to.x - p.x, to.z - p.z) || 1;
    const k = clear ? 1 : Math.max(1, 3 / len);
    this.target.set(p.x + (to.x - p.x) * k, 0, p.z + (to.z - p.z) * k);
    this.hasTarget = true;
    return true;
  }

  private walk(dt: number, maxSpeed: number, radius: number, obstacles: readonly Circle[]): void {
    let wantX = 0;
    let wantZ = 0;
    if (this.steer.x || this.steer.z) {
      wantX = this.steer.x * maxSpeed;
      wantZ = this.steer.z * maxSpeed;
    } else if (this.hasTarget) {
      const dx = this.target.x - this.position.x;
      const dz = this.target.z - this.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.15) this.hasTarget = false;
      else {
        const speed = Math.min(maxSpeed, dist * 4);
        wantX = (dx / dist) * speed;
        wantZ = (dz / dist) * speed;
      }
    }
    const blend = 1 - Math.exp(-12 * dt);
    this.velocity.x += (wantX - this.velocity.x) * blend;
    this.velocity.z += (wantZ - this.velocity.z) * blend;
    const fromX = this.position.x;
    const fromZ = this.position.z;
    this.position.addScaledVector(this.velocity, dt);
    // (Over fallen trees it scrambles.)
    this._height = 0;
    for (const o of obstacles) if (o.log) this._height = Math.max(this._height, overLog(o, this.position));
    pushOutOfCircles(this.position, radius, obstacles.filter((o) => !o.log));
    clampToArena(this.position, radius);
    keepSide(this.position, { x: fromX, z: fromZ });
    const { storey } = walkMap();
    const off = stepsOff(storey, this.position, wantX, wantZ, radius);
    if (off) {
      const { x, z } = this.position;
      this.leap = { from: this.position.clone(), to: new THREE.Vector3(x + off.x * JUMP.far, 0, z + off.z * JUMP.far), t: 0, hit: new Set(), drop: raised(storey, x, z) };
      return;
    }
    // Velocity is what actually happened: sliding along a wall it faces along the wall, not into it.
    if (dt > 0) this.velocity.set((this.position.x - fromX) / dt, 0, (this.position.z - fromZ) / dt);
  }

  private startPounce(): void {
    const land = pounceLanding(this.position, this.lastTap, this.heading);
    this.leap = { from: this.position.clone(), to: new THREE.Vector3(land.x, 0, land.z), t: 0, hit: new Set() };
    this.hasTarget = false;
    this.steer.x = this.steer.z = 0; // the leap takes over; steer again after landing
    this.velocity.set(0, 0, 0);
  }

  private updateLeap(dt: number, slimes: readonly Enemy[], radius: number, obstacles: readonly Circle[], result: CompanionResult): void {
    const leap = this.leap!;
    if (leap.drop) {
      leap.t = Math.min(1, leap.t + dt / JUMP.time);
      this.position.lerpVectors(leap.from, leap.to, leap.t);
      this._height = aloft(walkMap().storey, leap.t, leap.drop, 0, JUMP.arc, this.position.x, this.position.z);
      if (leap.t < 1) return;
      this.leap = null;
      pushOutOfCircles(this.position, radius, obstacles);
      clampToArena(this.position, radius);
      return;
    }
    const prev = { x: this.position.x, z: this.position.z };
    leap.t = Math.min(1, leap.t + dt / SPELLS.pounce.duration);
    this.position.lerpVectors(leap.from, leap.to, leap.t);
    clampToArena(this.position, radius);
    keepSide(this.position, prev);
    this._height = Math.sin(leap.t * Math.PI) * LEAP_HEIGHT;
    // Everything along this step's stretch of the path gets hit once.
    for (const s of slimes) {
      if (!s.alive || s.hidden || leap.hit.has(s) || outOfReach(s, this.position)) continue;
      if (distanceToSegment(s, prev, this.position) <= s.radius + radius + POUNCE_WIDTH) {
        leap.hit.add(s);
        result.pounceHits.push(s);
      }
    }
    if (leap.t >= 1) {
      this.leap = null;
      this._height = 0;
      pushOutOfCircles(this.position, radius, obstacles);
      result.landed = true;
    }
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
