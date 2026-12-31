import { fromLog, type Log } from '../world/logs';
import { foeSpeed, foeWits } from './difficulty';
import { ANGRY, CLEVER, HABITS, PACK, SWARM } from './habits';
import { sleepHidden } from '../util/matrices';
import * as THREE from 'three';
import { clampToArena, keepSide, partBodies, outOfReach, pushOutOfCircles, walkMap, type Circle } from './combat';
import { BEASTS, Beast } from './beasts';
import { ELEMENTALS, Elemental } from './elementals';
import { CAPTAIN, MONSTERS, Monster } from './monsters';
import { climbAt, CLIMB_COST, CLIMB_GAP, CLIMB_REST, CLIMBERS, climbSides, type Climbing } from './climbers';
import type { ProjectileKind } from './globs';
import type { DamageType } from './spells';
import type { WalkMap } from './walkmap';

/** This wide (m), it breaks fallen trees: boars, and the guardians. */
const BREAKS = 1;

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
  // (Something in a side quest that can be shot: src/quests/fights.ts draws it.)
  | 'mark'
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
  zone?: 'fire' | 'poison' | 'web';
  /** Hurts other foes too, this much (something of theirs blowing up). */
  both?: number;
  /** By a blind foe: it hits nobody. */
  wild?: boolean;
}

/** Where a boss lives, and all it ever leaves: a hall's middle, and how far out it reaches (m; round, or square). */
export interface Area {
  x: number;
  z: number;
  r: number;
  round?: boolean;
}

/** With the hero out of a boss's area this long (s) it gives up, goes back to its spot and heals this share of its health a second. */
export const AWAY = { after: 1.5, heal: 0.2 };

const within = (a: Area, p: { x: number; z: number }): boolean => (a.round ? Math.hypot(p.x - a.x, p.z - a.z) < a.r : Math.abs(p.x - a.x) < a.r && Math.abs(p.z - a.z) < a.r);

/** An enemy calling in reinforcements (a boss's summons). */
export interface Summon {
  kind: EnemyKind;
  count: number;
  /** The small halves of a slime that split. */
  small?: boolean;
}

/**
 * Network form of any enemy: [id, kind, x, z, yaw, y, speed, act, mode, flash, stun, death, calm].
 * mode: 0 moving, 1 winding up, 2 attacking, 3 dazed or retreating, 4 climbing. A 14th, `trait`, and a 15th, `move`: see BeastPose. A 16th, 1: a bigger one (CAPTAIN).
 */
export type EnemyTuple = [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number?, number?];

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
  /** Bigger and stronger than its kind (CAPTAIN). */
  readonly captain?: boolean;
  /** Mini-bosses and bosses get a health bar. */
  readonly bossName: string | null;
  /** The share of a blow of `amount` it shrugs off just now, if not its kind's usual (it feels the blow here too: armour chips, fire scorches). */
  guard?(type: DamageType, amount: number): number | null;
  /** Its armour is gone: nothing is shrugged off any more. */
  readonly bare?: boolean;
  /** Its touch chills: slows the hero. */
  readonly chill?: { seconds: number; factor: number };
  /** Something shields it from half of every blow (the Necromancer's skeletons). */
  readonly warded?: boolean;
  /** The hero, while it circles them with its pack: it can still throw things. */
  prey?: THREE.Vector3 | null;
  /** Pricks whoever hits it up close. */
  readonly thorny?: boolean;
  /** Quicker for a while (a wolf's howl). */
  hurry?(seconds: number, factor: number): void;
  /** Set during update(): something everybody should notice (a howl, armour breaking): a ring of this size and colour. */
  cry?: { r: number; color: number } | null;
  /** In the middle of an attack or a move of its own. */
  readonly busy?: boolean;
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
  /** A heavy blow has just landed: its flinch is held a moment (looks only). */
  reel?(): void;
  stun(seconds: number): void;
  calm(seconds: number): void;
  /** Bosses: heals; back at full health its rage is over (but it doesn't call its helpers again). */
  recover?(amount: number): void;
  /** Runs from the hero, harmless, for `seconds` (bosses don't). */
  scare(seconds: number): void;
  /** Pushed about `metres` along (dirX, dirZ) — less for heavy foes; returns how far it goes. */
  shove(dirX: number, dirZ: number, metres: number): number;
  /** On its way up a cliff (climbers.ts): there it is, and does nothing else. Set before `update`. */
  climbing?: Climbing | null;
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
  /** A charge: not a ring but the way it will come, from (x, z) this way and this far, `r` to each side. */
  path?: { yaw: number; length: number };
}

/** An enemy kind's display name ("Cave Spider", "The Necromancer"). */
export function enemyName(kind: EnemyKind): string {
  return (BEASTS as Record<string, { name: string }>)[kind]?.name ?? (ELEMENTALS as Record<string, { name: string }>)[kind]?.name ?? MONSTERS[kind as MonsterKind].name;
}

/** Makes an enemy of any kind. */
export function createEnemy(kind: EnemyKind, x: number, z: number, small = false, captain = false): Enemy {
  if ((BEAST_KIND_LIST as EnemyKind[]).includes(kind)) return new Beast(kind as BeastKind, x, z);
  if ((ELEMENTAL_KIND_LIST as EnemyKind[]).includes(kind)) return new Elemental(kind as ElementalKind, x, z);
  return new Monster(kind as MonsterKind, x, z, small, captain);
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

/** An angle, −π … π. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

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
  /** It has a spot of its own (it was there before the hero came). */
  settled: boolean;
  /** Its health when it last settled down: any less, and somebody is hurting it. */
  calmHp: number;
  /** How many it set out with (its own kind, in its pack). */
  mates: number;
  /** Swarms: which side of the hero it goes in from (null: straight on), and how long it has tried to get there. */
  slot: number | null;
  slotTime: number;
  /** The last wolf of a pack: seconds it still runs (it does so once). */
  flee: number;
  fled: boolean;
  /** Health at the last look, and when it was last hurt. */
  hp: number;
  hurtAt: number;
  /** Bosses: the area of its own (null: the level's `hold`), how long the hero has been out of it (s), and whether they've fought since. */
  area: Area | null;
  /** Seconds until it may jump aside from a shot again, and left of the jump it's in. */
  dodge: number;
  jump: number;
  /** Up a cliff: since when (s), where from, the middle of the tile at its foot, the way up, and how high it is now (m). */
  climb: { t: number; from: { x: number; z: number }; foot: { x: number; z: number }; dx: number; dz: number; y: number } | null;
  /** Knocked off it: how high it still is (m), how fast it falls (m/s), and how long until it tries again (s). */
  drop: { y: number; v: number; rest: number } | null;
  away: number;
  fought: boolean;
}

/** A wolf pack on the hunt: since when, and whose turn it is to go in (until when). */
interface Hunt {
  since: number;
  turns: Map<Enemy, number>;
  last: Map<Enemy, number>;
}

/** Not under the ground. */
const bodily = (s: Enemy): boolean => !s.hidden;

/**
 * The level's monsters: packs placed by the generator wait asleep until the hero comes close
 * (or hits one), then hunt — straight at the hero when in sight, otherwise round the walls along
 * the shortest way.
 */
export class Enemies {
  /** The fallen trees still lying whole, and what to do when a big one breaks one. */
  logs: readonly Log[] = [];
  onBreak?: (log: Log) => void;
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
    return this.all.filter((s) => s.telegraph).map((s) => s.telegraph!);
  }

  /** Places the level's packs, asleep: members stand round the pack's spot. */
  spawnPacks(packs: readonly { x: number; z: number; kinds: readonly EnemyKind[]; boss: boolean; deep?: boolean; captain?: boolean; area?: number }[], obstacles: readonly Circle[]): Enemy[] {
    return packs.flatMap((pack) => {
      const id = this.nextPack++;
      const made = pack.kinds.map((kind, i) => {
        // The boss stands in the middle; the rest in a loose ring.
        const lead = pack.boss && i === 0;
        const a = (i / pack.kinds.length) * Math.PI * 2 + id;
        const d = lead || pack.kinds.length === 1 ? 0 : pack.boss ? 5 : 1.5 + (i % 2) * 1.5;
        const e = createEnemy(kind, pack.x + Math.cos(a) * d, pack.z + Math.sin(a) * d, false, !!pack.captain && i === 0);
        const pos = { x: e.x, z: e.z };
        pushOutOfCircles(pos, e.radius, obstacles);
        clampToArena(pos, e.radius);
        e.setPosition(pos.x, pos.z);
        this.add(e, id, true, pack.deep);
        if (pack.deep) e.doze?.(true);
        if (lead && pack.area) this.brains.get(e)!.area = { x: pack.x, z: pack.z, r: pack.area, round: true };
        return e;
      });
      for (const e of made) this.brains.get(e)!.mates = made.filter((o) => o.kind === e.kind).length;
      return made;
    });
  }

  /** The practice room's showcase: replaces everything with one monster of `kind`, awake and behaving as usual. */
  showcase(kind: EnemyKind, x: number, z: number): Enemy {
    this.clear();
    return this.add(createEnemy(kind, x, z), 0, false);
  }

  /** These are long dead (a saved run is taken up again): gone at once, nothing falls from them. */
  bury(dead: readonly Enemy[]): void {
    for (const e of dead) {
      e.dying = e.removed = true;
      this.group.remove(e.group);
      this.brains.delete(e);
    }
    this.all.splice(0, Infinity, ...this.all.filter((e) => !dead.includes(e)));
  }

  clear(): void {
    for (const s of this.all) this.group.remove(s.group);
    this.all.length = 0;
    this.brains.clear();
    this.weakened.clear();
    this.blinded.clear();
    this.hunts.clear();
    this.field = this.climbs = null;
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

  /** The guardian's own hall: it never leaves it. */
  hold: Area | null = null;
  /** The boss that last gave up and went back to heal (Game says so), and how often that has happened. */
  retreats = 0;
  lastRetreat: Enemy | null = null;

  /** The area `s` keeps to, if it's a boss. */
  private areaOf(s: Enemy, b: Brain): Area | null {
    return s.bossName ? (b.area ?? (SIDE_BOSSES.includes(s.kind) ? null : this.hold)) : null;
  }

  /** Is the hero outside the area this boss keeps to? */
  private outside(s: Enemy, b: Brain): boolean {
    const area = this.areaOf(s, b);
    return !!area && !!this.heroAt && !within(area, this.heroAt);
  }

  /** War camps: a pack that wakes calls the sleeping packs within this many metres (0: none). */
  alarmRadius = 0;
  /** Times the alarm has been raised (Game shows it), and where it was last raised. */
  alarms = 0;
  lastAlarm = { x: 0, z: 0 };

  /** Wakes `e` and its whole pack (it was hit, or saw the hero) — in a war camp, its neighbours too. */
  wake(e: Enemy, spread = true): void {
    const b = this.brains.get(e);
    if (!b?.asleep || (e.alive && this.outside(e, b))) return; // (a boss doesn't stir for somebody outside its area)
    const up = [...this.brains].filter(([o, ob]) => ob.pack === b.pack && ob.asleep && o.alive);
    for (const [, ob] of up) ob.asleep = false;
    for (const [o, ob] of up) if (ob.deep) o.doze?.(false);
    this.takeSides(up);
    if (spread && this.alarmRadius) this.raiseAlarm(e, this.alarmRadius);
    else if (spread && foeWits() >= CLEVER.help) this.raiseAlarm(e, CLEVER.call, true);
  }

  /** Wakes the sleeping packs within `radius` of `e` (`quietly`: no horn blows). */
  private raiseAlarm(e: Enemy, radius: number, quietly = false): void {
    let raised = false;
    // The guardian's pack keeps to its hall: the alarm doesn't reach it.
    const guardianPacks = new Set([...this.brains].filter(([o]) => o.bossName).map(([, ob]) => ob.pack));
    for (const [o, ob] of this.brains) {
      if (!ob.asleep || !o.alive || (quietly && (ob.deep || HABITS[o.kind]?.still)) || guardianPacks.has(ob.pack) || Math.hypot(o.x - e.x, o.z - e.z) > radius) continue;
      this.wake(o, false); // one call each: the alarm doesn't run through the whole camp
      raised = true;
    }
    if (raised && !quietly) {
      this.alarms++;
      this.lastAlarm = { x: e.x, z: e.z };
    }
  }

  /** The ends of a line go round the hero's sides, once foes are clever enough. */
  private flank(up: [Enemy, Brain][], h: { x: number; z: number }): void {
    const line = up.filter(([o]) => HABITS[o.kind]?.tactic === 'line');
    if (line.length < 3 || foeWits() < CLEVER.flank) return;
    const mid = Math.atan2(line.reduce((n, [o]) => n + o.x - h.x, 0), line.reduce((n, [o]) => n + o.z - h.z, 0));
    line.sort(([a], [c]) => wrap(Math.atan2(a.x - h.x, a.z - h.z) - mid) - wrap(Math.atan2(c.x - h.x, c.z - h.z) - mid));
    for (const [[, ob], side] of [[line[0], -1], [line[line.length - 1], 1]] as const) [ob.slot, ob.slotTime] = [mid + side * 1.8, 0];
  }

  /** Swarms: each takes its own side of the hero, whoever is furthest left going furthest round to the left. */
  private takeSides(up: [Enemy, Brain][]): void {
    const h = this.heroAt;
    if (!h) return;
    this.flank(up, h);
    const swarm = up.filter(([o]) => HABITS[o.kind]?.tactic === 'swarm');
    if (swarm.length < 3) return;
    const bearing = (o: Enemy) => Math.atan2(o.x - h.x, o.z - h.z);
    const mid = Math.atan2(swarm.reduce((n, [o]) => n + Math.sin(bearing(o)), 0), swarm.reduce((n, [o]) => n + Math.cos(bearing(o)), 0));
    swarm.sort(([a], [c]) => wrap(bearing(a) - mid) - wrap(bearing(c) - mid));
    swarm.forEach(([, ob], i) => {
      ob.slot = mid + (i - (swarm.length - 1) / 2) * ((Math.PI * 2) / swarm.length);
      ob.slotTime = 0;
    });
  }

  private time = 0;
  private readonly hunts = new Map<number, Hunt>();

  /** Back to sleep on its spot: until it's hurt again, or the hero comes near. */
  private settle(s: Enemy, b: Brain): void {
    b.asleep = true;
    b.calmHp = s.hp;
    b.stroll = null;
    b.slot = null;
    this.hunts.delete(b.pack);
    if (b.deep) s.doze?.(true);
  }

  /**
   * What it does as one of its group instead of coming straight on: a point far off in the direction it
   * should go (so nothing attacks thin air on the way), or null. Only in sight of the hero.
   */
  private groupMove(s: Enemy, b: Brain, hero: { x: number; z: number }): THREE.Vector3 | null {
    const habit = HABITS[s.kind];
    if (!habit || s.bossName || s.harmless) return null;
    const [dx, dz] = [s.x - hero.x, s.z - hero.z];
    const d = Math.hypot(dx, dz);
    const bearing = Math.atan2(dx, dz);
    /** Toward the point `r` m from the hero at `angle` round them. */
    const toward = (angle: number, r: number) => {
      const [gx, gz] = [hero.x + Math.sin(angle) * r - s.x, hero.z + Math.cos(angle) * r - s.z];
      const len = Math.hypot(gx, gz) || 1;
      return this.far.set(s.x + (gx / len) * 300, 0, s.z + (gz / len) * 300);
    };
    if ((habit.tactic === 'swarm' || habit.tactic === 'line') && b.slot !== null) {
      const off = wrap(b.slot - bearing);
      if (Math.abs(off) < SWARM.near || b.slotTime > SWARM.tries || d > 24) b.slot = null;
      else return toward(bearing + THREE.MathUtils.clamp(off, -0.7, 0.7), Math.max(5, d * 0.8));
    }
    if (habit.tactic === 'shield' && d > 5.5) {
      // Between the hero and whoever it guards.
      const ward = [...this.brains].find(([o, ob]) => ob.pack === b.pack && o.alive && o !== s && (o.kind === 'shaman' || o.kind === 'orcarcher'))?.[0];
      if (ward) {
        const [wx, wz] = [hero.x - ward.x, hero.z - ward.z];
        const w = Math.hypot(wx, wz) || 1;
        const [gx, gz] = [ward.x + (wx / w) * Math.min(3.5, w / 2) - s.x, ward.z + (wz / w) * Math.min(3.5, w / 2) - s.z];
        const len = Math.hypot(gx, gz);
        if (len > 1) return this.far.set(s.x + (gx / len) * 300, 0, s.z + (gz / len) * 300);
        s.slow = Math.min(s.slow, 0.05); // (there: it stands, facing the hero)
      }
    }
    if (habit.tactic === 'line' && d > 5) {
      // Whoever is ahead waits for the rest.
      let [sum, n] = [0, 0];
      for (const [o, ob] of this.brains) {
        if (ob.pack !== b.pack || !o.alive || o.harmless || HABITS[o.kind]?.tactic !== 'line') continue;
        sum += Math.min(d + 8, Math.hypot(o.x - hero.x, o.z - hero.z));
        n++;
      }
      if (d < sum / n - 1.2) s.slow = Math.min(s.slow, 0.5);
    }
    if (habit.tactic === 'pack' && b.mates > 1) {
      const pack = [...this.brains].filter(([o, ob]) => ob.pack === b.pack && o.alive && o.kind === s.kind).map(([o]) => o);
      if (pack.length === 1) {
        if (!b.fled) [b.fled, b.flee] = [true, habit.fetch ? PACK.flee : PACK.shy];
        return b.flee > 0 ? toward(bearing, d + 50) : null;
      }
      let hunt = this.hunts.get(b.pack);
      if (!hunt) this.hunts.set(b.pack, (hunt = { since: this.time, turns: new Map(), last: new Map() }));
      if (this.time - hunt.since < PACK.greet) return null;
      for (const [o, until] of hunt.turns) if (!o.alive || o.harmless || until < this.time) (hunt.turns.delete(o), hunt.last.set(o, this.time));
      if (hunt.turns.size < (pack.length >= 4 ? 2 : 1)) {
        // The one that has waited longest.
        const waited = (o: Enemy) => hunt.last.get(o) ?? -1;
        const next = pack.filter((o) => !hunt.turns.has(o) && !o.harmless).sort((p, q) => waited(p) - waited(q))[0];
        if (next) hunt.turns.set(next, this.time + PACK.turn);
      }
      if (hunt.turns.has(s)) return null;
      s.slow = Math.min(s.slow, 0.8);
      return toward(bearing + (b.pack % 2 ? 0.5 : -0.5), PACK.ring);
    }
    return null;
  }

  /** How big the hero is (0: goes through foes just now, in a leap or a charge; Game sets it before every update). */
  heroRadius = 0;

  /** The foes in the hero's way at `p`. */
  bodies(p: { x: number; z: number }): Circle[] {
    return this.all.filter((s) => s.alive && bodily(s) && Math.abs(s.x - p.x) < 6 && Math.abs(s.z - p.z) < 6 && !outOfReach(s, p));
  }

  /** The hero's shots in the air (Game sets it before every update). */
  shots: readonly { x: number; z: number; dirX: number; dirZ: number }[] = [];
  /** Which way the hero is going (m/s), smoothed. */
  private readonly heroGoes = { x: 0, z: 0 };

  /** A nimble foe jumps aside from a shot about to hit it (at most now and then; never in the middle of an attack). */
  private sidestep(s: Enemy, b: Brain, dt: number): void {
    const D = CLEVER.dodge;
    if (b.jump > 0) {
      b.jump = Math.max(0, b.jump - dt);
      s.raise(s.alive ? 0.45 * Math.sin((Math.PI * b.jump) / D.time) : 0);
      return;
    }
    b.dodge = Math.max(0, b.dodge - dt);
    const wits = foeWits();
    if (b.dodge > 0 || !wits || !HABITS[s.kind]?.nimble || s.busy || s.harmless || s.stunned || s.slow < 0.7) return;
    for (const a of this.shots) {
      const [dx, dz] = [s.x - a.x, s.z - a.z];
      const along = dx * a.dirX + dz * a.dirZ;
      const off = dx * a.dirZ - dz * a.dirX; // (which side of the shot's line it stands on)
      if (along < 1 || along > D.sees || Math.abs(off) > s.radius + 0.5) continue;
      if (Math.random() > wits) {
        b.dodge = D.missed;
        return;
      }
      const side = off < 0 ? -1 : 1;
      const [x, z] = [a.dirZ * side, -a.dirX * side];
      const go = walkMap().clear(s.x + x * D.far, s.z + z * D.far, s.radius) ? 1 : -1;
      s.shove(x * go, z * go, D.far);
      b.dodge = D.every;
      b.jump = D.time;
      return;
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
    return (s.captain ? CAPTAIN.power : 1) * (1 - (this.weakened.get(s)?.by ?? 0));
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
    this.brains.set(e, { pack, asleep, deep, home: { x: e.x, z: e.z }, stroll: null, rest: Math.random() * 3, sees: false, waypoint: null, settled: asleep, calmHp: e.hp, mates: 1, slot: null, slotTime: 0, flee: 0, fled: false, hp: e.hp, hurtAt: -99, at: { x: e.x, z: e.z }, look: 0.5, round: 0, side: 1, tries: 0, area: null, away: 0, fought: false, dodge: 0, jump: 0, climb: null, drop: null });
    return e;
  }

  /**
   * An unaware monster strolls between spots near where it started, resting a moment at each.
   * Guardians hold their ground. It walks (slowly) by aiming at a point far beyond the spot, so it
   * never mistakes the spot for a foe.
   */
  private roam(s: Enemy, b: Brain, dt: number, heroDist: number, obstacles: readonly Circle[]): void {
    if (s.bossName || heroDist > ROAM_NEAR || HABITS[s.kind]?.still) return;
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
  private summon(kind: EnemyKind, x: number, z: number, count: number, obstacles: readonly Circle[], pack: number, small = false): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random();
      const e = createEnemy(kind, x + Math.cos(a) * (small ? 0.9 : 3.5), z + Math.sin(a) * (small ? 0.9 : 3.5), small);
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

  /** The way to the hero for those who climb cliffs, and where they can (worked out again on another level, or when something stands there that didn't). */
  private climbs: Int32Array | null = null;
  private climbTile = -1;
  private sides: { map: WalkMap; count: number; at: Uint8Array } | null = null;

  /** `climbs`, once it's needed. */
  private climbWay(target: { x: number; z: number }, obstacles: readonly Circle[]): Int32Array {
    const map = walkMap();
    if (this.sides?.map !== map || this.sides.count !== obstacles.length) {
      this.sides = { map, count: obstacles.length, at: climbSides(map, obstacles) };
      this.climbs = null;
    }
    if (!this.climbs || this.climbTile !== this.fieldTile) this.climbs = map.climbField(target.x, target.z, this.sides.at, CLIMB_COST);
    this.climbTile = this.fieldTile;
    return this.climbs;
  }

  /** At the foot of a cliff that's its way to the hero: up it, once there's room on the wall. */
  private startClimb(s: Enemy, b: Brain): void {
    if (b.drop || s.harmless || s.busy || s.stunned || !this.climbs || !this.sides) return;
    const map = walkMap();
    const up = map.climbFrom(this.climbs, s.x, s.z, this.sides.at, CLIMB_COST);
    if (!up) return;
    const foot = map.centre(map.col(s.x), map.row(s.z));
    for (const [o, ob] of this.brains) if (o !== s && ob.climb && Math.hypot(ob.climb.foot.x - foot.x, ob.climb.foot.z - foot.z) < CLIMB_GAP) {
      s.slow = Math.min(s.slow, 0.05); // (it waits its turn)
      return;
    }
    b.climb = { t: 0, from: { x: s.x, z: s.z }, foot, dx: up.x, dz: up.z, y: 0 };
  }

  /** On up the cliff, or off it: stunned, pushed or scared, it falls to the foot. */
  private climbOn(s: Enemy, b: Brain, dt: number): void {
    const storey = walkMap().storey;
    if (b.climb && storey) {
      const c = b.climb;
      const { time, floats } = CLIMBERS[s.kind]!;
      if (!s.alive || s.harmless || s.stunned || (c.t > 0 && !s.climbing)) {
        s.climbing = b.climb = null;
        // (The dead fall by themselves.)
        if (s.alive) b.drop = { y: c.y, v: 0, rest: CLIMB_REST };
      } else {
        c.t += dt;
        s.climbing = climbAt(storey, Math.min(1, c.t / time), c.from, c.foot, c.dx, c.dz, floats);
        c.y = s.climbing.y;
        if (c.t >= time) {
          s.setPosition(s.climbing.x, s.climbing.z);
          s.raise(0);
          s.climbing = b.climb = null;
          b.at = { x: s.x, z: s.z };
          b.waypoint = null;
        }
      }
    }
    if (b.drop) {
      const d = b.drop;
      if (d.y > 0) {
        d.v += 20 * dt;
        d.y = Math.max(0, d.y - d.v * dt);
        s.raise(d.y);
      }
      if ((d.rest -= dt) <= 0 || !s.alive) b.drop = null;
    }
  }

  /** The next step round the walls to the hero, from (x, z). */
  wayToHero(x: number, z: number, radius: number): { x: number; z: number } | null {
    return this.field && walkMap().nextWaypoint(this.field, x, z, radius);
  }

  update(dt: number, target: THREE.Vector3, obstacles: readonly Circle[], hero: THREE.Vector3 = target): { spits: Spit[]; strikes: Strike[] } {
    const map = walkMap();
    this.step++;
    this.time += dt;
    if (this.heroAt && dt > 0) {
      const [vx, vz] = [(hero.x - this.heroAt.x) / dt, (hero.z - this.heroAt.z) / dt];
      const k = Math.hypot(vx, vz) > 20 ? 0 : Math.min(1, dt * 6); // (a leap or a teleport isn't a heading)
      this.heroGoes.x += (vx - this.heroGoes.x) * k;
      this.heroGoes.z += (vz - this.heroGoes.z) * k;
    }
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
      // A boss keeps to its area. When the hero leaves it, it gives up, goes back and heals.
      const area = this.areaOf(s, b);
      const out = s.alive && this.outside(s, b);
      const before = b.away;
      b.away = out ? b.away + dt : 0;
      const givenUp = out && (b.asleep || b.away > AWAY.after);
      if (givenUp) {
        s.recover?.(s.maxHp * AWAY.heal * dt);
        b.calmHp = s.hp;
        if (b.fought && before <= AWAY.after) {
          b.fought = false;
          this.retreats++;
          this.lastRetreat = s;
        }
      } else if (area && !out && !b.asleep) b.fought = true;
      if (b.asleep && givenUp) continue;
      if (b.asleep && !s.alive) {
        // Killed before it noticed anything: its pack wakes, and it falls like any other.
        this.wake(s);
        b.asleep = false;
      }
      if (b.asleep) {
        const d = Math.hypot(hero.x - s.x, hero.z - s.z);
        const notice = HABITS[s.kind]?.wake ?? WAKE_RANGE;
        if ((this.step + s.id) % THINK_EVERY === 0 && (s.hp < b.calmHp || (b.deep ? d < TIPTOE + s.radius : d < Math.min(HEAR_RANGE, notice) || (d < notice && map.lineOfSight(s, hero))))) {
          this.wake(s); // hurt, heard or seen
        } else {
          if (b.deep) continue;
          this.roam(s, b, dt, d, obstacles);
          continue;
        }
      }
      const climbs = map.storey && s.alive && CLIMBERS[s.kind] ? this.climbWay(target, obstacles) : null;
      if (s.alive && ((this.step + s.id) % THINK_EVERY === 0 || dt === 0)) {
        b.sees = map.raycast(s.x, s.z, target.x, target.z, Math.min(0.6, s.radius * 0.7)) === null;
        // (To or from high ground, archers shoot; some climb; the rest go round by the ramp.)
        if (!b.sees && !climbs && s instanceof Monster && outOfReach(s, target)) b.sees = Math.hypot(s.x - target.x, s.z - target.z) < s.shoots && map.lineOfSight(s, target);
        if (climbs) b.waypoint = null;
        if (!b.sees) b.waypoint = map.nextWaypoint(climbs ?? this.field, s.x, s.z, s.radius);
      }
      if (s.hp < b.hp) b.hurtAt = this.time;
      b.hp = s.hp;
      b.slotTime += dt;
      // The last wolf has run far enough; a plant or a snake is back on its spot.
      if (b.flee > 0 && s.alive && ((b.flee -= dt) <= 0 || Math.hypot(s.x - hero.x, s.z - hero.z) > PACK.away)) {
        b.flee = 0;
        b.home = { x: s.x, z: s.z };
        const fetch = HABITS[s.kind]?.fetch;
        if (fetch) this.raiseAlarm(s, fetch);
        else if (Math.hypot(s.x - hero.x, s.z - hero.z) > WAKE_RANGE) {
          this.settle(s, b);
          continue;
        }
      }
      const leash = HABITS[s.kind]?.leash;
      const homeward = givenUp || !!leash && b.settled && s.alive && !s.harmless && this.time - b.hurtAt > ANGRY && Math.hypot(hero.x - b.home.x, hero.z - b.home.z) > leash;
      if (homeward && Math.hypot(s.x - b.home.x, s.z - b.home.z) < 1.5) {
        this.settle(s, b);
        continue;
      }
      let goal = target;
      let prey: THREE.Vector3 | null = null;
      const lure = s.alive && !s.bossName ? (this.lure?.(s) ?? null) : null;
      if (lure) goal = this.far.set(lure.x, 0, lure.z);
      else if (homeward) {
        const [hx, hz] = [b.home.x - s.x, b.home.z - s.z];
        const len = Math.hypot(hx, hz) || 1;
        goal = this.far.set(s.x + (hx / len) * 300, 0, s.z + (hz / len) * 300);
      } else if (s.alive && b.sees && !s.blind) {
        goal = this.groupMove(s, b, target) ?? target;
        if (goal !== target && HABITS[s.kind]?.tactic === 'pack' && b.flee <= 0) prey = target;
        const far = Math.hypot(target.x - s.x, target.z - s.z);
        if (goal === target && target === hero && far > CLEVER.ahead.from && !s.bossName && !s.busy && !(s instanceof Monster && s.shoots)) {
          // Cutting the hero off instead of running after them.
          const t = Math.min(CLEVER.ahead.most, far / 14) * foeWits();
          goal = this.far.set(target.x + this.heroGoes.x * t, 0, target.z + this.heroGoes.z * t);
        }
      }
      else if (s.alive && !b.sees && b.waypoint) {
        // Out of sight: head round the walls. The goal is set far along that way, so nothing
        // attacks thin air on the way.
        const dx = b.waypoint.x - s.x;
        const dz = b.waypoint.z - s.z;
        const len = Math.hypot(dx, dz) || 1;
        goal = this.far.set(s.x + (dx / len) * 300, 0, s.z + (dz / len) * 300);
      }
      if (s.alive && !b.climb && this.wedged(s, b, goal, dt, obstacles)) {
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
      s.prey = prey;
      if (!s.harmless) s.slow *= foeSpeed();
      if (climbs && !b.climb && !b.sees && !lure && !homeward) this.startClimb(s, b);
      if (b.climb || b.drop) this.climbOn(s, b, dt);
      if (!b.climb && !b.drop?.y) this.sidestep(s, b, dt);
      const power = this.power(s);
      const was = { x: s.x, z: s.z };
      // The big go through fallen trees; the rest go round.
      const heavy = s.radius >= BREAKS && this.logs.length > 0;
      if (heavy && s.alive) for (const l of [...this.logs]) {
        const { along, off } = fromLog(l, s);
        if (Math.abs(off) < s.radius + l.high / 2 + 0.1 && Math.abs(along) < l.long / 2 + s.radius) this.onBreak?.(l);
      }
      for (const spit of s.update(dt, goal, this.all, heavy ? obstacles.filter((o) => !o.log) : obstacles)) spits.push(power !== 1 || s.blind ? { ...spit, power, wild: s.blind } : spit);
      if (this.heroRadius && s.alive && !b.climb && bodily(s) && !outOfReach(s, hero)) {
        // It doesn't walk into the hero, either.
        const at = { x: s.x, z: s.z };
        if (partBodies(at, s.radius, { x: hero.x, z: hero.z, radius: this.heroRadius }, dt)) {
          pushOutOfCircles(at, s.radius, obstacles);
          clampToArena(at, s.radius);
          s.setPosition(at.x, at.z);
        }
      }
      const now = { x: s.x, z: s.z };
      if (map.storey && !b.climb && Math.hypot(now.x - was.x, now.z - was.z) < 2 && keepSide(now, was)) s.setPosition(now.x, now.z);
      if (area && s.alive && !within(area, s)) {
        const { x, z, r } = area;
        const most = r - 0.05;
        const far = Math.hypot(s.x - x, s.z - z);
        if (area.round) s.setPosition(x + ((s.x - x) / far) * most, z + ((s.z - z) / far) * most);
        else s.setPosition(Math.min(x + most, Math.max(x - most, s.x)), Math.min(z + most, Math.max(z - most, s.z)));
      }
      if (s.strike) strikes.push({ ...s.strike, wild: s.blind, damage: s.strike.damage * power, from: { x: s.x, z: s.z, r: s.radius } });
      if (s.summon) {
        this.summon(s.summon.kind, s.x, s.z, s.summon.count, obstacles, b.pack, s.summon.small);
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
