import { ico } from '../../icons';
import * as THREE from 'three';
import { type Enemy } from '../enemies';
import { ZONE_LIGHT } from '../zones';
import { artifactKeys, keyLabel } from '../abilities';
import { iconOf } from '../../ui/inventory';
import { pickAimTarget, walkMap, segmentCircleHit, type Circle } from '../combat';
import { resist } from '../resists';
import type { HeldMana } from '../../ui/vitals';
import { Burns, Charge, ELEMENT_COLOR, chargeTime, ENCHANT_BLOCK, ENCHANT_KEYS, MAX_ENCHANT_LEVELS, SPELLBOOK, SPELL_VALUES, liftHeight, wallRocks, Spellbook, WET, isArea, isEnchant, manaCost, type BookLevel, type AreaKey, type EnchantKey, type Letter, type SpellKey } from '../spells';
import { engravePrice } from '../inventory';
import { type SpellView } from '../../ui/spellpanel';
import { KITS, SKILL_VALUES } from '../skills';
import { PLATES } from '../../player/plates';
import { TidalWave } from '../teamfx';
import { ENCHANT_CHAIN, ENCHANT_FIRE, ENCHANT_FROST, LOOK_FIREBALL } from '../arrows';
import { q } from '../../net/snapshot';
import type { Game } from '../Game';
import { AIM_ASSIST_ANGLE, TOUCH_AIM_ASSIST_ANGLE, AIM_ASSIST_RANGE, HASTE_COLOR, WATER_BLUE } from './shared';

/** The hero’s magic at work (spells.ts has its rules and numbers): the book, letters and charging, and what each school does. */
export class Magic {
  private readonly g: Game;

  constructor(g: Game) {
    this.g = g;
  }

  /** Books waiting to be read (`fresh`: bought, so only new spells), and the spells of the first one, once open, to pick from. */
  readonly shelf: { book: BookLevel; fresh: boolean }[] = [];
  offer: SpellKey[] | null = null;
  /** The spell letters typed so far. */
  letters = '';
  /** The enchantments on the weapon (they stay on until they're put out), in the order they were lit. */
  readonly enchants = new Set<EnchantKey>();
  /** Meteors on their way down, and foes on fire. */
  meteors: { x: number; z: number; r: number; t: number; amount: number }[] = [];
  /** The hero's waves rolling and storms raging, and foes wet from them (seconds left). */
  waves: { fx: TidalWave; x: number; z: number; dx: number; dz: number; width: number; level: number; amount: number; hit: Set<Enemy> }[] = [];
  storms: { r: number; t: number; next: number; level: number; amount: number; frozen: Set<Enemy> }[] = [];
  readonly wet = new Map<Enemy, number>();
  /** Sky Drops going on: who is up in the air (and bosses, who aren't), and for how long. */
  skyDrops: { t: number; total: number; amount: number; foes: Enemy[] }[] = [];
  slams: { s: Enemy; dx: number; dz: number; t: number; amount: number }[] = [];
  /** Stone Skin: damage it can still soak up, of how much, and seconds left. */
  skin = 0;
  private skinMax = 1;
  private skinLeft = 0;
  /** Rock Walls standing: their rocks (among the level's obstacles, `into`), and how long a boss has been pushing. */
  rockWalls: { id: number; rocks: Circle[]; into: Circle[]; t: number; press: number }[] = [];
  private nextWall = 1;
  /** Foes turned to stone: seconds left, and what the hit that shatters them adds. */
  readonly stoned = new Map<Enemy, { t: number; bonus: number }>();
  aimingStored = false;
  /** The artifact's spell being aimed or charging: cast by touch, without letters. */
  touched: SpellKey | null = null;
  /** Second Chance: seconds left, and the level it was cast at; and seconds nothing can hurt the hero, just back from the dead. */
  chanceLeft = 0;
  private chanceLevel = 1;
  /** Haste: seconds left, and the level it was cast at. */
  hasteLeft = 0;
  private hasteLevel = 1;
  /** Overcharge likewise, and Thunderbolts about to strike. */
  overLeft = 0;
  private overLevel = 1;
  bolts: { foe: Enemy; t: number; amount: number }[] = [];
  readonly burns = new Burns<Enemy>();
  /** Seconds until "no spells yet" may be said again. */
  castHint = 0;

  /** Foes about to be shown in ice (one a wave carries, once it's come to rest). */
  private frost: { s: Enemy; wait: number; t: number }[] = [];

  private held: HeldMana[] = [];

  spellView(): SpellView {
    const b = this.g.spellbook;
    return { hero: this.g.heroClass, known: b.known.map((key) => ({ key, level: b.level(key), active: b.isActive(key) })), limit: b.limit, offer: this.offer, book: this.offer ? this.shelf[0].book : null, level: (k) => b.level(k), here: this.g.gear.atShrine, jeweller: this.g.gear.atJeweller ? engravePrice(this.g.room + 1) : null, gold: this.g.inv.gold, artifacts: this.g.inv.artifacts, worn: b.wornSpells, artifactRoom: b.artifactRoom };
  }

  /** Opens / closes the spells; a waiting book opens with them. */
  toggleSpells(): void {
    if (this.g.state !== 'playing' || this.g.headless) return;
    if (this.g.spellPanel.isOpen) {
      this.closeSpells();
      return;
    }
    this.openBook();
    if (this.g.bagPanel.isOpen && this.g.phase !== 'shop') this.g.bagPanel.close();
    this.g.skillPanel.close();
    this.g.questPanel.close();
    this.g.spellPanel.open(this.spellView());
    if (document.pointerLockElement) document.exitPointerLock();
  }

  /** The next waiting book lays out its three. One with nothing left to teach is worth gold instead. */
  openBook(): void {
    while (this.shelf.length && !this.offer) {
      const { book, fresh } = this.shelf[0];
      const pages = this.g.spellbook.offer(Math.random, book, fresh);
      if (pages.length) {
        this.offer = pages;
        return;
      }
      this.shelf.shift();
      this.g.inv.addGold(50);
      this.g.hud.toast(`📖 Nothing left to learn in Magic Book ${book}: +50 ${ico('items/gold')}`, 0xffd24a);
      this.g.showBooks();
    }
  }

  /** A book bought is read at once, before any that wait (but after one that's open). */
  buyBook(book: BookLevel): void {
    this.shelf.splice(this.offer ? 1 : 0, 0, { book, fresh: true });
    this.g.showBooks();
    this.openBook();
  }

  /** (A book not picked from yet stays, with the same three.) */
  closeSpells(): void {
    this.g.spellPanel.close();
    if (this.g.state === 'playing' && this.g.phase !== 'shop' && !this.g.panelOpen) this.g.player.activate();
  }

  /** The book's spell is chosen. */
  pickSpell(k: SpellKey): void {
    if (!this.offer?.includes(k)) return;
    this.offer = null;
    this.shelf.shift();
    this.g.showBooks();
    const p = this.g.player.position;
    this.g.learnSpell(k, p.x, p.z);
    this.openBook(); // on to the next one
    if (this.offer || this.g.gear.atShrine) this.g.spellPanel.update(this.spellView());
    else this.closeSpells();
  }

  /** Before the statue, with no room left: a known spell takes an active one's place. */
  swapSpell(out: SpellKey, k: SpellKey): void {
    if (!this.g.gear.atShrine || !this.g.spellbook.swap(out, k)) return;
    this.putOut(out);
    this.g.sfx.coin();
    this.g.spellPanel.update(this.spellView());
  }

  /** Before the statue: a known spell becomes active, or is put away. */
  toggleActiveSpell(k: SpellKey): void {
    if (!this.g.gear.atShrine || !this.g.spellbook.toggleActive(k)) return;
    this.putOut(k);
    this.g.sfx.coin();
    this.g.spellPanel.update(this.spellView());
  }

  /** A tap on a spell in the bar: an artifact's is cast; the others have to be typed. */
  tapSpell(k: SpellKey): void {
    const { icon, name, letters, element } = SPELLBOOK[k];
    if (this.g.spellbook.touchable.includes(k)) this.touchArtifact(k);
    else if (this.g.spellbook.wornSpells.some((s) => s.key === k)) this.g.spellPanel.onWake?.(k); // (asleep)
    else if (this.castHint <= 0) {
      this.g.hud.toast(`${icon} ${name}: type ${letters}`, ELEMENT_COLOR[element]);
      this.castHint = 1.5;
    }
  }

  /** Touching a worn artifact casts its spell: no letters. (A spell for an area is aimed first, and sent with a second touch.) */
  touchArtifact(k: SpellKey): void {
    if (this.g.charging || !this.canType()) return;
    if (this.touched !== k) {
      this.clearLetters();
      this.touched = k;
    }
    this.cast();
    if (!this.g.charging && this.g.player.reach === null) this.touched = null; // cast, or it couldn't be
  }

  /** Whether the hero's hands are free for magic (says why not). */
  private canType(): boolean {
    if (this.g.state !== 'playing' || !this.g.player.isActive || this.g.panelOpen || this.g.phase === 'transition' || this.g.phase === 'shop') return false;
    if (this.g.bearLeft <= 0 && this.g.robotLeft <= 0) return true;
    if (this.castHint <= 0) this.g.hud.toast(this.g.robotLeft > 0 ? `${ico('skills/steamrobot')} Hands on the levers: no spells` : `${ico('skills/werebear')} Paws can’t cast spells`, 0x9a9a9a);
    this.castHint = 1.5;
    return false;
  }

  /** The active spells on the action bar, and beside them those in the artifacts worn. */
  showSpells(): void {
    const b = this.g.spellbook;
    const keys = artifactKeys(this.g.hud.actionBar.keys);
    const tile = (key: SpellKey) => ({ key, level: b.power(key), poor: !isEnchant(key) && this.g.resources.mana < manaCost(key, b.power(key)), on: isEnchant(key) && this.enchants.has(key) });
    const typed = b.active.map(tile);
    const touched = b.touchable.map((key, i) => ({ ...tile(key), item: this.holder(key), touch: keys[i] && keyLabel(keys[i]) }));
    // (A few of those asleep, so it's clear where they went.)
    const free = Math.max(0, Math.min(4 - touched.length, 6 - typed.length - touched.length));
    const asleep = b.wornSpells.filter((s) => !s.awake && !s.active).slice(0, free).map(({ key }) => ({ ...tile(key), item: this.holder(key), asleep: true }));
    this.g.hud.actionBar.setSpells([...typed, ...touched, ...asleep], this.letters);
  }

  /** The picture of the thing worn that holds spell `k`. */
  private holder(k: SpellKey): string {
    const it = Object.values(this.g.inv.gear).find((e) => e?.spells?.some((s) => s.k === k));
    return it ? iconOf(it) : '✨';
  }

  /** A spell letter (Z X C V B N, or its button). */
  typeLetter(l: Letter): void {
    if (this.g.charging) return; // one spell at a time
    if (!this.canType()) return;
    if (!this.g.spellbook.active.length) {
      const own = this.g.spellbook.touchable.length;
      if (this.castHint <= 0) this.g.hud.toast(own ? `✨ Artifact spells need no letters${this.g.touch ? ': tap one' : `: press ${keyLabel(artifactKeys(this.g.hud.actionBar.keys)[0])}`}` : '✨ No spells yet', 0x9a9a9a);
      this.castHint = 1.5;
      return;
    }
    this.touched = null;
    this.letters = Spellbook.type(this.letters, l);
    this.g.player.reach = null; // (typing on puts an aiming circle away)
    this.aimingStored = false;
    this.g.sfx.letter(this.letters.length);
  }

  /** An area spell is activated: its circle comes up at the nearest foe ahead, and the next click sends it there. */
  aimSpell(k: AreaKey): void {
    const range = SPELL_VALUES[k].reach;
    const p = this.g.player.position;
    const at = this.g.aimedSpot(range[1], 9);
    this.g.player.reachRange = range;
    this.g.player.reach = Math.max(range[0], Math.min(range[1], Math.hypot(at.x - p.x, at.z - p.z)));
    this.g.sfx.letter(1);
  }

  clearLetters(): void {
    this.letters = '';
    this.touched = null;
    this.g.charging = null;
    this.g.magicFx.setCharge(null);
    this.g.player.reach = null;
    this.aimingStored = false;
    this.g.magicFx.setAim(null);
    this.g.hud.castBar.show(null);
  }

  /** The right button (or Cast): casts what's typed; an area spell takes a second one, at the spot. */
  cast(): void {
    if (this.g.state !== 'playing' || !this.g.player.isActive || this.g.panelOpen || this.g.charging) return;
    if (!this.letters && !this.touched) {
      if (this.aimingStored) this.g.skills.release();
      return;
    }
    const k = this.touched ?? this.g.spellbook.match(this.letters);
    if (!k) {
      const p = this.g.player.position;
      this.g.effects.burst(p.x, 1.4, p.z, new THREE.Color(0x8a8a94), 10, 2, 0.1);
      this.g.sfx.fizzle();
      this.g.hud.castBar.fizzle();
      this.letters = '';
      this.g.player.reach = null;
      return;
    }
    if (this.g.phase === 'ready' && !this.g.practice && !isEnchant(k)) return; // nothing to aim at until the hero starts
    const cost = manaCost(k, this.g.spellbook.power(k));
    if (isArea(k) && this.g.player.reach === null && this.g.resources.mana >= cost) {
      this.aimSpell(k);
      return;
    }
    if (!chargeTime(k, this.g.spellbook.power(k))) this.letGo(k, false);
    else if (this.canCast(k, false)) {
      this.g.charging = new Charge(k, this.g.spellbook.power(k));
      this.g.skills.act('Gather');
      this.g.sfx.letter(1);
    }
  }

  /** A big spell charges: its mana flows in, the circle fills, and then it goes off. */
  private updateCharging(dt: number): void {
    const c = this.g.charging;
    if (!c) return;
    const p = this.g.player.position;
    const quarter = Math.floor(c.share * 4);
    const state = c.step(dt, (mana) => this.g.resources.spendMana(mana));
    if (state === 'dry') {
      this.breakCharge('Out of mana: your spell broke');
      return;
    }
    const color = ELEMENT_COLOR[SPELLBOOK[c.key].element];
    this.g.magicFx.setCharge({ x: p.x, z: p.z, share: c.share, color });
    if (this.g.steps % 5 === 0) {
      const a = Math.random() * Math.PI * 2;
      this.g.effects.burst(p.x + Math.cos(a) * 1.4, 0.3, p.z + Math.sin(a) * 1.4, new THREE.Color(color), 2, 1.6, 0.1);
    }
    if (state === 'charging') {
      if (Math.floor(c.share * 4) > quarter) this.g.sfx.letter(quarter + 2);
      return;
    }
    if (this.letGo(c.key, true)) {
      this.g.skills.act('Cast');
      this.spellFx(p.x, p.z, color, 2.2, 14);
    } else {
      // Nobody left to cast it on: that's no fault of the hero's.
      this.g.resources.addMana(c.paid);
      this.clearLetters();
      this.g.skills.act('Falter');
    }
  }

  /** The charge is broken, and the mana that went into it is gone. */
  breakCharge(why: string): void {
    if (!this.g.charging) return;
    const p = this.g.player.position;
    this.clearLetters();
    this.g.skills.act('Falter');
    this.spellFx(p.x, p.z, 0x8a8a94, 0, 18);
    this.g.sfx.fizzle();
    this.g.hud.toast(`✦ ${why}`, 0xff9a8a);
  }

  /** Whether `k` can be cast now (says why not): somebody to cast it on, and the mana (unless it's `paid`). */
  private canCast(k: SpellKey, paid: boolean): boolean {
    const d = SPELLBOOK[k];
    if (k === 'thunderbolt' && !this.strongestFoe()) {
      this.g.hud.toast(`${ico('spells/thunderbolt')} No monster in sight`, 0xfff06a); // (nothing is spent, and the letters stay)
      return false;
    }
    if ((k === 'skyDrop' || k === 'petrify' || k === 'flash') && !this.foesAround(SPELL_VALUES[k].radius[this.g.spellbook.power(k) - 1]).length) {
      this.g.hud.toast(`${d.icon} No monster close enough`, ELEMENT_COLOR[d.element]); // (likewise)
      return false;
    }
    if (!paid && this.g.resources.mana < manaCost(k, this.g.spellbook.power(k))) {
      this.g.hud.toast('✦ Not enough mana', 0x8fd0ff); // (the letters stay)
      return false;
    }
    return true;
  }

  /** Spell `k` goes off (`paid`: it was kept, so it costs no more). False if it can't now: nothing is spent. */
  letGo(k: SpellKey, paid: boolean): boolean {
    if (!this.canCast(k, paid)) return false;
    const d = SPELLBOOK[k];
    const target = k === 'thunderbolt' ? this.strongestFoe() : null;
    const around = k === 'skyDrop' || k === 'petrify' || k === 'flash' ? this.foesAround(SPELL_VALUES[k].radius[this.g.spellbook.power(k) - 1]) : null;
    if (!paid) this.g.resources.spendMana(manaCost(k, this.g.spellbook.power(k)));
    const p = this.g.player.position;
    const level = this.g.spellbook.power(k);
    if (isEnchant(k)) {
      const on = !this.enchants.has(k);
      if (on && this.enchantLevels + level > MAX_ENCHANT_LEVELS) {
        this.g.hud.toast('✦ No mana left to hold it: put another enchantment out first', 0x8fd0ff);
        this.clearLetters();
        return false;
      }
      if (on) this.enchants.add(k);
      else this.enchants.delete(k);
      this.enchantsChanged();
      this.spellFx(p.x, p.z, ELEMENT_COLOR[d.element], on ? 1.6 : 0, on ? 24 : 8);
      if (on) this.g.sfx.powerUp();
      else this.g.sfx.fizzle();
    } else if (k === 'fireball') {
      const dir = this.aimAt();
      this.g.player.faceShot(dir);
      this.g.arrows.fire(p.x + dir.x * 0.8, p.z + dir.z * 0.8, dir, { look: LOOK_FIREBALL, power: SPELL_VALUES.fireball.damage[level - 1] });
      this.g.sfx.whoosh();
      this.g.events.push({ e: 'twang' });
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
      this.g.sfx.powerUp();
    } else if (k === 'thunderbolt') {
      const V = SPELL_VALUES.thunderbolt;
      this.g.player.faceShot(this.g.aim.set(target!.x - p.x, 0, target!.z - p.z).normalize());
      this.bolts.push({ foe: target!, t: V.delay, amount: this.g.arrowDamage() * V.damage[level - 1] });
      this.spellFx(p.x, p.z, ELEMENT_COLOR.electric, 0, 14);
    } else if (k === 'haste') {
      this.hasteLeft = SPELL_VALUES.haste.seconds;
      this.hasteLevel = level;
      this.spellFx(p.x, p.z, ELEMENT_COLOR.air, 2.2, 26);
      this.g.sfx.whoosh();
    }
    else {
      const V = SPELL_VALUES.meteor;
      const at = this.aimSpot();
      const r = V.radius[level - 1];
      this.g.player.faceShot(this.g.aim.set(at.x - p.x, 0, at.z - p.z).normalize());
      this.meteors.push({ x: at.x, z: at.z, r, t: V.delay, amount: this.g.arrowDamage() * V.damage[level - 1] });
      this.g.magicFx.meteor(at.x, at.z, r, V.delay);
      this.g.events.push({ e: 'meteor', x: q(at.x), z: q(at.z), r, t: V.delay });
      this.g.sfx.meteor();
    }
    this.clearLetters();
    this.g.lessons?.did('spell');
    return true;
  }

  /** The key that keeps the typed spell for later, if it can be now. */
  private get keepKey(): string | null {
    const r = this.g.leveling.rank('reserve');
    if (this.g.heroClass !== 'mage' || !r || this.g.skills.stored.length >= SKILL_VALUES.reserve.holds[r - 1] || this.g.cooldowns.of('reserve') > 0) return null;
    return keyLabel(this.g.hud.actionBar.keys[KITS.mage!.indexOf('reserve')]);
  }

  /** Where the aiming circle is: along the aim, short of walls. */
  private aimSpot(): { x: number; z: number } {
    const p = this.g.player.position;
    const dir = this.g.player.aimDirection(this.g.aim);
    const d = this.g.player.reach ?? SPELL_VALUES.meteor.reach[0];
    const t = walkMap().raycast(p.x, p.z, p.x + dir.x * d, p.z + dir.z * d, 0.5) ?? 1;
    return { x: p.x + dir.x * d * t, z: p.z + dir.z * d * t };
  }

  /** The letters on screen, the aiming circle, meteors coming down, and foes on fire. */
  updateMagic(dt: number): void {
    this.castHint = Math.max(0, this.castHint - dt);
    this.g.magicFx.update(dt, this.g.camera.position);
    this.updateCharging(dt);
    if (this.letters || this.touched) {
      const match = this.touched ?? this.g.spellbook.match(this.letters);
      this.g.hud.castBar.show({ letters: this.letters, match, cost: match ? manaCost(match, this.g.spellbook.power(match)) : 0, charging: !!this.g.charging, affordable: !match || !!this.g.charging || this.g.resources.mana >= manaCost(match, this.g.spellbook.power(match)), on: !!match && isEnchant(match) && this.enchants.has(match), aiming: this.g.player.reach !== null, ahead: this.touched ? [] : this.g.spellbook.ahead(this.letters), touch: this.touched ? keyLabel(artifactKeys(this.g.hud.actionBar.keys)[this.g.spellbook.touchable.indexOf(this.touched)] ?? 'Unbound') : null, keep: match && !this.touched && !this.g.charging && !isEnchant(match) ? this.keepKey : null });
      this.g.magicFx.setAim(isArea(match) && this.g.player.reach !== null ? { ...this.aimSpot(), r: SPELL_VALUES[match].radius[this.g.spellbook.power(match) - 1], color: match === 'meteor' ? 0xff7a2a : 0x7fd0ff } : null);
    } else if (this.aimingStored && isArea(this.g.skills.stored[0])) this.g.magicFx.setAim({ ...this.aimSpot(), r: SPELL_VALUES[this.g.skills.stored[0]].radius[this.g.spellbook.power(this.g.skills.stored[0]) - 1], color: 0xff7a2a });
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
    for (const { foe, damage } of this.burns.tick(dt, (s) => s.alive)) this.g.damage(foe, 0, 0, damage, false, 'fire');
    if (this.g.steps % 8 === 0)
      for (const s of this.burns.foes) {
        this.g.effects.burst(s.x + (Math.random() - 0.5) * s.radius, s.radius * (0.6 + Math.random()), s.z + (Math.random() - 0.5) * s.radius, new THREE.Color(this.g.steps % 16 ? 0xff6a2a : 0xffb04a), 3, 1.6, 0.13);
        if (this.g.steps % 24 === 0) this.g.events.push({ e: 'burst', x: q(s.x), z: q(s.z), c: 0xff6a2a, n: 4 });
      }
  }

  // ── Air (spells.ts) ──

  /** How much faster the hero runs and attacks (0: no Haste). */
  get haste(): number {
    return this.hasteLeft > 0 ? SPELL_VALUES.haste.speed[this.hasteLevel - 1] : 0;
  }

  private updateHaste(dt: number): void {
    if (this.hasteLeft <= 0) return;
    this.hasteLeft -= dt;
    // Wisps left behind on the run.
    if (this.g.steps % 5 === 0 && this.g.player.motion.speed > 1) {
      const p = this.g.player.position;
      this.g.effects.burst(p.x + (Math.random() - 0.5) * 0.8, 0.4 + Math.random() * 1.4, p.z + (Math.random() - 0.5) * 0.8, HASTE_COLOR, 2, 0.8, 0.1);
      if (this.g.steps % 20 === 0) this.g.events.push({ e: 'burst', x: q(p.x), z: q(p.z), c: HASTE_COLOR.getHex(), n: 3 });
    }
  }

  private castGust(level: number): void {
    const V = SPELL_VALUES.gust;
    const p = this.g.player.position;
    const dir = this.aimAt();
    this.g.player.faceShot(dir);
    const reach = V.reach[level - 1];
    const h = Math.atan2(dir.x, dir.z);
    const amount = this.g.arrowDamage();
    this.g.magicFx.gust(p.x, p.z, h, reach);
    this.g.events.push({ e: 'gust', x: q(p.x), z: q(p.z), h: q(h), r: reach });
    this.g.sfx.gust();
    for (const s of this.foesNear(p.x, p.z, reach)) {
      if (s.inert || s.kind === 'runestone' || !walkMap().lineOfSight(p, s)) continue;
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      // (One right on top of the hero is caught whichever way it stands.)
      const dx = d > 0.3 ? (s.x - p.x) / d : dir.x;
      const dz = d > 0.3 ? (s.z - p.z) / d : dir.z;
      if (d > s.radius + 0.6 && dx * dir.x + dz * dir.z < Math.cos(V.arc)) continue;
      this.g.enemies.wake(s);
      this.g.damage(s, dx, dz, amount * V.damage[level - 1], true, 'air');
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
      this.g.damage(h.s, 0, 0, h.amount, false, 'air');
      this.spellFx(h.s.x + h.dx * h.s.radius, h.s.z + h.dz * h.s.radius, 0xd8d2c4, 0, 14);
      this.g.shake = Math.max(this.g.shake, 0.22);
      this.g.sfx.slam();
    }
    this.slams = this.slams.filter((h) => h.t > 0);
  }

  /** Would a foe thrown `metres` along (dx, dz) run into a wall, a tree or a rock? */
  private blocked(s: Enemy, dx: number, dz: number, metres: number): boolean {
    if (walkMap().raycast(s.x, s.z, s.x + dx * metres, s.z + dz * metres, s.radius * 0.9) !== null) return true;
    return this.g.dungeon.obstacles.some((o) => {
      const along = (o.x - s.x) * dx + (o.z - s.z) * dz;
      return !o.low && along > 0 && along < metres + o.radius + s.radius && Math.abs((o.x - s.x) * dz - (o.z - s.z) * dx) < o.radius + s.radius * 0.7;
    });
  }

  /** Everyone in sight within `r` of the hero, bosses too (not things). */
  foesAround(r: number): Enemy[] {
    const p = this.g.player.position;
    return this.foesNear(p.x, p.z, r).filter((s) => !s.inert && s.kind !== 'runestone' && walkMap().lineOfSight(p, s));
  }

  private castSkyDrop(level: number, foes: Enemy[]): void {
    const V = SPELL_VALUES.skyDrop;
    const p = this.g.player.position;
    const [r, total] = [V.radius[level - 1], V.seconds[level - 1]];
    for (const s of foes) this.g.enemies.wake(s);
    this.skyDrops.push({ t: 0, total, amount: this.g.arrowDamage() * V.damage[level - 1], foes });
    this.g.magicFx.skyDrop(p.x, p.z, r, total);
    this.g.events.push({ e: 'skydrop', x: q(p.x), z: q(p.z), r, t: total });
    this.g.sfx.updraft(total);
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
        this.g.damage(s, 0, 0, d.amount * (s.bossName ? SPELL_VALUES.skyDrop.heavy : 1), true, 'air');
        this.spellFx(s.x, s.z, 0xd8d2c4, s.radius + 0.6, 12);
      }
    this.g.shake = Math.max(this.g.shake, 0.5);
    this.g.sfx.crash();
  }

  // ── Earth (spells.ts) ──

  private castSkin(level: number): void {
    const V = SPELL_VALUES.stoneSkin;
    const p = this.g.player.position;
    this.skin = this.skinMax = V.soak[level - 1];
    this.skinLeft = V.seconds;
    this.showSkin();
    this.spellFx(p.x, p.z, ELEMENT_COLOR.earth, 1.8, 24);
    this.g.sfx.rocks();
  }

  get plates(): number {
    return this.skin > 0 ? Math.ceil((this.skin / this.skinMax) * PLATES) : 0;
  }

  showSkin(): void {
    this.g.elf.setPlates(this.plates);
    this.g.hud.setPlates(this.skin);
  }

  /** Damage about to be taken: what's left of it once Stone Skin has had its share. */
  soakUp(taken: number): number {
    if (this.skin <= 0) return taken;
    const p = this.g.player.position;
    const soaked = Math.min(this.skin, taken);
    this.skin -= soaked;
    this.showSkin();
    this.g.magicFx.shatter(p.x, p.z, this.skin > 0 ? 0 : 1);
    this.g.events.push({ e: 'shatter', x: q(p.x), z: q(p.z), r: this.skin > 0 ? 0 : 1 });
    this.g.numbers.show(soaked, p.x, 2.7, p.z, 'earth');
    this.g.sfx.slam();
    return taken - soaked;
  }

  private castRockWall(level: number): void {
    const V = SPELL_VALUES.rockWall;
    const p = this.g.player.position;
    const dir = this.aimAt();
    this.g.player.faceShot(dir);
    const [dx, dz, map] = [dir.x, dir.z, walkMap()];
    // (Nearer, with something solid in the way.)
    const at = Math.max(1.6, V.ahead * (map.raycast(p.x, p.z, p.x + dx * V.ahead, p.z + dz * V.ahead, 0.3) ?? 1));
    const mid = { x: p.x + dx * at, z: p.z + dz * at };
    const rocks: Circle[] = wallRocks(mid.x, mid.z, dx, dz, V.width[level - 1]).filter((r) => map.clear(r.x, r.z, 0.2) && map.lineOfSight(p, r)).map((r) => ({ ...r, own: true }));
    if (!rocks.length) rocks.push({ ...mid, radius: 0.55, own: true });
    const wall = { id: this.nextWall++, rocks, into: this.g.dungeon.obstacles, t: V.seconds[level - 1], press: 0 };
    wall.into.push(...rocks);
    this.rockWalls.push(wall);
    this.g.magicFx.rockWall(wall.id, rocks, wall.t);
    this.g.events.push({ e: 'rocks', i: wall.id, p: rocks.flatMap((r) => [q(r.x), q(r.z)]), t: wall.t });
    this.g.sfx.rocks();
    this.g.shake = Math.max(this.g.shake, 0.35);
    for (const s of [...this.g.enemies.all]) {
      if (!s.alive || s.hidden || s.inert || s.kind === 'runestone') continue;
      if (!rocks.some((r) => Math.hypot(s.x - r.x, s.z - r.z) <= V.reach + s.radius) || !map.lineOfSight(p, s)) continue;
      this.g.enemies.wake(s);
      // Thrown off to whichever side of it they stand.
      const side = (s.x - mid.x) * dx + (s.z - mid.z) * dz < -0.2 ? -1 : 1;
      this.g.damage(s, dx * side, dz * side, this.g.arrowDamage() * V.damage[level - 1], true, 'earth');
    }
  }

  dropWall(w: { rocks: Circle[]; into: Circle[] }): void {
    for (const r of w.rocks) {
      const i = w.into.indexOf(r);
      if (i >= 0) w.into.splice(i, 1);
    }
  }

  /** Is one of the hero's walls between a and b? */
  walledOff(a: { x: number; z: number }, b: { x: number; z: number }): boolean {
    return this.rockWalls.some((w) => w.rocks.some((r) => segmentCircleHit(a.x, a.z, b.x, b.z, r) !== null));
  }

  private castPetrify(level: number, foes: Enemy[]): void {
    const V = SPELL_VALUES.petrify;
    const p = this.g.player.position;
    const r = V.radius[level - 1];
    for (const s of foes) {
      this.g.enemies.wake(s);
      const k = s.bossName ? V.heavy : 1;
      this.stoned.set(s, { t: V.seconds[level - 1] * k, bonus: this.g.arrowDamage() * V.shatter[level - 1] * k });
      s.stone = true;
      s.stun(0.15);
    }
    this.g.magicFx.petrify(p.x, p.z, r);
    this.g.events.push({ e: 'petrify', x: q(p.x), z: q(p.z), r });
    this.g.sfx.petrify();
    this.g.shake = Math.max(this.g.shake, 0.3);
  }

  /** The hero hits a foe that's turned to stone: it breaks. Returns what that adds to the hit. */
  breakStone(s: Enemy): number {
    const stone = this.stoned.get(s);
    if (!stone) return 0;
    this.stoned.delete(s);
    s.stone = false;
    this.g.magicFx.shatter(s.x, s.z, s.radius);
    this.g.events.push({ e: 'shatter', x: q(s.x), z: q(s.z), r: q(s.radius) });
    this.g.sfx.shatter();
    this.g.shake = Math.max(this.g.shake, 0.25);
    return stone.bonus;
  }

  private updateEarth(dt: number): void {
    if (this.skin > 0 && (this.skinLeft -= dt) <= 0) {
      this.skin = 0;
      this.showSkin();
    }
    for (const w of this.rockWalls) {
      w.t -= dt;
      const pushed = this.g.enemies.all.some((s) => s.alive && s.bossName && !s.hidden && !s.stunned && w.rocks.some((r) => Math.hypot(s.x - r.x, s.z - r.z) < s.radius + r.radius + 0.25));
      if (pushed && (w.press += dt) >= SPELL_VALUES.rockWall.hold) {
        w.t = 0;
        this.g.magicFx.smashWall(w.id);
        this.g.events.push({ e: 'smash', i: w.id });
        this.g.sfx.crash();
        this.g.shake = Math.max(this.g.shake, 0.4);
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
    const p = this.g.player.position;
    const r = V.radius[level - 1];
    for (const s of foes) this.g.enemies.blind(s, V.seconds[level - 1] * (s.bossName ? V.heavy : 1));
    this.g.magicFx.flash(p.x, p.z, r);
    this.g.events.push({ e: 'flash', x: q(p.x), z: q(p.z), r });
    this.g.sfx.flash();
  }

  private castCircle(level: number): void {
    const V = SPELL_VALUES.healingCircle;
    const p = this.g.player.position;
    this.g.zones.push({ id: this.g.nextZoneId++, kind: ZONE_LIGHT, x: p.x, z: p.z, r: V.radius[level - 1], t: V.seconds, healed: true, heal: V.heal[level - 1] });
    this.spellFx(p.x, p.z, ELEMENT_COLOR.light, V.radius[level - 1], 20);
    this.g.sfx.blessing();
  }

  private castChance(level: number): void {
    const p = this.g.player.position;
    this.chanceLeft = SPELL_VALUES.secondChance.seconds;
    this.chanceLevel = level;
    this.showChance();
    this.spellFx(p.x, p.z, ELEMENT_COLOR.light, 1.8, 28);
    this.g.sfx.blessing();
  }

  showChance(): void {
    this.g.elf.setHalo(this.chanceLeft > 0);
    this.g.hud.setChance(this.chanceLeft);
  }

  /** Second Chance: the hero would have died. */
  revive(): void {
    const V = SPELL_VALUES.secondChance;
    const p = this.g.player.position;
    const l = this.chanceLevel - 1;
    this.chanceLeft = 0;
    this.showChance();
    this.g.health = Math.round(this.g.maxHealth * V.health[l]);
    this.g.hud.setHealth(this.g.health);
    this.g.skills.risen = V.safe;
    this.g.invulnerable = Math.max(this.g.invulnerable, V.safe);
    this.g.magicFx.revive(p.x, p.z, V.radius);
    this.g.events.push({ e: 'revive', x: q(p.x), z: q(p.z), r: V.radius });
    this.g.hud.toast(`${ico('spells/secondChance')} Second Chance!`, ELEMENT_COLOR.light);
    this.g.sfx.revive();
    this.g.shake = Math.max(this.g.shake, 0.5);
    for (const s of this.foesAround(V.radius)) {
      this.g.enemies.wake(s);
      const d = Math.hypot(s.x - p.x, s.z - p.z) || 1;
      const [dx, dz] = [(s.x - p.x) / d, (s.z - p.z) / d];
      this.g.damage(s, dx, dz, this.g.arrowDamage() * V.damage[l], true, 'light');
      if (s.alive && !s.bossName) s.shove(dx, dz, V.push);
    }
  }

  private updateLight(dt: number): void {
    this.g.skills.risen = Math.max(0, this.g.skills.risen - dt);
    if (this.chanceLeft > 0) {
      this.chanceLeft = Math.max(0, this.chanceLeft - dt);
      this.showChance();
    }
    // Circles don't add up: the best one underfoot counts.
    const best = (at: { x: number; z: number }) => this.g.zones.reduce((h, z) => (z.kind === ZONE_LIGHT && Math.hypot(at.x - z.x, at.z - z.z) <= z.r ? Math.max(h, z.heal ?? 0) : h), 0);
    const heal = best(this.g.player.position);
    if (heal && this.g.health > 0 && this.g.health < this.g.maxHealth) {
      const before = Math.ceil(this.g.health);
      this.g.health = Math.min(this.g.maxHealth, this.g.health + this.g.maxHealth * heal * dt);
      if (Math.ceil(this.g.health) !== before) this.g.hud.setHealth(this.g.health);
    }
    if (this.g.companion.present && best(this.g.companion.position)) this.g.companion.cooldowns.tick(dt * SPELL_VALUES.healingCircle.recharge);
  }

  // ── Lightning (spells.ts) ──

  /** Who a Thunderbolt picks: a boss, or whoever has the most health left (the nearest of equals), in plain sight. */
  private strongestFoe(): Enemy | null {
    const p = this.g.player.position;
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
      this.g.enemies.wake(s);
      const p = this.g.player.position;
      const d = Math.hypot(s.x - p.x, s.z - p.z) || 1;
      this.g.damage(s, (s.x - p.x) / d, (s.z - p.z) / d, b.amount, true, 'electric');
    }
    this.bolts = this.bolts.filter((b) => b.t > 0);
  }

  /** While Overcharged, a hit of `base` damage also calls a small bolt on the foe. */
  overchargeHit(s: Enemy, base: number): void {
    if (this.overLeft <= 0 || s.inert || s.kind === 'runestone') return;
    this.strike(s, false);
    if (s.alive) this.g.damage(s, 0, 0, base * SPELL_VALUES.overcharge.share[this.overLevel - 1], false, 'electric');
  }

  /** Lightning on a foe, on both screens. */
  private strike(s: Enemy, big: boolean): void {
    this.g.magicFx.strike(s.x, s.z, big);
    this.g.sfx.thunder(big);
    this.g.events.push({ e: 'strike', x: q(s.x), z: q(s.z), ...(big ? { b: 1 as const } : {}) });
    this.g.effects.burst(s.x, s.radius, s.z, new THREE.Color(ELEMENT_COLOR.electric), big ? 46 : 5, big ? 9 : 3, big ? 0.16 : 0.09);
    if (big) this.g.shake = Math.max(this.g.shake, 0.6);
  }

  // ── Water (spells.ts) ──

  /** Wet from water magic (a stone or a war horn doesn't mind). */
  drench(s: Enemy): void {
    if (s.alive && !s.inert && s.kind !== 'runestone') this.wet.set(s, WET.seconds);
  }

  private castWave(level: number): void {
    const V = SPELL_VALUES.tidalWave;
    const p = this.g.player.position;
    const dir = this.aimAt();
    this.g.player.faceShot(dir);
    // It breaks on walls.
    const length = Math.max(2, V.length * (walkMap().raycast(p.x, p.z, p.x + dir.x * V.length, p.z + dir.z * V.length, 0.5) ?? 1));
    const icy = V.slow[level - 1] > 0;
    const h = Math.atan2(dir.x, dir.z);
    const width = V.width[level - 1];
    const fx = this.g.magicFx.wave(p.x, p.z, h, width, length, icy);
    this.waves.push({ fx, x: p.x, z: p.z, dx: dir.x, dz: dir.z, width, level, amount: this.g.arrowDamage() * V.damage[level - 1], hit: new Set() });
    this.g.events.push({ e: 'wave', x: q(p.x), z: q(p.z), h: q(h), w: width, l: q(length), ...(icy ? { i: 1 as const } : {}) });
    this.g.sfx.tidal();
  }

  private castStorm(level: number): void {
    const V = SPELL_VALUES.storm;
    const p = this.g.player.position;
    const r = V.radius[level - 1];
    const icy = V.slow[level - 1] > 0;
    // (Cast again, the new one takes over.)
    this.storms = [{ r, t: V.seconds, next: 0.3, level, amount: this.g.arrowDamage() * V.damage[level - 1], frozen: new Set() }];
    this.g.magicFx.storm(p, r, V.seconds, icy);
    this.g.events.push({ e: 'storm', r, t: V.seconds, ...(icy ? { i: 1 as const } : {}) });
    this.g.sfx.storm(V.seconds);
  }

  private updateWater(dt: number): void {
    for (const w of this.waves) {
      const V = SPELL_VALUES.tidalWave;
      // Everyone its front passes over: hurt and carried off, once.
      for (const s of [...this.g.enemies.all]) {
        if (!s.alive || s.hidden || s.inert || s.kind === 'runestone' || w.hit.has(s)) continue;
        const along = (s.x - w.x) * w.dx + (s.z - w.z) * w.dz;
        const side = Math.abs((s.x - w.x) * w.dz - (s.z - w.z) * w.dx);
        if (along < -s.radius || along > w.fx.front + s.radius || side > w.width / 2 + s.radius) continue;
        w.hit.add(s);
        this.g.enemies.wake(s);
        this.g.damage(s, w.dx, w.dz, w.amount, true, 'ice');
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
    const p = this.g.player.position;
    for (const o of this.storms) {
      const V = SPELL_VALUES.storm;
      o.t -= dt;
      o.next -= dt;
      if (o.next > 0) continue;
      o.next += 1;
      for (const s of this.foesNear(p.x, p.z, o.r)) {
        // (Not through walls: it would wake the next room.)
        if (s.inert || s.kind === 'runestone' || !walkMap().lineOfSight(p, s)) continue;
        this.g.enemies.wake(s);
        // (Straight down: it doesn't push anyone out.)
        this.g.damage(s, 0, 0, o.amount, true, 'ice');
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
    if (this.g.steps % 12 === 0)
      for (const s of this.wet.keys()) {
        this.g.effects.burst(s.x + (Math.random() - 0.5) * s.radius, s.radius * (0.8 + Math.random() * 0.8), s.z + (Math.random() - 0.5) * s.radius, WATER_BLUE, 2, 1.1, 0.1);
        if (this.g.steps % 36 === 0) this.g.events.push({ e: 'burst', x: q(s.x), z: q(s.z), c: WATER_BLUE.getHex(), n: 3 });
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

  private showFrost(dt: number): void {
    for (const f of this.frost) {
      if ((f.wait -= dt) > 0 || !f.s.alive || !f.s.stunned) continue;
      this.g.magicFx.freeze(f.s.x, f.s.z, f.s.radius, f.t * (f.s.bossName ? 0.5 : 1));
      this.g.events.push({ e: 'freeze', x: q(f.s.x), z: q(f.s.z), r: q(f.s.radius), t: q(f.t) });
      this.g.sfx.freeze();
    }
    this.frost = this.frost.filter((f) => f.wait > 0);
  }

  private meteorLands(m: { x: number; z: number; r: number; amount: number }): void {
    for (const s of this.foesNear(m.x, m.z, m.r)) this.spellHit(s, s.x - m.x, s.z - m.z, m.amount);
    this.g.burnWebs(m.x, m.z, m.r);
    this.spellFx(m.x, m.z, 0xff7a2a, m.r, 60);
    this.g.effects.burst(m.x, 0.6, m.z, new THREE.Color(0x5a4038), 26, 8, 0.24); // broken rock
    this.g.shake = Math.max(this.g.shake, 0.6);
    this.g.sfx.crash();
    this.g.events.push({ e: 'slam', x: q(m.x), z: q(m.z), r: m.r });
  }

  /** A fireball bursts: all of it to the foe it struck, half to those close by. */
  fireballBurst(x: number, z: number, dirX: number, dirZ: number, power: number, struck: Enemy | null): void {
    const V = SPELL_VALUES.fireball;
    const amount = this.g.arrowDamage() * power;
    const near = this.foesNear(x, z, V.radius).filter((s) => s !== struck);
    if (struck) this.spellHit(struck, dirX, dirZ, amount);
    for (const s of near) this.spellHit(s, s.x - x, s.z - z, amount * V.splash);
    this.g.burnWebs(x, z, V.radius);
    this.g.reacts.blast(x, z, 1);
    this.spellFx(x, z, 0xff7a2a, V.radius, 34);
    this.g.sfx.burst();
    this.g.shake = Math.max(this.g.shake, 0.18);
  }

  private foesNear(x: number, z: number, r: number): Enemy[] {
    return this.g.enemies.all.filter((s) => s.alive && !s.hidden && Math.hypot(s.x - x, s.z - z) <= r + s.radius);
  }

  /** A fire spell hits: with the fire enchantment on, it burns like the weapon does. */
  private spellHit(s: Enemy, dx: number, dz: number, amount: number): void {
    const d = Math.hypot(dx, dz) || 1;
    this.g.enemies.wake(s);
    this.g.damage(s, dx / d, dz / d, amount, true, 'fire');
    if (this.enchants.has('fireEnchant')) this.ignite(s, amount);
  }

  private ignite(s: Enemy, amount: number): void {
    const V = SPELL_VALUES.fireEnchant;
    if (s.alive && !s.inert && s.kind !== 'runestone') this.burns.light(s, V.seconds[Math.max(1, this.g.spellbook.power('fireEnchant')) - 1], amount * V.share);
  }

  /** Puts a spell's enchantment out, if it's on. */
  private putOut(k: SpellKey): void {
    if (isEnchant(k) && this.enchants.delete(k)) this.enchantsChanged();
  }

  private get enchantLevels(): number {
    let n = 0;
    for (const k of this.enchants) n += this.g.spellbook.power(k);
    return n;
  }

  /** The enchantments changed (`grown`: that one rose a level): the weapon glows with them, and each blocks its share of the mana. */
  enchantsChanged(grown?: EnchantKey): void {
    // One that grew may need the room of the one lit longest ago.
    for (const k of this.enchants) if (this.enchantLevels > MAX_ENCHANT_LEVELS && k !== grown) this.enchants.delete(k);
    this.held = [...this.enchants].map((k) => ({ share: this.g.spellbook.power(k) * ENCHANT_BLOCK, color: ELEMENT_COLOR[SPELLBOOK[k].element] }));
    this.g.resources.block(this.enchantLevels * ENCHANT_BLOCK);
    this.g.elf.setEnchant(this.enchantBits);
    this.showMana();
  }

  showMana(): void {
    this.g.hud.setMana(this.g.resources.mana, this.g.resources.maxMana, this.held);
  }

  /** The enchantments as the bits an attack carries (ENCHANT_FIRE and so on: bit i is ENCHANT_KEYS[i]). */
  get enchantBits(): number {
    let bits = 0;
    ENCHANT_KEYS.forEach((k, i) => this.enchants.has(k) && (bits |= 1 << i));
    return bits;
  }

  /** An enchanted blow of `base` damage struck `t`: it burns, chills, or leaps on to others. */
  enchantHit(t: Enemy, dirX: number, dirZ: number, base: number, bits: number): void {
    if (t.inert || t.kind === 'runestone') return;
    if (bits & ENCHANT_FIRE) this.ignite(t, base);
    if (bits & ENCHANT_FROST && t.alive) {
      const V = SPELL_VALUES.iceEnchant;
      const l = Math.max(1, this.g.spellbook.power('iceEnchant')) - 1;
      this.g.damage(t, dirX, dirZ, base * V.damage[l], false, 'ice');
      if (t.alive) t.soak(V.seconds, 1 - V.slow[l] * (1 - resist(t.kind, 'ice')));
      this.spellFx(t.x, t.z, ELEMENT_COLOR.ice, 0, 8);
    }
    if (bits & ENCHANT_CHAIN) {
      const V = SPELL_VALUES.electricEnchant;
      const l = Math.max(1, this.g.spellbook.power('electricEnchant')) - 1;
      const next = this.g.enemies.all
        .filter((s) => s !== t && s.alive && !s.hidden && !s.inert && s.kind !== 'runestone' && Math.hypot(s.x - t.x, s.z - t.z) <= V.reach + s.radius)
        .sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))
        .slice(0, V.foes[l]);
      for (const s of next) {
        this.g.magicFx.zap(t.x, t.z, s.x, s.z);
        this.g.events.push({ e: 'zap', x: q(t.x), z: q(t.z), x2: q(s.x), z2: q(s.z) });
        this.g.enemies.wake(s);
        const d = Math.hypot(s.x - t.x, s.z - t.z) || 1;
        this.g.damage(s, (s.x - t.x) / d, (s.z - t.z) / d, base * V.share[l], true, 'electric');
        this.g.effects.burst(s.x, 1.1, s.z, new THREE.Color(ELEMENT_COLOR.electric), 8, 4, 0.1);
      }
    }
  }

  /** A spell's flash: a ring (if `radius`) and sparks, on both screens. */
  spellFx(x: number, z: number, color: number, radius: number, sparks: number): void {
    if (radius > 0) {
      this.g.effects.ring(x, z, color, radius);
      this.g.events.push({ e: 'ring', x: q(x), z: q(z), r: radius, c: color });
    }
    this.g.effects.burst(x, 1.1, z, new THREE.Color(color), sparks, 5, 0.12);
    this.g.events.push({ e: 'burst', x: q(x), z: q(z), c: color, n: sparks });
  }

  /** Where the elf is aiming (with the same gentle aim assist as shooting). */
  private aimAt(): THREE.Vector3 {
    const p = this.g.player.position;
    const dir = this.g.player.aimDirection(this.g.aim);
    const alive = this.g.enemies.all.filter((s) => s.alive && !s.hidden);
    const assist = this.g.byThumb ? TOUCH_AIM_ASSIST_ANGLE : AIM_ASSIST_ANGLE;
    const i = pickAimTarget(p, dir.x, dir.z, alive, assist, AIM_ASSIST_RANGE);
    if (i >= 0) dir.set(alive[i].x - p.x, 0, alive[i].z - p.z).normalize();
    return dir;
  }
}
