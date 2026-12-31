import { FUSE, readStrike } from '../world/reacting';
import { sendAgain } from '../util/redraw';
import { CLINGS } from '../world/rope';
import { ico } from '../icons';
import { hillAt, storeyAt, standAt } from '../world/hills';
import { menuIcon } from '../ui/menuIcons';
import { sleepHidden } from '../util/matrices';
import * as THREE from 'three';
import { DragonVisual } from '../game/dragonVisual';
import { Ahead } from '../world/ahead';
import { Dungeon } from '../world/dungeon';
import { ROOMS } from '../world/rooms';
import { generateLevel, mapTint } from '../world/levelgen';
import { Minimap } from '../ui/minimap';
import { InventoryPanel } from '../ui/inventory';
import { Pack } from '../game/pack';
import { Turrets } from '../game/turrets';
import { SKILL_VALUES } from '../game/skills';
import { ALLY_KINDS, Ally, type AllyKind } from '../game/ally';
import { MOVES } from '../player/moves';
import { CLIMBS, wallAt } from '../player/climb';
import { ELEMENT_COLOR, SPELLBOOK, SPELL_KEYS } from '../game/spells';
import { MAX_LEVEL, levelFor, levelProgress } from '../game/progression';
import { CAGE_STATES, CAMP_STATUSES, FOX_STATES, KNIGHT_STATES, campTrackerLine, foxTrackerLine, knightTrackerLine, placeCampQuest, placeFoxQuest, placeKnightQuest, type CageState, type CampPlan, type FoxPlan, type KnightPlan } from '../game/quests';
import { KnightSite } from '../game/knight';
import { PING_KINDS, ULTIMATES } from '../game/teamplay';
import { PingMarkers, TidalWave } from '../game/teamfx';
import { CageSite } from '../game/cages';
import { annexAt, foxDoors, hasChest, inSight, partAt } from '../world/annexes';
import { LastFlame } from '../quests/crypt';
import { FoxKit, FoxSite } from '../game/fox';
import { DoorSite } from '../game/doorSite';
import { Shade } from '../game/shade';
import { HeroPortrait } from '../ui/heroPortrait';
import { PLACE_STATES, placeLine } from '../game/places';
import { inView, makeQuests, questLine, type SideQuest } from '../quests';
import { PlaceSite } from '../game/placeSite';
import { HEROES, HERO_CLASSES } from '../game/heroes';
import { WEAPON_TYPES } from '../game/items';
import type { InvState, StockEntry } from '../game/inventory';
import { TelegraphRings } from '../game/telegraph';
import { BeastVisual } from '../game/beastVisual';
import { ElementalVisual } from '../game/elementalVisual';
import type { Elf } from '../player/elf';
import type { FamiliarBody } from '../player/beasts';
import { BEAST_KIND_LIST, ELEMENTAL_KIND_LIST, type BeastKind, type ElementalKind, type MonsterKind } from '../game/enemies';
import { CAPTAIN, createMonsterVisual, type MonsterLook } from '../game/monsters';
import { Arrows } from '../game/arrows';
import { Globs, PROJECTILES, PROJECTILE_KINDS } from '../game/globs';
import { Pickups } from '../game/pickups';
import { Effects } from '../game/effects';
import { Sfx } from '../game/audio';
import { SpringPools } from '../game/zones';
import { HEALING } from '../game/balance';
import { POWER_UPS } from '../game/powerups';
import { FAMILIARS, FAMILIAR_KINDS, SPELLS, SPELL_IDS, pounceLanding, type FamiliarKind } from '../game/familiars';
import { POWER_CODES, WORDS, SLIME_KIND_CODES, SnapshotBuffer, type GameEvent, type Snapshot } from '../net/snapshot';
import type { FamiliarLink, FamiliarStatus } from '../net/client';
import { FamiliarHud } from './hud';
import { FamiliarBadge, downRoll } from '../game/famBadge';
import { FAMILIAR_MODES } from '../game/famlife';
import { DamageNumbers, NUMBER_CODES, RESISTED } from '../game/numbers';
import { SpellFx } from '../game/spellfx';
import { plainShadows } from '../game/sculpt';
import { AutoQuality } from '../ui/quality';
import { SpeedMeter } from '../ui/speed';
import { jadeRing } from '../game/parts/shared';
import { TITLE, MUSIC_ZONES } from '../game/songs';

const FOV = 45;
/** Third-person follow camera: always looking north, this far back (m) and this steep (radians). */
const FOLLOW_DISTANCE = 22; // (30% further back than it was: more of the level in view)
const FOLLOW_PITCH = 0.95;
const FOLLOW_LAG = 6; // higher = tighter follow
/** Screen-edge arrows (elf, boss) sit this far in from the edge (fraction of half the screen). */
const EDGE = 0.86;
/** …and stay clear of the top bar and the spell buttons (screen space, −1…1, y up). */
const EDGE_TOP = 0.8;
const EDGE_BOTTOM = -0.55;
const STEER_SEND_INTERVAL = 0.05; // joystick updates at 20 Hz (resent while held)
const STICK_RADIUS = 60; // px of drag for full speed
const STICK_DEAD_ZONE = 0.15;
const STUN_STAR = new THREE.Color(0xfff27a);
const CALM_PINK = new THREE.Color(0xffb8dc);
const SPRING_BLUE = new THREE.Color(0x8fe8f5);

/**
 * The familiar's tablet: a top-down view of the whole arena, drawn from the hero's snapshots.
 * Pick a creature, steer it with a virtual joystick (touch and drag anywhere), and tap the spell buttons to cast.
 * Runs no game logic itself — the hero's browser is the source of truth.
 */
export class FamiliarGame {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.5, 400);
  private readonly timer = new THREE.Timer();
  private dungeon: Dungeon;
  private readonly telegraph = new TelegraphRings();
  private readonly elf: Elf;
  private readonly bodies: Record<FamiliarKind, FamiliarBody>;
  private readonly badge = new FamiliarBadge();
  private readonly session: FamiliarLink;
  private readonly hud: FamiliarHud;
  private readonly buffer = new SnapshotBuffer(0.065, 0.25);
  /** Every enemy on screen, keyed by id: slimes and beasts draw differently. */
  private readonly slimes = new Map<number, MonsterLook>();
  private readonly arrows = new Arrows();
  private readonly globs = new Globs();
  private readonly pickups = new Pickups();
  private readonly pools = new SpringPools();
  private readonly effects = new Effects();
  private readonly magic = new SpellFx();
  private readonly sfx = new Sfx();
  private readonly shieldBubble: THREE.Mesh;
  private readonly famRing: THREE.Mesh;
  private readonly numbers = new DamageNumbers();
  private readonly quality: AutoQuality;
  private readonly speed: SpeedMeter;
  private frames = 0;
  /** The iguana's Jade Ward around the elf. */
  private readonly wardRing = jadeRing(SPELLS.ward.radius);
  private readonly rangeRing: THREE.Mesh;
  private readonly pounceMark: THREE.Mesh;
  private time = 0;
  /** Where the camera looks (eases after the familiar), and where it should be looking. */
  private readonly camFocus = new THREE.Vector3();
  /** How far up high ground the camera is (it glides over the edges). */
  private camUp = 0;
  /** How far down the rope the camera has gone with the climbers (m, negative), and is to go. */
  private camDown = 0;
  private camDownTo = 0;
  private readonly camGoal = new THREE.Vector3();
  private camPlaced = false;
  /** Pillars, trees and crystals that fade out when they stand between the camera and the creature. */
  /** The south wall and gate: half see-through while the creature is near it. */
  /** Off-screen pointers to the elf and the boss. */
  private readonly pointers: Record<'elf' | 'boss', { el: HTMLElement; at: THREE.Vector3 | null }> = {
    elf: { el: null!, at: null },
    boss: { el: null!, at: null },
  };
  /** The virtual joystick: where the finger went down, and the stick (direction × 0..1). */
  private stick: { id: number; ox: number; oy: number; x: number; z: number } | null = null;
  private lastSteerSent = -1;
  private joy!: { base: HTMLElement; knob: HTMLElement };
  private shownKind: FamiliarKind | null = null;
  private status: FamiliarStatus = 'connecting';
  private onFrame?: () => void;
  private minimap!: Minimap;
  private bagPanel!: InventoryPanel;
  private readonly portrait = new HeroPortrait();
  private invState: InvState | null = null;
  private shopStock: StockEntry[] | null = null;
  private lastPhase = '';
  private beaconMoved = false;
  private readonly pack = new Pack();
  private readonly turrets = new Turrets();
  /** Allies by kind and how many of that kind came before (three spirit wolves at once). */
  private readonly allies = new Map<string, Ally>();
  /** Q01 The Lantern Fox, placed from the level's seed like on the hero's browser. */
  /** The level's caves and buildings, in their order. */
  private sides: SideQuest[] = [];
  private doorSite: DoorSite | null = null;
  private places: { site: PlaceSite; opened: boolean; seen: boolean }[] = [];
  private fox: { plan: FoxPlan; kit: FoxKit; site: FoxSite } | null = null;
  /** Q03 Cages of the Orc Fort. */
  private camp: { plan: CampPlan; site: CageSite } | null = null;
  /** Team play: the familiar's pings, and the goldfish's wave while it rolls. */
  private readonly pings = new PingMarkers();
  private wave: TidalWave | null = null;
  /** Q02 The Knight Who Would Not Rest. */
  private knight: { plan: KnightPlan; site: KnightSite } | null = null;

  constructor(renderer: THREE.WebGLRenderer, root: HTMLElement, elf: Elf, bodies: Record<FamiliarKind, FamiliarBody>, session: FamiliarLink) {
    this.renderer = renderer;
    renderer.shadowMap.autoUpdate = false; // (see frame())
    this.quality = new AutoQuality(renderer, 50, true);
    plainShadows(true);
    this.speed = new SpeedMeter(root);
    this.elf = elf;
    this.bodies = bodies;
    this.session = session;
    this.dungeon = new Dungeon(this.scene, ROOMS[0], generateLevel({ ...ROOMS[0], layout: 'practice' }, 1), 1024);
    for (const b of Object.values(bodies)) {
      b.group.visible = false;
      sleepHidden(b.group);
    }
    this.minimap = new Minimap(root);
    this.bagPanel = new InventoryPanel(root, 'familiar');
    this.bagPanel.onAction = (req) => this.session.send({ type: 'inv', req });
    root.insertAdjacentHTML('beforeend', '<button type="button" class="bag-btn" data-f-bag hidden title="Bag">' + menuIcon('bag') + '</button>');
    const bagBtn = root.querySelector<HTMLElement>('[data-f-bag]')!;
    bagBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (this.bagPanel.isOpen) this.bagPanel.close();
      else {
        this.bagPanel.update(this.invState, this.shopStock);
        this.bagPanel.open();
      }
    });

    const additive = (color: number, opacity: number) =>
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.shieldBubble = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 2), additive(POWER_UPS.shield.color, 0.18));
    this.shieldBubble.visible = false;
    // A glowing ring under your creature so it's easy to find, and the reach of its area spell.
    this.famRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.3, 40).rotateX(-Math.PI / 2), additive(0xffffff, 0.7));
    this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.975, 1, 72).rotateX(-Math.PI / 2), additive(0xffffff, 0.28));
    // Where a pounce would land (wolf only).
    this.pounceMark = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.85, 6).rotateX(-Math.PI / 2), additive(0xd9cbb0, 0.6));
    for (const m of [this.famRing, this.rangeRing, this.pounceMark]) m.position.y = 0.06;
    this.famRing.visible = this.rangeRing.visible = this.pounceMark.visible = false;

    this.scene.add(this.pings.group, this.badge.group);
    this.scene.add(
      elf.group,
      ...Object.values(bodies).map((b) => b.group),
      this.pools.group,
      this.arrows.group,
      this.globs.group,
      this.pickups.group,
      this.effects.mesh,
      this.effects.rings,
      this.magic.group,
      this.shieldBubble,
      this.famRing,
      this.wardRing,
      this.numbers.group,
      this.rangeRing,
      this.pounceMark,
      this.telegraph.group,
    );

    this.hud = new FamiliarHud(root, session.code);
    root.insertAdjacentHTML('beforeend', '<div class="edge-arrow elf" hidden><span>🧝</span></div><div class="edge-arrow boss" hidden><span>⚔️</span></div>');
    this.pointers.elf.el = root.querySelector<HTMLElement>('.edge-arrow.elf')!;
    this.pointers.boss.el = root.querySelector<HTMLElement>('.edge-arrow.boss')!;
    this.hud.onStart = () => this.sfx.unlock();
    this.hud.onSetting = (c) => {
      this.sfx.unlock();
      if (c === 'sound') this.sfx.coin();
    };
    this.hud.onChoose = (kind, mode) => this.session.send({ type: 'choose', kind, mode });
    this.hud.onGrow = (i) => {
      this.session.send({ type: 'grow', i });
      this.sfx.powerUp();
    };
    this.hud.onSpell = (id) => this.session.send({ type: 'spell', id });
    this.hud.onParade = (kind) => this.session.send({ type: 'parade', kind });
    this.hud.onAnswer = (value) => this.session.send({ type: 'answer', value });
    this.hud.onRiddle = () => this.session.send({ type: 'riddle' });
    this.hud.onUltimate = () => this.session.send({ type: 'ultimate' });
    this.hud.onPing = (kind) => this.session.send({ type: 'ping', kind });
    bodies.crab.onStep = (s) => this.sfx.scuttle(s);
    bodies.wolf.onStep = (s) => this.sfx.scuttle(s * 0.6);
    bodies.capybara.onStep = (s) => this.sfx.footstep(s * 0.4);
    bodies.goldfish.onStep = (s) => this.sfx.scuttle(s * 0.5);
    bodies.iguana.onStep = (s) => this.sfx.footstep(s * 0.35);

    session.onSnapshot = (s) => this.receive(s);
    session.onStatus = (s) => this.setStatus(s);

    this.bindTouch(renderer.domElement);
    addEventListener('resize', () => this.resize());
    this.resize();
    this.setStatus('connecting');
  }

  setFrameHook(fn: () => void): void {
    this.onFrame = fn;
  }

  start(): void {
    this.renderer.setAnimationLoop((t) => this.frame(t));
  }

  private setStatus(s: FamiliarStatus): void {
    this.status = s;
    if (s === 'no-room' || s === 'room-full' || s === 'hero-left') this.hud.setBlocking(s, this.session.code);
    // After a (re)join, tell the hero which creature we are again.
    if (s === 'joined' && this.hud.chosen) this.session.send({ type: 'choose', kind: this.hud.chosen, mode: this.hud.mode });
    this.refreshStatusPill(this.buffer.latest);
  }

  private refreshStatusPill(latest: Snapshot | null): void {
    const s = this.status;
    let text: string | null = null; // a line at the top
    let rest: string | null = null; // or the whole screen, while there's nothing to do
    if (s === 'connecting') rest = 'Looking for the hero…';
    else if (s === 'reconnecting') rest = 'Reconnecting…';
    else if (s === 'unavailable') rest = 'Can’t reach the game. Still trying…';
    else if (s === 'hero-away') rest = 'The hero lost the connection. Waiting for them…';
    else if (this.making !== null) rest = 'Finding the way…';
    else if (s === 'joined' || s === 'open') {
      if (!latest || latest.state === 'ready') rest = 'Ready! The hero starts the game.';
      else if (latest.state === 'paused') rest = 'Shh… a little rest';
      else if (latest.state === 'over') text = `Game over on level ${latest.wave}, with ${latest.score} points. Waiting for the hero…`;
      else if (latest.state === 'won') text = `👑 Victory! ${latest.score} points. Waiting for the hero…`;
    }
    this.hud.setStatus(text);
    this.hud.setRest(rest, latest?.state === 'paused');
  }

  /** The level being made ready (its seed), and until then nothing of it is shown. */
  private making: number | null = null;
  private made: Ahead | null = null;

  /** A level nobody knew was coming: made a step at a time behind a card, so the tablet never stands still for long. */
  private async makeReady(index: number, seed: number): Promise<void> {
    if (this.making === seed) return;
    this.making = seed;
    this.made?.drop(this.scene); // (the hero has changed their mind)
    this.made = null;
    this.refreshStatusPill(this.buffer.latest);
    const pause = (ms = 20) => new Promise((done) => window.setTimeout(done, ms));
    let made: Ahead | null = null;
    try {
      await pause(60); // (the card shows first)
      const level = generateLevel(ROOMS[index], seed);
      await pause();
      if (this.making !== seed) return;
      made = this.made = new Ahead(ROOMS[index], level, 1024);
      // (Whatever the graphics card is still busy with after that, it does while playing.)
      await Promise.race([made.build(this.dungeon, this.renderer, this.scene, this.camera), pause(4000)]);
    } finally {
      if (this.making === seed) {
        this.ahead?.drop(this.scene);
        this.ahead = made;
        this.making = this.made = null;
        this.refreshStatusPill(this.buffer.latest);
      } else made?.drop(this.scene);
    }
  }

  private receive(s: Snapshot): void {
    // The hero walked into another room (or started over): build it.
    if (s.room !== ROOMS.indexOf(this.dungeon.room) || (s.lvl ?? 0) !== this.dungeon.level.seed) {
      if (!s.practice && ROOMS[s.room] && this.ahead?.level.seed !== s.lvl) return void this.makeReady(s.room, s.lvl ?? 0);
      if (this.making) return;
      this.loadRoom(s.room, s.lvl ?? 0, !!s.practice);
    }
    if (s.lb) this.dungeon.level.logs?.forEach((l, i) => {
      if (!(s.lb! & (1 << i)) || !this.dungeon.breakLog(l)) return;
      this.effects.burst(l.x, 0.5, l.z, new THREE.Color(0xb98a55), 30, 6, 0.18);
      this.sfx.slam();
    });
    this.buffer.push(s, performance.now() / 1000);
    if (s.ev.length) {
      const events = s.ev;
      window.setTimeout(() => this.playEvents(events), this.buffer.delay * 1000); // (in step with what's shown)
    }
    this.hud.update(s);
    this.refreshStatusPill(s);
  }

  private propSound(code: number): void {
    const kind = this.dungeon.level.props[readStrike(code).i]?.kind;
    if (kind === 'boiler') {
      this.sfx.steam();
      window.setTimeout(() => this.sfx.burst(), FUSE * 1000);
    } else if (kind === 'tent') this.sfx.burst();
    else if (kind === 'stalagmite') this.sfx.rocks();
    else this.sfx.clang();
  }

  private playEvents(events: GameEvent[]): void {
    const famColor = new THREE.Color(this.shownKind ? FAMILIARS[this.shownKind].color : 0xffffff);
    for (const ev of events) {
      switch (ev.e) {
        case 'hang':
          this.dungeon.hangings.strike(ev.i);
          this.sfx.hung(this.dungeon.hangings.all[ev.i]?.h.kind === 'bell');
          break;
        case 'prop':
          this.dungeon.reacting.strike(ev.i);
          this.propSound(ev.i);
          break;
        case 'shade':
          this.sfx.shade();
          break;
        case 'splat':
          this.effects.burst(ev.x, ev.big ? 1.25 : 0.7, ev.z, new THREE.Color(ev.c), ev.big ? 40 : 22, ev.big ? 8 : 6);
          this.sfx.splat(ev.big);
          break;
        case 'hit':
          this.effects.burst(ev.x, 0.8, ev.z, new THREE.Color(ev.c), ev.h ? 16 : 6, ev.h ? 6 : 4, 0.12);
          break;
        case 'glob':
          this.effects.burst(ev.x, 1, ev.z, new THREE.Color(PROJECTILES[PROJECTILE_KINDS[ev.k ?? 0] ?? 'acid'].color), 10, 4, 0.12);
          break;
        case 'spit':
          this.sfx.spit();
          break;
        case 'spell':
          this.playSpell(SPELL_IDS[ev.id], ev.x, ev.z, famColor, ev.h ?? 0, ev.d ?? 0);
          break;
        case 'bite':
          this.currentBody()?.pinch();
          this.sfx.hit();
          break;
        case 'land':
          this.effects.ring(ev.x, ev.z, 0xd9cbb0, 2.2);
          this.effects.burst(ev.x, 0.3, ev.z, new THREE.Color(0xb8a98f), 16, 4, 0.12);
          this.sfx.land();
          break;
        case 'heal':
          this.effects.burst(ev.x, 1.2, ev.z, new THREE.Color(0xff4d5e), 14, 4, 0.12);
          this.hud.popups.toast(`${ico('familiar/spring')} +${HEALING.spring} HP`, 0x8fe8f5);
          this.sfx.powerUp();
          break;
        case 'poof':
          this.effects.burst(ev.x, 0.6, ev.z, famColor, 30, 5, 0.14);
          this.effects.ring(ev.x, ev.z, famColor, 2.5);
          break;
        case 'pickup': {
          const def = POWER_UPS[POWER_CODES[ev.p] ?? 'multishot'];
          this.effects.burst(ev.x, ev.fam ? 0.8 : 1.1, ev.z, new THREE.Color(def.color), 18, 5, 0.12);
          if (ev.fam) break; // the hero's own event follows with the toast and sound
          this.hud.popups.toast(`${def.icon} ${def.label}!`, def.color);
          this.sfx.powerUp();
          break;
        }
        case 'hurt':
          this.hud.popups.flashHurt();
          this.sfx.hurt();
          if (ev.d) this.elf.flinch(...ev.d);
          break;
        case 'shield':
          this.effects.burst(ev.x, 1.2, ev.z, new THREE.Color(POWER_UPS.shield.color), 24, 6, 0.14);
          this.sfx.shieldBreak();
          break;
        case 'banner':
          this.hud.popups.banner(ev.text);
          break;
        case 'combo':
          this.hud.combo(ev.n);
          this.effects.burst(ev.x, 2, ev.z, new THREE.Color(0xffe066), 26, 6, 0.12);
          this.effects.ring(ev.x, ev.z, new THREE.Color(0xffe066), 2);
          this.sfx.coin();
          break;
        case 'toast':
          this.hud.popups.toast(ev.t, ev.c);
          this.sfx.powerUp();
          break;
        case 'ping': {
          const kind = PING_KINDS[ev.k];
          if (!kind) break;
          this.pings.add(kind, ev.x, ev.z);
          this.sfx.calm();
          break;
        }
        case 'fam':
          this.hud.famHurt(ev.k);
          this.effects.burst(ev.x, 0.8, ev.z, famColor, ev.k ? 26 : 8, 4, 0.1);
          if (ev.k === 2) this.sfx.powerUp();
          else this.sfx.hurt();
          break;
        case 'ult': {
          const kind = FAMILIAR_KINDS[ev.k];
          if (kind === 'goldfish') {
            this.wave?.group.removeFromParent();
            this.wave = new TidalWave(ev.x, ev.z, ev.h, ULTIMATES.goldfish.seconds);
            this.scene.add(this.wave.group);
          }
          this.effects.burst(ev.x, 1, ev.z, new THREE.Color(kind ? FAMILIARS[kind].color : 0xffffff), 50, 8, 0.16);
          this.sfx.wave();
          break;
        }
        case 'card': {
          const { e: _e, ...card } = ev;
          this.hud.showHighlights(card);
          break;
        }
        case 'slam': {
          const red = new THREE.Color(0xc0303a);
          this.effects.ring(ev.x, ev.z, red, ev.r);
          this.effects.burst(ev.x, 0.4, ev.z, red, 40, 8, 0.18);
          this.sfx.land();
          break;
        }
        case 'riddle':
          this.hud.riddleResult(ev.ok === 1, ev.done === 1);
          if (ev.ok) this.sfx.powerUp();
          else this.sfx.hurt();
          break;
        case 'ring':
          this.effects.ring(ev.x, ev.z, ev.c, ev.r);
          this.effects.burst(ev.x, 1.5, ev.z, new THREE.Color(ev.c), 16, 4, 0.1);
          break;
        case 'num':
          this.numbers.show(ev.n, ev.x, ev.y, ev.z, NUMBER_CODES[ev.k % RESISTED] ?? 'hit', ev.k >= RESISTED);
          break;
        case 'meteor':
          this.magic.meteor(ev.x, ev.z, ev.r, ev.t);
          this.sfx.meteor();
          break;
        case 'wave':
          this.magic.wave(ev.x, ev.z, ev.h, ev.w, ev.l, !!ev.i);
          this.sfx.tidal();
          break;
        case 'storm':
          this.magic.storm(this.elf.group.position, ev.r, ev.t, !!ev.i);
          this.sfx.storm(ev.t);
          break;
        case 'gust':
          this.magic.gust(ev.x, ev.z, ev.h, ev.r);
          this.sfx.gust();
          break;
        case 'skydrop':
          this.magic.skyDrop(ev.x, ev.z, ev.r, ev.t);
          this.sfx.updraft(ev.t);
          break;
        case 'rocks':
          this.magic.rockWall(ev.i, Array.from({ length: ev.p.length / 2 }, (_, k) => ({ x: ev.p[k * 2], z: ev.p[k * 2 + 1] })), ev.t);
          this.sfx.rocks();
          break;
        case 'smash':
          this.magic.smashWall(ev.i);
          this.sfx.shatter();
          break;
        case 'petrify':
          this.magic.petrify(ev.x, ev.z, ev.r);
          this.sfx.petrify();
          break;
        case 'shatter':
          this.magic.shatter(ev.x, ev.z, ev.r);
          this.sfx.shatter();
          break;
        case 'manablast':
          this.magic.manaBlast(ev.x, ev.z, ev.r);
          this.sfx.manaBlast();
          break;
        case 'claws':
          if (ev.me) this.elf.shoot();
          this.magic.claws(ev.x, ev.z, ev.h, ev.r, ev.a, 1);
          this.sfx.claws();
          break;
        case 'roar':
          this.magic.roar(ev.x, ev.z, ev.r, ev.c);
          if (!ev.q) this.sfx.bearRoar();
          break;
        case 'crack':
          this.magic.crack(ev.x, ev.z, ev.h, ev.r);
          this.sfx.slam();
          break;
        case 'steam':
          this.magic.steam(ev.x, ev.z, ev.h, ev.r, SKILL_VALUES.steamblast.arc);
          this.sfx.steam();
          break;
        case 'blink':
          this.magic.blink(ev.x, ev.z, ev.x2, ev.z2);
          this.sfx.blink();
          break;
        case 'flash':
          this.magic.flash(ev.x, ev.z, ev.r);
          this.sfx.flash();
          break;
        case 'revive':
          this.magic.revive(ev.x, ev.z, ev.r);
          this.sfx.revive();
          break;
        case 'strike':
          this.magic.strike(ev.x, ev.z, !!ev.b);
          this.sfx.thunder(!!ev.b);
          break;
        case 'freeze':
          this.magic.freeze(ev.x, ev.z, ev.r, ev.t);
          break;
        case 'zap':
          this.magic.zap(ev.x, ev.z, ev.x2, ev.z2);
          break;
        case 'move':
          if (MOVES[ev.k]) this.elf.act(MOVES[ev.k]);
          break;
        case 'word':
          if (WORDS[ev.w]) this.numbers.show(WORDS[ev.w], ev.x, ev.y, ev.z, ev.w === 0 ? 'big' : 'gold');
          break;
        case 'door':
          this.sfx.door();
          this.hud.popups.toast('↑ The exit door is open', 0xffe0a0);
          break;
        case 'burst':
          this.effects.burst(ev.x, 1.1, ev.z, new THREE.Color(ev.c), ev.n, 5, 0.12);
          break;
        case 'loot':
          if (ev.k === 2 && ev.t) {
            this.hud.popups.toast(ev.t, 0xffd24a);
            this.sfx.powerUp();
          } else if (ev.k === 3 && ev.t) {
            this.numbers.show(ev.t, ev.x, 1.6, ev.z, 'gold');
            this.sfx.pop();
          } else if (ev.k === 0) {
            this.numbers.show(ev.n, ev.x, 1.6, ev.z, 'gold');
            this.sfx.coin();
          } else {
            this.effects.burst(ev.x, 1.2, ev.z, new THREE.Color(0xc79bff), 30, 6, 0.14);
            this.sfx.book();
          }
          break;
        case 'ambush':
          this.effects.burst(ev.x, 1.2, ev.z, new THREE.Color(0xcfe8d8), 30, 5, 0.14);
          this.hud.popups.toast('⚰️ The dead rise!', 0xcfe8d8);
          break;
        case 'note':
          this.hud.popups.toast(ev.t, 0x9fe0ff);
          break;
        case 'chest':
          this.sfx.chest();
          this.hud.popups.toast('🧰 A treasure chest!', 0xffd34d);
          break;
        case 'twang':
          break; // the bow is the hero's sound; keep the tablet calmer
      }
    }
  }

  private playSpell(id: (typeof SPELL_IDS)[number] | undefined, x: number, z: number, color: THREE.Color, heading: number, reach: number): void {
    if (!id) return;
    const spell = SPELLS[id];
    this.currentBody()?.pinch();
    switch (id) {
      case 'burst':
        this.effects.ring(x, z, color, spell.radius);
        this.effects.burst(x, 0.8, z, color, 30, 7, 0.14);
        this.effects.burst(x, 1.5, z, STUN_STAR, 12, 5, 0.1);
        this.sfx.burst();
        break;
      case 'shell': {
        const h = this.buffer.latest?.hero;
        if (h) this.effects.burst(h.x, 1.2, h.z, new THREE.Color(POWER_UPS.shield.color), 24, 5, 0.12);
        this.hud.popups.toast(`${ico('familiar/shell')} Shell Shield!`, POWER_UPS.shield.color);
        this.sfx.powerUp();
        break;
      }
      case 'spring':
        this.effects.ring(x, z, SPRING_BLUE, spell.radius);
        this.effects.burst(x, 0.4, z, SPRING_BLUE, 20, 4, 0.1);
        this.sfx.spring();
        break;
      case 'calm':
        this.effects.ring(x, z, CALM_PINK, spell.radius);
        this.effects.burst(x, 1, z, CALM_PINK, 30, 5, 0.12);
        this.sfx.calm();
        break;
      case 'pounce':
        this.effects.burst(x, 0.3, z, new THREE.Color(0xb8a98f), 10, 3, 0.1);
        this.sfx.whoosh();
        break;
      case 'bubble':
        this.sfx.bubble();
        break;
      case 'tongue':
        for (let i = 1; i <= 8; i++) this.effects.burst(x + (Math.sin(heading) * reach * i) / 8, 0.7, z + (Math.cos(heading) * reach * i) / 8, new THREE.Color(0xff7aa8), 3, 1.5, 0.08);
        this.sfx.whoosh();
        break;
      case 'ward':
        this.sfx.spring();
        break;
      case 'jet':
        for (let i = 1; i <= 6; i++) this.effects.burst(x + Math.sin(heading) * i * 1.15, 0.7, z + Math.cos(heading) * i * 1.15, new THREE.Color(0x5cc4ff), 8, 3 + i * 0.3, 0.12);
        this.sfx.jet();
        break;
      case 'howl':
        this.effects.ring(x, z, 0x9fd0ff, spell.radius);
        this.effects.burst(x, 1.2, z, new THREE.Color(0x9fd0ff), 30, 6, 0.12);
        this.sfx.howl();
        break;
    }
  }

  /** The next level, built while the party rests in the outpost. */
  private ahead: Ahead | null = null;
  private gateSeen = false;

  /** The outpost beyond the gate: opened, reached, and meanwhile the next level made ready. */
  private syncOutpost(s: Snapshot, dt: number): void {
    const o = this.dungeon.level.outpost;
    if (!o || s.lvl !== this.dungeon.level.seed) return;
    if (this.dungeon.exitTarget === 1 && !this.gateSeen) {
      this.gateSeen = true;
      this.minimap.forget(o.floor);
    }
    if (s.op && !this.dungeon.inOutpost) this.dungeon.enterOutpost();
    if (s.wo) this.dungeon.showRope();
    if (s.nx && !this.ahead && this.making === null && ROOMS[s.nx[0]]) this.ahead = new Ahead(ROOMS[s.nx[0]], generateLevel(ROOMS[s.nx[0]], s.nx[1]), 1024);
    this.ahead?.step(dt, this.dungeon, this.renderer, this.scene, this.camera);
  }

  /** The caves and buildings as the hero's side has them; returns their tracker lines. */
  private showSides(s: Snapshot, dt: number): { text: string; done: boolean }[] {
    if (!s.sq || s.lvl !== this.dungeon.level.seed) return [];
    const at = s.fam ?? s.hero;
    return this.sides.flatMap((q, i) => {
      const t = s.sq![i];
      if (!t) return [];
      q.stage = t[0];
      q.read(t.slice(1));
      q.group.visible = inView(q, at);
      if (q.group.visible) q.draw(dt, this.time);
      if (q instanceof LastFlame && q.group.visible) this.dungeon.lamplight(q.light(at), q.plot.spots.map((_, k) => !!(q.lit & (1 << k))), q.stage === 2);
      const line = questLine(q, at) ?? questLine(q, s.hero);
      return line ? [line] : [];
    });
  }

  private showPlaces(s: Snapshot, dt: number): { text: string; done: boolean }[] {
    const { level, map } = this.dungeon;
    const { an } = s;
    if (!an || !level.annexes || s.lvl !== level.seed) return [];
    const cave = map.row(level.annexes[0].box.z0);
    const here = annexAt(level, s.hero.x, s.hero.z);
    this.minimap.setPart(partAt(level, s.hero.x, s.hero.z));
    return level.annexes.flatMap((a, i) => {
      const [code, foes, prize, seen, eggs] = an.slice(i * 5, i * 5 + 5);
      const view = seen & 1;
      if (seen & 2) this.dungeon.millRuns = true;
      const state = PLACE_STATES[code] ?? 'unknown';
      const p = this.places[i];
      p.site.update(state, prize === 1, view === 1, eggs, a === here, dt, this.time);
      if (prize && !p.opened) {
        p.opened = true;
        if (hasChest(a.kind)) this.dungeon.openPrize(a.kind);
      }
      if (view && !p.seen) {
        p.seen = true;
        this.minimap.showAll(0, cave);
      }
      let left = 0;
      for (let b = eggs; b; b >>= 1) left += b & 1;
      const line = placeLine(a.kind, state, foes, prize === 1, left, a === here);
      return line ? [line] : [];
    });
  }

  /** Builds the hero's current level from its seed (the same generator gives the same level). */
  private loadRoom(index: number, seed: number, practice: boolean): void {
    const room = ROOMS[index];
    if (!room) return;
    this.made?.drop(this.scene);
    this.making = this.made = null;
    this.dungeon.dispose(this.scene);
    const level = this.ahead?.level.seed === seed && !practice ? this.ahead.level : generateLevel(practice ? { ...room, layout: 'practice' } : room, seed);
    if (this.ahead?.level.seed === seed && !practice) this.dungeon = this.ahead.take(this.scene);
    else {
      this.ahead?.drop(this.scene);
      this.dungeon = new Dungeon(this.scene, room, level, 1024);
    }
    this.ahead = null;
    sendAgain(this.renderer);
    this.quality.settle();
    this.frames = 0; // (its first picture needs its shadows)
    this.camera.far = Math.max(400, this.dungeon.viewFar);
    this.camera.updateProjectionMatrix();
    this.gateSeen = false;
    // The level's quests.
    for (const q of this.sides) q.dispose();
    this.sides = practice ? [] : makeQuests(level, true);
    for (const q of this.sides) this.scene.add(q.group);
    this.pools.prepare();
    this.doorSite?.dispose();
    this.doorSite = new DoorSite(level.annexes);
    this.scene.add(this.doorSite.group);
    for (const p of this.places) p.site.dispose();
    this.places = (level.annexes ?? []).map((a) => {
      const site = new PlaceSite(a);
      this.scene.add(site.group);
      return { site, opened: false, seen: false };
    });
    if (this.fox) {
      this.scene.remove(this.fox.kit.group);
      this.fox.site.dispose();
      this.fox = null;
    }
    if (this.camp) {
      this.camp.site.dispose();
      this.camp = null;
    }
    if (this.knight) {
      this.knight.site.dispose();
      this.knight = null;
    }
    const knightPlan = practice ? null : placeKnightQuest(level, room, seed);
    if (knightPlan) {
      const site = new KnightSite(knightPlan);
      this.scene.add(site.group);
      this.knight = { plan: knightPlan, site };
    }
    const campPlan = practice ? null : placeCampQuest(level, room, seed);
    if (campPlan) {
      const site = new CageSite(campPlan);
      this.scene.add(site.group);
      this.camp = { plan: campPlan, site };
    }
    const plan = practice ? null : placeFoxQuest(level, room, seed);
    if (plan) {
      const kit = new FoxKit(plan.kit.x, plan.kit.z);
      kit.setDen(plan.den);
      const site = new FoxSite(plan, foxDoors(level));
      this.scene.add(kit.group, site.group);
      this.fox = { plan, kit, site };
    }
    // Drop everything from the old level.
    for (const v of this.slimes.values()) this.scene.remove(v.group);
    this.slimes.clear();
    this.effects.clear();
    this.camPlaced = false; // snap to the new level's spot instead of gliding across
    this.minimap.setLevel(this.dungeon.level.map, mapTint(this.dungeon.level));
    this.beaconMoved = false;
    this.resize();
  }

  private currentBody(): FamiliarBody | null {
    return this.shownKind ? this.bodies[this.shownKind] : null;
  }

  private frame(timestamp: number): void {
    if (this.quality.skips(timestamp)) return;
    this.timer.update(timestamp);
    const dt = Math.min(this.timer.getDelta(), 0.1);
    this.time += dt;
    this.dungeon.heroUp = this.elf.group.position.y;
    this.dungeon.update(this.time, dt, this.camFocus);
    this.sfx.setAmbience(0, 0, dt); // no constant fire hiss on the tablet
    const s = this.buffer.sample(performance.now() / 1000);
    if (s) this.apply(s, dt);
    this.effects.update(dt);
    this.magic.update(dt, this.camera.position);
    this.numbers.update(dt);
    this.pings.update(dt, this.time);
    if (this.wave) {
      this.wave.update(dt);
      if (this.wave.done) {
        this.wave.group.removeFromParent();
        this.wave = null;
      }
    }
    this.quality.frame(dt);
    this.speed.frame(dt, this.renderer, () => `${this.quality.state} · ${Math.round(this.buffer.delay * 1000)} ms behind the hero`);
    // The tablet plays the same music as the hero.
    const latest = this.buffer.latest;
    this.sfx.music.play(latest && latest.state !== 'ready' ? latest.room : TITLE, MUSIC_ZONES[latest?.mz ?? 0] ?? 'normal');
    this.sfx.music.update();
    this.updateStick();
    this.updateCamera(dt);
    this.dungeon.fadeBetween(this.camera.position, this.camFocus, dt);
    for (const v of this.slimes.values()) if (v instanceof DragonVisual) v.clearView(this.camera.position, this.camFocus, dt);
    if (this.bagPanel.isOpen && this.bagPanel.picture) this.portrait.draw(this.renderer, this.elf.group, this.bagPanel.picture);
    // Shadows are nearly half of what there is to draw: every other frame is enough.
    this.renderer.shadowMap.needsUpdate = this.frames++ % 2 === 0;
    this.renderer.render(this.scene, this.camera);
    this.updatePointers();
    this.onFrame?.();
  }

  private heroPose: 'none' | 'dead' | 'victory' = 'none';
  private readonly shade = new Shade();

  private apply(s: Snapshot, dt: number): void {
    // The hero's look (which hero), and the Wildkeeper's animals.
    const hero = HERO_CLASSES[s.hero.c ?? 0] ?? 'elf';
    if (hero !== this.elf.hero) {
      this.elf.setHeroClass(hero);
      this.pointers.elf.el.innerHTML = `<span>${hero === 'elf' ? '🧝' : HEROES[hero].icon}</span>`;
    }
    this.bagPanel.hero = hero;
    this.elf.setWeapon(WEAPON_TYPES[s.hero.wt ?? -1] ?? null);
    const pose = s.state === 'over' ? 'dead' : s.state === 'won' ? 'victory' : 'none';
    if (pose !== this.heroPose) this.elf.setPose((this.heroPose = pose));
    if (!this.pack.group.parent) this.scene.add(this.pack.group, this.turrets.group);
    this.pack.show(s.pack ?? [], dt, this.time);
    if (this.turrets.show(s.tu ?? [], dt)) this.sfx.pop();
    this.elf.setBear(s.hero.wb === 1);
    this.elf.setRobot(s.hero.rb !== undefined, s.hero.rb);
    this.elf.setGiant(s.hero.mk === 1);
    const here = new Set<string>();
    const counted = new Map<AllyKind, number>();
    for (const t of s.allies ?? []) {
      const kind = ALLY_KINDS[t[0]];
      if (!kind) continue;
      const n = counted.get(kind) ?? 0;
      counted.set(kind, n + 1);
      const key = `${kind}#${n}`;
      here.add(key);
      let a = this.allies.get(key);
      if (!a) {
        a = new Ally(kind, t[1], t[2], 1);
        this.allies.set(key, a);
        this.scene.add(a.group);
      }
      a.show(t, dt, this.time);
    }
    for (const [key, a] of this.allies)
      if (!here.has(key)) {
        this.scene.remove(a.group);
        this.allies.delete(key);
      }
    // Quests: the fox kit and its places, and the tracker.
    const lines: { text: string; done: boolean }[] = [];
    if (!this.shade.group.parent) this.scene.add(this.shade.group);
    this.shade.showFrom(s.sd, this.time);
    this.dungeon.ashStops = !!s.ns;
    this.dungeon.hangings.showFallen(s.hg ?? 0);
    if (s.pb) this.dungeon.reacting.show(s.pb);
    const fs = s.fox && this.fox ? FOX_STATES[s.fox[0]] : null;
    if (this.fox && fs) {
      this.fox.kit.showFrom(s.fox!.slice(1), fs, dt, this.time);
      this.fox.site.update(fs, dt, this.time);
      const line = foxTrackerLine(fs, Math.hypot(s.fox![1] - this.fox.plan.den.x, s.fox![2] - this.fox.plan.den.z));
      if (line && !(fs === 'home' && this.places.length)) lines.push(line);
    }
    lines.push(...this.showSides(s, dt), ...this.showPlaces(s, dt));
    if (this.knight && s.knight) {
      const state = KNIGHT_STATES[s.knight[0]] ?? 'sleeping';
      this.knight.site.update(state, s.knight[1], -1, s.knight[2], dt, this.time);
      const line = knightTrackerLine({ state, runes: s.knight[1] });
      if (line) lines.push(line);
    }
    if (this.camp && s.camp) {
      const [status, alarmLeft, hornsDown, ...rest] = s.camp;
      const cages = rest.slice(0, 3).map((k) => CAGE_STATES[k] ?? 'shut') as [CageState, CageState, CageState];
      this.camp.site.update(cages, rest.slice(3, 6), dt, this.time);
      const open = cages.filter((c) => c === 'open').length;
      const late = CAMP_STATUSES[status] === 'done' ? cages.filter((c) => c !== 'open').length : 0;
      const line = campTrackerLine({ status: CAMP_STATUSES[status] ?? 'unknown', cages, alarmLeft, freedDirect: open, freedLate: late }, hornsDown);
      if (line) lines.push(line);
    }
    this.hud.setQuests(lines);
    // Team play: the power meter on the ultimate button, and the King Crab's size.
    this.hud.setMeter(s.pw ?? 0, this.shownKind);
    const crab = s.ult && FAMILIAR_KINDS[s.ult[0]] === 'crab' ? s.ult[1] : 1;
    this.currentBody()?.group.scale.setScalar(crab);
    // The party's level (shared with the elf).
    const xp = s.lv?.[0] ?? 0;
    this.hud.setXp(levelFor(xp), levelProgress(xp), MAX_LEVEL);
    // The shared bag and the merchant (opens by itself while the hero trades).
    if (s.inv) {
      this.invState = s.inv;
      this.elf.setGear(s.inv.gear);
    }
    if (s.shop) this.shopStock = s.shop;
    if (s.phase !== 'shop') this.shopStock = null;
    if (s.phase !== this.lastPhase) {
      if (s.phase === 'shop' && this.hud.mode !== 'little') this.bagPanel.open();
      else if (this.lastPhase === 'shop') this.bagPanel.close();
      this.lastPhase = s.phase;
    }
    if (s.inv || s.shop || s.phase !== 'shop') this.bagPanel.update(this.invState, this.shopStock, '', s.note ?? '');
    const bagBtn = document.querySelector<HTMLElement>('[data-f-bag]');
    const showBag = (s.state === 'playing' || s.state === 'paused') && !s.practice;
    if (bagBtn && bagBtn.hidden === showBag) bagBtn.hidden = !showBag;
    // Chests the hero's side has opened.
    for (let i = 0; i < this.dungeon.level.chests.length; i++) if ((s.ch ?? 0) & (1 << i)) this.dungeon.openChest(i);
    for (const i of s.amb ?? []) this.dungeon.openSarcophagus(i);
    if (s.mt) this.dungeon.pitchTent(s.mt[0], s.mt[1]);
    if (s.sh) this.dungeon.raiseShrine(s.sh[0], s.sh[1]);
    const beaten = s.phase === 'cleared' || s.phase === 'shop';
    if (beaten && !s.hid && s.lvl === this.dungeon.level.seed) this.dungeon.showPassage();
    const e = this.dungeon.way; // (in the lair: the gate home, once the Ash King falls)
    const bossHall = this.dungeon.level.halls.find((hh) => hh.kind === 'boss');
    this.minimap.setVisible(!s.practice && (s.state === 'playing' || s.state === 'paused'));
    const cave = annexAt(this.dungeon.level, s.hero.x, s.hero.z);
    const taken = cave ? s.an?.[this.dungeon.level.annexes!.indexOf(cave) * 5 + 2] === 1 : false;
    if (cave) this.minimap.update(dt, { hero: { x: s.hero.x, z: s.hero.z, facing: s.hero.f }, familiar: s.fam, exit: { ...cave.doors[taken ? cave.doors.length - 1 : 0].in, open: true }, chests: taken || !hasChest(cave.kind) ? [] : [cave.prize], goal: taken ? null : cave.prize, pings: this.pings.list() });
    else this.minimap.update(dt, {
      hero: { x: s.hero.x, z: s.hero.z, facing: s.hero.f },
      familiar: s.fam,
      exit: e && (this.dungeon.level.exit || beaten) ? { x: e.x, z: e.z, open: beaten && !s.rid } : null,
      chests: this.dungeon.level.chests,
      boss: bossHall && s.phase === 'fight' ? bossHall : null,
      landmarks: [...this.dungeon.level.landmarks, ...(this.dungeon.level.annexes ?? []).filter((a) => inSight(a.kind)).flatMap((a) => a.doors.map((d) => d.out)), ...this.sides.map((q) => q.plot)],
      tent: this.dungeon.hidden ? null : this.dungeon.tentAt,
      shrine: this.dungeon.hidden ? null : this.dungeon.shrineAt,
      jeweller: this.dungeon.inOutpost && !this.dungeon.hidden ? this.dungeon.jewellerAt : null,
      quests: s.fox && FOX_STATES[s.fox[0]] === 'waiting' ? [{ x: s.fox[1], z: s.fox[2], tracked: true }] : [],
      goal: beaten && e ? e : bossHall ?? null,
      pings: this.pings.list(),
    });
    if (beaten && !this.beaconMoved) {
      this.beaconMoved = true;
      this.dungeon.beaconToExit();
    }
    // Elf: placed and animated from the hero's motion.
    const h = s.hero;
    // The camera follows our creature (or the elf, before a creature is picked).
    if (s.fam) this.camGoal.set(s.fam.x, 0, s.fam.z);
    else this.camGoal.set(h.x, 0, h.z);
    this.pointers.elf.at = (this.pointers.elf.at ?? new THREE.Vector3()).set(h.x, 1.4, h.z);
    const bossKind = s.boss ? ROOMS[s.room]?.boss : undefined;
    const bossT = bossKind ? s.slimes.find((t) => SLIME_KIND_CODES[t[1]] === bossKind) : undefined;
    this.pointers.boss.at = bossT ? (this.pointers.boss.at ?? new THREE.Vector3()).set(bossT[2], 2, bossT[3]) : null;
    // (Up a cliff: worked out here, as the land jumps up under him halfway between two snapshots.)
    const wall = h.cl && CLIMBS[h.cl[2] ?? 0] === 'wall';
    this.elf.group.position.set(h.x, wall ? wallAt(h.cl![1], h.cl![3] ?? 0).up - storeyAt(h.x, h.z) : h.y ?? 0, h.z);
    this.elf.group.rotation.x = h.cl ? 0 : Math.min(0.9, Math.max(0, -(h.y ?? 0)) * 0.12); // (falling off the bridge)
    const door = h.cl && CLIMBS[h.cl[2] ?? 0];
    const heard = this.doorSite?.update(h, h.cl && (door === 'door' || door === 'hatch') ? { kind: door, k: h.cl[1] } : null, this.camera.position);
    if (heard === 'moves') this.sfx.creak();
    else if (heard) this.sfx.land();
    this.elf.setClimb(h.cl?.[0] ?? 0, h.cl?.[1] ?? 0, CLIMBS[h.cl?.[2] ?? 0], h.cl?.[3] ?? 0);
    this.camDownTo = h.cl && !wall ? Math.max(-7, Math.min(0, h.y ?? 0)) : 0;
    this.elf.setGuarded(h.v === 0);
    this.elf.setAura(h.u ?? 0);
    this.elf.setEnchant(h.en ?? 0);
    this.elf.setPlates(h.sk ?? 0);
    this.elf.setHalo(h.ch === 1);
    const charged = h.cg && SPELL_KEYS[h.cg[0]];
    this.magic.setCharge(charged ? { x: h.x, z: h.z, share: h.cg![1], color: ELEMENT_COLOR[SPELLBOOK[charged].element] } : null);
    this.elf.setKept(h.rs ?? []);
    this.wardRing.visible = h.w === 1;
    if (h.w === 1) {
      this.wardRing.position.set(h.x, 0, h.z);
      this.wardRing.rotation.y += dt * 0.6;
    }
    this.elf.update(dt, { speed: h.s, moveYaw: h.m, facing: h.f, aiming: h.a === 1, dashing: h.d === 1, ail: h.st });
    const shielded = s.powers.some(([code]) => POWER_CODES[code] === 'shield');
    this.shieldBubble.visible = shielded;
    if (shielded) this.shieldBubble.position.set(h.x, 1.05, h.z);

    this.applyFamiliar(s, dt);

    // Enemies, keyed by id.
    const seen = new Set<number>();
    for (const t of s.slimes) {
      const [id, code] = t;
      const kind = SLIME_KIND_CODES[code] ?? 'beetle';
      seen.add(id);
      let v = this.slimes.get(id);
      if (!v) {
        if ((BEAST_KIND_LIST as string[]).includes(kind)) v = new BeastVisual(kind as BeastKind);
        else if ((ELEMENTAL_KIND_LIST as string[]).includes(kind)) v = new ElementalVisual(kind as ElementalKind);
        else v = createMonsterVisual(kind as MonsterKind);
        if (t[15]) v.group.scale.setScalar(CAPTAIN.size);
        this.slimes.set(id, v);
        this.scene.add(v.group);
      }
      v.apply({ x: t[2], z: t[3], yaw: t[4], y: t[5], speed: t[6], act: t[7], mode: t[8], flash: t[9], stun: t[10], death: t[11], calm: t[12] ?? 0, trait: t[13] ?? 0, move: t[14] ?? 0 }, dt, this.time);
    }
    for (const [id, v] of this.slimes) {
      if (seen.has(id)) continue;
      this.scene.remove(v.group);
      this.slimes.delete(id);
    }

    this.arrows.sync(s.arrows);
    this.globs.sync(s.globs, this.time);
    this.pickups.sync(s.pickups, dt, this.time);
    this.pools.sync(s.zones, dt, this.time);
    this.telegraph.sync(s.tels ?? [], this.time);
    this.dungeon.setExitOpen((beaten && !s.seal && !s.rid && !s.hid) || s.phase === 'transition' || !!s.op);
    this.syncOutpost(s, dt);
  }

  /** Our creature, its glow ring, the reach of its area spell, and (wolf) where a pounce would land. */
  private applyFamiliar(s: Snapshot, dt: number): void {
    const f = s.fam;
    const kind = f ? FAMILIAR_KINDS[f.k] : null;
    if (kind !== this.shownKind) {
      if (this.shownKind) this.bodies[this.shownKind].group.visible = false;
      this.shownKind = kind ?? null;
      if (kind) {
        this.bodies[kind].group.visible = true;
        const color = FAMILIARS[kind].color;
        (this.famRing.material as THREE.MeshBasicMaterial).color.setHex(color);
        (this.rangeRing.material as THREE.MeshBasicMaterial).color.setHex(color);
      }
    }
    this.famRing.visible = !!f;
    if (!f || !kind) {
      this.rangeRing.visible = this.pounceMark.visible = false;
      this.badge.hide();
      return;
    }
    const body = this.bodies[kind];
    body.group.position.set(f.x, f.y, f.z);
    const little = FAMILIAR_MODES[f.m] === 'little';
    body.group.rotation.set(f.r ? CLINGS : 0, f.h, 0, 'YXZ');
    body.group.rotation.z = f.d === undefined || f.r ? 0 : downRoll(little, this.time);
    this.badge.show(f.x, f.y, f.z, f.hp / f.mx, f.d ?? null, this.time, s.ult && kind === 'crab' ? s.ult[1] : 1);
    body.knockedOut = f.d !== undefined;
    body.update(dt, f.s, f.y > 0.05 && !f.r);
    this.famRing.visible = !f.r;
    this.famRing.position.set(f.x, 0.06, f.z);
    this.famRing.scale.setScalar(1 + Math.sin(this.time * 4) * 0.08);

    // Show the biggest area spell that's ready.
    const ready = new Set(s.cds.filter(([, secs]) => secs <= 0.05).map(([code]) => SPELL_IDS[code]));
    const area = FAMILIARS[kind].spells.filter((id) => ready.has(id) && SPELLS[id].radius > 0).sort((a, b) => SPELLS[b].radius - SPELLS[a].radius)[0];
    this.rangeRing.visible = !!area;
    if (area) {
      this.rangeRing.position.set(f.x, 0.06, f.z);
      this.rangeRing.scale.setScalar(SPELLS[area].radius);
    }

    this.pounceMark.visible = !little && ready.has('pounce') && f.y < 0.05;
    if (this.pounceMark.visible) {
      const land = pounceLanding({ x: f.x, z: f.z }, null, f.h);
      this.pounceMark.position.set(land.x, 0.06, land.z);
      this.pounceMark.rotation.y = this.time;
    }
  }

  /**
   * Virtual joystick: put a finger down anywhere on the floor and a stick appears under it; drag
   * to steer (direction and speed), let go to stop. The room view stays fixed with north up, so
   * screen right is world +x and screen down is world +z.
   */
  private bindTouch(canvas: HTMLCanvasElement): void {
    canvas.style.touchAction = 'none';
    canvas.insertAdjacentHTML('afterend', '<div class="joy" hidden><div class="joy-knob"></div></div>');
    const base = canvas.parentElement!.querySelector<HTMLElement>('.joy')!;
    this.joy = { base, knob: base.querySelector<HTMLElement>('.joy-knob')! };
    canvas.addEventListener('pointerdown', (e) => {
      if (this.hud.isBlocked || this.stick) return;
      canvas.setPointerCapture(e.pointerId);
      this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, z: 0 };
      base.style.left = `${e.clientX}px`;
      base.style.top = `${e.clientY}px`;
      this.joy.knob.style.transform = 'translate(-50%, -50%)';
      base.hidden = false;
    });
    canvas.addEventListener('pointermove', (e) => {
      const st = this.stick;
      if (!st || e.pointerId !== st.id) return;
      let dx = e.clientX - st.ox;
      let dy = e.clientY - st.oy;
      const len = Math.hypot(dx, dy);
      if (len > STICK_RADIUS) {
        dx *= STICK_RADIUS / len;
        dy *= STICK_RADIUS / len;
      }
      this.joy.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      // Strength 0..1 past a small dead zone, along the drag direction.
      const mag = Math.min(1, len / STICK_RADIUS);
      const strength = mag < STICK_DEAD_ZONE ? 0 : (mag - STICK_DEAD_ZONE) / (1 - STICK_DEAD_ZONE);
      // Inside the dead zone (but clearly pushed): a tiny vector, which only turns the creature.
      const k = strength > 0 ? strength : len > 8 ? 0.01 : 0;
      st.x = len ? (dx / Math.hypot(dx, dy)) * k : 0;
      st.z = len ? (dy / Math.hypot(dx, dy)) * k : 0;
      if (this.time - this.lastSteerSent >= STEER_SEND_INTERVAL) this.sendSteer();
    });
    const end = (e: PointerEvent) => {
      if (!this.stick || e.pointerId !== this.stick.id) return;
      this.stick = null;
      base.hidden = true;
      this.session.send({ type: 'steer', dx: 0, dz: 0 });
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  private sendSteer(): void {
    const st = this.stick!;
    this.lastSteerSent = this.time;
    this.session.send({ type: 'steer', dx: Math.round(st.x * 1000) / 1000, dz: Math.round(st.z * 1000) / 1000 });
  }

  /** While the stick is held, keep telling the hero (so it keeps running after a pounce, say). */
  private updateStick(): void {
    if (this.stick && this.time - this.lastSteerSent >= STEER_SEND_INTERVAL) this.sendSteer();
  }

  /** Third person, always facing north: eases after the creature from behind and above. */
  private updateCamera(dt: number): void {
    // (Through a doorway: it doesn't glide across.)
    if (!this.camPlaced || this.camFocus.distanceTo(this.camGoal) > 40) {
      this.camFocus.copy(this.camGoal);
      this.camUp = storeyAt(this.camGoal.x, this.camGoal.z);
      this.camDown = this.camDownTo;
      this.camPlaced = true;
    } else {
      this.camDown += (this.camDownTo - this.camDown) * (1 - Math.exp(-FOLLOW_LAG * dt));
      this.camFocus.lerp(this.camGoal, 1 - Math.exp(-FOLLOW_LAG * dt));
      this.camUp += (storeyAt(this.camGoal.x, this.camGoal.z) - this.camUp) * (1 - Math.exp(-FOLLOW_LAG * dt));
    }
    // A bit further back on a tall (portrait) screen, so the sides aren't cramped.
    const d = FOLLOW_DISTANCE * (this.camera.aspect < 1 ? 1.35 : 1);
    this.camera.position.set(this.camFocus.x, Math.sin(FOLLOW_PITCH) * d + this.camDown, this.camFocus.z + Math.cos(FOLLOW_PITCH) * d);
    this.camera.lookAt(this.camFocus.x, 0.5 + this.camDown, this.camFocus.z - 1);
    standAt(this.camFocus.x, this.camFocus.z, this.camUp);
  }

  /** Arrows at the screen edge toward the elf and the boss when they're off screen. */
  private updatePointers(): void {
    const v = new THREE.Vector3();
    for (const p of Object.values(this.pointers)) {
      if (!p.at) {
        p.el.hidden = true;
        continue;
      }
      v.copy(p.at);
      v.y += hillAt(v.x, v.z);
      v.project(this.camera);
      const behind = v.z > 1;
      const onScreen = !behind && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.92;
      p.el.hidden = onScreen;
      if (onScreen) continue;
      let x = behind ? -v.x : v.x;
      let y = behind ? -v.y : v.y;
      // Push out along the direction to the edge of a box clear of the top bar and spell buttons.
      const k = Math.min(EDGE / Math.max(Math.abs(x), 1e-6), (y > 0 ? EDGE_TOP : -EDGE_BOTTOM) / Math.max(Math.abs(y), 1e-6));
      x *= k;
      y *= k;
      const angle = Math.atan2(-y, x); // screen space, y down
      p.el.style.left = `${((x + 1) / 2) * innerWidth}px`;
      p.el.style.top = `${((1 - y) / 2) * innerHeight}px`;
      p.el.style.setProperty('--a', `${angle}rad`);
    }
  }

  private resize(): void {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }

}
