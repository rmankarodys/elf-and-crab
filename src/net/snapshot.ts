import type { InvState, StockEntry } from '../game/inventory';
/**
 * World snapshots streamed from the hero (who runs the game) to the familiar's tablet, plus the
 * interpolation the tablet uses to render smoothly between them. Pure; unit tested.
 * Arrays instead of objects for the many-entity lists keep each snapshot small.
 */

import { PART_KINDS } from '../game/spoils';
import { walkMap } from '../game/combat';
import { raised } from '../world/storey';
import type { ZoneTuple } from '../game/zones';
import type { TelegraphTuple } from '../game/telegraph';
import type { RunPhase } from '../world/rooms';

export type GameState = 'ready' | 'playing' | 'paused' | 'over' | 'won';

export { ENEMY_KIND_LIST as SLIME_KIND_CODES } from '../game/enemyKinds';
export const POWER_CODES = ['multishot', 'rapid', 'pierce', 'shield', 'heart', 'swift'] as const;
/** Pickup codes on the wire: the power-ups (0–4), then loot. Append only. */
export const PICKUP_CODES = [...POWER_CODES, 'gold', 'book', 'item_common', 'item_rare', 'item_epic', 'potion_health', 'potion_mana', 'scroll_fireEnchant', 'scroll_iceEnchant', 'scroll_electricEnchant', 'scroll_fireball', 'scroll_meteor', 'scroll_tidalWave', 'scroll_storm', 'scroll_haste', 'scroll_overcharge', 'scroll_thunderbolt', 'scroll_gust', 'scroll_skyDrop', 'scroll_stoneSkin', 'scroll_rockWall', 'scroll_petrify', 'scroll_flash', 'scroll_healingCircle', 'scroll_secondChance', 'scrap', ...PART_KINDS.map((k) => `part_${k}` as const)] as const; // append only

/** Words shown over someone's head (index = wire code: append only). */
export const WORDS = ['Headshot!', 'Dodged!', 'Blocked!', 'Poisoned!', 'Close one!'] as const;

/** Any enemy: see EnemyTuple in game/enemies.ts. */
export type SlimeTuple = [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number?, number?];
/** [poolIndex, x, z, yaw, pierce(0/1)] */
export type ArrowTuple = [number, number, number, number, number, number, number];
/** [poolIndex, x, z, projectile kind, height above the land] */
export type GlobTuple = [number, number, number, number, number];
/** [id, power, x, z, visible (0/1; 2: better than what the hero wears), which gear (gearCode, gearModels.ts)] */
export type PickupTuple = [number, number, number, number, number, number?];

export interface HeroState {
  /** Which hero (index into HERO_CLASSES). */
  c?: number;
  /** The weapon type in hand (index into WEAPON_TYPES; -1 none). */
  wt?: number;
  x: number;
  z: number;
  /** Facing yaw. */
  f: number;
  /** Ground speed. */
  s: number;
  /** Direction of travel yaw. */
  m: number;
  /** Aiming (0/1). */
  a: number;
  /** Dashing (0/1). */
  d: number;
  /** Visible (0 while blinking after a hit). */
  /** 0: just hurt, and can't be again for a moment (drawn with a glow). */
  v: number;
  /** Height off the ground (a leap). */
  y?: number;
  /** On a rope: how much of him hangs on it (0 … 1), and how far up it he is (m). On anything else, which (CLIMBS), and how high it is (m). */
  cl?: [number, number, number?, number?];
  /** The glow of a skill's effect (a colour). */
  u?: number;
  /** The weapon's enchantment s, as bits (bit i: ENCHANT_KEYS[i]). */
  en?: number;
  /** Inside the iguana's Jade Ward: 1. */
  w?: number;
  /** Stone Skin: slabs left. */
  sk?: number;
  /** What ails the hero (AIL bits, alive.ts). */
  st?: number;
  /** Spells the Mage keeps in reserve: their colours. */
  rs?: number[];
  /** The spell being charged (SPELL_KEYS), and how far along (0 … 1). */
  cg?: [number, number];
  /** Second Chance is on: 1. */
  ch?: 1;
  /** The hero is a werebear: 1. */
  wb?: 1;
  /** The hero is in the Steam Robot: what's left of its health (0 … 1). */
  rb?: number;
  /** The hero is the Mountain King, a giant: 1. */
  mk?: 1;
}

export interface FamState {
  /** Creature: index into FAMILIAR_KINDS. */
  k: number;
  x: number;
  z: number;
  /** Heading yaw. */
  h: number;
  s: number;
  /** Height above the floor (pouncing). */
  y: number;
  /** On the hero's back. */
  r?: 1;
  /** Its health and the most it can have; how it's played (FAMILIAR_MODES). */
  hp: number;
  mx: number;
  m: number;
  /** Down: how near it is to getting up (0..1). */
  d?: number;
}

/** One-off things that happened, so the tablet can play effects and sounds. */
export type GameEvent =
  | { e: 'splat'; x: number; z: number; c: number; big: boolean }
  /** `h`: a heavy blow. */
  | { e: 'hit'; x: number; z: number; c: number; h?: 1 }
  | { e: 'spit' }
  | { e: 'twang' }
  | { e: 'glob'; x: number; z: number; k?: number }
  /** A familiar spell went off (id: index into SPELL_IDS). */
  | { e: 'spell'; id: number; x: number; z: number; h?: number; d?: number }
  | { e: 'bite' }
  | { e: 'land'; x: number; z: number }
  | { e: 'heal'; x: number; z: number }
  /** The familiar creature appeared / changed / left. */
  | { e: 'poof'; x: number; z: number }
  /** fam: the familiar grabbed it (at x, z); the elf's own burst comes as a second event. */
  | { e: 'pickup'; p: number; x: number; z: number; fam?: number }
  | { e: 'hurt'; /** A blow, pushing the hero that way (none: a sting). */ d?: [number, number] }
  /** A damage number (k: NUMBER_CODES). */
  | { e: 'num'; x: number; y: number; z: number; n: number; k: number }
  | { e: 'shield'; x: number; z: number }
  /** The hero's skill animation (k: MOVES), and a word over someone's head (w: WORDS). */
  | { e: 'move'; k: number }
  | { e: 'word'; w: number; x: number; y: number; z: number }
  | { e: 'banner'; text: string }
  | { e: 'slam'; x: number; z: number; r: number }
  /** A coloured ring (an orc shaman healing its friends). */
  | { e: 'ring'; x: number; z: number; r: number; c: number }
  | { e: 'door' }
  /** A coloured burst of sparks (an elf spell). */
  | { e: 'burst'; x: number; z: number; c: number; n: number }
  /** Loot picked up: k 0 gold (n coins), 1 a spell scroll or book (t: what it taught), 2 gear or a potion (t: what), 3 a monster's part (t: its name). */
  | { e: 'loot'; k: number; x: number; z: number; n: number; t?: string }
  /** Sarcophagus prop `i` burst open (the dead rise). */
  | { e: 'shade' }
  /** Lamp, net or bell `i` of the level's was struck (hangings.ts). */
  | { e: 'hang'; i: number }
  /** A brazier, a boiler, a tent… was struck: which, and which way (strikeCode, reacting.ts). */
  | { e: 'prop'; i: number }
  | { e: 'ambush'; i: number; x: number; z: number }
  /** Something worth a note on the tablet too (a landmark seen). */
  | { e: 'note'; t: string }
  /** Chest `i` (in the level's list) was opened. */
  | { e: 'chest'; i: number }
  /** Lightning leaps from one foe to another. */
  | { e: 'zap'; x: number; z: number; x2: number; z2: number }
  /** A meteor comes down on (x, z), radius r, in t seconds. */
  | { e: 'meteor'; x: number; z: number; r: number; t: number }
  /** The hero's wave: from (x, z) towards h, w wide, l long (i: ice water). */
  | { e: 'wave'; x: number; z: number; h: number; w: number; l: number; i?: 1 }
  /** A storm around the hero, radius r, for t seconds (i: hail). */
  | { e: 'storm'; r: number; t: number; i?: 1 }
  /** The hero's blast of wind: from (x, z) towards h, r long. */
  | { e: 'gust'; x: number; z: number; h: number; r: number }
  /** Foes within r of (x, z) go up in the air, and come down after t seconds. */
  | { e: 'skydrop'; x: number; z: number; r: number; t: number }
  /** Rock Wall `i`: its rocks [x, z, x, z…], standing for t seconds; and it's smashed. */
  | { e: 'rocks'; i: number; p: number[]; t: number }
  | { e: 'smash'; i: number }
  /** Everyone within r of (x, z) turns to stone; and stone of size r shatters. */
  | { e: 'petrify'; x: number; z: number; r: number }
  | { e: 'shatter'; x: number; z: number; r: number }
  /** The Mage's Mana Blast, r metres round (x, z). */
  | { e: 'manablast'; x: number; z: number; r: number }
  /** Claws across the front of (x, z) towards h: r metres, a radians either side (me: the hero's own). */
  | { e: 'claws'; x: number; z: number; h: number; r: number; a: number; me?: 1 }
  /** A bear's roar out of (x, z), r metres, coloured c (q: quiet). */
  | { e: 'roar'; x: number; z: number; r: number; c: number; q?: 1 }
  /** The ground cracks open from (x, z) towards h, for r metres. */
  | { e: 'crack'; x: number; z: number; h: number; r: number }
  /** Steam bursts from (x, z) towards h, for r metres. */
  | { e: 'steam'; x: number; z: number; h: number; r: number }
  /** The Mage blinks from (x, z) to (x2, z2). */
  | { e: 'blink'; x: number; z: number; x2: number; z2: number }
  /** Light bursts r metres out of (x, z), blinding; and the hero comes back from the dead there. */
  | { e: 'flash'; x: number; z: number; r: number }
  | { e: 'revive'; x: number; z: number; r: number }
  /** Lightning from the sky on (x, z) (b: a huge bolt). */
  | { e: 'strike'; x: number; z: number; b?: 1 }
  /** Someone of radius r frozen at (x, z) for t seconds. */
  | { e: 'freeze'; x: number; z: number; r: number; t: number }
  /** A Rune Seal answer: right (1) or wrong (0); done 1 when the seal breaks. */
  | { e: 'riddle'; ok: number; done?: number }
  /** Team play (teamplay.ts): a combo (n: the chain), a shout-out, a ping (k: PING_KINDS), the familiar's ultimate (k: FAMILIAR_KINDS), its highlights card. */
  | { e: 'combo'; x: number; z: number; n: number }
  | { e: 'toast'; t: string; c: number }
  | { e: 'ping'; k: number; x: number; z: number }
  /** The familiar is hit (0), goes down (1), gets up (2). */
  | { e: 'fam'; k: 0 | 1 | 2; x: number; z: number }
  | { e: 'ult'; k: number; x: number; z: number; h: number }
  | ({ e: 'card' } & HighlightsCard);

/** The familiar's highlights (a level's or the run's), as shown on both screens. */
export interface HighlightsCard {
  name: string;
  emoji: string;
  heading: string;
  title: string;
  icon: string;
  stuns: number;
  saves: number;
  combos: number;
  gold: number;
  ultimates: number;
}

export interface Snapshot {
  /** Hero simulation time, seconds. */
  t: number;
  state: GameState;
  hero: HeroState;
  fam: FamState | null;
  slimes: SlimeTuple[];
  arrows: ArrowTuple[];
  globs: GlobTuple[];
  pickups: PickupTuple[];
  zones: ZoneTuple[];
  /** Room index (0-based), wave within the room, and where the run is (fighting / door open / walking through). */
  room: number;
  /** The level's seed: the familiar's tablet generates the same level from it. */
  lvl?: number;
  /** The party is in the outpost beyond the exit gate. */
  op?: 1;
  /** The secret passage out of the throne room hasn't been found yet. */
  hid?: 1;
  /** The party has seen that the Great Bridge is broken: the way on is the rope. */
  wo?: 1;
  /** The next level and its seed, to build ahead of time. */
  nx?: [number, number];
  /** The level's fallen trees that are broken, as bits. */
  lb?: number;
  rw: number;
  phase: RunPhase;
  /** 1 in the practice room (code TEST). */
  practice?: number;
  /** Room whose intro card is up (-1: none). */
  card: number;
  /** Rune Seal on the exit door: the riddle to solve (a op b), the choices, solved so far / needed. */
  rid?: { a: number; op: string; b: number; c: number[]; n: number; t: number; /** wrong answers so far */ m?: number; /** a picture riddle: what to look at, and the pictures to choose from */ lk?: string[]; fc?: string[]; /** 1: Sir Aldric's rune stones (Q02), not the door's seal */ k?: number };
  /** Q02 The Knight Who Would Not Rest: [state (KNIGHT_STATES), runes broken, blade taken 0..1]. */
  knight?: number[];
  /** The current boss or mini-boss, while it lives. */
  /** `r`: what it resists, ready to show. */
  boss: { hp: number; max: number; name: string; r?: string } | null;
  /** What music fits (MUSIC_ZONES); absent: the normal one. */
  mz?: number;
  /** Warning rings for attacks about to land. */
  tels: TelegraphTuple[];
  wave: number;
  remaining: number;
  health: number;
  maxHealth: number;
  score: number;
  /** The party's gold. */
  gold?: number;
  /** Chests opened so far (bit i: chest i). */
  ch?: number;
  /** The exit is rune-sealed, waiting for the familiar to come to the door. */
  seal?: number;
  /** Sarcophagi that have burst open (prop indices). */
  amb?: number[];
  /** The Wildkeeper's animals (pack.ts, Animal.tuple). */
  pack?: number[][];
  /** The Mechanic's turrets (turrets.ts, Turret.tuple). */
  tu?: number[][];
  /** The familiar's power meter (0–100), and its ultimate while it lasts: [kind (FAMILIAR_KINDS), size]. */
  pw?: number;
  ult?: [number, number];
  /** The two cards the familiar may choose from: [card (CARD_IDS), times taken, card, times taken]. */
  up?: number[];
  /** Q01 The Lantern Fox: [state (FOX_STATES index), kit x, z, yaw, speed]. */
  fox?: number[];
  /** The level's places (annexes.ts), in order: [state (PLACE_STATES), foes left, chest opened, view seen] each, then the whole clutches of eggs (bits). */
  sq?: number[][]; // the side quests (src/quests), in the level's order: [stage, …what each needs]
  an?: number[];
  /** The shadow creature, while it's there: [x, z, yaw, how far up]. */
  sd?: number[];
  /** Which of the level's lamps and nets are down (bits). */
  hg?: number;
  /** Which of its props have been struck down (strikeCode, reacting.ts). */
  pb?: readonly number[];
  /** The ash has stopped (the Ash King is gone). */
  ns?: 1;
  /** Going through a doorway: dark for a moment. */
  cx?: 1;
  /** Q03 Cages of the Orc Fort: [status (CAMP_STATUSES), alarm seconds left, horns down, 3 × cage state (CAGE_STATES), 3 × unlatch progress]. */
  camp?: number[];
  /** A word from the merchant over the wares (quests). */
  note?: string;
  /** The party's experience and the hero's skill levels (Leveling.encode). */
  lv?: number[];
  /** Allies beside the hero (Sir Aldric): [kind (ALLY_KINDS), x, z, yaw, speed, mode, grow] each. */
  allies?: number[][];
  /** The party's gear and bag (sent when it changes). */
  inv?: InvState;
  /** Where the merchant's tent stands, once he's come. */
  mt?: [number, number];
  /** Where the god of magic's statue stands, once it has risen. */
  sh?: [number, number];
  /** The merchant's wares (while the hero trades). */
  shop?: StockEntry[];
  /** [power, secondsLeft] */
  powers: [number, number][];
  /** Familiar spell cooldowns: [spell index, seconds left]. */
  cds: [number, number][];
  ev: GameEvent[];
}

/** Rounds to centimetres / centiradians to keep JSON short. */
export function q(v: number): number {
  return Math.round(v * 100) / 100;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpAngle(a: number, b: number, t: number): number {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * t;
}

/** Entities that jumped further than this between snapshots are snapped, not slid (pool reuse). */
const TELEPORT = 6;

/**
 * State between snapshots `a` and `b` at fraction `t` (0..1). Positions and angles blend;
 * entities are matched by id / pool index; ones present only in `b` appear as in `b`.
 * Events are not interpolated (the caller plays each snapshot's events once).
 */
export function interpolate(a: Snapshot, b: Snapshot, t: number): Snapshot {
  const k = Math.max(0, Math.min(1, t));
  const byId = <T extends [number, ...(number | undefined)[]]>(list: T[]) => new Map(list.map((e) => [e[0], e]));

  const prevSlimes = byId(a.slimes);
  const slimes = b.slimes.map((s) => {
    const p = prevSlimes.get(s[0]);
    if (!p) return s;
    const [x, z] = [lerp(p[2], s[2], k), lerp(p[3], s[3], k)];
    // (Over a cliff's edge the ground jumps up under it: its height is blended as seen from below.)
    const { storey } = walkMap();
    const [was, is] = [raised(storey, p[2], p[3]), raised(storey, s[2], s[3])];
    const y = p[5] || s[5] ? lerp(p[5] + was, s[5] + is, k) - (was === is ? was : raised(storey, x, z)) : 0;
    return [s[0], s[1], x, z, lerpAngle(p[4], s[4], k), y, lerp(p[6], s[6], k), lerp(p[7], s[7], k), lerp(p[8], s[8], k), lerp(p[9], s[9], k), s[10], lerp(p[11], s[11], k), s[12], s[13] ?? 0, s[14] ?? 0, s[15] ?? 0] as SlimeTuple;
  });

  const prevArrows = byId(a.arrows);
  const arrows = b.arrows.map((r) => {
    const p = prevArrows.get(r[0]);
    if (!p || Math.hypot(p[1] - r[1], p[2] - r[2]) > TELEPORT * 2) return r;
    return [r[0], lerp(p[1], r[1], k), lerp(p[2], r[2], k), r[3], r[4], lerp(p[5], r[5], k), r[6]] as ArrowTuple;
  });

  const prevGlobs = byId(a.globs);
  const globs = b.globs.map((g) => {
    const p = prevGlobs.get(g[0]);
    if (!p || Math.hypot(p[1] - g[1], p[2] - g[2]) > TELEPORT) return g;
    return [g[0], lerp(p[1], g[1], k), lerp(p[2], g[2], k), g[3], lerp(p[4], g[4], k)] as GlobTuple;
  });

  const hero: HeroState = {
    ...b.hero,
    x: lerp(a.hero.x, b.hero.x, k),
    z: lerp(a.hero.z, b.hero.z, k),
    f: lerpAngle(a.hero.f, b.hero.f, k),
    m: lerpAngle(a.hero.m, b.hero.m, k),
    s: lerp(a.hero.s, b.hero.s, k),
    ...(a.hero.cl && b.hero.cl && a.hero.cl[2] === b.hero.cl[2] ? { cl: [lerp(a.hero.cl[0], b.hero.cl[0], k), lerp(a.hero.cl[1], b.hero.cl[1], k), ...b.hero.cl.slice(2)] as HeroState['cl'] } : {}),
    ...(a.hero.y || b.hero.y ? { y: lerp(a.hero.y ?? 0, b.hero.y ?? 0, k) } : {}),
  };
  if (Math.hypot(a.hero.x - b.hero.x, a.hero.z - b.hero.z) > TELEPORT) {
    hero.x = b.hero.x;
    hero.z = b.hero.z;
  }

  let fam = b.fam;
  // Pounces cover up to 10 m, so allow a larger jump before treating it as a teleport.
  if (a.fam && b.fam && a.fam.k === b.fam.k && Math.hypot(a.fam.x - b.fam.x, a.fam.z - b.fam.z) <= TELEPORT * 2) {
    fam = {
      ...b.fam,
      x: lerp(a.fam.x, b.fam.x, k),
      z: lerp(a.fam.z, b.fam.z, k),
      h: lerpAngle(a.fam.h, b.fam.h, k),
      s: lerp(a.fam.s, b.fam.s, k),
      y: lerp(a.fam.y, b.fam.y, k),
    };
  }

  // The Wildkeeper's animals glide too (unless one was put somewhere else).
  const pack = b.pack?.map((n) => {
    const o = a.pack?.find((m) => m[0] === n[0]);
    return o && Math.hypot(o[1] - n[1], o[2] - n[2]) <= TELEPORT ? [n[0], lerp(o[1], n[1], k), lerp(o[2], n[2], k), lerpAngle(o[3], n[3], k), ...n.slice(4)] : n;
  });

  const allies = b.allies?.map((n) => {
    const o = a.allies?.find((m) => m[0] === n[0]);
    return o && Math.hypot(o[1] - n[1], o[2] - n[2]) <= TELEPORT ? [n[0], lerp(o[1], n[1], k), lerp(o[2], n[2], k), lerpAngle(o[3], n[3], k), ...n.slice(4)] : n;
  });
  return { ...b, t: lerp(a.t, b.t, k), hero, fam, slimes, arrows, globs, ev: [], ...(pack ? { pack } : {}), ...(allies ? { allies } : {}) };
}

/**
 * Buffers incoming snapshots and answers "what should be on screen now", rendering a little
 * in the past (`delay`) so there's always a pair to blend between despite network jitter.
 */
/** Snapshots the clock-offset estimate looks back over (~1 s at 20 Hz). */
const OFFSET_WINDOW = 20;

export class SnapshotBuffer {
  private readonly items: Snapshot[] = [];
  /** (local clock − hero clock) at each item's arrival. */
  private readonly offsets: number[] = [];
  /**
   * Estimated (local clock − hero clock): the least-delayed arrival among the recent ones. Recent
   * only, so if the hero's clock falls behind (a stall on its side) the estimate catches up
   * instead of leaving us forever "ahead of the newest" — which shows as stepping, not gliding.
   */
  private offset: number | null = null;
  /** How far in the past we show things (s): as little as this connection's unevenness allows. */
  delay: number;
  private readonly least: number;
  private readonly most: number;

  constructor(least = 0.1, most = least) {
    this.delay = this.least = least;
    this.most = most;
  }

  get latest(): Snapshot | null {
    return this.items.at(-1) ?? null;
  }

  push(s: Snapshot, localTime: number): void {
    // A restarted hero clock (new run / reconnect) resets the buffer.
    const last = this.items.at(-1);
    if (last && s.t < last.t - 1) {
      this.items.length = 0;
      this.offsets.length = 0;
    }
    this.items.push(s);
    this.offsets.push(localTime - s.t);
    if (this.items.length > 40) {
      this.items.shift();
      this.offsets.shift();
    }
    const recent = this.offsets.slice(-OFFSET_WINDOW);
    this.offset = Math.min(...recent);
    if (this.most === this.least) return;
    // One update's wait, and what the later ones among the recent were late by.
    const late = recent.sort((x, y) => x - y)[Math.floor(recent.length * 0.9)] - this.offset;
    const want = Math.max(this.least, Math.min(this.most, 0.055 + late));
    this.delay += (want - this.delay) * (want > this.delay ? 0.2 : 0.02); // (quick to wait longer, slow to dare less)
  }

  /** The interpolated snapshot to show at local time `now`, or null before anything arrived. */
  sample(now: number): Snapshot | null {
    if (!this.items.length || this.offset === null) return null;
    const target = now - this.offset - this.delay;
    const items = this.items;
    if (target <= items[0].t) return items[0];
    for (let i = items.length - 1; i > 0; i--) {
      const a = items[i - 1];
      const b = items[i];
      if (a.t <= target && target <= b.t) return interpolate(a, b, (target - a.t) / (b.t - a.t || 1));
    }
    return items[items.length - 1]; // ahead of the newest: hold the latest
  }
}
