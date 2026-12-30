import * as THREE from 'three';
import { TRADE_REACH, tentSpot } from '../../world/merchant';
import { JEWELLER_REACH } from '../../world/outpostKit';
import { PRAY_REACH } from '../../world/shrine';
import { ROOMS } from '../../world/rooms';
import { FAMILIARS } from '../familiars';
import { ELEMENT_COLOR, SPELLBOOK, bookLevel, type SpellKey } from '../spells';
import { engravePrice, isMagic, makeStock, type InvOp, type Magic, type StockEntry } from '../inventory';
import { artifactKeys, keyLabel } from '../abilities';
import { HEROES } from '../heroes';
import { CAMP } from '../quests';
import { pouchCount } from '../spoils';
import { HERO_SLOTS, POTION_SHARE, POTIONS, artifactLevel, countOf, isJewel, makeItem, makePotion, type PotionKind } from '../items';
import { SIP, ruleOf, type GearRule } from '../uniques';
import { q, type Snapshot } from '../../net/snapshot';
import type { Game } from '../Game';

/** This close to where one looks at the painted map (m). */
const MAP_REACH = 1.9;

/** What’s worn and carried, and the merchant’s tent. */
export class Gear {
  private readonly g: Game;

  constructor(g: Game) {
    this.g = g;
  }

  /** The merchant's wares this level (null until he's first asked), and the same while the party trades. */
  stock: StockEntry[] | null = null;
  shop: StockEntry[] | null = null;
  /** The interact key has been let go since the last trade, so a held F doesn't open it again. */
  private tradeReady = false;
  highlighted = false;
  /** What the familiar's tablet last got (inventory version, shop state). */
  private sentInv = -1;
  private sentShop = '';

  wornKey = '';
  /** The rules of what the hero wears (uniques.ts). */
  rules: ReadonlySet<GearRule> = new Set();

  /** Gear changed (or the gold): recompute stats and pass them on to everything that uses them. */
  refreshGear(): void {
    this.g.gearVersion = this.g.inv.version;
    this.g.heroGear = this.g.inv.heroStats();
    this.g.famGear = this.g.inv.familiarStats();
    this.g.player.speedScale = 1 + this.g.heroGear.moveSpeed;
    this.rules = new Set(HERO_SLOTS.flatMap((s) => ruleOf(this.g.inv.gear[s]?.name ?? '')?.rule ?? []));
    this.g.player.sure = this.rules.has('sure');
    this.g.adrenaline.blows = this.rules.has('twice') ? 2 : 1;
    this.wearSpells();
    this.g.elf.setGear(this.g.inv.gear);
    this.g.elf.setWeapon(this.g.weaponType());
    if (this.g.bagPanel) this.g.bagPanel.hero = this.g.heroClass;
    this.g.resources.manaBonus = this.g.heroGear.manaRegen + HEROES[this.g.heroClass].mana;
    this.g.resources.poolBonus = this.g.heroGear.maxMana;
    this.g.resources.staminaBonus = this.g.heroGear.staminaRegen;
    this.g.hud.setMaxHealth(this.g.maxHealth);
    this.g.health = Math.min(this.g.health, this.g.maxHealth);
    this.g.hud.setHealth(this.g.health);
    this.g.hud.setGold(this.g.inv.gold);
    const potions = (kind: PotionKind) => this.g.inv.bag.reduce((n, e) => n + (e?.kind === 'potion' && e.potion === kind ? countOf(e) : 0), 0);
    this.g.hud.actionBar.setPotions({ health: potions('health'), mana: potions('mana') });
    this.g.bagPanel?.update(this.g.inv.encode(), this.shop, this.gearSummary());
  }

  /** The spells in what the hero wears now: letting go of an artifact lets go of its magic. */
  private wearSpells(): void {
    const worn = this.g.inv.wornSpells;
    const key = JSON.stringify(worn);
    if (key === this.wornKey) return;
    this.wornKey = key;
    this.g.spellbook.setWorn(worn);
    this.checkMagic();
  }

  /** What can't be cast any more goes out, or breaks. */
  checkMagic(): void {
    const can = this.g.spellbook.castable;
    for (const k of [...this.g.magic.enchants]) if (!can.includes(k)) this.g.magic.enchants.delete(k);
    this.g.magic.enchantsChanged();
    if (this.g.charging && !can.includes(this.g.charging.key)) this.g.magic.breakCharge('You let go of the artifact');
    else if (this.g.magic.touched && !can.includes(this.g.magic.touched)) this.g.magic.clearLetters();
    if (this.g.spellPanel.isOpen) this.g.spellPanel.update(this.g.magic.spellView());
  }

  /** Before the statue, or at the jeweller's for rings and amulets: a known spell is copied onto an artifact, for good. */
  inscribe(id: number, k: SpellKey): void {
    const l = this.g.spellbook.level(k);
    if (this.g.state !== 'playing' || !l) return;
    const it = this.g.inv.artifacts.find((a) => a.item.id === id)?.item;
    if (!it || !(isJewel(it) ? this.atJeweller : this.atShrine)) return;
    const { name } = it;
    if (!this.g.inv.inscribe(id, k, l, isJewel(it) ? engravePrice(this.g.room + 1) : 0)) return;
    const p = this.g.player.position;
    const d = SPELLBOOK[k];
    this.g.magic.spellFx(p.x, p.z, ELEMENT_COLOR[d.element], 2, 30);
    this.g.sfx.book();
    this.refreshGear();
    this.g.hud.toast(`${d.icon} ${d.name} is in the ${name}. ${this.howToCast(k)}`, ELEMENT_COLOR[d.element]);
    this.g.spellPanel.update(this.g.magic.spellView());
  }

  /** How the spell just put into something is cast from it. */
  private howToCast(k: SpellKey): string {
    const { spellbook, hud, touch } = this.g;
    if (!this.g.inv.wornSpells.some((s) => s.k === k)) return 'Wear it to cast it';
    const at = spellbook.touchable.indexOf(k);
    if (at < 0) return 'It’s asleep: wake it in Magic';
    const key = artifactKeys(hud.actionBar.keys)[at];
    return touch || !key ? 'Tap it on the bar to cast it' : `Press ${keyLabel(key)} to cast it`;
  }

  /** A line of what the elf's gear adds up to (for the bag). */
  private gearSummary(): string {
    const g = this.g.heroGear;
    const parts: string[] = [];
    if (g.damage) parts.push(`+${Math.round(g.damage * 100)}% damage`);
    if (g.attackSpeed) parts.push(`+${Math.round(g.attackSpeed * 100)}% attack speed`);
    if (g.crit) parts.push(`${Math.round(g.crit * 100)}% crits`);
    if (g.maxHp) parts.push(`+${g.maxHp} health`);
    if (g.armor) parts.push(`−${Math.round(g.armor * 100)}% damage taken`);
    if (g.moveSpeed) parts.push(`+${Math.round(g.moveSpeed * 100)}% speed`);
    return parts.length ? parts.join(' · ') : '';
  }

  /** A bag request from the elf's panel or the familiar's tablet. */
  applyInv(req: InvOp, fromFamiliar: boolean): void {
    if (this.g.state !== 'playing') return;
    if ((req.op === 'buy' || req.op === 'sell' || req.op === 'sellparts' || req.op === 'buyback') && this.g.phase !== 'shop') return;
    // Magic is read by the hero, at once, and only if there's something new in it.
    const magic = req.op === 'buy' ? this.shop?.[req.i]?.what : undefined;
    if (magic && isMagic(magic) && (fromFamiliar || !this.newIn(magic))) return;
    const res = this.g.inv.apply(req, this.g.phase === 'shop' ? this.shop : null);
    if (!res) return;
    if (res.used?.kind === 'potion') this.drink(res.used.potion);
    if (res.bought) {
      if (res.bought.kind === 'item' || res.bought.kind === 'potion') this.g.hud.toast(`🛒 ${res.bought.kind === 'item' ? res.bought.name : `${countOf(res.bought) > 1 ? `${countOf(res.bought)} × ` : ''}${POTIONS[res.bought.potion].name}`}`, 0xffd24a);
      else this.read(res.bought);
      this.g.sfx.coin();
    }
    if (req.op === 'sell' || req.op === 'sellparts') this.g.sfx.coin();
    if (req.op === 'equip' || (req.op === 'buy' && req.wear)) this.g.sfx.powerUp();
    if (fromFamiliar && (req.op === 'equip' || (req.op === 'buy' && req.wear)) && this.g.companion.kind) this.g.hud.toast(`${FAMILIARS[this.g.companion.kind].emoji} The familiar changed gear`, 0xc79bff);
    this.refreshGear();
  }

  private drink(potion: 'health' | 'mana'): void {
    const p = this.g.player.position;
    const def = POTIONS[potion];
    const more = this.rules.has('sip') ? SIP : 1;
    if (potion === 'health') {
      this.g.heal(Math.round(Math.max(def.amount, this.g.maxHealth * POTION_SHARE) * more));
      this.g.cure();
    } else this.g.resources.addMana(def.amount * more);
    // (In a fight it's worth more than waiting: a charge to get away with.)
    if (this.g.inFight) this.g.resources.addStamina(1);
    this.g.magic.showMana();
    this.g.effects.burst(p.x, 1.2, p.z, new THREE.Color(def.color), 20, 4, 0.12);
    this.g.events.push({ e: 'burst', x: q(p.x), z: q(p.z), c: def.color, n: 20 });
    this.g.hud.toast(`${def.icon} ${def.name}`, def.color);
    this.g.sfx.spring();
  }

  /** Q / E: drink the first health / mana potion in the bag. */
  quickPotion(potion: 'health' | 'mana'): void {
    const i = this.g.inv.bag.findIndex((e) => e?.kind === 'potion' && e.potion === potion);
    if (i < 0) {
      this.g.hud.toast(`No ${POTIONS[potion].name.toLowerCase()}s`, 0x9a9a9a);
      return;
    }
    this.applyInv({ op: 'use', i }, false);
  }

  /** The bag button beside the gem (not in the practice room). */
  setBagButton(show: boolean): void {
    const btn = document.querySelector<HTMLElement>('.menu-bar [data-bag-open]');
    if (btn && btn.hidden === show) btn.hidden = !show;
  }

  /** Opens / closes the bag (the mouse is freed while it's open). */
  toggleBag(): void {
    if (this.g.state !== 'playing' || this.g.phase === 'shop' || this.g.headless) return;
    if (this.g.bagPanel.isOpen) {
      this.closeBag();
      return;
    }
    this.g.skillPanel.close();
    this.g.spellPanel.close();
    this.g.questPanel.close();
    this.g.bagPanel.update(this.g.inv.encode(), null, this.gearSummary());
    this.g.bagPanel.open();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  closeBag(): void {
    this.g.bagPanel.close();
    if (this.g.state === 'playing') this.g.player.activate(); // back to the game (the close is a click or a key: allowed to take the mouse)
  }

  /** The guardian is down: the merchant pitches his tent near the way out. */
  callMerchant(): void {
    const e = this.g.level.exit;
    const o = this.g.level.outpost;
    if (o) {
      // He's in the outpost already, and so is the statue.
      this.g.dungeon.pitchTent(o.merchant.x, o.merchant.z);
      this.g.dungeon.raiseShrine(o.shrine.x, o.shrine.z);
      this.tradeReady = false;
      return;
    }
    const at = e && ROOMS[this.g.room + 1] ? tentSpot(this.g.level.map, e, this.g.dungeon.obstacles) : null;
    if (!at) return;
    this.g.dungeon.pitchTent(at.x, at.z);
    this.g.effects.burst(at.x, 1.2, at.z, new THREE.Color(0xf0dfb8), 40, 6, 0.2);
    this.g.hud.toast('🛒 The merchant has pitched his tent near the door', 0xffd24a);
    this.tradeReady = false;
    // The god of magic rises on the other side of the door, or wherever there's room.
    const [map, blocked] = [this.g.level.map, this.g.dungeon.obstacles];
    const spot = tentSpot(map, e!, blocked, at.x < e!.x ? 1 : -1) ?? tentSpot(map, e!, blocked);
    if (!spot) return;
    this.g.dungeon.raiseShrine(spot.x, spot.z);
    this.g.effects.burst(spot.x, 0.6, spot.z, new THREE.Color(0xc79bff), 50, 7, 0.2);
    this.g.hud.toast('🔮 The god of magic has risen near the door', 0xc79bff);
  }

  /** Before the god of magic's statue: spells can be chosen, and put into artifacts. He sells nothing. */
  get atShrine(): boolean {
    const at = this.g.dungeon.shrineAt;
    const p = this.g.player.position;
    return !!at && Math.hypot(p.x - at.x, p.z - at.z - 0.6) < PRAY_REACH;
  }

  /** At the jeweller's bench: he engraves rings and amulets. */
  get atJeweller(): boolean {
    const at = this.g.dungeon.inOutpost && this.g.dungeon.jewellerAt;
    const p = this.g.player.position;
    return !!at && Math.hypot(p.x - at.x, p.z - at.z - 0.8) < JEWELLER_REACH;
  }

  /** Spells the hero doesn't know yet. */
  private get fresh(): SpellKey[] {
    return this.g.spellbook.learnable.filter((k) => !this.g.spellbook.level(k));
  }

  /** Is there anything new in it? If not, the gold is kept. */
  private newIn(what: Magic): boolean {
    if (what.kind === 'scroll' ? this.fresh.includes(what.spell) : this.fresh.some((k) => bookLevel(k) === what.book)) return true;
    this.g.hud.toast('You know that already', 0x9a9a9a);
    return false;
  }

  /** Bought magic is read at once: a scroll's spell is learned, a book lays out its three. */
  private read(what: Magic): void {
    const p = this.g.player.position;
    if (what.kind === 'scroll') this.g.learnSpell(what.spell, p.x, p.z);
    else {
      this.g.magic.buyBook(what.book);
      if (this.g.magic.offer && this.shop) this.g.spellPanel.open(this.g.magic.spellView());
    }
  }

  /** Before the painted map on its stand. */
  private get atMap(): boolean {
    const at = this.g.dungeon.inOutpost && this.g.dungeon.mapAt;
    const p = this.g.player.position;
    return !!at && Math.hypot(p.x - at.x, p.z - at.z) < MAP_REACH;
  }

  private openMap(): void {
    this.tradeReady = this.g.interactHeld = false;
    this.g.hud.actionBar.setPrompt(null);
    this.g.mapView.open();
    if (document.pointerLockElement) document.exitPointerLock();
  }

  /** `held`: with F, which mustn't open it again until it's let go. */
  closeMap(held = false): void {
    this.g.mapView.close();
    this.tradeReady = false;
    this.g.interactHeld = held;
    if (this.g.state === 'playing' && !this.g.panelOpen) this.g.player.activate();
  }

  /** At the counter: F (or the prompt) opens the trade. */
  updateMerchant(): void {
    if (this.g.dungeon.hidden) {
      const wall = this.g.atFalseWall;
      if (!this.g.quests.sidePrompt) this.g.hud.actionBar.setPrompt(wall ? 'Push the loose stones' : null);
      if (!this.g.interactHeld) this.tradeReady = true;
      else if (wall && this.tradeReady && !this.g.panelOpen) {
        this.tradeReady = false;
        this.g.hud.actionBar.setPrompt(null);
        this.g.pushFalseWall();
      }
      return;
    }
    const at = this.g.dungeon.tentAt;
    if (!at) return;
    const p = this.g.player.position;
    const near = Math.hypot(p.x - at.x, p.z - at.z - 1) < TRADE_REACH;
    const pray = !near && this.atShrine;
    const gems = !near && !pray && this.atJeweller;
    const rope = this.g.atRope;
    const map = this.atMap;
    const lot = near ? pouchCount(this.g.inv.parts) : 0;
    if (!this.g.quests.sidePrompt) this.g.hud.actionBar.setPrompt(near ? `Trade with the merchant${lot ? ` · ${lot} ${lot > 1 ? 'parts' : 'part'} to sell` : ''}` : pray ? 'Choose your spells' : gems ? 'Talk to the jeweller' : rope ? 'Climb down the rope' : map ? 'Look at the map' : null);
    if (!this.g.interactHeld) this.tradeReady = true;
    else if ((near || pray || gems || rope || map) && this.tradeReady && !this.g.panelOpen) {
      if (near) this.enterShop();
      else if (rope) {
        this.tradeReady = false;
        this.g.takeRope();
      } else if (map) this.openMap();
      else {
        this.tradeReady = this.g.interactHeld = false;
        this.g.magic.toggleSpells();
      }
    }
  }

  /** The familiar's card for this level: at the first trade, or at the door for those who don't stop. */
  levelHighlights(): void {
    if (this.highlighted) return;
    this.highlighted = true;
    this.g.showHighlights(this.g.famStats, `Level ${this.g.room + 1} · ${ROOMS[this.g.room].name}`);
  }

  /** The hero trades (the wares stay the same all level). */
  private enterShop(): void {
    this.g.phase = 'shop';
    this.tradeReady = this.g.interactHeld = false;
    this.g.hud.actionBar.setPrompt(null);
    if (!this.stock) {
      this.stock = makeStock(this.g.room + 1, Math.random, this.fresh);
      this.g.shopNote = this.merchantWord(this.stock);
    }
    this.shop = this.stock;
    this.levelHighlights();
    this.g.bagPanel.update(this.g.inv.encode(), this.shop, this.gearSummary(), this.g.shopNote);
    this.g.bagPanel.open();
    if (document.pointerLockElement) document.exitPointerLock();
    this.g.sfx.coin();
  }

  /** What the merchant says this visit (Q03: the hook before the orc fort, the thanks after), and what it changes. */
  private merchantWord(stock: StockEntry[]): string {
    const next = this.g.room + 1;
    if (next === 3 && ROOMS[3]?.feature === 'throne') {
      this.g.campHooked = true;
      return 'Orcs took my brother Pip and the caravan folk — they’re caged in the orc fort ahead. Bring them home and I’ll make it worth your while!';
    }
    const thanks = this.g.quests.camp?.quest.thanks ?? 'none';
    const off = (k: number) => stock.forEach((e) => (e.price = Math.max(1, Math.round(e.price * (1 - k)))));
    switch (thanks) {
      case 'all': {
        off(CAMP.discountAll);
        const gift = makeItem(Math.random, 'rare', artifactLevel(this.g.room));
        stock.unshift({ what: gift, price: Math.round(gift.value * (1 - CAMP.discountAll)), sold: false });
        return 'Pip! You’re home! — All of them, safe. Everything’s a quarter off for you, and I’ve brought out something special.';
      }
      case 'some':
        off(CAMP.discountSome);
        return 'Thank you — Pip says the rest got out after the battle. A little off everything, for you.';
      case 'late': {
        const potion = makePotion('health');
        if (!this.g.inv.add(potion)) this.g.hud.toast('Bag full — the merchant keeps your potion', 0x9a9a9a);
        else this.g.inv.version++;
        return 'They’re safe, thank the stars. Take this potion, with my thanks.';
      }
      default:
        return '';
    }
  }

  /** Steps away from the counter, back into the level. */
  leaveShop(): void {
    if (this.g.phase !== 'shop') return;
    this.shop = null;
    this.g.phase = 'cleared';
    this.g.skillPanel.close();
    this.g.spellPanel.close();
    this.g.questPanel.close();
    this.g.bagPanel.close();
    // The runes may have been solved (or the familiar gone) meanwhile.
    if (!this.g.sealPending && !this.g.riddle && this.g.dungeon.exitTarget !== 1) this.g.openDoor();
    this.g.player.activate();
  }

  /** The inventory (when it changed, or now and then) and the shop, for the familiar's tablet. */
  invForSnapshot(): Partial<Snapshot> {
    const out: Partial<Snapshot> = {};
    if (this.g.inv.version !== this.sentInv || this.g.steps % 120 === 0) {
      this.sentInv = this.g.inv.version;
      out.inv = this.g.inv.encode();
    }
    const shopKey = this.shop ? this.shop.map((e) => (e.sold ? 0 : countOf(e.what))).join() + this.shop.length : '';
    if (this.shop && (shopKey !== this.sentShop || this.g.steps % 60 === 0)) out.shop = this.shop;
    this.sentShop = shopKey;
    return out;
  }
}
