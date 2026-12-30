import * as THREE from 'three';
import { deathShare, FLASH_FADE, HEAVY_FLASH } from './reactions';
import { foeHaste, scaledHp } from './difficulty';
import { clampToArena, pushOutOfCircles, walkMap, type Circle } from './combat';
import { steerMove } from './steer';
import { BeastVisual, CLIMBING, MOVE, type BeastPose } from './beastVisual';
import type { BeastKind, Enemy, EnemyTuple, Spit, Strike, Summon, Telegraph } from './enemies';
import { ENEMY_KIND_LIST } from './enemyKinds';
import { q } from '../net/snapshot';
import { RESISTS } from './resists';
import type { DamageType } from './spells';
import type { Climbing } from './climbers';

/**
 * The forest beasts (all melee), by strength tier. HP and damage are on the hero's 100 HP scale.
 * `touch`: damage on contact. Special attacks have their own numbers below.
 */
export interface BeastDef {
  name: string;
  tier: 'weak' | 'normal' | 'tough' | 'elite' | 'mini-boss';
  hp: number;
  speed: number;
  radius: number;
  touch: number;
  /** How far hits push it back (lower = heavier). */
  push: number;
  score: number;
  color: number;
  /** Chance to drop a power-up when killed. */
  drop: number;
}

export const BEASTS: Record<BeastKind, BeastDef> = {
  beetle: { name: 'Armored Beetle', tier: 'weak', hp: 10, speed: 5.3, radius: 0.6, touch: 8, push: 9, score: 8, color: 0x1f6a6e, drop: 0.03 },
  snake: { name: 'Venomous Snake', tier: 'normal', hp: 30, speed: 3.5, radius: 0.7, touch: 10, push: 7, score: 15, color: 0x2f8f3a, drop: 0.06 },
  direwolf: { name: 'Dire Wolf', tier: 'tough', hp: 50, speed: 7.5, radius: 0.8, touch: 15, push: 5, score: 30, color: 0x3a4250, drop: 0.12 },
  boar: { name: 'Thorn Boar', tier: 'elite', hp: 90, speed: 4.2, radius: 1.0, touch: 15, push: 2.5, score: 60, color: 0x7a4a26, drop: 0.25 },
  beetlequeen: { name: 'The Beetle Queen', tier: 'mini-boss', hp: 260, speed: 3.6, radius: 1.5, touch: 14, push: 1, score: 180, color: 0xb8862a, drop: 0 },
  bear: { name: 'The Crystal Bear', tier: 'mini-boss', hp: 450, speed: 5.2, radius: 1.7, touch: 22, push: 0.8, score: 300, color: 0x6b4226, drop: 0 },
};

// Beetle: a strong push (this many metres) turns it on its back: no armour there, and blows hurt more.
export const BEETLE = { push: 2, seconds: 3, hurt: 2 };
// Snake: coils, then lunges; its bite is poisonous.
export const SNAKE = { range: 3.4, coil: 0.45, lungeTime: 0.18, lungeDistance: 3.2, damage: 12, cooldown: 1.8, poison: { seconds: 4, dps: 2 } };
// Dire wolf: leaps at the hero to bite, springs back a step or two, and prowls there, eyes on them, before coming again. With others of its pack
// about it stops to howl, and they all run faster.
export const DIREWOLF = {
  retreat: 1.1, spring: 0.32, springSpeed: 6, prowlSpeed: 2.4,
  leapMin: 3.4, leapMax: 6.5, leapWindup: 0.4, leapTime: 0.34, leapSpeed: 15, leapHeight: 1, leapReach: 1.1, leapEvery: 3.4,
  howl: 0.9, howlEvery: 11, howlFirst: 0.2, howlRadius: 14, haste: 1.35, hasteSeconds: 4.5,
};
// Thorn boar: paws the ground, then charges in a straight line; dazed if it hits something, which
// also breaks its thorns. Until then they prick whoever hits it up close.
export const BOAR = { minRange: 5, maxRange: 16, paw: 0.8, chargeSpeed: 15, chargeTime: 1.1, chargeDamage: 30, chargeKnock: 22, daze: 1.2, cooldown: 3.5, prick: 4 };
// Crystal bear: swipes up close; ground-pounds every few seconds, flinging a ring of crystal shards;
// charges from afar (dazed if it hits a tree or wall). At half health it roars in beetles and enrages:
// faster, pounding and charging more often, a second wave of shards after each pound, and a second
// charge straight after the first. The crystals on its back are armour: blows wear them down (they take
// `crystals` of its health), and once they're broken it feels everything in full.
export const BEAR = {
  swipeRange: 3.2, swipeWindup: 0.4, swipeRadius: 2.8, swipeDamage: 28,
  poundEvery: 6, poundWindup: 0.9, poundRadius: 4.5, poundDamage: 25, shards: 12, shardSpeed: 1.5,
  chargeMin: 6, chargeMax: 18, chargeWindup: 0.6, chargeSpeed: 20, chargeTime: 1.1, chargeDamage: 26, chargeKnock: 24, chargeDaze: 1.6, chargeEvery: 8.5, chargeFirst: 4,
  roar: 0.8, roarBeetles: 6, crystals: 0.3, broken: 1.5,
  /** After the roar: speed ×, and pound / charge timers ×. */
  enragedSpeed: 1.2, enragedCooldown: 0.75,
};

// Beetle queen: a heavy bite up close, and a charge with her horn down (dazed if she hits a wall). At
// half health she shrieks, and is quicker from then on. Her eggs hatch at her call (Game: the oak's quest).
export const QUEEN = {
  biteRange: 3, biteWindup: 0.55, biteRadius: 2.2, biteDamage: 16, biteEvery: 1.6,
  chargeMin: 5, chargeMax: 15, chargeWindup: 0.85, chargeSpeed: 13, chargeTime: 0.95, chargeDamage: 22, chargeKnock: 20, chargeDaze: 1.8, chargeEvery: 7, chargeFirst: 3,
  shriek: 0.8, enragedSpeed: 1.25,
};

let nextBeastId = 100000; // separate from other enemy ids

type Mode = 'chase' | 'windup' | 'attack' | 'recover' | 'retreat' | 'dazed';

/** A forest beast. Melee: chases the hero, with a special move depending on its kind. */
export class Beast implements Enemy {
  readonly id = nextBeastId++;
  readonly kind: BeastKind;
  readonly def: BeastDef;
  readonly radius: number;
  readonly score: number;
  readonly color: THREE.Color;
  readonly maxHp: number;
  readonly visual: BeastVisual;
  hp: number;
  dying = false;
  removed = false;
  slow = 1;
  /** Drenched (the goldfish's Water Jet): slowed to `soakFactor` for a while. */
  private soakTimer = 0;
  private soakFactor = 1;
  telegraph: Telegraph | null = null;
  strike: Strike | null = null;
  summon: Summon | null = null;
  private readonly pose: BeastPose;
  private readonly knock = new THREE.Vector2();
  private mode: Mode = 'chase';
  private timer = 0;
  private cooldown = 0;
  private poundTimer = BEAR.poundEvery;
  private chargeTimer = BEAR.chargeFirst;
  /** Fast asleep (Enemies): it doesn't stir, and hurts nobody. */
  private dozing = false;
  private bearMove: 'swipe' | 'pound' | 'charge' = 'swipe';
  /** The bear's or the queen's blow has just landed: it shows till it has recovered. */
  private struck = false;
  private wolfMove: 'leap' | 'howl' = 'leap';
  private howlTimer = DIREWOLF.howlFirst + Math.random() * 0.6; // (as they catch sight of the hero)
  /** Faster for this long, by this much. */
  private hurried = 0;
  private hurryBy = 1;
  /** Beetle: on its back for this long. */
  private flipped = 0;
  /** Boar: its thorns aren't broken yet. */
  thorny: boolean;
  /** Bear: what its crystals can still take. */
  private crystals = 0;
  private readonly allCrystals: number = 0;
  cry: { r: number; color: number } | null = null;
  private roared = false;
  get enraged(): boolean {
    return this.roared;
  }
  /** Enraged: the second charge of a pair is still to come; the second wave of shards, in this long. */
  private chargeAgain = false;
  /** The next charge is that second one (it may start close up). */
  private followUp = false;
  private secondWave = 0;
  /** Bolts to fire this step (the bear's crystal shards). */
  private spits: Spit[] = [];
  private lockDir = { x: 0, z: 1 };
  /** How fast it lunges or leaps, to come down right by its prey. */
  private lungeSpeed = 0;
  private flash = 0;
  private stunTimer = 0;
  stone = false;
  blind = false;
  private calmTimer = 0;
  /** Seconds left of running scared (part of being calmed). */
  private scared = 0;
  private deathTimer = 0;
  private time = 0;
  private wander = Math.random() * Math.PI * 2;
  private readonly side = Math.random() < 0.5 ? -1 : 1;

  constructor(kind: BeastKind, x: number, z: number) {
    this.kind = kind;
    this.def = BEASTS[kind];
    this.radius = this.def.radius;
    this.score = this.def.score;
    this.color = new THREE.Color(this.def.color);
    this.maxHp = this.hp = scaledHp(this.def.hp); // per difficulty
    this.visual = new BeastVisual(kind);
    if (kind === 'beetlequeen') this.chargeTimer = QUEEN.chargeFirst;
    if (kind === 'bear') this.crystals = this.allCrystals = this.maxHp * BEAR.crystals;
    this.thorny = kind === 'boar';
    this.pose = { x, z, yaw: 0, y: 0, speed: 0, act: 0, mode: 0, flash: 0, stun: 0, death: 0, calm: 0 };
    this.visual.apply(this.pose, 0, 0);
  }

  get group(): THREE.Group {
    return this.visual.group;
  }
  get x(): number {
    return this.pose.x;
  }
  get z(): number {
    return this.pose.z;
  }
  get alive(): boolean {
    return !this.dying;
  }
  get stunned(): boolean {
    return this.stunTimer > 0;
  }
  get calmed(): boolean {
    return this.calmTimer > 0;
  }
  get harmless(): boolean {
    if (this.kind === 'snake' && this.mode === 'attack') return true; // (its fangs do the hurting, not a bump on the way)
    return this.dozing || this.flipped > 0 || this.stunned || this.calmed || this.blind || this.mode === 'dazed' || this.mode === 'retreat';
  }
  private get charging(): boolean {
    return this.mode === 'attack' && (this.kind === 'boar' || (this.big && this.bearMove === 'charge'));
  }
  get touchDamage(): number {
    if (!this.charging) return this.def.touch;
    return this.kind === 'bear' ? BEAR.chargeDamage : this.kind === 'beetlequeen' ? QUEEN.chargeDamage : BOAR.chargeDamage;
  }
  get touchKnock(): number {
    if (!this.charging) return 12;
    return this.kind === 'bear' ? BEAR.chargeKnock : this.kind === 'beetlequeen' ? QUEEN.chargeKnock : BOAR.chargeKnock;
  }
  get bossName(): string | null {
    return this.big ? this.def.name : null;
  }
  /** One of the two that lead: too heavy to calm, scare or stop. */
  private get big(): boolean {
    return this.kind === 'bear' || this.kind === 'beetlequeen';
  }

  doze(on: boolean): void {
    this.dozing = on;
    this.pose.calm = on ? 3 : 0;
    this.visual.apply(this.pose, 0, this.time);
  }

  setPosition(x: number, z: number): void {
    this.pose.x = x;
    this.pose.z = z;
    this.visual.apply(this.pose, 0, this.time);
  }

  get bare(): boolean {
    return this.kind === 'bear' && this.crystals <= 0;
  }

  guard(type: DamageType, amount: number): number | null {
    if (this.flipped > 0) return 0; // (a soft belly)
    if (this.kind !== 'bear' || type === 'pure') return null;
    if (this.crystals <= 0) return 0;
    this.crystals -= amount;
    if (this.crystals <= 0) {
      this.cry = { r: 4, color: 0xa566ff };
      if (!this.roaring && !this.charging) {
        this.telegraph = null;
        this.setMode('dazed', BEAR.broken);
      }
    }
    return type === 'physical' || type === 'earth' ? RESISTS.bear[type]! : 0;
  }

  hurry(seconds: number, factor: number): void {
    this.hurried = seconds;
    this.hurryBy = factor;
    this.howlTimer = DIREWOLF.howlEvery + Math.random() * 4; // (one howl is enough for them all)
    if (this.mode === 'windup' && this.wolfMove === 'howl') this.setMode('chase', 0);
  }

  /** A heavy blow has just landed: the flinch is held a moment. */
  reel(): void {
    this.flash = HEAVY_FLASH;
  }

  hurt(amount: number, dirX: number, dirZ: number): boolean {
    if (this.dying) return false;
    if (this.flipped > 0) amount *= BEETLE.hurt;
    this.hp -= amount;
    this.flash = 1;
    this.knock.set(dirX * this.def.push, dirZ * this.def.push);
    if (this.hp <= 0) {
      this.dying = true;
      this.telegraph = null;
    } else if (this.big && !this.roared && this.hp <= this.maxHp / 2) {
      this.roared = true;
      this.telegraph = null; // the roar cuts off whatever it was winding up
      this.setMode('windup', this.kind === 'bear' ? BEAR.roar : QUEEN.shriek);
      this.pose.act = 0;
      this.roaring = true;
    }
    return this.dying;
  }
  private roaring = false;
  private called = false;

  recover(amount: number): void {
    if (this.dying) return;
    this.hp = Math.min(this.maxHp, this.hp + amount);
    if (this.hp === this.maxHp && !this.roaring) this.roared = false;
  }

  stun(seconds: number): void {
    if (this.dying) return;
    if (this.big) seconds *= 0.5;
    if (this.charging) return; // a charge can't be stopped
    this.stunTimer = Math.max(this.stunTimer, seconds);
    this.telegraph = null;
    if (this.mode !== 'chase') this.setMode('chase', 0);
  }

  /** Shoved about `metres` along (dirX, dirZ) (heavier foes go less far). */
  shove(dirX: number, dirZ: number, metres: number): number {
    if (this.dying) return 0;
    this.climbing = null; // (it loses its hold)
    if (this.kind === 'beetle' && metres >= BEETLE.push) {
      this.flipped = BEETLE.seconds;
      this.nip = this.closing = 0;
    }
    const v = metres * 8 * Math.min(1, this.def.push / 6); // knockback decays at 8/s: it travels ≈ v / 8
    this.knock.set(dirX * v, dirZ * v);
    return v / 8;
  }

  climbing: Climbing | null = null;
  raise(y: number): void {
    if (!this.dying) this.pose.y = y;
  }

  soak(seconds: number, factor: number): void {
    if (this.dying) return;
    this.soakTimer = Math.max(this.soakTimer, seconds);
    this.soakFactor = factor;
  }

  scare(seconds: number): void {
    if (this.dying || this.big) return;
    this.calm(seconds);
    this.scared = seconds;
  }

  calm(seconds: number): void {
    if (this.dying || this.big) return; // the bear can't be calmed
    this.calmTimer = Math.max(this.calmTimer, seconds);
    if (this.mode !== 'chase') this.setMode('chase', 0);
  }

  /** Its bite or its butt has just landed: shown for this long (s). */
  private nip = 0;
  /** Closing in on its prey: 0 … 1, right on it. */
  private closing = 0;

  onHitTarget(): void {
    if (this.kind === 'direwolf' || this.kind === 'beetle') this.nip = 0.26;
    if (this.kind === 'direwolf') this.setMode('retreat', DIREWOLF.retreat);
  }

  tuple(): EnemyTuple {
    const o = this.pose;
    return [this.id, ENEMY_KIND_LIST.indexOf(this.kind), q(o.x), q(o.z), q(o.yaw), q(o.y), q(o.speed), q(o.act), o.mode, q(o.flash), o.stun, q(o.death), o.calm, q(o.trait ?? 0), o.move ?? 0];
  }

  update(dt: number, target: THREE.Vector3, others: readonly Enemy[], obstacles: readonly Circle[]): Spit[] {
    this.time += dt;
    this.strike = null;
    this.flash = Math.max(0, this.flash - dt * FLASH_FADE);
    const p = this.pose;
    p.flash = this.flash;

    if (this.dying) {
      this.deathTimer += dt;
      p.death = deathShare(this.deathTimer, !!this.bossName);
      p.speed = 0;
      p.y = Math.max(0, p.y - dt * 14); // (killed in the air, it falls)
      if (p.death === 1) this.removed = true;
      this.visual.apply(p, dt, this.time);
      return [];
    }

    if (this.climbing) {
      // Up a cliff: it does nothing else, and blows don't slide it.
      const { x, z, y, yaw, tilt } = this.climbing;
      Object.assign(p, { x, z, y, yaw, speed: 1.6, mode: CLIMBING, act: tilt, stun: 0, calm: 0 });
      this.knock.set(0, 0);
      this.visual.apply(p, dt, this.time);
      this.slow = 1;
      return [];
    }

    // Knockback always slides it a little.
    p.x += this.knock.x * dt;
    p.z += this.knock.y * dt;
    this.knock.multiplyScalar(Math.exp(-8 * dt));
    if (this.soakTimer > 0) {
      this.soakTimer = Math.max(0, this.soakTimer - dt);
      this.slow = Math.min(this.slow, this.soakFactor);
    }

    if (this.leaping) p.y = 0; // (set again below, if it's still in the air)
    this.hurried = Math.max(0, this.hurried - dt);
    let speed = 0;
    if (this.flipped > 0) {
      this.flipped = Math.max(0, this.flipped - dt);
      this.stunTimer = Math.max(0, this.stunTimer - dt);
      this.calmTimer = Math.max(0, this.calmTimer - dt);
    } else if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dt);
    } else if (this.calmTimer > 0) {
      this.calmTimer = Math.max(0, this.calmTimer - dt);
      // Wander off, unbothered.
      this.wander += (Math.random() - 0.5) * dt * 3;
      const away = Math.atan2(p.x - target.x, p.z - target.z);
      this.scared = Math.max(0, this.scared - dt);
      const dir = this.scared > 0 ? away : away * 0.4 + this.wander * 0.6;
      speed = this.def.speed * (this.scared > 0 ? 1 : 0.45) * this.slow;
      this.move(Math.sin(dir), Math.cos(dir), speed, dt, others, obstacles);
    } else {
      speed = this.think(dt, target, others, obstacles);
    }

    pushOutOfCircles(p, this.radius, obstacles);
    clampToArena(p, this.radius);
    p.speed = speed;
    p.stun = this.stunTimer > 0 ? (this.stone ? 2 : 1) : 0;
    p.calm = this.blind ? 2 : this.calmTimer > 0 ? 1 : 0;
    p.mode = this.mode === 'windup' ? 1 : this.mode === 'attack' || this.struck ? 2 : this.mode === 'dazed' || this.mode === 'retreat' ? 3 : 0;
    if (this.big && p.mode === 1) p.move = this.bearMove === 'charge' && !this.roaring ? MOVE.charge : MOVE.usual;
    // The wolf and the beetle strike with their bodies: they gather themselves as they close in, and spring.
    this.nip = Math.max(0, this.nip - dt);
    p.trait = this.kind === 'beetle' ? Math.min(1, this.flipped * 4) : this.kind === 'boar' ? (this.thorny ? 0 : 1) : this.kind === 'bear' ? 1 - Math.max(0, this.crystals) / this.allCrystals : this.kind === 'direwolf' && this.mode === 'windup' && this.wolfMove === 'howl' ? 1 : 0;
    if (this.nip > 0 && !p.stun && !p.calm) {
      p.mode = 2;
      p.act = 1;
    } else if (this.closing > 0 && this.mode === 'chase' && !p.stun && !p.calm) {
      p.mode = 1;
      p.act = this.closing;
    }
    this.visual.apply(p, dt, this.time);
    this.slow = 1;
    const spits = this.spits;
    this.spits = [];
    return spits;
  }

  /** In the air, on its way to a bite. */
  private leaping = false;

  private setMode(mode: Mode, time: number): void {
    if (mode !== 'attack' && this.leaping) {
      this.leaping = false;
      this.pose.y = 0;
    }
    if (mode === 'chase' || mode === 'retreat') this.telegraph = null;
    this.mode = mode;
    this.timer = time;
    this.struck = false;
  }

  /** In the middle of something: no time to jump aside. */
  get busy(): boolean {
    return this.mode !== 'chase';
  }

  /** The beast's brain: returns how fast it moved this step. */
  private think(dt: number, target: THREE.Vector3, others: readonly Enemy[], obstacles: readonly Circle[]): number {
    const p = this.pose;
    this.cooldown = Math.max(0, this.cooldown - dt * foeHaste());
    this.timer -= dt;
    let tx = target.x - p.x;
    let tz = target.z - p.z;
    const dist = Math.hypot(tx, tz) || 1;
    tx /= dist;
    tz /= dist;
    const chase = this.def.speed * this.slow * (this.hurried > 0 ? this.hurryBy : 1) * (!this.roared ? 1 : this.kind === 'bear' ? BEAR.enragedSpeed : QUEEN.enragedSpeed);
    const face = (x: number, z: number) => (p.yaw = Math.atan2(x, z));
    // The bear's pound and charge come every few seconds whatever it's doing (at the next chance).
    if (this.big) {
      this.poundTimer -= dt * foeHaste();
      this.chargeTimer -= dt * foeHaste();
    }

    // Bear: the roar at half health summons beetles.
    if (this.roaring) {
      p.act = 1 - Math.max(0, this.timer) / (this.kind === 'bear' ? BEAR.roar : QUEEN.shriek);
      if (this.timer <= 0) {
        this.roaring = false;
        if (this.kind === 'bear' && !this.called) this.summon = { kind: 'beetle', count: BEAR.roarBeetles };
        this.called = true;
        this.setMode('recover', 0.4);
      }
      return 0;
    }

    if (this.secondWave > 0) {
      this.secondWave -= dt;
      if (this.secondWave <= 0) this.shardRing(Math.random() * Math.PI, 1.1);
    }

    switch (this.mode) {
      case 'chase': {
        this.move(tx, tz, chase, dt, others, obstacles);
        face(tx, tz);
        p.act = 0;
        this.closing = this.kind === 'direwolf' || this.kind === 'beetle' ? THREE.MathUtils.clamp((3.4 - dist) / 1.8, 0, 1) : 0;
        this.startSpecial(dist, tx, tz, dt, others);
        return chase;
      }
      case 'windup': {
        p.act = 1 - Math.max(0, this.timer) / this.windupTime();
        if (this.kind === 'snake' || this.kind === 'direwolf' || (this.big && this.bearMove !== 'charge')) face(tx, tz);
        else face(this.lockDir.x, this.lockDir.z); // a charge keeps its aim
        if (this.telegraph) {
          this.telegraph.p = p.act;
          if (this.kind === 'direwolf') Object.assign(this.telegraph, this.leapEnd(dist, tx, tz));
        }
        if (this.timer <= 0) this.release(tx, tz, others, dist);
        return 0;
      }
      case 'attack': {
        if (this.leaping) {
          this.move(this.lockDir.x, this.lockDir.z, this.lungeSpeed, dt, [], obstacles);
          p.y = Math.sin(Math.PI * THREE.MathUtils.clamp(1 - this.timer / DIREWOLF.leapTime, 0, 1)) * DIREWOLF.leapHeight;
          if (this.timer <= 0) {
            this.strike = { x: p.x + this.lockDir.x * 0.5, z: p.z + this.lockDir.z * 0.5, r: DIREWOLF.leapReach, damage: this.def.touch, knock: 12 };
            this.cooldown = DIREWOLF.leapEvery;
            this.setMode('retreat', DIREWOLF.retreat);
          }
          return this.lungeSpeed;
        }
        if (this.kind === 'snake') {
          this.move(this.lockDir.x, this.lockDir.z, this.lungeSpeed, dt, others, []);
          if (this.timer <= 0) {
            // The fangs land just ahead of the head.
            this.strike = { x: p.x + this.lockDir.x * 0.9, z: p.z + this.lockDir.z * 0.9, r: 1.3, damage: SNAKE.damage, knock: 10, poison: SNAKE.poison };
            this.cooldown = SNAKE.cooldown;
            this.setMode('recover', 0.5);
          }
          return this.lungeSpeed;
        }
        if (this.charging) {
          // Boar or bear charge: a straight rush; dazed if it smacks into something.
          const bear = this.kind === 'bear';
          const queen = this.kind === 'beetlequeen';
          const speed = bear ? BEAR.chargeSpeed : queen ? QUEEN.chargeSpeed : BOAR.chargeSpeed;
          const before = { x: p.x, z: p.z };
          p.x += this.lockDir.x * speed * dt;
          p.z += this.lockDir.z * speed * dt;
          const hitWall = clampToArena(p, this.radius);
          const hitRock = pushOutOfCircles(p, this.radius, obstacles.filter((o) => !o.low));
          if (!this.big) this.cooldown = BOAR.cooldown;
          if (hitWall || hitRock || Math.hypot(p.x - before.x, p.z - before.z) < 0.01) {
            this.chargeAgain = false;
            if (this.thorny) {
              this.thorny = false;
              this.cry = { r: 2.5, color: 0xefdfb8 };
            }
            this.setMode('dazed', bear ? BEAR.chargeDaze : queen ? QUEEN.chargeDaze : BOAR.daze);
          } else if (this.timer <= 0) {
            this.setMode('recover', 0.5);
            // Enraged: turns and charges again straight away.
            if (bear && this.chargeAgain) {
              this.chargeAgain = false;
              this.followUp = true;
              this.chargeTimer = 0.45;
            }
          }
          return speed;
        }
        this.setMode('recover', 0.4);
        return 0;
      }
      case 'recover':
      case 'dazed': {
        p.act = 0;
        if (this.timer <= 0) this.setMode('chase', 0);
        return 0;
      }
      case 'retreat': {
        // Springs back, then goes sideways round the hero, always facing them.
        const back = this.timer > DIREWOLF.retreat - DIREWOLF.spring;
        const speed = (back ? DIREWOLF.springSpeed : DIREWOLF.prowlSpeed) * this.slow;
        const [away, aside] = back ? [1, 0.2] : [0, 1];
        this.move(-tx * away + this.side * tz * aside, -tz * away - this.side * tx * aside, speed, dt, others, obstacles);
        face(tx, tz);
        if (this.timer <= 0) this.setMode('chase', 0);
        return speed;
      }
    }
  }

  private windupTime(): number {
    if (this.kind === 'snake') return SNAKE.coil;
    if (this.kind === 'direwolf') return this.wolfMove === 'howl' ? DIREWOLF.howl : DIREWOLF.leapWindup;
    if (this.kind === 'boar') return BOAR.paw;
    if (this.kind === 'beetlequeen') return this.bearMove === 'charge' ? QUEEN.chargeWindup : QUEEN.biteWindup;
    return this.bearMove === 'pound' ? BEAR.poundWindup : this.bearMove === 'charge' ? BEAR.chargeWindup : BEAR.swipeWindup;
  }

  /** The other wolves within earshot. */
  private packNear(others: readonly Enemy[]): Enemy[] {
    return others.filter((o) => o !== this && o.kind === 'direwolf' && o.alive && Math.hypot(o.x - this.x, o.z - this.z) < DIREWOLF.howlRadius);
  }

  /** The way a charge will come: as far as it runs, or to the wall in its way. */
  private warnCharge(speed: number, seconds: number): void {
    const { x, z } = this.pose;
    const { x: dx, z: dz } = this.lockDir;
    const far = speed * seconds;
    const wall = walkMap().raycast(x, z, x + dx * far, z + dz * far);
    this.telegraph = { x, z, r: this.radius, p: 0, path: { yaw: Math.atan2(dx, dz), length: wall === null ? far : Math.max(this.radius, far * wall) } };
  }

  /** Where a wolf that leapt now would come down (it's led to its prey until it jumps). */
  private leapEnd(dist: number, tx: number, tz: number): { x: number; z: number } {
    const d = Math.min(DIREWOLF.leapSpeed * DIREWOLF.leapTime, Math.max(0, dist - 0.8)) + 0.5;
    return { x: this.pose.x + tx * d, z: this.pose.z + tz * d };
  }

  /** Decides whether to start this kind's special move. */
  private startSpecial(dist: number, tx: number, tz: number, dt: number, others: readonly Enemy[]): void {
    if (this.kind === 'direwolf') {
      this.howlTimer -= dt;
      const near = dist > 5 && dist < 20;
      if (near && this.howlTimer <= 0) {
        this.howlTimer = 1; // (alone, it looks round again in a while)
        if (this.packNear(others).length) {
          this.wolfMove = 'howl';
          this.setMode('windup', DIREWOLF.howl);
        }
      } else if (this.cooldown === 0 && dist > DIREWOLF.leapMin && dist < DIREWOLF.leapMax) {
        this.wolfMove = 'leap';
        this.telegraph = { ...this.leapEnd(dist, tx, tz), r: DIREWOLF.leapReach, p: 0 };
        this.setMode('windup', DIREWOLF.leapWindup);
      }
      return;
    }
    if (this.kind === 'snake' && this.cooldown === 0 && dist < SNAKE.range) {
      this.lockDir = { x: tx, z: tz };
      this.setMode('windup', SNAKE.coil);
    } else if (this.kind === 'boar' && this.cooldown === 0 && dist > BOAR.minRange && dist < BOAR.maxRange) {
      this.lockDir = { x: tx, z: tz };
      this.setMode('windup', BOAR.paw);
      this.warnCharge(BOAR.chargeSpeed, BOAR.chargeTime);
    } else if (this.kind === 'beetlequeen') {
      if (this.chargeTimer <= 0 && dist > QUEEN.chargeMin && dist < QUEEN.chargeMax) {
        this.chargeTimer = QUEEN.chargeEvery * (this.roared ? 0.7 : 1);
        this.bearMove = 'charge';
        this.lockDir = { x: tx, z: tz };
        this.warnCharge(QUEEN.chargeSpeed, QUEEN.chargeTime);
        this.setMode('windup', QUEEN.chargeWindup);
      } else if (this.cooldown === 0 && dist < QUEEN.biteRange) {
        this.bearMove = 'swipe';
        this.lockDir = { x: tx, z: tz };
        this.telegraph = { x: this.pose.x + tx * 1.7, z: this.pose.z + tz * 1.7, r: QUEEN.biteRadius, p: 0 };
        this.setMode('windup', QUEEN.biteWindup);
      }
    } else if (this.kind === 'bear') {
      const faster = this.roared ? BEAR.enragedCooldown : 1;
      if (this.poundTimer <= 0) {
        this.poundTimer = BEAR.poundEvery * faster;
        this.bearMove = 'pound';
        this.telegraph = { x: this.pose.x, z: this.pose.z, r: BEAR.poundRadius, p: 0 };
        this.setMode('windup', BEAR.poundWindup);
      } else if (this.chargeTimer <= 0 && dist > (this.followUp ? 2 : BEAR.chargeMin) && dist < BEAR.chargeMax) {
        this.chargeTimer = BEAR.chargeEvery * faster;
        this.chargeAgain = this.roared && !this.followUp;
        this.followUp = false;
        this.bearMove = 'charge';
        this.lockDir = { x: tx, z: tz };
        this.warnCharge(BEAR.chargeSpeed, BEAR.chargeTime);
        this.setMode('windup', BEAR.chargeWindup);
      } else if (this.cooldown === 0 && dist < BEAR.swipeRange) {
        this.bearMove = 'swipe';
        this.lockDir = { x: tx, z: tz };
        this.setMode('windup', BEAR.swipeWindup);
      }
    }
  }

  /** The wind-up is over: let the attack go. */
  private release(tx: number, tz: number, others: readonly Enemy[], dist: number): void {
    const p = this.pose;
    if (this.kind === 'direwolf') {
      if (this.wolfMove === 'howl') {
        for (const o of [this, ...this.packNear(others)]) o.hurry?.(DIREWOLF.hasteSeconds, DIREWOLF.haste);
        this.cry = { r: 6, color: 0x4cc4ff };
        this.setMode('chase', 0);
      } else {
        this.lockDir = { x: tx, z: tz };
        this.setMode('attack', DIREWOLF.leapTime);
        this.leaping = true;
        this.lungeSpeed = Math.min(DIREWOLF.leapSpeed, Math.max(0, dist - 0.8) / DIREWOLF.leapTime);
      }
      p.act = 1;
    } else if (this.kind === 'snake') {
      this.lockDir = { x: tx, z: tz };
      this.lungeSpeed = Math.min(SNAKE.lungeDistance, Math.max(0, dist - 0.9)) / SNAKE.lungeTime;
      this.setMode('attack', SNAKE.lungeTime);
    } else if (this.kind === 'boar') {
      this.telegraph = null;
      this.setMode('attack', BOAR.chargeTime);
    } else if (this.kind === 'beetlequeen') {
      const bitten = this.telegraph;
      this.telegraph = null;
      if (this.bearMove === 'charge') this.setMode('attack', QUEEN.chargeTime);
      else {
        // The bite lands where it was shown: there's time to step aside.
        this.strike = { x: bitten?.x ?? p.x, z: bitten?.z ?? p.z, r: QUEEN.biteRadius, damage: QUEEN.biteDamage, knock: 12 };
        this.cooldown = QUEEN.biteEvery;
        this.setMode('recover', 0.5);
        this.struck = true;
      }
    } else if (this.kind === 'bear') {
      if (this.bearMove === 'charge') {
        this.telegraph = null;
        this.setMode('attack', BEAR.chargeTime);
      } else if (this.bearMove === 'pound') {
        // Ground pound: everything around the bear, and crystal shards fly out in a ring.
        this.strike = { x: p.x, z: p.z, r: BEAR.poundRadius, damage: BEAR.poundDamage, knock: 18 };
        this.telegraph = null;
        const turn = Math.random() * Math.PI;
        this.shardRing(turn, BEAR.shardSpeed);
        // Enraged: a slower second wave, aimed between the first one's shards.
        if (this.roared) this.secondWave = 0.45;
        this.setMode('recover', 0.6);
        this.struck = true;
      } else {
        // Swipe: a big paw in front.
        this.strike = { x: p.x + tx * 1.6, z: p.z + tz * 1.6, r: BEAR.swipeRadius, damage: BEAR.swipeDamage, knock: 14 };
        this.cooldown = 1.2;
        this.setMode('recover', 0.4);
        this.struck = true;
      }
      p.act = 1;
    }
  }

  /** The pound's crystal shards, flying out all round. */
  private shardRing(turn: number, speed: number): void {
    const p = this.pose;
    for (let i = 0; i < BEAR.shards; i++) {
      const a = turn + ((i + (speed < BEAR.shardSpeed ? 0.5 : 0)) / BEAR.shards) * Math.PI * 2;
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      this.spits.push({ x: p.x + dx * (this.radius + 0.6), z: p.z + dz * (this.radius + 0.6), dirX: dx, dirZ: dz, kind: 'magic', speed });
    }
  }

  /** Walks in direction (dx, dz), steering around obstacles and other enemies. */
  private move(dx: number, dz: number, speed: number, dt: number, others: readonly Enemy[], obstacles: readonly Circle[]): void {
    steerMove(this.pose, dx, dz, speed, dt, this.radius, this, others, obstacles, this.side);
  }
}
