import { patchGeometry, standAt } from '../world/hills';
import * as THREE from 'three';
import { Dungeon } from '../world/dungeon';
import { generateLevel, mapTint, type Level } from '../world/levelgen';
import { TRADE_REACH, tentSpot } from '../world/merchant';
import { Ahead } from '../world/ahead';
import { annexAt, ANNEX_ICONS, ANNEX_NAMES, DOOR_REACH, type Annex, type AnnexKind } from '../world/annexes';
import { PlaceSite } from './placeSite';
import { Eggs, heartroot, placeLine, PlaceQuest, PLACES } from './places';
import { FIRE_HEAL, FIRE_REACH, OUTPOST_CALLS, OUTPOST_ICONS, OUTPOST_NAMES } from '../world/outposts';
import { PRAY_REACH } from '../world/shrine';
import { ROOMS, runLabel, type RunPhase } from '../world/rooms';
import { TelegraphRings } from './telegraph';
import { Player, type Arena, type InputMode } from '../player/controls';
import { TouchControls } from '../ui/touch';
import type { Elf } from '../player/elf';
import type { FamiliarBody } from '../player/beasts';
import { Enemies, type Enemy, type EnemyKind, type Strike } from './enemies';
import { Arrows } from './arrows';
import { Globs, PROJECTILES, PROJECTILE_KINDS, type GlobImpact } from './globs';
import { Effects } from './effects';
import { Companion, type Minder } from './companion';
import { FamiliarBadge } from './famBadge';
import { CARD_IDS, FAMILIAR_MODES, Growth, HELP, LITTLE_STEP } from './famlife';
import { ELEMENTAL_ATTACKS, HEALING, HERO, MONSTER_SHOTS, POISON, VICTORY_SCORE_PER_HP } from './balance';
import { BUBBLE_HITS, TONGUE_BOSS_FLINCH, WARD, FAMILIARS, FAMILIAR_KINDS, HOWL_BOSS_FLINCH, HOWL_RAPID_SECONDS, JET, POUNCE_DAMAGE, inJet, SPELLS, SPELL_IDS, SPRING_SLOW, type FamiliarKind, type SpellId } from './familiars';
import { SpringPools, ZONE_FIRE, ZONE_LIGHT, ZONE_POISON, ZONE_SPRING, type ZoneTuple } from './zones';
import { Monster } from './monsters';
import { RESOURCES, Resources, SLOT_COUNT, artifactKeys, keyLabel } from './abilities';
import { DIFFICULTIES, difficulty, scaledDamage } from './difficulty';
import { DamageNumbers, NUMBER_CODES, RESISTED } from './numbers';
import { AutoQuality } from '../ui/quality';
import { reachRoom, recordWin } from './progress';
import { SEAL_RIDDLES, riddleFor, type Riddle } from './riddles';
import { ENEMY_KIND_LIST } from './enemyKinds';
import type { FamiliarCommand } from '../net/protocol';
import { pickAimTarget, walkMap, segmentCircleHit, type Circle } from './combat';
import { fireAmbience } from './ambience';
import { Hud } from '../ui/hud';
import { Minimap } from '../ui/minimap';
import { InventoryPanel } from '../ui/inventory';
import { Sfx } from './audio';
import { HeroStage } from '../ui/heroStage';
import { loadBest, recordRun } from './highscore';
import { ActivePowers, POWER_UPS, pickPowerUp, randomSpawnPoint, spreadDirections, type PowerUpType } from './powerups';
import { Pickups, scrollSpell, type Collected } from './pickups';
import { resist, resistText } from './resists';
import type { HeldMana } from '../ui/vitals';
import { Burns, Charge, ELEMENT_COLOR, HEAVY_BLOW, SPELL_KEYS, chargeTime, ENCHANT_BLOCK, ENCHANT_KEYS, LETTERS, MAX_ENCHANT_LEVELS, MAX_SPELL_LEVEL, SPELLBOOK, SPELL_VALUES, liftHeight, wallRocks, Spellbook, WET, isArea, isEnchant, manaCost, wetFactor, type AreaKey, type DamageType, type EnchantKey, type Letter, type SpellKey, raisePrice, rollSpell } from './spells';
import { SpellFx } from './spellfx';
import { SpellPanel, type SpellView } from '../ui/spellpanel';
import { chestLoot, rollLoot, tierOf, type Drop } from './loot';
import { Inventory, makeGifts, makeStock, type InvOp, type StockEntry } from './inventory';
import { FISTS, HEROES, RACES, HERO_CLASSES, PREFERRED_BONUS, WEAPON_ATTACKS, inSwing, loadHero, type Attack, type HeroClass } from './heroes';
import { Animal, Pack } from './pack';
import { Turret, Turrets } from './turrets';
import { Ally } from './ally';
import { Leveling, MAX_LEVEL, XP_AT_ROOM, levelProgress, respecCost } from './progression';
import { Cooldowns, KITS, SKILLS, SKILL_VALUES, blastRadius, blinkDistance, fromTheFront, wildBloodRegen, type SkillId } from './skills';
import { MOVES, type Move } from '../player/moves';
import { SkillPanel, type SkillView } from '../ui/skillpanel';
import { SkillPick, type SkillChoice } from '../ui/skillpick';
import { PLATES } from '../player/plates';
import { MUSIC_ZONES, ZonePicker, type MusicZone } from './songs';
import { CAGE_STATES, CAMP, CAMP_STATUSES, CampQuest, FOX, FOX_STATES, FoxQuest, KNIGHT, KNIGHT_STATES, KnightQuest, campTrackerLine, foxTrackerLine, knightTrackerLine, placeCampQuest, placeFoxQuest, placeKnightQuest, type CampPlan, type FoxPlan, type KnightPlan } from './quests';
import { KnightSite } from './knight';
import { COMBO, ComboTracker, METER, PING_KINDS, PINGS, PingLimiter, PowerMeter, SAVE_HEALTH, ULT, ULTIMATES, emptyStats, highlightTitle, type FamiliarStats, type PingKind } from './teamplay';
import { PingMarkers, TidalWave } from './teamfx';
import { CageSite } from './cages';
import { FoxKit, FoxSite } from './fox';
import { POTIONS, RARITY_INFO, WEAPON_TYPES, makeItem, makePotion, type BagEntry, type WeaponType } from './items';
import { afterFirstHit, ENCHANT_CHAIN, ENCHANT_FIRE, ENCHANT_FROST, LOOK_FIREBALL, LOOK_RIVET, type ArrowHit } from './arrows';
import type { HeroLink } from '../net/client';
import { POWER_CODES, q, type GameEvent, type Snapshot , WORDS } from '../net/snapshot';

const STEP = 1 / 60; // fixed simulation step
const MAX_FRAME = 0.1; // clamp long frames (tab switches) so physics doesn't explode
const FIRE_INTERVAL = 0.36;
const AIM_ASSIST_ANGLE = 0.3; // radians
const TOUCH_AIM_ASSIST_ANGLE = 0.65; // aiming with a thumb is much harder
const AIM_ASSIST_RANGE = 32;
const PLAYER_RADIUS = 0.5;
const MULTISHOT_ARROWS = 3;
const MULTISHOT_SPREAD = 0.2; // radians between arrows
/** Power-ups on the floor and from monsters: off until they're rebalanced against skills and spells (powerups.ts keeps the rules). */
const POWER_UPS_ON = false;
const PICKUP_INTERVAL_MIN = 10; // seconds between random floor spawns
const PICKUP_INTERVAL_MAX = 18;
const MAX_PICKUPS = 2;
const SNAPSHOT_EVERY = 3; // steps → 20 Hz while playing
const IDLE_SNAPSHOT_EVERY = 12; // 5 Hz on menus / pause
/** The familiar breaks the rune seal once it comes this close (m) to the exit door. */
const SEAL_REACH = 7;
const STUN_STAR = new THREE.Color(0xfff27a);
const CALM_PINK = new THREE.Color(0xffb8dc);
const SPRING_BLUE = new THREE.Color(0x8fe8f5);
const HOWL_BLUE = new THREE.Color(0x9fd0ff);
const HASTE_COLOR = new THREE.Color(ELEMENT_COLOR.air);
const WATER_BLUE = new THREE.Color(0x5cc4ff);
const TONGUE_PINK = new THREE.Color(0xff7aa8);
const JADE = 0x4fe39a;

/** What one shot looses: how many arrows, how strong each is, and how far (radians) they fan out. */
interface Volley {
  arrows: number;
  power: number;
  spread: number;
}
const ONE_ARROW: Volley = { arrows: 1, power: 1, spread: 0 };

/** Jade Ward's circle: a glowing jade ring and a faint disc, laid on the floor. */
export function jadeRing(radius: number): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.18, radius, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: JADE, transparent: true, opacity: 0.85, depthWrite: false }));
  const disc = new THREE.Mesh(patchGeometry(radius), new THREE.MeshBasicMaterial({ color: JADE, transparent: true, opacity: 0.18, depthWrite: false }));
  ring.position.y = 0.08;
  disc.position.y = 0.06;
  g.add(disc, ring);
  g.visible = false;
  return g;
}
const HEAL_GREEN = 0x7dff8a;

type State = 'ready' | 'playing' | 'over' | 'won';
const DOOR_FADE = 0.5; // seconds of black before the next room appears (with its intro card)
const DOOR_TOTAL = 4; // the card stays up this long, unless skipped
const CARD_SKIP_AFTER = 1.1; // a click / tap / key skips the card after this long

/** What each kind of bolt does to whoever it hits. */
function shotDamage(kind: GlobImpact['kind']): number {
  return kind === 'acid' ? MONSTER_SHOTS.acid.damage : kind === 'gust' || kind === 'water' || kind === 'fire' ? ELEMENTAL_ATTACKS[kind].damage : MONSTER_SHOTS[kind];
}

/** A foe the familiar hit goes for it this long (s), and then not again for a while. */
const FAM_GRUDGE = { seconds: 1.5, rest: 4 };

/** A riddle as the tablet gets it. */
function riddleWire(r: Riddle): { a: number; op: string; b: number; c: number[]; lk?: string[]; fc?: string[] } {
  return { a: r.a, op: r.op, b: r.b, c: r.choices, ...(r.look ? { lk: r.look } : {}), ...(r.faces ? { fc: r.faces } : {}) };
}

export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 300);
  private readonly timer = new THREE.Timer();
  private dungeon: Dungeon;
  private readonly arena: Arena;
  private readonly shadowSize: number;
  private readonly telegraph = new TelegraphRings();
  private room = 0;
  /** This run's current level (regenerated, with a new seed, every time you enter one). */
  private level!: Level;
  /** The guardian's health bar has been announced. */
  private readonly bossesSeen = new Set<number>();
  private phase: RunPhase = 'fight';
  private doorT = 0;
  private doorSwitched = false;
  /** A click / tap / key since the room card came up. */
  private cardSkip = false;
  /** Walking straight on from an outpost: a moment's dark, no intro card. */
  private onward = false;
  /** The next level, built while the party rests in the outpost. */
  private ahead: Ahead | null = null;
  private warmed = false;
  private playTime = 0;
  private readonly player: Player;
  private readonly elf: Elf;
  private readonly companion: Companion;
  private readonly famBadge = new FamiliarBadge();
  private readonly growth = new Growth();
  /** Foes the familiar has just hit: they go for it a moment (s), then not again for a while. */
  private readonly famGrudges = new Map<Enemy, number>();
  private readonly enemies: Enemies;
  private readonly arrows = new Arrows();
  private readonly globs = new Globs();
  private readonly pickups = new Pickups();
  private readonly powers = new ActivePowers();
  private readonly shieldBubble: THREE.Mesh;
  private nextPickup = 0;
  private readonly springPools = new SpringPools();
  /** Live Soothing Spring pools; `healed` = it already gave the elf their heart. */
  /** Ground zones; the elf's traps and arrow rain carry their damage (and root time, tick timer). */
  private zones: { id: number; kind: number; x: number; z: number; r: number; t: number; healed: boolean; heal?: number; dmg?: number; root?: number; tick?: number }[] = [];
  /** Burn damage owed from standing in fire (dealt in small ticks). */
  private burn = 0;
  private burnTick = 0;
  private nextZoneId = 1;
  private readonly effects = new Effects();
  private readonly hud: Hud;
  private readonly minimap: Minimap;
  private readonly bagPanel: InventoryPanel;
  /** The merchant's wares this level (null until he's first asked), and the same while the party trades. */
  private stock: StockEntry[] | null = null;
  private shop: StockEntry[] | null = null;
  /** The interact key has been let go since the last trade, so a held F doesn't open it again. */
  private tradeReady = false;
  /** What the god of magic offers this level (null until first asked). */
  private gifts: StockEntry[] | null = null;
  private highlighted = false;
  /** What the familiar's tablet last got (inventory version, shop state). */
  private sentInv = -1;
  private sentShop = '';
  /** Seconds until the "bag is full" note may show again. */
  private bagFullNote = 0;
  /** Landmarks named so far in this level. */
  private readonly landmarksSeen = new Set<string>();
  /** The hero being played, and its timed skills: Shield Wall, Rage (seconds left). */
  private heroClass: HeroClass = loadHero();
  /** The beast master's wolf. */
  /** The Beast Master's animals, and seconds left as a werebear. */
  private readonly pack = new Pack();
  private bearLeft = 0;
  /** Sarcophagi burst open in this level (prop indices), and alarms already announced. */
  private ambushed: number[] = [];
  private alarmsShown = 0;
  private readonly touch: TouchControls | null = null;
  private readonly mode: InputMode;
  private readonly sfx = new Sfx();
  private readonly aim = new THREE.Vector3();
  private readonly net: HeroLink | null;
  /** Simulate only (no drawing): the practice room's hidden hero game. */
  private readonly headless: boolean;
  /** The practice room: no monsters, power-ups keep coming, the elf just stands there. */
  private readonly practice: boolean;
  private events: GameEvent[] = [];
  private steps = 0;
  private readonly cameraRight = new THREE.Vector3();
  private accumulator = 0;
  private time = 0;
  private state: State = 'ready';
  /** The hero picker's 3D stage (made when the menu is first shown). */
  private stage: HeroStage | null = null;
  private health: number = HERO.maxHp;
  private score = 0;
  private wave = 0;
  private fireCooldown = 0;
  private invulnerable = 0;
  /** Seconds since the elf last took a hit (resting heals). */
  private sinceHurt = 0;
  private readonly zonePicker = new ZonePicker();
  private musicZone: MusicZone = 'normal';
  /** Jade Ward: seconds left on the healing circle around the elf (and its mesh). */
  private ward = 0;
  private readonly wardRing: THREE.Group;
  /** Floating damage numbers, camera shake (metres, decays), and hit-stop (seconds the action freezes). */
  private readonly numbers = new DamageNumbers();
  private quality!: AutoQuality;
  private shake = 0;
  private hitStop = 0;
  private readonly shakeOffset = new THREE.Vector3();
  /** Rune Seal on the exit door (familiar's riddles), and how many are solved. */
  private riddle: Riddle | null = null;
  private sealSolved = 0;
  /** Wrong answers so far on this seal (the familiar's view uses it to say the riddle changed). */
  private sealMisses = 0;
  /** The guardian is down and runes seal the door, waiting for the familiar to come to it. */
  private sealPending = false;
  /** The last boss is down: the run ends when the hero walks through the gate home (once they've stood clear of it). */
  private victoryPending = false;
  private gateReady = false;
  /** Double Shot: charged shots left. */
  private doubleShots = 0;
  private readonly cooldowns = new Cooldowns();
  /** After a mastered roll the next shot comes sooner. */
  private quickShot = false;
  /** Bågskytt under way: arrows left, seconds to the next, how many fly at once, and who at. */
  private burst: { left: number; t: number; volley: Volley; target: Enemy } | null = null;
  /** A leap in the air (its level), or a shield charge and whoever it carries. */
  private leaping = 0;
  private charge: { x: number; z: number; carried: Map<Enemy, { ahead: number; side: number }>; struck: Set<Enemy> } | null = null;
  /** Seconds left of hitting harder after a charge, and of Rampage. */
  private momentum = 0;
  private rampage = 0;
  /** Cracks running through the ground (Ground Slam): `at` metres along so far (negative: the axe is still in the air). */
  private cracks: { x: number; z: number; dx: number; dz: number; at: number; far: number; rank: number; hit: Set<Enemy> }[] = [];
  /** Thick Armour: hits felt lately, and seconds until they're forgotten. */
  private hardened = 0;
  private hardLeft = 0;
  /** Seconds left as the Mountain King, and its level. */
  private kingLeft = 0;
  private kingRank = 0;
  /** The Mechanic's turrets; seconds left in the Steam Robot, and its health. */
  private readonly turrets = new Turrets();
  private robotLeft = 0;
  private robotHealth = 0;
  /** What the gnomes' extra gold comes to beyond whole coins. */
  private spareGold = 0;
  /** Bosses whose second phase has been announced. */
  private readonly enragedShown = new Set<number>();
  /** The party's level and the hero's skills (this run). */
  private readonly leveling = new Leveling();
  private readonly skillPanel: SkillPanel;
  /** The run's first skill, picked over the skill bar while the game goes on. */
  private readonly skillPick: SkillPick;
  private readonly spellPanel: SpellPanel;
  /** Q01 The Lantern Fox (docs/quests.md): its places, state, the kit and how it looks, while in this level. */
  /** The level's caves and buildings (annexes.ts), and their quests. */
  private places: { annex: Annex; quest: PlaceQuest; site: PlaceSite; foes: Enemy[]; eggs: Eggs }[] = [];
  /** Going through a doorway: `t` s so far, and where it leads. */
  private crossing: { t: number; to: { x: number; z: number }; yaw: number; into: AnnexKind | null; moved: boolean } | null = null;
  /** The view from the mill: seconds the big map stays up. */
  private viewLeft = 0;
  private fox: { plan: FoxPlan; quest: FoxQuest; kit: FoxKit; site: FoxSite } | null = null;
  /** Q03 Cages of the War Camp: its places, state, cages, the war horns (enemies), and alarms already counted. */
  private camp: { plan: CampPlan; quest: CampQuest; site: CageSite; horns: Enemy[]; alarmsSeen: number; silenced: boolean } | null = null;
  /** Q02 The Knight Who Would Not Rest: places, state, the tomb, the rune stones (enemies), the familiar's
   * riddle at a stone, a stone broken this step, and the Necromancer fight's payoff (begun, Aldric raised). */
  private knight: {
    plan: KnightPlan;
    quest: KnightQuest;
    site: KnightSite;
    stones: Enemy[];
    riddle: Riddle | null;
    stoneAt: number;
    misses: number;
    broke: boolean;
    fought: boolean;
    raised: boolean;
    soloHint: boolean;
  } | null = null;
  /** Sir Aldric's spirit, fighting beside the hero against the Necromancer. */
  private aldric: Ally | null = null;
  /** Interact (F, or holding the prompt) is held down. */
  private interactHeld = false;
  /** Team play (teamplay.ts): the familiar's power meter, combos, pings, and what it did (this level, this run). */
  private readonly meter = new PowerMeter();
  private readonly combos = new ComboTracker();
  private readonly pingLimit = new PingLimiter();
  private readonly pings = new PingMarkers();
  private famStats: FamiliarStats = emptyStats();
  private runStats: FamiliarStats = emptyStats();
  /** The shield up now came from the familiar (a block counts as its save). */
  private shieldByFam = false;
  /** This Jade Ward has already counted as a save. */
  private wardSaved = false;
  /** The familiar's ultimate while it lasts: which, seconds left, the next pulse, and its pieces. */
  private ult: { kind: FamiliarKind; left: number; tick: number; wolves: Ally[]; wave: TidalWave | null; waveHit: Set<number> } | null = null;
  /** The merchant told you about the captives (before the war camp, this run). */
  private campHooked = false;
  /** The merchant's word over the wares, this visit. */
  private shopNote = '';
  /** The hero the skill points were spent for. */
  private skilledHero: HeroClass | null = null;
  /** The first skill is offered once, as the run's first level opens. */
  private offerSkill = false;
  /** Spells learned this run from scrolls and books. */
  private readonly spellbook = new Spellbook();
  /** Books waiting to be read, and the open one's spells to pick from. */
  private books = 0;
  private offer: SpellKey[] | null = null;
  /** The spell letters typed so far. */
  private letters = '';
  /** The big spell being charged. */
  private charging: Charge | null = null;
  /** The enchantments on the weapon (they stay on until they're put out), in the order they were lit. */
  private readonly enchants = new Set<EnchantKey>();
  /** Meteors on their way down, and foes on fire. */
  private meteors: { x: number; z: number; r: number; t: number; amount: number }[] = [];
  /** The hero's waves rolling and storms raging, and foes wet from them (seconds left). */
  private waves: { fx: TidalWave; x: number; z: number; dx: number; dz: number; width: number; level: number; amount: number; hit: Set<Enemy> }[] = [];
  private storms: { r: number; t: number; next: number; level: number; amount: number; frozen: Set<Enemy> }[] = [];
  private readonly wet = new Map<Enemy, number>();
  /** Sky Drops going on: who is up in the air (and bosses, who aren't), and for how long. */
  private skyDrops: { t: number; total: number; amount: number; foes: Enemy[] }[] = [];
  private slams: { s: Enemy; dx: number; dz: number; t: number; amount: number }[] = [];
  /** Stone Skin: damage it can still soak up, of how much, and seconds left. */
  private skin = 0;
  private skinMax = 1;
  private skinLeft = 0;
  /** Rock Walls standing: their rocks (among the level's obstacles, `into`), and how long a boss has been pushing. */
  private rockWalls: { id: number; rocks: Circle[]; into: Circle[]; t: number; press: number }[] = [];
  private nextWall = 1;
  /** Foes turned to stone: seconds left, and what the hit that shatters them adds. */
  private readonly stoned = new Map<Enemy, { t: number; bonus: number }>();
  /** Spell in Reserve: what's kept (first in, first out), and is its aiming circle up? */
  private stored: SpellKey[] = [];
  private aimingStored = false;
  /** The artifact's spell being aimed or charging: cast by touch, without letters. */
  private touched: SpellKey | null = null;
  /** Second Chance: seconds left, and the level it was cast at; and seconds nothing can hurt the hero, just back from the dead. */
  private chanceLeft = 0;
  private chanceLevel = 1;
  private risen = 0;
  /** Haste: seconds left, and the level it was cast at. */
  private hasteLeft = 0;
  private hasteLevel = 1;
  /** Overcharge likewise, and Thunderbolts about to strike. */
  private overLeft = 0;
  private overLevel = 1;
  private bolts: { foe: Enemy; t: number; amount: number }[] = [];
  private readonly burns = new Burns<Enemy>();
  private readonly magic = new SpellFx();
  /** The step a skill's blow last sent lightning on. */
  private chainedAt = -1;
  /** Seconds until "no spells yet" may be said again. */
  private castHint = 0;
  /** Gear, the 16-slot bag and the gold purse (shared by the elf and the familiar). */
  private readonly inv = new Inventory();
  /** Stats from what the elf and the familiar wear (recomputed when the gear changes). */
  private heroGear = this.inv.heroStats();
  private famGear = this.inv.familiarStats();
  private gearVersion = -1;
  /** Chests opened in this level (bit i: chest i). */
  private chestsOpened = 0;
  /** The elf's mana and stamina. */
  private readonly resources = new Resources();
  /** Hits the shield still absorbs (2 for a Bubble Shield, else 1). */
  private shieldHits = 0;
  private onFrame?: () => void;

  constructor(
    renderer: THREE.WebGLRenderer,
    root: HTMLElement,
    elf: Elf,
    familiars: Record<FamiliarKind, FamiliarBody>,
    mode: InputMode,
    net: HeroLink | null,
    options: { headless?: boolean; practice?: boolean } = {},
  ) {
    this.renderer = renderer;
    this.net = net;
    this.headless = !!options.headless;
    this.practice = !!options.practice;
    this.elf = elf;
    this.mode = mode;
    this.shadowSize = mode === 'touch' ? 1024 : 2048;
    this.level = this.makeLevel(0);
    this.dungeon = new Dungeon(this.scene, ROOMS[0], this.level, this.shadowSize);
    this.arena = { wallHeight: this.dungeon.cameraWall, obstacles: this.dungeon.obstacles };
    this.enemies = new Enemies();
    this.companion = new Companion(familiars);
    this.scene.add(this.famBadge.group);
    this.shieldBubble = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.25, 2),
      new THREE.MeshBasicMaterial({ color: POWER_UPS.shield.color, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.shieldBubble.visible = false;
    this.wardRing = jadeRing(SPELLS.ward.radius);
    this.scene.add(this.wardRing, this.numbers.group, this.pings.group);
    this.scene.add(...Object.values(familiars).map((b) => b.group));
    this.scene.add(elf.group, this.springPools.group, this.enemies.group, this.pack.group, this.turrets.group, this.arrows.group, this.globs.group, this.pickups.group, this.shieldBubble, this.effects.mesh, this.effects.rings, this.telegraph.group, this.magic.group);

    this.player = new Player(
      this.camera,
      this.headless ? document.createElement('canvas') : renderer.domElement, // headless: no mouse capture
      elf,
      this.arena,
      mode,
    );

    this.hud = new Hud(
      root,
      HERO.maxHp,
      mode,
      {
        play: () => {
          this.sfx.unlock();
          if (this.state !== 'playing') this.newGame(this.hud.startRoom);
          this.banner(`${ROOMS[this.room].name}`);
          this.player.activate();
        },
        hero: (h) => this.setHero(h),
        leave: () => {
          // The run is given up: whatever it scored still counts.
          if (this.state === 'playing' && this.score > 0) recordRun({ score: this.score, wave: this.wave });
          this.state = 'ready';
          this.bearLeft = this.kingLeft = this.robotLeft = 0;
          this.elf.setPose('none');
          this.hud.setBest(loadBest());
          this.hud.showTitle();
        },
        profile: () => this.hud.setBest(loadBest()),
      },
      () => this.pressStart(),
    );
    this.minimap = new Minimap(root);
    this.bagPanel = new InventoryPanel(root, 'hero');
    this.bagPanel.onAction = (req) => this.applyInv(req, false);
    this.bagPanel.onClose = () => this.closeBag();
    this.bagPanel.onContinue = () => this.leaveShop();
    this.hud.actionBar.onBag = () => this.toggleBag();
    this.skillPanel = new SkillPanel(root);
    this.skillPick = new SkillPick(root, mode === 'touch');
    this.skillPick.onPick = (slot) => this.learnSlot(slot);
    this.skillPanel.onLearn = (id) => this.learnSkill(id);
    this.skillPanel.onRespec = () => this.respecSkills();
    this.skillPanel.onClose = () => this.closeSkills();
    this.spellPanel = new SpellPanel(root);
    this.spellPanel.onPick = (k) => this.pickSpell(k);
    this.spellPanel.onToggle = (k) => this.toggleActiveSpell(k);
    this.spellPanel.onSwap = (out, k) => this.swapSpell(out, k);
    this.spellPanel.onClose = () => this.closeSpells();
    this.hud.actionBar.onSpells = () => this.toggleSpells();
    this.hud.actionBar.onSpell = (k) => this.tapSpell(k);
    this.spellPanel.onOffer = (i) => this.makeOffering(i);
    this.spellPanel.onInscribe = (id, k) => this.inscribe(id, k);
    this.spellPanel.onWake = (k) => {
      if (!this.spellbook.toggleAwake(k)) {
        this.hud.toast('No place for it: put out a lit spell at the god of magic’s statue first', 0xc79bff);
        return;
      }
      this.sfx.coin();
      this.checkMagic();
    };
    this.spellPanel.onRaise = (k) => this.raiseSpell(k);
    this.hud.castBar.onLetter = (l) => this.typeLetter(l);
    this.hud.castBar.onCast = () => this.cast();
    this.hud.actionBar.onTree = () => this.toggleSkills();
    this.hud.actionBar.onPromptHold = (down) => (this.interactHeld = down);
    addEventListener('keyup', (e) => {
      if (e.code === 'KeyF') this.interactHeld = false;
    });
    addEventListener('blur', () => (this.interactHeld = false));
    this.minimap.setLevel(this.level.map, mapTint(this.level));
    if (mode === 'touch') this.touch = new TouchControls(root, this.player);
    this.player.onActiveChange = (active) => {
      if (!active && !this.charging) this.clearLetters(); // (a charge waits while the game does)
      if (!active && this.panelOpen) return; // the bag, the tree or the merchant took the mouse
      this.hud.setPaused(!active, this.state === 'playing');
      this.touch?.setVisible(active);
    };
    // Phones: pause when the app goes to the background (mouse mode loses pointer lock anyway).
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.player.deactivate();
    });
    this.player.onCast = () => this.cast();
    this.player.onQuickSkill = () => this.useSlot(0);
    this.hud.actionBar.onLearn = (slot) => this.learnSlot(slot);
    this.hud.actionBar.onUse = (slot) => this.useSlot(slot);
    elf.onStep = (strength) => this.sfx.footstep(strength);
    familiars.crab.onStep = (strength) => this.sfx.scuttle(strength);
    familiars.capybara.onStep = (strength) => this.sfx.footstep(strength * 0.4);
    familiars.goldfish.onStep = (strength) => this.sfx.scuttle(strength * 0.5);
    familiars.iguana.onStep = (strength) => this.sfx.footstep(strength * 0.35);
    familiars.wolf.onStep = (strength) => this.sfx.scuttle(strength * 0.6);
    addEventListener('keydown', (e) => {
      if (e.code === 'KeyM' && !e.repeat && !this.hud.actionBar.rebinding) this.minimap.toggle();
      else if (e.code === 'KeyU' && !e.repeat && !this.hud.actionBar.rebinding) this.hud.setMuted(this.sfx.toggleMute());
      else if (e.code === 'KeyI' && !e.repeat && !this.hud.actionBar.rebinding) this.toggleBag();
      else if (e.code === 'KeyT' && !e.repeat && !this.hud.actionBar.rebinding) this.toggleSkills();
      else if (e.code === 'KeyR' && !e.repeat && !e.metaKey && !e.ctrlKey && !this.hud.actionBar.rebinding) this.toggleSpells();
      else if (LETTERS.some((l) => e.code === `Key${l}`) && !this.hud.actionBar.rebinding) {
        if (!e.repeat && !e.metaKey && !e.ctrlKey) this.typeLetter(e.code.slice(3) as Letter);
      } else if (e.code === 'KeyF' && this.phase === 'shop') {
        if (!e.repeat) this.leaveShop();
      } else if (e.code === 'KeyF' && this.spellPanel.isOpen) {
        if (!e.repeat) this.closeSpells();
      } else if (e.code === 'KeyF' && !this.hud.actionBar.rebinding) this.interactHeld = true;
      else if (e.code === 'Escape' && this.spellPanel.isOpen) this.closeSpells();
      else if (e.code === 'Escape' && this.skillPanel.isOpen) this.closeSkills();
      else if (e.code === 'Escape' && this.phase === 'shop') this.leaveShop();
      else if (e.code === 'Escape' && this.bagPanel.isOpen) this.closeBag();
      else if ((e.code === 'KeyQ' || e.code === 'KeyE') && !e.repeat && this.state === 'playing') this.quickPotion(e.code === 'KeyQ' ? 'health' : 'mana');
      else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && this.phase === 'ready') this.pressStart();
      else {
        this.cardSkip = true;
        const slot = this.hud.actionBar.rebinding || e.repeat ? -1 : this.hud.actionBar.slotFor(e.code);
        // (Until the first skill is picked, its key alone picks it.)
        if (slot >= 0 && (e.shiftKey || (this.offerSkill && this.leveling.canLearn(this.heroClass) && this.player.isActive && !this.panelOpen))) this.learnSlot(slot);
        else if (slot >= 0) this.useSlot(slot);
        else if (!e.repeat && !this.hud.actionBar.rebinding) {
          const k = this.spellbook.touchable[artifactKeys(this.hud.actionBar.keys).indexOf(e.code)];
          if (k) this.touchArtifact(k);
        }
      }
    });
    addEventListener('pointerdown', () => (this.cardSkip = true));

    if (net) {
      // Multiplayer: show the invite, bring the familiar's creature in when they pick it, obey their taps.
      net.onRoom = (code) => this.hud.setInviteCode(code);
      net.onStatus = (status) => this.hud.setInviteStatus(status, net.familiarConnected, this.companion.kind);
      net.onFamiliar = (connected) => this.familiarChanged(connected);
      net.onCommand = (cmd) => this.familiarCommand(cmd);
    } else {
      this.hud.setInviteStatus('unavailable', false, null);
    }

    this.hud.setBest(loadBest());
    this.resetWorld();
    addEventListener('resize', () => this.resize());
    this.resize();
    if (this.practice) this.startPractice();
    // With this tab in the background the game loop sleeps: keep the familiar's link alive.
    if (net)
      setInterval(() => {
        if (document.hidden && net.familiarConnected) net.sendSnapshot(this.snapshot(false));
      }, 2000);
  }

  /** The practice room: straight into the Woodland, no intro card, no waves; the elf a bit hurt so heals show. */
  private startPractice(): void {
    this.newGame();
    this.doorT = DOOR_TOTAL;
    this.health = 60;
    this.nextPickup = 1;
  }

  /** Optional per-frame hook (used for the dev FPS panel). */
  setFrameHook(fn: () => void): void {
    this.onFrame = fn;
  }

  start(): void {
    if (this.headless) {
      const loop = (t: number) => {
        this.frame(t);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
      return;
    }
    this.renderer.setAnimationLoop((t) => this.frame(t));
  }

  private resetWorld(): void {
    this.arrows.clear();
    this.globs.clear();
    this.pickups.clear();
    this.powers.clear();
    this.nextPickup = 8;
    this.shieldBubble.visible = false;
    this.effects.clear();
    // Arrive at the south gate, looking north across the room.
    const e = this.dungeon.entry;
    this.player.spawn(e.x, e.z, 0);
    this.pack.arrive(e);
    this.turrets.clear();
    this.companion.reset(e.x + 2.5, e.z + 0.5);
    this.telegraph.sync([], 0);
    this.enemies.cull(e, 50);
    this.hud.bossBar.set(null);
    this.zones = [];
    this.burn = 0;
    this.springPools.sync([], 0, 0);
    this.events = [];
  }

  /** Starts a run in room `start` (0: the Woodland; later rooms once reached — "continue"). */
  private newGame(start = 0): void {
    const trial = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('camp')) : 0; // (/?camp=2: the one after level 2)
    const room = Math.max(0, Math.min(ROOMS.length - 1, trial ? trial - 1 : start));
    this.campHooked = false; // the merchant hasn't told this run's party anything yet
    this.meter.reset();
    this.famStats = emptyStats();
    this.runStats = emptyStats();
    this.shieldByFam = false;
    this.loadRoom(room); // a freshly generated level every run
    this.resetWorld();
    this.state = 'playing';
    this.health = this.maxHealth;
    this.resources.reset();
    this.cooldowns.clear();
    // Levels start over (a run continued from a later level starts with about the experience it'd have by then).
    this.leveling.reset();
    this.growth.reset();
    this.leveling.addXp(this.practice ? 0 : XP_AT_ROOM[room] ?? 0);
    this.offerSkill = !this.practice;
    this.inv.clear();
    // Every run starts with the hero's own kind of weapon in hand.
    this.inv.gear.weapon = makeItem(Math.random, 'common', 1, 'weapon', HEROES[this.hud.hero].preferred);
    this.inv.version++;
    this.setHero(this.hud.hero);
    this.spellbook.reset(this.heroClass);
    this.wornKey = '';
    // For trying things out (development only): /?spells starts with every spell, /?spells=5 at that level.
    const trying = import.meta.env.DEV ? new URLSearchParams(location.search).get('spells') : null;
    if (trying !== null) this.spellbook.learnAll(Math.max(1, Math.min(MAX_SPELL_LEVEL, Number(trying) || 1)));
    // /?artifacts: every spell known (as many active as usual), and a bag of things to put them in.
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('artifacts')) {
      this.spellbook.learnAll(3, false);
      for (const slot of ['ring', 'ring', 'amulet', 'gloves', 'boots', 'helmet', 'offhand', 'cape'] as const) this.inv.add(makeItem(Math.random, 'rare', 1, slot));
    }
    if (trying !== null) this.learnForTrying(Number(trying) || 1);
    this.setBooks(0);
    this.offer = null;
    this.enchants.clear();
    this.enchantsChanged();
    this.spellPanel.close();
    this.skillPanel.close();
    this.ward = 0;
    this.riddle = null;
    this.sealPending = false;
    this.victoryPending = false;
    this.elf.setPose('none');
    this.score = 0;
    this.wave = 0;
    // Open on the Woodland's intro card.
    this.phase = 'transition';
    this.doorT = DOOR_FADE;
    this.doorSwitched = true;
    this.cardSkip = false;
    this.onward = false;
    this.hud.fade.set(true, room);
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('camp')) this.skipToGate();
    if (import.meta.env.DEV) for (const kind of ['oak', 'mill', 'den'] as const) if (new URLSearchParams(location.search).has(kind)) this.skipToPlace(kind);
    this.invulnerable = 0;
    this.playTime = 0;
    this.dungeon.setExitOpen(false);
    this.hud.setHealth(this.health);
    this.hud.setScore(this.score);
  }

  /** For trying things out (development only): /?camp starts at the open gate, its guardian beaten (/?camp=2: the second level's). */
  private skipToGate(): void {
    const e = this.level.exit;
    if (!e) return;
    this.enemies.clear();
    this.player.spawn(e.x, e.z + 9, 0);
    this.pack.arrive(this.player.position);
    this.doorT = DOOR_TOTAL;
    this.wave = 1;
    this.health = 40;
  }

  /** For trying things out (development only): /?oak, /?mill and /?den start at the door of that place. */
  private skipToPlace(kind: AnnexKind): void {
    const d = this.level.annexes?.find((a) => a.kind === kind)?.doors[0];
    if (!d) return;
    if (kind === 'den' && this.fox) this.fox.quest.state = 'home';
    this.player.spawn(d.outTo.x, d.outTo.z + 3, 0);
    this.pack.arrive(this.player.position);
    this.doorT = DOOR_TOTAL;
    this.wave = 1;
  }

  /** A new level `index` with a fresh seed (the practice room: one plain hall). */
  private makeLevel(index: number): Level {
    const theme = this.practice ? { ...ROOMS[index], layout: 'practice' as const } : ROOMS[index];
    return generateLevel(theme, (Math.random() * 2 ** 32) >>> 0);
  }

  /** Swaps in level `index`: generates and builds it, points everything at its walls and obstacles, places its packs. */
  private loadRoom(index: number): void {
    this.dungeon.dispose(this.scene);
    this.endSkillEffects();
    this.room = index;
    if (this.ahead && index === this.aheadRoom) {
      this.level = this.ahead.level;
      this.dungeon = this.ahead.take(this.scene);
    } else {
      this.ahead?.drop(this.scene);
      this.level = this.makeLevel(index);
      this.dungeon = new Dungeon(this.scene, ROOMS[index], this.level, this.shadowSize);
    }
    this.ahead = null;
    this.arena.wallHeight = this.dungeon.cameraWall;
    this.arena.obstacles = this.dungeon.obstacles;
    this.enemies.clear();
    this.enemies.spawnPacks(this.level.packs, this.dungeon.obstacles);
    this.bossesSeen.clear();
    this.chestsOpened = 0;
    this.landmarksSeen.clear();
    this.sealPending = false;
    this.stock = this.shop = this.gifts = null;
    this.highlighted = false;
    this.ambushed = [];
    this.alarmsShown = 0;
    this.enemies.alarmRadius = ROOMS[index].alarm ?? 0;
    this.enemies.alarms = 0;
    this.minimap?.setLevel(this.level.map, mapTint(this.level));
    this.crossing = null;
    this.viewLeft = 0;
    this.showWhere();
    this.warmed = false;
    this.setupQuests();
    this.nextLevelStats();
  }

  private aheadRoom = -1;

  /** Through the gate and into the outpost: it shuts, whatever hunted the party stays outside, and the next level is made ready. */
  private reachOutpost(): void {
    const o = this.level.outpost!;
    this.dungeon.enterOutpost();
    this.enemies.clear();
    this.globs.clear();
    this.telegraph.sync([], 0);
    this.zones = [];
    this.levelHighlights();
    // Nobody is left on the wrong side.
    const p = this.player.position;
    const lost = (at: { x: number; z: number }) => Math.hypot(at.x - o.x, at.z - o.z) > o.r;
    if (this.companion.kind && this.companion.present && lost(this.companion.position)) this.companion.appear(this.companion.kind, p.x + 1.6, p.z + 1.4);
    if (this.pack.standing.some((w) => lost(w))) this.pack.regroup(p);
    this.hud.setProgress(reachRoom(this.room + 1));
    this.aheadRoom = this.room + 1;
    this.ahead = new Ahead(ROOMS[this.aheadRoom], this.makeLevel(this.aheadRoom), this.shadowSize);
    this.banner(`${OUTPOST_ICONS[o.kind]} ${OUTPOST_NAMES[o.kind]}`);
    this.hud.toast('You’re safe here. Rest by the fire, trade, choose your spells', 0xffd9a0);
    this.sfx.door();
  }

  /** In the outpost: the fire heals whoever stands by it, and the next level is built meanwhile. */
  private updateOutpost(dt: number): void {
    const o = this.level.outpost;
    const p = this.player.position;
    if (!o) return;
    if (!this.dungeon.inOutpost) {
      if (this.phase === 'cleared' && this.dungeon.reachedOutpost(p.x, p.z)) this.reachOutpost();
      return;
    }
    if (!this.headless) this.ahead?.step(dt, this.dungeon, this.renderer, this.scene, this.camera);
    if (Math.hypot(p.x - o.x, p.z - o.z) > FIRE_REACH) return;
    if (!this.warmed) {
      this.warmed = true;
      if (this.health < this.maxHealth) {
        this.hud.toast('🔥 The fire warms you', 0xffb060);
        this.effects.ring(p.x, p.z, HEAL_GREEN, 2.5);
        this.sfx.calm();
      }
    }
    if (this.health < this.maxHealth) this.heal(this.maxHealth * FIRE_HEAL * dt);
  }

  // ── Team play: the familiar's meter, ultimates, combos, pings, highlights (teamplay.ts) ───────

  /** A combo: the hero hit what the familiar set up. */
  private comboFx(foe: Enemy, chain: number, isSuper: boolean): void {
    this.meter.add(METER.combo);
    this.famStats.combos++;
    const y = foe.radius * 1.8 + 1.2;
    this.effects.burst(foe.x, y, foe.z, new THREE.Color(0xffe066), 26, 6, 0.12);
    this.effects.ring(foe.x, foe.z, 0xffe066, foe.radius + 1.2);
    this.events.push({ e: 'combo', x: q(foe.x), z: q(foe.z), n: chain });
    this.hud.combo(chain);
    if (isSuper) {
      this.banner('⚡ Super combo!');
      this.dropLoot(foe.x, foe.z, [{ kind: 'gold', amount: COMBO.superGold }]);
      this.sfx.coin();
    }
  }

  /** The familiar saved the elf: a shout-out on both screens. */
  private famSave(icon: string): void {
    const kind = this.companion.kind;
    if (!kind) return;
    this.meter.add(METER.save);
    this.famStats.saves++;
    const text = `${icon} Saved by the ${FAMILIARS[kind].name}!`;
    this.hud.toast(text, FAMILIARS[kind].color);
    this.events.push({ e: 'toast', t: text, c: FAMILIARS[kind].color });
  }

  /** The familiar's ultimate (its meter full). */
  private startUltimate(): void {
    const kind = this.companion.kind;
    if (!kind || !this.companion.able || this.ult || this.state !== 'playing' || !this.meter.use()) return;
    if (this.companion.little) {
      const foe = this.famFoe();
      if (foe) this.companion.face(foe);
    }
    const def = ULTIMATES[kind];
    const c = this.companion.position;
    this.ult = { kind, left: def.seconds, tick: 0, wolves: [], wave: null, waveHit: new Set() };
    this.famStats.ultimates++;
    this.banner(`${def.icon} ${def.name.toUpperCase()}!`);
    this.shake = Math.max(this.shake, 0.4);
    this.sfx.wave();
    this.events.push({ e: 'ult', k: FAMILIAR_KINDS.indexOf(kind), x: q(c.x), z: q(c.z), h: q(this.companion.facing) });
    const color = FAMILIARS[kind].color;
    this.effects.ring(c.x, c.z, color, 6);
    this.effects.burst(c.x, 1, c.z, new THREE.Color(color), 50, 8, 0.16);
    switch (kind) {
      case 'capybara':
        // The pool itself (it shows on the tablet too); the healing and calming are below.
        this.zones.push({ id: this.nextZoneId++, kind: ZONE_SPRING, x: c.x, z: c.z, r: ULT.capybara.radius, t: def.seconds, healed: true });
        break;
      case 'wolf':
        for (let i = 0; i < ULT.wolf.wolves; i++) {
          const a = (i / ULT.wolf.wolves) * Math.PI * 2;
          const w = new Ally('spiritwolf', c.x + Math.cos(a) * 1.5, c.z + Math.sin(a) * 1.5, def.seconds);
          this.ult.wolves.push(w);
          this.scene.add(w.group);
        }
        this.powers.add('rapid', def.seconds);
        break;
      case 'goldfish':
        this.ult.wave = new TidalWave(c.x, c.z, this.companion.facing, def.seconds);
        this.scene.add(this.ult.wave.group);
        break;
      case 'iguana': {
        const hit = this.enemies.stunAround(c.x, c.z, ULT.iguana.radius, ULT.iguana.root).filter((s) => !s.inert);
        this.spellLanded(hit, false, false);
        this.powers.add('shield');
        this.shieldHits = Math.max(this.shieldHits, ULT.iguana.shieldHits);
        this.shieldByFam = true;
        this.effects.ring(c.x, c.z, JADE, ULT.iguana.radius);
        this.events.push({ e: 'ring', x: q(c.x), z: q(c.z), r: ULT.iguana.radius, c: JADE });
        break;
      }
    }
  }

  /** The ultimate while it lasts. */
  private updateUltimate(dt: number): void {
    const u = this.ult;
    if (!u) return;
    u.left -= dt;
    u.tick -= dt;
    const c = this.companion.position;
    const p = this.player.position;
    const power = this.famPower;
    switch (u.kind) {
      case 'crab':
        // Giant: a claw slam every second.
        if (u.tick <= 0) {
          u.tick = ULT.crab.every;
          const hit = this.enemies.stunAround(c.x, c.z, ULT.crab.radius, ULT.crab.stun).filter((s) => !s.inert);
          for (const s of hit) this.damage(s, s.x - c.x, s.z - c.z, ULT.crab.damage * power);
          this.spellLanded(hit, false, false);
          this.effects.ring(c.x, c.z, FAMILIARS.crab.color, ULT.crab.radius);
          this.events.push({ e: 'slam', x: q(c.x), z: q(c.z), r: ULT.crab.radius });
          this.shake = Math.max(this.shake, 0.25);
          this.sfx.land();
        }
        break;
      case 'capybara': {
        const r = ULT.capybara.radius;
        for (const s of this.enemies.all) {
          if (!s.alive || s.inert || Math.hypot(s.x - c.x, s.z - c.z) > r + s.radius * 0.5) continue;
          s.slow = Math.min(s.slow, ULT.capybara.slow);
          if (!s.bossName) s.calm(0.6);
          this.combos.mark([s.id], this.time);
        }
        if (Math.hypot(p.x - c.x, p.z - c.z) <= r && this.health < this.maxHealth) {
          this.health = Math.min(this.maxHealth, this.health + ULT.capybara.heal * dt);
          this.hud.setHealth(this.health);
        }
        break;
      }
      case 'wolf':
        for (const w of u.wolves) {
          const foe = this.enemies.all
            .filter((s) => s.alive && !s.hidden && !s.inert && !this.enemies.isAsleep(s) && Math.hypot(s.x - p.x, s.z - p.z) < 18)
            .sort((a, b) => Math.hypot(a.x - w.x, a.z - w.z) - Math.hypot(b.x - w.x, b.z - w.z))[0];
          const bite = w.update(dt, p, foe ?? null, this.dungeon.obstacles, this.time);
          if (bite && foe) {
            this.damage(foe, foe.x - w.x, foe.z - w.z, ULT.wolf.damage * power);
            this.combos.mark([foe.id], this.time);
          }
        }
        break;
      case 'goldfish': {
        const wave = u.wave!;
        wave.update(dt);
        // Everything the wave's front passes over: hurt, thrown back, slowed (once each).
        const h = wave.group.rotation.y;
        const dx = Math.sin(h);
        const dz = Math.cos(h);
        const o = wave.group.position;
        for (const s of [...this.enemies.all]) {
          if (!s.alive || s.hidden || s.inert || u.waveHit.has(s.id)) continue;
          const along = (s.x - o.x) * dx + (s.z - o.z) * dz;
          const side = Math.abs((s.x - o.x) * dz - (s.z - o.z) * dx);
          if (along < 0 || along > wave.front + s.radius || side > ULT.goldfish.width / 2 + s.radius) continue;
          u.waveHit.add(s.id);
          this.damage(s, dx, dz, ULT.goldfish.damage * power);
          s.shove(dx, dz, ULT.goldfish.shove);
          this.drench(s);
          s.soak(ULT.goldfish.slowSeconds, ULT.goldfish.slow);
          this.spellLanded([s], false, false);
          this.effects.burst(s.x, s.radius, s.z, WATER_BLUE, 10, 4, 0.1);
        }
        break;
      }
    }
    const done = u.kind === 'goldfish' ? u.wave!.done : u.left <= 0 && u.wolves.every((w) => w.done);
    if (u.kind === 'wolf') {
      for (const w of u.wolves) if (w.done) this.scene.remove(w.group);
      u.wolves = u.wolves.filter((w) => !w.done);
    }
    if (done || (u.left <= -3 && u.kind !== 'goldfish')) this.endUltimate();
  }

  private endUltimate(): void {
    const u = this.ult;
    if (!u) return;
    for (const w of u.wolves) this.scene.remove(w.group);
    if (u.wave) this.scene.remove(u.wave.group);
    this.ult = null;
  }

  /** The King Crab's size now (1 normally). */
  private get crabScale(): number {
    const u = this.ult;
    if (!u || u.kind !== 'crab') return 1;
    const t = ULTIMATES.crab.seconds - u.left;
    const grow = Math.min(1, t / 0.4) * Math.min(1, Math.max(0, u.left) / 0.4);
    return 1 + (ULT.crab.scale - 1) * grow;
  }

  /** A ping from the familiar's tablet. */
  private familiarPing(kind: PingKind): void {
    if (!this.companion.kind || !this.pingLimit.allow(this.time)) return;
    const c = this.companion.position;
    let at = { x: c.x, z: c.z };
    if (kind === 'danger') {
      // On the nearest awake foes (or the familiar, if none).
      const foe = this.enemies.all
        .filter((s) => s.alive && !s.inert && !this.enemies.isAsleep(s) && Math.hypot(s.x - c.x, s.z - c.z) < 30)
        .sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
      if (foe) at = { x: foe.x, z: foe.z };
    }
    this.pings.add(kind, at.x, at.z);
    const def = PINGS[kind];
    if (def.label) this.hud.toast(`${FAMILIARS[this.companion.kind].emoji} ${def.icon} ${def.label}`, def.color);
    this.sfx.calm();
    this.events.push({ e: 'ping', k: PING_KINDS.indexOf(kind), x: q(at.x), z: q(at.z) });
  }

  /** The familiar's highlights for this level (at the merchant's tent) or the run (at its end). */
  private showHighlights(stats: FamiliarStats, heading: string): void {
    const kind = this.companion.kind;
    if (!kind || !this.net?.familiarConnected) return;
    const t = highlightTitle(stats);
    const card = { name: FAMILIARS[kind].name, emoji: FAMILIARS[kind].emoji, heading, title: t.title, icon: t.icon, ...stats };
    this.hud.showHighlights(card);
    this.events.push({ e: 'card', ...card });
  }

  /** A new level: the familiar's per-level tally starts over (the run's keeps adding up). */
  private nextLevelStats(): void {
    for (const k of Object.keys(this.famStats) as (keyof FamiliarStats)[]) this.runStats[k] += this.famStats[k];
    this.famStats = emptyStats();
    this.combos.reset();
    this.endUltimate();
    this.pings.clear();
  }

  // ── Quests (docs/quests.md) ───────────────────────────────────────────────────────────────

  /** A new level: its quests, placed from its seed (the tablet places the same). */
  private setupQuests(): void {
    for (const p of this.places) p.site.dispose();
    this.places = (this.level.annexes ?? []).map((annex) => {
      const all = this.enemies.spawnPacks(annex.packs, this.dungeon.obstacles);
      const site = new PlaceSite(annex);
      this.scene.add(site.group);
      return { annex, quest: new PlaceQuest(annex.kind), site, foes: annex.kind === 'oak' ? all.filter((e) => e.bossName) : annex.kind === 'mill' ? all : [], eggs: new Eggs(annex.eggs.length) };
    });
    if (this.fox) {
      this.scene.remove(this.fox.kit.group);
      this.fox.site.dispose();
      this.fox = null;
    }
    const plan = this.practice ? null : placeFoxQuest(this.level, ROOMS[this.room], this.level.seed);
    if (plan) {
      const kit = new FoxKit(plan.kit.x, plan.kit.z);
      kit.setDen(plan.den);
      const site = new FoxSite(plan);
      this.scene.add(kit.group, site.group);
      this.fox = { plan, quest: new FoxQuest(), kit, site };
    }
    if (this.camp) {
      this.camp.site.dispose();
      this.camp = null;
    }
    const camp = this.practice ? null : placeCampQuest(this.level, ROOMS[this.room], this.level.seed);
    if (camp) {
      const site = new CageSite(camp);
      this.scene.add(site.group);
      // The war horns: things that can be broken (inert "monsters": arrows, swings and aim-assist work on them).
      const horns = camp.horns.map((h) => {
        const [horn] = this.enemies.spawnAwake(['horntotem'], h.x, h.z, []);
        horn.setPosition?.(h.x, h.z);
        return horn;
      });
      const quest = new CampQuest();
      if (this.campHooked) quest.hook();
      this.camp = { plan: camp, quest, site, horns, alarmsSeen: this.enemies.alarms, silenced: false };
    }
    if (this.knight) {
      this.knight.site.dispose();
      this.knight = null;
    }
    if (this.aldric) {
      this.scene.remove(this.aldric.group);
      this.aldric = null;
    }
    const knight = this.practice ? null : placeKnightQuest(this.level, ROOMS[this.room], this.level.seed);
    if (knight) {
      const site = new KnightSite(knight);
      this.scene.add(site.group);
      const stones = knight.stones.map((p) => {
        const [stone] = this.enemies.spawnAwake(['runestone'], p.x, p.z, []);
        stone.setPosition?.(p.x, p.z);
        return stone;
      });
      this.knight = { plan: knight, quest: new KnightQuest(), site, stones, riddle: null, stoneAt: -1, misses: 0, broke: false, fought: false, raised: false, soloHint: false };
    }
    this.hud.setQuests([]);
    this.hud.actionBar.setPrompt(null);
  }

  /** Runs the level's quests this step, and shows them on the tracker. */
  private updateQuests(dt: number): void {
    const lines = [this.updateFox(dt), ...this.updatePlaces(dt), this.updateKnight(dt), this.updateCamp(dt)].filter((l): l is { text: string; done: boolean } => !!l);
    this.hud.setQuests(lines);
  }

  /** Q01 this step; returns its tracker line. */
  private updateFox(dt: number): { text: string; done: boolean } | null {
    const f = this.fox;
    if (!f) return null;
    const hero = this.player.position;
    const fam = this.net?.familiarConnected && this.companion.kind ? this.companion.position : null;
    const kit = { x: f.kit.x, z: f.kit.z };
    const near = (p: { x: number; z: number } | null, q: { x: number; z: number }, r: number) => !!p && Math.hypot(p.x - q.x, p.z - q.z) <= r;
    const threat = this.enemies.all.some((s) => s.alive && !s.hidden && !s.calmed && !s.stunned && !this.enemies.isAsleep(s) && near(s, kit, FOX.spookRange + s.radius));
    const event = f.quest.step(dt, {
      playerNear: near(hero, kit, FOX.findRange) || near(fam, kit, FOX.findRange),
      threat,
      atDen: near(kit, f.plan.den, FOX.homeRange),
      guardianDown: !this.enemies.guardianAlive,
    });
    switch (event) {
      case 'found':
        this.banner(`🦊 A lost fox kit! ${fam ? 'Familiar, lead' : 'Lead'} it home to the Hollow Oak`);
        this.sfx.calm();
        break;
      case 'spooked':
        this.hud.toast('🦊 The kit is scared — it hides!', 0xffc45a);
        this.events.push({ e: 'banner', text: '🦊 The kit is hiding — clear the monsters near it!' });
        break;
      case 'calmed':
        this.hud.toast('🦊 The kit peeks out and follows again', 0xffc45a);
        break;
      case 'home':
        this.foxHome();
        break;
    }
    // The familiar leads it (the hero, playing solo); home, it trots into the den.
    f.kit.update(dt, f.quest.state, fam ?? hero, f.plan.den, walkMap(), this.dungeon.obstacles, this.time);
    f.site.update(f.quest.state, dt, this.time);
    // (Home, the open burrow is a place of its own: updatePlaces.)
    if (f.quest.state === 'home' && this.places.some((p) => p.annex.kind === 'den')) return null;
    return foxTrackerLine(f.quest.state, Math.hypot(kit.x - f.plan.den.x, kit.z - f.plan.den.z));
  }

  /** The caves and buildings this step: their doors and their quests. Returns their tracker lines. */
  private updatePlaces(dt: number): ({ text: string; done: boolean } | null)[] {
    if (!this.places.length) return [];
    const hero = this.player.position;
    const fam = this.companion.present ? this.companion.position : null;
    const near = (p: { x: number; z: number } | null, q: { x: number; z: number }, r: number) => !!p && Math.hypot(p.x - q.x, p.z - q.z) <= r;
    const either = (q: { x: number; z: number }, r: number) => near(hero, q, r) || near(fam, q, r);
    this.updateCrossing(dt);
    if (this.viewLeft > 0 && (this.viewLeft -= dt) <= 0 && this.minimap.open) this.minimap.toggle();
    const here = annexAt(this.level, hero.x, hero.z);
    return this.places.map((p) => {
      const { annex, quest, site, eggs } = p;
      const inside = here === annex;
      const den = annex.kind === 'den';
      if (inside && annex.eggs.length) {
        annex.eggs.forEach((e, i) => {
          if (eggs.whole[i] && either(e, PLACES.eggReach) && eggs.squash(i)) this.eggsBurst(e, false);
        });
        const queen = p.foes[0];
        if (queen?.alive && !this.enemies.isAsleep(queen)) {
          const i = eggs.call(dt, !!queen.enraged);
          if (i !== null) {
            this.eggsBurst(annex.eggs[i], true);
            this.enemies.spawnAwake(Array<EnemyKind>(PLACES.hatchlings).fill('beetle'), annex.eggs[i].x, annex.eggs[i].z, this.dungeon.obstacles);
          }
        }
      }
      const events = quest.step({
        found: den ? !!this.fox?.quest.burrowOpen : inside || (annex.kind === 'mill' && near(hero, annex.doors[0].out, PLACES.millSeen)),
        foes: p.foes.filter((f) => f.alive).length,
        atPrize: inside && either(annex.prize, den ? PLACES.nestReach : PLACES.prizeReach),
        atWindow: inside && !!annex.window && near(hero, annex.window, PLACES.windowReach),
      });
      for (const ev of events) {
        if (ev === 'found' && annex.kind === 'oak') this.hud.toast('🌳 Beetles have eaten into the great roots', 0xffd9a0);
        else if (ev === 'found' && annex.kind === 'mill') this.hud.toast('🐺 Wolves have taken the Old Mill', 0xffd9a0);
        else if (ev === 'cleared') this.banner(annex.kind === 'oak' ? '🌳 The Beetle Queen is beaten!' : '🐺 The wolves are gone!');
        else if (ev === 'prize') this.givePrize(annex);
        else if (ev === 'view') this.lookOut();
      }
      site.update(quest.state, quest.prize, quest.view, eggs.bits, inside, dt, this.time);
      return placeLine(annex.kind, quest.state, quest.foes, quest.prize, eggs.whole.filter(Boolean).length, inside);
    });
  }

  /** A clutch of eggs trodden on, or hatching at the queen's call. */
  private eggsBurst(at: { x: number; z: number }, hatched: boolean): void {
    const c = hatched ? 0x3fc0b8 : 0xffb040;
    this.effects.burst(at.x, 0.5, at.z, new THREE.Color(c), 26, 5, 0.13);
    this.events.push({ e: 'splat', x: q(at.x), z: q(at.z), c, big: false });
    this.sfx.splat(false);
    if (hatched) this.hud.toast('🥚 The queen calls: her eggs hatch!', 0xffb040);
  }

  /** What a place is worth: always the same. */
  private givePrize(annex: Annex): void {
    const { x, z } = annex.prize;
    const { kind } = annex;
    this.gainXp(PLACES.xp[kind]);
    if (kind === 'den') {
      const charm = makeItem(Math.random, 'rare', this.room + 1, 'charm');
      this.pickups.spawn('item_rare', x, z + 1.5, undefined, 0, { ...charm, name: 'Lantern Charm', stats: { famSpeed: FOX.charmSpeed } });
    } else {
      this.dungeon.openPrize(kind);
      if (kind === 'oak') this.pickups.spawn('item_epic', x, z + 1.9, undefined, 0, heartroot());
      else {
        for (let i = 0; i < 4; i++) this.pickups.spawn('gold', x - 0.9 + i * 0.9, z + 1.9 + (i % 2) * 0.8, undefined, PLACES.gold / 4);
        this.pickups.spawn('potion_health', x + 2.6, z + 1.2, undefined, 0, makePotion('health'));
      }
      this.sfx.chest();
    }
    this.banner({ oak: '🌳 The heart of the oak is yours', mill: '🐺 The miller’s savings!', den: '🦊 The foxes’ present: a lantern charm' }[kind]);
    this.effects.burst(x, 1.2, z, new THREE.Color(0xffd34d), 40, 6, 0.14);
    this.events.push({ e: 'burst', x: q(x), z: q(z), c: 0xffd34d, n: 30 });
    this.sfx.powerUp();
  }

  /** Out of the mill's window the whole forest can be seen: it's all on the map from now on. */
  private lookOut(): void {
    this.gainXp(PLACES.xp.mill);
    this.minimap.showAll(0, this.level.map.row(this.level.annexes![0].box.z0));
    this.banner('🗺️ From up here you see the whole forest!');
    this.minimap.setRows(0, this.level.map.row(this.level.annexes![0].box.z0));
    if (!this.minimap.open) this.minimap.toggle();
    this.viewLeft = 6;
    this.sfx.calm();
  }

  /** Doorways: step into one and it's dark for a moment, then you're on the other side, everyone with you. */
  private updateCrossing(dt: number): void {
    const hero = this.player.position;
    const c = this.crossing;
    if (c) {
      c.t += dt;
      if (!c.moved && c.t >= DOOR_FADE) {
        c.moved = true;
        this.arrows.clear();
        this.globs.clear();
        this.player.spawn(c.to.x, c.to.z, c.yaw);
        this.pack.regroup(hero);
        if (this.companion.kind && this.companion.present) this.companion.appear(this.companion.kind, hero.x + 1.4, hero.z + (c.yaw ? -0.8 : 0.8));
        this.dungeon.update(this.time, 0, hero);
        this.showWhere();
        if (c.into) this.banner(`${ANNEX_ICONS[c.into]} ${ANNEX_NAMES[c.into]}`);
      }
      if (c.t >= DOOR_FADE + 0.12) {
        this.crossing = null;
        this.hud.fade.set(false);
      }
      return;
    }
    if ((this.phase !== 'fight' && this.phase !== 'cleared') || this.health <= 0 || this.dungeon.inOutpost) return;
    const here = annexAt(this.level, hero.x, hero.z);
    for (const { annex } of this.places) {
      if (here && here !== annex) continue;
      if (annex.kind === 'den' && !this.fox?.quest.burrowOpen) continue;
      for (const d of annex.doors) {
        const [from, to] = here ? [d.in, d.outTo] : [d.out, d.inTo];
        if (Math.hypot(hero.x - from.x, hero.z - from.z) > DOOR_REACH) continue;
        // (Looking the way you're going, except out of a door in a south wall: then back at it.)
        this.crossing = { t: 0, to, yaw: !here && to.z > d.in.z ? Math.PI : 0, into: here ? null : annex.kind, moved: false };
        this.hud.fade.set(true);
        this.sfx.whoosh();
        return;
      }
    }
  }

  /** The camera and the map keep to where the party is: out in the level, or in one of its places. */
  private showWhere(): void {
    this.arena.wallHeight = this.dungeon.cameraWall;
    const { annexes, map } = this.level;
    const inside = this.dungeon.inside;
    if (annexes?.length) this.minimap?.setRows(inside ? map.row(inside.box.z0) : 0, map.row(annexes[0].box.z0) + (inside ? map.rows : 0));
  }

  /** Q03 this step; returns its tracker line. */
  private updateCamp(dt: number): { text: string; done: boolean } | null {
    const c = this.camp;
    if (!c) return null;
    const hero = this.player.position;
    const fam = this.net?.familiarConnected && this.companion.kind ? this.companion.position : null;
    const near = (p: { x: number; z: number } | null, q: { x: number; z: number }, r: number) => !!p && Math.hypot(p.x - q.x, p.z - q.z) <= r;
    const hornsDown = c.horns.filter((h) => !h.alive).length;
    // An alarm reaches the cages if raised near them, or near a war horn still standing.
    let alarm = false;
    if (this.enemies.alarms > c.alarmsSeen) {
      c.alarmsSeen = this.enemies.alarms;
      const at = this.enemies.lastAlarm;
      alarm = near(at, c.plan.centre, CAMP.earshot) || c.horns.some((h) => h.alive && near(at, h, CAMP.hornReach));
    }
    const unlatch = c.plan.cages.map((cage) => Math.max(near(fam, cage, CAMP.unlatchRange) ? 1 / CAMP.familiarSeconds : 0, near(hero, cage, CAMP.unlatchRange) ? 1 / CAMP.heroSeconds : 0)) as [number, number, number];
    const found = c.plan.cages.some((cage) => near(hero, cage, CAMP.findRange) || near(fam, cage, CAMP.findRange));
    for (const ev of c.quest.step(dt, { found, unlatch, alarm, hornsDown, guardianDown: !this.enemies.guardianAlive })) {
      switch (ev.e) {
        case 'found':
          this.banner('🔓 Caravan folk in cages! Free them — keep the camp quiet');
          break;
        case 'unlatched': {
          const at = c.plan.cages[ev.cage];
          this.hud.toast('🔓 The cage swings open — they run for it!', 0xffd36b);
          this.effects.burst(at.x, 1.2, at.z, new THREE.Color(0xffd36b), 20, 4, 0.1);
          this.events.push({ e: 'ring', x: q(at.x), z: q(at.z), r: 1.6, c: 0xffd36b });
          this.sfx.coin();
          break;
        }
        case 'alarm':
          this.banner(`📯 Guards are coming for the captives — ${ev.seconds} s!`);
          break;
        case 'moved':
          this.banner(`The guards dragged ${ev.count === 1 ? 'one' : ev.count} to the keep`);
          break;
        case 'done': {
          const xp = c.quest.claimXp();
          if (xp) {
            this.gainXp(xp);
            this.hud.toast(`🔓 ${c.quest.freedDirect + c.quest.freedLate} caravan folk free · +${xp} XP`, 0xffd36b);
          }
          break;
        }
      }
    }
    // All three horns broken: the camp can't be raised any more.
    if (hornsDown === 3 && !c.silenced) {
      c.silenced = true;
      this.enemies.alarmRadius = 0;
      this.banner('📯 The war horns are silent — the camp can’t be raised');
    }
    c.site.update(c.quest.cages, c.quest.progress, dt, this.time);
    return campTrackerLine(c.quest, hornsDown);
  }

  private foxHome(): void {
    const f = this.fox!;
    if (!f.quest.claimReward()) return;
    this.banner('🦊 Home safe! The foxes open their burrow for you');
    this.gainXp(FOX.xp);
    this.effects.burst(f.plan.den.x, 1, f.plan.den.z, new THREE.Color(0xffc45a), 40, 5, 0.14);
    this.effects.ring(f.plan.den.x, f.plan.den.z, 0xffc45a, 3);
    this.events.push({ e: 'ring', x: q(f.plan.den.x), z: q(f.plan.den.z), r: 3, c: 0xffc45a });
    this.sfx.powerUp();
  }

  /** Q02 this step; returns its tracker line. */
  private updateKnight(dt: number): { text: string; done: boolean } | null {
    const k = this.knight;
    if (!k) return null;
    const hero = this.player.position;
    const fam = this.net?.familiarConnected && this.companion.kind ? this.companion.position : null;
    const near = (p: { x: number; z: number } | null, q: { x: number; z: number }, r: number) => !!p && Math.hypot(p.x - q.x, p.z - q.z) <= r;
    const boss = this.enemies.boss;
    const bossFight = !!boss && boss.kind === 'necromancer';
    const open = k.quest.state === 'bound' || k.quest.state === 'freeing';
    // The familiar at a standing rune stone gets its riddle (it fades if the familiar walks off).
    const at = open && fam && !this.riddle ? k.stones.findIndex((st, i) => st.alive && near(fam, k.plan.stones[i], KNIGHT.stoneRange)) : -1;
    if (at !== k.stoneAt) {
      k.stoneAt = at;
      k.riddle = at >= 0 ? this.newRiddle() : null;
    }
    // Taking the blade: the hero holds Interact at the lid.
    const atLid = k.quest.state === 'bound' && near(hero, k.plan.tomb, KNIGHT.plunderRange);
    const plunder = atLid && this.interactHeld ? dt : 0;
    const ev = k.quest.step(dt, { playerNear: near(hero, k.plan.tomb, KNIGHT.findRange) || near(fam, k.plan.tomb, KNIGHT.findRange), runeBroken: k.broke, plunder, holding: this.interactHeld, bossFight });
    k.broke = false;
    switch (ev) {
      case 'found':
        this.banner('🔵 “I am Sir Aldric. Free me — or take my blade.”');
        this.hud.toast('Breaking a rune frees him · opening the lid takes the blade · only one', 0x8fd8ff);
        this.sfx.calm();
        break;
      case 'rune': {
        this.hud.toast(`🔵 A rune stone breaks (${k.quest.runes}/3) — the dead stir!`, 0x8fd8ff);
        this.raiseSkeletons();
        break;
      }
      case 'freed': {
        this.raiseSkeletons();
        const r = k.quest.claim();
        if (r) this.gainXp(r.xp);
        this.banner('🔵 Sir Aldric is free! “I will be there.”');
        this.effects.burst(k.plan.tomb.x, 1.5, k.plan.tomb.z, new THREE.Color(0xbfe6ff), 40, 5, 0.12);
        this.events.push({ e: 'ring', x: q(k.plan.tomb.x), z: q(k.plan.tomb.z), r: 3, c: 0x8fd8ff });
        this.sfx.powerUp();
        k.riddle = null;
        break;
      }
      case 'plundered': {
        const r = k.quest.claim();
        if (r) this.gainXp(r.xp);
        const blade = makeItem(Math.random, 'epic', this.room + 2, 'weapon', 'onehand');
        this.pickups.spawn('item_epic', k.plan.tomb.x + 1.6, k.plan.tomb.z + 1.6, undefined, 0, { ...blade, name: 'Aldric’s Oath', stats: { damage: 0.3, crit: 0.12 } });
        this.banner('⚔️ You take Aldric’s Oath… the runes go dark');
        this.sfx.chest();
        break;
      }
      case 'left':
        this.hud.toast('🔵 Too late — Sir Aldric sleeps on', 0x8fd8ff);
        k.riddle = null;
        break;
    }
    // The Necromancer fight: Sir Aldric stands with you — or is raised against you.
    if (bossFight && !k.fought) {
      k.fought = true;
      if (k.quest.state === 'freed') {
        this.aldric = new Ally('aldric', hero.x - 2, hero.z + 1, Infinity);
        this.scene.add(this.aldric.group);
        if (boss instanceof Monster) boss.summonCap = KNIGHT.skeletonCap;
        this.banner('⚔️ Sir Aldric stands with you!');
      }
    }
    if (bossFight && k.quest.state === 'plundered' && !k.raised && boss && boss.hp <= boss.maxHp * KNIGHT.raiseAt) {
      k.raised = true;
      this.enemies.spawnAwake(['knight'], boss.x + 3, boss.z + 2, this.dungeon.obstacles);
      this.banner('💀 “You woke him for me!” The Necromancer raises Sir Aldric!');
      this.sfx.wave();
    }
    this.updateAldric(dt);
    // The prompt, the tomb's look.
    if (atLid || !this.dungeon.tentAt) this.hud.actionBar.setPrompt(atLid ? 'Hold — take Sir Aldric’s blade' : null, k.quest.plunderHeld / KNIGHT.plunderSeconds);
    const solo = !fam && open ? k.stones.findIndex((st) => st.alive) : -1;
    k.site.update(k.quest.state, k.quest.runes, solo, k.quest.plunderHeld / KNIGHT.plunderSeconds, dt, this.time);
    return knightTrackerLine(k.quest);
  }

  /** Two skeletons crawl out near the tomb each time a rune stone breaks. */
  private raiseSkeletons(): void {
    const t = this.knight!.plan.tomb;
    this.enemies.spawnAwake(Array(KNIGHT.skeletonsPerStone).fill('skeleton'), t.x + 2.5, t.z - 2, this.dungeon.obstacles);
    this.effects.burst(t.x + 2.5, 0.4, t.z - 2, new THREE.Color(0xe0d6b8), 18, 4, 0.12);
  }

  /** Sir Aldric in the Necromancer fight; he goes when it's over. */
  private updateAldric(dt: number): void {
    const a = this.aldric;
    if (!a) return;
    if (!this.enemies.guardianAlive) a.dismiss();
    const p = this.player.position;
    const foe = this.enemies.all
      .filter((s) => s.alive && !s.hidden && !s.inert && !this.enemies.isAsleep(s) && Math.hypot(s.x - p.x, s.z - p.z) < 18)
      .sort((x, y) => Math.hypot(x.x - a.x, x.z - a.z) - Math.hypot(y.x - a.x, y.z - a.z))[0];
    const hit = a.update(dt, p, foe ?? null, this.dungeon.obstacles, this.time);
    if (hit) {
      for (const s of [...this.enemies.all]) {
        if (!s.alive || s.hidden || s.inert || Math.hypot(s.x - hit.x, s.z - hit.z) > KNIGHT.ally.radius + s.radius) continue;
        this.damage(s, s.x - a.x, s.z - a.z, KNIGHT.ally.damage);
      }
      this.effects.burst(hit.x, 1, hit.z, new THREE.Color(0xbfe6ff), 12, 4, 0.08);
    }
    if (a.done) {
      this.scene.remove(a.group);
      this.aldric = null;
    }
  }

  /** A blow on a rune stone: the familiar's riddles break them; playing solo, the hero's blows do (in order). */
  private strikeRuneStone(stone: Enemy): void {
    const k = this.knight;
    if (!k) return;
    const open = k.quest.state === 'bound' || k.quest.state === 'freeing';
    if (!open) return;
    const solo = !(this.net?.familiarConnected && this.companion.kind);
    if (!solo) {
      if (!k.soloHint) this.hud.toast('🔵 The runes answer to your familiar’s riddles', 0x8fd8ff);
      k.soloHint = true;
      return;
    }
    const next = k.stones.find((st) => st.alive);
    if (stone !== next) {
      this.hud.toast('🔵 Break the glowing one first', 0x8fd8ff);
      return;
    }
    this.breakRuneStone(stone);
  }

  private breakRuneStone(stone: Enemy): void {
    stone.hurt(1e9, 0, 1);
    this.knight!.broke = true;
    this.effects.burst(stone.x, 1.2, stone.z, new THREE.Color(0x8fd8ff), 30, 5, 0.12);
    this.events.push({ e: 'ring', x: q(stone.x), z: q(stone.z), r: 1.6, c: 0x8fd8ff });
    this.sfx.burst();
  }

  /** The familiar's answer to a rune stone's riddle. */
  private answerKnightRiddle(value: number): void {
    const k = this.knight;
    if (!k?.riddle || k.stoneAt < 0) return;
    if (value !== k.riddle.answer) {
      k.riddle = this.newRiddle(k.riddle);
      k.misses++;
      this.events.push({ e: 'riddle', ok: 0 });
      return;
    }
    const stone = k.stones[k.stoneAt];
    k.riddle = null;
    k.stoneAt = -1;
    this.events.push({ e: 'riddle', ok: 1, ...(k.quest.runes + 1 >= 3 ? { done: 1 } : {}) });
    if (stone?.alive) this.breakRuneStone(stone);
  }

  private campTuple(): number[] {
    const c = this.camp!;
    return [
      CAMP_STATUSES.indexOf(c.quest.status), q(c.quest.alarmLeft), c.horns.filter((h) => !h.alive).length,
      ...c.quest.cages.map((s) => CAGE_STATES.indexOf(s)), ...c.quest.progress.map(q),
    ];
  }

  private frame(timestamp: number): void {
    this.timer.update(timestamp);
    const real = Math.min(this.timer.getDelta(), MAX_FRAME);
    if (this.hitStop > 0) this.hitStop = Math.max(0, this.hitStop - real); // the action freezes for a beat
    else this.accumulator += real;
    while (this.accumulator >= STEP) {
      this.update(STEP);
      this.accumulator -= STEP;
    }
    this.numbers.update(real);
    if (!this.headless) (this.quality ??= new AutoQuality(this.renderer)).frame(real);
    // Music: the room's while a run is on (for a boss, a fight, a quest or neither), silent on the title.
    if (this.state === 'playing') this.musicZone = this.zonePicker.step(real, this.musicMoment());
    else {
      this.zonePicker.reset();
      this.musicZone = 'normal';
    }
    this.sfx.music.play(this.state === 'playing' || this.state === 'won' ? this.room : -1, this.musicZone);
    this.sfx.music.update();
    if (!this.headless && this.hud.menu.open && this.hud.menu.screen !== 'pause') this.drawMenu(real);
    else if (!this.headless) {
      // Walls and trees between the camera and the elf fade out.
      this.dungeon.fadeBetween(this.camera.position, this.player.position, real);
      for (const e of this.enemies.all) if (e instanceof Monster) e.visual.clearView?.(this.camera.position, this.player.position, real);
      // Camera shake: a jitter that fades out (applied only for this render).
      this.shake = Math.max(0, this.shake - real * 2.2);
      this.shakeOffset.set((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.camera.position.add(this.shakeOffset);
      standAt(this.player.position.x, this.player.position.z);
      this.renderer.render(this.scene, this.camera);
      this.camera.position.sub(this.shakeOffset);
    }
    this.onFrame?.();
  }

  /** Behind the menu: the hero picker's stage (the other screens cover the picture). */
  private drawMenu(dt: number): void {
    const { menu } = this.hud;
    if (!this.stage) {
      this.stage = new HeroStage(import.meta.env.BASE_URL, menu.hero);
      const stage = this.stage;
      stage.load().then(() => menu.stageReady(), (err) => console.error(err));
      menu.onStageClick = (x, y) => stage.at((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2);
    }
    if (menu.screen !== 'home' || !this.stage.ready) return; // (the painting is shown)
    this.stage.choose(menu.hero);
    const { right, below } = menu.covered();
    this.stage.resize(innerWidth, innerHeight, right, below);
    this.stage.update(dt);
    this.stage.render(this.renderer);
  }

  private update(dt: number): void {
    this.time += dt;
    this.dungeon.update(this.time, dt, this.player.position);
    this.updateAmbience(dt);
    // The bag and the skill tree pause a solo game; with a familiar along (or at the merchant) the game keeps going.
    const panel = this.panelOpen;
    const menu = panel && (this.phase === 'shop' || !!this.net?.familiarConnected);
    const running = this.state === 'playing' && (this.player.isActive || this.practice || menu);
    if (this.inv.version !== this.gearVersion) this.refreshGear();
    this.steps++;
    if (this.net?.familiarConnected && this.steps % (running ? SNAPSHOT_EVERY : IDLE_SNAPSHOT_EVERY) === 0) {
      this.net.sendSnapshot(this.snapshot(running));
    }
    this.hud.actionBar.setVisible(running && !this.headless);
    this.hud.castBar.setPad(running && !panel && !this.headless, this.spellbook.active);
    this.setBagButton(this.state === 'playing' && !this.headless && !this.practice);
    this.minimap.setVisible(running && !this.headless && !this.practice);
    this.skillPick.show(this.offerSkill && running && !panel && !this.headless && !this.letters && !this.touched ? this.firstSkills() : null);
    if (running) this.updateMinimap(dt);
    if (!running) {
      // Paused / title / game over: keep the scene alive but frozen.
      this.player.update(0, false);
      this.elf.updatePose(dt); // the death fall / victory pose keeps playing
      return;
    }

    this.resources.tick(dt);
    this.updateWard(dt);
    this.cooldowns.tick(dt);
    this.hud.actionBar.update(this.resources);
    this.showMana();
    this.showSpells();
    this.showCooldowns();
    this.player.update(dt, !panel && !this.crossing);
    this.playTime += dt;
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.elf.group.visible = this.invulnerable === 0 || Math.floor(this.time * 16) % 2 === 0;

    this.shoot(dt);
    this.updateZones(dt);
    this.updateSkills(dt);
    this.updateMagic(dt);
    this.updateQuests(dt);
    // Nothing stirs before the hero starts, or while walking between levels.
    const still = !this.practice && (this.phase === 'ready' || this.phase === 'transition' || this.phase === 'shop');
    this.updateOutpost(dt);
    this.enemies.lure = this.pack.wolves.length || this.pack.bear || this.turrets.all.length || this.companion.able ? (s) => this.lured(s) : null;
    const { spits, strikes } = still ? { spits: [], strikes: [] } : this.enemies.update(dt, this.player.position, this.dungeon.obstacles);
    for (const spit of spits) {
      this.globs.fire(spit);
      this.sfx.spit();
      this.events.push({ e: 'spit' });
    }
    for (const strike of strikes) this.enemyStrike(strike);
    if (this.steps % 6 === 0) this.enemies.cull(this.player.position, 50);
    if (!still && this.steps % 6 === 3) this.checkAmbushes();
    if (this.enemies.alarms > this.alarmsShown) {
      this.alarmsShown = this.enemies.alarms;
      this.banner('📯 The camp is raised!');
      this.sfx.wave();
    }
    this.showHealPulses();
    this.syncBoss();
    this.updateGlobs(dt);

    for (const hit of this.arrows.update(dt, this.enemies.all, this.rockWalls.length ? this.dungeon.obstacles.filter((o) => !o.own) : this.dungeon.obstacles)) {
      if (hit.look === LOOK_FIREBALL) this.fireballBurst(hit.slime.x, hit.slime.z, hit.dirX, hit.dirZ, hit.power, hit.slime);
      else this.arrowHit(hit);
    }
    for (const f of this.arrows.fizzled) this.fireballBurst(f.x, f.z, f.dirX, f.dirZ, f.power, null);

    this.updateFamiliar(dt);
    this.updateUltimate(dt);
    this.pings.update(dt, this.time);
    if (this.steps % 60 === 0) this.combos.prune(this.time);
    this.hud.setFamiliarMeter(this.companion.kind ? this.meter.value / METER.max : 0);
    // The King Crab: the familiar grows giant while it lasts.
    this.companion.body?.group.scale.setScalar(this.crabScale);
    this.rest(dt);
    this.player.speedScale = (1 + this.heroGear.moveSpeed) * (this.powers.has('swift') ? 1.35 : 1) * (1 + this.haste); // gear, Swiftness, Haste
    this.updatePack(dt);
    this.updateMechanic(dt);

    this.checkContacts();
    this.updatePowerUps(dt);
    this.effects.update(dt);
    this.updateWaves(dt);
  }

  /** Fire crackle follows the elf: louder near torches, panned by where they are on screen. */
  private updateAmbience(dt: number): void {
    this.cameraRight.setFromMatrixColumn(this.camera.matrixWorld, 0);
    const { level, pan } = fireAmbience(this.player.position, this.cameraRight.x, this.cameraRight.z, this.dungeon.fireSources);
    this.sfx.setAmbience(level, pan, dt);
  }

  private shoot(dt: number): void {
    this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.phase === 'ready' && !this.practice) return; // nothing to shoot at until the hero starts
    if (!this.player.trigger || this.fireCooldown > 0 || this.player.dashing || this.burst || this.charging) return;
    const bear = this.bearLeft > 0;
    const attack = this.attack();
    const robot = this.robotLeft > 0;
    const interval = robot ? SKILL_VALUES.steamrobot.every : bear ? SKILL_VALUES.werebear.every / (1 + this.pack.haste) : attack.kind === 'arrow' ? FIRE_INTERVAL : attack.interval;
    this.fireCooldown = ((this.powers.has('rapid') ? interval / 2 : interval) / ((1 + this.heroGear.attackSpeed) * (1 + this.haste))) * (this.quickShot ? SKILL_VALUES.roll.quick : 1);
    this.quickShot = false;

    const p = this.player.position;
    const dir = this.player.aimDirection(this.aim);
    if (bear) {
      const V = SKILL_VALUES.werebear;
      this.meleeSwing(dir, V.reach, V.arc, V.damage);
      return;
    }
    if (robot) {
      const V = SKILL_VALUES.steamrobot;
      this.meleeSwing(dir, V.reach, V.arc, 0, V.damage);
      return;
    }
    if (this.kingLeft > 0 && attack.kind === 'melee') {
      const V = SKILL_VALUES.mountainking;
      this.meleeSwing(dir, V.reach, V.arc, 0, V.damage[this.kingRank]);
      return;
    }
    if (attack.kind === 'melee') {
      // Frenzy: the swing hits everything around you, with more reach.
      const frenzy = this.powers.has('multishot');
      this.meleeSwing(dir, (attack.range ?? 3) + (frenzy ? 1 : 0), frenzy ? Math.PI : attack.arc ?? 1);
      return;
    }
    // Gentle aim assist: snap to an enemy near the crosshair line.
    const alive = this.enemies.all.filter((s) => s.alive && !s.hidden);
    const assist = this.mode === 'touch' ? TOUCH_AIM_ASSIST_ANGLE : AIM_ASSIST_ANGLE;
    const i = pickAimTarget(p, dir.x, dir.z, alive, assist, AIM_ASSIST_RANGE);
    if (i >= 0) dir.set(alive[i].x - p.x, 0, alive[i].z - p.z).normalize();

    this.player.faceShot(dir);
    const volley = this.takeVolley(attack.kind === 'arrow');
    const look = attack.kind === 'bolt' ? 1 : attack.kind === 'spear' ? 2 : 0;
    const shot = { pierce: this.powers.has('pierce') || !!attack.pierce, enchant: this.enchantBits, look, head: this.headshotChance() };
    const count = this.powers.has('multishot') ? MULTISHOT_ARROWS : 1;
    for (const d of spreadDirections(dir.x, dir.z, count, MULTISHOT_SPREAD)) this.loose(d, volley, shot);
    this.sfx.twang();
    this.events.push({ e: 'twang' });
  }

  /** What one shot looses now: a single arrow, or Double Shot's (one of its shots used up). */
  private takeVolley(arrow: boolean): Volley {
    if (!arrow || this.doubleShots <= 0) return ONE_ARROW;
    this.doubleShots--;
    this.showDoubleShots();
    return this.doubleVolley();
  }

  private doubleVolley(): Volley {
    const V = SKILL_VALUES.doubleshot;
    const r = Math.max(1, this.leveling.rank('doubleshot')) - 1;
    return { arrows: V.arrows[r], power: V.power[r], spread: V.spread[r] };
  }

  /** Looses a volley along `d`: side by side, or fanned out. */
  private loose(d: { x: number; z: number }, volley: Volley, shot: { pierce?: boolean; enchant?: number; look?: number; head?: number }): void {
    const p = this.player.position;
    for (let i = 0; i < volley.arrows; i++) {
      const k = i - (volley.arrows - 1) / 2;
      const side = k * (volley.arrows > 2 ? 0.45 : 0.7); // sideways (perpendicular to the shot)
      const a = Math.atan2(d.x, d.z) + -k * volley.spread;
      const at = volley.spread ? { x: Math.sin(a), z: Math.cos(a) } : d;
      this.arrows.fire(p.x + d.x * 0.6 - d.z * side, p.z + d.z * 0.6 + d.x * side, at, { ...shot, power: volley.power });
    }
  }

  /** Headshot: the chance each of the archer's arrows has. */
  private headshotChance(): number {
    const r = this.leveling.rank('headshot');
    return r && this.attack().kind === 'arrow' ? SKILL_VALUES.headshot.chance[r - 1] : 0;
  }

  /** An arrow strikes: its damage, or a headshot (a kill; on a boss, double damage). */
  private arrowHit(hit: ArrowHit): void {
    const t = hit.slime;
    const base = this.arrowDamage() * hit.power;
    if (hit.look === LOOK_RIVET) {
      this.damage(t, hit.dirX, hit.dirZ, base, true);
      return;
    }
    let amount = base;
    if (hit.head > 0 && !t.inert && t.kind !== 'runestone' && t.alive && Math.random() < hit.head) {
      amount = t.bossName ? amount * SKILL_VALUES.headshot.boss : t.maxHp * 1000; // (whatever its shield takes off)
      this.word('Headshot!', t.x, t.radius * 1.6 + 1.7, t.z);
    }
    this.damage(t, hit.dirX, hit.dirZ, amount, true);
    if (hit.enchant) this.enchantHit(t, hit.dirX, hit.dirZ, base, hit.enchant);
    this.overchargeHit(t, base);
  }

  /** A word over someone's head, on both screens. */
  private word(text: (typeof WORDS)[number], x: number, y: number, z: number): void {
    this.numbers.show(text, x, y, z, text === 'Headshot!' ? 'big' : 'gold');
    this.events.push({ e: 'word', w: WORDS.indexOf(text), x: q(x), y: q(y), z: q(z) });
  }

  /** A sword / twin-blade swing: everything in the arc in front takes the hit (and the enchantment with it). */
  private meleeSwing(dir: THREE.Vector3, range: number, arc: number, claws = 0, giant = 0): void {
    const p = this.player.position;
    // Gentle aim assist toward the nearest foe in reach.
    const near = this.enemies.all
      .filter((s) => s.alive && !s.hidden && Math.hypot(s.x - p.x, s.z - p.z) < range + s.radius + 1.5)
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (near) dir.set(near.x - p.x, 0, near.z - p.z).normalize();
    this.player.faceShot(dir);
    const struck = this.enemies.all
      .filter((s) => s.alive && !s.hidden && inSwing(p.x, p.z, dir.x, dir.z, range, arc, s))
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    let enchant = this.enchantBits;
    for (const s of struck) {
      if (!s.alive) continue; // the lightning already got it
      this.enemies.wake(s);
      const base = this.arrowDamage() * (claws || giant || 1);
      this.damage(s, s.x - p.x, s.z - p.z, base, true);
      if (enchant) this.enchantHit(s, dir.x, dir.z, base, enchant);
      this.overchargeHit(s, base);
      if (giant && s.alive && !s.bossName && !s.inert) {
        const d = Math.hypot(s.x - p.x, s.z - p.z) || 1;
        s.shove((s.x - p.x) / d, (s.z - p.z) / d, SKILL_VALUES.mountainking.shove);
      }
      enchant = afterFirstHit(enchant);
    }
    if (claws) {
      this.showClaws(p.x, p.z, Math.atan2(dir.x, dir.z), range, arc, true);
      if (struck.length) this.shake = Math.max(this.shake, 0.14);
      return;
    }
    // The slash: a fan of sparks along the arc.
    for (let k = -2; k <= 2; k++) {
      const a = Math.atan2(dir.x, dir.z) + (k / 2) * arc * 0.8;
      this.effects.burst(p.x + Math.sin(a) * range * 0.75, 1.2, p.z + Math.cos(a) * range * 0.75, new THREE.Color(0xf4f6ff), 3, 2, 0.08);
    }
    this.sfx.whoosh();
    if (giant) {
      this.slash(dir, range, arc, 0xffd36b);
      this.sfx.slam();
    }
    if (struck.length) this.shake = Math.max(this.shake, giant ? 0.22 : 0.08);
    this.events.push({ e: 'twang' });
  }

  /** The familiar's creature: walking, biting, and whatever spells went off this step. */
  private updateFamiliar(dt: number): void {
    const kind = this.companion.kind;
    if (!kind) {
      this.famBadge.hide();
      return;
    }
    this.growFamiliar(kind);
    const c = this.companion.position;
    const p = this.player.position;
    const life = this.companion.life;
    const up = life.update(dt, Math.hypot(p.x - c.x, p.z - c.z) < HELP.reach);
    if (up) {
      this.effects.ring(c.x, c.z, FAMILIARS[kind].color, 2.5);
      this.sfx.powerUp();
      this.events.push({ e: 'fam', k: 2, x: q(c.x), z: q(c.z) });
      if (up === 'helped') this.hud.toast(`${FAMILIARS[kind].emoji} ${FAMILIARS[kind].name} is back up!`, FAMILIARS[kind].color);
    }
    const r = this.companion.update(dt, this.enemies.all, this.dungeon.obstacles, this.companion.little ? this.minder() : null);
    this.famBadge.show(c.x, this.companion.height, c.z, life.share, life.up ? null : life.waking, this.time, this.crabScale);
    // Those it has just hit turn on it for a moment, and hurt it if they reach it.
    for (const [s, t] of this.famGrudges) {
      if (t - dt < -FAM_GRUDGE.rest || !s.alive) {
        this.famGrudges.delete(s);
        continue;
      }
      this.famGrudges.set(s, t - dt);
      if (s.harmless || s.touchDamage <= 0 || this.companion.height > 0.5 || !this.famLure(s)) continue;
      if (Math.hypot(s.x - c.x, s.z - c.z) > s.radius + FAMILIARS[kind].radius + 0.25) continue;
      this.hurtFamiliar(s.touchDamage * this.enemies.power(s));
      s.onHitTarget();
    }
    const push = (s: Enemy, amount: number) => {
      const dx = s.x - c.x;
      const dz = s.z - c.z;
      const d = Math.hypot(dx, dz) || 1;
      this.damage(s, dx / d, dz / d, amount * this.famPower);
    };
    if (r.bitten) {
      push(r.bitten, r.biteDamage);
      this.meter.bite(r.biteDamage);
      this.provoke(r.bitten);
      this.events.push({ e: 'bite' });
    }
    for (const s of r.pounceHits) push(s, POUNCE_DAMAGE);
    if (r.pounceHits.length) this.spellLanded(r.pounceHits, false);
    if (r.landed) {
      this.effects.ring(c.x, c.z, 0xd9cbb0, 2.2);
      this.effects.burst(c.x, 0.3, c.z, new THREE.Color(0xb8a98f), 16, 4, 0.12);
      this.sfx.land();
      this.events.push({ e: 'land', x: q(c.x), z: q(c.z) });
    }
    for (const id of r.cast) this.castSpell(id);
  }

  /** Its damage: gear, and its cards (a little one just gets stronger with the levels). */
  private get famPower(): number {
    const grown = this.companion.little ? LITTLE_STEP.power * (this.leveling.level - 1) : this.growth.bonus('bite');
    return (1 + this.famGear.famPower) * (1 + grown);
  }

  /** What the familiar has from its gear, the level and its cards. */
  private growFamiliar(kind: FamiliarKind): void {
    const c = this.companion;
    const g = this.growth;
    const lv = this.leveling.level;
    c.cooldownScale = 1 - this.famGear.famCooldown;
    c.speedScale = 1 + this.famGear.famSpeed + (c.little ? 0 : g.bonus('speed'));
    c.spellScale[0] = 1 - (c.little ? LITTLE_STEP.wait * (lv - 1) : g.bonus('first'));
    c.spellScale[1] = 1 - (c.little ? LITTLE_STEP.wait * (lv - 1) : g.bonus('second'));
    this.meter.gain = 1 + (c.little ? 0 : g.bonus('ultimate'));
    c.life.setMax(kind, lv, c.little ? 0 : g.bonus('health'));
  }

  /** The awake foe nearest the familiar, for a little one's spells. */
  private famFoe(): Enemy | null {
    const c = this.companion.position;
    let best: Enemy | null = null;
    let least = 13;
    for (const s of this.enemies.all) {
      if (!s.alive || s.hidden || s.inert || this.enemies.isAsleep(s)) continue;
      const d = Math.hypot(s.x - c.x, s.z - c.z);
      if (d < least && walkMap().lineOfSight(c, s)) [best, least] = [s, d];
    }
    return best;
  }

  private minder(): Minder {
    const hero = this.player.position;
    return {
      hero,
      foe: this.famFoe(),
      hold: !!this.riddle || !!this.knight?.riddle,
      clear: (a) => walkMap().raycast(a.x, a.z, hero.x, hero.z, 0.35) === null,
      way: (a, r) => this.enemies.wayToHero(a.x, a.z, r),
    };
  }

  /** `s` has been hit by the familiar: it may go for it a moment. */
  private provoke(s: Enemy): void {
    if (!s.bossName && !this.famGrudges.has(s)) this.famGrudges.set(s, FAM_GRUDGE.seconds);
  }

  /** The familiar, if `s` is after it now. */
  private famLure(s: Enemy): { x: number; z: number; radius: number } | null {
    const c = this.companion;
    if (!c.able || !c.kind || !((this.famGrudges.get(s) ?? 0) > 0)) return null;
    const at = c.position;
    return Math.hypot(s.x - at.x, s.z - at.z) < 8 && walkMap().lineOfSight(s, at) ? { x: at.x, z: at.z, radius: FAMILIARS[c.kind].radius } : null;
  }

  private hurtFamiliar(amount: number): void {
    const f = this.companion;
    // (Not mid-leap, nor as the giant King Crab.)
    if (!f.kind || !f.able || f.height > 0.5 || this.ult?.kind === 'crab') return;
    const taken = scaledDamage(amount);
    const how = f.life.hurt(taken);
    if (how === 'missed') return;
    const { x, z } = f.position;
    const def = FAMILIARS[f.kind];
    this.effects.burst(x, 0.8, z, new THREE.Color(def.color), how === 'down' ? 26 : 8, 4, 0.1);
    this.numbers.show(taken, x, 1.9, z, 'hurt');
    this.events.push({ e: 'num', x: q(x), y: 1.9, z: q(z), n: taken, k: 2 }, { e: 'fam', k: how === 'down' ? 1 : 0, x: q(x), z: q(z) });
    if (how !== 'down') return;
    this.famGrudges.clear();
    this.sfx.hurt();
    this.hud.toast(f.little ? `${def.emoji} ${def.name} is dizzy` : `${def.emoji} ${def.name} is down! Stand by it to help it up`, 0xff8a8a);
  }

  /** A riddle that suits whoever plays the familiar. */
  private newRiddle(missed?: Riddle | null): Riddle {
    return riddleFor(this.companion.little, Math.random, missed);
  }

  /** Effects of a familiar spell (cooldown already started by the companion). */
  private castSpell(id: SpellId): void {
    const p = this.player.position;
    const spell = SPELLS[id];
    const c = this.spellSpot(id);
    const color = new THREE.Color(this.companion.kind ? FAMILIARS[this.companion.kind].color : 0xffffff);
    // Who it reached (foes: for combos and the meter), or whether it helped the elf instead.
    let affected: Enemy[] = [];
    let helps = false;
    switch (id) {
      case 'burst': {
        const hit = this.enemies.stunAround(c.x, c.z, spell.radius, spell.duration);
        affected = hit;
        this.effects.ring(c.x, c.z, color, spell.radius);
        this.effects.burst(c.x, 0.8, c.z, color, 30, 7, 0.14);
        for (const s of hit) this.effects.burst(s.x, s.radius * 1.6, s.z, STUN_STAR, 6, 3, 0.1);
        this.sfx.burst();
        break;
      }
      case 'shell':
        this.powers.add('shield');
        this.shieldHits = Math.max(this.shieldHits, 1);
        this.shieldByFam = helps = true;
        this.effects.burst(p.x, 1.2, p.z, new THREE.Color(POWER_UPS.shield.color), 24, 5, 0.12);
        this.effects.ring(p.x, p.z, POWER_UPS.shield.color, 1.8);
        this.hud.toast('🐚 Shell Shield!', POWER_UPS.shield.color);
        this.sfx.powerUp();
        break;
      case 'spring':
        helps = true;
        this.zones.push({ id: this.nextZoneId++, kind: ZONE_SPRING, x: c.x, z: c.z, r: spell.radius, t: spell.duration, healed: false });
        this.effects.ring(c.x, c.z, SPRING_BLUE, spell.radius);
        this.effects.burst(c.x, 0.4, c.z, SPRING_BLUE, 20, 4, 0.1);
        this.sfx.spring();
        break;
      case 'calm': {
        const hit = this.enemies.calmAround(c.x, c.z, spell.radius, spell.duration);
        affected = hit;
        this.effects.ring(c.x, c.z, CALM_PINK, spell.radius);
        this.effects.burst(c.x, 1, c.z, CALM_PINK, 30, 5, 0.12);
        for (const s of hit) this.effects.burst(s.x, s.radius * 1.6, s.z, CALM_PINK, 5, 2, 0.1);
        this.sfx.calm();
        break;
      }
      case 'pounce':
        this.effects.burst(c.x, 0.3, c.z, new THREE.Color(0xb8a98f), 10, 3, 0.1);
        this.sfx.whoosh();
        break;
      case 'bubble':
        this.powers.add('shield');
        this.shieldHits = BUBBLE_HITS;
        this.shieldByFam = helps = true;
        this.effects.burst(p.x, 1.2, p.z, WATER_BLUE, 28, 5, 0.12);
        this.effects.ring(p.x, p.z, WATER_BLUE, 1.8);
        this.hud.toast(`🫧 Bubble Shield! (${BUBBLE_HITS} hits)`, 0x8fd4ff);
        this.sfx.bubble();
        break;
      case 'jet': {
        // A blast of water the way the goldfish faces: knocks foes back and drenches them (slowed).
        const h = this.companion.facing;
        const dx = Math.sin(h);
        const dz = Math.cos(h);
        for (const s of [...this.enemies.all]) {
          if (!s.alive || s.hidden || !inJet(c, h, s, s.radius)) continue;
          affected.push(s);
          this.damage(s, dx, dz, JET.damage * this.famPower);
          s.shove(dx, dz, JET.shove);
          this.drench(s);
          s.soak(spell.duration, JET.slow);
          this.effects.burst(s.x, s.radius, s.z, WATER_BLUE, 8, 4, 0.1);
        }
        for (let i = 1; i <= 6; i++) this.effects.burst(c.x + dx * i * 1.15, 0.7, c.z + dz * i * 1.15, WATER_BLUE, 8, 3 + i * 0.3, 0.12);
        this.sfx.jet();
        break;
      }
      case 'tongue': {
        // Yank the nearest enemy in reach over to the iguana, stunned; bosses only flinch.
        let prey: Enemy | null = null;
        let best: number = spell.radius;
        for (const s of this.enemies.all) {
          if (!s.alive || s.hidden) continue;
          const d = Math.hypot(s.x - c.x, s.z - c.z) - s.radius;
          if (d < best) {
            best = d;
            prey = s;
          }
        }
        const h = prey ? Math.atan2(prey.x - c.x, prey.z - c.z) : this.companion.facing;
        const reach = prey ? Math.hypot(prey.x - c.x, prey.z - c.z) : 3;
        for (let i = 1; i <= 8; i++) this.effects.burst(c.x + (Math.sin(h) * reach * i) / 8, 0.7, c.z + (Math.cos(h) * reach * i) / 8, TONGUE_PINK, 3, 1.5, 0.08);
        if (prey) {
          if (prey.bossName) prey.stun(TONGUE_BOSS_FLINCH);
          else {
            prey.shove(-Math.sin(h), -Math.cos(h), Math.max(0, reach - prey.radius - 1.2));
            prey.stun(spell.duration);
          }
          this.effects.burst(prey.x, prey.radius, prey.z, TONGUE_PINK, 10, 3, 0.1);
          affected = [prey];
        }
        this.sfx.whoosh();
        this.spellLanded(affected, false);
        this.events.push({ e: 'spell', id: SPELL_IDS.indexOf(id), x: q(c.x), z: q(c.z), h: q(h), d: q(reach) });
        return;
      }
      case 'ward':
        this.ward = spell.duration;
        this.wardSaved = false;
        helps = true;
        this.effects.ring(p.x, p.z, JADE, spell.radius);
        this.effects.burst(p.x, 1, p.z, new THREE.Color(JADE), 24, 4, 0.1);
        this.hud.toast('💚 Jade Ward!', JADE);
        this.sfx.spring();
        break;
      case 'howl': {
        // Enemies around panic and run off (calmed: harmless, wandering away); bosses only flinch.
        const near = this.enemies.all.filter((s) => s.alive && !s.hidden && !s.inert && Math.hypot(s.x - c.x, s.z - c.z) <= spell.radius + s.radius);
        affected = near;
        for (const s of near) {
          if (s.bossName) s.stun(HOWL_BOSS_FLINCH);
          else s.calm(spell.duration);
          this.effects.burst(s.x, s.radius * 1.6, s.z, HOWL_BLUE, 5, 2, 0.1);
        }
        this.effects.ring(c.x, c.z, HOWL_BLUE, spell.radius);
        this.effects.burst(c.x, 1.2, c.z, HOWL_BLUE, 30, 6, 0.12);
        // …and the elf, roused, shoots faster for a while.
        this.powers.add('rapid', HOWL_RAPID_SECONDS);
        const p = this.player.position;
        this.effects.burst(p.x, 1.1, p.z, new THREE.Color(POWER_UPS.rapid.color), 16, 4, 0.1);
        this.hud.toast(`🌕 War Howl! ${POWER_UPS.rapid.icon} ${POWER_UPS.rapid.label}`, POWER_UPS.rapid.color);
        this.sfx.howl();
        break;
      }
    }
    this.spellLanded(affected, helps);
    this.events.push({ e: 'spell', id: SPELL_IDS.indexOf(id), x: q(c.x), z: q(c.z), h: q(this.companion.facing) });
  }

  /**
   * A familiar spell went off: it fills the meter if it reached someone, and sets foes up for combos.
   * `fills` false for the ultimate's own hits (they'd refill the meter it was just spent from).
   */
  private spellLanded(affected: readonly Enemy[], helps: boolean, fills = true): void {
    const foes = affected.filter((s) => !s.inert);
    if (foes.length) {
      if (fills) this.meter.spell(foes.length);
      this.combos.mark(foes.map((s) => s.id), this.time);
      this.famStats.stuns += foes.length;
      for (const s of foes) this.provoke(s);
    } else if (helps && fills) this.meter.spell(1);
  }

  /** Where a spell goes off: at the familiar; a little one's on whoever it's meant for. */
  private spellSpot(id: SpellId): { x: number; z: number } {
    const c = this.companion.position;
    if (!this.companion.little) return c;
    if (id === 'spring' && this.health < this.maxHealth) return { x: this.player.position.x, z: this.player.position.z };
    if (id !== 'spring' && id !== 'burst' && id !== 'calm' && id !== 'howl') return c;
    const foe = this.famFoe();
    return foe && Math.hypot(foe.x - c.x, foe.z - c.z) > SPELLS[id].radius * 0.8 ? { x: foe.x, z: foe.z } : c;
  }

  /** Soothing Spring pools slow enemies and heal the elf once; burning ground hurts while the elf stands in it. */
  private updateZones(dt: number): void {
    const p = this.player.position;
    let burning = 0; // damage per second from fire / poison underfoot
    for (const z of this.zones) {
      z.t -= dt;
      if (z.kind === ZONE_LIGHT) continue; // (updateLight)
      if (z.kind !== ZONE_SPRING) {
        if (Math.hypot(p.x - z.x, p.z - z.z) <= z.r + PLAYER_RADIUS * 0.5) burning = Math.max(burning, z.kind === ZONE_FIRE ? ELEMENTAL_ATTACKS.fire.burnDps : POISON.dps);
        continue;
      }
      for (const s of this.enemies.all) {
        if (Math.hypot(s.x - z.x, s.z - z.z) <= z.r + s.radius * 0.5) {
          s.slow = Math.min(s.slow, SPRING_SLOW);
          if (!s.inert) this.combos.mark([s.id], this.time); // slowed in the familiar's pool: set up for a combo
        }
      }
      if (!z.healed && this.health < this.maxHealth && Math.hypot(p.x - z.x, p.z - z.z) <= z.r) {
        z.healed = true;
        if (this.health < this.maxHealth * SAVE_HEALTH) this.famSave('♨️');
        this.heal(HEALING.spring);
        this.hud.toast(`♨️ +${HEALING.spring} HP`, 0x8fe8f5);
        this.effects.burst(p.x, 1.2, p.z, new THREE.Color(0xff4d5e), 14, 4, 0.12);
        this.sfx.powerUp();
        this.events.push({ e: 'heal', x: q(p.x), z: q(p.z) });
      }
    }
    this.zones = this.zones.filter((z) => z.t > 0);
    this.springPools.sync(this.zoneTuples(), dt, this.time);
    this.updateBurn(dt, this.player.dashing ? 0 : burning);
  }

  /** Standing in fire or poison: a few HP every half second (no knockback, no invulnerability). */
  private updateBurn(dt: number, dps: number): void {
    this.burnTick = Math.max(0, this.burnTick - dt);
    if (!dps) return;
    this.burn += dps * dt;
    if (this.burnTick > 0 || this.burn < 1) return;
    this.burnTick = 0.5;
    const amount = Math.floor(this.burn);
    this.burn -= amount;
    if (this.powers.has('shield') || this.risen > 0) return; // the shield keeps the flames off
    const hurt = this.soakUp(scaledDamage(amount));
    if (!hurt) return;
    this.health -= hurt;
    this.hud.setHealth(Math.max(0, this.health));
    this.hud.flashHurt();
    const p = this.player.position;
    this.effects.burst(p.x, 0.6, p.z, new THREE.Color(PROJECTILES.fire.color), 6, 3, 0.1);
    this.events.push({ e: 'hurt' });
    if (this.health <= 0) this.gameOver();
  }

  private zoneTuples(): ZoneTuple[] {
    return this.zones.map((z) => [z.id, q(z.x), q(z.z), z.r, q(z.t), z.kind]);
  }

  /** A familiar connected or left. They pick a creature next (a 'choose' command); leaving poofs it away. */
  private familiarChanged(connected: boolean): void {
    if (!connected && this.sealPending) {
      this.sealPending = false;
      if (this.phase === 'cleared' && !this.practice) this.openDoor();
    }
    if (!connected && this.riddle) {
      // Nobody left to solve it: the runes fade.
      this.riddle = null;
      if (this.phase === 'cleared' && !this.practice) this.openDoor();
    }
    if (!connected && this.companion.kind) {
      const kind = this.companion.kind;
      this.poof(kind);
      this.companion.disappear();
      this.hud.toast(`${FAMILIARS[kind].emoji} ${FAMILIARS[kind].name} left`, FAMILIARS[kind].color);
    }
    this.hud.setInviteStatus('open', connected, this.companion.kind);
  }

  private familiarCommand(cmd: FamiliarCommand): void {
    if (cmd.type === 'ultimate') {
      this.startUltimate();
      return;
    }
    if (cmd.type === 'grow') {
      if (!this.companion.little && this.growth.take(cmd.i)) this.sfx.powerUp();
      return;
    }
    if (cmd.type === 'ping') {
      this.familiarPing(cmd.kind);
      return;
    }
    if (cmd.type === 'answer') {
      if (this.riddle) this.answerRiddle(cmd.value);
      else this.answerKnightRiddle(cmd.value);
      return;
    }
    if (cmd.type === 'riddle') {
      // Practice room: try a seal any time (there's no door to open there).
      if (this.practice && !this.riddle) {
        this.riddle = this.newRiddle();
        this.sealSolved = 0;
        this.sealMisses = 0;
      }
      return;
    }
    if (cmd.type === 'parade') {
      // Practice room only: one monster appears a little way off and behaves as it does in its room.
      const kind = ENEMY_KIND_LIST.find((k) => k === cmd.kind);
      if (!this.practice || !kind) return;
      const f = this.companion.present ? this.companion.position : this.player.position;
      const d = Math.hypot(f.x, f.z) || 1;
      const at = walkMap().nearestFloor(f.x - (f.x / d) * 9, f.z - (f.z / d) * 9); // toward the middle of the room
      const e = this.enemies.showcase(kind, at.x, at.z);
      this.effects.ring(e.x, e.z, e.color, Math.max(1.5, e.radius * 1.5));
      this.effects.burst(e.x, 1, e.z, e.color, 24, 5, 0.12);
      this.events.push({ e: 'poof', x: q(e.x), z: q(e.z) });
      return;
    }
    if (cmd.type === 'inv') {
      this.applyInv(cmd.req, true);
      return;
    }
    if (cmd.type !== 'choose') {
      this.companion.command(cmd);
      return;
    }
    // Creatures can be picked any time at first, but only swapped between runs / while paused.
    const running = this.state === 'playing' && this.player.isActive;
    const life = this.companion.life;
    if ((this.companion.kind === cmd.kind && life.mode === cmd.mode) || (this.companion.kind && running && !this.practice)) return;
    if (this.companion.kind) this.poof(this.companion.kind);
    const p = this.player.position;
    life.mode = cmd.mode;
    this.companion.appear(cmd.kind, p.x + 2, p.z + 2);
    this.growFamiliar(cmd.kind);
    life.restore();
    this.poof(cmd.kind);
    const def = FAMILIARS[cmd.kind];
    this.hud.toast(`${def.emoji} ${def.name} joined!`, def.color);
    this.sfx.powerUp();
    this.hud.setInviteStatus('open', true, cmd.kind);
  }

  private poof(kind: FamiliarKind): void {
    const c = this.companion.position;
    const color = FAMILIARS[kind].color;
    this.effects.burst(c.x, 0.6, c.z, new THREE.Color(color), 30, 5, 0.14);
    this.effects.ring(c.x, c.z, color, 2.5);
    this.events.push({ e: 'poof', x: q(c.x), z: q(c.z) });
  }

  /** What's going on, for the music: a boss, monsters after the hero, a quest being done. */
  private musicMoment(): { boss: boolean; fighting: boolean; quest: boolean } {
    if (this.phase === 'transition') this.zonePicker.reset();
    const p = this.player.position;
    const close = (at: { x: number; z: number }, d: number) => Math.hypot(at.x - p.x, at.z - p.z) < d;
    const fox = this.fox?.quest.state;
    const knight = this.knight?.quest.state;
    return {
      boss: !!this.enemies.boss,
      fighting: this.enemies.all.some((s) => s.alive && !s.inert && !s.calmed && !this.enemies.isAsleep(s) && close(s, 18)),
      // (The knight's and the captives' music stays near them: those quests can be left open.)
      quest:
        !!this.dungeon.inside ||
        fox === 'following' || fox === 'hiding' ||
        ((knight === 'bound' || knight === 'freeing') && close(this.knight!.plan.tomb, 25)) ||
        (this.camp?.quest.status === 'active' && close(this.camp.plan.centre, 35)),
    };
  }

  /** Everything the familiar's tablet needs to draw this moment. */
  private snapshot(running: boolean): Snapshot {
    const m = this.player.motion;
    const p = this.player.position;
    const c = this.companion;
    const state = this.state === 'playing' ? (running ? 'playing' : 'paused') : this.state;
    const cards = c.kind && !c.little && this.state === 'playing' ? this.growth.offered(this.leveling.level) : null;
    const snap: Snapshot = {
      t: q(this.time),
      state,
      ...(this.practice ? { practice: 1 } : {}),
      hero: { c: HERO_CLASSES.indexOf(this.heroClass), wt: WEAPON_TYPES.indexOf(this.weaponType() ?? ('' as WeaponType)), x: q(p.x), z: q(p.z), f: q(m.facing), s: q(m.speed), m: q(m.moveYaw), a: m.aiming ? 1 : 0, d: m.dashing ? 1 : 0, v: this.elf.group.visible ? 1 : 0, ...(this.player.hop > 0.02 ? { y: q(this.player.hop) } : {}), ...(this.auraColor ? { u: this.auraColor } : {}), ...(this.enchants.size ? { en: this.enchantBits } : {}), ...(this.ward > 0 ? { w: 1 } : {}), ...(this.plates ? { sk: this.plates } : {}), ...(this.charging ? { cg: [SPELL_KEYS.indexOf(this.charging.key), q(this.charging.share)] as [number, number] } : {}), ...(this.chanceLeft > 0 ? { ch: 1 as const } : {}), ...(this.bearLeft > 0 ? { wb: 1 as const } : {}), ...(this.kingLeft > 0 ? { mk: 1 as const } : {}), ...(this.robotLeft > 0 ? { rb: q(this.robotHealth / SKILL_VALUES.steamrobot.health) } : {}), ...(this.stored.length ? { rs: this.storedColors } : {}) },
      fam: c.kind
        ? { k: FAMILIAR_KINDS.indexOf(c.kind), x: q(c.position.x), z: q(c.position.z), h: q(c.facing), s: q(c.speed), y: q(c.height), hp: Math.ceil(c.life.health), mx: c.life.max, m: FAMILIAR_MODES.indexOf(c.life.mode), ...(c.life.up ? {} : { d: q(c.life.waking) }) }
        : null,
      // Only the monsters near either player (a level is big).
      slimes: this.enemies.all.filter((s) => this.nearPlayers(s.x, s.z, 48)).map((s) => s.tuple()),
      arrows: this.arrows.snapshot(),
      globs: this.globs.snapshot(),
      pickups: this.pickups.snapshot(),
      zones: this.zoneTuples(),
      room: this.room,
      rw: 0,
      lvl: this.level.seed,
      phase: this.phase,
      card: this.phase === 'transition' && this.doorSwitched && !this.onward ? this.room : -1,
      ...(this.dungeon.inOutpost ? { op: 1 as const } : {}),
      ...(this.ahead ? { nx: [this.aheadRoom, this.ahead.level.seed] as [number, number] } : {}),
      ...(this.riddle
        ? { rid: { ...riddleWire(this.riddle), n: this.sealSolved, t: SEAL_RIDDLES, m: this.sealMisses } }
        : this.knight?.riddle
          ? { rid: { ...riddleWire(this.knight.riddle), n: this.knight.quest.runes, t: 3, m: this.knight.misses, k: 1 } }
          : {}),
      ...(this.knight ? { knight: [KNIGHT_STATES.indexOf(this.knight.quest.state), this.knight.quest.runes, q(this.knight.quest.plunderHeld / KNIGHT.plunderSeconds)] } : {}),
      boss: this.bossState(),
      ...(this.musicZone !== 'normal' ? { mz: MUSIC_ZONES.indexOf(this.musicZone) } : {}),
      tels: this.telegraphTuples(),
      wave: this.wave,
      remaining: this.enemies.remaining,
      health: Math.max(0, this.health),
      maxHealth: this.maxHealth,
      score: this.score,
      gold: this.inv.gold,
      ...this.invForSnapshot(),
      ch: this.chestsOpened,
      ...(this.sealPending ? { seal: 1 } : {}),
      ...(this.pack.wolves.length || this.pack.bear ? { pack: this.pack.tuples() } : {}),
      ...(this.turrets.all.length ? { tu: this.turrets.tuples() } : {}),
      lv: this.leveling.encode(),
      pw: Math.round(this.meter.value),
      ...(this.ult ? { ult: [FAMILIAR_KINDS.indexOf(this.ult.kind), q(this.crabScale)] as [number, number] } : {}),
      ...(cards ? { up: cards.flatMap((id) => [CARD_IDS.indexOf(id), this.growth.rank(id)]) } : {}),
      ...(this.fox ? { fox: [FOX_STATES.indexOf(this.fox.quest.state), ...this.fox.kit.tuple()] } : {}),
      ...(this.places.length ? { an: this.places.flatMap((p) => [...p.quest.tuple(), p.eggs.bits]) } : {}),
      ...(this.crossing ? { cx: 1 as const } : {}),
      ...(this.camp ? { camp: this.campTuple() } : {}),
      ...(this.dungeon.tentAt ? { mt: [q(this.dungeon.tentAt.x), q(this.dungeon.tentAt.z)] as [number, number] } : {}),
      ...(this.dungeon.shrineAt ? { sh: [q(this.dungeon.shrineAt.x), q(this.dungeon.shrineAt.z)] as [number, number] } : {}),
      ...(this.shopNote && this.phase === 'shop' ? { note: this.shopNote } : {}),
      ...(this.aldric ? { allies: [this.aldric.tuple()] } : {}),
      ...(this.ambushed.length ? { amb: this.ambushed } : {}),
      powers: this.powers.list().map((pw) => [POWER_CODES.indexOf(pw.type), q(pw.remaining)]),
      cds: c.kind ? FAMILIARS[c.kind].spells.map((id) => [SPELL_IDS.indexOf(id), q(c.cooldowns.remaining(id))]) : [],
      ev: this.events,
    };
    this.events = [];
    return snap;
  }

  /** Out of a fight for a few seconds (nobody hunting nearby), the elf gets health back. */
  private rest(dt: number): void {
    this.sinceHurt += dt;
    if (this.sinceHurt < HEALING.restAfter || this.health >= this.maxHealth || this.health <= 0) return;
    const p = this.player.position;
    if (this.enemies.all.some((s) => s.alive && !this.enemies.isAsleep(s) && Math.hypot(s.x - p.x, s.z - p.z) < 24)) return;
    const before = Math.floor(this.health);
    this.health = Math.min(this.maxHealth, this.health + HEALING.rest * dt);
    if (Math.floor(this.health) !== before) this.hud.setHealth(this.health);
  }

  private updateMinimap(dt: number): void {
    const p = this.player.position;
    const c = this.companion;
    const e = this.level.exit || this.phase === 'cleared' ? this.dungeon.way : null;
    const bossHall = this.level.halls.find((h) => h.kind === 'boss');
    const inside = this.places.find((pl) => pl.annex === this.dungeon.inside);
    if (inside) {
      const { annex, quest } = inside;
      const out = annex.doors[quest.prize ? annex.doors.length - 1 : 0].in;
      this.minimap.update(dt, {
        hero: { x: p.x, z: p.z, facing: this.player.motion.facing }, familiar: c.present ? c.position : null,
        exit: { ...out, open: true }, chests: quest.prize ? [] : [annex.prize], goal: quest.prize ? (annex.window && !quest.view ? annex.window : out) : annex.prize, pings: this.pings.list(),
      });
      return;
    }
    this.minimap.update(dt, {
      hero: { x: p.x, z: p.z, facing: this.player.motion.facing },
      familiar: c.present ? c.position : null,
      exit: e ? { ...e, open: this.dungeon.exitTarget === 1 } : null,
      chests: this.level.chests,
      boss: bossHall && this.enemies.guardianAlive ? bossHall : null,
      landmarks: [...this.level.landmarks, ...this.places.filter((pl) => pl.annex.kind === 'mill').map((pl) => pl.annex.doors[0].out)],
      tent: this.dungeon.tentAt,
      shrine: this.dungeon.shrineAt,
      goal: this.phase === 'cleared' && e ? e : bossHall ?? null,
      pings: this.pings.list(),
    });
    this.spotLandmarks();
  }

  /** The crypt: walk past a cursed sarcophagus and its lid bursts off — skeletons climb out. */
  private checkAmbushes(): void {
    const p = this.player.position;
    for (const i of this.level.ambushes) {
      if (this.ambushed.includes(i)) continue;
      const s = this.level.props[i];
      if (Math.hypot(s.x - p.x, s.z - p.z) > 6) continue;
      this.ambushed.push(i);
      this.dungeon.openSarcophagus(i);
      const risen: EnemyKind[] = ['skeleton', 'skeleton'];
      this.enemies.spawnAwake(risen, s.x, s.z, this.dungeon.obstacles);
      this.effects.burst(s.x, 1.2, s.z, new THREE.Color(0xcfe8d8), 30, 5, 0.14);
      this.events.push({ e: 'ambush', i, x: q(s.x), z: q(s.z) });
      this.hud.toast('⚰️ The dead rise!', 0xcfe8d8);
      this.sfx.land();
    }
  }

  /** A landmark comes into view for the first time: name it. */
  private spotLandmarks(): void {
    const p = this.player.position;
    for (const l of this.level.landmarks) {
      if (this.landmarksSeen.has(l.name) || Math.hypot(l.x - p.x, l.z - p.z) > 45 || !walkMap().lineOfSight(p, l)) continue;
      this.landmarksSeen.add(l.name);
      const text = `🗿 You see ${l.name}`;
      this.hud.toast(text, 0x9fe0ff);
      this.events.push({ e: 'note', t: text });
    }
  }

  /** Is (x, z) within `range` m of the elf or the familiar? */
  private nearPlayers(x: number, z: number, range: number): boolean {
    const p = this.player.position;
    if (Math.hypot(x - p.x, z - p.z) < range) return true;
    const c = this.companion;
    return c.present && Math.hypot(x - c.position.x, z - c.position.z) < range;
  }

  /** Big banner on the hero's screen, mirrored on the familiar's. */
  private banner(text: string): void {
    this.hud.banner(text);
    this.events.push({ e: 'banner', text });
  }

  /** `type`: weapon hits and skills are physical; magic shows in its element's colour. `fromHero`: the hero's own blow (arrows, swings, skills, spells) — a combo if the familiar just set the foe up. */
  private damage(slime: Enemy, dirX: number, dirZ: number, amount = HERO.arrowDamage, fromHero = false, type: DamageType = 'physical'): void {
    if (this.phase === 'ready' && !this.practice) return; // monsters can't be hurt before the start
    if (slime.kind === 'runestone') {
      this.strikeRuneStone(slime); // Q02: broken by riddles (or, solo, blows in order)
      return;
    }
    if (fromHero && !slime.inert && slime.alive) {
      const c = this.combos.hit(slime.id, this.time);
      if (c.combo) {
        amount *= 1 + COMBO.bonus;
        this.comboFx(slime, c.chain, c.super);
      }
    }
    const stone = fromHero ? this.breakStone(slime) : 0;
    const shrugged = resist(slime.kind, type);
    amount *= 1 - shrugged;
    if (this.wet.has(slime)) amount *= wetFactor(type);
    const hpBefore = slime.hp;
    const killed = slime.hurt(amount, dirX, dirZ);
    const y = slime.radius + Math.max(0, slime.group.position.y); // (it may be up in the air)
    const big = slime.radius >= 1.2;
    const dealt = Math.max(0, hpBefore - Math.max(0, slime.hp));
    if (type === 'ice' && !killed) this.drench(slime);
    if (dealt > 0) {
      const kind = type !== 'physical' ? type : amount >= 20 ? 'big' : 'hit';
      const up = slime.radius * 0.6 + y + (type === 'physical' ? 1 : 1.7); // (over the blow's own number)
      const resisted = shrugged >= 0.4;
      this.numbers.show(dealt, slime.x, up, slime.z, kind, resisted);
      this.events.push({ e: 'num', x: q(slime.x), y: q(up), z: q(slime.z), n: Math.round(dealt), k: NUMBER_CODES.indexOf(kind) + (resisted ? RESISTED : 0) });
    }
    if (stone && !killed) this.damage(slime, 0, 0, stone, false, 'earth');
    if (killed && slime.bossName) {
      // A boss falls: freeze for a beat, and shake.
      this.hitStop = 0.28;
      this.shake = Math.max(this.shake, 0.9);
    }
    if (killed) {
      this.score += Math.round(slime.score * DIFFICULTIES[difficulty()].score);
      this.hud.setScore(this.score);
      if (!this.practice) this.gainXp(slime.score);
      if (!slime.inert) this.dropScrap(slime.x, slime.z);
      if (this.rampage > 0) this.cooldowns.cut('leap'); // Rampage: on to the next one
      this.effects.burst(slime.x, y, slime.z, slime.color, big ? 40 : 22, big ? 8 : 6);
      this.sfx.splat(big);
      this.events.push({ e: 'splat', x: q(slime.x), z: q(slime.z), c: slime.color.getHex(), big });
      this.dropLoot(slime.x, slime.z, rollLoot(tierOf(slime), this.room + 1, Math.random));
      const drop = (slime as Enemy & { def?: { drop: number } }).def?.drop ?? 0; // each kind carries its own chance
      if (POWER_UPS_ON && Math.random() < drop && this.pickups.count < MAX_PICKUPS + 1) {
        this.pickups.spawn(pickPowerUp(Math.random, this.health, this.maxHealth), slime.x, slime.z);
      }
    } else {
      this.effects.burst(slime.x, y, slime.z, slime.color, 6, 4, 0.12);
      this.sfx.hit();
      this.events.push({ e: 'hit', x: q(slime.x), z: q(slime.z), c: slime.color.getHex() });
    }
  }

  private checkContacts(): void {
    if (this.invulnerable > 0 || this.player.dashing) return;
    const p = this.player.position;
    for (const s of this.enemies.all) {
      if (!s.alive || s.harmless) continue; // stunned, calmed or burrowed foes don't hurt
      const dx = p.x - s.x;
      const dz = p.z - s.z;
      const d = Math.hypot(dx, dz);
      if (d > s.radius + PLAYER_RADIUS) continue;

      this.hurtPlayer(s.touchDamage * this.enemies.power(s), dx / (d || 1), dz / (d || 1), s.touchKnock);
      s.onHitTarget();
      return;
    }
  }

  /** Random floor spawns, collecting, timers, the shield bubble and the HUD chips. */
  private updatePowerUps(dt: number): void {
    const p = this.player.position;
    this.powers.tick(dt);
    if (!this.powers.has('shield')) this.shieldHits = 0;

    this.nextPickup -= dt;
    if (POWER_UPS_ON && this.nextPickup <= 0 && (this.phase === 'fight' || this.practice)) {
      // The practice room drops them much more often, to try them out.
      this.nextPickup = this.practice ? 3 + Math.random() * 2 : PICKUP_INTERVAL_MIN + Math.random() * (PICKUP_INTERVAL_MAX - PICKUP_INTERVAL_MIN);
      if (this.pickups.count < MAX_PICKUPS + (this.practice ? 1 : 0)) {
        const at = randomSpawnPoint(Math.random, p, this.dungeon.obstacles, [p], 7);
        this.pickups.spawn(pickPowerUp(Math.random, this.health, this.maxHealth), at.x, at.z);
      }
    }

    // The elf and the familiar can both grab power-ups; either way they go to the elf.
    const collectors = this.companion.able && this.companion.height < 0.5 ? [p, this.companion.position] : [p];
    const bagFull = this.inv.full;
    for (const c of this.pickups.update(dt, this.time, collectors, (t) => !bagFull || !(t.startsWith('item_') || t.startsWith('potion_')))) this.collect(c);
    this.openChests(collectors);
    // Walking over gear with a full bag: say so (now and then).
    this.bagFullNote = Math.max(0, this.bagFullNote - dt);
    if (bagFull && this.bagFullNote === 0 && this.pickups.bagLootNear(p, 1.6)) {
      this.bagFullNote = 6;
      this.hud.toast('🎒 Your bag is full — drop or sell something (I)', 0xff8a8a);
    }

    const shielded = this.powers.has('shield');
    this.shieldBubble.visible = shielded;
    if (shielded) {
      this.shieldBubble.position.set(p.x, 1.05, p.z);
      const pulse = 1 + Math.sin(this.time * 5) * 0.04;
      this.shieldBubble.scale.set(pulse, pulse * 1.05, pulse);
      // Flicker as it runs out.
      const left = this.powers.remaining('shield');
      (this.shieldBubble.material as THREE.MeshBasicMaterial).opacity = left < 3 && Math.sin(this.time * 20) < 0 ? 0.06 : 0.18;
    }
    this.hud.setPowers(this.powers.list());
  }

  /** `byFamiliar`: the familiar grabbed it — a sparkle there too, and a toast saying so. */
  private applyPowerUp(type: PowerUpType, byFamiliar = false): void {
    const def = POWER_UPS[type];
    const p = this.player.position;
    if (byFamiliar) {
      const f = this.companion.position;
      this.effects.burst(f.x, 0.8, f.z, new THREE.Color(def.color), 14, 4, 0.1);
      this.events.push({ e: 'pickup', p: POWER_CODES.indexOf(type), x: q(f.x), z: q(f.z), fam: 1 });
    }
    if (type === 'heart') {
      if (this.health < this.maxHealth) this.health = Math.min(this.maxHealth, this.health + HEALING.heartPickup);
      else this.score += 25; // full health: a little score instead
      this.hud.setHealth(this.health);
      this.hud.setScore(this.score);
    } else {
      this.powers.add(type);
      if (type === 'shield') this.shieldByFam = false; // a power-up's shield, not the familiar's
    }
    const who = byFamiliar && this.companion.kind ? `${FAMILIARS[this.companion.kind].emoji} ` : '';
    this.hud.toast(`${who}${def.icon} ${def.label}!`, def.color);
    this.effects.burst(p.x, 1.1, p.z, new THREE.Color(def.color), 18, 5, 0.12);
    this.sfx.powerUp();
    this.events.push({ e: 'pickup', p: POWER_CODES.indexOf(type), x: q(p.x), z: q(p.z) });
  }

  /** Where a monster heads that goes for one of the hero's animals: its near flank (null: it's after the hero). */
  private lured(s: Enemy): { x: number; z: number } | null {
    const seen = (u: { x: number; z: number }, v: { x: number; z: number }) => walkMap().lineOfSight(u, v);
    const a = this.pack.lure(s, seen) ?? this.turrets.lure(s, seen) ?? this.famLure(s);
    if (!a) return null;
    const d = Math.hypot(s.x - a.x, s.z - a.z) || 1;
    const out = Math.max(0, Math.min(a.radius + 0.15, d - 0.1));
    return { x: a.x + ((s.x - a.x) / d) * out, z: a.z + ((s.z - a.z) / d) * out };
  }

  private updateGlobs(dt: number): void {
    const p = this.player.position;
    const canBeHit = this.invulnerable === 0 && !this.player.dashing;
    const target = canBeHit ? { x: p.x, z: p.z, radius: PLAYER_RADIUS } : null;
    const animals = this.helpers;
    const c = this.companion;
    const fam = c.able && c.height < 0.5 && c.kind ? { x: c.position.x, z: c.position.z, radius: FAMILIARS[c.kind].radius } : null;
    for (const hit of this.globs.update(dt, this.time, target, this.dungeon.obstacles, fam ? [...animals, fam] : animals)) {
      this.effects.burst(hit.x, 1, hit.z, new THREE.Color(PROJECTILES[hit.kind].color), 10, 4, 0.12);
      this.events.push({ e: 'glob', x: q(hit.x), z: q(hit.z), k: PROJECTILE_KINDS.indexOf(hit.kind) });
      if (hit.kind === 'fire') this.igniteGround(hit);
      if (hit.other === animals.length) this.hurtFamiliar(shotDamage(hit.kind) * hit.power);
      else if (hit.other !== undefined) this.hurtHelper(animals[hit.other], shotDamage(hit.kind) * hit.power);
      if (!hit.hitPlayer) continue;
      const dx = p.x - hit.x;
      const dz = p.z - hit.z;
      const d = Math.hypot(dx, dz) || 1;
      this.projectileHit(hit, dx / d, dz / d);
    }
  }

  /** What each kind of bolt does when it hits the elf. */
  private projectileHit(hit: GlobImpact, dirX: number, dirZ: number): void {
    switch (hit.kind) {
      case 'acid': {
        const a = MONSTER_SHOTS.acid;
        if (this.hurtPlayer(a.damage * hit.power, dirX, dirZ)) this.player.slow(a.slowSeconds, a.slowFactor);
        break;
      }
      case 'rivet':
      case 'arrow':
      case 'soul':
      case 'magic':
        this.hurtPlayer(MONSTER_SHOTS[hit.kind] * hit.power, dirX, dirZ);
        break;
      case 'gust':
        this.hurtPlayer(ELEMENTAL_ATTACKS.gust.damage * hit.power, dirX, dirZ, ELEMENTAL_ATTACKS.gust.knock);
        break;
      case 'water': {
        const w = ELEMENTAL_ATTACKS.water;
        if (this.hurtPlayer(w.damage * hit.power, dirX, dirZ)) this.player.slow(w.slowSeconds, w.slowFactor);
        break;
      }
      case 'fire':
        this.hurtPlayer(ELEMENTAL_ATTACKS.fire.damage * hit.power, dirX, dirZ);
        break;
    }
  }

  /** A fireball leaves a patch of burning ground where it bursts. */
  private igniteGround(hit: GlobImpact): void {
    const f = ELEMENTAL_ATTACKS.fire;
    this.addHazard(ZONE_FIRE, hit.x, hit.z, f.burnRadius);
  }

  /** Burning or poisonous ground that hurts while the elf stands in it. */
  private addHazard(kind: number, x: number, z: number, r: number): void {
    const t = kind === ZONE_FIRE ? ELEMENTAL_ATTACKS.fire.burnSeconds : POISON.seconds;
    this.zones.push({ id: this.nextZoneId++, kind, x, z, r, t, healed: true });
  }

  /** A hit on the hero, travelling along (dirX, dirZ); false if it was dodged, blocked or shielded off. */
  private hurtPlayer(amount: number, dirX: number, dirZ: number, knock = 16): boolean {
    if (this.crossing) return false; // (halfway through a door)
    const p = this.player.position;
    if (Math.random() < RACES[HEROES[this.heroClass].race].evasion) {
      this.invulnerable = Math.max(this.invulnerable, 0.35);
      this.word('Dodged!', p.x, 2.6, p.z);
      this.sfx.whoosh();
      return false;
    }
    if (this.kingLeft > 0 || this.robotLeft > 0) knock = 0;
    const block = this.leveling.rank('block');
    if (block && fromTheFront(this.player.facing, dirX, dirZ) && Math.random() < SKILL_VALUES.block.chance[block - 1]) {
      this.invulnerable = Math.max(this.invulnerable, 0.35);
      this.word('Blocked!', p.x, 2.6, p.z);
      this.act('Block');
      this.effects.burst(p.x - dirX * 0.7, 1.2, p.z - dirZ * 0.7, new THREE.Color(0xffe9a8), 12, 5, 0.09);
      this.sfx.clang();
      return false;
    }
    this.sinceHurt = 0;
    if (this.powers.has('shield')) {
      // The shield takes the hit instead (a Bubble Shield holds for a second one).
      if (this.shieldByFam) this.famSave('🐚');
      this.shieldHits--;
      if (this.shieldHits <= 0) this.powers.end('shield');
      this.invulnerable = 0.8;
      this.player.knockback(dirX, dirZ, knock && 10);
      this.effects.burst(p.x, 1.2, p.z, new THREE.Color(POWER_UPS.shield.color), 24, 6, 0.14);
      this.sfx.shieldBreak();
      this.events.push({ e: 'shield', x: q(p.x), z: q(p.z) });
      return false;
    }
    const armour = Math.min(0.75, this.heroGear.armor + HEROES[this.heroClass].armor + this.thickArmour);
    this.harden();
    const tough = this.bearLeft > 0 ? SKILL_VALUES.werebear.tough : this.kingLeft > 0 ? SKILL_VALUES.mountainking.tough : 0;
    const taken = this.soakUp(Math.max(1, Math.round(scaledDamage(amount) * (1 - armour) * (1 - tough))));
    if (!taken) {
      this.invulnerable = HERO.hurtInvulnerable;
      this.player.knockback(dirX, dirZ, knock * 0.4);
      return false;
    }
    if (this.robotLeft > 0) {
      this.hitRobot(taken);
      return false;
    }
    this.health -= taken;
    this.numbers.show(taken, p.x, 2.4, p.z, 'hurt');
    this.events.push({ e: 'num', x: q(p.x), y: 2.4, z: q(p.z), n: taken, k: 2 });
    // Heavy hits shake the camera and freeze the action for a beat.
    this.shake = Math.max(this.shake, Math.min(0.7, taken / 40));
    if (taken >= 20) this.hitStop = Math.max(this.hitStop, 0.07);
    this.invulnerable = HERO.hurtInvulnerable;
    this.player.knockback(dirX, dirZ, knock);
    if (knock >= HEAVY_BLOW) this.breakCharge('Your spell was broken!');
    this.hud.setHealth(Math.max(0, this.health));
    this.hud.flashHurt();
    this.sfx.hurt();
    this.events.push({ e: 'hurt' });
    if (this.health <= 0) this.gameOver();
    return true;
  }

  /** Jade Ward: heal the elf while it lasts, slow enemies inside the circle (which follows the elf). */
  private updateWard(dt: number): void {
    this.ward = Math.max(0, this.ward - dt);
    this.wardRing.visible = this.ward > 0;
    if (!this.ward) return;
    const p = this.player.position;
    this.wardRing.position.set(p.x, 0, p.z);
    this.wardRing.rotation.y += dt * 0.6;
    const before = Math.ceil(this.health);
    if (!this.wardSaved && this.health < this.maxHealth * SAVE_HEALTH) {
      this.wardSaved = true;
      this.famSave('💚');
    }
    this.health = Math.min(this.maxHealth, this.health + WARD.heal * dt);
    if (Math.ceil(this.health) !== before) this.hud.setHealth(this.health);
    const r = SPELLS.ward.radius;
    for (const s of this.enemies.all)
      if (Math.hypot(s.x - p.x, s.z - p.z) <= r + s.radius * 0.5) {
        s.slow = Math.min(s.slow, WARD.slow);
        if (!s.inert) this.combos.mark([s.id], this.time);
      }
  }

  /** Uses whatever's in action slot `slot` (keys 1-4 by default, or a tap on the bar). */
  private useSlot(slot: number): void {
    const running = this.state === 'playing' && this.player.isActive;
    if (!running) return;
    const id = KITS[this.heroClass][slot];
    if (id) this.useSkill(id);
  }

  // ── The heroes' skills (skills.ts) ──────────────────────────────────────────────────────────

  /** Uses a skill from the hero's kit, if it's learned, ready and affordable. */
  private useSkill(id: SkillId): void {
    const def = SKILLS[id];
    const rank = this.leveling.rank(id);
    const grey = 0x9a9a9a;
    if (def.kind === 'passive') return;
    if (!rank) {
      this.hud.toast(`${def.icon} ${def.name} isn’t learned yet`, grey);
      return;
    }
    if (this.charging && id !== 'roll' && id !== 'blink') {
      if (this.castHint <= 0) this.hud.toast('✦ Hands full of magic', grey); // (getting out of the way is fine)
      this.castHint = 1.5;
      return;
    }
    if (id === 'reserve') {
      this.useReserve(rank - 1);
      return;
    }
    if (this.cooldowns.of(id) > 0 || this.player.dashing || (this.phase === 'ready' && !this.practice && id !== 'roll')) return;
    const free = id === 'leap' && this.rampage > 0;
    if (!free && this.resources.stamina < def.cost) {
      this.hud.toast('⚡ Not enough stamina', grey);
      return;
    }
    if (!this.startSkill(id, rank - 1)) return;
    if (!free) this.resources.spendStamina(def.cost);
    this.cooldowns.start(id, def.cooldown[rank - 1]);
    if (id !== 'roll' && id !== 'leap' && id !== 'blink') this.hud.toast(`${def.icon} ${def.name}`, 0xffe0a0);
  }

  /** A skill's animation, on both screens. */
  private act(move: Move): void {
    this.elf.act(move);
    this.events.push({ e: 'move', k: MOVES.indexOf(move) });
  }

  /** Begins skill `id` at level index `r`; false if it can't be done now (nothing is paid). */
  private startSkill(id: SkillId, r: number): boolean {
    const p = this.player.position;
    const V = SKILL_VALUES;
    switch (id) {
      case 'roll':
        this.player.dash(V.roll.distance[r], V.roll.time, false);
        this.act('Roll');
        this.sfx.whoosh();
        this.dust(p.x, p.z, 10);
        if (r === 3) {
          this.quickShot = true;
          this.fireCooldown = 0;
        }
        return true;
      case 'blink': {
        const from = { x: p.x, z: p.z };
        const v = this.player.motion;
        const dir = v.speed > 0.5 ? { x: Math.sin(v.moveYaw), z: Math.cos(v.moveYaw) } : this.player.aimDirection(this.aim);
        const go = blinkDistance(V.blink.distance[r], (d) => walkMap().raycast(p.x, p.z, p.x + dir.x * d, p.z + dir.z * d, 0.6) === null, (d) => !this.dungeon.obstacles.some((o) => Math.hypot(o.x - p.x - dir.x * d, o.z - p.z - dir.z * d) < o.radius + PLAYER_RADIUS + 0.05));
        if (go < 1) {
          this.hud.toast('No room to blink that way', 0x9a9a9a);
          return false;
        }
        p.set(p.x + dir.x * go, 0, p.z + dir.z * go); // the camera glides after
        this.magic.blink(from.x, from.z, p.x, p.z);
        this.events.push({ e: 'blink', x: q(from.x), z: q(from.z), x2: q(p.x), z2: q(p.z) });
        this.sfx.blink();
        this.invulnerable = Math.max(this.invulnerable, V.blink.safe[r]);
        this.risen = Math.max(this.risen, V.blink.safe[r]);
        return true;
      }
      case 'doubleshot':
        if (!this.needsBow()) return false;
        this.doubleShots = V.doubleshot.shots;
        this.showDoubleShots();
        this.act('Nock');
        this.effects.burst(p.x, 1.3, p.z, new THREE.Color(0xffd36b), 16, 4, 0.1);
        this.sfx.powerUp();
        return true;
      case 'bagskytt': {
        if (!this.needsBow()) return false;
        const { foe } = this.aimedSpot(V.bagskytt.range, 0);
        if (!foe) {
          this.hud.toast('No foe in your sights', 0x9a9a9a);
          return false;
        }
        // (Double Shot, if it's on, goes into every arrow of the burst and is used up.)
        const volley = this.doubleShots > 0 ? this.doubleVolley() : ONE_ARROW;
        this.doubleShots = 0;
        this.showDoubleShots();
        this.act('Volley');
        this.burst = { left: V.bagskytt.arrows, t: 0, volley: { ...volley, spread: 0 }, target: foe };
        this.spellFx(p.x, p.z, 0xffe9a8, 1.6, 22);
        return true;
      }
      case 'sweep': {
        const dir = this.player.aimDirection(this.aim).clone();
        const reach = (this.attack().range ?? 3) + V.sweep.reach;
        this.player.face(dir);
        this.act(r === 3 ? 'Spin' : 'Sweep');
        for (const s of this.inArc(dir, reach, V.sweep.arc[r])) this.strikeFoe(s, V.sweep.damage[r]);
        this.slash(dir, reach, V.sweep.arc[r], 0xbfe0ff);
        this.sfx.whoosh();
        this.shake = Math.max(this.shake, 0.18);
        return true;
      }
      case 'bash': {
        const dir = this.player.aimDirection(this.aim).clone();
        const foe = this.inArc(dir, V.bash.reach, 1.2)[0];
        if (!foe) {
          this.hud.toast('No foe in reach', 0x9a9a9a);
          return false;
        }
        dir.set(foe.x - p.x, 0, foe.z - p.z).normalize();
        this.player.face(dir);
        this.act('Bash');
        this.strikeFoe(foe, V.bash.damage);
        foe.stun(V.bash.stun[r]);
        if (V.bash.shove[r]) foe.shove(dir.x, dir.z, V.bash.shove[r]);
        this.spellFx(foe.x, foe.z, 0xffe08a, foe.radius + 0.6, 20);
        this.sfx.clang();
        this.shake = Math.max(this.shake, 0.2);
        return true;
      }
      case 'shieldcharge': {
        const dir = this.player.aimDirection(this.aim).clone();
        const c = V.shieldcharge;
        const t = walkMap().raycast(p.x, p.z, p.x + dir.x * c.distance, p.z + dir.z * c.distance, 0.6) ?? 1;
        this.charge = { x: dir.x, z: dir.z, carried: new Map(), struck: new Set() };
        this.player.launch(dir.x, dir.z, Math.max(1, c.distance * t), Math.max(0.15, c.time * t));
        this.act('Charge');
        this.sfx.wave();
        return true;
      }
      case 'leap': {
        const range = V.leap.distance[r];
        const at = this.aimedSpot(range + 1.5, range);
        const dx = at.x - p.x;
        const dz = at.z - p.z;
        const d = Math.hypot(dx, dz) || 1;
        const dir = this.player.aimDirection(this.aim);
        // Down in front of a foe rather than on top of it.
        const go = Math.max(0.4, Math.min(range, at.foe ? d - at.foe.radius - 0.8 : d));
        this.leaping = r + 1;
        this.player.launch(d > 0.5 ? dx / d : dir.x, d > 0.5 ? dz / d : dir.z, go, V.leap.time, V.leap.height);
        this.act('Leap');
        this.sfx.whoosh();
        this.dust(p.x, p.z, 8);
        return true;
      }
      case 'roar': {
        const R = V.roar;
        this.act('Roar');
        for (const s of this.enemies.all) {
          if (!s.alive || s.hidden || s.inert || Math.hypot(s.x - p.x, s.z - p.z) > R.radius[r] + s.radius) continue;
          this.enemies.wake(s);
          if (s.bossName) {
            this.enemies.weaken(s, R.weaken, R.weakSeconds);
            continue;
          }
          const d = Math.hypot(s.x - p.x, s.z - p.z) || 1;
          s.shove((s.x - p.x) / d, (s.z - p.z) / d, R.push);
          s.scare(R.seconds[r]);
        }
        this.spellFx(p.x, p.z, 0xff9a5a, R.radius[r], 26);
        this.sfx.howl();
        this.shake = Math.max(this.shake, 0.35);
        return true;
      }
      case 'manablast':
        return this.blastMana(r);
      case 'bear':
        this.act('Roar');
        this.summonBear(r);
        return true;
      case 'wildroar': {
        const bear = this.bearLeft > 0;
        if (!bear && !this.pack.standing.length) {
          this.hud.toast('📣 No animals to call', 0x9a9a9a);
          return false;
        }
        this.act('Roar');
        this.pack.roar(r);
        if (bear) this.heal(this.maxHealth * V.wildroar.heal[r]);
        this.roarAt(p.x, p.z, 7, 0xffa53a);
        for (const a of this.pack.standing) this.spellFx(a.x, a.z, 0x7dff8a, a.radius + 0.6, 12);
        this.shake = Math.max(this.shake, 0.2);
        return true;
      }
      case 'werebear':
        this.turnBear(true);
        return true;
      case 'quake': {
        const dir = this.player.aimDirection(this.aim).clone();
        const Q = V.quake;
        this.player.face(dir);
        this.act('Quake');
        this.sfx.whoosh();
        const far = Q.length[r] * (walkMap().raycast(p.x, p.z, p.x + dir.x * Q.length[r], p.z + dir.z * Q.length[r], 0.3) ?? 1);
        this.cracks.push({ x: p.x, z: p.z, dx: dir.x, dz: dir.z, at: -Q.windup * Q.speed, far, rank: r, hit: new Set() });
        return true;
      }
      case 'mountainking':
        this.setKing(true, r);
        return true;
      case 'turret': {
        const at = this.spotBeside(1.8, 0.7);
        this.act('Build');
        const t = this.turrets.build(r, at, this.player.facing);
        this.spellFx(t.x, t.z, 0xffb347, 1.1, 16);
        this.dust(t.x, t.z, 8);
        this.sfx.clang();
        return true;
      }
      case 'steamblast':
        this.ventSteam(r);
        return true;
      case 'steamrobot':
        this.setRobot(true);
        return true;
      case 'rampage':
        this.rampage = V.rampage.seconds;
        this.cooldowns.cut('leap');
        this.act('Roar');
        this.spellFx(p.x, p.z, 0xff4a3a, 2.4, 34);
        this.sfx.wave();
        return true;
      default:
        return false;
    }
  }

  /** Mana Blast: all the mana there is, out in one burst. */
  private blastMana(r: number): boolean {
    const V = SKILL_VALUES.manablast;
    const p = this.player.position;
    const mana = Math.floor(this.resources.mana);
    if (mana < V.least) {
      this.hud.toast(`✦ Needs at least ${V.least} mana`, 0x8fd0ff);
      return false;
    }
    const radius = blastRadius(mana);
    const foes = this.foesAround(radius);
    if (!foes.length) {
      this.hud.toast('🔮 No monster close enough', 0x9ab8ff);
      return false;
    }
    this.resources.spendMana(this.resources.mana);
    this.act('Roar');
    this.magic.manaBlast(p.x, p.z, radius);
    this.events.push({ e: 'manablast', x: q(p.x), z: q(p.z), r: q(radius) });
    this.sfx.manaBlast();
    this.shake = Math.max(this.shake, 0.75);
    this.hitStop = Math.max(this.hitStop, 0.06);
    for (const s of foes) {
      this.enemies.wake(s);
      this.damage(s, 0, 0, mana * V.damage[r], true, 'pure'); // (no direction: a shield in front doesn't help)
      const d = Math.hypot(s.x - p.x, s.z - p.z) || 1;
      if (s.alive && !s.bossName) s.shove((s.x - p.x) / d, (s.z - p.z) / d, V.push);
    }
    return true;
  }

  /** Spell in Reserve: with letters typed, keeps that spell; without, casts the one kept first. */
  private useReserve(r: number): void {
    const V = SKILL_VALUES.reserve;
    const def = SKILLS.reserve;
    const grey = 0x9a9a9a;
    const key = keyLabel(this.hud.actionBar.keys[KITS[this.heroClass].indexOf('reserve')]);
    if (this.panelOpen || this.phase === 'transition' || this.phase === 'shop') return;
    if (!this.letters) {
      if (this.stored.length) this.release();
      else this.hud.toast(this.mode === 'touch' ? `${def.icon} Type a spell first, then tap this` : `${def.icon} Type a spell first, then press ${key}`, grey);
      return;
    }
    const k = this.spellbook.match(this.letters);
    if (!k) {
      this.cast(); // (it fizzles)
      return;
    }
    const d = SPELLBOOK[k];
    if (isEnchant(k)) {
      this.hud.toast(`${d.icon} Enchantments can’t be kept: cast it`, grey);
      return;
    }
    if (this.stored.length >= V.holds[r]) {
      this.hud.toast(`${def.icon} Already keeping ${this.stored.map((o) => SPELLBOOK[o].name).join(' and ')}`, grey);
      return;
    }
    const wait = this.cooldowns.of('reserve');
    if (wait > 0) {
      this.hud.toast(`${def.icon} Ready in ${Math.ceil(wait)} s`, grey);
      return;
    }
    if (this.resources.stamina < def.cost) {
      this.hud.toast('⚡ Not enough stamina', grey);
      return;
    }
    if (!this.resources.spendMana(Math.round(manaCost(k, this.spellbook.power(k)) * (1 - V.saves[r])))) {
      this.hud.toast('✦ Not enough mana', 0x8fd0ff);
      return;
    }
    this.resources.spendStamina(def.cost);
    this.cooldowns.start('reserve', def.cooldown[r]);
    this.stored.push(k);
    this.showStored();
    this.clearLetters();
    const p = this.player.position;
    this.spellFx(p.x, p.z, ELEMENT_COLOR[d.element], 0, 14);
    this.hud.toast(`${d.icon} ${d.name} kept`, ELEMENT_COLOR[d.element]);
    this.sfx.book();
  }

  /** Casts the spell kept first (one for an area: its circle first, then again to send it). */
  private release(): void {
    const k = this.stored[0];
    if (!k || (this.phase === 'ready' && !this.practice)) return;
    if (isArea(k) && this.player.reach === null) {
      this.aimSpell(k);
      this.aimingStored = true;
      this.touched = null;
      return;
    }
    if (!this.letGo(k, true)) return;
    this.stored.shift();
    this.showStored();
  }

  /** The spells kept, on their skill's button and circling the hero. */
  private showStored(): void {
    this.hud.actionBar.setSlotHeld(KITS[this.heroClass].indexOf('reserve'), this.stored.map((k) => SPELLBOOK[k].icon));
    this.elf.setKept(this.storedColors);
  }

  private get storedColors(): number[] {
    return this.stored.map((k) => ELEMENT_COLOR[SPELLBOOK[k].element]);
  }

  private needsBow(): boolean {
    if (this.attack().kind === 'arrow') return true;
    this.hud.toast('🏹 That takes a bow', 0x9a9a9a);
    return false;
  }

  /** Foes within `reach` and the arc (half-angle) round `dir`, nearest first. */
  private inArc(dir: { x: number; z: number }, reach: number, arc: number): Enemy[] {
    const p = this.player.position;
    return this.enemies.all
      .filter((s) => s.alive && !s.hidden && inSwing(p.x, p.z, dir.x, dir.z, reach, arc, s))
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
  }

  /** A skill's blow: `share` times a normal hit with the weapon in hand. */
  private strikeFoe(s: Enemy, share: number): void {
    const p = this.player.position;
    const d = Math.hypot(s.x - p.x, s.z - p.z) || 1;
    this.enemies.wake(s);
    const base = this.arrowDamage() * share;
    this.damage(s, (s.x - p.x) / d, (s.z - p.z) / d, base, true);
    // The enchantment goes with the weapon (lightning leaps once a blow, however many it strikes).
    const bits = this.chainedAt === this.steps ? afterFirstHit(this.enchantBits) : this.enchantBits;
    this.chainedAt = this.steps;
    if (bits) this.enchantHit(s, (s.x - p.x) / d, (s.z - p.z) / d, base, bits);
    this.overchargeHit(s, base);
  }

  /** Sparks along a wide swing. */
  private slash(dir: { x: number; z: number }, reach: number, arc: number, color: number): void {
    const p = this.player.position;
    const n = Math.round(arc * 5);
    for (let k = -n; k <= n; k++) {
      const a = Math.atan2(dir.x, dir.z) + (k / n) * arc;
      this.effects.burst(p.x + Math.sin(a) * reach * 0.85, 1.1, p.z + Math.cos(a) * reach * 0.85, new THREE.Color(color), 3, 2, 0.09);
    }
    this.events.push({ e: 'ring', x: q(p.x), z: q(p.z), r: reach, c: color });
  }

  private dust(x: number, z: number, n: number): void {
    this.effects.burst(x, 0.2, z, new THREE.Color(0xc8b48c), n, 3, 0.12);
  }

  /** Whatever the skills have going: the burst, the leap, the charge, what wears off. */
  private updateSkills(dt: number): void {
    this.momentum = Math.max(0, this.momentum - dt);
    this.rampage = Math.max(0, this.rampage - dt);
    this.elf.setAura(this.auraColor);
    const boss = this.enemies.boss;
    if (this.rampage > 0 && boss?.alive && !this.enemies.isAsleep(boss)) this.cooldowns.cut('leap', SKILL_VALUES.rampage.bossLeap);
    const regen = wildBloodRegen(this.leveling.rank('wildblood'), this.health, this.maxHealth) * dt;
    if (regen > 0 && this.phase !== 'transition') {
      const before = Math.floor(this.health);
      this.health = Math.min(this.maxHealth, this.health + regen);
      if (Math.floor(this.health) !== before) this.hud.setHealth(this.health);
    }
    if (this.burst) this.updateBurst(dt);
    if (this.charge) this.updateCharge();
    this.updateGnome(dt);
    if (this.leaping && !this.player.dashing) this.land();
  }

  private get auraColor(): number {
    return this.kingLeft > 2 || (this.kingLeft > 0 && Math.floor(this.kingLeft * 5) % 2 === 0) ? 0xffc64a : this.robotLeft > 2 || (this.robotLeft > 0 && Math.floor(this.robotLeft * 5) % 2 === 0) ? 0x4fe0ee : this.rampage > 0 ? 0xff3a24 : this.momentum > 0 ? 0xffd36b : this.overLeft > 0 ? ELEMENT_COLOR.electric : this.haste ? ELEMENT_COLOR.air : this.bearLeft > 2 || (this.bearLeft > 0 && Math.floor(this.bearLeft * 5) % 2 === 0) ? 0xffa53a : 0; // (the werebear's flickers as it runs out)
  }

  /** Bågskytt: the next arrow, at the same foe while it stands, then at the nearest other. */
  private updateBurst(dt: number): void {
    const b = this.burst!;
    b.t -= dt;
    if (b.t > 0) return;
    const p = this.player.position;
    if (!b.target.alive || b.target.hidden) {
      const from = b.target;
      const next = this.enemies.all
        .filter((s) => s.alive && !s.hidden && !s.inert && Math.hypot(s.x - p.x, s.z - p.z) <= SKILL_VALUES.bagskytt.range && walkMap().lineOfSight(p, s))
        .sort((a, c) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(c.x - from.x, c.z - from.z))[0];
      if (!next) {
        this.burst = null;
        return;
      }
      b.target = next;
    }
    const dir = this.aim.set(b.target.x - p.x, 0, b.target.z - p.z).normalize();
    this.player.faceShot(dir);
    this.loose(dir, b.volley, { pierce: this.powers.has('pierce'), enchant: this.enchantBits, head: this.headshotChance() * SKILL_VALUES.bagskytt.chance });
    this.effects.burst(p.x + dir.x, 1.3, p.z + dir.z, new THREE.Color(0xffe9a8), 6, 3, 0.07);
    this.sfx.twang();
    this.events.push({ e: 'twang' });
    b.t += SKILL_VALUES.bagskytt.every;
    if (--b.left <= 0) this.burst = null;
  }

  /** Shield Charge: gathers foes up in front and drives them along; at the end, the slam. */
  private updateCharge(): void {
    const c = this.charge!;
    const V = SKILL_VALUES.shieldcharge;
    const p = this.player.position;
    for (const s of this.enemies.all) {
      if (!s.alive || s.hidden || s.inert || c.carried.has(s) || c.struck.has(s)) continue;
      const dx = s.x - p.x;
      const dz = s.z - p.z;
      const ahead = dx * c.x + dz * c.z;
      const side = dx * c.z - dz * c.x;
      if (ahead < -0.4 || ahead > V.reach + s.radius || Math.abs(side) > V.reach * 0.75 + s.radius) continue;
      this.enemies.wake(s);
      this.effects.burst(s.x, 1, s.z, new THREE.Color(0xffe9a8), 8, 4, 0.1);
      this.sfx.clang();
      if (s.bossName) c.struck.add(s); // too big to carry: only the slam
      else c.carried.set(s, { ahead: s.radius + 0.9, side: side * 0.6 });
    }
    for (const [s, at] of c.carried) {
      if (!s.alive) continue;
      s.stun(0.25);
      s.setPosition(p.x + c.x * at.ahead + c.z * at.side, p.z + c.z * at.ahead - c.x * at.side);
    }
    if (Math.random() < 0.5) this.dust(p.x - c.x * 0.6, p.z - c.z * 0.6, 3);
    if (this.player.dashing) return;
    this.charge = null;
    const x = p.x + c.x * 1.4;
    const z = p.z + c.z * 1.4;
    for (const s of [...c.carried.keys(), ...c.struck]) {
      if (!s.alive) continue;
      this.strikeFoe(s, V.damage);
      s.stun(V.stun);
    }
    this.momentum = V.buffSeconds;
    this.spellFx(x, z, 0xffd36b, 3, 40);
    this.sfx.land();
    this.sfx.burst();
    this.shake = Math.max(this.shake, 0.5);
    this.act('Slam');
  }

  // ── The Gnome Warrior ───────────────────────────────────────────────────────────────────────

  /** The share of damage Thick Armour takes away now. */
  private get thickArmour(): number {
    const r = this.leveling.rank('thickarmour');
    return r ? SKILL_VALUES.thickarmour.each[r - 1] * this.hardened : 0;
  }

  /** A hit taken: Thick Armour is thicker for the next one. */
  private harden(): void {
    if (!this.leveling.rank('thickarmour')) return;
    const V = SKILL_VALUES.thickarmour;
    this.hardLeft = V.seconds;
    if (this.hardened >= V.most) return;
    this.hardened++;
    this.showHardened();
    const p = this.player.position;
    this.effects.burst(p.x, 1, p.z, new THREE.Color(0xc3c1cd), 8, 3, 0.08);
  }

  private showHardened(): void {
    if (this.heroClass === 'gnomewarrior') this.hud.actionBar.setSlotCharges(KITS.gnomewarrior.indexOf('thickarmour'), this.hardened);
  }

  /** Mountain King: a giant, and back. */
  private setKing(on: boolean, rank = 0): void {
    if (on === this.kingLeft > 0) return;
    this.kingLeft = on ? SKILL_VALUES.mountainking.seconds : 0;
    this.kingRank = rank;
    this.elf.setGiant(on);
    const p = this.player.position;
    if (on) {
      this.act('Roar');
      this.fireCooldown = 0;
      this.shake = Math.max(this.shake, 0.55);
    }
    this.roarAt(p.x, p.z, on ? 5 : 2.4, 0xffc64a, !on);
    this.dust(p.x, p.z, on ? 26 : 12);
  }

  /** The cracks run on, the armour thins, the giant shrinks. */
  private updateGnome(dt: number): void {
    if (this.kingLeft > 0) {
      if (this.kingLeft <= dt) this.setKing(false);
      else this.kingLeft -= dt;
    }
    if (this.hardened && (this.hardLeft -= dt) <= 0) {
      this.hardened = 0;
      this.showHardened();
    }
    const V = SKILL_VALUES.quake;
    for (const c of this.cracks) {
      const before = c.at;
      c.at += V.speed * dt;
      if (c.at < 0) continue;
      if (before < 0) {
        this.magic.crack(c.x, c.z, Math.atan2(c.dx, c.dz), c.far);
        this.events.push({ e: 'crack', x: q(c.x), z: q(c.z), h: q(Math.atan2(c.dx, c.dz)), r: q(c.far) });
        this.dust(c.x + c.dx * 1.2, c.z + c.dz * 1.2, 16);
        this.sfx.slam();
        this.shake = Math.max(this.shake, 0.35);
      }
      for (const s of [...this.enemies.all]) {
        if (!s.alive || s.hidden || s.inert || c.hit.has(s)) continue;
        const [x, z] = [s.x - c.x, s.z - c.z];
        const along = x * c.dx + z * c.dz;
        if (along < -s.radius || along > Math.min(c.at, c.far) + s.radius || Math.abs(x * c.dz - z * c.dx) > V.half + s.radius) continue;
        c.hit.add(s);
        this.strikeFoe(s, V.damage[c.rank]);
        if (s.alive) s.stun(V.trip[c.rank]);
      }
    }
    this.cracks = this.cracks.filter((c) => c.at < c.far);
  }

  /** Leaping Chop comes down. */
  private land(): void {
    const V = SKILL_VALUES.leap;
    const r = this.leaping - 1;
    this.leaping = 0;
    const p = this.player.position;
    const yaw = this.player.facing;
    const x = p.x + Math.sin(yaw) * 0.8;
    const z = p.z + Math.cos(yaw) * 0.8;
    for (const s of [...this.enemies.all]) {
      if (!s.alive || s.hidden || Math.hypot(s.x - x, s.z - z) > V.radius + s.radius) continue;
      this.strikeFoe(s, V.damage[r]);
      if (V.stagger[r] && s.alive) s.stun(V.stagger[r]);
    }
    this.spellFx(x, z, 0xffb070, V.radius, 26);
    this.dust(x, z, 14);
    this.sfx.land();
    this.shake = Math.max(this.shake, 0.3);
    this.invulnerable = Math.max(this.invulnerable, 0.15);
  }

  /** Stops everything the skills have going (a new level, run or hero). */
  private endSkillEffects(): void {
    this.clearLetters();
    this.meteors = [];
    this.waves = [];
    this.storms = [];
    this.wet.clear();
    for (const d of this.skyDrops) for (const s of d.foes) s.raise(0);
    this.skyDrops = [];
    this.slams = [];
    for (const w of this.rockWalls) this.dropWall(w);
    this.rockWalls = [];
    for (const s of this.stoned.keys()) s.stone = false;
    this.stoned.clear();
    this.skin = 0;
    this.showSkin();
    this.turnBear(false);
    this.pack.dismiss();
    this.pack.rage = 0;
    this.chanceLeft = 0;
    this.risen = 0;
    this.showChance();
    this.hasteLeft = 0;
    this.overLeft = 0;
    this.bolts = [];
    this.burns.clear();
    this.magic.clear();
    this.burst = null;
    this.charge = null;
    this.leaping = 0;
    this.momentum = this.rampage = 0;
    this.cracks = [];
    this.hardened = 0;
    this.showHardened();
    this.setKing(false);
    this.setRobot(false);
    this.turrets.clear();
    this.quickShot = false;
    this.doubleShots = 0;
    this.stored = [];
    this.showStored();
    this.elf.setAura(0);
    this.showDoubleShots();
  }

  // ── The Beast Master's animals (pack.ts) ────────────────────────────────────────────────────

  /** A roar rolls out of (x, z), on both screens. */
  private roarAt(x: number, z: number, r: number, color: number, quiet = false): void {
    this.magic.roar(x, z, r, color);
    this.events.push({ e: 'roar', x: q(x), z: q(z), r, c: color, ...(quiet ? { q: 1 as const } : {}) });
    if (!quiet) this.sfx.bearRoar();
  }

  /** Somewhere `away` metres off with `room` around it: in front, else to a side, else right here. */
  private spotBeside(away: number, room: number): { x: number; z: number } {
    const p = this.player.position;
    const dir = this.player.aimDirection(this.aim);
    const free = (x: number, z: number) => walkMap().raycast(p.x, p.z, x, z, room * 0.67) === null && !this.dungeon.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.radius + room) && !this.turrets.standing.some((t) => Math.hypot(t.x - x, t.z - z) < t.radius + room);
    const spots = [0, 0.8, -0.8, 1.6, -1.6, Math.PI].map((a) => ({ x: p.x + (dir.x * Math.cos(a) + dir.z * Math.sin(a)) * away, z: p.z + (dir.z * Math.cos(a) - dir.x * Math.sin(a)) * away }));
    return spots.find((o) => free(o.x, o.z)) ?? { x: p.x, z: p.z };
  }

  /** Summon Bear: it comes charging up beside the hero. */
  private summonBear(r: number): void {
    const at = this.spotBeside(3, 1.2);
    this.pack.summonBear(r, at);
    this.roarAt(at.x, at.z, 4, 0x8fd05a);
    this.dust(at.x, at.z, 24);
    this.shake = Math.max(this.shake, 0.35);
  }

  /** Werebear: into a bear, and back. */
  private turnBear(on: boolean): void {
    if (on === this.bearLeft > 0) return;
    this.bearLeft = on ? SKILL_VALUES.werebear.seconds : 0;
    this.elf.setBear(on);
    const p = this.player.position;
    if (on) {
      this.clearLetters();
      this.fireCooldown = 0;
      this.roarAt(p.x, p.z, 4.5, 0xffa53a);
      this.shake = Math.max(this.shake, 0.55);
    } else this.roarAt(p.x, p.z, 2.4, 0xd9b083, true);
    this.effects.burst(p.x, 1.4, p.z, new THREE.Color(on ? 0xffb45a : 0xd9b083), 34, 5, 0.15);
    this.events.push({ e: 'burst', x: q(p.x), z: q(p.z), c: on ? 0xffb45a : 0xd9b083, n: 34 });
  }

  /** Everyone an animal's or the werebear's claws reach. */
  private clawed(x: number, z: number, yaw: number, reach: number, arc: number): Enemy[] {
    return this.enemies.all.filter((s) => s.alive && !s.hidden && inSwing(x, z, Math.sin(yaw), Math.cos(yaw), reach, arc, s) && walkMap().lineOfSight({ x, z }, s));
  }

  private showClaws(x: number, z: number, yaw: number, reach: number, arc: number, mine = false): void {
    this.magic.claws(x, z, yaw, reach, arc, Math.random() < 0.5 ? 1 : -1);
    this.sfx.claws();
    this.events.push({ e: 'claws', x: q(x), z: q(z), h: q(yaw), r: q(reach), a: q(arc), ...(mine ? { me: 1 as const } : {}) });
  }

  /** The animals: who's there, what they hit, and what monsters do to them. */
  private updatePack(dt: number): void {
    const pack = this.pack;
    const p = this.player.position;
    if (this.bearLeft > 0) {
      if (this.bearLeft <= dt) this.turnBear(false);
      else this.bearLeft -= dt;
    }
    pack.setWolves(this.leveling.rank('wolfpack'), p);
    if (this.heroClass === 'beastmaster') this.hud.actionBar.setSlotCharges(KITS.beastmaster.indexOf('wolfpack'), pack.wolves.filter((w) => w.up).length);
    if (!pack.wolves.length && !pack.bear) return;
    const map = walkMap();
    const clear = (a: { x: number; z: number }, b: { x: number; z: number }) => map.raycast(a.x, a.z, b.x, b.z, 0.35) === null;
    const quiet = this.phase === 'transition' || this.phase === 'shop' || (this.phase === 'ready' && !this.practice);
    // (Not those turned to stone: a bite would break it too soon.)
    const foes = quiet ? [] : this.enemies.all.filter((s) => s.alive && !s.hidden && !s.inert && !s.stone && !s.calmed && !this.enemies.isAsleep(s));
    const obstacles = this.dungeon.obstacles.filter((o) => !o.low);
    const blows = pack.update(
      dt,
      { hero: p, foes, obstacles, time: this.time, clear, way: (from, r) => this.enemies.wayToHero(from.x, from.z, r) },
      (w) => this.spellFx(w.x, w.z, 0x9fc4ff, 1.2, 14),
      (b) => this.roarAt(b.x, b.z, 2.6, 0x8fd05a, true),
    );
    for (const { by, foe } of blows) {
      if (by.kind === 'wolf') {
        if (foe.alive) this.damage(foe, foe.x - by.x, foe.z - by.z, this.arrowDamage() * SKILL_VALUES.wolfpack.bite, true);
        continue;
      }
      const V = SKILL_VALUES.bear;
      const arc = V.arc[pack.bearRank];
      const reach = by.radius + 2.6;
      const struck = arc ? this.clawed(by.x, by.z, by.yaw, reach, arc) : foe.alive ? [foe] : [];
      this.showClaws(by.x, by.z, by.yaw, reach, arc || 0.45);
      for (const s of struck) this.damage(s, s.x - by.x, s.z - by.z, this.arrowDamage() * V.damage[pack.bearRank], true);
    }
    this.clash(foes, (s) => pack.lure(s, clear));
  }

  /** Monsters that went for an animal or a turret (`lure`) and reached it. */
  private clash(foes: readonly Enemy[], lure: (s: Enemy) => Animal | Turret | null): void {
    for (const s of foes) {
      if (!s.alive || s.harmless || s.touchDamage <= 0) continue;
      const a = lure(s);
      if (!a || Math.hypot(a.x - s.x, a.z - s.z) > s.radius + a.radius + 0.1) continue;
      this.hurtHelper(a, s.touchDamage * this.enemies.power(s));
      s.onHitTarget();
    }
  }

  /** Everything that fights for the hero and can be hit: animals and turrets. */
  private get helpers(): (Animal | Turret)[] {
    return [...this.pack.standing, ...this.turrets.standing];
  }

  private hurtHelper(a: Animal | Turret, amount: number): void {
    if (!a.up || a.safe > 0) return;
    if (a instanceof Turret) {
      a.hurt(scaledDamage(amount));
      this.effects.burst(a.x, 1.1, a.z, new THREE.Color(0xffc060), 8, 4, 0.08);
      this.sfx.clang();
      return;
    }
    const fell = this.pack.hurt(a, scaledDamage(amount));
    this.effects.burst(a.x, 0.9, a.z, new THREE.Color(0xc05a4a), fell ? 18 : 7, 3, 0.1);
    if (fell) this.hud.toast(a.kind === 'bear' ? '🐻 Your bear has fallen' : `🐺 A wolf has fallen: back in ${SKILL_VALUES.wolfpack.back} s`, 0xff8a8a);
  }

  // ── The Gnome Mechanic's machines (turrets.ts, steamRobot.ts) ───────────────────────────────

  /** The turrets shoot and are shot at; the robot's time runs. */
  private updateMechanic(dt: number): void {
    if (this.robotLeft > 0) {
      if (this.robotLeft <= dt) this.setRobot(false);
      else this.robotLeft -= dt;
    }
    if (!this.turrets.all.length) return;
    const map = walkMap();
    const clear = (a: { x: number; z: number }, b: { x: number; z: number }) => map.raycast(a.x, a.z, b.x, b.z, 0.2) === null;
    const quiet = this.phase === 'transition' || this.phase === 'shop' || (this.phase === 'ready' && !this.practice);
    const foes = quiet ? [] : this.enemies.all.filter((s) => s.alive && !s.hidden && !s.inert && !s.stone && !s.calmed && !this.enemies.isAsleep(s));
    const { damage } = SKILL_VALUES.turret;
    this.turrets.update(
      dt,
      foes,
      clear,
      (from, dir) => {
        this.arrows.fire(from.x, from.z, dir, { look: LOOK_RIVET, power: damage[this.turrets.rank] });
        this.sfx.pop();
      },
      (t, broken) => {
        this.spellFx(t.x, t.z, broken ? 0xff7a3a : 0xd9d4cc, broken ? 1.4 : 0, broken ? 26 : 12);
        if (broken) {
          this.sfx.shatter();
          this.hud.toast('🛠️ Your turret is broken', 0xff8a8a);
        }
      },
    );
    this.clash(foes, (s) => this.turrets.lure(s, clear));
  }

  /** Steam Blast: everyone ahead is scalded and thrown back. */
  private ventSteam(r: number): void {
    const V = SKILL_VALUES.steamblast;
    const p = this.player.position;
    const dir = this.player.aimDirection(this.aim).clone();
    this.player.face(dir);
    this.act('Vent');
    const h = Math.atan2(dir.x, dir.z);
    this.magic.steam(p.x, p.z, h, V.reach[r], V.arc);
    this.events.push({ e: 'steam', x: q(p.x), z: q(p.z), h: q(h), r: V.reach[r] });
    this.sfx.steam();
    this.shake = Math.max(this.shake, 0.2);
    for (const s of this.inArc(dir, V.reach[r], V.arc)) {
      if (!walkMap().lineOfSight(p, s)) continue;
      this.strikeFoe(s, V.damage[r]);
      if (!s.alive || s.inert || s.kind === 'runestone') continue;
      this.burns.light(s, V.seconds, this.arrowDamage() * V.burn);
      const d = Math.hypot(s.x - p.x, s.z - p.z) || 1;
      if (!s.bossName) s.shove((s.x - p.x) / d, (s.z - p.z) / d, V.push[r]);
    }
  }

  /** Steam Robot: in, and out again (`broken`: it was beaten to pieces). */
  private setRobot(on: boolean, broken = false): void {
    if (on === this.robotLeft > 0) return;
    const V = SKILL_VALUES.steamrobot;
    this.robotLeft = on ? V.seconds : 0;
    this.robotHealth = on ? V.health : 0;
    this.elf.setRobot(on);
    const p = this.player.position;
    if (on) {
      this.clearLetters();
      this.fireCooldown = 0;
      this.sfx.clang();
      this.shake = Math.max(this.shake, 0.5);
    } else {
      this.invulnerable = Math.max(this.invulnerable, 1);
      if (broken) this.sfx.shatter();
    }
    this.sfx.steam();
    this.dust(p.x, p.z, on ? 22 : 12);
    this.spellFx(p.x, p.z, broken ? 0xff7a3a : 0xffc060, on || broken ? 3 : 1.6, 34);
  }

  /** The robot takes a hit for the hero. */
  private hitRobot(taken: number): void {
    const p = this.player.position;
    this.robotHealth -= taken;
    this.invulnerable = 0.35;
    this.numbers.show(taken, p.x, 3.2, p.z, 'hit');
    this.events.push({ e: 'num', x: q(p.x), y: 3.2, z: q(p.z), n: taken, k: NUMBER_CODES.indexOf('hit') });
    this.effects.burst(p.x, 1.5, p.z, new THREE.Color(0xffc060), 10, 5, 0.08);
    this.elf.setRobot(true, Math.max(0, this.robotHealth) / SKILL_VALUES.steamrobot.health);
    this.elf.flinch();
    this.sfx.clang();
    if (this.robotHealth > 0) return;
    this.setRobot(false, true);
    this.hud.toast('🤖 Your robot is broken', 0xff8a8a);
  }

  /** Spare Parts: a fallen monster may leave scrap. */
  private dropScrap(x: number, z: number): void {
    const r = this.leveling.rank('spareparts');
    if (!r || Math.random() >= SKILL_VALUES.spareparts.chance[r - 1]) return;
    const a = Math.random() * Math.PI * 2;
    const at = { x: x + Math.cos(a) * 0.8, z: z + Math.sin(a) * 0.8 };
    const spot = walkMap().clear(at.x, at.z, 0.4) ? at : walkMap().nearestFloor(at.x, at.z);
    this.pickups.spawn('scrap', spot.x, spot.z);
  }

  /** Scrap picked up: the machines are mended, and the hero has some stamina back. */
  private useScrap(x: number, z: number): void {
    const V = SKILL_VALUES.spareparts;
    const r = Math.max(1, this.leveling.rank('spareparts')) - 1;
    this.resources.stamina = Math.min(this.resources.maxStamina, this.resources.stamina + V.stamina);
    for (const t of this.turrets.mend(V.mend[r], V.seconds)) this.spellFx(t.x, t.z, 0x7dff8a, 1.1, 12);
    if (this.robotLeft > 0) {
      const { health } = SKILL_VALUES.steamrobot;
      this.robotHealth = Math.min(health, this.robotHealth + health * V.mend[r]);
      this.elf.setRobot(true, this.robotHealth / health);
    }
    this.hud.toast('⚙️ Scrap: +1 ⚡', 0xffb347);
    this.spellFx(x, z, 0xffb347, 0, 14);
    this.sfx.clang();
  }

  // ── Levels and the hero's skills ─────────────────────────────────────────────────────────────

  /** Experience for the party (a kill's score: shared by the hero and the familiar). */
  private gainXp(amount: number): void {
    if (this.leveling.addXp(amount) > 0) this.levelUp();
    this.syncLevel();
  }

  private levelUp(): void {
    const lv = this.leveling.level;
    const p = this.player.position;
    this.banner(`⭐ Level ${lv}${this.leveling.canLearn(this.heroClass) ? (this.mode === 'touch' ? ' · tap + on a skill' : ' · Shift + a skill’s key') : ''}`);
    this.effects.ring(p.x, p.z, 0xffd36b, 3.2);
    this.effects.burst(p.x, 1.2, p.z, new THREE.Color(0xffd36b), 34, 5, 0.12);
    this.events.push({ e: 'ring', x: q(p.x), z: q(p.z), r: 3.2, c: 0xffd36b });
    this.sfx.powerUp();
  }

  /** The XP bar, the skills button's badge and the open panel, from the run's levels. */
  private syncLevel(): void {
    const l = this.leveling;
    this.hud.setXp(l.level, levelProgress(l.xp), MAX_LEVEL);
    const kit = KITS[this.heroClass];
    this.hud.actionBar.setTreePoints(l.canLearn(this.heroClass) ? l.points : 0);
    this.hud.actionBar.setLearnable(kit.map((id) => !l.block(this.heroClass, id)));
    this.skillPanel.update(this.skillView());
  }

  /** What the first point can buy, with the key of each. */
  private firstSkills(): SkillChoice[] {
    return KITS[this.heroClass].flatMap((id, slot) => (this.leveling.block(this.heroClass, id) ? [] : [{ slot, id, key: keyLabel(this.hud.actionBar.keys[slot]) }]));
  }

  private skillView(): SkillView {
    const l = this.leveling;
    const cost = respecCost(l.level);
    return {
      hero: this.heroClass,
      level: l.level,
      progress: levelProgress(l.xp),
      points: l.points,
      rank: (id) => l.rank(id),
      block: (id) => l.block(this.heroClass, id),
      respec: { cost, here: this.phase === 'shop', affordable: this.inv.gold >= cost, anySpent: l.level > l.points },
    };
  }

  private toggleSkills(): void {
    if (this.state !== 'playing' || this.headless) return;
    if (this.skillPanel.isOpen) {
      this.closeSkills();
      return;
    }
    if (this.bagPanel.isOpen && this.phase !== 'shop') this.bagPanel.close();
    this.spellPanel.close();
    this.skillPanel.update(this.skillView());
    this.skillPanel.open();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  private closeSkills(): void {
    this.skillPanel.close();
    if (this.state === 'playing' && this.phase !== 'shop' && !this.bagPanel.isOpen) this.player.activate();
  }

  /** The skill in action slot `slot` takes a point, if it can. */
  private learnSlot(slot: number): void {
    const id = KITS[this.heroClass][slot];
    if (id && this.state === 'playing') this.learnSkill(id);
  }

  private learnSkill(id: SkillId): void {
    const rank = this.leveling.learn(this.heroClass, id);
    if (!rank) return;
    const skill = SKILLS[id];
    this.offerSkill = false;
    this.hud.toast(`${skill.icon} ${skill.name}${skill.levels.length > 1 ? ` ${rank}` : ''}`, 0xffd36b);
    this.sfx.book();
    this.showSkills();
    this.hud.actionBar.flash(KITS[this.heroClass].indexOf(id));
    // Nothing more to choose: back to the game.
    if (this.skillPanel.isOpen && this.phase !== 'shop' && !this.leveling.canLearn(this.heroClass)) this.closeSkills();
  }

  /** (Trying things out: every skill of the hero's at `level`, and points for the rest.) */
  private learnForTrying(level: number): void {
    this.leveling.addXp(1e9);
    this.offerSkill = false;
    const low = () => KITS[this.heroClass].find((id) => this.leveling.rank(id) < level && !this.leveling.block(this.heroClass, id));
    for (let id = low(); id; id = low()) this.leveling.learn(this.heroClass, id);
    this.showSkills();
  }

  /** The merchant's respec: every point back, for gold. */
  private respecSkills(): void {
    const cost = respecCost(this.leveling.level);
    if (this.phase !== 'shop' || this.inv.gold < cost) return;
    this.inv.gold -= cost;
    this.inv.version++;
    this.leveling.respec();
    this.endSkillEffects();
    this.hud.toast('↺ Skill points reset', 0xffd36b);
    this.sfx.coin();
    this.showSkills();
  }

  /** The hero's skills on the action bar, at the levels they're at. */
  private showSkills(): void {
    const bar = this.hud.actionBar;
    const kit = KITS[this.heroClass];
    for (let i = 0; i < SLOT_COUNT; i++) {
        if (!kit[i]) {
          bar.setSlot(i, null);
          continue;
        }
        const s = SKILLS[kit[i]];
        const rank = this.leveling.rank(s.id);
        bar.setSlot(i, { icon: s.icon, name: s.name, description: rank ? s.levels[rank - 1] : s.description, cost: s.cost, rank, locked: !rank, passive: s.kind === 'passive' });
    }
    this.touch?.setQuickIcon(SKILLS[kit[0]].icon);
    this.showDoubleShots();
    this.showHardened();
    this.showStored();
    this.syncLevel();
  }

  private showDoubleShots(): void {
    if (this.heroClass === 'elf') this.hud.actionBar.setSlotCharges(KITS.elf.indexOf('doubleshot'), this.doubleShots);
  }

  private showCooldowns(): void {
    KITS[this.heroClass].forEach((id, i) => this.hud.actionBar.setCooldown(i, id === 'reserve' && this.stored.length ? 0 : this.cooldowns.share(id), this.cooldowns.of(id)));
  }

  /** Where an aimed skill lands: on the foe you aim at (within `range`), or `ahead` metres along the aim, short of walls. */
  private aimedSpot(range: number, ahead: number): { x: number; z: number; foe: Enemy | null } {
    const p = this.player.position;
    const dir = this.player.aimDirection(this.aim);
    const alive = this.enemies.all.filter((s) => s.alive && !s.hidden);
    const i = pickAimTarget(p, dir.x, dir.z, alive, this.mode === 'touch' ? TOUCH_AIM_ASSIST_ANGLE : AIM_ASSIST_ANGLE, range);
    if (i >= 0) return { x: alive[i].x, z: alive[i].z, foe: alive[i] };
    const t = walkMap().raycast(p.x, p.z, p.x + dir.x * ahead, p.z + dir.z * ahead, 0.5) ?? 1;
    return { x: p.x + dir.x * ahead * t, z: p.z + dir.z * ahead * t, foe: null };
  }

  // ── Gear, the bag and the merchant ────────────────────────────────────────────────────────

  /** Max health: the hero's own, plus gear. */
  private get maxHealth(): number {
    return HEROES[this.heroClass].hp + this.heroGear.maxHp;
  }

  /** A basic attack's damage with gear (and a charge's momentum): sometimes a critical (double) hit. */
  private arrowDamage(): number {
    const might = this.powers.has('pierce') ? 1.5 : 1; // the Might power-up
    const preferred = this.weaponType() === HEROES[this.heroClass].preferred ? 1 + PREFERRED_BONUS : 1;
    const base = this.attack().damage * (1 + this.heroGear.damage) * (this.momentum > 0 ? 1 + SKILL_VALUES.shieldcharge.buff : 1) * might * preferred;
    return Math.random() < this.heroGear.crit ? base * 2 : base;
  }

  /** The weapon type in hand (null: none). */
  private weaponType(): WeaponType | null {
    return this.inv.gear.weapon?.weapon ?? null;
  }

  /** How the hero attacks: the weapon in hand decides (fists without one). */
  private attack(): Attack {
    const w = this.weaponType();
    return w ? WEAPON_ATTACKS[w] : FISTS;
  }

  /** Plays hero `h` from now on: its look, skills, and health. */
  setHero(h: HeroClass): void {
    this.heroClass = h;
    const def = HEROES[h];
    this.elf.setHeroClass(h);
    // Another hero has other skills (the points stay).
    if (h !== this.skilledHero) {
      this.leveling.respec();
      this.skilledHero = h;
    }
    this.endSkillEffects();
    this.cooldowns.clear();
    this.resources.maxStamina = RESOURCES.maxStamina + RACES[def.race].stamina;
    this.resources.stamina = this.resources.maxStamina;
    this.refreshGear();
    this.showSkills();
    this.health = this.maxHealth;
    this.hud.setHealth(this.health);
  }

  /** Gear changed (or the gold): recompute stats and pass them on to everything that uses them. */
  private refreshGear(): void {
    this.gearVersion = this.inv.version;
    this.heroGear = this.inv.heroStats();
    this.famGear = this.inv.familiarStats();
    this.player.speedScale = 1 + this.heroGear.moveSpeed;
    this.wearSpells();
    this.elf.setGear(this.inv.gear);
    this.elf.setWeapon(this.weaponType());
    this.resources.manaBonus = this.heroGear.manaRegen + HEROES[this.heroClass].mana;
    this.resources.poolBonus = this.heroGear.maxMana;
    this.resources.staminaBonus = this.heroGear.staminaRegen;
    this.hud.setMaxHealth(this.maxHealth);
    this.health = Math.min(this.health, this.maxHealth);
    this.hud.setHealth(this.health);
    this.hud.setGold(this.inv.gold);
    this.bagPanel?.update(this.inv.encode(), this.shop, this.gearSummary());
  }

  private wornKey = '';

  /** The spells in what the hero wears now: letting go of an artifact lets go of its magic. */
  private wearSpells(): void {
    const worn = this.inv.wornSpells;
    const key = JSON.stringify(worn);
    if (key === this.wornKey) return;
    this.wornKey = key;
    this.spellbook.setWorn(worn);
    this.checkMagic();
  }

  /** What can't be cast any more goes out, or breaks. */
  private checkMagic(): void {
    const can = this.spellbook.castable;
    for (const k of [...this.enchants]) if (!can.includes(k)) this.enchants.delete(k);
    this.enchantsChanged();
    if (this.charging && !can.includes(this.charging.key)) this.breakCharge('You let go of the artifact');
    else if (this.touched && !can.includes(this.touched)) this.clearLetters();
    if (this.spellPanel.isOpen) this.spellPanel.update(this.spellView());
  }

  /** Before the statue: a known spell is copied onto an artifact, for good. (The statue stands in the outposts, and, until every road has one, by the exits.) */
  private inscribe(id: number, k: SpellKey): void {
    const l = this.spellbook.level(k);
    if (this.state !== 'playing' || !this.atShrine || !l) return;
    const name = this.inv.artifacts.find((a) => a.item.id === id)?.item.name;
    if (!this.inv.inscribe(id, k, l)) return;
    const p = this.player.position;
    const d = SPELLBOOK[k];
    this.spellFx(p.x, p.z, ELEMENT_COLOR[d.element], 2, 30);
    this.hud.toast(`${d.icon} ${d.name} is in the ${name}`, ELEMENT_COLOR[d.element]);
    this.sfx.book();
    this.refreshGear();
    this.spellPanel.update(this.spellView());
  }

  /** A line of what the elf's gear adds up to (for the bag). */
  private gearSummary(): string {
    const g = this.heroGear;
    const parts: string[] = [];
    if (g.damage) parts.push(`+${Math.round(g.damage * 100)}% damage`);
    if (g.attackSpeed) parts.push(`+${Math.round(g.attackSpeed * 100)}% attack speed`);
    if (g.crit) parts.push(`${Math.round(g.crit * 100)}% crits`);
    if (g.maxHp) parts.push(`+${g.maxHp} health`);
    if (g.armor) parts.push(`−${Math.round(g.armor * 100)}% damage taken`);
    if (g.moveSpeed) parts.push(`+${Math.round(g.moveSpeed * 100)}% speed`);
    return parts.length ? `Elf: ${parts.join(' · ')}` : '';
  }

  /** A bag request from the elf's panel or the familiar's tablet. */
  private applyInv(req: InvOp, fromFamiliar: boolean): void {
    if (this.state !== 'playing') return;
    if ((req.op === 'buy' || req.op === 'sell') && this.phase !== 'shop') return;
    const res = this.inv.apply(req, this.phase === 'shop' ? this.shop : null);
    if (!res) return;
    if (res.used?.kind === 'potion') this.drink(res.used.potion);
    if (res.bought) {
      if (res.bought.kind === 'item' || res.bought.kind === 'potion') this.hud.toast(`🛒 ${res.bought.kind === 'item' ? res.bought.name : POTIONS[res.bought.potion].name}`, 0xffd24a);
      this.sfx.coin();
    }
    if (req.op === 'sell') this.sfx.coin();
    if (req.op === 'equip') this.sfx.powerUp();
    if (fromFamiliar && req.op === 'equip' && this.companion.kind) this.hud.toast(`${FAMILIARS[this.companion.kind].emoji} The familiar changed gear`, 0xc79bff);
    this.refreshGear();
  }

  private drink(potion: 'health' | 'mana'): void {
    const p = this.player.position;
    const def = POTIONS[potion];
    if (potion === 'health') this.heal(def.amount);
    else this.resources.addMana(def.amount);
    this.showMana();
    this.effects.burst(p.x, 1.2, p.z, new THREE.Color(def.color), 20, 4, 0.12);
    this.events.push({ e: 'burst', x: q(p.x), z: q(p.z), c: def.color, n: 20 });
    this.hud.toast(`${def.icon} ${def.name}`, def.color);
    this.sfx.spring();
  }

  /** Q / E: drink the first health / mana potion in the bag. */
  private quickPotion(potion: 'health' | 'mana'): void {
    const i = this.inv.bag.findIndex((e) => e?.kind === 'potion' && e.potion === potion);
    if (i < 0) {
      this.hud.toast(`No ${POTIONS[potion].name.toLowerCase()}s`, 0x9a9a9a);
      return;
    }
    this.applyInv({ op: 'use', i }, false);
  }

  /** The bag button over the brain (not in the practice room). */
  private setBagButton(show: boolean): void {
    const btn = document.querySelector<HTMLElement>('.menu-bar [data-bag-open]');
    if (btn && btn.hidden === show) btn.hidden = !show;
  }

  /** Opens / closes the bag (the mouse is freed while it's open). */
  private toggleBag(): void {
    if (this.state !== 'playing' || this.phase === 'shop' || this.headless) return;
    if (this.bagPanel.isOpen) {
      this.closeBag();
      return;
    }
    this.skillPanel.close();
    this.spellPanel.close();
    this.bagPanel.update(this.inv.encode(), null, this.gearSummary());
    this.bagPanel.open();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  private closeBag(): void {
    this.bagPanel.close();
    if (this.state === 'playing') this.player.activate(); // back to the game (the close is a click or a key: allowed to take the mouse)
  }

  /** The guardian is down: the merchant pitches his tent near the way out. */
  private callMerchant(): void {
    const e = this.level.exit;
    const o = this.level.outpost;
    if (o) {
      // He's in the outpost already, and so is the statue.
      this.dungeon.pitchTent(o.merchant.x, o.merchant.z);
      this.dungeon.raiseShrine(o.shrine.x, o.shrine.z);
      this.tradeReady = false;
      return;
    }
    const at = e && ROOMS[this.room + 1] ? tentSpot(this.level.map, e, this.dungeon.obstacles) : null;
    if (!at) return;
    this.dungeon.pitchTent(at.x, at.z);
    this.effects.burst(at.x, 1.2, at.z, new THREE.Color(0xf0dfb8), 40, 6, 0.2);
    this.hud.toast('🛒 The merchant has pitched his tent near the door', 0xffd24a);
    this.tradeReady = false;
    // The god of magic rises on the other side of the door, or wherever there's room.
    const [map, blocked] = [this.level.map, this.dungeon.obstacles];
    const spot = tentSpot(map, e!, blocked, at.x < e!.x ? 1 : -1) ?? tentSpot(map, e!, blocked);
    if (!spot) return;
    this.dungeon.raiseShrine(spot.x, spot.z);
    this.effects.burst(spot.x, 0.6, spot.z, new THREE.Color(0xc79bff), 50, 7, 0.2);
    this.hud.toast('🔮 The god of magic has risen near the door', 0xc79bff);
  }

  /** Before the god of magic's statue: spells can be chosen, and learned for gold. */
  private get atShrine(): boolean {
    const at = this.dungeon.shrineAt;
    const p = this.player.position;
    return !!at && Math.hypot(p.x - at.x, p.z - at.z - 0.6) < PRAY_REACH;
  }

  /** Gold for a scroll or a book. */
  private makeOffering(i: number): void {
    const what = this.gifts?.[i]?.what;
    if (this.state !== 'playing' || !what || !this.atShrine) return;
    // Nothing to learn from it any more: keep the gold.
    if ((what.kind === 'scroll' && !this.spellbook.learnable.includes(what.spell)) || (what.kind === 'book' && this.spellbook.learnable.length === 0)) {
      this.hud.toast('You’ve already mastered that', 0x9a9a9a);
      return;
    }
    if (!this.inv.apply({ op: 'buy', i }, this.gifts)) return;
    const p = this.player.position;
    if (what.kind === 'scroll') this.learnSpell(what.spell, p.x, p.z);
    else if (what.kind === 'book') {
      this.setBooks(this.books + 1);
      this.openBook();
    }
    this.sfx.coin();
    this.spellPanel.update(this.spellView());
  }

  /** Gold to raise a known spell a level. */
  private raiseSpell(k: SpellKey): void {
    const l = this.spellbook.level(k);
    if (this.state !== 'playing' || !this.atShrine || !l || !this.spellbook.learnable.includes(k)) return;
    const price = raisePrice(k, l);
    if (this.inv.gold < price) return;
    this.inv.addGold(-price);
    this.hud.setGold(this.inv.gold);
    const p = this.player.position;
    this.learnSpell(k, p.x, p.z);
    this.sfx.coin();
    this.spellPanel.update(this.spellView());
  }

  /** At the counter: F (or the prompt) opens the trade. */
  private updateMerchant(): void {
    const at = this.dungeon.tentAt;
    if (!at) return;
    const p = this.player.position;
    const near = Math.hypot(p.x - at.x, p.z - at.z - 1) < TRADE_REACH;
    const pray = !near && this.atShrine;
    this.hud.actionBar.setPrompt(near ? 'Trade with the merchant' : pray ? 'Choose your spells' : null);
    if (!this.interactHeld) this.tradeReady = true;
    else if ((near || pray) && this.tradeReady && !this.panelOpen) {
      if (near) this.enterShop();
      else {
        this.tradeReady = this.interactHeld = false;
        this.toggleSpells();
      }
    }
  }

  /** The familiar's card for this level: at the first trade, or at the door for those who don't stop. */
  private levelHighlights(): void {
    if (this.highlighted) return;
    this.highlighted = true;
    this.showHighlights(this.famStats, `Level ${this.room + 1} · ${ROOMS[this.room].name}`);
  }

  /** The hero trades (the wares stay the same all level). */
  private enterShop(): void {
    this.phase = 'shop';
    this.tradeReady = this.interactHeld = false;
    this.hud.actionBar.setPrompt(null);
    if (!this.stock) {
      this.stock = makeStock(this.room + 1, Math.random);
      this.shopNote = this.merchantWord(this.stock);
    }
    this.shop = this.stock;
    this.levelHighlights();
    this.bagPanel.update(this.inv.encode(), this.shop, this.gearSummary(), this.shopNote);
    this.bagPanel.open();
    if (document.pointerLockElement) document.exitPointerLock();
    this.sfx.coin();
  }

  /** What the merchant says this visit (Q03: the hook before the war camp, the thanks after), and what it changes. */
  private merchantWord(stock: StockEntry[]): string {
    const next = this.room + 1;
    if (next === 3 && ROOMS[3]?.feature === 'throne') {
      this.campHooked = true;
      return 'Orcs took my brother Pip and the caravan folk — they’re caged in the war camp ahead. Bring them home and I’ll make it worth your while!';
    }
    const thanks = this.camp?.quest.thanks ?? 'none';
    const off = (k: number) => stock.forEach((e) => (e.price = Math.max(1, Math.round(e.price * (1 - k)))));
    switch (thanks) {
      case 'all': {
        off(CAMP.discountAll);
        const gift = makeItem(Math.random, 'rare', next + 1);
        stock.unshift({ what: gift, price: Math.round(gift.value * (1 - CAMP.discountAll)), sold: false });
        return 'Pip! You’re home! — All of them, safe. Everything’s a quarter off for you, and I’ve brought out something special.';
      }
      case 'some':
        off(CAMP.discountSome);
        return 'Thank you — Pip says the rest got out after the battle. A little off everything, for you.';
      case 'late': {
        const potion = makePotion('health');
        if (!this.inv.add(potion)) this.hud.toast('Bag full — the merchant keeps your potion', 0x9a9a9a);
        else this.inv.version++;
        return 'They’re safe, thank the stars. Take this potion, with my thanks.';
      }
      default:
        return '';
    }
  }

  /** Steps away from the counter, back into the level. */
  private leaveShop(): void {
    if (this.phase !== 'shop') return;
    this.shop = null;
    this.phase = 'cleared';
    this.skillPanel.close();
    this.spellPanel.close();
    this.bagPanel.close();
    // The runes may have been solved (or the familiar gone) meanwhile.
    if (!this.sealPending && !this.riddle && this.dungeon.exitTarget !== 1) this.openDoor();
    this.player.activate();
  }

  /** The inventory (when it changed, or now and then) and the shop, for the familiar's tablet. */
  private invForSnapshot(): Partial<Snapshot> {
    const out: Partial<Snapshot> = {};
    if (this.inv.version !== this.sentInv || this.steps % 120 === 0) {
      this.sentInv = this.inv.version;
      out.inv = this.inv.encode();
    }
    const shopKey = this.shop ? this.shop.map((e) => (e.sold ? 1 : 0)).join('') + this.shop.length : '';
    if (this.shop && (shopKey !== this.sentShop || this.steps % 60 === 0)) out.shop = this.shop;
    this.sentShop = shopKey;
    return out;
  }

  // ── Loot ─────────────────────────────────────────────────────────────────────────────────────

  /** Scatters drops round (x, z): coin piles, gear, scrolls and books. */
  private dropLoot(x: number, z: number, drops: Drop[]): void {
    for (const d of drops) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.6 + Math.random() * 1.2;
      const at = walkMap().nearestFloor(x + Math.cos(a) * r, z + Math.sin(a) * r);
      const spot = walkMap().clear(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.4) ? { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r } : at;
      if (d.kind === 'gold') this.pickups.spawn('gold', spot.x, spot.z, undefined, d.amount);
      else if (d.kind === 'scroll' || d.kind === 'book') {
        const from = this.spellbook.learnable;
        // (Nothing left to learn: a few coins instead.)
        if (!from.length) this.pickups.spawn('gold', spot.x, spot.z, undefined, 25);
        else this.pickups.spawn(d.kind === 'book' ? 'book' : `scroll_${rollSpell(Math.random, from)}`, spot.x, spot.z);
      }
      else if (d.kind === 'item') this.pickups.spawn(`item_${d.rarity}`, spot.x, spot.z, undefined, 0, makeItem(Math.random, d.rarity, this.room + 1));
      else this.pickups.spawn(`potion_${d.potion}`, spot.x, spot.z, undefined, 0, makePotion(d.potion));
    }
  }

  /** Something picked up by the elf (by 0) or the familiar (by 1): it all goes to the party. */
  private collect(c: Collected): void {
    if (c.by === 1) {
      this.meter.add(METER.loot);
      if (c.type === 'gold') this.famStats.gold += c.amount;
    }
    if (c.type === 'gold') {
      // Gnomes find more; parts of a coin are kept for the next find.
      const found = c.amount * (1 + RACES[HEROES[this.heroClass].race].gold) + this.spareGold;
      const gold = Math.floor(found + 1e-6);
      this.spareGold = Math.max(0, found - gold);
      this.inv.addGold(gold);
      this.hud.setGold(this.inv.gold);
      this.numbers.show(gold, c.x, 1.6, c.z, 'gold');
      this.events.push({ e: 'loot', k: 0, x: q(c.x), z: q(c.z), n: gold });
      this.sfx.coin();
      return;
    }
    const scroll = scrollSpell(c.type);
    if (scroll) {
      this.learnSpell(scroll, c.x, c.z);
      return;
    }
    if (c.type === 'book') {
      this.setBooks(this.books + 1);
      const text = `📖 Spell book! ${this.mode === 'touch' ? 'Tap the spell book' : 'Press R'} to pick a spell`;
      this.hud.toast(text, 0xc79bff);
      this.effects.burst(c.x, 1.2, c.z, new THREE.Color(0xc79bff), 30, 6, 0.14);
      this.events.push({ e: 'loot', k: 1, x: q(c.x), z: q(c.z), n: 0, t: text });
      this.sfx.book();
      return;
    }
    if (c.payload) {
      this.inv.add(c.payload);
      const e: BagEntry = c.payload;
      const name = e.kind === 'item' ? e.name : POTIONS[e.potion].name;
      const color = e.kind === 'item' ? parseInt(RARITY_INFO[e.rarity].color.slice(1), 16) : POTIONS[e.potion].color;
      this.hud.toast(`🎒 ${name}`, color);
      this.events.push({ e: 'loot', k: 2, x: q(c.x), z: q(c.z), n: 0, t: `🎒 ${name}` });
      this.sfx.powerUp();
      return;
    }
    if (c.type === 'scrap') {
      this.useScrap(c.x, c.z);
      return;
    }
    if (c.type in POWER_UPS) this.applyPowerUp(c.type as PowerUpType, c.by === 1);
  }

  /** A scroll read, or a book's spell picked: a new spell, or one raised a level. */
  private learnSpell(k: SpellKey, x: number, z: number): void {
    const d = SPELLBOOK[k];
    const how = this.spellbook.learn(k);
    let text: string;
    if (how === 'mastered') {
      this.inv.addGold(50);
      this.hud.setGold(this.inv.gold);
      text = `${d.icon} ${d.name} is mastered: +50 🪙`;
    } else if (how === 'raised') text = `${d.icon} ${d.name} · level ${this.spellbook.level(k)}`;
    else text = `${d.icon} Learned ${d.name} · ${d.letters}`;
    this.banner(text);
    if (how === 'learned' && !this.spellbook.isActive(k)) this.hud.toast('No room for it now: change your active spells at the god of magic’s statue', 0xc79bff);
    if (isEnchant(k) && this.enchants.has(k)) this.enchantsChanged(k); // (its blocked share grew with it)
    const color = ELEMENT_COLOR[d.element];
    this.effects.burst(x, 1.2, z, new THREE.Color(color), 30, 6, 0.14);
    this.events.push({ e: 'loot', k: 1, x: q(x), z: q(z), n: 0, t: text });
    this.sfx.book();
    this.spellPanel.update(this.spellView());
  }

  private setBooks(n: number): void {
    this.books = n;
    this.hud.actionBar.setBooks(n);
  }

  /** Chests open when the elf or the familiar steps up to them. */
  private openChests(collectors: readonly { x: number; z: number }[]): void {
    this.level.chests.forEach((c, i) => {
      if (this.chestsOpened & (1 << i)) return;
      if (!collectors.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < 2.4)) return;
      this.chestsOpened |= 1 << i;
      this.dungeon.openChest(i);
      this.dropLoot(c.x, c.z + 1.6, chestLoot(this.room + 1, Math.random, c.detour));
      this.effects.burst(c.x, 1.2, c.z, new THREE.Color(0xffd34d), 34, 6, 0.14);
      this.events.push({ e: 'chest', i });
      this.hud.toast('🧰 A treasure chest!', 0xffd34d);
      this.sfx.chest();
    });
  }

  // ── Magic (spells.ts) ───────────────────────────────────────────────────────────────────────

  /** A panel over the game (the bag, the skills, the spells): it has the mouse. */
  private get panelOpen(): boolean {
    return this.bagPanel.isOpen || this.skillPanel.isOpen || this.spellPanel.isOpen;
  }

  private spellView(): SpellView {
    const b = this.spellbook;
    return { hero: this.heroClass, known: b.known.map((key) => ({ key, level: b.level(key), active: b.isActive(key) })), limit: b.limit, offer: this.offer, level: (k) => b.level(k), here: this.atShrine, gifts: this.atShrine ? (this.gifts ??= makeGifts(this.room + 1, Math.random, b.learnable.filter((k) => !b.level(k)), b.learnable.length > 0)) : null, gold: this.inv.gold, artifacts: this.inv.artifacts, worn: b.wornSpells, artifactRoom: b.artifactRoom };
  }

  /** Opens / closes the spells; a waiting book opens with them. */
  private toggleSpells(): void {
    if (this.state !== 'playing' || this.headless) return;
    if (this.spellPanel.isOpen) {
      this.closeSpells();
      return;
    }
    this.openBook();
    if (this.bagPanel.isOpen && this.phase !== 'shop') this.bagPanel.close();
    this.skillPanel.close();
    this.spellPanel.open(this.spellView());
    if (document.pointerLockElement) document.exitPointerLock();
  }

  /** The next waiting book lays out its three. */
  private openBook(): void {
    if (this.books && !this.offer) {
      this.offer = this.spellbook.offer(Math.random);
      if (!this.offer.length) {
        // All of it mastered since: the books are worth gold instead.
        this.offer = null;
        this.inv.addGold(50 * this.books);
        this.hud.toast(`📖 Nothing left to learn: +${50 * this.books} 🪙`, 0xffd24a);
        this.setBooks(0);
      }
    }
  }

  /** (A book not picked from yet stays, with the same three.) */
  private closeSpells(): void {
    this.spellPanel.close();
    if (this.state === 'playing' && this.phase !== 'shop' && !this.panelOpen) this.player.activate();
  }

  /** The book's spell is chosen. */
  private pickSpell(k: SpellKey): void {
    if (!this.offer?.includes(k)) return;
    this.offer = null;
    this.setBooks(this.books - 1);
    const p = this.player.position;
    this.learnSpell(k, p.x, p.z);
    this.openBook(); // on to the next one
    if (this.offer || this.atShrine) this.spellPanel.update(this.spellView());
    else this.closeSpells();
  }

  /** Before the statue, with no room left: a known spell takes an active one's place. */
  private swapSpell(out: SpellKey, k: SpellKey): void {
    if (!this.atShrine || !this.spellbook.swap(out, k)) return;
    this.putOut(out);
    this.sfx.coin();
    this.spellPanel.update(this.spellView());
  }

  /** Before the statue: a known spell becomes active, or is put away. */
  private toggleActiveSpell(k: SpellKey): void {
    if (!this.atShrine || !this.spellbook.toggleActive(k)) return;
    this.putOut(k);
    this.sfx.coin();
    this.spellPanel.update(this.spellView());
  }

  /** A tap on a spell in the bar: an artifact's is cast; the others have to be typed. */
  private tapSpell(k: SpellKey): void {
    const { icon, name, letters, element } = SPELLBOOK[k];
    if (this.spellbook.touchable.includes(k)) this.touchArtifact(k);
    else if (this.castHint <= 0) {
      this.hud.toast(`${icon} ${name}: type ${letters}`, ELEMENT_COLOR[element]);
      this.castHint = 1.5;
    }
  }

  /** Touching a worn artifact casts its spell: no letters. (A spell for an area is aimed first, and sent with a second touch.) */
  private touchArtifact(k: SpellKey): void {
    if (this.charging || !this.canType()) return;
    if (this.touched !== k) {
      this.clearLetters();
      this.touched = k;
    }
    this.cast();
    if (!this.charging && this.player.reach === null) this.touched = null; // cast, or it couldn't be
  }

  /** Whether the hero's hands are free for magic (says why not). */
  private canType(): boolean {
    if (this.state !== 'playing' || !this.player.isActive || this.panelOpen || this.phase === 'transition' || this.phase === 'shop') return false;
    if (this.bearLeft <= 0 && this.robotLeft <= 0) return true;
    if (this.castHint <= 0) this.hud.toast(this.robotLeft > 0 ? '🤖 Hands on the levers: no spells' : '🐾 Paws can’t cast spells', 0x9a9a9a);
    this.castHint = 1.5;
    return false;
  }

  /** The active spells on the action bar. */
  private showSpells(): void {
    const b = this.spellbook;
    const keys = artifactKeys(this.hud.actionBar.keys);
    const touch = b.touchable;
    const tiles = b.castable.map((key) => ({ touch: touch.includes(key) ? keyLabel(keys[touch.indexOf(key)] ?? 'Unbound') : undefined, key, level: b.power(key), poor: !isEnchant(key) && this.resources.mana < manaCost(key, b.power(key)), on: isEnchant(key) && this.enchants.has(key), worn: !b.isActive(key) }));
    this.hud.actionBar.setSpells(tiles, Math.max(0, b.limit - tiles.length), this.letters);
  }

  /** A spell letter (Z X C V B N, or its button). */
  private typeLetter(l: Letter): void {
    if (this.charging) return; // one spell at a time
    if (!this.canType()) return;
    if (!this.spellbook.active.length) {
      const own = this.spellbook.touchable.length;
      if (this.castHint <= 0) this.hud.toast(own ? `✨ Artifact spells need no letters${this.touch ? ': tap one' : `: press ${keyLabel(artifactKeys(this.hud.actionBar.keys)[0])}`}` : '✨ No spells yet', 0x9a9a9a);
      this.castHint = 1.5;
      return;
    }
    this.touched = null;
    this.letters = Spellbook.type(this.letters, l);
    this.player.reach = null; // (typing on puts an aiming circle away)
    this.aimingStored = false;
    this.sfx.letter(this.letters.length);
  }

  /** An area spell is activated: its circle comes up at the nearest foe ahead, and the next click sends it there. */
  private aimSpell(k: AreaKey): void {
    const range = SPELL_VALUES[k].reach;
    const p = this.player.position;
    const at = this.aimedSpot(range[1], 9);
    this.player.reachRange = range;
    this.player.reach = Math.max(range[0], Math.min(range[1], Math.hypot(at.x - p.x, at.z - p.z)));
    this.sfx.letter(1);
  }

  private clearLetters(): void {
    this.letters = '';
    this.touched = null;
    this.charging = null;
    this.magic.setCharge(null);
    this.player.reach = null;
    this.aimingStored = false;
    this.magic.setAim(null);
    this.hud.castBar.show(null);
  }

  /** The right button (or Cast): casts what's typed; an area spell takes a second one, at the spot. */
  private cast(): void {
    if (this.state !== 'playing' || !this.player.isActive || this.panelOpen || this.charging) return;
    if (!this.letters && !this.touched) {
      if (this.aimingStored) this.release();
      return;
    }
    const k = this.touched ?? this.spellbook.match(this.letters);
    if (!k) {
      const p = this.player.position;
      this.effects.burst(p.x, 1.4, p.z, new THREE.Color(0x8a8a94), 10, 2, 0.1);
      this.sfx.fizzle();
      this.hud.castBar.fizzle();
      this.letters = '';
      this.player.reach = null;
      return;
    }
    if (this.phase === 'ready' && !this.practice && !isEnchant(k)) return; // nothing to aim at until the hero starts
    const cost = manaCost(k, this.spellbook.power(k));
    if (isArea(k) && this.player.reach === null && this.resources.mana >= cost) {
      this.aimSpell(k);
      return;
    }
    if (!chargeTime(k, this.spellbook.power(k))) this.letGo(k, false);
    else if (this.canCast(k, false)) {
      this.charging = new Charge(k, this.spellbook.power(k));
      this.act('Gather');
      this.sfx.letter(1);
    }
  }

  /** A big spell charges: its mana flows in, the circle fills, and then it goes off. */
  private updateCharging(dt: number): void {
    const c = this.charging;
    if (!c) return;
    const p = this.player.position;
    const quarter = Math.floor(c.share * 4);
    const state = c.step(dt, (mana) => this.resources.spendMana(mana));
    if (state === 'dry') {
      this.breakCharge('Out of mana: your spell broke');
      return;
    }
    const color = ELEMENT_COLOR[SPELLBOOK[c.key].element];
    this.magic.setCharge({ x: p.x, z: p.z, share: c.share, color });
    if (this.steps % 5 === 0) {
      const a = Math.random() * Math.PI * 2;
      this.effects.burst(p.x + Math.cos(a) * 1.4, 0.3, p.z + Math.sin(a) * 1.4, new THREE.Color(color), 2, 1.6, 0.1);
    }
    if (state === 'charging') {
      if (Math.floor(c.share * 4) > quarter) this.sfx.letter(quarter + 2);
      return;
    }
    if (this.letGo(c.key, true)) {
      this.act('Cast');
      this.spellFx(p.x, p.z, color, 2.2, 14);
    } else {
      // Nobody left to cast it on: that's no fault of the hero's.
      this.resources.addMana(c.paid);
      this.clearLetters();
      this.act('Falter');
    }
  }

  /** The charge is broken, and the mana that went into it is gone. */
  private breakCharge(why: string): void {
    if (!this.charging) return;
    const p = this.player.position;
    this.clearLetters();
    this.act('Falter');
    this.spellFx(p.x, p.z, 0x8a8a94, 0, 18);
    this.sfx.fizzle();
    this.hud.toast(`✦ ${why}`, 0xff9a8a);
  }

  /** Whether `k` can be cast now (says why not): somebody to cast it on, and the mana (unless it's `paid`). */
  private canCast(k: SpellKey, paid: boolean): boolean {
    const d = SPELLBOOK[k];
    if (k === 'thunderbolt' && !this.strongestFoe()) {
      this.hud.toast('🌩️ No monster in sight', 0xfff06a); // (nothing is spent, and the letters stay)
      return false;
    }
    if ((k === 'skyDrop' || k === 'petrify' || k === 'flash') && !this.foesAround(SPELL_VALUES[k].radius[this.spellbook.power(k) - 1]).length) {
      this.hud.toast(`${d.icon} No monster close enough`, ELEMENT_COLOR[d.element]); // (likewise)
      return false;
    }
    if (!paid && this.resources.mana < manaCost(k, this.spellbook.power(k))) {
      this.hud.toast('✦ Not enough mana', 0x8fd0ff); // (the letters stay)
      return false;
    }
    return true;
  }

  /** Spell `k` goes off (`paid`: it was kept, so it costs no more). False if it can't now: nothing is spent. */
  private letGo(k: SpellKey, paid: boolean): boolean {
    if (!this.canCast(k, paid)) return false;
    const d = SPELLBOOK[k];
    const target = k === 'thunderbolt' ? this.strongestFoe() : null;
    const around = k === 'skyDrop' || k === 'petrify' || k === 'flash' ? this.foesAround(SPELL_VALUES[k].radius[this.spellbook.power(k) - 1]) : null;
    if (!paid) this.resources.spendMana(manaCost(k, this.spellbook.power(k)));
    const p = this.player.position;
    const level = this.spellbook.power(k);
    if (isEnchant(k)) {
      const on = !this.enchants.has(k);
      if (on && this.enchantLevels + level > MAX_ENCHANT_LEVELS) {
        this.hud.toast('✦ No mana left to hold it: put another enchantment out first', 0x8fd0ff);
        this.clearLetters();
        return false;
      }
      if (on) this.enchants.add(k);
      else this.enchants.delete(k);
      this.enchantsChanged();
      this.spellFx(p.x, p.z, ELEMENT_COLOR[d.element], on ? 1.6 : 0, on ? 24 : 8);
      if (on) this.sfx.powerUp();
      else this.sfx.fizzle();
    } else if (k === 'fireball') {
      const dir = this.aimAt();
      this.player.faceShot(dir);
      this.arrows.fire(p.x + dir.x * 0.8, p.z + dir.z * 0.8, dir, { look: LOOK_FIREBALL, power: SPELL_VALUES.fireball.damage[level - 1] });
      this.sfx.whoosh();
      this.events.push({ e: 'twang' });
    } else if (k === 'tidalWave') this.castWave(level);
    else if (k === 'storm') this.castStorm(level);
    else if (k === 'gust') this.castGust(level);
    else if (k === 'skyDrop') this.castSkyDrop(level, around!);
    else if (k === 'stoneSkin') this.castSkin(level);
    else if (k === 'rockWall') this.castRockWall(level);
    else if (k === 'petrify') this.castPetrify(level, around!);
    else if (k === 'flash') this.castFlash(level, around!);
    else if (k === 'healingCircle') this.castCircle(level);
    else if (k === 'secondChance') this.castChance(level);
    else if (k === 'overcharge') {
      this.overLeft = SPELL_VALUES.overcharge.seconds;
      this.overLevel = level;
      this.spellFx(p.x, p.z, ELEMENT_COLOR.electric, 1.8, 28);
      this.sfx.powerUp();
    } else if (k === 'thunderbolt') {
      const V = SPELL_VALUES.thunderbolt;
      this.player.faceShot(this.aim.set(target!.x - p.x, 0, target!.z - p.z).normalize());
      this.bolts.push({ foe: target!, t: V.delay, amount: this.arrowDamage() * V.damage[level - 1] });
      this.spellFx(p.x, p.z, ELEMENT_COLOR.electric, 0, 14);
    } else if (k === 'haste') {
      this.hasteLeft = SPELL_VALUES.haste.seconds;
      this.hasteLevel = level;
      this.spellFx(p.x, p.z, ELEMENT_COLOR.air, 2.2, 26);
      this.sfx.whoosh();
    }
    else {
      const V = SPELL_VALUES.meteor;
      const at = this.aimSpot();
      const r = V.radius[level - 1];
      this.player.faceShot(this.aim.set(at.x - p.x, 0, at.z - p.z).normalize());
      this.meteors.push({ x: at.x, z: at.z, r, t: V.delay, amount: this.arrowDamage() * V.damage[level - 1] });
      this.magic.meteor(at.x, at.z, r, V.delay);
      this.events.push({ e: 'meteor', x: q(at.x), z: q(at.z), r, t: V.delay });
      this.sfx.meteor();
    }
    this.clearLetters();
    return true;
  }

  /** The key that keeps the typed spell for later, if it can be now. */
  private get keepKey(): string | null {
    const r = this.leveling.rank('reserve');
    if (this.heroClass !== 'mage' || !r || this.stored.length >= SKILL_VALUES.reserve.holds[r - 1] || this.cooldowns.of('reserve') > 0) return null;
    return keyLabel(this.hud.actionBar.keys[KITS.mage!.indexOf('reserve')]);
  }

  /** Where the aiming circle is: along the aim, short of walls. */
  private aimSpot(): { x: number; z: number } {
    const p = this.player.position;
    const dir = this.player.aimDirection(this.aim);
    const d = this.player.reach ?? SPELL_VALUES.meteor.reach[0];
    const t = walkMap().raycast(p.x, p.z, p.x + dir.x * d, p.z + dir.z * d, 0.5) ?? 1;
    return { x: p.x + dir.x * d * t, z: p.z + dir.z * d * t };
  }

  /** The letters on screen, the aiming circle, meteors coming down, and foes on fire. */
  private updateMagic(dt: number): void {
    this.castHint = Math.max(0, this.castHint - dt);
    this.magic.update(dt, this.camera.position);
    this.updateCharging(dt);
    if (this.letters || this.touched) {
      const match = this.touched ?? this.spellbook.match(this.letters);
      this.hud.castBar.show({ letters: this.letters, match, cost: match ? manaCost(match, this.spellbook.power(match)) : 0, charging: !!this.charging, affordable: !match || !!this.charging || this.resources.mana >= manaCost(match, this.spellbook.power(match)), on: !!match && isEnchant(match) && this.enchants.has(match), aiming: this.player.reach !== null, ahead: this.touched ? [] : this.spellbook.ahead(this.letters), touch: this.touched ? keyLabel(artifactKeys(this.hud.actionBar.keys)[this.spellbook.touchable.indexOf(this.touched)] ?? 'Unbound') : null, keep: match && !this.touched && !this.charging && !isEnchant(match) ? this.keepKey : null });
      this.magic.setAim(isArea(match) && this.player.reach !== null ? { ...this.aimSpot(), r: SPELL_VALUES[match].radius[this.spellbook.power(match) - 1], color: match === 'meteor' ? 0xff7a2a : 0x7fd0ff } : null);
    } else if (this.aimingStored && isArea(this.stored[0])) this.magic.setAim({ ...this.aimSpot(), r: SPELL_VALUES[this.stored[0]].radius[this.spellbook.power(this.stored[0]) - 1], color: 0xff7a2a });
    for (const m of [...this.meteors]) {
      m.t -= dt;
      if (m.t > 0) continue;
      this.meteors = this.meteors.filter((o) => o !== m);
      this.meteorLands(m);
    }
    this.updateHaste(dt);
    this.updateSlams(dt);
    this.updateSkyDrops(dt);
    this.updateLightning(dt);
    this.updateEarth(dt);
    this.updateLight(dt);
    this.updateWater(dt);
    this.showFrost(dt);
    for (const { foe, damage } of this.burns.tick(dt, (s) => s.alive)) this.damage(foe, 0, 0, damage, false, 'fire');
    if (this.steps % 8 === 0)
      for (const s of this.burns.foes) {
        this.effects.burst(s.x + (Math.random() - 0.5) * s.radius, s.radius * (0.6 + Math.random()), s.z + (Math.random() - 0.5) * s.radius, new THREE.Color(this.steps % 16 ? 0xff6a2a : 0xffb04a), 3, 1.6, 0.13);
        if (this.steps % 24 === 0) this.events.push({ e: 'burst', x: q(s.x), z: q(s.z), c: 0xff6a2a, n: 4 });
      }
  }

  // ── Air (spells.ts) ──

  /** How much faster the hero runs and attacks (0: no Haste). */
  private get haste(): number {
    return this.hasteLeft > 0 ? SPELL_VALUES.haste.speed[this.hasteLevel - 1] : 0;
  }

  private updateHaste(dt: number): void {
    if (this.hasteLeft <= 0) return;
    this.hasteLeft -= dt;
    // Wisps left behind on the run.
    if (this.steps % 5 === 0 && this.player.motion.speed > 1) {
      const p = this.player.position;
      this.effects.burst(p.x + (Math.random() - 0.5) * 0.8, 0.4 + Math.random() * 1.4, p.z + (Math.random() - 0.5) * 0.8, HASTE_COLOR, 2, 0.8, 0.1);
      if (this.steps % 20 === 0) this.events.push({ e: 'burst', x: q(p.x), z: q(p.z), c: HASTE_COLOR.getHex(), n: 3 });
    }
  }

  private castGust(level: number): void {
    const V = SPELL_VALUES.gust;
    const p = this.player.position;
    const dir = this.aimAt();
    this.player.faceShot(dir);
    const reach = V.reach[level - 1];
    const h = Math.atan2(dir.x, dir.z);
    const amount = this.arrowDamage();
    this.magic.gust(p.x, p.z, h, reach);
    this.events.push({ e: 'gust', x: q(p.x), z: q(p.z), h: q(h), r: reach });
    this.sfx.gust();
    for (const s of this.foesNear(p.x, p.z, reach)) {
      if (s.inert || s.kind === 'runestone' || !walkMap().lineOfSight(p, s)) continue;
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      // (One right on top of the hero is caught whichever way it stands.)
      const dx = d > 0.3 ? (s.x - p.x) / d : dir.x;
      const dz = d > 0.3 ? (s.z - p.z) / d : dir.z;
      if (d > s.radius + 0.6 && dx * dir.x + dz * dir.z < Math.cos(V.arc)) continue;
      this.enemies.wake(s);
      this.damage(s, dx, dz, amount * V.damage[level - 1], true, 'air');
      if (!s.alive || s.bossName) continue;
      const metres = s.shove(dx, dz, V.push[level - 1]);
      s.stun(V.stagger);
      if (this.blocked(s, dx, dz, metres)) this.slams.push({ s, dx, dz, t: 0.2, amount: amount * V.slam[level - 1] });
    }
  }

  /** Those a Gust threw at something, as they hit it. */
  private updateSlams(dt: number): void {
    for (const h of this.slams) {
      if ((h.t -= dt) > 0 || !h.s.alive || h.s.hidden) continue;
      this.damage(h.s, 0, 0, h.amount, false, 'air');
      this.spellFx(h.s.x + h.dx * h.s.radius, h.s.z + h.dz * h.s.radius, 0xd8d2c4, 0, 14);
      this.shake = Math.max(this.shake, 0.22);
      this.sfx.slam();
    }
    this.slams = this.slams.filter((h) => h.t > 0);
  }

  /** Would a foe thrown `metres` along (dx, dz) run into a wall, a tree or a rock? */
  private blocked(s: Enemy, dx: number, dz: number, metres: number): boolean {
    if (walkMap().raycast(s.x, s.z, s.x + dx * metres, s.z + dz * metres, s.radius * 0.9) !== null) return true;
    return this.dungeon.obstacles.some((o) => {
      const along = (o.x - s.x) * dx + (o.z - s.z) * dz;
      return !o.low && along > 0 && along < metres + o.radius + s.radius && Math.abs((o.x - s.x) * dz - (o.z - s.z) * dx) < o.radius + s.radius * 0.7;
    });
  }

  /** Everyone in sight within `r` of the hero, bosses too (not things). */
  private foesAround(r: number): Enemy[] {
    const p = this.player.position;
    return this.foesNear(p.x, p.z, r).filter((s) => !s.inert && s.kind !== 'runestone' && walkMap().lineOfSight(p, s));
  }

  private castSkyDrop(level: number, foes: Enemy[]): void {
    const V = SPELL_VALUES.skyDrop;
    const p = this.player.position;
    const [r, total] = [V.radius[level - 1], V.seconds[level - 1]];
    for (const s of foes) this.enemies.wake(s);
    this.skyDrops.push({ t: 0, total, amount: this.arrowDamage() * V.damage[level - 1], foes });
    this.magic.skyDrop(p.x, p.z, r, total);
    this.events.push({ e: 'skydrop', x: q(p.x), z: q(p.z), r, t: total });
    this.sfx.updraft(total);
  }

  private updateSkyDrops(dt: number): void {
    if (!this.skyDrops.length) return;
    const up = new Map<Enemy, number>();
    const landed: typeof this.skyDrops = [];
    for (const d of this.skyDrops) {
      d.t += dt;
      if (d.t >= d.total) landed.push(d);
      for (const s of d.foes) if (s.alive && !s.bossName) up.set(s, Math.max(up.get(s) ?? 0, liftHeight(d.t, d.total)));
    }
    for (const [s, y] of up) {
      s.raise(y);
      s.stun(0.15); // (renewed all the while: tougher foes shake a stun off sooner)
    }
    if (!landed.length) return;
    this.skyDrops = this.skyDrops.filter((d) => !landed.includes(d));
    for (const d of landed)
      for (const s of d.foes) {
        if (!s.alive || s.hidden) continue;
        this.damage(s, 0, 0, d.amount * (s.bossName ? SPELL_VALUES.skyDrop.heavy : 1), true, 'air');
        this.spellFx(s.x, s.z, 0xd8d2c4, s.radius + 0.6, 12);
      }
    this.shake = Math.max(this.shake, 0.5);
    this.sfx.crash();
  }

  // ── Earth (spells.ts) ──

  private castSkin(level: number): void {
    const V = SPELL_VALUES.stoneSkin;
    const p = this.player.position;
    this.skin = this.skinMax = V.soak[level - 1];
    this.skinLeft = V.seconds;
    this.showSkin();
    this.spellFx(p.x, p.z, ELEMENT_COLOR.earth, 1.8, 24);
    this.sfx.rocks();
  }

  private get plates(): number {
    return this.skin > 0 ? Math.ceil((this.skin / this.skinMax) * PLATES) : 0;
  }

  private showSkin(): void {
    this.elf.setPlates(this.plates);
    this.hud.setPlates(this.skin);
  }

  /** Damage about to be taken: what's left of it once Stone Skin has had its share. */
  private soakUp(taken: number): number {
    if (this.skin <= 0) return taken;
    const p = this.player.position;
    const soaked = Math.min(this.skin, taken);
    this.skin -= soaked;
    this.showSkin();
    this.magic.shatter(p.x, p.z, this.skin > 0 ? 0 : 1);
    this.events.push({ e: 'shatter', x: q(p.x), z: q(p.z), r: this.skin > 0 ? 0 : 1 });
    this.numbers.show(soaked, p.x, 2.7, p.z, 'earth');
    this.sfx.slam();
    return taken - soaked;
  }

  private castRockWall(level: number): void {
    const V = SPELL_VALUES.rockWall;
    const p = this.player.position;
    const dir = this.aimAt();
    this.player.faceShot(dir);
    const [dx, dz, map] = [dir.x, dir.z, walkMap()];
    // (Nearer, with something solid in the way.)
    const at = Math.max(1.6, V.ahead * (map.raycast(p.x, p.z, p.x + dx * V.ahead, p.z + dz * V.ahead, 0.3) ?? 1));
    const mid = { x: p.x + dx * at, z: p.z + dz * at };
    const rocks: Circle[] = wallRocks(mid.x, mid.z, dx, dz, V.width[level - 1]).filter((r) => map.clear(r.x, r.z, 0.2) && map.lineOfSight(p, r)).map((r) => ({ ...r, own: true }));
    if (!rocks.length) rocks.push({ ...mid, radius: 0.55, own: true });
    const wall = { id: this.nextWall++, rocks, into: this.dungeon.obstacles, t: V.seconds[level - 1], press: 0 };
    wall.into.push(...rocks);
    this.rockWalls.push(wall);
    this.magic.rockWall(wall.id, rocks, wall.t);
    this.events.push({ e: 'rocks', i: wall.id, p: rocks.flatMap((r) => [q(r.x), q(r.z)]), t: wall.t });
    this.sfx.rocks();
    this.shake = Math.max(this.shake, 0.35);
    for (const s of [...this.enemies.all]) {
      if (!s.alive || s.hidden || s.inert || s.kind === 'runestone') continue;
      if (!rocks.some((r) => Math.hypot(s.x - r.x, s.z - r.z) <= V.reach + s.radius) || !map.lineOfSight(p, s)) continue;
      this.enemies.wake(s);
      // Thrown off to whichever side of it they stand.
      const side = (s.x - mid.x) * dx + (s.z - mid.z) * dz < -0.2 ? -1 : 1;
      this.damage(s, dx * side, dz * side, this.arrowDamage() * V.damage[level - 1], true, 'earth');
    }
  }

  private dropWall(w: { rocks: Circle[]; into: Circle[] }): void {
    for (const r of w.rocks) {
      const i = w.into.indexOf(r);
      if (i >= 0) w.into.splice(i, 1);
    }
  }

  /** Is one of the hero's walls between a and b? */
  private walledOff(a: { x: number; z: number }, b: { x: number; z: number }): boolean {
    return this.rockWalls.some((w) => w.rocks.some((r) => segmentCircleHit(a.x, a.z, b.x, b.z, r) !== null));
  }

  private castPetrify(level: number, foes: Enemy[]): void {
    const V = SPELL_VALUES.petrify;
    const p = this.player.position;
    const r = V.radius[level - 1];
    for (const s of foes) {
      this.enemies.wake(s);
      const k = s.bossName ? V.heavy : 1;
      this.stoned.set(s, { t: V.seconds[level - 1] * k, bonus: this.arrowDamage() * V.shatter[level - 1] * k });
      s.stone = true;
      s.stun(0.15);
    }
    this.magic.petrify(p.x, p.z, r);
    this.events.push({ e: 'petrify', x: q(p.x), z: q(p.z), r });
    this.sfx.petrify();
    this.shake = Math.max(this.shake, 0.3);
  }

  /** The hero hits a foe that's turned to stone: it breaks. Returns what that adds to the hit. */
  private breakStone(s: Enemy): number {
    const stone = this.stoned.get(s);
    if (!stone) return 0;
    this.stoned.delete(s);
    s.stone = false;
    this.magic.shatter(s.x, s.z, s.radius);
    this.events.push({ e: 'shatter', x: q(s.x), z: q(s.z), r: q(s.radius) });
    this.sfx.shatter();
    this.shake = Math.max(this.shake, 0.25);
    return stone.bonus;
  }

  private updateEarth(dt: number): void {
    if (this.skin > 0 && (this.skinLeft -= dt) <= 0) {
      this.skin = 0;
      this.showSkin();
    }
    for (const w of this.rockWalls) {
      w.t -= dt;
      const pushed = this.enemies.all.some((s) => s.alive && s.bossName && !s.hidden && !s.stunned && w.rocks.some((r) => Math.hypot(s.x - r.x, s.z - r.z) < s.radius + r.radius + 0.25));
      if (pushed && (w.press += dt) >= SPELL_VALUES.rockWall.hold) {
        w.t = 0;
        this.magic.smashWall(w.id);
        this.events.push({ e: 'smash', i: w.id });
        this.sfx.crash();
        this.shake = Math.max(this.shake, 0.4);
      }
      if (w.t <= 0) this.dropWall(w);
    }
    this.rockWalls = this.rockWalls.filter((w) => w.t > 0);
    for (const [s, o] of this.stoned) {
      if (s.alive && (o.t -= dt) > 0) {
        s.stun(0.15); // (renewed all the while: tougher foes shake a stun off sooner)
        continue;
      }
      s.stone = false;
      this.stoned.delete(s);
    }
  }

  // ── Light (spells.ts) ──

  private castFlash(level: number, foes: Enemy[]): void {
    const V = SPELL_VALUES.flash;
    const p = this.player.position;
    const r = V.radius[level - 1];
    for (const s of foes) this.enemies.blind(s, V.seconds[level - 1] * (s.bossName ? V.heavy : 1));
    this.magic.flash(p.x, p.z, r);
    this.events.push({ e: 'flash', x: q(p.x), z: q(p.z), r });
    this.sfx.flash();
  }

  private castCircle(level: number): void {
    const V = SPELL_VALUES.healingCircle;
    const p = this.player.position;
    this.zones.push({ id: this.nextZoneId++, kind: ZONE_LIGHT, x: p.x, z: p.z, r: V.radius[level - 1], t: V.seconds, healed: true, heal: V.heal[level - 1] });
    this.spellFx(p.x, p.z, ELEMENT_COLOR.light, V.radius[level - 1], 20);
    this.sfx.blessing();
  }

  private castChance(level: number): void {
    const p = this.player.position;
    this.chanceLeft = SPELL_VALUES.secondChance.seconds;
    this.chanceLevel = level;
    this.showChance();
    this.spellFx(p.x, p.z, ELEMENT_COLOR.light, 1.8, 28);
    this.sfx.blessing();
  }

  private showChance(): void {
    this.elf.setHalo(this.chanceLeft > 0);
    this.hud.setChance(this.chanceLeft);
  }

  /** Second Chance: the hero would have died. */
  private revive(): void {
    const V = SPELL_VALUES.secondChance;
    const p = this.player.position;
    const l = this.chanceLevel - 1;
    this.chanceLeft = 0;
    this.showChance();
    this.health = Math.round(this.maxHealth * V.health[l]);
    this.hud.setHealth(this.health);
    this.risen = V.safe;
    this.invulnerable = Math.max(this.invulnerable, V.safe);
    this.magic.revive(p.x, p.z, V.radius);
    this.events.push({ e: 'revive', x: q(p.x), z: q(p.z), r: V.radius });
    this.hud.toast('🕊️ Second Chance!', ELEMENT_COLOR.light);
    this.sfx.revive();
    this.shake = Math.max(this.shake, 0.5);
    for (const s of this.foesAround(V.radius)) {
      this.enemies.wake(s);
      const d = Math.hypot(s.x - p.x, s.z - p.z) || 1;
      const [dx, dz] = [(s.x - p.x) / d, (s.z - p.z) / d];
      this.damage(s, dx, dz, this.arrowDamage() * V.damage[l], true, 'light');
      if (s.alive && !s.bossName) s.shove(dx, dz, V.push);
    }
  }

  private updateLight(dt: number): void {
    this.risen = Math.max(0, this.risen - dt);
    if (this.chanceLeft > 0) {
      this.chanceLeft = Math.max(0, this.chanceLeft - dt);
      this.showChance();
    }
    // Circles don't add up: the best one underfoot counts.
    const best = (at: { x: number; z: number }) => this.zones.reduce((h, z) => (z.kind === ZONE_LIGHT && Math.hypot(at.x - z.x, at.z - z.z) <= z.r ? Math.max(h, z.heal ?? 0) : h), 0);
    const heal = best(this.player.position);
    if (heal && this.health > 0 && this.health < this.maxHealth) {
      const before = Math.ceil(this.health);
      this.health = Math.min(this.maxHealth, this.health + this.maxHealth * heal * dt);
      if (Math.ceil(this.health) !== before) this.hud.setHealth(this.health);
    }
    if (this.companion.present && best(this.companion.position)) this.companion.cooldowns.tick(dt * SPELL_VALUES.healingCircle.recharge);
  }

  // ── Lightning (spells.ts) ──

  /** Who a Thunderbolt picks: a boss, or whoever has the most health left (the nearest of equals), in plain sight. */
  private strongestFoe(): Enemy | null {
    const p = this.player.position;
    const near = (s: Enemy) => Math.hypot(s.x - p.x, s.z - p.z);
    return (
      this.foesNear(p.x, p.z, SPELL_VALUES.thunderbolt.reach)
        .filter((s) => !s.inert && s.kind !== 'runestone' && walkMap().lineOfSight(p, s))
        .sort((a, b) => Number(!!b.bossName) - Number(!!a.bossName) || b.hp - a.hp || near(a) - near(b))[0] ?? null
    );
  }

  private updateLightning(dt: number): void {
    this.overLeft = Math.max(0, this.overLeft - dt);
    for (const b of this.bolts) {
      if ((b.t -= dt) > 0) continue;
      const s = b.foe;
      this.strike(s, true);
      if (!s.alive || s.hidden) continue; // (gone, or underground: it hits the spot)
      this.enemies.wake(s);
      const p = this.player.position;
      const d = Math.hypot(s.x - p.x, s.z - p.z) || 1;
      this.damage(s, (s.x - p.x) / d, (s.z - p.z) / d, b.amount, true, 'electric');
    }
    this.bolts = this.bolts.filter((b) => b.t > 0);
  }

  /** While Overcharged, a hit of `base` damage also calls a small bolt on the foe. */
  private overchargeHit(s: Enemy, base: number): void {
    if (this.overLeft <= 0 || s.inert || s.kind === 'runestone') return;
    this.strike(s, false);
    if (s.alive) this.damage(s, 0, 0, base * SPELL_VALUES.overcharge.share[this.overLevel - 1], false, 'electric');
  }

  /** Lightning on a foe, on both screens. */
  private strike(s: Enemy, big: boolean): void {
    this.magic.strike(s.x, s.z, big);
    this.sfx.thunder(big);
    this.events.push({ e: 'strike', x: q(s.x), z: q(s.z), ...(big ? { b: 1 as const } : {}) });
    this.effects.burst(s.x, s.radius, s.z, new THREE.Color(ELEMENT_COLOR.electric), big ? 46 : 5, big ? 9 : 3, big ? 0.16 : 0.09);
    if (big) this.shake = Math.max(this.shake, 0.6);
  }

  // ── Water (spells.ts) ──

  /** Wet from water magic (a stone or a war horn doesn't mind). */
  private drench(s: Enemy): void {
    if (s.alive && !s.inert && s.kind !== 'runestone') this.wet.set(s, WET.seconds);
  }

  private castWave(level: number): void {
    const V = SPELL_VALUES.tidalWave;
    const p = this.player.position;
    const dir = this.aimAt();
    this.player.faceShot(dir);
    // It breaks on walls.
    const length = Math.max(2, V.length * (walkMap().raycast(p.x, p.z, p.x + dir.x * V.length, p.z + dir.z * V.length, 0.5) ?? 1));
    const icy = V.slow[level - 1] > 0;
    const h = Math.atan2(dir.x, dir.z);
    const width = V.width[level - 1];
    const fx = this.magic.wave(p.x, p.z, h, width, length, icy);
    this.waves.push({ fx, x: p.x, z: p.z, dx: dir.x, dz: dir.z, width, level, amount: this.arrowDamage() * V.damage[level - 1], hit: new Set() });
    this.events.push({ e: 'wave', x: q(p.x), z: q(p.z), h: q(h), w: width, l: q(length), ...(icy ? { i: 1 as const } : {}) });
    this.sfx.tidal();
  }

  private castStorm(level: number): void {
    const V = SPELL_VALUES.storm;
    const p = this.player.position;
    const r = V.radius[level - 1];
    const icy = V.slow[level - 1] > 0;
    // (Cast again, the new one takes over.)
    this.storms = [{ r, t: V.seconds, next: 0.3, level, amount: this.arrowDamage() * V.damage[level - 1], frozen: new Set() }];
    this.magic.storm(p, r, V.seconds, icy);
    this.events.push({ e: 'storm', r, t: V.seconds, ...(icy ? { i: 1 as const } : {}) });
    this.sfx.storm(V.seconds);
  }

  private updateWater(dt: number): void {
    for (const w of this.waves) {
      const V = SPELL_VALUES.tidalWave;
      // Everyone its front passes over: hurt and carried off, once.
      for (const s of [...this.enemies.all]) {
        if (!s.alive || s.hidden || s.inert || s.kind === 'runestone' || w.hit.has(s)) continue;
        const along = (s.x - w.x) * w.dx + (s.z - w.z) * w.dz;
        const side = Math.abs((s.x - w.x) * w.dz - (s.z - w.z) * w.dx);
        if (along < -s.radius || along > w.fx.front + s.radius || side > w.width / 2 + s.radius) continue;
        w.hit.add(s);
        this.enemies.wake(s);
        this.damage(s, w.dx, w.dz, w.amount, true, 'ice');
        this.spellFx(s.x, s.z, 0x5cc4ff, 0, 10);
        if (!s.alive) continue;
        const push = V.push[w.level - 1];
        s.shove(w.dx, w.dz, push);
        const wall = !s.bossName && walkMap().raycast(s.x, s.z, s.x + w.dx * push, s.z + w.dz * push, s.radius * 0.9) !== null;
        s.stun(wall ? V.slam : V.stagger);
        this.chill(s, V.slow[w.level - 1], V.slowSeconds, V.freeze[w.level - 1], push);
      }
    }
    this.waves = this.waves.filter((w) => !w.fx.done);
    const p = this.player.position;
    for (const o of this.storms) {
      const V = SPELL_VALUES.storm;
      o.t -= dt;
      o.next -= dt;
      if (o.next > 0) continue;
      o.next += 1;
      for (const s of this.foesNear(p.x, p.z, o.r)) {
        // (Not through walls: it would wake the next room.)
        if (s.inert || s.kind === 'runestone' || !walkMap().lineOfSight(p, s)) continue;
        this.enemies.wake(s);
        // (Straight down: it doesn't push anyone out.)
        this.damage(s, 0, 0, o.amount, true, 'ice');
        if (!s.alive) continue;
        this.chill(s, V.slow[o.level - 1], V.slowSeconds, o.frozen.has(s) ? 0 : V.freeze[o.level - 1]);
        o.frozen.add(s);
      }
    }
    this.storms = this.storms.filter((o) => o.t > 0);
    for (const [s, t] of this.wet) {
      if (!s.alive || t <= dt) {
        this.wet.delete(s);
        continue;
      }
      this.wet.set(s, t - dt);
    }
    // Wet ones drip.
    if (this.steps % 12 === 0)
      for (const s of this.wet.keys()) {
        this.effects.burst(s.x + (Math.random() - 0.5) * s.radius, s.radius * (0.8 + Math.random() * 0.8), s.z + (Math.random() - 0.5) * s.radius, WATER_BLUE, 2, 1.1, 0.1);
        if (this.steps % 36 === 0) this.events.push({ e: 'burst', x: q(s.x), z: q(s.z), c: WATER_BLUE.getHex(), n: 3 });
      }
  }

  /** The ice in water magic: slowed, and frozen solid where it stands (`carried`: once a wave has carried it that far). Those who resist water, less. */
  private chill(s: Enemy, slow: number, seconds: number, freeze: number, carried = 0): void {
    const k = 1 - resist(s.kind, 'ice');
    if (slow) s.soak(seconds, 1 - slow * k);
    if (!freeze) return;
    s.stun(freeze * k);
    this.frost.push({ s, wait: carried ? 0.35 : 0, t: freeze * k });
  }

  /** Foes about to be shown in ice (one a wave carries, once it's come to rest). */
  private frost: { s: Enemy; wait: number; t: number }[] = [];

  private showFrost(dt: number): void {
    for (const f of this.frost) {
      if ((f.wait -= dt) > 0 || !f.s.alive || !f.s.stunned) continue;
      this.magic.freeze(f.s.x, f.s.z, f.s.radius, f.t * (f.s.bossName ? 0.5 : 1));
      this.events.push({ e: 'freeze', x: q(f.s.x), z: q(f.s.z), r: q(f.s.radius), t: q(f.t) });
      this.sfx.freeze();
    }
    this.frost = this.frost.filter((f) => f.wait > 0);
  }

  private meteorLands(m: { x: number; z: number; r: number; amount: number }): void {
    for (const s of this.foesNear(m.x, m.z, m.r)) this.spellHit(s, s.x - m.x, s.z - m.z, m.amount);
    this.spellFx(m.x, m.z, 0xff7a2a, m.r, 60);
    this.effects.burst(m.x, 0.6, m.z, new THREE.Color(0x5a4038), 26, 8, 0.24); // broken rock
    this.shake = Math.max(this.shake, 0.6);
    this.sfx.crash();
    this.events.push({ e: 'slam', x: q(m.x), z: q(m.z), r: m.r });
  }

  /** A fireball bursts: all of it to the foe it struck, half to those close by. */
  private fireballBurst(x: number, z: number, dirX: number, dirZ: number, power: number, struck: Enemy | null): void {
    const V = SPELL_VALUES.fireball;
    const amount = this.arrowDamage() * power;
    const near = this.foesNear(x, z, V.radius).filter((s) => s !== struck);
    if (struck) this.spellHit(struck, dirX, dirZ, amount);
    for (const s of near) this.spellHit(s, s.x - x, s.z - z, amount * V.splash);
    this.spellFx(x, z, 0xff7a2a, V.radius, 34);
    this.sfx.burst();
    this.shake = Math.max(this.shake, 0.18);
  }

  private foesNear(x: number, z: number, r: number): Enemy[] {
    return this.enemies.all.filter((s) => s.alive && !s.hidden && Math.hypot(s.x - x, s.z - z) <= r + s.radius);
  }

  /** A fire spell hits: with the fire enchantment on, it burns like the weapon does. */
  private spellHit(s: Enemy, dx: number, dz: number, amount: number): void {
    const d = Math.hypot(dx, dz) || 1;
    this.enemies.wake(s);
    this.damage(s, dx / d, dz / d, amount, true, 'fire');
    if (this.enchants.has('fireEnchant')) this.ignite(s, amount);
  }

  private ignite(s: Enemy, amount: number): void {
    const V = SPELL_VALUES.fireEnchant;
    if (s.alive && !s.inert && s.kind !== 'runestone') this.burns.light(s, V.seconds[this.spellbook.power('fireEnchant') - 1], amount * V.share);
  }

  /** Puts a spell's enchantment out, if it's on. */
  private putOut(k: SpellKey): void {
    if (isEnchant(k) && this.enchants.delete(k)) this.enchantsChanged();
  }

  private get enchantLevels(): number {
    let n = 0;
    for (const k of this.enchants) n += this.spellbook.power(k);
    return n;
  }

  /** The enchantments changed (`grown`: that one rose a level): the weapon glows with them, and each blocks its share of the mana. */
  private enchantsChanged(grown?: EnchantKey): void {
    // One that grew may need the room of the one lit longest ago.
    for (const k of this.enchants) if (this.enchantLevels > MAX_ENCHANT_LEVELS && k !== grown) this.enchants.delete(k);
    this.held = [...this.enchants].map((k) => ({ share: this.spellbook.power(k) * ENCHANT_BLOCK, color: ELEMENT_COLOR[SPELLBOOK[k].element] }));
    this.resources.block(this.enchantLevels * ENCHANT_BLOCK);
    this.elf.setEnchant(this.enchantBits);
    this.showMana();
  }

  private held: HeldMana[] = [];

  private showMana(): void {
    this.hud.setMana(this.resources.mana, this.resources.maxMana, this.held);
  }

  /** The enchantments as the bits an attack carries (ENCHANT_FIRE and so on: bit i is ENCHANT_KEYS[i]). */
  private get enchantBits(): number {
    let bits = 0;
    ENCHANT_KEYS.forEach((k, i) => this.enchants.has(k) && (bits |= 1 << i));
    return bits;
  }

  /** An enchanted blow of `base` damage struck `t`: it burns, chills, or leaps on to others. */
  private enchantHit(t: Enemy, dirX: number, dirZ: number, base: number, bits: number): void {
    if (t.inert || t.kind === 'runestone') return;
    if (bits & ENCHANT_FIRE) this.ignite(t, base);
    if (bits & ENCHANT_FROST && t.alive) {
      const V = SPELL_VALUES.iceEnchant;
      const l = Math.max(1, this.spellbook.power('iceEnchant')) - 1;
      this.damage(t, dirX, dirZ, base * V.damage[l], false, 'ice');
      if (t.alive) t.soak(V.seconds, 1 - V.slow[l] * (1 - resist(t.kind, 'ice')));
      this.spellFx(t.x, t.z, ELEMENT_COLOR.ice, 0, 8);
    }
    if (bits & ENCHANT_CHAIN) {
      const V = SPELL_VALUES.electricEnchant;
      const l = Math.max(1, this.spellbook.power('electricEnchant')) - 1;
      const next = this.enemies.all
        .filter((s) => s !== t && s.alive && !s.hidden && !s.inert && s.kind !== 'runestone' && Math.hypot(s.x - t.x, s.z - t.z) <= V.reach + s.radius)
        .sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))
        .slice(0, V.foes[l]);
      for (const s of next) {
        this.magic.zap(t.x, t.z, s.x, s.z);
        this.events.push({ e: 'zap', x: q(t.x), z: q(t.z), x2: q(s.x), z2: q(s.z) });
        this.enemies.wake(s);
        const d = Math.hypot(s.x - t.x, s.z - t.z) || 1;
        this.damage(s, (s.x - t.x) / d, (s.z - t.z) / d, base * V.share[l], true, 'electric');
        this.effects.burst(s.x, 1.1, s.z, new THREE.Color(ELEMENT_COLOR.electric), 8, 4, 0.1);
      }
    }
  }

  /** A spell's flash: a ring (if `radius`) and sparks, on both screens. */
  private spellFx(x: number, z: number, color: number, radius: number, sparks: number): void {
    if (radius > 0) {
      this.effects.ring(x, z, color, radius);
      this.events.push({ e: 'ring', x: q(x), z: q(z), r: radius, c: color });
    }
    this.effects.burst(x, 1.1, z, new THREE.Color(color), sparks, 5, 0.12);
    this.events.push({ e: 'burst', x: q(x), z: q(z), c: color, n: sparks });
  }

  /** Where the elf is aiming (with the same gentle aim assist as shooting). */
  private aimAt(): THREE.Vector3 {
    const p = this.player.position;
    const dir = this.player.aimDirection(this.aim);
    const alive = this.enemies.all.filter((s) => s.alive && !s.hidden);
    const assist = this.mode === 'touch' ? TOUCH_AIM_ASSIST_ANGLE : AIM_ASSIST_ANGLE;
    const i = pickAimTarget(p, dir.x, dir.z, alive, assist, AIM_ASSIST_RANGE);
    if (i >= 0) dir.set(alive[i].x - p.x, 0, alive[i].z - p.z).normalize();
    return dir;
  }

  /** Opens the exit door. */
  private openDoor(): void {
    this.dungeon.setExitOpen(true);
    this.dungeon.beaconToExit();
    this.banner('The way is open!');
    if (this.level.outpost) this.minimap.forget(this.level.outpost.floor);
    this.hud.toast(this.level.outpost ? `↑ The gate is open: ${OUTPOST_CALLS[this.level.outpost.kind]}` : '↑ The exit door is open, north of the guardian’s hall', 0xffe0a0);
    this.sfx.door();
    this.events.push({ e: 'door' });
  }

  /** Runes seal the door: the familiar must solve SEAL_RIDDLES riddles. */
  private startSeal(): void {
    this.riddle = this.newRiddle();
    this.sealSolved = 0;
    this.sealMisses = 0;
    this.dungeon.setExitOpen(false);
    this.banner('🔮 The door is sealed!');
    this.hud.toast('Your familiar must break the rune seal', 0xc79bff);
    this.sfx.calm();
  }

  /** The familiar's answer to the current riddle. */
  private answerRiddle(value: number): void {
    const r = this.riddle;
    if (!r) return;
    if (value !== r.answer) {
      // Wrong: the runes shift to a different riddle (progress so far is kept).
      this.riddle = this.newRiddle(r);
      this.sealMisses++;
      this.events.push({ e: 'riddle', ok: 0 });
      return;
    }
    this.sealSolved++;
    if (this.sealSolved < SEAL_RIDDLES) {
      this.riddle = this.newRiddle();
      this.events.push({ e: 'riddle', ok: 1 });
      return;
    }
    // Seal broken: a reward, and the way on.
    this.riddle = null;
    this.events.push({ e: 'riddle', ok: 1, done: 1 });
    this.heal(20);
    const p = this.player.position;
    this.effects.burst(p.x, 1.2, p.z, new THREE.Color(0xc79bff), 30, 6, 0.12);
    this.hud.toast('🔮 Seal broken! +20 HP', 0xc79bff);
    this.sfx.powerUp();
    if (this.phase === 'cleared') this.openDoor();
  }

  /** Enter / the big button: starts the hunt. */
  private pressStart(): void {
    this.beginFight();
  }

  /** The hero pressed Start (Enter / the button): the hunt begins. */
  private beginFight(): void {
    if (this.state !== 'playing' || this.phase !== 'ready') return;
    this.phase = 'fight';
    this.wave = this.room + 1;
    this.hud.setStartPrompt(false);
    this.banner('⚔️ Find the way north!');
    this.sfx.wave();
  }

  /** A boss wakes: its name across the screen and its health bar. */
  private announceBoss(): void {
    const boss = this.enemies.boss;
    if (!boss || this.bossesSeen.has(boss.id)) return;
    this.bossesSeen.add(boss.id);
    this.effects.ring(boss.x, boss.z, boss.color.getHex(), 5);
    this.effects.burst(boss.x, 2, boss.z, boss.color, 50, 9, 0.2);
    this.banner(`⚔️ ${boss.bossName}!`);
    if (boss.kind === 'ashking') {
      this.sfx.dragonRoar();
      this.shake = Math.max(this.shake, 1);
    } else this.sfx.burst();
  }

  /** The level: hunt down its guardian; then the exit opens (or, in the lair, you win). */
  private updateWaves(dt: number): void {
    this.hud.setWave(this.sealPending ? '🔮 The exit door is sealed — your familiar must go to it' : this.riddle && !this.practice ? `🔮 Rune seal — your familiar is solving it (${this.sealSolved}/${SEAL_RIDDLES})` : runLabel(this.room, this.enemies.remaining, this.phase, this.enemies.boss?.bossName ?? null, this.dungeon.inOutpost));
    this.hud.setStartPrompt(this.phase === 'ready');
    if (this.phase === 'ready') {
      return; // nothing stirs until the hero starts
    }
    if (this.phase === 'transition') {
      this.updateDoor(dt);
      return;
    }
    if (!this.practice && this.phase !== 'shop') this.announceBoss();
    if (this.phase === 'cleared') {
      const p = this.player.position;
      if (this.victoryPending) {
        const way = this.dungeon.way;
        const inside = this.dungeon.inExit(p.x, p.z);
        // (Standing where the gate rises doesn't end the run: step out and in.)
        if (!inside && way && Math.hypot(p.x - way.x, p.z - way.z) > 2) this.gateReady = true;
        if (inside && this.gateReady) this.victory();
        return;
      }
      // The familiar reaches the sealed door: the riddles begin.
      const e = this.level.exit;
      const c = this.companion;
      if (this.sealPending && e && c.present && Math.hypot(c.position.x - e.x, c.position.z - (e.z + 2)) < SEAL_REACH) {
        this.sealPending = false;
        this.startSeal();
      }
      this.updateMerchant();
      if (this.phase === 'cleared' && this.dungeon.inExit(p.x, p.z)) {
        this.hud.actionBar.setPrompt(null);
        this.levelHighlights();
        this.enterDoor();
      }
      return;
    }
    if (this.phase === 'shop') return;
    if (this.practice) return;
    if (this.enemies.guardianAlive) return;
    // Guardian down: a breather, and the way on.
    this.heal(HEALING.waveClear);
    if (!ROOMS[this.room].hasExit) {
      // The Ash King is slain: the spoils lie about — gather them, then finish when ready.
      this.phase = 'cleared';
      this.victoryPending = true;
      this.gateReady = false;
      this.dungeon.setExitOpen(true);
      this.dungeon.beaconToExit();
      this.shake = Math.max(this.shake, 0.6);
      this.events.push({ e: 'door' });
      this.banner('👑 The Ash King is slain!');
      this.hud.toast('A golden gate rises — gather the spoils, then walk through it', 0xffd24a);
      this.sfx.door();
      this.sfx.wave();
      return;
    }
    this.phase = 'cleared';
    this.callMerchant();
    // With a familiar along, runes seal the door: the familiar breaks the seal once it reaches it.
    if (this.companion.present && this.net?.familiarConnected) {
      this.sealPending = true;
      this.dungeon.beaconToExit(); // the light marks the sealed door
      this.banner('🔮 Runes seal the exit door');
      this.hud.toast('Your familiar must go to the door to break the seal', 0xc79bff);
      this.sfx.calm();
    } else this.openDoor();
  }

  private heal(amount: number): void {
    this.health = Math.min(this.maxHealth, this.health + amount);
    this.hud.setHealth(this.health);
  }

  /** The elf stepped through the open north door: fade out, build the next room, fade in. */
  private enterDoor(): void {
    this.phase = 'transition';
    this.onward = this.dungeon.inOutpost;
    this.doorT = 0;
    this.doorSwitched = false;
    this.cardSkip = false;
    this.hud.fade.set(true);
    this.sfx.whoosh();
  }

  private updateDoor(dt: number): void {
    this.doorT += dt;
    if (!this.doorSwitched && this.doorT >= DOOR_FADE) {
      this.doorSwitched = true;
      this.loadRoom(this.room + 1);
      this.hud.setProgress(reachRoom(this.room));
      this.wave = this.room + 1;
      this.arrows.clear();
      this.globs.clear();
      this.pickups.clear();
      this.zones = [];
      this.springPools.sync([], 0, 0);
      this.effects.clear();
      const e = this.dungeon.entry;
      this.player.spawn(e.x, e.z, 0);
      this.pack.arrive(e);
      this.turrets.clear();
      this.famGrudges.clear();
      if (this.companion.kind) this.companion.reset(e.x + 2.5, e.z + 0.5);
      if (!this.onward) this.heal(this.maxHealth); // a fresh start in every level (an outpost has its fire)
      this.nextPickup = 8;
      this.cardSkip = false;
      if (!this.onward) this.hud.fade.set(true, this.room);
    }
    if (this.doorT >= (this.onward ? DOOR_FADE + 0.1 : DOOR_TOTAL) || (this.cardSkip && this.doorT >= CARD_SKIP_AFTER)) {
      // A new run waits in the first room until the hero presses Start; later rooms go straight in.
      this.phase = this.wave === 0 ? 'ready' : 'fight';
      this.onward = false;
      this.hud.fade.set(false);
      this.banner(`Level ${this.room + 1} · ${ROOMS[this.room].name}`);
    }
  }

  /** Orc shamans patching up their friends: a green ring (and green sparkles on those healed). */
  private showHealPulses(): void {
    for (const s of this.enemies.all) {
      if (!(s instanceof Monster) || !s.healPulse) continue;
      const h = s.healPulse;
      this.effects.ring(h.x, h.z, HEAL_GREEN, h.r);
      this.effects.burst(h.x, 1.5, h.z, new THREE.Color(HEAL_GREEN), 16, 4, 0.1);
      this.events.push({ e: 'ring', x: q(h.x), z: q(h.z), r: h.r, c: HEAL_GREEN });
    }
  }

  /** An enemy's area attack lands (a slam, a pound, a lunge, a swipe): the elf is hit if inside (dashing dodges it). */
  private enemyStrike(s: Strike): void {
    const big = s.r >= 3;
    const red = new THREE.Color(0xc0303a);
    if (big) {
      this.effects.ring(s.x, s.z, red, s.r);
      this.effects.burst(s.x, 0.4, s.z, red, 40, 8, 0.18);
      this.sfx.land();
      // Big slams shake the ground — more the closer the elf is.
      const d = Math.hypot(this.player.position.x - s.x, this.player.position.z - s.z);
      this.shake = Math.max(this.shake, Math.max(0, 0.6 - d * 0.03));
    } else {
      this.effects.burst(s.x, 0.6, s.z, new THREE.Color(0xffffff), 8, 3, 0.1);
    }
    this.events.push({ e: 'slam', x: q(s.x), z: q(s.z), r: s.r });
    if (s.wild) return; // (a blind foe's blow)
    if (s.zone) this.addHazard(s.zone === 'fire' ? ZONE_FIRE : ZONE_POISON, s.x, s.z, s.r * 0.85);
    for (const a of this.helpers) if (Math.hypot(a.x - s.x, a.z - s.z) <= s.r + a.radius && !(s.from && this.walledOff(s.from, a))) this.hurtHelper(a, s.damage);
    const f = this.companion;
    if (f.able && f.kind && Math.hypot(f.position.x - s.x, f.position.z - s.z) <= s.r + FAMILIARS[f.kind].radius && !(s.from && this.walledOff(s.from, f.position))) this.hurtFamiliar(s.damage);
    const p = this.player.position;
    const d = Math.hypot(p.x - s.x, p.z - s.z);
    if (s.from && Math.hypot(s.x - s.from.x, s.z - s.from.z) < s.from.r + 2.5 && this.walledOff(s.from, p)) return; // a blow at arm's length, with a Rock Wall between
    if (d <= s.r + PLAYER_RADIUS && this.invulnerable === 0 && !this.player.dashing) {
      const landed = this.hurtPlayer(s.damage, (p.x - s.x) / (d || 1), (p.z - s.z) / (d || 1), s.knock);
      if (s.slow && landed) this.player.slow(s.slow.seconds, s.slow.factor);
    }
  }

  private bossState(): Snapshot['boss'] {
    const b = this.enemies.boss;
    return b ? { hp: Math.max(0, b.hp), max: b.maxHp, name: b.bossName!, r: resistText(b.kind) } : null;
  }

  private telegraphTuples(): Snapshot['tels'] {
    return this.enemies.telegraphs.map((t) => [q(t.x), q(t.z), t.r, q(t.p)]);
  }

  private syncBoss(): void {
    const b = this.enemies.boss;
    if (b?.enraged && !this.enragedShown.has(b.id)) {
      this.enragedShown.add(b.id);
      this.banner(`💢 ${b.bossName} is enraged!`);
      this.sfx.wave();
      this.shake = Math.max(this.shake, 0.6);
    }
    this.hud.bossBar.set(this.bossState());
    this.telegraph.sync(this.telegraphTuples(), this.time);
  }

  /** The familiar's tally for the whole run so far. */
  private runTotals(): FamiliarStats {
    const t = { ...this.runStats };
    for (const k of Object.keys(t) as (keyof FamiliarStats)[]) t[k] += this.famStats[k];
    return t;
  }

  private victory(): void {
    this.victoryPending = false;
    this.state = 'won';
    this.bearLeft = this.kingLeft = this.robotLeft = 0;
    this.elf.group.visible = true;
    this.elf.setPose('victory');
    this.score += Math.max(0, this.health) * VICTORY_SCORE_PER_HP; // a bonus for health left
    this.hud.setScore(this.score);
    const run = { score: this.score, wave: this.wave };
    const isBest = recordRun(run);
    this.hud.setProgress(recordWin(difficulty()));
    this.hud.bossBar.set(null);
    this.hud.showVictory(this.score, this.playTime, isBest);
    this.showHighlights(this.runTotals(), 'The whole run · victory!');
    this.hud.setBest(loadBest() ?? run);
    this.sfx.wave();
    this.events.push({ e: 'banner', text: '👑 Victory!' });
    this.player.deactivate();
  }

  private gameOver(): void {
    if (this.chanceLeft > 0) {
      this.revive();
      return;
    }
    if (this.practice) {
      // The practice room: the elf can't die — back to full health.
      this.health = this.maxHealth;
      this.hud.setHealth(this.health);
      const p = this.player.position;
      this.effects.burst(p.x, 1.2, p.z, new THREE.Color(0xff4d5e), 20, 5, 0.12);
      this.events.push({ e: 'heal', x: q(p.x), z: q(p.z) });
      return;
    }
    this.state = 'over';
    this.bearLeft = this.kingLeft = this.robotLeft = 0;
    this.elf.group.visible = true;
    this.elf.setPose('dead');
    const run = { score: this.score, wave: this.wave };
    const isBest = recordRun(run);
    this.hud.showGameOver(this.wave, this.score, isBest);
    this.showHighlights(this.runTotals(), 'The whole run');
    this.hud.setBest(loadBest() ?? run);
    this.player.deactivate();
  }

  private resize(): void {
    if (this.headless) return; // the canvas belongs to the familiar's view
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }
}
