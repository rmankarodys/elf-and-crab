import { isDeed } from '../deeds';
import { ico } from '../../icons';
import * as THREE from 'three';
import { generateLevel } from '../../world/levelgen';
import { annexAt, foxDoors, partAt, ANNEX_HOMES, ANNEX_ICONS, ANNEX_NAMES, hasChest, type Annex, type AnnexKind } from '../../world/annexes';
import { inView, makeQuests, questLine, QUESTS, rewardItem, rewardWords, type QuestEvent, type SideQuest, type Step } from '../../quests';
import { ShyLight } from '../../quests/cave';
import { LastFlame } from '../../quests/crypt';
import { Race } from '../../quests/flood';
import { PlaceSite } from '../placeSite';
import { Eggs, heartroot, placeLine, PlaceQuest, PLACES } from '../places';
import { ROOMS } from '../../world/rooms';
import { type Enemy, type EnemyKind, SIDE_BOSSES } from '../enemies';
import { Monster } from '../monsters';
import { walkMap } from '../combat';
import { Ally } from '../ally';
import { CAGE_STATES, CAMP, CAMP_STATUSES, CampQuest, FOX, FoxQuest, KNIGHT, KnightQuest, cageSolids, campTrackerLine, foxTrackerLine, knightTrackerLine, tombSolids, placeCampQuest, placeFoxQuest, placeKnightQuest, type CampPlan, type FoxPlan } from '../quests';
import { plainTask, type QuestEntry } from '../questLog';
import { KnightSite } from '../knight';
import { CageSite } from '../cages';
import { FoxKit, FoxSite } from '../fox';
import { artifact, artifactLevel, makeItem, makePotion } from '../items';
import { q } from '../../net/snapshot';
import type { Game } from '../Game';
import { DOOR_FADE, DOOR_TOTAL } from './shared';
import { Doorway } from './doorway';
import { DoorSite } from '../doorSite';
import { doorBlocks } from '../../world/annexDoors';
import { Tower, millTower, orcTower } from './tower';

/** The orcs' watchtower: noticed from this close (m), climbed with no orc awake within so many (m), and what the view is worth. */
const WATCH_SEEN = 16;
const WATCH_CLEAR = 16;
const WATCH_XP = 240;

/** The quests of a level (docs/requirements/quests.md, docs/requirements/side-quests.md): set up, run and shown on the hero’s browser. Their rules and pictures are in files of their own. */
export class Quests {
  private readonly g: Game;

  constructor(g: Game) {
    this.g = g;
    this.tower = new Tower(g);
    this.doorway = new Doorway(g);
  }

  /** Q01 The Lantern Fox (docs/requirements/quests.md): its places, state, the kit and how it looks, while in this level. */
  /** The level's caves and buildings (annexes.ts), and their quests. */
  /** The side quests (src/quests), what F does at one now, and where the hero was a step ago. */
  sides: SideQuest[] = [];
  sidePrompt: string | null = null;
  /** The doors of the level's places, and the hero at one of them. */
  private readonly doorway: Doorway;
  private doorSite: DoorSite | null = null;
  private heldBefore = false;
  private sideWas = { x: 0, z: 0 };
  fleet = 0;
  /** The mill's wolves on the run, and for how long yet. */
  private fleeing: { foes: Enemy[]; left: number } | null = null;
  places: { annex: Annex; quest: PlaceQuest; site: PlaceSite; foes: Enemy[]; eggs: Eggs }[] = [];
  private readonly tower: Tower;
  fox: { plan: FoxPlan; quest: FoxQuest; kit: FoxKit; site: FoxSite } | null = null;
  /** Q03 Cages of the Orc Fort: its places, state, cages, the war horns (enemies), and alarms already counted. */
  camp: { plan: CampPlan; quest: CampQuest; site: CageSite; horns: Enemy[]; alarmsSeen: number; silenced: boolean } | null = null;
  /** Sir Aldric's spirit, fighting beside the hero against the Necromancer. */
  aldric: Ally | null = null;

  /** For trying things out (development only): /?oak, /?mine and so on (annexes.ts: AnnexKind) start at the door of that place. */
  skipToPlace(kind: AnnexKind): void {
    const home = ANNEX_HOMES[kind];
    if (ROOMS[this.g.room].feature !== home) this.g.loadRoom(ROOMS.findIndex((r) => r.feature === home));
    const d = this.g.level.annexes?.find((a) => a.kind === kind)?.doors[0];
    if (!d) return;
    if (kind === 'den' && this.fox) this.fox.quest.state = 'home';
    this.g.player.spawn(d.outTo.x, d.outTo.z + 3, 0);
    this.g.pack.arrive(this.g.player.position);
    this.g.doorT = DOOR_TOTAL;
    this.g.wave = 1;
  }

  /** For trying things out (development only): /?quest=chimes starts beside that side quest, in its level. */
  skipToQuest(kind: string | null): void {
    if (!kind || !(kind in QUESTS)) return;
    const of = ROOMS.findIndex((r, i) => i && generateLevel(r, 1).quests?.some((p) => p.kind === kind));
    if (of < 0) return;
    if (of !== this.g.room) this.g.loadRoom(of);
    const p = this.g.level.quests!.find((q) => q.kind === kind)!;
    const at = walkMap().nearestFloor(p.x, p.z + p.r + 1.5);
    this.g.player.spawn(at.x, at.z, 0);
    this.g.pack.arrive(this.g.player.position);
    if (this.g.companion.kind) this.g.companion.appear(this.g.companion.kind, p.x + 1.5, p.z + p.r + 2);
    this.g.doorT = DOOR_TOTAL;
    this.g.wave = 1;
  }

  // ── Quests (docs/requirements/quests.md) ───────────────────────────────────────────────────────────────

  /** A new level: its quests, placed from its seed (the tablet places the same). */
  setupQuests(): void {
    this.tower.reset();
    this.watched = this.watchFound = false;
    for (const s of this.sides) s.dispose();
    this.sides = this.g.practice ? [] : makeQuests(this.g.level);
    this.sidePrompt = null;
    this.g.player.carried = false;
    this.fleet = 0;
    for (const s of this.sides) {
      this.g.scene.add(s.group);
      this.g.dungeon.obstacles.push(...s.solids);
    }
    this.doorway.reset();
    this.doorSite?.dispose();
    this.doorSite = new DoorSite(this.g.level.annexes);
    this.g.scene.add(this.doorSite.group);
    this.g.dungeon.obstacles.push(...this.doorSite.plans.flatMap(doorBlocks));
    for (const p of this.places) p.site.dispose();
    this.places = (this.g.level.annexes ?? []).map((annex) => {
      const all = this.g.enemies.spawnPacks(annex.packs, this.g.dungeon.obstacles);
      const site = new PlaceSite(annex);
      this.g.scene.add(site.group);
      return { annex, quest: new PlaceQuest(annex.kind), site, foes: annex.kind === 'oak' ? all.filter((e) => e.bossName) : annex.kind === 'mill' ? all : [], eggs: new Eggs(annex.eggs.length) };
    });
    if (this.fox) {
      this.g.scene.remove(this.fox.kit.group);
      this.fox.site.dispose();
      this.fox = null;
    }
    const plan = this.g.practice ? null : placeFoxQuest(this.g.level, ROOMS[this.g.room], this.g.level.seed);
    if (plan) {
      const kit = new FoxKit(plan.kit.x, plan.kit.z);
      kit.setDen(plan.den);
      const site = new FoxSite(plan, foxDoors(this.g.level));
      this.g.scene.add(kit.group, site.group);
      this.fox = { plan, quest: new FoxQuest(), kit, site };
    }
    if (this.camp) {
      this.camp.site.dispose();
      this.camp = null;
    }
    const camp = this.g.practice ? null : placeCampQuest(this.g.level, ROOMS[this.g.room], this.g.level.seed);
    if (camp) {
      const site = new CageSite(camp);
      this.g.dungeon.obstacles.push(...cageSolids(camp));
      this.g.scene.add(site.group);
      // The war horns: things that can be broken (inert "monsters": arrows, swings and aim-assist work on them).
      const horns = camp.horns.map((h) => {
        const [horn] = this.g.enemies.spawnAwake(['horntotem'], h.x, h.z, []);
        horn.setPosition?.(h.x, h.z);
        return horn;
      });
      const quest = new CampQuest();
      if (this.g.campHooked) quest.hook();
      this.camp = { plan: camp, quest, site, horns, alarmsSeen: this.g.enemies.alarms, silenced: false };
    }
    if (this.g.knight) {
      this.g.knight.site.dispose();
      this.g.knight = null;
    }
    if (this.aldric) {
      this.g.scene.remove(this.aldric.group);
      this.aldric = null;
    }
    const knight = this.g.practice ? null : placeKnightQuest(this.g.level, ROOMS[this.g.room], this.g.level.seed);
    if (knight) {
      const site = new KnightSite(knight);
      this.g.dungeon.obstacles.push(...tombSolids(knight));
      this.g.scene.add(site.group);
      const stones = knight.stones.map((p) => {
        const [stone] = this.g.enemies.spawnAwake(['runestone'], p.x, p.z, []);
        stone.setPosition?.(p.x, p.z);
        return stone;
      });
      this.g.knight = { plan: knight, quest: new KnightQuest(), site, stones, riddle: null, stoneAt: -1, misses: 0, broke: false, fought: false, raised: false, soloHint: false };
    }
    this.g.questPanel?.reset();
    this.g.tracking = null;
    this.g.hud.actionBar.setPrompt(null);
  }

  /** Runs the level's quests this step, and shows them on the tracker. */
  updateQuests(dt: number): void {
    this.updateSides(dt);
    this.updateFox(dt);
    this.updatePlaces(dt);
    this.updateKnight(dt);
    this.updateCamp(dt);
  }

  /** Every quest of the level, found or not, for the tracker, the log and the map. */
  log(): QuestEntry[] {
    const out: QuestEntry[] = [];
    const xp = (n: number) => `${ico('items/star')} ${n} experience`;
    if (this.fox) {
      const { plan, quest, kit } = this.fox;
      const at = quest.state === 'hiding' || quest.state === 'waiting' ? { x: kit.x, z: kit.z } : plan.den;
      const line = foxTrackerLine(quest.state, Math.hypot(kit.x - plan.den.x, kit.z - plan.den.z));
      out.push({ id: 'fox', icon: ico('quests/fox'), name: 'The Lantern Fox', task: plainTask(line?.text ?? ''), state: quest.state === 'waiting' && !quest.heard ? 'hidden' : quest.state === 'home' ? 'done' : quest.state === 'closed' ? 'missed' : 'active', reward: [xp(FOX.xp), 'A way to the guardian'], at });
    }
    const hero = this.g.player.position;
    const here = annexAt(this.g.level, hero.x, hero.z);
    for (const { annex, quest, eggs } of this.places) {
      const { kind } = annex;
      if (annex.quest) continue; // (its side quest stands for it)
      const inside = here === annex;
      const line = placeLine(kind, quest.state, quest.foes, quest.prize, eggs.whole.filter(Boolean).length, inside || quest.state === 'done');
      const reward = { oak: ['Heartroot Amulet'], mill: [`${ico('items/gold')} ${PLACES.gold} gold`, 'The whole map'], den: ['Lantern Charm'] }[kind as 'den'] ?? [];
      out.push({ id: kind, icon: ANNEX_ICONS[kind], name: ANNEX_NAMES[kind], task: plainTask(line?.text ?? ''), state: quest.state === 'unknown' ? 'hidden' : quest.state === 'done' ? 'done' : 'active', reward: [xp(PLACES.xp[kind]), ...reward], at: !inside ? annex.doors[0].out : quest.prize && annex.window ? annex.window : annex.prize });
    }
    for (const s of this.sides) {
      const info = QUESTS[s.plot.kind];
      out.push({ id: s.plot.kind, icon: info.icon, name: info.name, task: s.stage ? plainTask(s.line()) : '', state: s.stage === 0 ? 'hidden' : s.stage === 2 ? 'done' : 'active', reward: [xp(info.xp), ...rewardWords(s.plot.kind)], at: (s instanceof Race && s.goal) || this.wayTo(s, here) });
    }
    if (this.g.knight) {
      const { plan, quest } = this.g.knight;
      const over = quest.state === 'freed' || quest.state === 'plundered';
      out.push({ id: 'knight', icon: ico('quests/knight'), name: 'The Knight Who Would Not Rest', task: plainTask(knightTrackerLine(quest)?.text ?? ''), state: quest.state === 'sleeping' ? 'hidden' : over ? 'done' : quest.state === 'left' ? 'missed' : 'active', reward: quest.state === 'plundered' ? [xp(KNIGHT.xpPlundered), 'Aldric’s Oath'] : [xp(KNIGHT.xpFreed), 'Sir Aldric’s help'], at: plan.tomb });
    }
    if (this.camp) {
      const { plan, quest, horns } = this.camp;
      const line = campTrackerLine(quest, horns.filter((h) => !h.alive).length);
      out.push({ id: 'camp', icon: ico('quests/cages'), name: 'Cages of the Orc Fort', task: plainTask(line?.text ?? ''), state: quest.status === 'unknown' ? 'hidden' : quest.status === 'done' ? 'done' : 'active', reward: [`${ico('items/star')} ${CAMP.xpDirect} experience for each`, 'Cheaper wares'], at: plan.centre });
    }
    return out;
  }

  /** The level's side quests this step (src/quests): their rules, what comes of them, their pictures. Returns their tracker lines. */
  private updateSides(dt: number): { text: string; done: boolean }[] {
    if (!this.sides.length && !this.places.length) return [];
    const p = this.g.player.position;
    const pressed = this.g.interactHeld && !this.heldBefore;
    this.heldBefore = this.g.interactHeld;
    const stirs = this.g.phase === 'fight' || this.g.phase === 'cleared';
    const hero = { x: p.x, z: p.z };
    // (Its plot is walled in: at its edge the camera looks over the rock, which fades, instead of closing in.)
    this.g.arena.wallHeight = this.g.level.quests?.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < s.r + 3) ? -1 : this.g.dungeon.cameraWall;
    const speed = Math.hypot(p.x - this.sideWas.x, p.z - this.sideWas.z) / dt;
    this.sideWas = hero;
    const aim = this.g.player.aimDirection(new THREE.Vector3());
    const step: Step = {
      dt, time: this.g.time, hero, speed, wild: this.g.player.dashing || this.g.player.trigger,
      fam: this.g.net?.familiarConnected && this.g.companion.kind && this.g.companion.present ? { x: this.g.companion.position.x, z: this.g.companion.position.z } : null,
      trots: this.g.companion.trots,
      held: this.g.interactHeld, pressed, aim: { x: aim.x, z: aim.z }, steer: { x: this.g.player.steer.x, z: this.g.player.steer.z },
      foes: !this.sides.some((s) => inView(s, hero)) ? [] : this.g.enemies.all.filter((s) => s.alive && !s.hidden && !s.inert && Math.abs(s.x - p.x) < 25 && Math.abs(s.z - p.z) < 25).map((s) => ({ x: s.x, z: s.z, radius: s.radius, awake: !this.g.enemies.isAsleep(s) })),
      rng: Math.random,
      spawn: (kind, x, z, hp) => {
        const at = walkMap().nearestFloor(x, z);
        const [foe] = this.g.enemies.spawnAwake([kind], at.x, at.z, []);
        foe.setPosition(at.x, at.z);
        if (hp) (foe as { maxHp: number }).maxHp = foe.hp = hp;
        return foe;
      },
    };
    let prompt: { text: string; progress?: number } | null = null;
    const lines: { text: string; done: boolean }[] = [];
    this.g.player.carried = false;
    for (const s of this.sides) {
      const seen = inView(s, hero);
      s.group.visible = seen;
      if (!seen) continue;
      const q = QUESTS[s.plot.kind];
      if (s instanceof ShyLight && this.g.steps % 30 === 0) s.hint = this.nearestChest(hero);
      if (stirs && !this.g.dungeon.inOutpost && this.g.health > 0) {
        const before = s.stage;
        for (const e of s.step(step)) this.sideEvent(s, e);
        if (!before && s.stage) this.g.hud.toast(`${q.icon} ${q.found}`, 0xffe0a0);
        if (s.carry) {
          p.set(s.carry.x, 0, s.carry.z);
          this.g.player.carried = true;
          // (The familiar hangs on behind.)
          const c = this.g.companion;
          if (c.kind && c.present) c.position.set(s.carry.x - Math.sin(s.carry.yaw) * 1.6, 0, s.carry.z - Math.cos(s.carry.yaw) * 1.6);
          this.sideWas = { x: p.x, z: p.z };
        }
        prompt ??= s.prompt(hero);
      }
      s.draw(dt, this.g.time);
      if (s instanceof LastFlame) this.g.dungeon.lamplight(s.light(hero), s.plot.spots.map((_, k) => !!(s.lit & (1 << k))), s.stage === 2);
      const line = questLine(s, hero);
      if (line) lines.push(line);
    }
    const climb = this.watchtower(dt, hero);
    prompt = climb ? { text: climb } : prompt ?? (this.doorway.prompt ? { text: this.doorway.prompt } : null);
    if (prompt || this.sidePrompt) this.g.hud.actionBar.setPrompt(prompt?.text ?? null, prompt?.progress ?? 0);
    this.sidePrompt = prompt?.text ?? null;
    return lines;
  }

  /** The party has looked out of the orcs' watchtower. */
  watched = false;
  private watchFound = false;

  /** The orcs' watchtower: up its ladder, if none of them is after him there, and the whole fort lies below. Returns what F would do. */
  private watchtower(dt: number, hero: { x: number; z: number }): string | null {
    const { watch, halls, annexes, map } = this.g.level;
    if (!watch) return null;
    const tower = orcTower(watch);
    const far = Math.hypot(hero.x - watch.x, hero.z - watch.z);
    if (!this.watchFound && far < WATCH_SEEN && !this.watched) {
      this.watchFound = true;
      this.g.hud.toast(`${ico('signals/look')} An orc watchtower, and nobody on it. Climb up for a look`, 0xffe0a0);
    }
    const chased = this.g.enemies.all.some((e) => e.alive && !e.inert && !e.harmless && Math.hypot(e.x - hero.x, e.z - hero.z) < WATCH_CLEAR && !this.g.enemies.isAsleep(e));
    const { prompt, out, first } = this.tower.step(dt, tower, far < 6, !chased);
    if (out && !this.watched) {
      this.watched = true;
      const keep = halls.find((h) => h.kind === 'boss');
      this.g.gainXp(WATCH_XP);
      // (Not what lies behind the throne: that way is for finding.)
      this.g.minimap.showAll(keep ? map.row(keep.z - keep.r) : 0, annexes?.length ? map.row(annexes[0].box.z0) : map.rows);
      this.g.banner('🗺️ Eagle’s view! The whole fort is on your map');
      this.g.sfx.calm();
    } else if (first) this.viewAgain('fort');
    return prompt;
  }

  /** Where to go for a side quest: to it, or, if it's in a place the party isn't in, to that place's door. */
  wayTo(s: SideQuest, here: Annex | null): { x: number; z: number } {
    const { x, z } = s.next;
    const home = annexAt(this.g.level, x, z);
    return home && home !== here ? home.doors[0].out : { x, z };
  }

  /** What a foe goes for instead of the hero, because of a quest. */
  lure(f: Enemy): { x: number; z: number; radius: number } | null {
    for (const s of this.sides) {
      const at = s.stage === 1 ? s.lure(f) : null;
      if (at) return at;
    }
    return null;
  }

  private nearestChest(at: { x: number; z: number }): { x: number; z: number } | null {
    return this.g.level.chests.filter((_, i) => !(this.g.chestsOpened & (1 << i))).sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0] ?? null;
  }

  /** What a side quest does to the world. */
  private sideEvent(s: SideQuest, e: QuestEvent): void {
    const around = (x: number, z: number, r: number) => this.g.enemies.all.filter((f) => f.alive && !f.hidden && !f.inert && Math.hypot(f.x - x, f.z - z) < r + f.radius);
    const p = this.g.player.position;
    switch (e.e) {
      case 'toast':
        this.g.hud.toast(e.text, 0xffe0a0);
        break;
      case 'banner':
        this.g.banner(e.text);
        break;
      case 'note':
        this.g.sfx.chime(e.n);
        break;
      case 'sound':
        if (e.name === 'splash') this.g.sfx.bubble();
        else this.g.sfx[e.name]();
        break;
      case 'burst':
        this.g.effects.burst(e.x, 0.8, e.z, new THREE.Color(e.color), e.big ? 44 : 18, e.big ? 7 : 4, e.big ? 0.15 : 0.1);
        this.g.events.push({ e: 'burst', x: q(e.x), z: q(e.z), c: e.color, n: e.big ? 34 : 14 });
        break;
      case 'gold':
        this.g.inv.addGold(e.n);
        this.g.hud.setGold(this.g.inv.gold);
        break;
      case 'coins':
        this.g.pickups.spawn('gold', e.x, e.z, undefined, e.n);
        break;
      case 'haste':
        for (const f of around(e.x, e.z, e.r)) if (!f.bossName && !this.g.enemies.isAsleep(f)) f.slow *= e.by;
        break;
      case 'foes':
        // (What reaches far enough is heard, or smelt, in the level above.)
        if (e.r >= 45) {
          const home = annexAt(this.g.level, e.x, e.z);
          if (home) e = { ...e, ...home.doors[0].out };
        }
        if (e.do === 'calm') this.g.enemies.calmAround(e.x, e.z, e.r, e.s);
        else for (const f of around(e.x, e.z, e.r)) if (e.do === 'scare') f.scare(e.s); else f.stun(e.s);
        break;
      case 'hit':
        if (e.r >= 45) {
          const home = annexAt(this.g.level, e.x, e.z);
          if (home) e = { ...e, ...home.doors[0].out };
        }
        for (const f of around(e.x, e.z, e.r)) this.g.damage(f, f.x - e.x, f.z - e.z, e.n);
        break;
      case 'guardian': {
        const boss = this.g.enemies.all.find((f) => f.bossName !== null && f.alive && !SIDE_BOSSES.includes(f.kind));
        if (boss) boss.hp = Math.max(boss.maxHp * 0.6, boss.hp - boss.maxHp * e.share);
        break;
      }
      case 'ouch':
        this.g.health = Math.max(1, this.g.health - e.n);
        this.g.hud.setHealth(this.g.health);
        this.g.sfx.hurt();
        break;
      case 'put':
        p.set(e.x, 0, e.z);
        this.g.player.halt();
        this.sideWas = { x: e.x, z: e.z };
        break;
      case 'hardy':
        this.g.hardy += e.n;
        this.g.heal(e.n);
        break;
      case 'swift':
        this.fleet = e.by;
        break;
      case 'won': {
        const i = QUESTS[s.plot.kind];
        if (isDeed(s.plot.kind)) this.g.deeds.add(s.plot.kind);
        const item = s.prize ?? i.item;
        this.g.banner(`${i.icon} ${i.won}`);
        this.g.gainXp(i.xp);
        if (i.gold) {
          this.g.inv.addGold(i.gold);
          this.g.hud.setGold(this.g.inv.gold);
          this.g.sfx.coin();
        }
        if (item) {
          const at = walkMap().nearestFloor(p.x, p.z + 1.6);
          this.g.pickups.spawn(`item_${item.rarity}`, at.x, at.z, undefined, 0, rewardItem(item, this.g.room));
          this.g.sfx.chest();
        }
        this.g.hud.toast(`+${i.xp} XP${i.gold ? ` · +${i.gold} gold` : ''}${item ? ` · ${item.name}` : ''}`, 0xffd36b);
        this.g.sfx.powerUp();
      }
    }
  }

  /** Q01 this step; returns its tracker line. */
  private updateFox(dt: number): { text: string; done: boolean } | null {
    const f = this.fox;
    if (!f) return null;
    const hero = this.g.player.position;
    const fam = this.g.net?.familiarConnected && this.g.companion.kind ? this.g.companion.position : null;
    const kit = { x: f.kit.x, z: f.kit.z };
    const near = (p: { x: number; z: number } | null, q: { x: number; z: number }, r: number) => !!p && Math.hypot(p.x - q.x, p.z - q.z) <= r;
    const threat = this.g.enemies.all.some((s) => s.alive && !s.hidden && !s.calmed && !s.stunned && !this.g.enemies.isAsleep(s) && near(s, kit, FOX.spookRange + s.radius));
    if (this.g.phase === 'fight') {
      if (f.quest.listen(dt)) {
        this.g.banner(`${ico('quests/fox')} Something is whimpering in the wood…`);
        this.g.sfx.whimper();
      } else if (f.quest.heard && f.quest.state === 'waiting' && near(hero, kit, 30) && this.g.steps % 300 === 0) this.g.sfx.whimper();
    }
    const event = f.quest.step(dt, {
      playerNear: near(hero, kit, FOX.findRange) || near(fam, kit, FOX.findRange),
      threat,
      atDen: near(kit, f.plan.den, FOX.homeRange),
      guardianDown: !this.g.enemies.guardianAlive,
    });
    switch (event) {
      case 'found':
        this.g.banner(`${ico('quests/fox')} A lost fox kit! ${fam ? 'Familiar, lead' : 'Lead'} it home to the Hollow Oak`);
        this.g.sfx.calm();
        break;
      case 'spooked':
        this.g.hud.toast(`${ico('quests/fox')} The kit is scared — it hides!`, 0xffc45a);
        this.g.events.push({ e: 'banner', text: `${ico('quests/fox')} The kit is hiding — clear the monsters near it!` });
        break;
      case 'calmed':
        this.g.hud.toast(`${ico('quests/fox')} The kit peeks out and follows again`, 0xffc45a);
        break;
      case 'home':
        this.foxHome();
        break;
    }
    // The familiar leads it (the hero, playing solo); home, it trots into the den.
    f.kit.update(dt, f.quest.state, fam ?? hero, f.plan.den, walkMap(), this.g.dungeon.obstacles, this.g.time);
    f.site.update(f.quest.state, dt, this.g.time);
    // (Home, the open burrow is a place of its own: updatePlaces.)
    if (f.quest.state === 'home' && this.places.some((p) => p.annex.kind === 'den')) return null;
    return foxTrackerLine(f.quest.state, Math.hypot(kit.x - f.plan.den.x, kit.z - f.plan.den.z));
  }

  /** The caves and buildings this step: their doors and their quests. Returns their tracker lines. */
  private updatePlaces(dt: number): ({ text: string; done: boolean } | null)[] {
    if (!this.places.length) return [];
    const hero = this.g.player.position;
    const fam = this.g.companion.present ? this.g.companion.position : null;
    const near = (p: { x: number; z: number } | null, q: { x: number; z: number }, r: number) => !!p && Math.hypot(p.x - q.x, p.z - q.z) <= r;
    const either = (q: { x: number; z: number }, r: number) => near(hero, q, r) || near(fam, q, r);
    this.updateCrossing(dt);
    const heard = this.doorSite?.update(hero, this.doorway.opening, this.g.camera.position);
    if (heard === 'moves') this.g.sfx.creak();
    else if (heard) this.g.sfx.land();
    this.updateFleeing(dt);
    const here = annexAt(this.g.level, hero.x, hero.z);
    return this.places.map((p) => {
      const { annex, quest, site, eggs } = p;
      const inside = here === annex;
      const den = annex.kind === 'den';
      if (inside && annex.eggs.length) {
        annex.eggs.forEach((e, i) => {
          if (eggs.whole[i] && either(e, PLACES.eggReach) && eggs.squash(i)) this.eggsBurst(e, false);
        });
        const queen = p.foes[0];
        if (queen?.alive && !this.g.enemies.isAsleep(queen)) {
          const i = eggs.call(dt, !!queen.enraged);
          if (i !== null) {
            this.eggsBurst(annex.eggs[i], true);
            this.g.enemies.spawnAwake(Array<EnemyKind>(PLACES.hatchlings).fill('beetle'), annex.eggs[i].x, annex.eggs[i].z, this.g.dungeon.obstacles);
          }
        }
      }
      const atLever = inside && annex.kind === 'mill' && !quest.running && either(annex.blocks[0], PLACES.leverReach);
      let [looks, looksFirst] = [false, false];
      if (annex.kind === 'mill') {
        const up = this.tower.step(dt, millTower(annex), inside, quest.state === 'open' || quest.state === 'done');
        [looks, looksFirst] = [up.out, up.first];
        const text = up.prompt ?? (atLever && near(hero, annex.blocks[0], PLACES.leverReach) ? 'Hold — start the millstones' : this.doorway.prompt);
        if (text || this.sidePrompt) this.g.hud.actionBar.setPrompt(text, up.prompt ? 0 : quest.pull / PLACES.leverSeconds);
        this.sidePrompt = text;
      }
      const events = quest.step({
        found: den ? !!this.fox?.quest.burrowOpen : inside || (annex.kind === 'mill' && near(hero, annex.doors[0].out, PLACES.millSeen)),
        foes: p.foes.filter((f) => f.alive && this.g.enemies.all.includes(f)).length, // (the test run takes them away)
        atPrize: den || hasChest(annex.kind) ? inside && either(annex.prize, den ? PLACES.nestReach : PLACES.prizeReach) : this.sides.some((s) => s.plot === annex.quest && s.stage === 2),
        lever: atLever && (this.g.interactHeld || near(fam, annex.blocks[0], PLACES.leverReach)) ? dt : 0,
        atWindow: looks,
      });
      for (const ev of events) {
        if (ev === 'found' && annex.kind === 'oak') this.g.hud.toast(`${ico('places/oak')} Beetles have eaten into the great roots`, 0xffd9a0);
        else if (ev === 'found' && annex.kind === 'mill') this.g.hud.toast(`${ico('places/mill')} Wolves have taken the Old Mill`, 0xffd9a0);
        else if (ev === 'found' && annex.quest) this.enterQuest(annex);
        else if (ev === 'running') this.startMill(p.foes);
        else if (ev === 'cleared') this.g.banner(annex.kind === 'oak' ? `${ico('places/oak')} The Beetle Queen is beaten!` : quest.running ? `${ico('places/mill')} The stones roar: the wolves run for it!` : `${ico('places/mill')} The wolves are gone!`);
        else if (ev === 'prize' && (den || hasChest(annex.kind))) this.givePrize(annex);
        else if (ev === 'view') this.lookOut();
      }
      if (looksFirst && !events.includes('view')) this.viewAgain('forest');
      site.update(quest.state, quest.prize, quest.view, eggs.bits, inside, dt, this.g.time);
      return placeLine(annex.kind, quest.state, quest.foes, quest.prize, eggs.whole.filter(Boolean).length, inside);
    });
  }

  /** Going in is finding its side quest. */
  private enterQuest(annex: Annex): void {
    const s = this.sides.find((q) => q.plot === annex.quest);
    if (!s || s.stage) return;
    s.stage = 1;
    this.g.hud.toast(`${QUESTS[s.plot.kind].icon} ${QUESTS[s.plot.kind].found}`, 0xffe0a0);
  }

  /** The millstones turn: every wolf in and about the mill runs, and is gone. */
  private startMill(foes: Enemy[]): void {
    this.g.dungeon.millRuns = true;
    this.fleeing = { foes: foes.filter((f) => f.alive), left: 3.2 };
    for (const f of this.fleeing.foes) {
      this.g.enemies.wake(f);
      f.scare(9);
    }
    this.g.sfx.rocks();
    this.g.sfx.howl();
    this.g.shake = Math.max(this.g.shake, 0.4);
  }

  private updateFleeing(dt: number): void {
    const f = this.fleeing;
    if (!f || (f.left -= dt) > 0) return;
    for (const w of f.foes) {
      if (!w.alive) continue;
      this.g.effects.burst(w.x, 0.5, w.z, new THREE.Color(0xcdbb98), 14, 3, 0.12);
      w.removed = true;
    }
    this.fleeing = null;
  }

  /** A clutch of eggs trodden on, or hatching at the queen's call. */
  private eggsBurst(at: { x: number; z: number }, hatched: boolean): void {
    const c = hatched ? 0x3fc0b8 : 0xffb040;
    this.g.effects.burst(at.x, 0.5, at.z, new THREE.Color(c), 26, 5, 0.13);
    this.g.events.push({ e: 'splat', x: q(at.x), z: q(at.z), c, big: false });
    this.g.sfx.splat(false);
    if (hatched) this.g.hud.toast('🥚 The queen calls: her eggs hatch!', 0xffb040);
  }

  /** What a place is worth: always the same. */
  private givePrize(annex: Annex): void {
    const { x, z } = annex.prize;
    const { kind } = annex;
    this.g.gainXp(PLACES.xp[kind]);
    if (kind === 'den') {
      const charm = makeItem(Math.random, 'rare', artifactLevel(this.g.room), 'charm');
      this.g.pickups.spawn('item_rare', x, z + 1.5, undefined, 0, { ...charm, name: 'Lantern Charm', stats: { famSpeed: FOX.charmSpeed } });
    } else {
      this.g.dungeon.openPrize(kind);
      if (kind === 'oak') this.g.pickups.spawn('item_epic', x, z + 1.9, undefined, 0, heartroot());
      else {
        for (let i = 0; i < 4; i++) this.g.pickups.spawn('gold', x - 0.9 + i * 0.9, z + 1.9 + (i % 2) * 0.8, undefined, (kind === 'mine' ? PLACES.mineGold : PLACES.gold) / 4);
        this.g.pickups.spawn('potion_health', x + 2.6, z + 1.2, undefined, 0, makePotion('health'));
      }
      this.g.sfx.chest();
    }
    this.g.banner({ oak: `${ico('places/oak')} The heart of the oak is yours`, mill: `${ico('places/mill')} The miller’s savings!`, den: `${ico('quests/fox')} The foxes’ present: a lantern charm`, mine: `${ico('places/mine')} The miner’s savings!` }[kind as 'mine']);
    this.g.effects.burst(x, 1.2, z, new THREE.Color(0xffd34d), 40, 6, 0.14);
    this.g.events.push({ e: 'burst', x: q(x), z: q(z), c: 0xffd34d, n: 30 });
    this.g.sfx.powerUp();
  }

  /** Out of the tower's window the whole forest can be seen: it's all on the map from now on. */
  private lookOut(): void {
    this.g.gainXp(PLACES.xp.mill);
    this.g.minimap.showAll(0, this.g.level.map.row(this.g.level.annexes![0].box.z0));
    this.g.banner('🗺️ Eagle’s view! The whole forest is on your map');
    this.g.sfx.calm();
  }

  /** Up a tower he's looked out of before. (Up where the banners are: a toast would lie under “Climb down”. The familiar isn't told again.) */
  private viewAgain(what: string): void {
    this.g.hud.banner(`The whole ${what} lies below you`);
  }

  /** Doorways: open the door (F) and it's dark for a moment, then you're on the other side, everyone with you. */
  private updateCrossing(dt: number): void {
    const hero = this.g.player.position;
    const c = this.g.crossing;
    if (c) {
      c.t += dt;
      if (!c.moved) this.doorway.step(dt, [], () => true); // (he finishes what he's doing)
      if (!c.moved && c.t >= DOOR_FADE) {
        c.moved = true;
        this.doorway.reset();
        this.g.arrows.clear();
        this.g.globs.clear();
        this.g.player.spawn(c.to.x, c.to.z, c.yaw);
        this.g.pack.regroup(hero);
        if (this.g.companion.kind && this.g.companion.present) this.g.companion.appear(this.g.companion.kind, hero.x + 1.4, hero.z + (c.yaw ? -0.8 : 0.8));
        this.g.dungeon.update(this.g.time, 0, hero);
        this.showWhere();
        if (!c.into) this.g.saving.save('out', c.of);
        if (c.into) this.g.banner(`${ANNEX_ICONS[c.into]} ${ANNEX_NAMES[c.into]}`);
      }
      if (c.t >= DOOR_FADE + 0.12) {
        this.g.crossing = null;
        this.g.hud.fade.set(false);
      }
      return;
    }
    if ((this.g.phase !== 'fight' && this.g.phase !== 'cleared') || this.g.health <= 0 || this.g.dungeon.inOutpost) {
      this.doorway.prompt = null;
      return;
    }
    const plan = this.doorway.step(dt, this.doorSite?.plans ?? [], (d) => d.annex.kind === 'den' && !this.fox?.quest.burrowOpen);
    if (!plan) return;
    const { door: d, annex, inside } = plan;
    const to = inside ? d.outTo : d.inTo;
    // (Looking the way you're going, except out of a door in a south wall: then back at it.)
    this.g.crossing = { t: 0, to, yaw: inside ? d.yaw ?? 0 : to.z > d.in.z ? Math.PI : 0, into: inside ? null : annex.kind, of: annex.kind, moved: false };
    if (!inside) this.g.saving.save('in', annex.kind, d.outTo);
    this.g.hud.fade.set(true);
  }

  /** The camera and the map keep to where the party is: out in the level, or in one of its places. */
  showWhere(): void {
    this.g.arena.wallHeight = this.g.dungeon.cameraWall;
    const { x, z } = this.g.lookout ?? this.g.player.position;
    this.g.minimap?.setPart(partAt(this.g.level, x, z));
  }

  /** Q03 this step; returns its tracker line. */
  private updateCamp(dt: number): { text: string; done: boolean } | null {
    const c = this.camp;
    if (!c) return null;
    const hero = this.g.player.position;
    const fam = this.g.net?.familiarConnected && this.g.companion.kind ? this.g.companion.position : null;
    const near = (p: { x: number; z: number } | null, q: { x: number; z: number }, r: number) => !!p && Math.hypot(p.x - q.x, p.z - q.z) <= r;
    const hornsDown = c.horns.filter((h) => !h.alive).length;
    // An alarm reaches the cages if raised near them, or near a war horn still standing.
    let alarm = false;
    if (this.g.enemies.alarms > c.alarmsSeen) {
      c.alarmsSeen = this.g.enemies.alarms;
      const at = this.g.enemies.lastAlarm;
      alarm = near(at, c.plan.centre, CAMP.earshot) || c.horns.some((h) => h.alive && near(at, h, CAMP.hornReach));
    }
    const unlatch = c.plan.cages.map((cage) => Math.max(near(fam, cage, CAMP.unlatchRange) ? 1 / CAMP.familiarSeconds : 0, near(hero, cage, CAMP.unlatchRange) ? 1 / CAMP.heroSeconds : 0)) as [number, number, number];
    const found = c.plan.cages.some((cage) => near(hero, cage, CAMP.findRange) || near(fam, cage, CAMP.findRange));
    for (const ev of c.quest.step(dt, { found, unlatch, alarm, hornsDown, guardianDown: !this.g.enemies.guardianAlive })) {
      switch (ev.e) {
        case 'found':
          this.g.banner(`${ico('quests/cages')} Caravan folk in cages! Free them — keep the camp quiet`);
          break;
        case 'unlatched': {
          const at = c.plan.cages[ev.cage];
          this.g.hud.toast(`${ico('quests/cages')} The cage swings open — they run for it!`, 0xffd36b);
          this.g.effects.burst(at.x, 1.2, at.z, new THREE.Color(0xffd36b), 20, 4, 0.1);
          this.g.events.push({ e: 'ring', x: q(at.x), z: q(at.z), r: 1.6, c: 0xffd36b });
          this.g.sfx.coin();
          break;
        }
        case 'alarm':
          this.g.banner(`📯 Guards are coming for the captives — ${ev.seconds} s!`);
          break;
        case 'moved':
          this.g.banner(`The guards dragged ${ev.count === 1 ? 'one' : ev.count} to the keep`);
          break;
        case 'done': {
          const xp = c.quest.claimXp();
          if (xp) {
            this.g.deeds.add('captives');
            this.g.gainXp(xp);
            this.g.hud.toast(`${ico('quests/cages')} ${c.quest.freedDirect + c.quest.freedLate} caravan folk free · +${xp} XP`, 0xffd36b);
          }
          break;
        }
      }
    }
    // All three horns broken: the camp can't be raised any more.
    if (hornsDown === 3 && !c.silenced) {
      c.silenced = true;
      this.g.enemies.alarmRadius = 0;
      this.g.banner('📯 The war horns are silent — the camp can’t be raised');
    }
    c.site.update(c.quest.cages, c.quest.progress, dt, this.g.time);
    return campTrackerLine(c.quest, hornsDown);
  }

  private foxHome(): void {
    const f = this.fox!;
    if (!f.quest.claimReward()) return;
    this.g.deeds.add('fox');
    this.g.banner(`${ico('quests/fox')} Home safe! The foxes open their burrow for you`);
    this.g.gainXp(FOX.xp);
    this.g.effects.burst(f.plan.den.x, 1, f.plan.den.z, new THREE.Color(0xffc45a), 40, 5, 0.14);
    this.g.effects.ring(f.plan.den.x, f.plan.den.z, 0xffc45a, 3);
    this.g.events.push({ e: 'ring', x: q(f.plan.den.x), z: q(f.plan.den.z), r: 3, c: 0xffc45a });
    this.g.sfx.powerUp();
  }

  /** Q02 this step; returns its tracker line. */
  private updateKnight(dt: number): { text: string; done: boolean } | null {
    const k = this.g.knight;
    if (!k) return null;
    const hero = this.g.player.position;
    const fam = this.g.net?.familiarConnected && this.g.companion.kind ? this.g.companion.position : null;
    const near = (p: { x: number; z: number } | null, q: { x: number; z: number }, r: number) => !!p && Math.hypot(p.x - q.x, p.z - q.z) <= r;
    const boss = this.g.enemies.boss;
    const bossFight = !!boss && boss.kind === 'necromancer';
    const open = k.quest.state === 'bound' || k.quest.state === 'freeing';
    // The familiar at a standing rune stone gets its riddle (it fades if the familiar walks off).
    const at = open && fam && !this.g.riddle ? k.stones.findIndex((st, i) => st.alive && near(fam, k.plan.stones[i], KNIGHT.stoneRange)) : -1;
    if (at !== k.stoneAt) {
      k.stoneAt = at;
      k.riddle = at >= 0 ? this.g.newRiddle() : null;
    }
    // Taking the blade: the hero holds Interact at the lid.
    const atLid = k.quest.state === 'bound' && near(hero, k.plan.tomb, KNIGHT.plunderRange);
    const plunder = atLid && this.g.interactHeld ? dt : 0;
    const ev = k.quest.step(dt, { playerNear: near(hero, k.plan.tomb, KNIGHT.findRange) || near(fam, k.plan.tomb, KNIGHT.findRange), runeBroken: k.broke, plunder, holding: this.g.interactHeld, bossFight });
    k.broke = false;
    switch (ev) {
      case 'found':
        this.g.banner(`${ico('quests/knight')} “I am Sir Aldric. Free me — or take my blade.”`);
        this.g.hud.toast('Breaking a rune frees him · opening the lid takes the blade · only one', 0x8fd8ff);
        this.g.sfx.calm();
        break;
      case 'rune': {
        this.g.hud.toast(`${ico('quests/knight')} A rune stone breaks (${k.quest.runes}/3) — the dead stir!`, 0x8fd8ff);
        this.raiseSkeletons();
        break;
      }
      case 'freed': {
        this.g.deeds.add('aldric');
        this.raiseSkeletons();
        const r = k.quest.claim();
        if (r) this.g.gainXp(r.xp);
        this.g.banner(`${ico('quests/knight')} Sir Aldric is free! “I will be there.”`);
        this.g.effects.burst(k.plan.tomb.x, 1.5, k.plan.tomb.z, new THREE.Color(0xbfe6ff), 40, 5, 0.12);
        this.g.events.push({ e: 'ring', x: q(k.plan.tomb.x), z: q(k.plan.tomb.z), r: 3, c: 0x8fd8ff });
        this.g.sfx.powerUp();
        k.riddle = null;
        break;
      }
      case 'plundered': {
        const r = k.quest.claim();
        if (r) this.g.gainXp(r.xp);
        this.g.pickups.spawn('item_epic', k.plan.tomb.x + 1.6, k.plan.tomb.z + 1.6, undefined, 0, artifact({ slot: 'weapon', weapon: 'onehand', rarity: 'epic', name: 'Aldric’s Oath', stats: { damage: 0.3, crit: 0.12 } }, artifactLevel(this.g.room)));
        this.g.banner('⚔️ You take Aldric’s Oath… the runes go dark');
        this.g.sfx.chest();
        break;
      }
      case 'left':
        this.g.hud.toast(`${ico('quests/knight')} Too late — Sir Aldric sleeps on`, 0x8fd8ff);
        k.riddle = null;
        break;
    }
    // The Necromancer fight: Sir Aldric stands with you — or is raised against you.
    if (bossFight && !k.fought) {
      k.fought = true;
      if (k.quest.state === 'freed') {
        this.aldric = new Ally('aldric', hero.x - 2, hero.z + 1, Infinity);
        this.g.scene.add(this.aldric.group);
        if (boss instanceof Monster) boss.summonCap = KNIGHT.skeletonCap;
        this.g.banner('⚔️ Sir Aldric stands with you!');
      }
    }
    if (bossFight && k.quest.state === 'plundered' && !k.raised && boss && boss.hp <= boss.maxHp * KNIGHT.raiseAt) {
      k.raised = true;
      this.g.enemies.spawnAwake(['knight'], boss.x + 3, boss.z + 2, this.g.dungeon.obstacles);
      this.g.banner('💀 “You woke him for me!” The Necromancer raises Sir Aldric!');
      this.g.sfx.wave();
    }
    this.updateAldric(dt);
    // The prompt, the tomb's look.
    if (!this.sidePrompt && (atLid || !this.g.dungeon.tentAt)) this.g.hud.actionBar.setPrompt(atLid ? 'Hold — take Sir Aldric’s blade' : null, k.quest.plunderHeld / KNIGHT.plunderSeconds);
    const solo = !fam && open ? k.stones.findIndex((st) => st.alive) : -1;
    k.site.update(k.quest.state, k.quest.runes, solo, k.quest.plunderHeld / KNIGHT.plunderSeconds, dt, this.g.time);
    return knightTrackerLine(k.quest);
  }

  /** Two skeletons crawl out near the tomb each time a rune stone breaks. */
  private raiseSkeletons(): void {
    const t = this.g.knight!.plan.tomb;
    this.g.enemies.spawnAwake(Array(KNIGHT.skeletonsPerStone).fill('skeleton'), t.x + 2.5, t.z - 2, this.g.dungeon.obstacles);
    this.g.effects.burst(t.x + 2.5, 0.4, t.z - 2, new THREE.Color(0xe0d6b8), 18, 4, 0.12);
  }

  /** Sir Aldric in the Necromancer fight; he goes when it's over. */
  private updateAldric(dt: number): void {
    const a = this.aldric;
    if (!a) return;
    if (!this.g.enemies.guardianAlive) a.dismiss();
    const p = this.g.player.position;
    const foe = this.g.enemies.all
      .filter((s) => s.alive && !s.hidden && !s.inert && !this.g.enemies.isAsleep(s) && Math.hypot(s.x - p.x, s.z - p.z) < 18)
      .sort((x, y) => Math.hypot(x.x - a.x, x.z - a.z) - Math.hypot(y.x - a.x, y.z - a.z))[0];
    const hit = a.update(dt, p, foe ?? null, this.g.dungeon.obstacles, this.g.time);
    if (hit) {
      for (const s of [...this.g.enemies.all]) {
        if (!s.alive || s.hidden || s.inert || Math.hypot(s.x - hit.x, s.z - hit.z) > KNIGHT.ally.radius + s.radius) continue;
        this.g.damage(s, s.x - a.x, s.z - a.z, KNIGHT.ally.damage);
      }
      this.g.effects.burst(hit.x, 1, hit.z, new THREE.Color(0xbfe6ff), 12, 4, 0.08);
    }
    if (a.done) {
      this.g.scene.remove(a.group);
      this.aldric = null;
    }
  }

  /** A blow on a rune stone: the familiar's riddles break them; playing solo, the hero's blows do (in order). */
  strikeRuneStone(stone: Enemy): void {
    const k = this.g.knight;
    if (!k) return;
    const open = k.quest.state === 'bound' || k.quest.state === 'freeing';
    if (!open) return;
    const solo = !(this.g.net?.familiarConnected && this.g.companion.kind);
    if (!solo) {
      if (!k.soloHint) this.g.hud.toast(`${ico('quests/knight')} The runes answer to your familiar’s riddles`, 0x8fd8ff);
      k.soloHint = true;
      return;
    }
    const next = k.stones.find((st) => st.alive);
    if (stone !== next) {
      this.g.hud.toast(`${ico('quests/knight')} Break the glowing one first`, 0x8fd8ff);
      return;
    }
    this.breakRuneStone(stone);
  }

  private breakRuneStone(stone: Enemy): void {
    stone.hurt(1e9, 0, 1);
    this.g.knight!.broke = true;
    this.g.effects.burst(stone.x, 1.2, stone.z, new THREE.Color(0x8fd8ff), 30, 5, 0.12);
    this.g.events.push({ e: 'ring', x: q(stone.x), z: q(stone.z), r: 1.6, c: 0x8fd8ff });
    this.g.sfx.burst();
  }

  /** The familiar's answer to a rune stone's riddle. */
  answerKnightRiddle(value: number): void {
    const k = this.g.knight;
    if (!k?.riddle || k.stoneAt < 0) return;
    if (value !== k.riddle.answer) {
      k.riddle = this.g.newRiddle(k.riddle);
      k.misses++;
      this.g.events.push({ e: 'riddle', ok: 0 });
      return;
    }
    const stone = k.stones[k.stoneAt];
    k.riddle = null;
    k.stoneAt = -1;
    this.g.events.push({ e: 'riddle', ok: 1, ...(k.quest.runes + 1 >= 3 ? { done: 1 } : {}) });
    if (stone?.alive) this.breakRuneStone(stone);
  }

  campTuple(): number[] {
    const c = this.camp!;
    return [
      CAMP_STATUSES.indexOf(c.quest.status), q(c.quest.alarmLeft), c.horns.filter((h) => !h.alive).length,
      ...c.quest.cages.map((s) => CAGE_STATES.indexOf(s)), ...c.quest.progress.map(q),
    ];
  }
}
