import { btn, glyph, leafLine, Sheet } from './frame';
import { pics, GOLD } from './icon';
import { HEROES, PREFERRED_BONUS, WEAPON_ATTACKS, type HeroClass } from '../game/heroes';
import { HERO_SLOTS, POTIONS, artKey, kindInfo, RARITY_INFO, SLOT_INFO, SPELL_ROOM, STAT_INFO, fits, itemScore, sellPrice, statLines, type BagEntry, type GearSlot, type Item, type StatKey } from '../game/items';
import { isMagic, type InvOp, type InvState, type Magic, type StockEntry } from '../game/inventory';
import { ELEMENT_COLOR, SPELLBOOK, chargeTime, manaCost, isEnchant, type Inscribed, type SpellKey } from '../game/spells';

type Selection = { from: 'bag'; i: number } | { from: 'gear'; slot: GearSlot } | { from: 'shop'; i: number } | null;
type Thing = BagEntry | Magic;

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** How far (px) a press has to move before it's a drag rather than a tap. */
const DRAG_START = 6;
/** Two clicks / taps on the same thing within this long (ms) are a double-click. */
const DOUBLE_TAP_MS = 350;

const BASE = import.meta.env.BASE_URL;
/** Gear kinds shown with a basic placeholder picture until they get painted art. */
const ONE_PICTURE = new Set(['offhand', 'collar', 'charm', 'onehand', 'twohand', 'staff']);

/** An item's icon: its painted picture where it has one (bows, armor), otherwise an emoji. */
export function iconOf(e: Thing): string {
  if (e.kind === 'book') return '📖';
  if (e.kind === 'scroll') return '📜';
  if (e.kind === 'potion') return `<img class="item-art" src="${BASE}art/items/potion-${e.potion}-0.webp" alt="" draggable="false" />`;
  const key = artKey(e);
  if (e.art) return `<img class="item-art" src="${BASE}art/items/${key}-${e.art}.webp" alt="" draggable="false" />`;
  // Kinds with one picture for all.
  if (ONE_PICTURE.has(key)) return `<img class="item-art" src="${BASE}art/items/${key}-0.webp" alt="" draggable="false" />`;
  return pics(kindInfo(e).icon);
}

/** An empty place shows, faintly, what goes there. */
const GHOST: Partial<Record<GearSlot, string>> = { offhand: 'offhand-0', collar: 'collar-0', charm: 'charm-0', weapon: 'onehand-0', ring2: 'ring-1' };

const spellColor = (k: SpellKey) => `#${ELEMENT_COLOR[SPELLBOOK[k].element].toString(16).padStart(6, '0')}`;

/** The slots for spells along the top of a thing's picture: filled ones show their spell. */
export function runesHtml(e: Thing): string {
  if (e.kind !== 'item' || !SPELL_ROOM[e.slot]) return '';
  const has = e.spells ?? [];
  return `<span class="runes">${Array.from({ length: SPELL_ROOM[e.slot] }, (_, i) => (has[i] ? `<i class="rune" data-rune="${i}" style="--c:${spellColor(has[i].k)}">${pics(SPELLBOOK[has[i].k].icon)}</i>` : '<i class="rune empty"></i>')).join('')}</span>`;
}

/** A spell in an artifact, in a few lines. */
function inscribedHtml({ k, l }: Inscribed, full: boolean): string {
  const d = SPELLBOOK[k];
  const charge = chargeTime(k, l);
  const mana = isEnchant(k) ? '' : ` · ${manaCost(k, l)} mana`;
  return `<div class="bd-spell" style="--c:${spellColor(k)}"><b>${pics(d.icon)} ${d.name}</b><small>one key, no letters · level ${l}${mana}${charge ? ` · charges ${charge} s` : ''}</small><p>${d.describe(l)}</p>${full ? `<p>${d.description}</p>` : ''}</div>`;
}

function nameOf(e: Thing): string {
  if (e.kind === 'book') return 'Spell Book';
  if (e.kind === 'scroll') return `Scroll: ${SPELLBOOK[e.spell].name}`;
  if (e.kind === 'potion') return POTIONS[e.potion].name;
  return e.name;
}

function colorOf(e: Thing): string {
  if (e.kind === 'item') return RARITY_INFO[e.rarity].color;
  if (e.kind === 'potion') return `#${POTIONS[e.potion].color.toString(16).padStart(6, '0')}`;
  if (e.kind === 'scroll') return `#${ELEMENT_COLOR[SPELLBOOK[e.spell].element].toString(16).padStart(6, '0')}`;
  return '#c79bff';
}

/** What a hero's weapon does on average in a second, with the rest of what they wear. */
export function weaponPower(it: Item, gear: InvState['gear'], hero: HeroClass | null): number {
  const a = WEAPON_ATTACKS[it.weapon ?? 'onehand'];
  const sum = (k: StatKey) => HERO_SLOTS.reduce((n, s) => n + (s === 'weapon' ? 0 : (gear[s]?.stats[k] ?? 0)), it.stats[k] ?? 0);
  const own = hero && HEROES[hero].preferred === it.weapon ? 1 + PREFERRED_BONUS : 1;
  return ((a.damage * (1 + sum('damage')) * own * (1 + Math.min(1, sum('crit')))) / a.interval) * (1 + sum('attackSpeed'));
}

/**
 * The bag: the elf's gear on a paper doll (and the familiar's two slots), the 16-slot bag shared
 * by both, the gold — and, between levels, the merchant's wares. Drag things between them (onto a
 * gear slot to wear it, onto the merchant to sell, onto the bin to drop), or tap one to look at it
 * and use the buttons. Used on the hero's screen and the familiar's tablet alike; actions go out
 * through `onAction` (the hero's game checks and applies them).
 */
export class InventoryPanel {
  onAction?: (req: InvOp) => void;
  onClose?: () => void;
  /** "Done trading": the hero steps away from the counter. */
  onContinue?: () => void;
  private readonly sheet: Sheet;
  private readonly el: HTMLElement;
  private readonly role: 'hero' | 'familiar';
  /** At the merchant's: his wares, what's in the bag, or what's worn. */
  private mode: 'buy' | 'sell' | 'wear' = 'buy';
  /** What was just bought. */
  private bought = '';
  private state: InvState | null = null;
  private shop: StockEntry[] | null = null;
  private sel: Selection = null;
  /** Who wears it all (their own kind of weapon is marked). */
  hero: HeroClass | null = null;
  private statsLine = '';
  /** A word from the merchant (quests: docs/requirements/quests.md), shown over the wares. */
  private note = '';
  private key = '';
  /** A press that may become a drag, and the floating icon once it is one. */
  private press: { src: Selection; x: number; y: number; id: number } | null = null;
  private ghost: HTMLElement | null = null;
  private dragged = false;
  /** The floating item card under the mouse. */
  private readonly tip: HTMLElement;
  /** The last tap (for double taps) — and items already looked at (no "new" dot). */
  private lastTap: { key: string; at: number } | null = null;
  private readonly seen = new Set<number>();
  private shiftHeld = false;

  constructor(root: HTMLElement, role: 'hero' | 'familiar') {
    this.role = role;
    this.sheet = new Sheet(root, `bag-panel ${role}`, () => this.leave());
    this.el = this.sheet.el;
    this.el.addEventListener('click', (e) => {
      this.shiftHeld = e.shiftKey;
      this.click(e.target as HTMLElement);
    });
    // Right-click: the quick action (wear it, drink it, take it off, buy it).
    this.el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      const src = this.cellSource(e.target as HTMLElement);
      if (src) this.quick(src);
    });
    // Hovering (with a mouse) shows the item's card.
    this.tip = document.createElement('div');
    this.tip.className = 'bag-tip ec';
    this.tip.hidden = true;
    document.body.append(this.tip);
    this.el.addEventListener('pointermove', (e) => this.hover(e));
    this.el.addEventListener('pointerleave', () => (this.tip.hidden = true));
    this.el.addEventListener('pointerdown', (e) => this.down(e));
    this.el.addEventListener('pointermove', (e) => this.move(e));
    this.el.addEventListener('pointerup', (e) => this.up(e));
    this.el.addEventListener('pointercancel', () => this.endDrag());
  }

  get isOpen(): boolean {
    return this.sheet.isOpen;
  }

  open(): void {
    if (!this.isOpen) [this.mode, this.bought] = ['buy', ''];
    this.key = '';
    this.sheet.open();
    this.render();
  }

  /** The ✕: the hero steps away from the counter, or shuts the bag. */
  private leave(): void {
    if (this.shop && this.role === 'hero') {
      this.onContinue?.();
      return;
    }
    this.close();
    this.onClose?.();
  }

  close(): void {
    if (this.el.hidden) return;
    this.endDrag();
    this.sheet.close();
    this.tip.hidden = true;
    this.sel = null;
    // Everything in the bag has been seen now.
    for (const e of this.state?.bag ?? []) if (e) this.seen.add(e.id);
  }

  /** New inventory / shop to show (redraws only when something changed). */
  update(state: InvState | null, shop: StockEntry[] | null, statsLine = '', note = this.note): void {
    this.state = state;
    this.shop = shop;
    this.note = shop ? note : '';
    this.statsLine = statsLine;
    if (!this.el.hidden && !this.ghost) this.render();
  }

  // ── Quick actions and the hover card ────────────────────────────────────────────────────────

  /** Double-click / double-tap / right-click: wear or drink it, take it off, or buy it. */
  private quick(src: Selection): void {
    const thing = this.thingAt(src);
    if (!src || !thing) return;
    if (src.from === 'bag') {
      if (thing.kind === 'potion') this.onAction?.({ op: 'use', i: src.i });
      else if (thing.kind === 'item') this.onAction?.({ op: 'equip', i: src.i });
    } else if (src.from === 'gear') this.onAction?.({ op: 'unequip', slot: src.slot });
    else {
      const entry = this.shop![src.i];
      this.bought = this.state!.g >= entry.price && this.state!.bag.some((b) => !b) ? nameOf(thing) : '';
      this.onAction?.({ op: 'buy', i: src.i });
    }
    this.sel = null;
    this.tip.hidden = true;
    this.key = '';
    this.render();
  }

  private hover(e: PointerEvent): void {
    if (e.pointerType !== 'mouse' || this.ghost) {
      this.tip.hidden = true;
      return;
    }
    const src = this.cellSource(e.target as HTMLElement);
    const thing = this.thingAt(src);
    // (What's picked is on the parchment already.)
    const rune = (e.target as HTMLElement).closest<HTMLElement>('[data-rune]');
    if (!src || !thing || (!rune && JSON.stringify(src) === JSON.stringify(this.sel))) {
      this.tip.hidden = true;
      return;
    }
    // Over one of its spells: that spell's card.
    const spell = rune && thing.kind === 'item' ? thing.spells?.[Number(rune.dataset.rune)] : undefined;
    const key = `${JSON.stringify(src)}${this.state?.v ?? 0}${spell ? spell.k : ''}`;
    if (this.tip.dataset.key !== key) {
      this.tip.dataset.key = key;
      this.tip.innerHTML = spell ? inscribedHtml(spell, true) : this.cardHtml(thing, src);
      this.tip.style.setProperty('--rc', spell ? spellColor(spell.k) : colorOf(thing));
      if (!isMagic(thing)) {
        this.seen.add(thing.id); // looked at: no longer new
        (e.target as HTMLElement).closest('[data-bag]')?.classList.remove('new');
      }
    }
    this.tip.hidden = false;
    // Beside the pointer, kept on screen.
    const w = this.tip.offsetWidth;
    const h = this.tip.offsetHeight;
    const x = e.clientX + 18 + w > innerWidth ? e.clientX - 18 - w : e.clientX + 18;
    const y = Math.min(innerHeight - h - 8, Math.max(8, e.clientY - 12));
    this.tip.style.left = `${x}px`;
    this.tip.style.top = `${y}px`;
  }

  // ── Drag and drop ───────────────────────────────────────────────────────────────────────────

  /** What a cell holds: a selection pointing at it, if there's something there. */
  private cellSource(t: HTMLElement): Selection {
    const cell = t.closest<HTMLElement>('[data-bag],[data-gear],[data-shop]');
    if (!cell || !this.state) return null;
    if (cell.dataset.bag !== undefined) {
      const i = Number(cell.dataset.bag);
      return this.state.bag[i] ? { from: 'bag', i } : null;
    }
    if (cell.dataset.gear) {
      const slot = cell.dataset.gear as GearSlot;
      return this.state.gear[slot] ? { from: 'gear', slot } : null;
    }
    const i = Number(cell.dataset.shop);
    return this.shop?.[i] && !this.shop[i].sold ? { from: 'shop', i } : null;
  }

  private thingAt(s: Selection): Thing | null {
    const st = this.state;
    if (!s || !st) return null;
    if (s.from === 'bag') return st.bag[s.i] ?? null;
    if (s.from === 'gear') return st.gear[s.slot];
    const e = this.shop?.[s.i];
    return e && !e.sold ? e.what : null;
  }

  private down(e: PointerEvent): void {
    if (e.button > 0) return;
    const src = this.cellSource(e.target as HTMLElement);
    if (!src) return;
    this.press = { src, x: e.clientX, y: e.clientY, id: e.pointerId };
    this.dragged = false;
  }

  private move(e: PointerEvent): void {
    const p = this.press;
    if (!p || p.id !== e.pointerId) return;
    if (!this.ghost) {
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < DRAG_START) return;
      const thing = this.thingAt(p.src);
      if (!thing) return;
      // Start dragging: a floating icon follows the pointer; fitting places light up.
      this.ghost = document.createElement('div');
      this.ghost.className = 'bag-ghost';
      this.ghost.style.setProperty('--rc', colorOf(thing));
      this.ghost.innerHTML = iconOf(thing);
      document.body.append(this.ghost);
      this.el.setPointerCapture(e.pointerId);
      this.el.classList.add('dragging');
      for (const g of this.el.querySelectorAll<HTMLElement>('[data-gear]')) g.classList.toggle('fits', thing.kind === 'item' && fits(thing.slot, g.dataset.gear as GearSlot));
      this.sel = p.src;
    }
    this.ghost.style.left = `${e.clientX}px`;
    this.ghost.style.top = `${e.clientY}px`;
    for (const t of this.el.querySelectorAll('.drop-over')) t.classList.remove('drop-over');
    this.dropTarget(e.clientX, e.clientY)?.classList.add('drop-over');
  }

  private dropTarget(x: number, y: number): HTMLElement | null {
    const under = document.elementFromPoint(x, y) as HTMLElement | null;
    return under?.closest<HTMLElement>('[data-bag],[data-gear],[data-sell-zone],[data-trash],[data-buy-zone]') ?? null;
  }

  private up(e: PointerEvent): void {
    const p = this.press;
    this.press = null;
    if (!p || !this.ghost) return;
    const target = this.dropTarget(e.clientX, e.clientY);
    this.endDrag();
    this.dragged = true; // the click that follows isn't a tap
    const req = target ? this.dropRequest(p.src, target) : null;
    if (req) {
      this.onAction?.(req);
      this.sel = null;
    }
    this.key = '';
    this.render();
  }

  /** What dropping `src` on `target` means: wear it, take it off, move it, sell, buy or drop it. */
  private dropRequest(src: Selection, target: HTMLElement): InvOp | null {
    const thing = this.thingAt(src);
    if (!src || !thing) return null;
    const bagI = target.dataset.bag !== undefined ? Number(target.dataset.bag) : -1;
    const gear = target.dataset.gear as GearSlot | undefined;
    if (src.from === 'bag') {
      if (gear && thing.kind === 'item' && fits(thing.slot, gear)) return { op: 'equip', i: src.i, to: gear };
      if (bagI >= 0 && bagI !== src.i) return { op: 'move', i: src.i, j: bagI };
      if (target.dataset.sellZone !== undefined && this.shop && !isMagic(thing)) return { op: 'sell', i: src.i };
      if (target.dataset.trash !== undefined) return { op: 'drop', i: src.i };
      return null;
    }
    if (src.from === 'gear') {
      if (bagI >= 0) return { op: 'unequip', slot: src.slot, to: bagI };
      if (target.dataset.sellZone !== undefined || target.dataset.trash !== undefined) return null;
      return null;
    }
    // From the merchant: drop it into the bag (or anywhere on the gear) to buy it.
    if (bagI >= 0 || gear || target.dataset.buyZone !== undefined) return { op: 'buy', i: src.i };
    return null;
  }

  private endDrag(): void {
    this.ghost?.remove();
    this.ghost = null;
    this.el.classList.remove('dragging');
    this.tip.hidden = true;
    for (const t of this.el.querySelectorAll('.drop-over, .fits')) t.classList.remove('drop-over', 'fits');
  }

  // ── Taps and buttons ────────────────────────────────────────────────────────────────────────

  private click(t: HTMLElement): void {
    if (this.dragged) {
      this.dragged = false;
      return;
    }
    const btn = t.closest<HTMLElement>('[data-act]');
    if (btn) {
      if ((btn as HTMLButtonElement).disabled) return;
      const act = btn.dataset.act!;
      this.bought = '';
      if (act === 'continue') {
        this.onContinue?.();
        return;
      }
      if (act === 'unpick' || act === 'mode') {
        this.sel = null;
        if (act === 'mode') this.mode = btn.dataset.mode as typeof this.mode;
        this.render();
        return;
      }
      if (act === 'wield') {
        this.onAction?.({ op: 'equip', i: Number(btn.dataset.i) });
        this.sel = { from: 'gear', slot: 'weapon' };
        this.key = '';
        return;
      }
      if (act === 'sort') {
        this.onAction?.({ op: 'sort' });
        this.sel = null;
        return;
      }
      const s = this.sel;
      if (act === 'unequip' && s?.from === 'gear') this.onAction?.({ op: 'unequip', slot: s.slot });
      else if (s?.from === 'bag' && act === 'equip' && btn.dataset.to) this.onAction?.({ op: 'equip', i: s.i, to: btn.dataset.to as GearSlot });
      else if (s?.from === 'bag' && (act === 'equip' || act === 'use' || act === 'drop' || act === 'sell')) this.onAction?.({ op: act, i: s.i });
      else if (act === 'buy' && s?.from === 'shop') {
        const what = this.thingAt(s);
        this.bought = what ? nameOf(what) : '';
        this.onAction?.({ op: 'buy', i: s.i });
      }
      if (act !== 'buy') this.sel = null;
      this.key = '';
      this.render();
      return;
    }
    const cell = t.closest<HTMLElement>('[data-bag],[data-gear],[data-shop]');
    if (!cell) return;
    this.bought = '';
    // A second tap on the same thing: the quick action.
    const src = this.cellSource(t);
    const tapKey = JSON.stringify(src);
    const now = performance.now();
    // (Timed here for mouse too: the browser skips its own dblclick when the first click redrew the cell.)
    if (src && this.lastTap?.key === tapKey && now - this.lastTap.at < DOUBLE_TAP_MS) {
      this.lastTap = null;
      this.quick(src);
      return;
    }
    this.lastTap = { key: tapKey, at: now };
    // Shift-click at the merchant: sell it straight away.
    if (src?.from === 'bag' && this.shop && this.shiftHeld) {
      const thing = this.thingAt(src);
      if (thing && !isMagic(thing)) {
        this.onAction?.({ op: 'sell', i: src.i });
        this.sel = null;
        return;
      }
    }
    if (cell.dataset.bag !== undefined) this.sel = { from: 'bag', i: Number(cell.dataset.bag) };
    else if (cell.dataset.gear) this.sel = { from: 'gear', slot: cell.dataset.gear as GearSlot };
    else this.sel = { from: 'shop', i: Number(cell.dataset.shop) };
    this.key = '';
    this.render();
  }

  // ── Drawing ─────────────────────────────────────────────────────────────────────────────────

  private render(): void {
    const st = this.state;
    if (!st) {
      this.sheet.draw('Bag', '<p class="ec-lede">…</p>');
      return;
    }
    // (Just bought: it's sold now, and what's shown next is where it went.)
    if (this.sel && this.sel.from !== 'gear' && !this.thingAt(this.sel)) this.sel = null;
    const key = JSON.stringify([st.v, st.g, this.hero, this.sel, this.shop?.map((s) => [s.sold, s.price]), this.statsLine, this.mode, this.bought, this.note]);
    if (key === this.key) return;
    this.key = key;
    this.tip.hidden = true;
    const paper = `<div class="paper inspect" ${this.shop ? 'data-buy-zone' : ''}>${this.inspector()}</div>`;
    const body = this.shop ? this.tradeHtml() : `<div class="ec-box worn" data-scroll="worn">${this.wornHtml()}</div><div class="ec-box" data-scroll="bag">${this.bagHtml()}</div>`;
    const acts = !this.shop ? '' : this.role === 'hero' ? btn('data-act="continue"', 'Done trading') : '<p>The hero is trading.</p>';
    this.sheet.draw(this.shop ? 'Merchant' : 'Bag', `<div class="bagger${this.shop ? ' trade' : ''}${this.sel || this.bought ? ' picked' : ''}">${body}${paper}</div>`, acts);
    // (The hero's picture stays: only what's round it is new.)
    const place = this.el.querySelector<HTMLCanvasElement>('.doll-hero');
    if (place && this.picture) place.replaceWith(this.picture);
    else if (place) this.picture = place;
  }

  /** Where the hero is drawn (HeroPortrait), once the bag has been open. */
  picture: HTMLCanvasElement | null = null;

  private gearCell(slot: GearSlot): string {
    const it = this.state!.gear[slot];
    const on = this.sel?.from === 'gear' && this.sel.slot === slot;
    const what = this.sel?.from === 'gear' ? null : this.thingAt(this.sel);
    const fit = what?.kind === 'item' && fits(what.slot, slot);
    const name = SLOT_INFO[slot].label;
    return `<button type="button" class="cell${it ? ' full' : ' ghost'}${on ? ' sel' : ''}${fit ? ' fit' : ''}" data-gear="${slot}" style="grid-area:${slot}${it ? `;--rc:${colorOf(it)}` : ''}" aria-label="${name}: ${it ? esc(it.name) : 'empty'}" title="${it ? '' : name}">${it ? iconOf(it) + runesHtml(it) : `<img class="item-art" src="${BASE}art/items/${GHOST[slot] ?? `${slot}-1`}.webp" alt="" draggable="false" />`}</button>`;
  }

  /** The hero as they stand, with a place for each thing worn; the familiar's two under them. */
  private wornHtml(): string {
    return `<h3>${this.hero ? HEROES[this.hero].name : 'Worn'}</h3>
      <div class="doll"><canvas class="doll-hero" aria-hidden="true"></canvas>${HERO_SLOTS.filter((s) => s !== 'weapon').map((s) => this.gearCell(s)).join('')}</div>
      <div class="under"><span>Weapon${this.gearCell('weapon')}</span><span>Familiar<span>${this.gearCell('collar')}${this.gearCell('charm')}</span></span></div>
      ${this.statsLine ? `<p class="small">${this.statsLine}</p>` : ''}`;
  }

  private bagHtml(): string {
    const st = this.state!;
    // A place on the body picked: what could go there stands out.
    const place = this.sel?.from === 'gear' ? this.sel.slot : null;
    const cells = st.bag.map((e, i) => {
      if (!e) return `<span class="cell empty" data-bag="${i}"></span>`;
      const on = this.sel?.from === 'bag' && this.sel.i === i;
      const better = e.kind === 'item' && this.isUpgrade(e);
      return `<button type="button" class="cell full${on ? ' sel' : ''}${this.seen.has(e.id) ? '' : ' new'}${place ? (e.kind === 'item' && fits(e.slot, place) ? ' fit' : ' unfit') : ''}" data-bag="${i}" style="--rc:${colorOf(e)}" aria-label="${esc(nameOf(e))}${better ? ', better than what’s worn' : ''}">${iconOf(e)}${runesHtml(e)}${better ? '<span class="up-mark">▲</span>' : ''}</button>`;
    });
    const full = st.bag.every((e) => e);
    return `<h3>${this.shop ? 'What to sell?' : 'Bag'} <small class="${full ? 'bad' : ''}">${st.bag.filter((e) => e).length} / ${st.bag.length}</small></h3><div class="bag-grid">${cells.join('')}</div>
      <div class="purse"><b>${GOLD} ${st.g}</b>${btn('data-act="sort"', 'Sort', 'small')}</div><div class="bag-trash" data-trash>Drop here to throw it away</div>`;
  }

  private tradeHtml(): string {
    const st = this.state!;
    const tab = (m: typeof this.mode, text: string) => btn(`data-act="mode" data-mode="${m}" role="tab" aria-selected="${this.mode === m}"`, text, 'small');
    const wares = this.shop!.map((s, i) => {
      const on = this.sel?.from === 'shop' && this.sel.i === i;
      return `<button type="button" class="cell ware${s.sold ? ' sold' : ' full'}${on ? ' sel' : ''}" data-shop="${i}" style="--rc:${colorOf(s.what)}" aria-label="${esc(nameOf(s.what))}, ${s.sold ? 'sold' : `${s.price} gold`}" ${s.sold ? 'disabled' : ''}><span class="pic">${iconOf(s.what)}${runesHtml(s.what)}</span><span class="price${st.g < s.price && !s.sold ? ' bad' : ''}">${s.sold ? 'Sold' : `${GOLD} ${s.price}`}</span></button>`;
    });
    const page = this.mode === 'buy' ? `<div class="wares">${wares.join('')}</div><div class="purse"><b>${GOLD} ${st.g}</b><small>bag ${st.bag.filter((e) => e).length} / ${st.bag.length}</small></div>` : this.mode === 'sell' ? this.bagHtml() : this.wornHtml();
    return `<div class="keeper" data-sell-zone>${this.note ? `<p class="paper">${esc(this.note)}</p>` : ''}</div><div class="ec-box" data-scroll="${this.mode}"><div class="tabs" role="tablist">${tab('buy', 'Buy')}${tab('sell', 'Sell')}${tab('wear', 'Worn')}</div>${page}</div>`;
  }

  /** The other weapons at hand, strongest first: one click to change. */
  private weaponsHtml(): string {
    const st = this.state!;
    const now = st.gear.weapon ? weaponPower(st.gear.weapon, st.gear, this.hero) : 0;
    const rows = st.bag
      .flatMap((e, i) => (e?.kind === 'item' && e.slot === 'weapon' ? [{ e, i, power: weaponPower(e, st.gear, this.hero) }] : []))
      .sort((a, b) => b.power - a.power)
      .map(({ e, i, power }) => `<div class="wpn"><span class="pic">${iconOf(e)}</span><span><b>${esc(e.name)}</b>${powerWords(power, now)}</span>${btn(`data-act="wield" data-i="${i}" aria-label="Use ${esc(e.name)}"`, 'Use', 'small')}</div>`);
    return `<h3>Other weapons</h3>${rows.join('') || '<p class="small">Those you find are listed here.</p>'}`;
  }

  /** Would wearing `it` beat what's worn now (an empty place counts as worse)? */
  private isUpgrade(it: Item): boolean {
    const g = this.state!.gear;
    const worn = it.slot === 'ring' ? (g.ring && g.ring2 ? (itemScore(g.ring) < itemScore(g.ring2) ? g.ring : g.ring2) : null) : g[it.slot];
    return itemScore(it) > itemScore(worn) + 0.01;
  }

  /** The places `it` could go that it should be compared with: both rings, if both are worn. */
  private places(it: Item): GearSlot[] {
    if (it.slot !== 'ring') return [it.slot];
    const g = this.state!.gear;
    return g.ring && g.ring2 ? ['ring', 'ring2'] : [g.ring ? 'ring2' : 'ring'];
  }

  /** What a thing is and does, against what's worn. */
  private about(e: Thing, s: NonNullable<Selection>): string {
    if (e.kind === 'potion') return `<ul><li>Gives back ${POTIONS[e.potion].amount} ${e.potion}</li></ul>${this.role === 'hero' ? `<p class="small">Drink one in a fight with <kbd>${e.potion === 'health' ? 'Q' : 'E'}</kbd></p>` : ''}`;
    if (e.kind === 'scroll') return `<p class="small">Teaches ${SPELLBOOK[e.spell].name}, or raises it a level</p><p>${SPELLBOOK[e.spell].description}</p>`;
    if (e.kind === 'book') return '<p>Three spells to pick one from: a new one, or a level more.</p>';
    const g = this.state!.gear;
    const kind = `${RARITY_INFO[e.rarity].label} · ${kindInfo(e).label}${SLOT_INFO[e.slot].familiar ? ' · for the familiar' : ''}`;
    const own = e.weapon && this.hero && HEROES[this.hero].preferred === e.weapon ? `<p class="small good">★ ${HEROES[this.hero].name}’s own kind of weapon</p>` : '';
    const power = e.slot === 'weapon' ? `<p>${powerWords(weaponPower(e, g, this.hero), s.from !== 'gear' && g.weapon ? weaponPower(g.weapon, g, this.hero) : null)}</p>` : '';
    const against = s.from === 'gear' ? '' : this.places(e).map((p) => compare(e, g[p])).join('');
    const free = SPELL_ROOM[e.slot] - (e.spells?.length ?? 0);
    const spells = (e.spells ?? []).map((x) => inscribedHtml(x, false)).join('') + (free ? `<p class="small">◌ Room for ${free > 1 ? `${free} spells` : 'a spell'}: put one in at the god of magic’s statue</p>` : '');
    return `<p class="small">${kind}</p>${own}<ul>${statLines(e.stats).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>${power}${against}${spells}`;
  }

  /** The card under the mouse. */
  private cardHtml(e: Thing, s: NonNullable<Selection>): string {
    const how = s.from === 'shop' ? 'Double-click to buy' : s.from === 'gear' ? 'Double-click to take off' : e.kind === 'potion' ? 'Double-click to drink' : `Double-click to wear${this.shop ? ' · Shift-click to sell' : ''}`;
    return `<h3>${esc(nameOf(e))}</h3>${this.about(e, s)}<p class="small">${how}</p>`;
  }

  /** The parchment: what's picked, and what can be done with it. */
  private inspector(): string {
    const e = this.thingAt(this.sel);
    const s = this.sel;
    const st = this.state!;
    const read = (html: string) => `<div class="read" data-scroll="read">${html}</div>`;
    const back = btn('data-act="unpick"', `${glyph('back')} Back`, 'small only-small');
    if (this.bought && !e) return back + read(`<h3>Bought!</h3>${leafLine}<p>${esc(this.bought)} is in your bag.</p>`);
    if (!e && s?.from === 'gear') {
      const some = st.bag.some((b) => b?.kind === 'item' && fits(b.slot, s.slot));
      return back + read(`<h3>${SLOT_INFO[s.slot].label}</h3>${leafLine}<p>${s.slot === 'weapon' ? 'Bare hands.' : 'Nothing worn here.'}</p>${s.slot === 'weapon' ? this.weaponsHtml() : `<p>${some ? (this.shop ? 'Something in the bag fits.' : 'What fits is lit up in the bag.') : 'Nothing in the bag fits.'}</p>`}`);
    }
    if (!e || !s) {
      return read(
        this.shop
          ? '<p>Choose a thing to see what it does.</p>'
          : this.role === 'hero'
            ? '<p>Choose a thing to see what it does.</p><p class="small">Double-click wears it or drinks it. Click a place on the hero to see what fits there.</p>'
            : '<p>Tap a thing to see what it does.</p><p class="small">Tap twice to wear it or drink it, or drag it where it goes.</p>',
      );
    }
    const full = st.bag.every((b) => b);
    const why = (t: string) => `<p class="why">${t}</p>`;
    let acts = '';
    if (s.from === 'shop') {
      const { price } = this.shop![s.i];
      const short = price - st.g;
      acts = btn('data-act="buy"', `Buy · ${GOLD} ${price}`, 'primary', short > 0 || full) + why(short > 0 ? `Need ${short} more gold` : full ? 'Your bag is full. Sell something to make room.' : `You will have ${st.g - price} gold`);
    } else if (s.from === 'gear') acts = btn('data-act="unequip"', 'Take off', 'primary', full) + (full ? why('Your bag is full. Make room first.') : '');
    else {
      const places = e.kind === 'item' ? this.places(e) : [];
      const look = this.shop ? 'small' : 'primary';
      const wear = places.length > 1 ? `<div class="pair">${places.map((p, i) => btn(`data-act="equip" data-to="${p}"`, `${i ? 'Right' : 'Left'} ring`, 'small')).join('')}</div>` : e.kind === 'item' ? btn('data-act="equip"', 'Equip', look) : e.kind === 'potion' ? btn('data-act="use"', 'Drink', look) : '';
      acts = this.shop && !isMagic(e) ? btn('data-act="sell"', `Sell · ${GOLD} ${sellPrice(e)}`, 'primary') + why(`You will have ${st.g + sellPrice(e)} gold`) + wear : `${places.length > 1 ? why('Which ring should it replace?') : ''}${wear}${btn('data-act="drop"', 'Drop', 'small')}`;
    }
    const others = s.from === 'gear' && s.slot === 'weapon' ? this.weaponsHtml() : '';
    return `${back}${read(`<span class="art" style="--rc:${colorOf(e)}">${iconOf(e)}</span><h3>${esc(nameOf(e))}</h3>${leafLine}${this.about(e, s)}${others}`)}${acts}`;
  }
}

/** What a weapon does in a second, and how that differs from the one in hand. */
function powerWords(power: number, now: number | null): string {
  const diff = now === null ? 0 : Math.round(power) - Math.round(now);
  return `<small>${Math.round(power)} damage a second${diff ? ` <span class="nowrap ${diff > 0 ? 'good' : 'bad'}">${diff > 0 ? '▲' : '▼'} ${Math.abs(diff)}</span>` : ''}</small>`;
}

/** What changes if `a` takes the place of `worn`: only what differs. */
function compare(a: Item, worn: Item | null): string {
  if (!worn) return '<p class="small good">▲ Nothing is worn there yet</p>';
  const lines = [...new Set([...Object.keys(a.stats), ...Object.keys(worn.stats)] as StatKey[])].flatMap((k) => {
    const d = (a.stats[k] ?? 0) - (worn.stats[k] ?? 0);
    if (Math.abs(d) < 1e-6) return [];
    // (Less damage taken is the better way round.)
    const less = (d > 0) === (k === 'armor' || k === 'famCooldown');
    return [`<li class="${d > 0 ? 'good' : 'bad'}">${d > 0 ? '▲' : '▼'} ${less ? '−' : '+'}${STAT_INFO[k].label(Math.abs(d)).replace(/^[+−]/, '')}</li>`];
  });
  return `<div class="versus"><p class="small">Instead of ${esc(worn.name)}:</p><ul>${lines.join('') || '<li>No difference</li>'}</ul></div>`;
}
