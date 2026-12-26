import { sleepHidden } from '../util/matrices';
import * as THREE from 'three';
import { clampToArena, pushOutOfCircles, walkMap, type Circle } from './combat';
import { BEASTS, Beast } from './beasts';
import { ELEMENTALS, Elemental } from './elementals';
import { MONSTERS, Monster } from './monsters';
import type { ProjectileKind } from './globs';
import type { DamageType } from './spells';

export type BeastKind = 'beetle' | 'snake' | 'direwolf' | 'boar' | 'bear' | 'beetlequeen';
export type ElementalKind = 'vine' | 'wind' | 'water' | 'fire' | 'treant' | 'golem';
export type MonsterKind =
  | 'brawler' | 'rotor' | 'riveter' | 'lobber' | 'tinkerer' | 'scrapboss'
  | 'skeleton' | 'skelarcher' | 'ghost' | 'zombie' | 'knight' | 'necromancer'
  | 'orcscout' | 'orcwarrior' | 'orcarcher' | 'shaman' | 'shieldguard' | 'chieftain'
  | 'spider' | 'ooze' | 'sporecrawler' | 'mushroom' | 'mold' | 'caveworm'
  | 'inferno'
  | 'ashking'
  // Not monsters: Q03's war horn totem and Q02's rune stone (quest props that can be broken).
  | 'horntotem'
  | 'runestone';
export type EnemyKind = BeastKind | ElementalKind | MonsterKind;
export const BEAST_KIND_LIST: BeastKind[] = ['beetle', 'snake', 'direwolf', 'boar', 'bear', 'beetlequeen'];
/** Bosses of a place off the way (annexes.ts): beating one doesn't open the level's gate. */
export const SIDE_BOSSES: readonly EnemyKind[] = ['beetlequeen'];
export const ELEMENTAL_KIND_LIST: ElementalKind[] = ['vine', 'wind', 'water', 'fire', 'treant', 'golem'];

export interface Spit {
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  kind: ProjectileKind;
  /** Flies this many times its kind's usual speed (bosses' shots are quicker). */
  speed?: number;
  /** Hits this many times as hard (a weakened foe's). */
  power?: number;
  /** Shot by a blind foe: it flies past the hero. */
  wild?: boolean;
}

/** An area attack landing this step (a slam, a lunge, a swipe, a bomb): the hero is hit if within `r` of (x, z). */
export interface Strike {
  x: number;
  z: number;
  r: number;
  damage: number;
  knock: number;
  /** Whose it is: where it stands, and its size. */
  from?: { x: number; z: number; r: number };
  /** Also slows the hero (roots, acid). */
  slow?: { seconds: number; factor: number };
  /** Drags the hero toward whoever struck. */
  pull?: boolean;
  /** Poisons: hurts on for a while. */
  poison?: { seconds: number; dps: number };
  /** Leaves burning / poisonous ground behind. */
  zone?: 'fire' | 'poison';
  /** By a blind foe: it hits nobody. */
  wild?: boolean;
}

/** An enemy calling in reinforcements (a boss's summons). */
export interface Summon {
  kind: EnemyKind;
  count: number;
}

/**
 * Network form of any enemy: [id, kind, x, z, yaw, y, speed, act, mode, flash, stun, death, calm].
 * mode: 0 moving, 1 winding up, 2 attacking, 3 dazed or retreating. A 14th, `trait`: see BeastPose.
 */
export type EnemyTuple = [number, number, number, number, number, number, number, number, number, number, number, number, number, number];

/** What the game needs from any enemy. */
export interface Enemy {
  readonly id: number;
  readonly kind: EnemyKind;
  readonly radius: number;
  readonly score: number;
  readonly color: THREE.Color;
  readonly maxHp: number;
  hp: number;
  readonly group: THREE.Group;
  readonly x: number;
  readonly z: number;
  readonly alive: boolean;
  dying: boolean;
  removed: boolean;
  readonly stunned: boolean;
  /** Turned to stone (Petrify; it's stunned too). */
  stone: boolean;
  /** Blinded (Flash): it stumbles about, and hits nothing. */
  blind: boolean;
  readonly calmed: boolean;
  /** Can't be hit or targeted right now (burrowed). */
  readonly hidden?: boolean;
  /** No contact damage right now (stunned, calmed…). */
  readonly harmless: boolean;
  /** Damage to the hero on contact right now (a charge hits harder). */
  readonly touchDamage: number;
  /** Knockback strength when it hits the hero by contact. */
  readonly touchKnock: number;
  /** Speed multiplier for this step, set by area effects (resets after each update). */
  slow: number;
  /** Mini-bosses and bosses get a health bar. */
  readonly bossName: string | null;
  /** The share of a blow of `amount` it shrugs off just now, if not its kind's usual (it feels the blow here too: armour chips, fire scorches). */
  guard?(type: DamageType, amount: number): number | null;
  /** Its armour is gone: nothing is shrugged off any more. */
  readonly bare?: boolean;
  /** Pricks whoever hits it up close. */
  readonly thorny?: boolean;
  /** Quicker for a while (a wolf's howl). */
  hurry?(seconds: number, factor: number): void;
  /** Set during update(): something everybody should notice (a howl, armour breaking): a ring of this size and colour. */
  cry?: { r: number; color: number } | null;
  /** A boss in its second phase (after the roar at half health). */
  readonly enraged?: boolean;
  /** A thing, not a foe (a war horn): never attacks or moves, isn't counted as a foe. */
  readonly inert?: boolean;
  /** Where an attack is about to land (warning ring), if any. */
  readonly telegraph: Telegraph | null;
  /** Set during update(): an area attack that landed this step. */
  strike: Strike | null;
  /** Set during update(): reinforcements to spawn. */
  summon: Summon | null;
  hurt(amount: number, dirX: number, dirZ: number): boolean;
  stun(seconds: number): void;
  calm(seconds: number): void;
  /** Runs from the hero, harmless, for `seconds` (bosses don't). */
  scare(seconds: number): void;
  /** Pushed about `metres` along (dirX, dirZ) — less for heavy foes; returns how far it goes. */
  shove(dirX: number, dirZ: number, metres: number): number;
  /** Held `y` metres off the ground (0: back on it). */
  raise(y: number): void;
  /** Slowed to `factor` of its speed for `seconds` (drenched). */
  soak(seconds: number, factor: number): void;
  setPosition(x: number, z: number): void;
  /** Fast asleep, or not any more. */
  doze?(on: boolean): void;
  /** Called when its contact hit the hero (e.g. the wolf backs off). */
  onHitTarget(): void;
  /** Moves / attacks; returns any bolts it fires this step. */
  update(dt: number, target: THREE.Vector3, others: readonly Enemy[], obstacles: readonly Circle[]): Spit[];
  tuple(): EnemyTuple;
}

/** Where an attack will land, for the warning ring: progress 0 → 1 until impact. */
export interface Telegraph {
  x: number;
  z: number;
  r: number;
  p: number;
}

/** An enemy kind's display name ("Cave Spider", "The Necromancer"). */
export function enemyName(kind: EnemyKind): string {
  return (BEASTS as Record<string, { name: string }>)[kind]?.name ?? (ELEMENTALS as Record<string, { name: string }>)[kind]?.name ?? MONSTERS[kind as MonsterKind].name;
}

/** Makes an enemy of any kind. */
export function createEnemy(kind: EnemyKind, x: number, z: number): Enemy {
  if ((BEAST_KIND_LIST as EnemyKind[]).includes(kind)) return new Beast(kind as BeastKind, x, z);
  if ((ELEMENTAL_KIND_LIST as EnemyKind[]).includes(kind)) return new Elemental(kind as ElementalKind, x, z);
  return new Monster(kind as MonsterKind, x, z);
}

/** How close (m) the hero must come, in plain sight, to wake a sleeping pack. */
export const WAKE_RANGE = 17;
/** A pack also wakes when the hero is this close, seen or not (heard). */
const HEAR_RANGE = 7;
/** Fast asleep, only somebody this close (m, from its side) wakes it. */
export const TIPTOE = 1.5;
/** Bosses further off than this have no health bar (the party has gone in somewhere). */
const BOSS_NEAR = 120;
/** Sight lines and routes are rechecked this often (steps), staggered across enemies. */
const THINK_EVERY = 6;

/** Unaware packs stroll about this far (m) from where they started, at this share of their speed. */
const ROAM_RADIUS = 6;
const ROAM_PACE = 0.35;
/** Only packs this close (m) to the hero bother to stroll (the rest of the level holds still). */
const ROAM_NEAR = 60;

interface Brain {
  pack: number;
  /** Unaware of the hero yet: strolling about its spot. */
  asleep: boolean;
  /** Fast asleep: a touch or somebody right beside it wakes it, nothing else. */
  deep: boolean;
  /** Where it started, and the spot it's strolling to (null: standing for `rest` s). */
  home: { x: number; z: number };
  stroll: { x: number; z: number } | null;
  rest: number;
  /** Last check: can it see the hero? And the way round if not. */
  sees: boolean;
  waypoint: { x: number; z: number } | null;
  /** Where it was at the last look (every `look` s): not moved, and up against a tree, it goes round for `round` s, by turns left and right, longer each time (`tries`). */
  at: { x: number; z: number };
  look: number;
  round: number;
  side: number;
  tries: number;
}

/**
 * The level's monsters: packs placed by the generator wait asleep until the hero comes close
 * (or hits one), then hunt — straight at the hero when in sight, otherwise round the walls along
 * the shortest way.
 */
export class Enemies {
  readonly group = new THREE.Group();
  /** Every enemy in the level. */
  readonly all: Enemy[] = [];
  private readonly brains = new Map<Enemy, Brain>();
  private nextPack = 1;
  private field: Int32Array | null = null;
  private fieldTile = -1;
  private step = 0;
  private readonly far = new THREE.Vector3();

  /** Monsters still alive in the level. */
  get remaining(): number {
    return this.all.filter((s) => s.alive && !s.inert).length;
  }

  /** Monsters awake and hunting. */
  get hunting(): number {
    return this.all.filter((s) => s.alive && !s.inert && !this.brains.get(s)?.asleep).length;
  }

  /** The mini-boss or boss, once it's awake (it gets a health bar then). */
  get boss(): Enemy | null {
    const h = this.heroAt;
    return this.all.find((s) => s.bossName !== null && s.alive && !this.brains.get(s)?.asleep && (!h || Math.hypot(s.x - h.x, s.z - h.z) < BOSS_NEAR)) ?? null;
  }

  private heroAt: { x: number; z: number } | null = null;

  /** Is the level's guardian still alive, awake or not? */
  get guardianAlive(): boolean {
    return this.all.some((s) => s.bossName !== null && s.alive && !SIDE_BOSSES.includes(s.kind));
  }

  isAsleep(e: Enemy): boolean {
    return !!this.brains.get(e)?.asleep;
  }

  /** Warning rings for every attack about to land. */
  get telegraphs(): Telegraph[] {
    return this.all.filter((s) => s.alive && s.telegraph).map((s) => s.telegraph!);
  }

  /** Places the level's packs, asleep: members stand round the pack's spot. */
  spawnPacks(packs: readonly { x: number; z: number; kinds: readonly EnemyKind[]; boss: boolean; deep?: boolean }[], obstacles: readonly Circle[]): Enemy[] {
    return packs.flatMap((pack) => {
      const id = this.nextPack++;
      return pack.kinds.map((kind, i) => {
        // The boss stands in the middle; the rest in a loose ring.
        const lead = pack.boss && i === 0;
        const a = (i / pack.kinds.length) * Math.PI * 2 + id;
        const d = lead || pack.kinds.length === 1 ? 0 : pack.boss ? 5 : 1.5 + (i % 2) * 1.5;
        const e = createEnemy(kind, pack.x + Math.cos(a) * d, pack.z + Math.sin(a) * d);
        const pos = { x: e.x, z: e.z };
        pushOutOfCircles(pos, e.radius, obstacles);
        clampToArena(pos, e.radius);
        e.setPosition(pos.x, pos.z);
        this.add(e, id, true, pack.deep);
        if (pack.deep) e.doze?.(true);
        return e;
      });
    });
  }

  /** The practice room's showcase: replaces everything with one monster of `kind`, awake and behaving as usual. */
  showcase(kind: EnemyKind, x: number, z: number): Enemy {
    this.clear();
    return this.add(createEnemy(kind, x, z), 0, false);
  }

  clear(): void {
    for (const s of this.all) this.group.remove(s.group);
    this.all.length = 0;
    this.brains.clear();
    this.weakened.clear();
    this.blinded.clear();
    this.field = null;
    this.fieldTile = -1;
    this.heroAt = null;
  }

  /** Draws only the enemies within `range` m of `focus` (the level is big; fog hides the rest). */
  cull(focus: { x: number; z: number }, range: number): void {
    for (const s of this.all) {
      const near = Math.abs(s.x - focus.x) < range && Math.abs(s.z - focus.z) < range;
      s.group.visible = near; // (hidden ones' many parts aren't worked out every frame: sleepHidden)
    }
  }

  /** War camps: a pack that wakes calls the sleeping packs within this many metres (0: none). */
  alarmRadius = 0;
  /** Times the alarm has been raised (Game shows it), and where it was last raised. */
  alarms = 0;
  lastAlarm = { x: 0, z: 0 };

  /** Wakes `e` and its whole pack (it was hit, or saw the hero) — in a war camp, its neighbours too. */
  wake(e: Enemy, spread = true): void {
    const b = this.brains.get(e);
    if (!b?.asleep) return;
    for (const ob of this.brains.values()) if (ob.pack === b.pack) ob.asleep = false;
    if (b.deep) e.doze?.(false);
    if (!spread || !this.alarmRadius) return;
    let raised = false;
    // The guardian's pack keeps to its hall: the alarm doesn't reach it.
    const guardianPacks = new Set([...this.brains].filter(([o]) => o.bossName).map(([, ob]) => ob.pack));
    for (const [o, ob] of this.brains) {
      if (!ob.asleep || !o.alive || guardianPacks.has(ob.pack) || Math.hypot(o.x - e.x, o.z - e.z) > this.alarmRadius) continue;
      this.wake(o, false); // one call each: the alarm doesn't run through the whole camp
      raised = true;
    }
    if (raised) {
      this.alarms++;
      this.lastAlarm = { x: e.x, z: e.z };
    }
  }

  /** New monsters, awake at once (the dead rising from a sarcophagus). */
  spawnAwake(kinds: readonly EnemyKind[], x: number, z: number, obstacles: readonly Circle[]): Enemy[] {
    const pack = this.nextPack++;
    return kinds.map((kind, i) => {
      const a = (i / kinds.length) * Math.PI * 2;
      const e = createEnemy(kind, x + Math.cos(a) * 1.6, z + Math.sin(a) * 1.6);
      const pos = { x: e.x, z: e.z };
      pushOutOfCircles(pos, e.radius, obstacles);
      clampToArena(pos, e.radius);
      e.setPosition(pos.x, pos.z);
      return this.add(e, pack, false);
    });
  }

  /** Stuns every living enemy within `radius` of (x, z); returns those hit. */
  stunAround(x: number, z: number, radius: number, seconds: number): Enemy[] {
    const hit = this.all.filter((s) => s.alive && !s.hidden && Math.hypot(s.x - x, s.z - z) <= radius + s.radius);
    for (const s of hit) s.stun(seconds);
    return hit;
  }

  /** Calms every living enemy within `radius` of (x, z); returns those affected. */
  calmAround(x: number, z: number, radius: number, seconds: number): Enemy[] {
    const hit = this.all.filter((s) => s.alive && !s.hidden && Math.hypot(s.x - x, s.z - z) <= radius + s.radius);
    for (const s of hit) s.calm(seconds);
    return hit;
  }

  /** Foes hitting weaker for a while (a roar in a boss's face). */
  private readonly weakened = new Map<Enemy, { t: number; by: number }>();

  weaken(s: Enemy, by: number, seconds: number): void {
    this.weakened.set(s, { t: seconds, by });
  }

  /** How hard `s` hits now, as a share of its usual. */
  power(s: Enemy): number {
    return 1 - (this.weakened.get(s)?.by ?? 0);
  }

  /** Blind foes: seconds left, and which way they're groping. */
  private readonly blinded = new Map<Enemy, { t: number; dir: number }>();

  blind(s: Enemy, seconds: number): void {
    this.wake(s);
    this.blinded.set(s, { t: Math.max(seconds, this.blinded.get(s)?.t ?? 0), dir: Math.random() * Math.PI * 2 });
    s.blind = true;
    s.stun(0.35); // (it flinches: whatever it was about to do comes to nothing)
  }

  private add<T extends Enemy>(e: T, pack: number, asleep: boolean, deep = false): T {
    this.all.push(e);
    this.group.add(e.group);
    sleepHidden(e.group);
    this.brains.set(e, { pack, asleep, deep, home: { x: e.x, z: e.z }, stroll: null, rest: Math.random() * 3, sees: false, waypoint: null, at: { x: e.x, z: e.z }, look: 0.5, round: 0, side: 1, tries: 0 });
    return e;
  }

  /**
   * An unaware monster strolls between spots near where it started, resting a moment at each.
   * Guardians hold their ground. It walks (slowly) by aiming at a point far beyond the spot, so it
   * never mistakes the spot for a foe.
   */
  private roam(s: Enemy, b: Brain, dt: number, heroDist: number, obstacles: readonly Circle[]): void {
    if (s.bossName || heroDist > ROAM_NEAR) return;
    if (!b.stroll) {
      b.rest -= dt;
      if (b.rest > 0) return;
      const a = Math.random() * Math.PI * 2;
      const r = 1.5 + Math.random() * (ROAM_RADIUS - 1.5);
      const x = b.home.x + Math.cos(a) * r;
      const z = b.home.z + Math.sin(a) * r;
      if (!walkMap().clear(x, z, s.radius + 0.3) || walkMap().raycast(s.x, s.z, x, z, s.radius * 0.8) !== null) {
        b.rest = 0.5;
        return;
      }
      b.stroll = { x, z };
    }
    const dx = b.stroll.x - s.x;
    const dz = b.stroll.z - s.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.6) {
      b.stroll = null;
      b.rest = 1.5 + Math.random() * 3.5;
      return;
    }
    const before = { x: s.x, z: s.z };
    s.slow = ROAM_PACE;
    s.update(dt, this.far.set(s.x + (dx / d) * 300, 0, s.z + (dz / d) * 300), this.all, obstacles);
    // Stuck against something: give up on this spot.
    if (Math.hypot(s.x - before.x, s.z - before.z) < 0.001) b.stroll = null;
  }

  /** Spawns reinforcements in a ring around (x, z) (a boss calling for help), awake. */
  private summon(kind: EnemyKind, x: number, z: number, count: number, obstacles: readonly Circle[], pack: number): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random();
      const e = createEnemy(kind, x + Math.cos(a) * 3.5, z + Math.sin(a) * 3.5);
      const pos = { x: e.x, z: e.z };
      pushOutOfCircles(pos, e.radius, obstacles);
      clampToArena(pos, e.radius);
      e.setPosition(pos.x, pos.z);
      this.add(e, pack, false);
    }
  }

  /**
   * Updates every awake enemy; returns bolts fired and area attacks landed this step. `target` is
   * where they think the hero is; `hero` where the hero really is (sleepers wake on seeing it).
   */
  /** Is it stuck on a tree, a boulder or the corner of a wall on its way to `goal` (a big one between two trees, say), and going round? */
  private wedged(s: Enemy, b: Brain, goal: { x: number; z: number }, dt: number, obstacles: readonly Circle[]): boolean {
    if (b.round > 0) {
      b.round -= dt;
      return true;
    }
    if ((b.look -= dt) > 0) return false;
    b.look = 0.5;
    const still = Math.hypot(s.x - b.at.x, s.z - b.at.z) < 0.2;
    b.at = { x: s.x, z: s.z };
    const [gx, gz] = [goal.x - s.x, goal.z - s.z];
    if (!still) b.tries = Math.max(0, b.tries - 0.25);
    if (!still || s.stunned || Math.hypot(gx, gz) < s.radius + 3.5) return false;
    const corner = !b.sees && !walkMap().clear(s.x, s.z, s.radius + 0.2);
    const held = corner || obstacles.some((o) => {
      const [ox, oz] = [o.x - s.x, o.z - s.z];
      return ox * gx + oz * gz > 0 && Math.hypot(ox, oz) < o.radius + s.radius + 0.3;
    });
    if (!held) return false;
    b.side = -b.side;
    b.round = 0.6 + 0.4 * b.tries;
    b.tries = Math.min(5, b.tries + 1);
    return true;
  }

  /** Who a monster goes for instead of the hero (null: the hero). Not bosses. */
  lure: ((s: Enemy) => { x: number; z: number } | null) | null = null;

  /** The next step round the walls to the hero, from (x, z). */
  wayToHero(x: number, z: number, radius: number): { x: number; z: number } | null {
    return this.field && walkMap().nextWaypoint(this.field, x, z, radius);
  }

  update(dt: number, target: THREE.Vector3, obstacles: readonly Circle[], hero: THREE.Vector3 = target): { spits: Spit[]; strikes: Strike[] } {
    const map = walkMap();
    this.step++;
    this.heroAt = { x: hero.x, z: hero.z };
    // The way to the hero round the walls, redone when the hero moves to another tile.
    const tile = map.row(target.z) * map.cols + map.col(target.x);
    if (tile !== this.fieldTile || !this.field) {
      this.field = map.distanceField(target.x, target.z, this.field ?? undefined);
      this.fieldTile = tile;
    }
    for (const [s, w] of this.weakened) if ((w.t -= dt) <= 0) this.weakened.delete(s);
    const spits: Spit[] = [];
    const strikes: Strike[] = [];
    for (const s of [...this.all]) {
      const b = this.brains.get(s)!;
      if (b.asleep) {
        if (!s.alive) continue;
        const d = Math.hypot(hero.x - s.x, hero.z - s.z);
        if ((this.step + s.id) % THINK_EVERY === 0 && (s.hp < s.maxHp || (b.deep ? d < TIPTOE + s.radius : d < HEAR_RANGE || (d < WAKE_RANGE && map.lineOfSight(s, hero))))) {
          this.wake(s); // hurt, heard or seen
        } else {
          if (b.deep) continue;
          this.roam(s, b, dt, d, obstacles);
          continue;
        }
      }
      if (s.alive && ((this.step + s.id) % THINK_EVERY === 0 || dt === 0)) {
        b.sees = map.raycast(s.x, s.z, target.x, target.z, Math.min(0.6, s.radius * 0.7)) === null;
        b.waypoint = b.sees ? null : map.nextWaypoint(this.field, s.x, s.z, s.radius);
      }
      let goal = target;
      const lure = s.alive && !s.bossName ? (this.lure?.(s) ?? null) : null;
      if (lure) goal = this.far.set(lure.x, 0, lure.z);
      else if (s.alive && !b.sees && b.waypoint) {
        // Out of sight: head round the walls. The goal is set far along that way, so nothing
        // attacks thin air on the way.
        const dx = b.waypoint.x - s.x;
        const dz = b.waypoint.z - s.z;
        const len = Math.hypot(dx, dz) || 1;
        goal = this.far.set(s.x + (dx / len) * 300, 0, s.z + (dz / len) * 300);
      }
      if (s.alive && this.wedged(s, b, goal, dt, obstacles)) {
        // Back off to one side; the far goal keeps it from attacking thin air meanwhile.
        const a = Math.atan2(goal.x - s.x, goal.z - s.z) + b.side * 1.9;
        goal = this.far.set(s.x + Math.sin(a) * 300, 0, s.z + Math.cos(a) * 300);
      }
      const blind = this.blinded.get(s);
      if (blind && (!s.alive || (blind.t -= dt) <= 0)) {
        this.blinded.delete(s);
        s.blind = false;
      } else if (blind) {
        // It gropes for a hero who isn't there: now an arm's length away, now further off.
        blind.dir += (Math.random() - 0.5) * dt * 14;
        const d = 3 + s.radius + 2.4 * Math.sin(blind.t * 3 + s.id);
        goal = this.far.set(s.x + Math.sin(blind.dir) * d, 0, s.z + Math.cos(blind.dir) * d);
        s.slow = Math.min(s.slow, 0.6);
      }
      const power = this.power(s);
      for (const spit of s.update(dt, goal, this.all, obstacles)) spits.push(power < 1 || s.blind ? { ...spit, power, wild: s.blind } : spit);
      if (s.strike) strikes.push({ ...s.strike, wild: s.blind, damage: s.strike.damage * power, from: { x: s.x, z: s.z, r: s.radius } });
      if (s.summon) {
        this.summon(s.summon.kind, s.x, s.z, s.summon.count, obstacles, b.pack);
        s.summon = null;
      }
    }
    for (let i = this.all.length - 1; i >= 0; i--) {
      if (!this.all[i].removed) continue;
      this.group.remove(this.all[i].group);
      this.brains.delete(this.all[i]);
      this.all.splice(i, 1);
    }
    return { spits, strikes };
  }
}
