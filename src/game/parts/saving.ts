import { isDeed } from '../deeds';
import { GEAR_SLOTS, idsAfter } from '../items';
import { ROOMS } from '../../world/rooms';
import type { AnnexKind } from '../../world/annexes';
import { difficulty, setDifficulty } from '../difficulty';
import { PLACE_STATES } from '../places';
import { PLAYED, saveHero } from '../heroes';
import { keepSave, levelMark, SAVE_SHAPE, type RunState, type Save, type WorldState } from '../saves';
import type { Enemy } from '../enemies';
import type { Game } from '../Game';

/** Writes a run down, and takes it up again (saves.ts: what's kept, and where). */
export class Saving {
  private readonly g: Game;
  /** Everyone there when the level was made, in order. */
  private cast: Enemy[] = [];
  private mark = '';

  constructor(g: Game) {
    this.g = g;
  }

  /** A level has just been made. */
  begin(): void {
    this.cast = [...this.g.enemies.all];
    this.mark = levelMark(this.g.level);
    this.g.unsaved = 0;
  }

  /** Saves the run: at the start of a level, on the road, or at the door of `place` (at: where the hero comes out of it). */
  save(where: Save['where'], place: AnnexKind | null = null, at: { x: number; z: number } = this.g.player.position): void {
    const { g } = this;
    if (g.practice || g.headless || g.testing || g.state !== 'playing' || g.health <= 0) return;
    const kept = keepSave({
      v: SAVE_SHAPE, at: Date.now(), where, place, hero: g.heroClass, difficulty: difficulty(), room: g.room, seed: g.level.seed, mark: this.mark,
      score: g.score, playTime: g.playTime, run: this.run(), world: this.world(at),
    });
    if (kept) g.hud.saved(where === 'road');
  }

  private run(): RunState {
    const { g } = this;
    const { gear, bag, g: gold, parts } = g.inv.encode();
    return {
      health: g.health, mana: g.resources.mana, hardy: g.hardy, skills: g.leveling.encode(), last: g.leveling.lastRaised, spells: g.spellbook.encode(),
      books: [...g.magic.shelf], offer: g.magic.offer, inv: { gear, bag, g: gold, parts }, hooked: g.campHooked, deeds: [...g.deeds],
      cards: g.growth.encode(), meter: g.meter.value, famStats: { ...g.famStats }, runStats: { ...g.runStats },
    };
  }

  private world(at: { x: number; z: number }): WorldState {
    const { g } = this;
    const { fox, camp, places, sides, fleet } = g.quests;
    const here = new Set(g.enemies.all.filter((e) => e.alive && !e.removed));
    return {
      x: at.x, z: at.z,
      dead: this.cast.flatMap((e, i) => (here.has(e) ? [] : [i])),
      chests: g.chestsOpened, ambushed: [...g.ambushed], logs: g.logsBroken, landmarks: [...g.landmarksSeen], passage: !g.dungeon.hidden,
      seen: g.minimap.encode(), far: g.minimap.encodeFar(), loot: g.pickups.encode(),
      quests: sides.filter((s) => s.stage === 2).map((s) => ({ kind: s.plot.kind, t: s.tuple() })), fleet,
      places: places.map(({ annex, quest: p, eggs }) => ({ kind: annex.kind, state: PLACE_STATES.indexOf(p.state), prize: p.prize, view: p.view, running: p.running, eggs: [...eggs.whole] })),
      fox: fox?.quest.state ?? null,
      camp: camp && { status: camp.quest.status, cages: [...camp.quest.cages], direct: camp.quest.freedDirect, late: camp.quest.freedLate },
      knight: g.knight && { state: g.knight.quest.state, runes: g.knight.quest.runes, untold: g.knight.quest.untold },
      watched: g.quests.watched,
    };
  }

  /** Takes run `s` up again. (If an update has changed how its level is laid out, it starts at that level's beginning.) */
  load(s: Save): void {
    const { g } = this;
    const hero = PLAYED.includes(s.hero) ? s.hero : g.heroClass;
    setDifficulty(s.difficulty);
    saveHero(hero);
    g.hud.hero = hero;
    g.newGame(Math.min(s.room, ROOMS.length - 1), s.seed);
    this.restoreRun(s);
    if (this.mark === s.mark) this.restoreWorld(s.world);
    else g.hud.toast('The game has been updated: this level is laid out anew', 0xffe0a0);
    g.wave = g.room + 1; // (straight on: no waiting for Start)
    g.hud.setScore(g.score);
  }

  private restoreRun(s: Save): void {
    const { g } = this;
    const r = s.run;
    for (const slot of GEAR_SLOTS) g.inv.gear[slot] = r.inv.gear[slot] ?? null; // (an older save may lack a place)
    g.inv.bag.forEach((_, i) => (g.inv.bag[i] = r.inv.bag[i] ?? null));
    g.inv.gold = r.inv.g;
    g.inv.parts = { ...r.inv.parts };
    g.inv.version++;
    idsAfter([...Object.values(r.inv.gear), ...r.inv.bag, ...s.world.loot.map((l) => l.what)]);
    g.leveling.decode(r.skills);
    g.leveling.lastRaised = r.last as typeof g.leveling.lastRaised;
    g.offerSkill = r.skills.slice(1).every((n) => !n);
    g.spellbook.decode(r.spells);
    g.magic.shelf.splice(0, Infinity, ...r.books);
    g.magic.offer = r.books.length ? r.offer : null;
    g.showBooks();
    g.hardy = r.hardy;
    g.campHooked = r.hooked;
    g.deeds = new Set((r.deeds ?? []).filter(isDeed));
    g.growth.decode(r.cards);
    g.meter.value = r.meter;
    Object.assign(g.famStats, r.famStats);
    Object.assign(g.runStats, r.runStats);
    g.score = s.score;
    g.playTime = s.playTime;
    g.gear.wornKey = '';
    g.gear.refreshGear();
    g.showSkills();
    g.health = Math.max(1, Math.min(g.maxHealth, r.health));
    g.hud.setHealth(g.health);
    g.resources.mana = Math.min(g.resources.maxMana, r.mana);
    // (The merchant's word was given before this level was made.)
    if (g.campHooked) g.quests.camp?.quest.hook();
  }

  private restoreWorld(w: WorldState): void {
    const { g } = this;
    const { quests } = g;
    g.enemies.bury(w.dead.flatMap((i) => this.cast[i] ?? []));
    g.chestsOpened = w.chests;
    g.level.chests.forEach((_, i) => w.chests & (1 << i) && g.dungeon.openChest(i));
    g.ambushed = [...w.ambushed];
    for (const i of w.ambushed) g.dungeon.openSarcophagus(i);
    for (const o of g.dungeon.obstacles) if (o.prop !== undefined && w.ambushed.includes(o.prop)) o.shot = false;
    g.level.logs?.forEach((log, i) => w.logs & (1 << i) && g.dungeon.breakLog(log));
    g.logsBroken = w.logs;
    for (const l of w.landmarks) g.landmarksSeen.add(l);
    if (w.passage) g.dungeon.showPassage();
    g.minimap.decode(w.seen, w.far);
    for (const l of w.loot) g.pickups.spawn(l.type, l.x, l.z, undefined, l.amount, l.what);
    for (const q of w.quests) {
      const s = quests.sides.find((o) => o.plot.kind === q.kind);
      if (!s) continue;
      s.stage = 2;
      s.read(q.t);
    }
    quests.fleet = w.fleet;
    quests.watched = !!w.watched;
    for (const p of w.places) {
      const it = quests.places.find((o) => o.annex.kind === p.kind);
      if (!it) continue;
      Object.assign(it.quest, { state: PLACE_STATES[p.state] ?? 'unknown', prize: p.prize, view: p.view, running: p.running });
      p.eggs.forEach((whole, i) => (it.eggs.whole[i] = whole));
      if (p.prize && p.kind !== 'den') g.dungeon.openPrize(p.kind);
      if (p.running) g.dungeon.millRuns = true;
    }
    const { fox, camp } = quests;
    if (fox && (w.fox === 'home' || w.fox === 'closed')) {
      fox.quest.state = w.fox;
      fox.quest.rewarded = w.fox === 'home';
      if (w.fox === 'home') fox.kit.settle(fox.plan.den);
    }
    if (camp && w.camp) {
      camp.quest.status = w.camp.status;
      w.camp.cages.forEach((c, i) => (camp.quest.cages[i] = c));
      [camp.quest.freedDirect, camp.quest.freedLate] = [w.camp.direct, w.camp.late];
    }
    if (g.knight && w.knight) Object.assign(g.knight.quest, w.knight);
    g.player.spawn(w.x, w.z, 0);
    g.pack.arrive(g.player.position);
    g.companion.reset(w.x + 1.4, w.z + 0.8);
    g.dungeon.update(g.time, 0, g.player.position);
    quests.showWhere();
  }
}

