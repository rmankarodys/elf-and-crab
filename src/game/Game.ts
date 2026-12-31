import { sawTale, taleSeen } from './tale';
import { showEnd, showTale } from '../ui/tale';
import { comfort, endPages, type Culprit, type Deed } from './deeds';
import { REAP_MANA } from './uniques';
import { SHADE, Shade } from './shade';
import { Hung } from './parts/hung';
import { Reacts } from './parts/reacts';
import { starterClothes } from './starters';
import { sendAgain } from '../util/redraw';
import { ico } from '../icons';
import { HeroPortrait } from '../ui/heroPortrait';
import { QuestPanel } from '../ui/questpanel';
import { MapView } from '../ui/mapview';
import { arrowTurn, trackedQuest } from './questLog';
import { AIL, WEAK_AT } from '../player/alive';
import { Gear } from './parts/gear';
import { Magic } from './parts/magic';
import { Quests } from './parts/quests';
import { Skills } from './parts/skills';
import { DOOR_FADE, DOOR_TOTAL, PLAYER_RADIUS, type Volley, ONE_ARROW, AIM_ASSIST_ANGLE, TOUCH_AIM_ASSIST_ANGLE, AIM_ASSIST_RANGE, WATER_BLUE, jadeRing, JADE } from './parts/shared';
import { FALL_TIME, fallen, inRavine, keepOn, offEdge, type Bridge } from '../world/bridge';
import { climbing, DROP_IN, hopOn, onBack, ROPE_REACH, ROPE_TIME, ropeSpot } from '../world/rope';
import { CLIMBS } from '../player/climb';
import { storeyAt, standAt } from '../world/hills';
import * as THREE from 'three';
import { Dungeon } from '../world/dungeon';
import { generateLevel, mapTint, type Level } from '../world/levelgen';
import { inRiver, wading } from '../world/river';
import { Ahead } from '../world/ahead';
import { ANNEX_NAMES, hasChest, inSight, type AnnexKind } from '../world/annexes';
import { Race } from '../quests/flood';
import { FIRE_HEAL, FIRE_REACH, OUTPOST_CALLS, OUTPOST_ICONS, OUTPOST_NAMES, offShore, onStair } from '../world/outposts';
import { ROOMS, runLabel, type RunPhase } from '../world/rooms';
import { TelegraphRings } from './telegraph';
import { CameraPush } from './cameraPush';
import { HEAVY_HIT, HEAVY_HOLD } from './reactions';
import { Player, type Arena, type InputMode } from '../player/controls';
import { TouchControls } from '../ui/touch';
import type { Elf } from '../player/elf';
import type { FamiliarBody } from '../player/beasts';
import { Enemies, SIDE_BOSSES, type Enemy, type EnemyKind, type Strike } from './enemies';
import { Arrows } from './arrows';
import { Adrenaline, RUSH } from './adrenaline';
import { Lessons, lessonText, loadLessons, saveLessons, type Moment } from './lessons';
import { Gamepads } from '../player/gamepad';
import { Coach } from '../ui/coach';
import { Globs, PROJECTILES, PROJECTILE_KINDS, type GlobImpact } from './globs';
import { Effects } from './effects';
import { Companion, type Minder } from './companion';
import { FamiliarBadge } from './famBadge';
import { type FamiliarMode, CARD_IDS, FAMILIAR_MODES, Growth, HELP, LITTLE_STEP } from './famlife';
import { ELEMENTAL_ATTACKS, HEALING, HERO, MONSTER_SHOTS, POISON, VICTORY_SCORE_PER_HP } from './balance';
import { BUBBLE_HITS, TONGUE_BOSS_FLINCH, WARD, FAMILIARS, FAMILIAR_KINDS, HOWL_BOSS_FLINCH, HOWL_RAPID_SECONDS, JET, POUNCE_DAMAGE, inJet, SPELLS, SPELL_IDS, SPRING_SLOW, type FamiliarKind, type SpellId } from './familiars';
import { SpringPools, ZONE_FIRE, ZONE_LIGHT, ZONE_POISON, ZONE_SPRING, ZONE_WEB, type ZoneTuple } from './zones';
import { Monster, WEB } from './monsters';
import { RESOURCES, Resources, SLOT_COUNT, artifactKeys, keyLabel, showPadKeys } from './abilities';
import { DIFFICULTIES, difficulty, scaledDamage, setFoeLevel, toughened } from './difficulty';
import { DamageNumbers, NUMBER_CODES, RESISTED } from './numbers';
import { AutoQuality } from '../ui/quality';
import { SpeedMeter } from '../ui/speed';
import { reachRoom, recordWin } from './progress';
import { Saving } from './parts/saving';
import { SEAL_RIDDLES, riddleFor, type Riddle } from './riddles';
import { ENEMY_KIND_LIST } from './enemyKinds';
import type { FamiliarCommand } from '../net/protocol';
import { pickAimTarget, walkMap, outOfReach } from './combat';
import { fireAmbience } from './ambience';
import { Hud } from '../ui/hud';
import { Minimap } from '../ui/minimap';
import { InventoryPanel } from '../ui/inventory';
import { Sfx } from './audio';
import { HeroStage } from '../ui/heroStage';
import { loadBest, recordRun } from './highscore';
import { ActivePowers, POWER_UPS, pickPowerUp, randomSpawnPoint, spreadDirections, type PowerUpType } from './powerups';
import { Pickups, partOf, scrollSpell, type Collected } from './pickups';
import { resist, resistText } from './resists';
import { BOAR } from './beasts';
import { Charge, ELEMENT_COLOR, HEAVY_BLOW, SPELL_KEYS, LETTERS, MAX_SPELL_LEVEL, SPELLBOOK, Spellbook, isEnchant, wetFactor, type DamageType, type Letter, type BookLevel, type SpellKey, BOOK_LETTERS, bookLevel, rollSpell } from './spells';
import { SpellFx } from './spellfx';
import { SpellPanel } from '../ui/spellpanel';
import { PARTS } from './spoils';
import { chestLoot, rollLoot, spellFind, tierOf, type Drop } from './loot';
import { Inventory } from './inventory';
import { FISTS, HEROES, RACES, HERO_CLASSES, PREFERRED_BONUS, WEAPON_ATTACKS, inSwing, loadHero, type Attack, type HeroClass } from './heroes';
import { Pack } from './pack';
import { Turrets } from './turrets';
import { Ally } from './ally';
import { Leveling, MAX_LEVEL, XP_AT_ROOM, levelProgress, respecCost } from './progression';
import { CARRIES, Cooldowns, KITS, SKILLS, SKILL_VALUES, fromTheFront, type SkillId } from './skills';
import { SkillPanel, type SkillView } from '../ui/skillpanel';
import { SkillPick, type SkillChoice } from '../ui/skillpick';
import { onSettings, silent, toggleSilence } from './settings';
import { SILENCE, TITLE, MUSIC_ZONES, ZonePicker, type MusicZone } from './songs';
import { FOX_STATES, KNIGHT, KNIGHT_STATES, KnightQuest, type KnightPlan } from './quests';
import { KnightSite } from './knight';
import { COMBO, ComboTracker, METER, PING_KINDS, PINGS, PingLimiter, PowerMeter, SAVE_HEALTH, ULT, ULTIMATES, emptyStats, highlightTitle, type FamiliarStats, type PingKind } from './teamplay';
import { PingMarkers, TidalWave } from './teamfx';
import { GEAR_LEVELS, beats, HERO_SLOTS, POTIONS, RARITY_INFO, WEAPON_TYPES, gearLevel, makeItem, makePotion, type BagEntry, type WeaponType } from './items';
import { afterFirstHit, ENCHANT_FIRE, LOOK_FIREBALL, LOOK_RIVET, type ArrowHit } from './arrows';
import type { HeroLink } from '../net/client';
import { POWER_CODES, q, type GameEvent, type Snapshot, WORDS } from '../net/snapshot';

/** How much of the hero's speed the river takes where it's deepest. */
const WADE_SLOW = 0.4;
const STEP = 1 / 60; // fixed simulation step
/** How often the run is saved on the way (s). */
const ROAD_SAVE = 60;
const MAX_FRAME = 0.1; // clamp long frames (tab switches) so physics doesn't explode
const FIRE_INTERVAL = 0.36;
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
const TONGUE_PINK = new THREE.Color(0xff7aa8);


const HEAL_GREEN = 0x7dff8a;
/** Knockback dies down at 9/s: thrown at this many times the distance, the hero lands there. */
const PULL = 9;

type State = 'ready' | 'playing' | 'over' | 'won';
const CARD_SKIP_AFTER = 1.1; // a click / tap / key skips the card after this long

/** What each kind of bolt does to whoever it hits. */
function shotDamage(kind: GlobImpact['kind']): number {
  return kind === 'acid' ? MONSTER_SHOTS.acid.damage : kind === 'gust' || kind === 'water' || kind === 'fire' ? ELEMENTAL_ATTACKS[kind].damage : MONSTER_SHOTS[kind];
}

/** A foe the familiar hit goes for it this long (s), and then not again for a while. */
const FAM_GRUDGE = { seconds: 1.5, rest: 4 };

/** How near the false wall in the throne room the hero can push it (m). */
const FALSE_WALL_REACH = 2.6;
/** A riddle as the tablet gets it. */
function riddleWire(r: Riddle): { a: number; op: string; b: number; c: number[]; lk?: string[]; fc?: string[] } {
  return { a: r.a, op: r.op, b: r.b, c: r.choices, ...(r.look ? { lk: r.look } : {}), ...(r.faces ? { fc: r.faces } : {}) };
}

export class Game {
  readonly quests = new Quests(this);
  readonly skills = new Skills(this);
  readonly gear = new Gear(this);
  readonly magic = new Magic(this);
  readonly hung = new Hung(this);
  readonly reacts = new Reacts(this);
  readonly saving = new Saving(this);
  private readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 300);
  private readonly timer = new THREE.Timer();
  dungeon: Dungeon;
  readonly arena: Arena;
  private readonly shadowSize: number;
  private readonly telegraph = new TelegraphRings();
  room = 0;
  /** This run's current level (regenerated, with a new seed, every time you enter one). */
  level!: Level;
  /** The guardian's health bar has been announced. */
  private readonly bossesSeen = new Set<number>();
  phase: RunPhase = 'fight';
  doorT = 0;
  private doorSwitched = false;
  /** A click / tap / key since the room card came up. */
  private cardSkip = false;
  /** Walking straight on from an outpost: a moment's dark, no intro card. */
  private onward = false;
  /** The next level, built while the party rests in the outpost. */
  private ahead: Ahead | null = null;
  private warmed = false;
  playTime = 0;
  readonly player: Player;
  readonly elf: Elf;
  readonly companion: Companion;
  private readonly famBadge = new FamiliarBadge();
  readonly growth = new Growth();
  /** Foes the familiar has just hit: they go for it a moment (s), then not again for a while. */
  private readonly famGrudges = new Map<Enemy, number>();
  readonly enemies: Enemies;
  readonly arrows = new Arrows();
  readonly globs = new Globs();
  readonly pickups = new Pickups();
  readonly powers = new ActivePowers();
  private readonly shieldBubble: THREE.Mesh;
  private nextPickup = 0;
  private readonly springPools = new SpringPools();
  /** Live Soothing Spring pools; `healed` = it already gave the elf their heart. */
  /** Ground zones; the elf's traps and arrow rain carry their damage (and root time, tick timer). */
  zones: { id: number; kind: number; x: number; z: number; r: number; t: number; healed: boolean; by?: Culprit | null; heal?: number; dmg?: number; root?: number; tick?: number }[] = [];
  /** Burn damage owed from standing in fire (dealt in small ticks). */
  private burn = 0;
  private burnTick = 0;
  /** Poisoned (a snake's bite): seconds left, and how much it hurts. */
  private poisoned = 0;
  private poisonDps = 0;
  private poisonBy: Culprit | null = null;
  /** When thorns last pricked the hero. */
  private prickedAt = -9;
  nextZoneId = 1;
  readonly effects = new Effects();
  readonly hud: Hud;
  readonly minimap: Minimap;
  readonly bagPanel: InventoryPanel;
  /** Seconds until the "bag is full" note may show again. */
  private bagFullNote = 0;
  /** Landmarks named so far in this level. */
  readonly landmarksSeen = new Set<string>();
  /** The hero being played, and its timed skills: Shield Wall, Rage (seconds left). */
  heroClass: HeroClass = loadHero();
  /** The Wildkeeper's wolf. */
  /** The Wildkeeper's animals, and seconds left as a werebear. */
  readonly pack = new Pack();
  bearLeft = 0;
  /** Sarcophagi burst open in this level (prop indices), and alarms already announced. */
  ambushed: number[] = [];
  private alarmsShown = 0;
  private retreatsShown = 0;
  readonly touch: TouchControls | null = null;
  readonly mode: InputMode;
  readonly sfx = new Sfx();
  readonly aim = new THREE.Vector3();
  readonly net: HeroLink | null;
  /** Simulate only (no drawing): the practice room's hidden hero game. */
  readonly headless: boolean;
  /** The practice room: no monsters, power-ups keep coming, the elf just stands there. */
  readonly practice: boolean;
  events: GameEvent[] = [];
  steps = 0;
  private readonly cameraRight = new THREE.Vector3();
  private accumulator = 0;
  time = 0;
  state: State = 'ready';
  /** The hero picker's 3D stage (made when the menu is first shown). */
  private stage: HeroStage | null = null;
  health: number = HERO.maxHp;
  score = 0;
  wave = 0;
  fireCooldown = 0;
  invulnerable = 0;
  /** Seconds since the elf last took a hit (resting heals). */
  private sinceHurt = 0;
  private readonly zonePicker = new ZonePicker();
  private musicZone: MusicZone = 'normal';
  /** Jade Ward: seconds left on the healing circle around the elf (and its mesh). */
  private ward = 0;
  private readonly wardRing: THREE.Group;
  /** Floating damage numbers; how hard this frame's blows push the camera (0 … 1). */
  readonly numbers = new DamageNumbers();
  private quality!: AutoQuality;
  private speed: SpeedMeter | null = null;
  shake = 0;
  private readonly push = new CameraPush();
  private readonly shakeOffset = new THREE.Vector3();
  /** Rune Seal on the exit door (familiar's riddles), and how many are solved. */
  riddle: Riddle | null = null;
  private sealSolved = 0;
  /** Wrong answers so far on this seal (the familiar's view uses it to say the riddle changed). */
  private sealMisses = 0;
  /** The guardian is down and runes seal the door, waiting for the familiar to come to it. */
  sealPending = false;
  /** The last boss is down: the run ends when the hero walks through the gate home (once they've stood clear of it). */
  private victoryPending = false;
  /** Who was helped in this run (deeds.ts). */
  deeds = new Set<Deed>();
  /** Who last hurt the hero. */
  private lastBlow: Culprit | null = null;
  private readonly shade = new Shade();
  private gateReady = false;
  readonly cooldowns = new Cooldowns();
  /** After a mastered roll the next shot comes sooner. */
  quickShot = false;
  /** Seconds left as the Mountain King, and its level. */
  kingLeft = 0;
  kingRank = 0;
  /** The Mechanic's turrets; seconds left in the Steam Robot, and its health. */
  readonly turrets = new Turrets();
  robotLeft = 0;
  /** What the gnomes' extra gold comes to beyond whole coins. */
  private spareGold = 0;
  /** Bosses whose second phase has been announced. */
  private readonly enragedShown = new Set<number>();
  /** The party's level and the hero's skills (this run). */
  readonly leveling = new Leveling();
  readonly skillPanel: SkillPanel;
  /** The run's first skill, picked over the skill bar while the game goes on. */
  private readonly skillPick: SkillPick;
  private readonly coach: Coach;
  private pads: Gamepads | null = null;
  /** What a new player is taught while playing (null: nobody to teach). */
  lessons: Lessons | null = null;
  readonly adrenaline = new Adrenaline();
  /** How much stronger the blow being struck is for it. */
  private rushed = 1;
  readonly spellPanel: SpellPanel;
  /** The quests (J), their tracker, and the one the player chose to track. */
  readonly questPanel: QuestPanel;
  readonly mapView: MapView;
  tracking: string | null = null;
  private readonly portrait = new HeroPortrait();
  /** Extra health for the rest of the run, and speed for the rest of the level, that quests gave. */
  hardy = 0;
  /** Going through a doorway: `t` s so far, and where it leads. */
  crossing: { t: number; to: { x: number; z: number }; yaw: number; into: AnnexKind | null; of: AnnexKind; moved: boolean } | null = null;
  /** Q02 The Knight Who Would Not Rest: places, state, the tomb, the rune stones (enemies), the familiar's
   * riddle at a stone, a stone broken this step, and the Necromancer fight's payoff (begun, Aldric raised). */
  knight: {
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
  /** Interact (F, or holding the prompt) is held down. */
  interactHeld = false;
  /** Team play (teamplay.ts): the familiar's power meter, combos, pings, and what it did (this level, this run). */
  readonly meter = new PowerMeter();
  /** The familiar whose tablet lost the connection. */
  private away: { kind: FamiliarKind; mode: FamiliarMode } | null = null;
  private readonly combos = new ComboTracker();
  private readonly pingLimit = new PingLimiter();
  private readonly pings = new PingMarkers();
  famStats: FamiliarStats = emptyStats();
  runStats: FamiliarStats = emptyStats();
  /** The shield up now came from the familiar (a block counts as its save). */
  private shieldByFam = false;
  /** This Jade Ward has already counted as a save. */
  private wardSaved = false;
  /** The familiar's ultimate while it lasts: which, seconds left, the next pulse, and its pieces. */
  private ult: { kind: FamiliarKind; left: number; tick: number; wolves: Ally[]; wave: TidalWave | null; waveHit: Set<number> } | null = null;
  /** The merchant told you about the captives (before the orc fort, this run). */
  campHooked = false;
  /** The merchant's word over the wares, this visit. */
  shopNote = '';
  /** The hero the skill points were spent for. */
  private skilledHero: HeroClass | null = null;
  /** The first skill is offered once, as the run's first level opens. */
  offerSkill = false;
  /** Spells learned this run from scrolls and books. */
  readonly spellbook = new Spellbook();
  /** The big spell being charged. */
  charging: Charge | null = null;
  readonly magicFx = new SpellFx();
  /** Gear, the 16-slot bag and the gold purse (shared by the elf and the familiar). */
  readonly inv = new Inventory();
  /** Stats from what the elf and the familiar wear (recomputed when the gear changes). */
  heroGear = this.inv.heroStats();
  famGear = this.inv.familiarStats();
  gearVersion = -1;
  /** Chests opened in this level (bit i: chest i). */
  chestsOpened = 0;
  /** The elf's mana and stamina. */
  readonly resources = new Resources();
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
    this.speed = new SpeedMeter(root);
    this.level = this.makeLevel(0);
    this.dungeon = new Dungeon(this.scene, ROOMS[0], this.level, this.shadowSize);
    this.arena = { wallHeight: this.dungeon.cameraWall, obstacles: this.dungeon.obstacles, bodies: (p) => this.enemies.bodies(p), logs: this.dungeon.logs, water: (x, z) => inRiver(this.level.river, x, z), drop: (_x, z) => inRavine(this.level.outpost?.bridge, z), narrow: (x, z) => onStair(this.level.outpost, x, z) };
    this.enemies = new Enemies();
    this.enemies.logs = this.dungeon.logs;
    this.enemies.onBreak = (log) => {
      if (!this.dungeon.breakLog(log)) return;
      this.logsBroken |= 1 << this.level.logs!.indexOf(log);
      this.effects.burst(log.x, 0.5, log.z, new THREE.Color(0xb98a55), 30, 6, 0.18);
      this.sfx.slam();
    };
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
    this.scene.add(elf.group, this.springPools.group, this.enemies.group, this.pack.group, this.turrets.group, this.arrows.group, this.globs.group, this.pickups.group, this.shieldBubble, this.effects.mesh, this.effects.rings, this.telegraph.group, this.magicFx.group, this.shade.group);

    this.player = new Player(
      this.camera,
      this.headless ? document.createElement('canvas') : renderer.domElement, // headless: no mouse capture
      elf,
      this.arena,
      mode,
    );
    this.player.canClimb = () => this.bearLeft <= 0 && this.kingLeft <= 0 && this.robotLeft <= 0;
    this.player.canScale = () => RACES[HEROES[this.heroClass].race].cliffs;
    // Every jump costs a charge of stamina, and so does a climb.
    this.player.payJump = (ledge) => {
      if (this.gear?.rules.has('light') || this.resources.spendStamina(1)) return true;
      if (ledge && this.tiredHint === 0) {
        this.tiredHint = 2.5;
        this.hud.toast(`${ico('items/stamina')} Not enough stamina to jump`, 0x9a9a9a);
      }
      return false;
    };

    const tale = (then: () => void) => {
      this.sfx.tell(true);
      showTale(root, this.hud.hero, () => (this.sfx.tell(false), then()));
    };

    this.hud = new Hud(
      root,
      HERO.maxHp,
      mode,
      {
        play: () => {
          this.sfx.unlock();
          const go = () => {
            if (this.state !== 'playing') this.newGame(this.hud.startRoom);
            this.banner(`${ROOMS[this.room].name}`);
            this.player.activate();
          };
          // (Someone new hears first what it's all about.)
          if (this.state === 'playing' || this.hud.startRoom > 0 || taleSeen()) return go();
          tale(() => (sawTale(), go()));
        },
        tale: () => tale(() => this.hud.menu.show('home')),
        load: (save) => {
          this.sfx.unlock();
          this.saving.load(save);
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
        mute: () => {
          this.sfx.unlock();
          toggleSilence();
        },
        setting: (c) => {
          this.sfx.unlock();
          if (c === 'sound') this.sfx.coin();
        },
      },
      () => this.pressStart(),
    );
    onSettings(() => this.hud.setMuted(silent()));
    this.minimap = new Minimap(root);
    this.bagPanel = new InventoryPanel(root, 'hero');
    this.bagPanel.onAction = (req) => this.gear.applyInv(req, false);
    this.bagPanel.onClose = () => this.gear.closeBag();
    this.bagPanel.onContinue = () => this.gear.leaveShop();
    this.hud.actionBar.onBag = () => this.gear.toggleBag();
    this.skillPanel = new SkillPanel(root);
    this.skillPick = new SkillPick(root, mode === 'touch');
    this.coach = new Coach(root);
    this.skillPick.onPick = (slot) => this.learnSlot(slot);
    this.skillPanel.onLearn = (id) => this.learnSkill(id);
    this.skillPanel.onRespec = () => this.respecSkills();
    this.skillPanel.onClose = () => this.closeSkills();
    this.spellPanel = new SpellPanel(root);
    this.questPanel = new QuestPanel(root, root.querySelector<HTMLElement>('.hud .left')!);
    this.mapView = new MapView(root, () => this.gear.closeMap());
    this.questPanel.onClose = () => this.closeQuests();
    this.questPanel.onTrack = (id) => {
      this.tracking = id;
      this.showQuests();
    };
    this.hud.actionBar.onQuests = () => this.toggleQuests();
    this.spellPanel.onPick = (k) => this.magic.pickSpell(k);
    this.spellPanel.onToggle = (k) => this.magic.toggleActiveSpell(k);
    this.spellPanel.onSwap = (out, k) => this.magic.swapSpell(out, k);
    this.spellPanel.onClose = () => this.magic.closeSpells();
    this.hud.actionBar.onSpells = () => this.magic.toggleSpells();
    this.hud.actionBar.onPotion = (kind) => {
      if (this.state === 'playing') this.gear.quickPotion(kind);
    };
    this.hud.actionBar.onSpell = (k) => this.magic.tapSpell(k);
    this.spellPanel.onInscribe = (id, k) => this.gear.inscribe(id, k);
    this.spellPanel.onWake = (k) => {
      if (!this.spellbook.toggleAwake(k)) {
        this.hud.toast('It’s among your ready spells already', 0xc79bff);
        return;
      }
      this.sfx.coin();
      this.gear.checkMagic();
    };
    this.hud.castBar.onLetter = (l) => this.magic.typeLetter(l);
    this.hud.castBar.onCast = () => this.magic.cast();
    this.hud.actionBar.onTree = () => this.toggleSkills();
    this.hud.actionBar.onPromptHold = (down) => (this.interactHeld = down);
    addEventListener('keyup', (e) => {
      if (e.code === 'KeyF') this.interactHeld = false;
    });
    addEventListener('blur', () => (this.interactHeld = false));
    this.minimap.setLevel(this.level.map, mapTint(this.level));
    if (mode === 'touch') this.touch = new TouchControls(root, this.player);
    if (!this.headless)
      this.pads = new Gamepads({
        playing: () => this.state === 'playing' && this.player.isActive && !this.panelOpen,
        slots: () => this.hud.actionBar.keys,
        ready: () => this.phase === 'ready' || this.phase === 'transition',
        move: (x, y) => this.player.setMove(x, y),
        turn: (dx, dy) => this.player.padLook(dx, dy),
        shoot: (down) => this.player.setTouchTrigger(down),
        cast: () => this.magic.cast(),
        pause: () => this.player.deactivate(),
        lost: () => {
          if (this.state === 'playing' && !this.panelOpen) this.player.deactivate();
        },
        resume: () => {
          if (this.state === 'playing' && !this.panelOpen) this.player.activate();
        },
        used: (on) => {
          this.player.setPad(on);
          showPadKeys(on ? this.hud.actionBar.keys : null);
          this.hud.showKeys(on);
        },
      });
    this.player.onActiveChange = (active) => {
      if (!active && !this.charging) this.magic.clearLetters(); // (a charge waits while the game does)
      if (!active && this.panelOpen) return; // the bag, the tree or the merchant took the mouse
      this.hud.setPaused(!active, this.state === 'playing');
      this.touch?.setVisible(active);
    };
    // Phones: pause when the app goes to the background (mouse mode loses pointer lock anyway).
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.player.deactivate();
    });
    this.player.onCast = () => this.magic.cast();
    this.player.onQuickSkill = () => this.useSlot(0);
    this.hud.actionBar.onLearn = (slot) => this.learnSlot(slot);
    this.hud.actionBar.onUse = (slot) => this.useSlot(slot);
    elf.onStep = (strength) => (this.player.wade < 1 ? this.sfx.wade(strength) : this.sfx.footstep(strength));
    this.arrows.openAir = (x, z) => inRiver(this.level.river, x, z) || offShore(this.level.outpost, x, z);
    familiars.crab.onStep = (strength) => this.sfx.scuttle(strength);
    familiars.capybara.onStep = (strength) => this.sfx.footstep(strength * 0.4);
    familiars.goldfish.onStep = (strength) => this.sfx.scuttle(strength * 0.5);
    familiars.iguana.onStep = (strength) => this.sfx.footstep(strength * 0.35);
    familiars.wolf.onStep = (strength) => this.sfx.scuttle(strength * 0.6);
    addEventListener('keydown', (e) => {
      if (this.hud.menu.open && ['KeyM', 'KeyI', 'KeyJ', 'KeyT', 'KeyR'].includes(e.code)) return; // (nothing opens behind the pause card)
      if (this.mapView.isOpen) {
        if ((e.code === 'KeyF' || e.code === 'Escape') && !e.repeat) this.gear.closeMap(e.code === 'KeyF');
        return;
      }
      if (e.code === 'KeyM' && !e.repeat && !this.hud.actionBar.rebinding) this.minimap.toggle();
      else if (e.code === 'KeyU' && !e.repeat && !this.hud.actionBar.rebinding) toggleSilence();
      else if (e.code === 'KeyI' && !e.repeat && !this.hud.actionBar.rebinding) this.gear.toggleBag();
      else if (import.meta.env.DEV && e.code === 'Digit0' && !e.repeat && new URLSearchParams(location.search).has('hung')) this.hung.hop();
      else if (e.code === 'KeyJ' && !e.repeat && !this.hud.actionBar.rebinding) this.toggleQuests();
      else if (e.code === 'KeyT' && !e.repeat && !this.hud.actionBar.rebinding) this.toggleSkills();
      else if (e.code === 'KeyR' && !e.repeat && !e.metaKey && !e.ctrlKey && !this.hud.actionBar.rebinding) this.magic.toggleSpells();
      else if (LETTERS.some((l) => e.code === `Key${l}`) && !this.hud.actionBar.rebinding) {
        if (!e.repeat && !e.metaKey && !e.ctrlKey) this.magic.typeLetter(e.code.slice(3) as Letter);
      } else if (e.code === 'KeyF' && this.phase === 'shop') {
        if (!e.repeat) this.gear.leaveShop();
      } else if (e.code === 'KeyF' && this.spellPanel.isOpen) {
        if (!e.repeat) this.magic.closeSpells();
      } else if (e.code === 'KeyF' && !this.hud.actionBar.rebinding) this.interactHeld = true;
      else if (e.code === 'Escape' && this.spellPanel.isOpen) this.magic.closeSpells();
      else if (e.code === 'Escape' && this.skillPanel.isOpen) this.closeSkills();
      else if (e.code === 'Escape' && this.questPanel.isOpen) this.closeQuests();
      else if (e.code === 'Escape' && this.phase === 'shop') this.gear.leaveShop();
      else if (e.code === 'Escape' && this.bagPanel.isOpen) this.gear.closeBag();
      else if (e.code === 'Escape' && document.pointerLockElement && !this.hud.actionBar.rebinding) this.player.deactivate(); // (in full screen the browser leaves Esc, and so the pause, to the game)
      else if ((e.code === 'KeyQ' || e.code === 'KeyE') && !e.repeat && this.state === 'playing') this.gear.quickPotion(e.code === 'KeyQ' ? 'health' : 'mana');
      else if ((e.code === 'Enter' || e.code === 'NumpadEnter') && this.phase === 'ready') this.pressStart();
      else {
        this.cardSkip = true;
        const slot = this.hud.actionBar.rebinding || e.repeat ? -1 : this.hud.actionBar.slotFor(e.code);
        // (Until the first skill is picked, its key alone picks it.)
        if (slot >= 0 && (e.shiftKey || (this.offerSkill && this.leveling.canLearn(this.heroClass) && this.player.isActive && !this.panelOpen))) this.learnSlot(slot);
        else if (slot >= 0) this.useSlot(slot);
        else if (!e.repeat && !this.hud.actionBar.rebinding) {
          const k = this.spellbook.touchable[artifactKeys(this.hud.actionBar.keys).indexOf(e.code)];
          if (k) this.magic.touchArtifact(k);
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
    // The title's music: browsers allow no sound before the first click or key.
    if (!this.headless) for (const e of ['pointerdown', 'keydown'] as const) addEventListener(e, () => this.sfx.unlock(), { once: true });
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
    this.adrenaline.reset();
    this.lessons?.again();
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
    this.shade.reset();
    this.enemies.cull(e, 50);
    this.hud.bossBar.set(null);
    this.zones = [];
    this.poisoned = 0;
    this.burn = 0;
    this.springPools.sync([], 0, 0);
    this.events = [];
  }

  /** Starts a run in room `start` (0: the Woodland; later rooms once reached), laid out as `seed` has it (a save's). */
  newGame(start = 0, seed: number | null = null): void {
    const asked = new URLSearchParams(import.meta.env.DEV ? location.search : '');
    const trial = Number(asked.get('camp') || asked.get('hung')); // (/?camp=2: the one after level 2)
    const room = Math.max(0, Math.min(ROOMS.length - 1, trial ? trial - 1 : start));
    this.campHooked = false; // the merchant hasn't told this run's party anything yet
    this.meter.reset();
    this.famStats = emptyStats();
    this.runStats = emptyStats();
    this.shieldByFam = false;
    this.lessons = this.headless || this.practice ? null : new Lessons(loadLessons(), saveLessons);
    this.wanted = seed;
    this.loadRoom(room); // a freshly generated level every run
    this.wanted = null;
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
    // Every run starts with the hero's own kind of weapon in hand, and simple clothes on.
    const plain = GEAR_LEVELS[Math.max(0, room - 1)][1]; // (from a later level on: plain things from the one before)
    this.inv.gear.weapon = makeItem(Math.random, 'common', room && !this.practice ? plain : 1, 'weapon', HEROES[this.hud.hero].preferred);
    if (room && !this.practice) for (const slot of HERO_SLOTS) if (slot !== 'weapon') this.inv.gear[slot] = makeItem(Math.random, 'common', plain, slot === 'ring2' ? 'ring' : slot);
    if (!room || this.practice) for (const it of starterClothes(this.hud.hero)) this.inv.gear[it.slot as 'armor'] = it;
    this.inv.version++;
    this.setHero(this.hud.hero);
    this.spellbook.reset(this.heroClass);
    this.gear.wornKey = '';
    // For trying things out (development only): /?spells starts with every spell, /?spells=5 at that level.
    const trying = import.meta.env.DEV ? new URLSearchParams(location.search).get('spells') : null;
    if (trying !== null) this.spellbook.learnAll(Math.max(1, Math.min(MAX_SPELL_LEVEL, Number(trying) || 1)));
    // /?artifacts: every spell known (as many active as usual), and a bag of things to put them in.
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('artifacts')) {
      this.spellbook.learnAll(3, false);
      for (const slot of ['ring', 'ring', 'amulet', 'gloves', 'boots', 'helmet', 'armor', 'cape'] as const) this.inv.add(makeItem(Math.random, 'rare', 9, slot));
      this.inv.add(makeItem(Math.random, 'common', 1, 'cape')); // (cloth: holds none)
      this.inv.addGold(1000);
    }
    if (trying !== null) this.learnForTrying(Number(trying) || 1);
    this.magic.shelf.length = 0;
    this.showBooks();
    this.magic.offer = null;
    this.magic.enchants.clear();
    this.magic.enchantsChanged();
    this.spellPanel.close();
    this.skillPanel.close();
    this.questPanel.close();
    this.mapView.close();
    this.ward = 0;
    this.riddle = null;
    this.sealPending = false;
    this.victoryPending = false;
    this.deeds.clear();
    this.lastBlow = null;
    this.elf.setPose('none');
    this.score = 0;
    this.hardy = 0;
    this.wave = 0;
    // Open on the Woodland's intro card.
    this.phase = 'transition';
    this.doorT = DOOR_FADE;
    this.doorSwitched = true;
    this.cardSkip = false;
    this.onward = false;
    this.hud.fade.set(true, room);
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('camp')) this.skipToGate();
    if (import.meta.env.DEV && new URLSearchParams(location.search).has('hung')) this.hung.hop();
    if (import.meta.env.DEV) this.quests.skipToQuest(new URLSearchParams(location.search).get('quest'));
    if (import.meta.env.DEV) for (const kind of Object.keys(ANNEX_NAMES) as AnnexKind[]) if (new URLSearchParams(location.search).has(kind)) this.quests.skipToPlace(kind);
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
    this.dungeon.showPassage();
    this.player.spawn(e.x, e.z + 9, 0);
    this.pack.arrive(this.player.position);
    this.doorT = DOOR_TOTAL;
    this.wave = 1;
    this.health = 40;
  }

  /** The test run (tour.ts, development only): which layout, and how much faster the hero walks. */
  private readonly trying: { seed: number; pace: number } | null = null;

  /** The next level made has this seed (null: any). */
  private wanted: number | null = null;
  /** The test run: nothing is saved. */
  get testing(): boolean {
    return !!this.trying || (import.meta.env.DEV && new URLSearchParams(location.search).has('hung'));
  }

  /** A new level `index` with a fresh seed (the practice room: one plain hall). */
  private makeLevel(index: number): Level {
    const theme = this.practice ? { ...ROOMS[index], layout: 'practice' as const } : ROOMS[index];
    return generateLevel(theme, this.trying?.seed ?? this.wanted ?? (Math.random() * 2 ** 32) >>> 0);
  }

  /** Swaps in level `index`: generates and builds it, points everything at its walls and obstacles, places its packs. */
  loadRoom(index: number): void {
    this.dungeon.dispose(this.scene);
    this.skills.endSkillEffects();
    this.room = index;
    if (this.ahead && index === this.aheadRoom && this.wanted === null) {
      this.level = this.ahead.level;
      this.dungeon = this.ahead.take(this.scene);
    } else {
      this.ahead?.drop(this.scene);
      this.level = this.makeLevel(index);
      this.dungeon = new Dungeon(this.scene, ROOMS[index], this.level, this.shadowSize);
    }
    this.ahead = null;
    if (!this.headless) sendAgain(this.renderer);
    this.arena.wallHeight = this.dungeon.cameraWall;
    this.camera.far = this.dungeon.viewFar;
    this.camera.updateProjectionMatrix();
    this.arena.obstacles = this.dungeon.obstacles;
    this.arena.logs = this.enemies.logs = this.dungeon.logs;
    this.logsBroken = 0;
    this.enemies.clear();
    setFoeLevel(index);
    this.enemies.spawnPacks(this.level.packs, this.dungeon.obstacles);
    this.bossesSeen.clear();
    this.chestsOpened = 0;
    this.landmarksSeen.clear();
    this.sealPending = false;
    this.gear.stock = this.gear.shop = null;
    this.inv.back = [];
    this.gear.highlighted = false;
    this.ambushed = [];
    this.hung.reset();
    this.reacts.reset();
    this.alarmsShown = 0;
    this.enemies.alarmRadius = ROOMS[index].alarm ?? 0;
    // Every guardian keeps to its own hall.
    const lair = this.level.halls.find((h) => h.kind === 'boss');
    this.enemies.hold = lair ? { x: lair.x, z: lair.z, r: lair.r, round: lair.shape === 'circle' } : null;
    this.enemies.retreats = this.retreatsShown = 0;
    this.enemies.alarms = 0;
    this.minimap?.setLevel(this.level.map, mapTint(this.level));
    this.crossing = null;
    this.fall = null;
    this.climb = null;
    this.onBridge = false;
    this.quests.showWhere();
    this.warmed = false;
    this.springPools.prepare();
    this.quests.setupQuests();
    this.saving.begin();
    this.nextLevelStats();
  }

  private aheadRoom = -1;
  /** The fallen trees something big has broken (bit i: the level's i-th). */
  logsBroken = 0;
  /** Seconds until he may say again that he's too tired to jump. */
  private tiredHint = 0;

  /** Through the gate and into the outpost: it shuts, whatever hunted the party stays outside, and the next level is made ready. */
  private reachOutpost(): void {
    const o = this.level.outpost!;
    this.dungeon.enterOutpost();
    this.enemies.clear();
    this.globs.clear();
    this.telegraph.sync([], 0);
    this.zones = [];
    this.poisoned = 0;
    this.gear.levelHighlights();
    // Nobody is left on the wrong side.
    const p = this.player.position;
    const lost = (at: { x: number; z: number }) => Math.hypot(at.x - o.x, at.z - o.z) > o.r;
    if (this.companion.kind && this.companion.present && lost(this.companion.position)) this.companion.appear(this.companion.kind, p.x + 1.6, p.z + 1.4);
    if (this.pack.standing.some((w) => lost(w))) this.pack.regroup(p);
    if (!this.trying) this.hud.setProgress(reachRoom(this.room + 1));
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
    this.updateBridge(dt);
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

  /** Seconds since the hero stepped off the bridge (null: they haven't). */
  private fall: number | null = null;
  private onBridge = false;

  /** The Great Bridge: whoever steps off it starts again by the chapel's fire, none the worse. It's broken near its far end: the way on is a rope over its side. */
  private updateBridge(dt: number): void {
    const o = this.level.outpost!;
    const { bridge } = o;
    if (!bridge) return;
    if (this.climb) {
      this.climbDown(dt, bridge);
      return;
    }
    const p = this.player.position;
    const c = this.companion;
    const back = { x: o.x, z: o.z + 6 };
    if (this.fall !== null) {
      this.fall += dt;
      this.player.sunk = fallen(this.fall);
      if (this.fall >= FALL_TIME + 0.1) {
        this.fall = null;
        this.arrows.clear();
        this.player.spawn(back.x, back.z, 0);
        this.pack.regroup(p);
        this.dungeon.update(this.time, 0, p);
        this.hud.fade.set(false);
        this.hud.toast('You fell off the bridge! Back at the Old Chapel, safe and sound', 0xbfd4ff);
      } else if (this.fall >= FALL_TIME - DOOR_FADE) this.hud.fade.set(true);
    } else if (!this.player.dashing && offEdge(bridge, p)) {
      this.fall = 0;
      this.skills.act('Plunge');
      this.sfx.whoosh();
    } else if (!this.onBridge && inRavine(bridge, p.z)) {
      this.onBridge = true;
      this.banner('🌉 The Great Bridge');
    }

    const kind = c.kind;
    if (kind && c.present) {
      const at = c.position;
      if (c.falling !== null) {
        if (c.falling >= FALL_TIME) {
          c.appear(kind, back.x + 1.6, back.z + 1.4);
          const text = `${FAMILIARS[kind].emoji} ${FAMILIARS[kind].name} fell off the bridge! Back at the Old Chapel`;
          this.hud.toast(text, FAMILIARS[kind].color);
          this.events.push({ e: 'toast', t: text, c: FAMILIARS[kind].color });
        }
      } else if (c.trots || !c.able) keepOn(bridge, at);
      else if (!c.aloft && offEdge(bridge, at)) {
        c.falling = 0;
        this.sfx.whoosh();
      }
    }

    if (this.fall === null && !this.dungeon.ropeShown && p.z < bridge.broken.z1 + 9) {
      this.dungeon.showRope();
      const text = 'The bridge has fallen in! A lantern burns a little way back';
      this.hud.toast(text, 0xffd9a0);
      this.events.push({ e: 'toast', t: text, c: 0xffd9a0 });
    }
  }

  /** On the way down the rope: for how long, and where the hero and the familiar were when he took hold. */
  private climb: { t: number; from: { x: number; z: number }; fam: { x: number; z: number } } | null = null;
  /** The next level starts with a fall from the rope's end. */
  private dropsIn = false;

  /** By the rope, free to take hold of it? */
  get atRope(): boolean {
    const bridge = this.dungeon.inOutpost && this.level.outpost?.bridge;
    if (!bridge || this.climb || this.fall !== null || this.player.dashing) return false;
    const at = ropeSpot(bridge);
    return Math.hypot(this.player.position.x - at.x, this.player.position.z - at.z) < ROPE_REACH;
  }

  /** Over the edge: the familiar jumps on his back, and down they go. */
  takeRope(): void {
    const p = this.player.position;
    const c = this.companion;
    // (One left far behind, or just falling, is by his side for the jump.)
    if (c.kind && (c.falling !== null || Math.hypot(c.position.x - p.x, c.position.z - p.z) > 12)) c.appear(c.kind, p.x + 1.6, p.z + 1.4);
    this.dungeon.showRope();
    this.climb = { t: 0, from: { x: p.x, z: p.z }, fam: { x: c.position.x, z: c.position.z } };
    this.sfx.whoosh();
  }

  private climbDown(dt: number, bridge: Bridge): void {
    const c = this.climb!;
    const was = climbing(bridge, c.from, c.t);
    c.t += dt;
    const now = climbing(bridge, c.from, c.t);
    this.player.rope = now;
    const fam = this.companion;
    if (fam.kind) fam.ride = hopOn(c.fam, onBack(now, FAMILIARS[fam.kind].radius), c.t);
    if (was.hold === 1 && now.hold < 1) this.sfx.whoosh(); // (he lets go)
    if (this.phase === 'cleared' && c.t >= ROPE_TIME - DOOR_FADE) {
      this.gear.levelHighlights();
      this.dropsIn = true;
      this.enterDoor();
    }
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
          this.magic.drench(s);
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
  showHighlights(stats: FamiliarStats, heading: string): void {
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

  private frame(timestamp: number): void {
    if (this.quality?.skips(timestamp)) return;
    this.timer.update(timestamp);
    const real = Math.min(this.timer.getDelta(), MAX_FRAME);
    this.accumulator += real;
    this.pads?.update(real);
    while (this.accumulator >= STEP) {
      this.update(STEP);
      this.accumulator -= STEP;
    }
    this.numbers.update(real);
    if (!this.headless) {
      (this.quality ??= new AutoQuality(this.renderer, 40, this.shadowSize <= 1024)).frame(real);
      this.speed?.frame(real, this.renderer, () => this.quality.state);
    }
    // Music: the room's while a run is on (for a boss, a fight, a quest or neither), the title's own there.
    if (this.state === 'playing') this.musicZone = this.zonePicker.step(real, this.musicMoment());
    else {
      this.zonePicker.reset();
      this.musicZone = 'normal';
    }
    this.sfx.music.play(this.state === 'playing' || this.state === 'won' ? this.room : this.state === 'ready' ? TITLE : SILENCE, this.musicZone);
    this.sfx.music.update();
    if (!this.headless && this.hud.menu.open && !this.hud.menu.overRun) this.drawMenu(real);
    else if (!this.headless) {
      // Walls and trees between the camera and the elf fade out.
      if (this.lookout) this.lookOver(this.lookout, real);
      else this.dungeon.fadeBetween(this.camera.position, this.player.position, real);
      for (const e of this.enemies.all) if (e instanceof Monster) e.visual.clearView?.(this.camera.position, this.player.position, real);
      // Big blows push the camera a little (only for this render).
      this.push.push(this.shake);
      this.shake = 0;
      this.push.step(real, this.shakeOffset);
      this.camera.position.add(this.shakeOffset);
      if (this.bagPanel.isOpen && this.bagPanel.picture) this.portrait.draw(this.renderer, this.elf.group, this.bagPanel.picture);
      if (this.lookout) standAt(this.lookout.x, this.lookout.z);
      else standAt(this.player.position.x, this.player.position.z, storeyAt(this.player.position.x, this.player.position.z) + this.player.gliding);
      this.renderer.render(this.scene, this.camera);
      this.camera.position.sub(this.shakeOffset);
    }
    this.onFrame?.();
  }

  /** Aimed with a thumb, which is much harder than with a mouse. */
  get byThumb(): boolean {
    return this.mode === 'touch' || this.player.byPad;
  }

  /** Looking out of a tower (parts/tower.ts): where it stands. */
  lookout: THREE.Vector3 | null = null;

  private readonly before = new THREE.Vector3();

  /** How high his eyes are up there, and how far (m) he leans to the side he looks to. */
  lookEye = 0;
  lookLean = 0;

  /** From inside the tower, at its window on whichever side he looks: what's round him is the tower as it stands there. */
  private lookOver(at: THREE.Vector3, dt: number): void {
    const { yaw, pitch } = this.player;
    const [x, z] = [-Math.sin(yaw), -Math.cos(yaw)];
    // (Into the corners as well: as far as the room goes, not in a circle.)
    const k = this.lookLean / Math.max(Math.abs(x), Math.abs(z));
    const down = Math.min(0.75, pitch - 0.35);
    const [cx, cz] = [at.x + x * k * 0.92, at.z + z * k * 0.92];
    this.camera.position.set(cx, this.lookEye, cz);
    this.camera.lookAt(cx + x * Math.cos(down), this.lookEye - Math.sin(down), cz + z * Math.cos(down));
    // (Only what's right before the window clears; the trees that had been, down there, grow back.)
    this.dungeon.fadeBetween(this.camera.position, this.before.set(at.x + x * 3, this.lookEye, at.z + z * 3), dt, at);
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
    if (menu.screen !== 'setup' || !this.stage.ready) return; // (the painting is shown)
    this.stage.choose(menu.hero);
    const { right, below } = menu.covered();
    this.stage.resize(innerWidth, innerHeight, right, below);
    this.stage.update(dt);
    this.stage.render(this.renderer);
  }

  private update(dt: number): void {
    this.time += dt;
    this.dungeon.heroUp = this.player.rope?.y ?? 0;
    this.dungeon.update(this.time, dt, this.lookout ?? this.player.position);
    this.updateAmbience(dt);
    // The bag and the skill tree pause a solo game; with a familiar along (or at the merchant) the game keeps going.
    const panel = this.panelOpen;
    const menu = panel && (this.phase === 'shop' || !!this.net?.familiarConnected);
    const running = this.state === 'playing' && (this.player.isActive || this.practice || menu);
    if (this.inv.version !== this.gearVersion) this.gear.refreshGear();
    this.steps++;
    if (this.net?.familiarConnected && this.steps % (running ? SNAPSHOT_EVERY : IDLE_SNAPSHOT_EVERY) === 0) {
      this.net.sendSnapshot(this.snapshot(running));
    }
    this.hud.actionBar.setVisible(running && !this.headless);
    this.hud.castBar.setPad(running && !panel && !this.headless, this.spellbook.active);
    this.gear.setBagButton(this.state === 'playing' && !this.headless && !this.practice);
    this.minimap.setVisible(running && !this.headless && !this.practice);
    this.teach(dt, running && !panel);
    this.skillPick.show(this.offerSkill && !this.lessons?.busy && running && !panel && !this.headless && !this.magic.letters && !this.magic.touched ? this.firstSkills() : null);
    if (running) this.updateMinimap(dt);
    if (!running) {
      // Paused / title / game over: keep the scene alive but frozen.
      this.player.update(0, false);
      this.elf.updatePose(dt); // the death fall / victory pose keeps playing
      return;
    }

    const blessed = this.gear.atShrine;
    this.resources.tick(dt, blessed);
    this.adrenaline.tick(dt);
    this.player.ail = (this.poisoned > 0 ? AIL.poisoned : 0) | (this.health < this.maxHealth * WEAK_AT ? AIL.weak : 0);
    this.hud.setBlessed(blessed && this.resources.mana < this.resources.manaCap);
    this.updateWard(dt);
    this.cooldowns.tick(dt);
    this.hud.actionBar.update(this.resources);
    this.magic.showMana();
    this.magic.showSpells();
    this.showCooldowns();
    this.player.update(dt, !panel && !this.crossing && this.fall === null);
    this.tiredHint = Math.max(0, this.tiredHint - dt);
    if (this.player.hurdled) {
      if (this.player.hurdled === 'log') this.skills.act('Hurdle');
      this.player.hurdled = false;
      this.sfx.whoosh();
    }
    if (this.player.jumped) {
      this.player.jumped = false;
      this.skills.act('Drop');
    }
    if (this.player.landed) {
      this.player.landed = false;
      this.effects.burst(this.player.position.x, 0.2, this.player.position.z, new THREE.Color(0xb09070), 12, 3, 0.14);
      this.sfx.land();
      this.events.push({ e: 'burst', x: q(this.player.position.x), z: q(this.player.position.z), c: 0xb09070, n: 12 });
      if (this.dropsIn) this.companion.hopOff(this.player.position.x + 2, this.player.position.z + 0.6);
      this.dropsIn = false;
    }
    if (this.dropsIn && this.phase !== 'cleared' && !this.climb && this.companion.kind) {
      const { x, z } = this.player.position;
      this.companion.ride = onBack({ x, y: this.player.hop, z, yaw: this.player.motion.facing }, FAMILIARS[this.companion.kind].radius);
    }
    this.playTime += dt;
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.elf.setGuarded(this.invulnerable > 0);

    this.shoot(dt);
    this.updateZones(dt);
    this.skills.updateSkills(dt);
    this.magic.updateMagic(dt);
    this.quests.updateQuests(dt);
    // Nothing stirs before the hero starts, or while walking between levels.
    const still = !this.practice && (this.phase === 'ready' || this.phase === 'transition' || this.phase === 'shop');
    this.updateOutpost(dt);
    this.hung.update(dt);
    this.reacts.update(dt);
    this.enemies.lure = this.hung.calling || this.pack.wolves.length || this.pack.bear || this.turrets.all.length || this.companion.able || this.quests.sides.some((s) => s.stage === 1) ? (s) => this.lured(s) : null;
    this.enemies.shots = this.arrows.flying();
    this.enemies.heroRadius = (this.player.dashing && !this.player.rolling) || this.player.rope ? 0 : PLAYER_RADIUS;
    const { spits, strikes } = still ? { spits: [], strikes: [] } : this.enemies.update(dt, this.player.position, this.dungeon.obstacles);
    for (const spit of spits) {
      this.globs.fire(spit);
      this.sfx.spit();
      this.events.push({ e: 'spit' });
    }
    for (const strike of strikes) this.enemyStrike(strike);
    if (this.steps % 6 === 0) this.enemies.cull(this.player.position, 50);
    if (!still && this.steps % 6 === 3) this.checkAmbushes();
    if (this.enemies.retreats > this.retreatsShown) {
      this.retreatsShown = this.enemies.retreats;
      this.hud.toast(`💚 ${this.enemies.lastRetreat?.bossName} goes back and heals`, 0x7fe08a);
    }
    if (this.enemies.alarms > this.alarmsShown) {
      this.alarmsShown = this.enemies.alarms;
      this.banner('📯 The camp is raised!');
      this.sfx.wave();
    }
    this.showHealPulses();
    this.syncBoss();
    this.updateShade(dt);
    this.updateGlobs(dt);

    this.arrows.hung = this.hung.marks();
    this.arrows.leap = this.reacts.leap;
    this.arrows.fires = [...this.dungeon.openFires, ...this.zones.filter((z) => z.kind === ZONE_FIRE).map((z) => ({ x: z.x, z: z.z, radius: z.r }))];
    for (const hit of this.arrows.update(dt, this.enemies.all, this.magic.rockWalls.length ? this.dungeon.obstacles.filter((o) => !o.own) : this.dungeon.obstacles)) {
      if (hit.look === LOOK_FIREBALL) this.magic.fireballBurst(hit.slime.x, hit.slime.z, hit.dirX, hit.dirZ, hit.power, hit.slime);
      else this.arrowHit(hit);
    }
    for (const i of this.arrows.struck) this.hung.strike(i);
    for (const k of this.arrows.knocked) this.reacts.knock(k);
    for (const f of this.arrows.fizzled) this.magic.fireballBurst(f.x, f.z, f.dirX, f.dirZ, f.power, null);

    this.updateFamiliar(dt);
    this.updateUltimate(dt);
    this.pings.update(dt, this.time);
    if (this.steps % 60 === 0) this.combos.prune(this.time);
    this.hud.setFamiliarMeter(this.companion.kind ? this.meter.value / METER.max : 0);
    // The King Crab: the familiar grows giant while it lasts.
    this.companion.body?.group.scale.setScalar(this.crabScale);
    this.rest(dt);
    this.saveOnTheRoad(dt);
    this.player.speedScale = (1 + this.heroGear.moveSpeed) * (this.powers.has('swift') ? 1.35 : 1) * (1 + this.magic.haste) * (1 + this.quests.fleet) * (this.trying?.pace ?? 1); // gear, Swiftness, Haste
    this.player.wade = 1 - WADE_SLOW * wading(this.level.river, this.player.position.x, this.player.position.z);
    this.skills.updatePack(dt);
    this.skills.updateMechanic(dt);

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
    if (!this.player.trigger || this.fireCooldown > 0 || this.player.busy || this.skills.burst || this.charging) return;
    const bear = this.bearLeft > 0;
    const attack = this.attack();
    const robot = this.robotLeft > 0;
    const interval = robot ? SKILL_VALUES.steamrobot.every : bear ? SKILL_VALUES.werebear.every / (1 + this.pack.haste) : attack.kind === 'arrow' ? FIRE_INTERVAL : attack.interval;
    this.fireCooldown = ((this.powers.has('rapid') ? interval / 2 : interval) / ((1 + this.heroGear.attackSpeed) * (1 + this.magic.haste))) * (this.quickShot ? SKILL_VALUES.roll.quick : 1);
    this.quickShot = false;
    this.rushed = this.adrenaline.use() ? RUSH.power : 1;
    this.lessons?.shot();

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
    const alive = [...this.enemies.all.filter((s) => s.alive && !s.hidden), ...this.hung.marks()];
    const assist = this.byThumb ? TOUCH_AIM_ASSIST_ANGLE : AIM_ASSIST_ANGLE;
    const i = pickAimTarget(p, dir.x, dir.z, alive, assist, AIM_ASSIST_RANGE);
    if (i >= 0) dir.set(alive[i].x - p.x, 0, alive[i].z - p.z).normalize();

    const taken = this.takeVolley(attack.kind === 'arrow');
    const volley = { ...taken, power: taken.power * this.rushed };
    const look = attack.kind === 'bolt' ? 1 : attack.kind === 'spear' ? 2 : 0;
    const shot = { pierce: this.powers.has('pierce') || !!attack.pierce, enchant: this.magic.enchantBits, look, head: this.headshotChance() };
    const count = this.powers.has('multishot') ? MULTISHOT_ARROWS : 1;
    this.player.faceShot(dir, count * volley.arrows > 1);
    for (const d of spreadDirections(dir.x, dir.z, count, MULTISHOT_SPREAD)) this.loose(d, volley, shot);
    this.sfx.twang();
    this.events.push({ e: 'twang' });
  }

  /** What one shot looses now: a single arrow, or Double Shot's (one of its shots used up). */
  private takeVolley(arrow: boolean): Volley {
    if (!arrow || this.skills.doubleShots <= 0) return ONE_ARROW;
    this.skills.doubleShots--;
    this.showDoubleShots();
    return this.doubleVolley();
  }

  doubleVolley(): Volley {
    const V = SKILL_VALUES.doubleshot;
    const r = Math.max(1, this.leveling.rank('doubleshot')) - 1;
    return { arrows: V.arrows[r], power: V.power[r], spread: V.spread[r] };
  }

  /** Looses a volley along `d`: side by side, or fanned out. */
  loose(d: { x: number; z: number }, volley: Volley, shot: { pierce?: boolean; enchant?: number; look?: number; head?: number }): void {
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
  headshotChance(): number {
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
    if (hit.enchant) this.magic.enchantHit(t, hit.dirX, hit.dirZ, base, hit.enchant);
    this.magic.overchargeHit(t, base);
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
      .filter((s) => s.alive && !s.hidden && Math.hypot(s.x - p.x, s.z - p.z) < range + s.radius + 1.5 && !outOfReach(p, s))
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
    if (near) dir.set(near.x - p.x, 0, near.z - p.z).normalize();
    this.player.faceShot(dir);
    const struck = this.enemies.all
      .filter((s) => s.alive && !s.hidden && inSwing(p.x, p.z, dir.x, dir.z, range, arc, s) && !outOfReach(p, s))
      .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    for (const h of this.hung.marks()) if (inSwing(p.x, p.z, dir.x, dir.z, range, arc, h)) this.hung.strike(h.i);
    let enchant = this.magic.enchantBits;
    this.reacts.swing(p.x, p.z, dir.x, dir.z, range, arc, !!(enchant & ENCHANT_FIRE));
    for (const s of struck) {
      if (!s.alive) continue; // the lightning already got it
      this.enemies.wake(s);
      const base = this.arrowDamage() * (claws || giant || 1) * this.rushed;
      this.damage(s, s.x - p.x, s.z - p.z, base, true);
      if (enchant) this.magic.enchantHit(s, dir.x, dir.z, base, enchant);
      this.magic.overchargeHit(s, base);
      if (giant && s.alive && !s.bossName && !s.inert) {
        const d = Math.hypot(s.x - p.x, s.z - p.z) || 1;
        s.shove((s.x - p.x) / d, (s.z - p.z) / d, SKILL_VALUES.mountainking.shove);
      }
      enchant = afterFirstHit(enchant);
    }
    if (claws) {
      this.skills.showClaws(p.x, p.z, Math.atan2(dir.x, dir.z), range, arc, true);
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
      this.skills.slash(dir, range, arc, 0xffd36b);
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
      if (s.harmless || s.touchDamage <= 0 || this.companion.height > 0.5 || outOfReach(s, c) || !this.famLure(s)) continue;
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
  newRiddle(missed?: Riddle | null): Riddle {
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
        this.hud.toast(`${ico('familiar/shell')} Shell Shield!`, POWER_UPS.shield.color);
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
        this.hud.toast(`${ico('familiar/bubble')} Bubble Shield! (${BUBBLE_HITS} hits)`, 0x8fd4ff);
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
          this.magic.drench(s);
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
        this.hud.toast(`${ico('familiar/ward')} Jade Ward!`, JADE);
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
        this.hud.toast(`${ico('familiar/howl')} War Howl! ${POWER_UPS.rapid.icon} ${POWER_UPS.rapid.label}`, POWER_UPS.rapid.color);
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
    let by: Culprit | null = null;
    for (const z of this.zones) {
      z.t -= dt;
      if (z.kind === ZONE_LIGHT) continue; // (updateLight)
      if (z.kind === ZONE_WEB) {
        if (!this.player.dashing && Math.hypot(p.x - z.x, p.z - z.z) <= z.r) this.player.slow(0.15, WEB.slow);
        continue;
      }
      if (z.kind !== ZONE_SPRING) {
        if (z.kind === ZONE_FIRE && this.gear.rules.has('fireproof')) continue;
        const dps = z.kind === ZONE_FIRE ? ELEMENTAL_ATTACKS.fire.burnDps : POISON.dps;
        if (dps > burning && Math.hypot(p.x - z.x, p.z - z.z) <= z.r + PLAYER_RADIUS * 0.5) [burning, by] = [dps, z.by ?? null];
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
        if (this.health < this.maxHealth * SAVE_HEALTH) this.famSave(ico('familiar/spring'));
        this.heal(HEALING.spring);
        this.hud.toast(`${ico('familiar/spring')} +${HEALING.spring} HP`, 0x8fe8f5);
        this.effects.burst(p.x, 1.2, p.z, new THREE.Color(0xff4d5e), 14, 4, 0.12);
        this.sfx.powerUp();
        this.events.push({ e: 'heal', x: q(p.x), z: q(p.z) });
      }
    }
    this.zones = this.zones.filter((z) => z.t > 0);
    this.springPools.sync(this.zoneTuples(), dt, this.time);
    if (this.player.dashing) burning = 0;
    this.poisoned = Math.max(0, this.poisoned - dt);
    const poison = this.poisoned > 0 ? this.poisonDps : 0;
    this.updateBurn(dt, Math.max(burning, poison), poison > burning ? 0x9bf03c : PROJECTILES.fire.color, poison > burning ? this.poisonBy : by);
  }

  /** Standing in fire or poison: a few HP every half second (no knockback, no invulnerability). */
  private updateBurn(dt: number, dps: number, color: number, by: Culprit | null): void {
    this.burnTick = Math.max(0, this.burnTick - dt);
    if (!dps) return;
    this.burn += dps * dt;
    if (this.burnTick > 0 || this.burn < 1) return;
    this.burnTick = 0.5;
    const amount = Math.floor(this.burn);
    this.burn -= amount;
    this.sting(amount, color, by);
  }

  /** Its thorns prick whoever hits it with something in their hands (not an arrow). */
  private prick(s: Enemy): void {
    const p = this.player.position;
    if (this.time - this.prickedAt < 0.8 || this.robotLeft > 0 || Math.hypot(p.x - s.x, p.z - s.z) > s.radius + 3.2) return;
    if (this.attack().kind === 'arrow' && this.bearLeft <= 0) return;
    this.prickedAt = this.time;
    this.sting(BOAR.prick, 0xefdfb8, 'boar');
  }

  /** Hurts the hero a little, without knocking them back. */
  private sting(amount: number, color: number, by: Culprit | null): void {
    this.sinceHurt = 0; // (no resting meanwhile)
    if (this.powers.has('shield') || this.skills.risen > 0) return; // the shield keeps the flames off
    const hurt = this.magic.soakUp(scaledDamage(amount));
    if (!hurt) return;
    this.health -= hurt;
    this.lastBlow = by;
    this.hud.setHealth(Math.max(0, this.health));
    this.hud.flashHurt();
    const p = this.player.position;
    this.effects.burst(p.x, 0.6, p.z, new THREE.Color(color), 6, 3, 0.1);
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
      this.away = { kind, mode: this.companion.life.mode };
      this.hud.toast(`${FAMILIARS[kind].emoji} ${FAMILIARS[kind].name} disconnected · code to come back: ${this.hud.inviteCode}`, FAMILIARS[kind].color);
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
      else this.quests.answerKnightRiddle(cmd.value);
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
      this.gear.applyInv(cmd.req, true);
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
    // The same one, back after losing the connection: as hurt or as tired as it was.
    const back = this.away?.kind === cmd.kind && this.away.mode === cmd.mode;
    this.away = null;
    const p = this.player.position;
    life.mode = cmd.mode;
    this.companion.appear(cmd.kind, p.x + 2, p.z + 2);
    this.growFamiliar(cmd.kind);
    if (!back) life.restore();
    this.poof(cmd.kind);
    const def = FAMILIARS[cmd.kind];
    this.hud.toast(`${def.emoji} ${def.name} ${back ? 'is back' : 'joined'}!`, def.color);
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
    const fox = this.quests.fox?.quest.state;
    const knight = this.knight?.quest.state;
    return {
      boss: !!this.enemies.boss,
      fighting: this.enemies.all.some((s) => s.alive && !s.inert && !s.calmed && !this.enemies.isAsleep(s) && close(s, 18)),
      // (The knight's and the captives' music stays near them: those quests can be left open.)
      quest:
        !!this.dungeon.inside || !!this.lookout ||
        fox === 'following' || fox === 'hiding' ||
        ((knight === 'bound' || knight === 'freeing') && close(this.knight!.plan.tomb, 25)) ||
        (this.quests.camp?.quest.status === 'active' && close(this.quests.camp.plan.centre, 35)),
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
      hero: { c: HERO_CLASSES.indexOf(this.heroClass), wt: WEAPON_TYPES.indexOf(this.weaponType() ?? ('' as WeaponType)), x: q(p.x), z: q(p.z), f: q(m.facing), s: q(m.speed), m: q(m.moveYaw), a: m.aiming ? 1 : 0, d: m.dashing ? 1 : 0, v: this.invulnerable > 0 ? 0 : 1, ...(this.player.hop > 0.02 || this.player.sunk ? { y: q(this.player.hop - this.player.sunk) } : {}), ...(this.player.rope ? { cl: [q(this.player.rope.hold), q(this.player.rope.reach), ...(this.player.rope.on ? [CLIMBS.indexOf(this.player.rope.on), q(this.player.rope.high ?? 0)] : [])] as [number, number, number?, number?] } : {}), ...(m.ail ? { st: m.ail } : {}), ...(this.skills.auraColor ? { u: this.skills.auraColor } : {}), ...(this.magic.enchants.size ? { en: this.magic.enchantBits } : {}), ...(this.ward > 0 ? { w: 1 } : {}), ...(this.magic.plates ? { sk: this.magic.plates } : {}), ...(this.charging ? { cg: [SPELL_KEYS.indexOf(this.charging.key), q(this.charging.share)] as [number, number] } : {}), ...(this.magic.chanceLeft > 0 ? { ch: 1 as const } : {}), ...(this.bearLeft > 0 ? { wb: 1 as const } : {}), ...(this.kingLeft > 0 ? { mk: 1 as const } : {}), ...(this.robotLeft > 0 ? { rb: q(this.skills.robotHealth / SKILL_VALUES.steamrobot.health) } : {}), ...(this.skills.stored.length ? { rs: this.skills.storedColors } : {}) },
      fam: c.kind
        ? { k: FAMILIAR_KINDS.indexOf(c.kind), x: q(c.position.x), z: q(c.position.z), h: q(c.facing), s: q(c.speed), y: q(c.height), ...(c.ride ? { r: 1 as const } : {}), hp: Math.ceil(c.life.health), mx: c.life.max, m: FAMILIAR_MODES.indexOf(c.life.mode), ...(c.life.up ? {} : { d: q(c.life.waking) }) }
        : null,
      // Only the monsters near either player (a level is big).
      slimes: this.enemies.all.filter((s) => this.nearPlayers(s.x, s.z, 48)).map((s) => s.tuple()),
      arrows: this.arrows.snapshot(),
      globs: this.globs.snapshot(),
      pickups: this.pickups.snapshot(),
      zones: this.zoneTuples(),
      room: this.room,
      ...(this.logsBroken ? { lb: this.logsBroken } : {}),
      rw: 0,
      lvl: this.level.seed,
      phase: this.phase,
      card: this.phase === 'transition' && this.doorSwitched && !this.onward ? this.room : -1,
      ...(this.dungeon.inOutpost ? { op: 1 as const, ...(this.dungeon.ropeShown ? { wo: 1 as const } : {}) } : {}),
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
      ...this.gear.invForSnapshot(),
      ch: this.chestsOpened,
      ...(this.sealPending ? { seal: 1 } : {}),
      ...(this.dungeon.hidden ? { hid: 1 as const } : {}),
      ...(this.pack.wolves.length || this.pack.bear ? { pack: this.pack.tuples() } : {}),
      ...(this.turrets.all.length ? { tu: this.turrets.tuples() } : {}),
      lv: this.leveling.encode(),
      pw: Math.round(this.meter.value),
      ...(this.ult ? { ult: [FAMILIAR_KINDS.indexOf(this.ult.kind), q(this.crabScale)] as [number, number] } : {}),
      ...(cards ? { up: cards.flatMap((id) => [CARD_IDS.indexOf(id), this.growth.rank(id)]) } : {}),
      ...(this.quests.fox ? { fox: [FOX_STATES.indexOf(this.quests.fox.quest.state), ...this.quests.fox.kit.tuple()] } : {}),
      ...(this.quests.places.length ? { an: this.quests.places.flatMap((p) => [...p.quest.tuple(), p.eggs.bits]) } : {}),
      ...(this.quests.sides.length ? { sq: this.quests.sides.map((s) => [s.stage, ...s.tuple()]) } : {}),
      ...(this.crossing ? { cx: 1 as const } : {}),
      ...(this.shade.tuple() ? { sd: this.shade.tuple()! } : {}),
      ...(this.hung.fallen ? { hg: this.hung.fallen } : {}),
      ...(this.reacts.struck.length ? { pb: this.reacts.struck } : {}),
      ...(this.dungeon.ashStops ? { ns: 1 as const } : {}),
      ...(this.quests.camp ? { camp: this.quests.campTuple() } : {}),
      ...(this.dungeon.tentAt ? { mt: [q(this.dungeon.tentAt.x), q(this.dungeon.tentAt.z)] as [number, number] } : {}),
      ...(this.dungeon.shrineAt ? { sh: [q(this.dungeon.shrineAt.x), q(this.dungeon.shrineAt.z)] as [number, number] } : {}),
      ...(this.shopNote && this.phase === 'shop' ? { note: this.shopNote } : {}),
      ...(this.quests.aldric ? { allies: [this.quests.aldric.tuple()] } : {}),
      ...(this.ambushed.length ? { amb: this.ambushed } : {}),
      powers: this.powers.list().map((pw) => [POWER_CODES.indexOf(pw.type), q(pw.remaining)]),
      cds: c.kind ? FAMILIARS[c.kind].spells.map((id) => [SPELL_IDS.indexOf(id), q(c.cooldowns.remaining(id))]) : [],
      ev: this.events,
    };
    this.events = [];
    return snap;
  }

  /** Somebody awake is close by. */
  private get foesNear(): boolean {
    const p = this.player.position;
    return this.enemies.all.some((s) => s.alive && !this.enemies.isAsleep(s) && Math.hypot(s.x - p.x, s.z - p.z) < 24);
  }

  /** In a fight: hurt just now, or a foe awake close by. */
  get inFight(): boolean {
    return this.sinceHurt < HEALING.restAfter || this.foesNear;
  }

  /** The poison is out of him. */
  cure(): void {
    this.poisoned = 0;
  }

  /** Seconds since the run was last saved on the way. */
  unsaved = 0;

  /** Now and then the run is saved on the way as well, when all is quiet (so a closed tab costs a minute or two, not a level). */
  private saveOnTheRoad(dt: number): void {
    this.unsaved += dt;
    if (this.unsaved < ROAD_SAVE || this.steps % 30 || this.phase !== 'fight' || !this.enemies.guardianAlive || this.enemies.hunting) return;
    if (this.dungeon.inside || this.dungeon.inOutpost || this.lookout || this.crossing || this.climb || this.fall !== null || this.player.gliding || this.player.dashing || this.inFight) return;
    this.unsaved = 0;
    this.saving.save('road');
  }

  /** Out of a fight for a few seconds (nobody hunting nearby), the elf gets health back. */
  private rest(dt: number): void {
    this.sinceHurt += dt;
    if (this.sinceHurt < HEALING.restAfter || this.health >= this.maxHealth || this.health <= 0) return;
    if (this.foesNear) return;
    const before = Math.floor(this.health);
    this.health = Math.min(this.maxHealth, this.health + HEALING.rest * dt);
    if (Math.floor(this.health) !== before) this.hud.setHealth(this.health);
  }

  private questMarks: { x: number; z: number; tracked: boolean }[] = [];

  private updateMinimap(dt: number): void {
    const p = this.lookout ?? this.player.position;
    const c = this.companion;
    const fam = c.present && !this.lookout ? c.position : null;
    const e = this.level.exit || this.phase === 'cleared' ? this.dungeon.way : null;
    const bossHall = this.level.halls.find((h) => h.kind === 'boss');
    const inside = this.quests.places.find((pl) => pl.annex === this.dungeon.inside);
    const race = this.quests.sides.find((s): s is Race => s instanceof Race);
    if (this.steps % 6 === 0 && !this.headless) this.questMarks = this.showQuests();
    if (inside) {
      const { annex, quest } = inside;
      const out = annex.doors[quest.prize ? annex.doors.length - 1 : 0].in;
      this.minimap.update(dt, {
        hero: { x: p.x, z: p.z, facing: this.player.motion.facing }, familiar: fam,
        exit: { ...out, open: true }, chests: quest.prize || !hasChest(annex.kind) ? [] : [annex.prize], goal: quest.prize ? (annex.window && !quest.view ? annex.window : out) : annex.prize, pings: this.pings.list(),
      });
      return;
    }
    this.minimap.update(dt, {
      hero: { x: p.x, z: p.z, facing: this.player.motion.facing },
      familiar: fam,
      exit: e ? { ...e, open: this.dungeon.exitTarget === 1 } : null,
      chests: this.level.chests,
      boss: bossHall && this.enemies.guardianAlive ? bossHall : null,
      landmarks: [...this.level.landmarks, ...this.quests.places.filter((pl) => inSight(pl.annex.kind)).flatMap((pl) => pl.annex.doors.map((d) => d.out)), ...this.quests.sides.map((s) => s.plot)],
      tent: this.dungeon.hidden ? null : this.dungeon.tentAt,
      shrine: this.dungeon.hidden ? null : this.dungeon.shrineAt,
      jeweller: this.dungeon.inOutpost && !this.dungeon.hidden ? this.dungeon.jewellerAt : null,
      quests: this.questMarks,
      goal: race?.goal ?? (this.phase === 'cleared' && e ? e : bossHall ?? null),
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
      this.openTomb(i);
    }
  }

  /** The dead in tomb `i` get up. */
  openTomb(i: number): void {
    if (this.ambushed.includes(i)) return;
    const s = this.level.props[i];
    this.ambushed.push(i);
    this.dungeon.openSarcophagus(i);
    for (const o of this.dungeon.obstacles) if (o.prop === i) o.shot = false;
    const risen: EnemyKind[] = ['skeleton', 'skeleton'];
    this.enemies.spawnAwake(risen, s.x, s.z, this.dungeon.obstacles);
    this.effects.burst(s.x, 1.2, s.z, new THREE.Color(0xcfe8d8), 30, 5, 0.14);
    this.events.push({ e: 'ambush', i, x: q(s.x), z: q(s.z) });
    this.hud.toast('⚰️ The dead rise!', 0xcfe8d8);
    this.sfx.land();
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
  banner(text: string): void {
    this.hud.banner(text);
    this.events.push({ e: 'banner', text });
  }

  /** `type`: weapon hits and skills are physical; magic shows in its element's colour. `fromHero`: the hero's own blow (arrows, swings, skills, spells) — a combo if the familiar just set the foe up. */
  damage(slime: Enemy, dirX: number, dirZ: number, amount = HERO.arrowDamage, fromHero = false, type: DamageType = 'physical'): void {
    if (this.phase === 'ready' && !this.practice) return; // monsters can't be hurt before the start
    if (slime.kind === 'runestone') {
      this.quests.strikeRuneStone(slime); // Q02: broken by riddles (or, solo, blows in order)
      return;
    }
    if (fromHero && !slime.inert && slime.alive) {
      const c = this.combos.hit(slime.id, this.time);
      if (c.combo) {
        amount *= 1 + COMBO.bonus;
        this.comboFx(slime, c.chain, c.super);
      }
    }
    const heavy = fromHero && amount >= this.plainHit() * HEAVY_HIT;
    const stone = fromHero ? this.magic.breakStone(slime) : 0;
    const guarded = slime.alive ? slime.guard?.(type, amount) : null;
    // (Bare or belly up, it shrugs off nothing.)
    const shrugged = guarded === 0 || type === 'pure' ? (guarded ?? 0) : toughened(guarded ?? resist(slime.kind, type), type === 'physical');
    if (fromHero && type === 'physical' && slime.thorny && slime.alive) this.prick(slime);
    amount *= 1 - shrugged;
    if (this.magic.wet.has(slime)) amount *= wetFactor(type);
    const hpBefore = slime.hp;
    const killed = slime.hurt(amount, dirX, dirZ);
    const y = slime.radius + Math.max(0, slime.group.position.y); // (it may be up in the air)
    const big = slime.radius >= 1.2;
    const dealt = Math.max(0, hpBefore - Math.max(0, slime.hp));
    if (type === 'ice' && !killed) this.magic.drench(slime);
    if (dealt > 0) {
      const kind = type !== 'physical' ? type : amount >= 20 ? 'big' : 'hit';
      const up = slime.radius * 0.6 + y + (type === 'physical' ? 1 : 1.7); // (over the blow's own number)
      const resisted = shrugged >= 0.4;
      this.numbers.show(dealt, slime.x, up, slime.z, kind, resisted);
      this.events.push({ e: 'num', x: q(slime.x), y: q(up), z: q(slime.z), n: Math.round(dealt), k: NUMBER_CODES.indexOf(kind) + (resisted ? RESISTED : 0) });
    }
    if (type === 'fire') this.burnWebs(slime.x, slime.z, 2);
    if (stone && !killed) this.damage(slime, 0, 0, stone, false, 'earth');
    if (killed && slime.bossName) {
      // (A boss is held for a beat before it falls: deathShare. Nobody else stops.)
      this.shake = Math.max(this.shake, 0.9);
    }
    if (killed) {
      this.score += Math.round(slime.score * DIFFICULTIES[difficulty()].score);
      this.hud.setScore(this.score);
      if (!this.practice) this.gainXp(slime.score);
      if (!slime.inert) this.skills.dropScrap(slime.x, slime.z);
      if (!slime.inert && this.gear.rules.has('reap')) this.resources.addMana(REAP_MANA);
      if (this.skills.rampage > 0) this.cooldowns.cut('leap'); // Rampage: on to the next one
      this.effects.burst(slime.x, y, slime.z, slime.color, big ? 40 : 22, big ? 8 : 6);
      this.sfx.splat(big);
      this.events.push({ e: 'splat', x: q(slime.x), z: q(slime.z), c: slime.color.getHex(), big });
      this.dropLoot(slime.x, slime.z, [...rollLoot(slime.kind, tierOf(slime), this.room + 1, Math.random), ...(slime.bossName && !SIDE_BOSSES.includes(slime.kind) ? spellFind(this.room + 1, 'guardian') : [])]);
      const drop = (slime as Enemy & { def?: { drop: number } }).def?.drop ?? 0; // each kind carries its own chance
      if (POWER_UPS_ON && Math.random() < drop && this.pickups.count < MAX_PICKUPS + 1) {
        this.pickups.spawn(pickPowerUp(Math.random, this.health, this.maxHealth), slime.x, slime.z);
      }
    } else {
      const felt = heavy && dealt > 0;
      if (felt) slime.reel?.();
      this.effects.burst(slime.x, y, slime.z, slime.color, felt ? 16 : 6, felt ? 6 : 4, 0.12);
      this.sfx.hit(felt);
      this.events.push({ e: 'hit', x: q(slime.x), z: q(slime.z), c: slime.color.getHex(), ...(felt ? { h: 1 as const } : {}) });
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
      if (d > s.radius + PLAYER_RADIUS || outOfReach(s, p)) continue;

      if (this.hurtPlayer(s.touchDamage * this.enemies.power(s), dx / (d || 1), dz / (d || 1), s.touchKnock, s.kind) && s.chill) this.player.slow(s.chill.seconds, s.chill.factor);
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
    this.pickups.judge((it) => beats(it, this.inv.gear));
    for (const c of this.pickups.update(dt, this.time, collectors, (t) => !bagFull || !(t.startsWith('item_') || (t.startsWith('potion_') && !this.inv.room(makePotion(t === 'potion_mana' ? 'mana' : 'health')))))) this.collect(c);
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
    this.hud.setPowers(this.powers.list(), this.adrenaline.left);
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
    const a = this.hung.lure(s) ?? this.quests.lure(s) ?? this.pack.lure(s, seen) ?? this.turrets.lure(s, seen) ?? this.famLure(s);
    if (!a) return null;
    const d = Math.hypot(s.x - a.x, s.z - a.z) || 1;
    const out = Math.max(0, Math.min(a.radius + 0.15, d - 0.1));
    return { x: a.x + ((s.x - a.x) / d) * out, z: a.z + ((s.z - a.z) / d) * out };
  }

  private updateGlobs(dt: number): void {
    const p = this.player.position;
    const canBeHit = this.invulnerable === 0 && !this.player.dashing;
    const target = canBeHit ? { x: p.x, z: p.z, radius: PLAYER_RADIUS } : null;
    if (this.player.dashing && this.adrenaline.passed(this.globs.nearest(p.x, p.z), PLAYER_RADIUS)) this.closeOne();
    const animals = this.skills.helpers;
    const c = this.companion;
    const fam = c.able && c.height < 0.5 && c.kind ? { x: c.position.x, z: c.position.z, radius: FAMILIARS[c.kind].radius } : null;
    for (const hit of this.globs.update(dt, this.time, target, this.dungeon.obstacles, fam ? [...animals, fam] : animals)) {
      this.effects.burst(hit.x, 1, hit.z, new THREE.Color(PROJECTILES[hit.kind].color), 10, 4, 0.12);
      this.events.push({ e: 'glob', x: q(hit.x), z: q(hit.z), k: PROJECTILE_KINDS.indexOf(hit.kind) });
      if (hit.kind === 'fire') this.igniteGround(hit);
      if (hit.other === animals.length) this.hurtFamiliar(shotDamage(hit.kind) * hit.power);
      else if (hit.other !== undefined) this.skills.hurtHelper(animals[hit.other], shotDamage(hit.kind) * hit.power);
      if (!hit.hitPlayer) continue;
      const dx = p.x - hit.x;
      const dz = p.z - hit.z;
      const d = Math.hypot(dx, dz) || 1;
      this.projectileHit(hit, dx / d, dz / d);
    }
  }

  /** Whose shot it was: the guardian's while one is fighting, or whoever shoots such things here. */
  private whoShot(kind: GlobImpact['kind']): EnemyKind | null {
    return this.enemies.boss?.kind ?? ({ acid: 'ooze', rivet: 'riveter', arrow: this.room === 2 ? 'skelarcher' : 'orcarcher', soul: 'necromancer', magic: 'shaman', gust: 'wind', water: 'water', fire: 'fire' } as Partial<Record<GlobImpact['kind'], EnemyKind>>)[kind] ?? null;
  }
  /** Whose blow it was: whoever stands where it came from (or, thrown, the nearest awake). */
  private whoStruck(s: Strike): EnemyKind | null {
    const at = s.from ?? s;
    const awake = this.enemies.all.filter((e) => !this.enemies.isAsleep(e));
    return awake.reduce<Enemy | null>((b, e) => (!b || Math.hypot(e.x - at.x, e.z - at.z) < Math.hypot(b.x - at.x, b.z - at.z) ? e : b), null)?.kind ?? null;
  }

  /** What each kind of bolt does when it hits the elf. */
  private projectileHit(hit: GlobImpact, dirX: number, dirZ: number): void {
    switch (hit.kind) {
      case 'acid': {
        const a = MONSTER_SHOTS.acid;
        if (this.hurtPlayer(a.damage * hit.power, dirX, dirZ, 16, this.whoShot(hit.kind))) this.player.slow(a.slowSeconds, a.slowFactor);
        break;
      }
      case 'rivet':
      case 'arrow':
      case 'soul':
      case 'magic':
        this.hurtPlayer(MONSTER_SHOTS[hit.kind] * hit.power, dirX, dirZ, 16, this.whoShot(hit.kind));
        break;
      case 'gust':
        this.hurtPlayer(ELEMENTAL_ATTACKS.gust.damage * hit.power, dirX, dirZ, ELEMENTAL_ATTACKS.gust.knock, 'wind');
        break;
      case 'water': {
        const w = ELEMENTAL_ATTACKS.water;
        if (this.hurtPlayer(w.damage * hit.power, dirX, dirZ, 16, 'water')) this.player.slow(w.slowSeconds, w.slowFactor);
        break;
      }
      case 'fire':
        this.hurtPlayer(ELEMENTAL_ATTACKS.fire.damage * hit.power, dirX, dirZ, 16, this.whoShot('fire'));
        break;
    }
  }

  /** A fireball leaves a patch of burning ground where it bursts. */
  private igniteGround(hit: GlobImpact): void {
    const f = ELEMENTAL_ATTACKS.fire;
    this.addHazard(ZONE_FIRE, hit.x, hit.z, f.burnRadius, this.whoShot('fire'));
  }

  /** Burning or poisonous ground that hurts while the elf stands in it. */
  private addHazard(kind: number, x: number, z: number, r: number, by: Culprit | null): void {
    const t = kind === ZONE_FIRE ? ELEMENTAL_ATTACKS.fire.burnSeconds : kind === ZONE_WEB ? WEB.seconds : POISON.seconds;
    this.zones.push({ id: this.nextZoneId++, kind, x, z, r, t, healed: true, by });
  }

  /** Burning ground of the hero's own making (it burns him as well). */
  burnGround(x: number, z: number, r: number): void {
    this.addHazard(ZONE_FIRE, x, z, r, 'ownfire');
  }

  /** Fire at (x, z): spiders' webs within `r` go up in flames. */
  burnWebs(x: number, z: number, r: number): void {
    for (const w of this.zones) {
      if (w.kind !== ZONE_WEB || w.t < 0.3 || Math.hypot(w.x - x, w.z - z) > r + w.r) continue;
      w.t = 0.3;
      this.effects.burst(w.x, 0.3, w.z, new THREE.Color(0xff8a3d), 24, 4, 0.13);
      this.events.push({ e: 'ring', x: q(w.x), z: q(w.z), r: w.r, c: 0xff8a3d });
    }
  }

  /** A hit on the hero, travelling along (dirX, dirZ); false if it was dodged, blocked or shielded off. */
  hurtPlayer(amount: number, dirX: number, dirZ: number, knock = 16, by: EnemyKind | null = null): boolean {
    if (this.crossing || this.climb || this.fall !== null) return false; // (halfway through a door, or off the bridge)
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
      this.skills.act('Block');
      this.effects.burst(p.x - dirX * 0.7, 1.2, p.z - dirZ * 0.7, new THREE.Color(0xffe9a8), 12, 5, 0.09);
      this.sfx.clang();
      return false;
    }
    this.sinceHurt = 0;
    if (this.powers.has('shield')) {
      // The shield takes the hit instead (a Bubble Shield holds for a second one).
      if (this.shieldByFam) this.famSave(ico('familiar/shell'));
      this.shieldHits--;
      if (this.shieldHits <= 0) this.powers.end('shield');
      this.invulnerable = 0.8;
      this.player.knockback(dirX, dirZ, knock && 10);
      this.effects.burst(p.x, 1.2, p.z, new THREE.Color(POWER_UPS.shield.color), 24, 6, 0.14);
      this.sfx.shieldBreak();
      this.events.push({ e: 'shield', x: q(p.x), z: q(p.z) });
      return false;
    }
    const armour = Math.min(0.75, this.heroGear.armor + HEROES[this.heroClass].armor + this.skills.thickArmour);
    this.skills.harden();
    const tough = this.bearLeft > 0 ? SKILL_VALUES.werebear.tough : this.kingLeft > 0 ? SKILL_VALUES.mountainking.tough : 0;
    const taken = this.magic.soakUp(Math.max(1, Math.round(scaledDamage(amount) * (1 - armour) * (1 - tough))));
    if (!taken) {
      this.invulnerable = HERO.hurtInvulnerable;
      this.player.knockback(dirX, dirZ, knock * 0.4);
      return false;
    }
    if (this.robotLeft > 0) {
      this.skills.hitRobot(taken);
      return false;
    }
    this.health -= taken;
    this.lastBlow = by;
    this.numbers.show(taken, p.x, 2.4, p.z, 'hurt');
    this.events.push({ e: 'num', x: q(p.x), y: 2.4, z: q(p.z), n: taken, k: 2 });
    // Heavy hits push the camera, and hold the hero's pose for a beat (never their feet, nor their partner).
    this.shake = Math.max(this.shake, Math.min(0.7, taken / 40));
    if (taken >= 20) this.elf.hold(HEAVY_HOLD);
    this.invulnerable = HERO.hurtInvulnerable;
    this.player.knockback(dirX, dirZ, knock);
    if (knock >= HEAVY_BLOW) this.magic.breakCharge('Your spell was broken!');
    this.hud.setHealth(Math.max(0, this.health));
    this.hud.flashHurt();
    this.sfx.hurt();
    this.events.push({ e: 'hurt', d: [q(dirX), q(dirZ)] });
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
      this.famSave(ico('familiar/ward'));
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
    if (id) this.skills.useSkill(id);
  }

  // ── Levels and the hero's skills ─────────────────────────────────────────────────────────────

  /** Experience for the party (a kill's score: shared by the hero and the familiar). */
  gainXp(amount: number): void {
    if (this.leveling.addXp(amount) > 0) this.levelUp();
    this.syncLevel();
  }

  private levelUp(): void {
    const lv = this.leveling.level;
    const p = this.player.position;
    this.banner(`${ico('items/star')} Level ${lv}${this.leveling.canLearn(this.heroClass) ? (this.mode === 'touch' ? ' · tap + on a skill' : this.player.byPad ? ' · ▼ to choose a skill' : ' · Shift + a skill’s key') : ''}`);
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
      keys: this.hud.actionBar.keys.map(keyLabel),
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
    this.questPanel.close();
    this.skillPanel.update(this.skillView());
    this.skillPanel.open();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  private toggleQuests(): void {
    if (this.state !== 'playing' || this.headless || this.practice || this.phase === 'shop') return;
    if (this.questPanel.isOpen) {
      this.closeQuests();
      return;
    }
    this.bagPanel.close();
    this.spellPanel.close();
    this.skillPanel.close();
    this.questPanel.show();
    this.showQuests();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  private closeQuests(): void {
    this.questPanel.close();
    if (this.state === 'playing' && !this.panelOpen) this.player.activate();
  }

  /** The tracker and the log; returns what the map marks. */
  private showQuests(): { x: number; z: number; tracked: boolean }[] {
    const p = this.player.position;
    const list = this.quests.log();
    const on = trackedQuest(list, this.tracking, p);
    const at = on?.at;
    const look = this.player.aimDirection(new THREE.Vector3());
    this.questPanel.track(list, on, at ? Math.hypot(at.x - p.x, at.z - p.z) : 0, at ? arrowTurn(p, look, at) : 0, this.time);
    this.questPanel.update(ROOMS[this.room].name, list, on, on?.id === this.tracking ? this.tracking : null, p);
    return list.flatMap((e) => (e.state === 'active' && e.at ? [{ ...e.at, tracked: e === on }] : []));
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
    this.skills.endSkillEffects();
    this.hud.toast('↺ Skill points reset', 0xffd36b);
    this.sfx.coin();
    this.showSkills();
  }

  /** The hero's skills on the action bar, at the levels they're at. */
  showSkills(): void {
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
    this.skills.showHardened();
    this.skills.showStored();
    this.syncLevel();
  }

  showDoubleShots(): void {
    if (this.heroClass === 'elf') this.hud.actionBar.setSlotCharges(KITS.elf.indexOf('doubleshot'), this.skills.doubleShots);
  }

  private showCooldowns(): void {
    KITS[this.heroClass].forEach((id, i) => this.hud.actionBar.setCooldown(i, id === 'reserve' && this.skills.stored.length ? 0 : this.cooldowns.share(id), this.cooldowns.of(id)));
  }

  /** Where an aimed skill lands: on the foe you aim at (within `range`), or `ahead` metres along the aim, short of walls. */
  aimedSpot(range: number, ahead: number): { x: number; z: number; foe: Enemy | null } {
    const p = this.player.position;
    const dir = this.player.aimDirection(this.aim);
    const alive = this.enemies.all.filter((s) => s.alive && !s.hidden);
    const i = pickAimTarget(p, dir.x, dir.z, alive, this.byThumb ? TOUCH_AIM_ASSIST_ANGLE : AIM_ASSIST_ANGLE, range);
    if (i >= 0) return { x: alive[i].x, z: alive[i].z, foe: alive[i] };
    const t = walkMap().raycast(p.x, p.z, p.x + dir.x * ahead, p.z + dir.z * ahead, 0.5) ?? 1;
    return { x: p.x + dir.x * ahead * t, z: p.z + dir.z * ahead * t, foe: null };
  }

  // ── Gear, the bag and the merchant ────────────────────────────────────────────────────────

  /** Max health: the hero's own, plus gear. */
  get maxHealth(): number {
    return HEROES[this.heroClass].hp + this.heroGear.maxHp + this.hardy;
  }

  /** A basic attack's damage with gear (and a charge's momentum): sometimes a critical (double) hit. */
  arrowDamage(): number {
    const base = this.plainHit();
    return Math.random() < this.heroGear.crit ? base * 2 : base;
  }

  /** The same without the luck. */
  private plainHit(): number {
    const might = this.powers.has('pierce') ? 1.5 : 1; // the Might power-up
    const preferred = this.weaponType() === HEROES[this.heroClass].preferred ? 1 + PREFERRED_BONUS : 1;
    return this.attack().damage * (1 + this.heroGear.damage) * (this.skills.momentum > 0 ? 1 + SKILL_VALUES.shieldcharge.buff : 1) * might * preferred;
  }

  /** The weapon type in hand (null: none). */
  weaponType(): WeaponType | null {
    return this.inv.gear.weapon?.weapon ?? null;
  }

  /** How the hero attacks: the weapon in hand decides (fists without one). */
  attack(): Attack {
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
    this.skills.endSkillEffects();
    this.cooldowns.clear();
    this.resources.maxStamina = RESOURCES.maxStamina + RACES[def.race].stamina;
    this.resources.stamina = this.resources.maxStamina;
    this.gear.refreshGear();
    this.showSkills();
    this.health = this.maxHealth;
    this.hud.setHealth(this.health);
  }

  // ── Loot ─────────────────────────────────────────────────────────────────────────────────────

  /** Scatters drops round (x, z): coin piles, monsters' parts, gear, scrolls and books. */
  private dropLoot(x: number, z: number, drops: Drop[]): void {
    for (const d of drops) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.6 + Math.random() * 1.2;
      const at = walkMap().nearestFloor(x + Math.cos(a) * r, z + Math.sin(a) * r);
      const spot = walkMap().clear(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.4) ? { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r } : at;
      if (d.kind === 'gold') this.pickups.spawn('gold', spot.x, spot.z, undefined, d.amount);
      else if (d.kind === 'part') this.pickups.spawn(`part_${d.part}`, spot.x, spot.z);
      else if (d.kind === 'scroll' || d.kind === 'book') {
        const from = this.spellbook.learnable.filter((k) => bookLevel(k) === d.book);
        // (Nothing left to learn: a few coins instead.)
        if (!from.length) this.pickups.spawn('gold', spot.x, spot.z, undefined, 25);
        else if (d.kind === 'book') this.pickups.spawn('book', spot.x, spot.z, undefined, d.book);
        else this.pickups.spawn(`scroll_${rollSpell(Math.random, from)}`, spot.x, spot.z);
      }
      else if (d.kind === 'item') this.pickups.spawn(`item_${d.rarity}`, spot.x, spot.z, undefined, 0, makeItem(Math.random, d.rarity, gearLevel(this.room, Math.random)));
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
    const part = partOf(c.type);
    if (part) {
      const { name, value } = PARTS[part];
      if (c.by === 1) this.famStats.gold += value;
      this.inv.addPart(part);
      this.numbers.show(name, c.x, 1.6, c.z, 'gold');
      this.events.push({ e: 'loot', k: 3, x: q(c.x), z: q(c.z), n: 1, t: name });
      this.sfx.pop();
      return;
    }
    const scroll = scrollSpell(c.type);
    if (scroll) {
      this.learnSpell(scroll, c.x, c.z);
      return;
    }
    if (c.type === 'book') {
      const book = c.amount as BookLevel;
      this.magic.shelf.push({ book, fresh: false });
      this.showBooks();
      const text = `📖 Magic Book ${book}: ${BOOK_LETTERS[book]} spells! ${this.mode === 'touch' ? 'Tap the spell book' : `Press ${keyLabel('KeyR')}`} to pick a spell`;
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
      this.skills.useScrap(c.x, c.z);
      return;
    }
    if (c.type in POWER_UPS) this.applyPowerUp(c.type as PowerUpType, c.by === 1);
  }

  /** A scroll read, or a book's spell picked: a new spell, or one raised a level. */
  learnSpell(k: SpellKey, x: number, z: number): void {
    const d = SPELLBOOK[k];
    const how = this.spellbook.learn(k);
    let text: string;
    if (how === 'mastered') {
      this.inv.addGold(50);
      this.hud.setGold(this.inv.gold);
      text = `${d.icon} ${d.name} is mastered: +50 ${ico('items/gold')}`;
    } else if (how === 'raised') text = `${d.icon} ${d.name} · level ${this.spellbook.level(k)}`;
    else text = `${d.icon} Learned ${d.name} · ${d.letters}`;
    this.banner(text);
    if (how === 'learned' && !this.spellbook.isActive(k)) this.hud.toast('No room for it now: change your active spells at the god of magic’s statue', 0xc79bff);
    if (isEnchant(k) && this.magic.enchants.has(k)) this.magic.enchantsChanged(k); // (its blocked share grew with it)
    const color = ELEMENT_COLOR[d.element];
    this.effects.burst(x, 1.2, z, new THREE.Color(color), 30, 6, 0.14);
    this.events.push({ e: 'loot', k: 1, x: q(x), z: q(z), n: 0, t: text });
    this.sfx.book();
    this.spellPanel.update(this.magic.spellView());
  }

  /** The badge on the spells button: how many books wait to be read. */
  showBooks(): void {
    this.hud.actionBar.setBooks(this.magic.shelf.length);
  }

  /** Chests open when the elf or the familiar steps up to them. */
  private openChests(collectors: readonly { x: number; z: number }[]): void {
    this.level.chests.forEach((c, i) => {
      if (this.chestsOpened & (1 << i)) return;
      if (!collectors.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < 2.4)) return;
      const first = !this.chestsOpened;
      this.chestsOpened |= 1 << i;
      this.dungeon.openChest(i);
      this.dropLoot(c.x, c.z + 1.6, [...chestLoot(this.room + 1, Math.random, c.detour).map((d) => (d.kind === 'gold' && this.gear.rules.has('key') ? { ...d, amount: d.amount * 2 } : d)), ...(first ? spellFind(this.room + 1, 'chest') : [])]);
      this.effects.burst(c.x, 1.2, c.z, new THREE.Color(0xffd34d), 34, 6, 0.14);
      this.events.push({ e: 'chest', i });
      this.hud.toast('🧰 A treasure chest!', 0xffd34d);
      this.sfx.chest();
    });
  }

  // ── Magic (spells.ts) ───────────────────────────────────────────────────────────────────────

  /** A panel over the game (the bag, the skills, the spells): it has the mouse. */
  get panelOpen(): boolean {
    return this.mapView.isOpen || this.bagPanel.isOpen || this.skillPanel.isOpen || this.spellPanel.isOpen || this.questPanel.isOpen;
  }

  /** Opens the exit door. */
  openDoor(): void {
    this.dungeon.setExitOpen(true);
    this.dungeon.beaconToExit();
    this.banner('The way is open!');
    if (this.level.outpost) this.minimap.forget(this.level.outpost.floor);
    this.hud.toast(this.level.outpost ? `↑ ${this.level.outpost.kind === 'dock' ? 'A secret passage' : 'The gate is open'}: ${OUTPOST_CALLS[this.level.outpost.kind]}` : '↑ The exit door is open, north of the guardian’s hall', 0xffe0a0);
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
    this.hud.setWave(this.sealPending ? '🔮 The exit door is sealed — your familiar must go to it' : this.riddle && !this.practice ? `🔮 Rune seal — your familiar is solving it (${this.sealSolved}/${SEAL_RIDDLES})` : runLabel(this.room, this.enemies.remaining, this.phase, this.enemies.boss?.bossName ?? null, this.dungeon.inOutpost, this.dungeon.ropeShown, this.dungeon.hidden));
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
      this.updateSearch(dt);
      this.gear.updateMerchant();
      if (this.phase === 'cleared' && this.dungeon.inExit(p.x, p.z)) {
        this.hud.actionBar.setPrompt(null);
        this.gear.levelHighlights();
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
      // The Ash King has had enough and is flying off: the spoils lie about — gather them, then finish when ready.
      this.phase = 'cleared';
      this.victoryPending = true;
      this.gateReady = false;
      this.dungeon.setExitOpen(true);
      this.dungeon.beaconToExit();
      this.shake = Math.max(this.shake, 0.6);
      this.events.push({ e: 'door' });
      this.banner('👑 The Ash King flies away!');
      this.sfx.dragonRoar();
      this.dungeon.ashStops = true;
      this.hud.toast('A golden gate rises — gather the spoils, then walk through it', 0xffd24a);
      this.sfx.door();
      this.sfx.wave();
      return;
    }
    this.phase = 'cleared';
    this.gear.callMerchant();
    if (this.dungeon.hidden) {
      // The throne room: no gate opens. The way on is behind a false wall (updateSearch).
      this.searched = 0;
      this.banner('👑 The chieftain has fallen!');
      this.tellBoth('No gate opens… but the banners stir: there’s a draught in here somewhere');
      this.sfx.calm();
    } else this.unlock();
  }

  private tellBoth(t: string, c = 0xffd9a0): void {
    this.hud.toast(t, c);
    this.events.push({ e: 'toast', t, c });
  }

  /** How long the party has looked for the way out of the throne room (s). */
  private searched = 0;

  /** Standing at the loose stones, free to push them? */
  get atFalseWall(): boolean {
    const e = this.level.exit;
    const p = this.player.position;
    return this.phase === 'cleared' && this.dungeon.hidden && !!e && Math.hypot(p.x - e.x, p.z - e.z - 2.4) < FALSE_WALL_REACH;
  }

  /** The hero pushes the loose stones: they grind down, and there are steps behind them. */
  pushFalseWall(): void {
    const e = this.level.exit;
    if (!e || !this.dungeon.hidden) return;
    this.dungeon.showPassage();
    this.effects.burst(e.x, 1.6, e.z + 1.8, new THREE.Color(0xb8aa98), 46, 5, 0.2);
    this.effects.ring(e.x, e.z + 2.4, 0xffe0a0, 3);
    this.shake = Math.max(this.shake, 0.35);
    this.sfx.land();
    this.unlock();
  }

  /** Nobody should be stuck: hints, plainer as time goes by. */
  private updateSearch(dt: number): void {
    if (!this.dungeon.hidden) return;
    const was = this.searched;
    this.searched += dt;
    const past = (t: number) => was < t && this.searched >= t;
    if (past(25)) this.tellBoth('The draught comes from the wall beside the throne');
    if (past(55)) this.tellBoth('Light shows round a crooked banner, on the right of the throne: push the stones behind it');
  }

  /** The way on: sealed with runes if the familiar is there to break them, else open. */
  private unlock(): void {
    // With a familiar along, runes seal the door: the familiar breaks the seal once it reaches it.
    if (this.companion.present && this.net?.familiarConnected) {
      this.sealPending = true;
      this.dungeon.beaconToExit(); // the light marks the sealed door
      this.banner('🔮 Runes seal the exit door');
      this.hud.toast('Your familiar must go to the door to break the seal', 0xc79bff);
      this.sfx.calm();
    } else this.openDoor();
  }

  heal(amount: number): void {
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
      if (!this.trying) this.hud.setProgress(reachRoom(this.room));
      this.wave = this.room + 1;
      this.arrows.clear();
      this.globs.clear();
      this.pickups.clear();
      this.zones = [];
    this.poisoned = 0;
      this.springPools.sync([], 0, 0);
      this.effects.clear();
      const e = this.dungeon.entry;
      this.player.spawn(e.x, e.z, 0);
      this.pack.arrive(e);
      this.turrets.clear();
      this.famGrudges.clear();
      if (this.companion.kind) this.companion.reset(e.x + 2.5, e.z + 0.5);
      if (this.dropsIn) this.player.dropIn(DROP_IN.high, DROP_IN.time);
      if (!this.onward) this.heal(this.maxHealth); // a fresh start in every level (an outpost has its fire)
      this.nextPickup = 8;
      this.cardSkip = false;
      if (!this.onward) this.hud.fade.set(true, this.room);
      this.saving.save('start');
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
      if (s.cry) {
        const { r, color } = s.cry;
        s.cry = null;
        this.effects.ring(s.x, s.z, new THREE.Color(color), r);
        this.effects.burst(s.x, s.radius + 0.8, s.z, new THREE.Color(color), 18, 6, 0.14);
        this.events.push({ e: 'ring', x: q(s.x), z: q(s.z), r, c: color });
      }
      if (!(s instanceof Monster) || !s.healPulse) continue;
      const h = s.healPulse;
      this.effects.ring(h.x, h.z, HEAL_GREEN, h.r);
      this.effects.burst(h.x, 1.5, h.z, new THREE.Color(HEAL_GREEN), 16, 4, 0.1);
      this.events.push({ e: 'ring', x: q(h.x), z: q(h.z), r: h.r, c: HEAL_GREEN });
    }
  }

  /** Out of the way at the last moment: stamina back, and the next shot is a strong one. */
  private closeOne(): void {
    const p = this.player.position;
    this.resources.addStamina(RUSH.stamina);
    this.word('Close one!', p.x, 2.9, p.z);
    this.effects.burst(p.x, 1.2, p.z, new THREE.Color(0xffb03a), 14, 3, 0.1);
    this.sfx.powerUp();
    this.lessons?.did('rush');
  }

  /** The lesson of the moment, if there's any (lessons.ts). */
  private teach(dt: number, playing: boolean): void {
    if (!this.lessons || !playing || this.phase === 'transition' || this.phase === 'shop') {
      this.coach.show('');
      return;
    }
    this.lessons.walk(this.player.motion.speed * dt);
    const kit = KITS[this.heroClass];
    const slot = kit.findIndex((id) => SKILLS[id].kind === 'active' && this.leveling.rank(id) > 0);
    const away = kit.findIndex((id) => CARRIES.includes(id) && this.leveling.rank(id) > 0);
    const m: Moment = {
      first: this.room === 0,
      fighting: this.phase === 'fight',
      bow: this.weaponType() === 'bow',
      skill: slot >= 0 ? { name: SKILLS[kit[slot]].name, key: keyLabel(this.hud.actionBar.keys[slot]) } : null,
      spell: this.spellbook.active[0] ?? null,
      away: away >= 0 ? { name: SKILLS[kit[away]].name, key: keyLabel(this.hud.actionBar.keys[away]) } : null,
    };
    const l = this.lessons.update(dt, m);
    this.coach.show(l ? lessonText(l, this.player.byPad ? 'pad' : this.mode === 'touch' ? 'touch' : 'keys', m) : '');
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
    // A blow at arm's length comes from where the foe stands, not over the edge of high ground; anything thrown, from where it lands.
    const near = !!s.from && Math.hypot(s.x - s.from.x, s.z - s.from.z) < s.from.r + 2.5;
    const clear = (q: { x: number; z: number }) => !outOfReach(near ? s.from! : s, q);
    if (s.both) for (const e of this.enemies.all) if (e.alive && !e.inert && !e.hidden && Math.hypot(e.x - s.x, e.z - s.z) <= s.r + e.radius) (this.enemies.wake(e), this.damage(e, 0, 0, s.both));
    if (s.zone) this.addHazard(s.zone === 'fire' ? ZONE_FIRE : s.zone === 'web' ? ZONE_WEB : ZONE_POISON, s.x, s.z, s.r * (s.zone === 'web' ? 1 : 0.85), this.whoStruck(s));
    for (const a of this.skills.helpers) if (clear(a) && Math.hypot(a.x - s.x, a.z - s.z) <= s.r + a.radius && !(s.from && this.magic.walledOff(s.from, a))) this.skills.hurtHelper(a, s.damage);
    const f = this.companion;
    if (f.able && f.kind && clear(f.position) && Math.hypot(f.position.x - s.x, f.position.z - s.z) <= s.r + FAMILIARS[f.kind].radius && !(s.from && this.magic.walledOff(s.from, f.position))) this.hurtFamiliar(s.damage);
    const p = this.player.position;
    const d = Math.hypot(p.x - s.x, p.z - s.z);
    const hits = d <= s.r + PLAYER_RADIUS && this.invulnerable === 0 && !this.player.dashing;
    if (!hits && this.adrenaline.missed(s.x, s.z, s.r + PLAYER_RADIUS)) this.closeOne();
    if (!clear(p)) return;
    if (s.from && (s.pull || Math.hypot(s.x - s.from.x, s.z - s.from.z) < s.from.r + 2.5) && this.magic.walledOff(s.from, p)) return; // a blow at arm's length, with a Rock Wall between
    if (hits) {
      const landed = this.hurtPlayer(s.damage, (p.x - s.x) / (d || 1), (p.z - s.z) / (d || 1), s.knock, this.whoStruck(s));
      if (!landed) return;
      if (s.slow) this.player.slow(s.slow.seconds, s.slow.factor);
      if (s.poison) {
        if (!this.poisoned) this.word('Poisoned!', p.x, 2.9, p.z);
        this.poisoned = Math.max(this.poisoned, s.poison.seconds);
        this.poisonDps = s.poison.dps;
        this.poisonBy = this.whoStruck(s);
      }
      if (s.pull && s.from && this.kingLeft <= 0) {
        // Dragged to arm's length of it.
        const [fx, fz] = [s.from.x - p.x, s.from.z - p.z];
        const far = Math.hypot(fx, fz) || 1;
        this.player.knockback(fx / far, fz / far, Math.max(0, far - s.from.r - 1.4) * PULL);
      }
    }
  }

  private bossState(): Snapshot['boss'] {
    const b = this.enemies.boss;
    return b ? { hp: Math.max(0, b.hp), max: b.maxHp, name: b.bossName!, r: b.bare ? '' : b.warded ? '50% 💀' : resistText(b.kind) } : null;
  }

  private telegraphTuples(): Snapshot['tels'] {
    return this.enemies.telegraphs.map((t) => (t.path ? [q(t.x), q(t.z), t.r, q(t.p), q(t.path.yaw), q(t.path.length)] : [q(t.x), q(t.z), t.r, q(t.p)]));
  }

  /** How long ago the level's guardian fell (s). */
  private sinceWon = 0;

  /** The hooded stranger: once in each level, after its guardian has fallen (in the lair: once the Ash King is gone). */
  private updateShade(dt: number): void {
    const p = this.player.position;
    this.shade.update(dt, p, this.time);
    const won = this.phase === 'cleared' && !this.enemies.all.some((s) => s.kind === 'ashking');
    this.sinceWon = won ? this.sinceWon + dt : 0;
    if (this.sinceWon < SHADE.after || this.shade.seen || this.practice || this.steps % 20 || this.dungeon.inside || this.dungeon.inOutpost || this.lookout || this.crossing) return;
    if (this.enemies.all.some((s) => s.alive && !this.enemies.isAsleep(s) && Math.hypot(s.x - p.x, s.z - p.z) < 24)) return;
    const look = this.camera.getWorldDirection(new THREE.Vector3());
    if (this.shade.appear(p, look.x, look.z, walkMap(), (at) => !this.dungeon.obstacles.some((o) => Math.hypot(o.x - at.x, o.z - at.z) < o.radius + 1) && !this.enemies.all.some((s) => s.alive && Math.hypot(s.x - at.x, s.z - at.z) < 8))) {
      this.sfx.shade();
      this.events.push({ e: 'shade' });
    }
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
    this.elf.setGuarded(false);
    this.elf.setPose('victory');
    this.score += Math.max(0, this.health) * VICTORY_SCORE_PER_HP; // a bonus for health left
    this.hud.setScore(this.score);
    const run = { score: this.score, wave: this.wave };
    const isBest = recordRun(run);
    this.hud.setProgress(recordWin(difficulty()));
    this.hud.bossBar.set(null);
    // First how it all ended, then the card.
    const card = () => {
      this.hud.showVictory(this.score, this.playTime, isBest);
      this.showHighlights(this.runTotals(), 'The whole run · victory!');
    };
    if (this.headless) card();
    else showEnd(document.getElementById('app') ?? document.body, endPages(this.deeds, this.heroClass, this.companion.kind), this.companion.kind, card);
    this.hud.setBest(loadBest() ?? run);
    this.sfx.wave();
    this.events.push({ e: 'banner', text: '👑 Victory!' });
    this.player.deactivate();
  }

  private gameOver(): void {
    if (this.magic.chanceLeft > 0) {
      this.magic.revive();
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
    this.elf.setGuarded(false);
    this.player.stopStepping();
    this.elf.setPose('dead');
    const run = { score: this.score, wave: this.wave };
    const isBest = recordRun(run);
    const friend = comfort(this.deeds, this.lastBlow, this.spellbook.known.map((k) => SPELLBOOK[k].school));
    this.hud.showGameOver(this.room + 1, ROOMS[this.room].name, this.score, isBest, friend);
    this.events.push({ e: 'toast', t: `${friend.who === 'fox' ? ico('quests/fox') : ico('items/gold')} “${friend.words}”`, c: 0xffd9a0 });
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
