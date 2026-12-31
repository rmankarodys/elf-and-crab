import { btn, glyph, leafLine, Sheet } from './frame';
import { pics, GOLD } from './icon';
import { HEROES, PREFERRED_BONUS, WEAPON_ATTACKS, type HeroClass } from '../game/heroes';
import { FAM_SLOTS, HERO_SLOTS, POTIONS, kindInfo, RARITIES, RARITY_INFO, SLOT_INFO, STACK, STAT_INFO, STAT_NAME, spellLetters, isJewel, materialOf, beats, countOf, fits, itemScore, sellPrice, statLines, statValue, type BagEntry, type GearSlot, type Item, type StatKey } from '../game/items';
import { pictureOf } from '../game/gearModels';
import { ruleOf } from '../game/uniques';
import { MATERIALS } from '../game/materials';
import { isMagic, type InvOp, type InvState, type Magic, type StockEntry } from '../game/inventory';
import { PARTS, PART_KINDS, pouchCount, pouchWorth, type PartKind } from '../game/spoils';
import { BOOK_LETTERS, ELEMENT_COLOR, SPELLBOOK, chargeTime, manaCost, isEnchant, type Inscribed, type SpellKey } from '../game/spells';

type Selection = { from: 'bag'; i: number } | { from: 'gear'; slot: GearSlot } | { from: 'shop' | 'back'; i: number } | { from: 'part'; part: PartKind } | { from: 'keepsake' } | null;
/** The merchant's shelves, and what he keeps aside. */
const SHELVES = { all: 'All', books: 'Books', potions: 'Potions', weapons: 'Weapons', gear: 'Gear' } as const;
type View = keyof typeof SHELVES | 'back';
const shelfOf = (e: Thing): View => (isMagic(e) ? 'books' : e.kind === 'potion' ? 'potions' : e.kind === 'item' && e.slot === 'weapon' ? 'weapons' : 'gear');
/** Monsters' parts, all there are of one kind. */
type Parts = { kind: 'part'; part: PartKind; n: number };
/**
 * The broken amulet from the opening (docs/requirements/story.md): always with the hero, beside the gold. It's only
 * here to be looked at: not one of the bag's things, so no request can wear, sell or drop it.
 */
const KEEPSAKE = {
  kind: 'keepsake',
  name: 'Broken Amulet',
  words: 'It lay on the windowsill the morning after the strange visitor came. Half of it is missing, and a faint light still seeps from the break.',
} as const;
type Thing = BagEntry | Magic | Parts | typeof KEEPSAKE;

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** How far (px) a press has to move before it's a drag rather than a tap. */
const DRAG_START = 6;
/** Two clicks / taps on the same thing within this long (ms) are a double-click. */
const DOUBLE_TAP_MS = 350;

const BASE = import.meta.env.BASE_URL;
/** An item's icon. Gear shows its own model. */
export function iconOf(e: Thing): string {
  if (e.kind === 'book') return `<img class="item-art" src="${BASE}art/items/book-${e.book}.webp" alt="" draggable="false" />`;
  if (e.kind === 'scroll') return `<img class="item-art" src="${BASE}art/items/scroll.webp" alt="" draggable="false" />`;
  if (e.kind === 'potion') return `<img class="item-art" src="${BASE}art/items/potion-${e.potion}-0.webp" alt="" draggable="false" />`;
  if (e.kind === 'part') return `<img class="item-art" src="${BASE}art/items/part-${e.part}.webp" alt="" draggable="false" />`;
  if (e.kind === 'keepsake') return `<img class="item-art" src="${BASE}art/items/keepsake-amulet.webp" alt="" draggable="false" />`;
  const picture = pictureOf(e);
  return `<img class="item-art" src="${BASE}art/items/${picture}.webp" alt="" draggable="false" />`;
}

/** An empty place shows, faintly, what goes there. */
const GHOST: Partial<Record<GearSlot, string>> = { offhand: 'offhand-0', collar: 'collar-0', charm: 'charm-0', weapon: 'onehand-0', ring2: 'ring-1' };

const spellColor = (k: SpellKey) => `#${ELEMENT_COLOR[SPELLBOOK[k].element].toString(16).padStart(6, '0')}`;

/** Two marks for something rare, three for epic: not by colour alone. */
const rareHtml = (e: Thing): string => (e.kind === 'item' && e.rarity !== 'common' ? `<span class="rare">${'<i></i>'.repeat(RARITIES.indexOf(e.rarity) + 1)}</span>` : '');

/** The slots for spells along the top of a thing's picture: filled ones show their spell. */
export function runesHtml(e: Thing): string {
  if (e.kind !== 'item') return '';
  const has = e.spells ?? [];
  const room = Math.max(has.length, spellLetters(e) ? 1 : 0);
  if (!room) return '';
  return `<span class="runes">${Array.from({ length: room }, (_, i) => (has[i] ? `<i class="rune" data-rune="${i}" style="--c:${spellColor(has[i].k)}">${pics(SPELLBOOK[has[i].k].icon)}</i>` : '<i class="rune empty"></i>')).join('')}</span>`;
}

/** What magic a thing still has room for. (`where`: and who puts it in.) */
function roomHtml(e: Item, where: boolean): string {
  const n = spellLetters(e);
  if (e.spells?.length || SLOT_INFO[e.slot].familiar) return '';
  if (!n) return where ? `<p class="small">${MATERIALS[materialOf(e)].name}: too soft for a magic circle</p>` : '';
  const longest = n === 1 ? 'a one-letter spell' : `a spell of up to ${n === 2 ? 'two' : 'four'} letters`;
  return `<p class="small">◌ Room for ${longest}${where ? (isJewel(e) ? ': the jeweller engraves it' : ': put one in at the god of magic’s statue') : ''}</p>`;
}

/** How many are in the square, if more than one. */
const many = (e: Thing) => (e.kind !== 'keepsake' && countOf(e) > 1 ? `<span class="count">×${countOf(e)}</span>` : '');

/** A spell in an artifact, in a few lines. */
function inscribedHtml({ k, l }: Inscribed, full: boolean): string {
  const d = SPELLBOOK[k];
  const charge = chargeTime(k, l);
  const mana = isEnchant(k) ? '' : ` · ${manaCost(k, l)} mana`;
  return `<div class="bd-spell" style="--c:${spellColor(k)}"><b>${pics(d.icon)} ${d.name}</b><small>one key, no letters · level ${l}${mana}${charge ? ` · charges ${charge} s` : ''}</small><p>${d.describe(l)}</p>${full ? `<p>${d.description}</p>` : ''}</div>`;
}

function nameOf(e: Thing): string {
  if (e.kind === 'book') return `Magic Book ${e.book}`;
  if (e.kind === 'scroll') return `Scroll: ${SPELLBOOK[e.spell].name}`;
  if (e.kind === 'potion') return POTIONS[e.potion].name;
  if (e.kind === 'part') return PARTS[e.part].name;
  return e.name;
}

function colorOf(e: Thing): string {
  if (e.kind === 'item') return RARITY_INFO[e.rarity].color;
  if (e.kind === 'potion') return `#${POTIONS[e.potion].color.toString(16).padStart(6, '0')}`;
  if (e.kind === 'part') return `#${PARTS[e.part].color.toString(16).padStart(6, '0')}`;
  if (e.kind === 'keepsake') return '#8f8bff';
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
  /** What was just bought. */
  private bought = '';
  /** At the merchant's: which of his things are shown, or what was sold to him. */
  private view: View = 'all';
  /** Which half of the bag shows: the things, or the monsters' parts. */
  private pocket: 'bag' | 'parts' = 'bag';
  /** The finger a ring is meant for, once one is chosen. */
  private finger: 'ring' | 'ring2' | null = null;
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
    if (!this.isOpen) [this.bought, this.view, this.pocket] = ['', 'all', 'bag'];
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
    if (!src || !thing || src.from === 'keepsake') return;
    if (src.from === 'part') {
      if (!this.shop) return;
      this.sellParts(src.part);
      return;
    }
    if (src.from === 'bag') {
      if (thing.kind === 'potion') this.onAction?.({ op: 'use', i: src.i });
      else if (thing.kind === 'item') this.onAction?.({ op: 'equip', i: src.i });
    } else if (src.from === 'gear') this.onAction?.({ op: 'unequip', slot: src.slot });
    else {
      this.bought = '';
      this.onAction?.({ op: src.from === 'back' ? 'buyback' : 'buy', i: src.i });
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
      if (!isMagic(thing) && thing.kind !== 'part' && thing.kind !== 'keepsake') {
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
    const cell = t.closest<HTMLElement>('[data-bag],[data-gear],[data-shop],[data-back],[data-part],[data-keepsake]');
    if (!cell || !this.state) return null;
    if (cell.dataset.keepsake !== undefined) return { from: 'keepsake' };
    if (cell.dataset.part) return { from: 'part', part: cell.dataset.part as PartKind };
    if (cell.dataset.bag !== undefined) {
      const i = Number(cell.dataset.bag);
      return this.state.bag[i] ? { from: 'bag', i } : null;
    }
    if (cell.dataset.gear) {
      const slot = cell.dataset.gear as GearSlot;
      return this.state.gear[slot] ? { from: 'gear', slot } : null;
    }
    if (cell.dataset.back) return { from: 'back', i: Number(cell.dataset.back) };
    const i = Number(cell.dataset.shop);
    return this.shop?.[i] && !this.shop[i].sold ? { from: 'shop', i } : null;
  }

  private thingAt(s: Selection): Thing | null {
    const st = this.state;
    if (!s || !st) return null;
    if (s.from === 'keepsake') return KEEPSAKE;
    if (s.from === 'bag') return st.bag[s.i] ?? null;
    if (s.from === 'gear') return st.gear[s.slot];
    if (s.from === 'part') return st.parts[s.part] ? { kind: 'part', part: s.part, n: st.parts[s.part]! } : null;
    if (s.from === 'back') return st.back[s.i]?.what ?? null;
    const e = this.shop?.[s.i];
    return e && !e.sold ? e.what : null;
  }

  private down(e: PointerEvent): void {
    if (e.button > 0) return;
    const src = this.cellSource(e.target as HTMLElement);
    if (!src || src.from === 'keepsake') return; // (it goes nowhere)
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
    if (!src || !thing || src.from === 'keepsake') return null;
    const bagI = target.dataset.bag !== undefined ? Number(target.dataset.bag) : -1;
    const gear = target.dataset.gear as GearSlot | undefined;
    if (src.from === 'bag') {
      if (gear && thing.kind === 'item' && fits(thing.slot, gear)) return { op: 'equip', i: src.i, to: gear };
      if (bagI >= 0 && bagI !== src.i) return { op: 'move', i: src.i, j: bagI };
      if (target.dataset.sellZone !== undefined && this.shop && !isMagic(thing)) return { op: 'sell', i: src.i };
      if (target.dataset.trash !== undefined) return { op: 'drop', i: src.i };
      return null;
    }
    if (src.from === 'part') return target.dataset.sellZone !== undefined && this.shop ? { op: 'sellparts', part: src.part } : null;
    if (src.from === 'gear') {
      if (bagI >= 0) return { op: 'unequip', slot: src.slot, to: bagI };
      if (target.dataset.sellZone !== undefined || target.dataset.trash !== undefined) return null;
      return null;
    }
    // From the merchant: drop it into the bag (or on the parchment) to buy it, where it's worn to put it straight on.
    if (bagI < 0 && !gear && target.dataset.buyZone === undefined) return null;
    if (src.from === 'back') return { op: 'buyback', i: src.i };
    return { op: 'buy', i: src.i, ...(gear && thing.kind === 'item' && fits(thing.slot, gear) ? { wear: gear } : {}) };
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
      if (act === 'unpick' || act === 'view') {
        this.sel = null;
        if (act === 'view') this.view = btn.dataset.view === this.view ? 'all' : (btn.dataset.view as View);
        this.render();
        return;
      }
      if (act === 'pocket') {
        this.pocket = btn.dataset.pocket as 'bag' | 'parts';
        this.sel = null;
        this.render();
        return;
      }
      if (act === 'sellparts') {
        this.sellParts(btn.dataset.part as PartKind | undefined, Number(btn.dataset.n) || undefined);
        return;
      }
      if (act === 'finger') {
        this.finger = btn.dataset.finger as 'ring' | 'ring2';
        this.key = '';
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
      else if (s?.from === 'bag' && act === 'sell') this.onAction?.({ op: 'sell', i: s.i, ...(btn.dataset.n ? { n: Number(btn.dataset.n) } : {}) });
      else if (s?.from === 'bag' && (act === 'equip' || act === 'use' || act === 'drop')) this.onAction?.({ op: act, i: s.i });
      else if (act === 'buy' && s?.from === 'shop') {
        const what = this.thingAt(s);
        const wear = btn.dataset.wear as GearSlot | undefined;
        this.bought = !what ? '' : wear ? `${nameOf(what)} is on you now.` : isMagic(what) ? `${nameOf(what)} is read.` : `${nameOf(what)} is in your bag.`;
        this.onAction?.({ op: 'buy', i: s.i, ...(btn.dataset.n ? { n: Number(btn.dataset.n) } : {}), ...(wear ? { wear } : {}) });
      } else if (act === 'buyback' && s?.from === 'back') {
        const what = this.thingAt(s);
        this.bought = what ? `${nameOf(what)} is yours again.` : '';
        this.onAction?.({ op: 'buyback', i: s.i });
      }
      // (Of a stack there may be more to buy or sell; anything else has gone.)
      const more = s && this.thingAt(s);
      if (!(act === 'buy' || (act === 'sell' && btn.dataset.n && more?.kind === 'potion'))) this.sel = null;
      this.key = '';
      this.render();
      return;
    }
    const cell = t.closest<HTMLElement>('[data-bag],[data-gear],[data-shop],[data-back],[data-part],[data-keepsake]');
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
    if (cell.dataset.keepsake !== undefined) this.sel = { from: 'keepsake' };
    else if (cell.dataset.part) this.sel = { from: 'part', part: cell.dataset.part as PartKind };
    else if (cell.dataset.bag !== undefined) this.sel = { from: 'bag', i: Number(cell.dataset.bag) };
    else if (cell.dataset.gear) this.sel = { from: 'gear', slot: cell.dataset.gear as GearSlot };
    else if (cell.dataset.back) this.sel = { from: 'back', i: Number(cell.dataset.back) };
    else this.sel = { from: 'shop', i: Number(cell.dataset.shop) };
    this.finger = null;
    this.key = '';
    this.render();
  }

  /** So many of a part (or all), or every part there is, for gold. */
  private sellParts(part?: PartKind, n?: number): void {
    const { parts } = this.state!;
    const many = part ? (n ?? parts[part] ?? 0) : pouchCount(parts);
    const worth = part ? many * PARTS[part].value : pouchWorth(parts);
    this.onAction?.({ op: 'sellparts', ...(part ? { part, ...(n ? { n } : {}) } : {}) });
    // (Of one kind there may be more to sell.)
    if (!n) this.sel = null;
    this.bought = `Sold ${many} ${part ? PARTS[part].name : many === 1 ? 'part' : 'parts'} for ${worth} gold.`;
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
    const key = JSON.stringify([st.v, st.g, this.hero, this.sel, this.shop?.map((s) => [s.sold, s.price, countOf(s.what)]), this.view, this.pocket, this.finger, this.statsLine, this.bought, this.note]);
    if (key === this.key) return;
    this.key = key;
    this.tip.hidden = true;
    const paper = `<div class="paper inspect" ${this.shop ? 'data-buy-zone' : ''}>${this.inspector()}</div>`;
    const body = this.shop ? this.tradeHtml(paper) : `<div class="ec-box worn" data-scroll="worn">${this.wornHtml()}</div><div class="ec-box" data-scroll="bag">${this.bagHtml()}</div>`;
    const acts = !this.shop ? '' : this.role === 'hero' ? '' : '<p>The hero is trading.</p>';
    this.sheet.draw(this.shop ? 'Trade' : 'Bag', `<div class="bagger${this.shop ? ` trade${this.role === 'hero' ? '' : ' guest'}` : ''}${this.sel || this.bought ? ' picked' : ''}">${body}${this.shop ? '' : paper}</div>`, acts);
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
      return `<button type="button" class="cell full${on ? ' sel' : ''}${this.seen.has(e.id) ? '' : ' new'}${place ? (e.kind === 'item' && fits(e.slot, place) ? ' fit' : ' unfit') : ''}" data-bag="${i}" style="--rc:${colorOf(e)}" aria-label="${esc(nameOf(e))}${better ? ', better than what’s worn' : ''}">${iconOf(e)}${runesHtml(e)}${rareHtml(e)}${many(e)}${better ? '<span class="up-mark">▲</span>' : ''}</button>`;
    });
    const full = st.bag.every((e) => e);
    const inParts = this.pocket === 'parts';
    const tab = (p: 'bag' | 'parts', words: string) => btn(`data-act="pocket" data-pocket="${p}" role="tab" aria-selected="${this.pocket === p}"`, words, 'small');
    const tabs = `<div class="tabs pockets" role="tablist">${tab('bag', `Bag <small class="${full ? 'bad' : ''}">${st.bag.filter((e) => e).length} / ${st.bag.length}</small>`)}${tab('parts', `Parts <small${this.shop && pouchCount(st.parts) ? ' class="to-sell"' : ''}>${pouchCount(st.parts)}</small>`)}</div>`;
    const sort = inParts ? '' : btn('data-act="sort"', 'Sort', 'small');
    const grid = `<div class="bag-grid">${(inParts ? this.partCells() : cells).join('')}</div>`;
    if (this.shop) return `<div class="bag-head">${tabs}${sort}</div>${grid}`;
    return `${tabs}${grid}<div class="purse">${this.keepsakeCell()}<b>${GOLD} ${st.g}</b>${sort}</div><div class="bag-trash" data-trash>Drop here to throw it away</div>`;
  }

  private keepsakeCell(): string {
    return `<button type="button" class="cell full${this.sel?.from === 'keepsake' ? ' sel' : ''}" data-keepsake style="--rc:${colorOf(KEEPSAKE)}" aria-label="${KEEPSAKE.name}">${iconOf(KEEPSAKE)}</button>`;
  }

  /** At the merchant's, before anything is picked: the parts there are to sell, so nobody has to remember them. */
  private lotHtml(): string {
    const { parts } = this.state!;
    const cells = PART_KINDS.filter((part) => parts[part]).map((part) => {
      const e: Parts = { kind: 'part', part, n: parts[part]! };
      return `<button type="button" class="cell full" data-part="${part}" style="--rc:${colorOf(e)}" aria-label="${esc(nameOf(e))}, ${e.n}">${iconOf(e)}${many(e)}</button>`;
    });
    return `<h3>You have parts to sell</h3>${leafLine}<div class="lot">${cells.join('')}</div>`;
  }

  /** The monsters' parts, ten to a square. */
  private partCells(): string[] {
    const { parts } = this.state!;
    const cells = PART_KINDS.flatMap((part) => {
      const all = parts[part] ?? 0;
      const on = this.sel?.from === 'part' && this.sel.part === part;
      return Array.from({ length: Math.ceil(all / STACK) }, (_, i) => {
        const e: Parts = { kind: 'part', part, n: Math.min(STACK, all - i * STACK) };
        return `<button type="button" class="cell full${on ? ' sel' : ''}" data-part="${part}" style="--rc:${colorOf(e)}" aria-label="${esc(nameOf(e))}, ${e.n}">${iconOf(e)}${many(e)}</button>`;
      });
    });
    while (cells.length < this.state!.bag.length) cells.push('<span class="cell empty"></span>');
    return cells;
  }

  /** All of it at once: the merchant and his wares, what's picked against what's worn, the hero and the bag. */
  private tradeHtml(paper: string): string {
    const st = this.state!;
    const back = this.view === 'back';
    const shown = back ? st.back.map((s, i) => ({ s, i })) : this.shop!.map((s, i) => ({ s, i })).filter(({ s }) => this.view === 'all' || shelfOf(s.what) === this.view);
    const wares = shown.map(({ s, i }) => {
      const on = this.sel?.from === (back ? 'back' : 'shop') && this.sel.i === i;
      const better = !back && !s.sold && s.what.kind === 'item' && this.isUpgrade(s.what);
      const name = `${esc(nameOf(s.what))}${countOf(s.what) > 1 ? `, ${countOf(s.what)} of them` : ''}`;
      return `<button type="button" class="cell ware${s.sold ? ' sold' : ' full'}${on ? ' sel' : ''}" ${back ? 'data-back' : 'data-shop'}="${i}" style="--rc:${colorOf(s.what)}" aria-label="${name}, ${s.sold ? 'sold' : `${s.price} gold`}${better ? ', better than what’s worn' : ''}" ${s.sold ? 'disabled' : ''}><span class="pic">${iconOf(s.what)}${runesHtml(s.what)}${rareHtml(s.what)}${better ? '<span class="up-mark">▲</span>' : ''}</span>${s.sold ? '' : many(s.what)}<span class="price${st.g < s.price && !s.sold ? ' bad' : ''}">${s.sold ? 'Sold' : `${GOLD} ${s.price}`}</span></button>`;
    });
    const none = back ? 'What you sell him stands here till you leave this level. You can have it back for what he paid.' : 'Nothing of that kind today.';
    const tabs = (Object.keys(SHELVES) as (keyof typeof SHELVES)[]).map((v) => btn(`data-act="view" data-view="${v}" role="tab" aria-selected="${this.view === v}"`, SHELVES[v], 'small'));
    return `<div class="ec-box stall" data-sell-zone data-scroll="stall">
        <div class="stall-head"><h3>${glyph('leaf')} ${back ? 'Buyback' : 'Merchant'} ${glyph('leaf')}</h3>${btn(`data-act="view" data-view="back" aria-pressed="${back}"`, `${glyph('undo')} Buyback${st.back.length ? ` <small>${st.back.length}</small>` : ''}`, 'small')}</div>
        <div class="keeper">${this.note ? `<p class="paper">${esc(this.note)}</p>` : ''}</div>
        <div class="tabs" role="tablist">${tabs.join('')}</div>
        <div class="wares" data-scroll="wares">${wares.join('') || `<p class="none">${none}</p>`}</div>
      </div>${paper}
      <div class="ec-box mine" data-scroll="mine"><h3>${glyph('leaf')} ${this.hero ? HEROES[this.hero].name : 'Worn'} ${glyph('leaf')}</h3>
        <div class="doll"><canvas class="doll-hero" aria-hidden="true"></canvas>${[...HERO_SLOTS, ...FAM_SLOTS].map((s) => this.gearCell(s)).join('')}</div>
        <div class="purse"><b>${GOLD} ${st.g}</b></div>${this.bagHtml()}
      </div>`;
  }

  /** Where `it` would be worn: a ring on the free finger, or the one chosen, or the one with the plainer ring. */
  private placeFor(it: Item): GearSlot {
    const all = this.places(it);
    if (all.length < 2) return all[0];
    const g = this.state!.gear;
    return this.finger ?? (itemScore(g.ring) <= itemScore(g.ring2) ? 'ring' : 'ring2');
  }

  /** At the merchant's: a piece of gear beside the one worn, stat by stat. */
  private versusHtml(e: Item, label: string): string {
    const g = this.state!.gear;
    const place = this.placeFor(e);
    const worn = g[place];
    const pic = (it: Item | null, word: string, cls: string) => `<div class="${cls}"><span class="art">${it ? iconOf(it) : `<img class="item-art none" src="${BASE}art/items/${GHOST[place] ?? `${place}-1`}.webp" alt="" />`}</span><b>${word}</b></div>`;
    const row = (name: string, a: string, b: string, d: number) => `<tr><th scope="row">${name}</th><td>${a}</td><td aria-hidden="true">${glyph('to')}</td><td class="${d > 1e-6 ? 'good' : d < -1e-6 ? 'bad' : ''}">${b}</td></tr>`;
    const power = (it: Item | null) => (it ? Math.round(weaponPower(it, g, this.hero)) : 0);
    const keys = [...new Set([...Object.keys(e.stats), ...Object.keys(worn?.stats ?? {})] as StatKey[])];
    const rows = keys.map((k) => row(STAT_NAME[k], statValue(k, worn?.stats[k] ?? 0), statValue(k, e.stats[k] ?? 0), (e.stats[k] ?? 0) - (worn?.stats[k] ?? 0)));
    if (e.slot === 'weapon') rows.unshift(row('Damage a second', `${power(worn)}`, `${power(e)}`, power(e) - power(worn)));
    const fingers = this.places(e).length > 1 ? `<div class="pair">${(['ring', 'ring2'] as const).map((f) => btn(`data-act="finger" data-finger="${f}" aria-pressed="${place === f}"`, f === 'ring' ? 'Left ring' : 'Right ring', 'small')).join('')}</div>` : '';
    const own = e.weapon && this.hero && HEROES[this.hero].preferred === e.weapon ? `<p class="small good">★ ${HEROES[this.hero].name}’s own kind of weapon</p>` : '';
    const spells = (e.spells ?? []).map((x) => inscribedHtml(x, false)).join('') + roomHtml(e, false);
    return `<p class="small">${RARITY_INFO[e.rarity].label} · level ${e.level} · ${kindInfo(e).label}${SLOT_INFO[e.slot].familiar ? ' · for the familiar' : ''}</p>
      <div class="swap">${pic(worn, worn ? 'Equipped' : 'Nothing', 'old')}${glyph('to')}${pic(e, label, 'new')}</div>${fingers}${leafLine}
      <table>${rows.join('')}</table>${leafLine}${own}${spells}`;
  }

  /** The parchment at the merchant's, for what's picked. */
  private dealHtml(e: Exclude<Thing, typeof KEEPSAKE>, s: Exclude<NonNullable<Selection>, { from: 'gear' | 'keepsake' }>): { read: string; acts: string } {
    const st = this.state!;
    const ware = s.from === 'shop' ? this.shop![s.i] : null;
    const why = (t: string) => `<p class="why">${t}</p>`;
    const gold = (n: number) => `<span class="nowrap">${GOLD} ${n}</span>`;
    const place = e.kind === 'item' ? this.placeFor(e) : null;
    const about = e.kind === 'item' ? this.versusHtml(e, ware ? 'New' : 'Yours') : `<span class="art">${iconOf(e)}${many(e)}</span>${leafLine}${this.about(e, s)}`;
    const read = `<h3>${esc(nameOf(e))}</h3>${about}`;
    if (e.kind === 'part') {
      const { value } = PARTS[e.part];
      const sell = (n: number, words: string, cls = '') => btn(`data-act="sellparts" data-part="${e.part}"${n < e.n ? ` data-n="${n}"` : ''}`, `${words} ${gold(value * n)}`, cls);
      return { read, acts: sell(e.n, e.n > 1 ? `Sell All ${e.n}` : 'Sell', 'primary big') + (e.n > 1 ? sell(1, 'Sell One ·') : '') };
    }
    const free = st.bag.filter((b) => !b).length;
    // How many like it the bag still takes.
    const room = e.kind === 'potion' ? st.bag.reduce((n, b) => n + (!b ? STACK : b.kind === 'potion' && b.potion === e.potion ? STACK - countOf(b) : 0), 0) : free;
    const noRoom = 'Your bag is full. Sell something to make room.';
    let acts = '';
    if (ware) {
      const short = ware.price - st.g;
      const left = why(short > 0 ? `Need ${short} more gold` : `You will have ${st.g - ware.price} gold`);
      if (isMagic(e)) {
        const mine = this.role === 'hero';
        acts = btn('data-act="buy"', `Buy &amp; Read ${gold(ware.price)}`, 'primary big', short > 0 || !mine) + (mine ? left : why('Only the hero can read it'));
      } else if (e.kind === 'potion') {
        const n = Math.min(5, countOf(e));
        const have = st.bag.reduce((k, b) => k + (b?.kind === 'potion' && b.potion === e.potion ? countOf(b) : 0), 0);
        acts = btn('data-act="buy" data-n="1"', `Buy One ${gold(ware.price)}`, 'primary big', short > 0 || room < 1) + (n > 1 ? btn(`data-act="buy" data-n="${n}"`, `Buy ${n} · ${gold(ware.price * n)}`, '', st.g < ware.price * n || room < n) : '') + (short > 0 ? left : why(room < 1 ? noRoom : `You carry ${have}`));
      } else {
        // (What's worn there needs a place in the bag.)
        const stuck = !free && !!st.gear[place!];
        acts = btn(`data-act="buy" data-wear="${place}"`, `Buy &amp; Equip ${gold(ware.price)}`, 'primary big', short > 0 || stuck) + btn('data-act="buy"', 'Buy Only', '', short > 0 || !free) + (short <= 0 && !free ? why(noRoom) : left);
      }
    } else if (s.from === 'back') {
      const { price } = st.back[s.i];
      const short = price - st.g;
      acts = btn('data-act="buyback"', `Buy Back ${gold(price)}`, 'primary big', short > 0 || room < countOf(e)) + why(short > 0 ? `Need ${short} more gold` : room < countOf(e) ? noRoom : 'For what he paid you');
    } else if (!isMagic(e)) {
      const [one, n] = [sellPrice(e), countOf(e)];
      acts = n > 1 ? btn('data-act="sell"', `Sell All ${n} ${gold(one * n)}`, 'primary big') + btn('data-act="sell" data-n="1"', `Sell One · ${gold(one)}`) : btn('data-act="sell"', `Sell ${gold(one)}`, 'primary big') + (place ? btn(`data-act="equip" data-to="${place}"`, 'Equip') : btn('data-act="use"', 'Drink'));
      acts += why('You can buy it back');
    }
    return { read, acts };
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
    return beats(it, this.state!.gear);
  }

  /** The places `it` could go that it should be compared with: both rings, if both are worn. */
  private places(it: Item): GearSlot[] {
    if (it.slot !== 'ring') return [it.slot];
    const g = this.state!.gear;
    return g.ring && g.ring2 ? ['ring', 'ring2'] : [g.ring ? 'ring2' : 'ring'];
  }

  /** What a thing is and does, against what's worn. */
  private about(e: Thing, s: NonNullable<Selection>): string {
    if (e.kind === 'potion') return `<ul><li>Gives back ${POTIONS[e.potion].amount} ${e.potion}${e.potion === 'health' ? ', or a third of yours if that’s more' : ''}</li>${e.potion === 'health' ? '<li>Cures poison</li>' : ''}<li>In a fight: one stamina as well</li></ul>${this.role === 'hero' ? `<p class="small">Drink one in a fight with <kbd>${e.potion === 'health' ? 'Q' : 'E'}</kbd></p>` : ''}`;
    if (e.kind === 'keepsake') return `<p>${e.words}</p>`;
    if (e.kind === 'part') return `<p>From ${PARTS[e.part].from}.</p><p class="small">The merchant pays ${GOLD} ${PARTS[e.part].value} for each.</p>`;
    if (e.kind === 'scroll') return `<p class="small">Teaches ${SPELLBOOK[e.spell].name}</p><p>${SPELLBOOK[e.spell].description}</p>`;
    if (e.kind === 'book') return `<p>Three new ${BOOK_LETTERS[e.book]} spells to pick one from.</p>`;
    const g = this.state!.gear;
    const kind = `${RARITY_INFO[e.rarity].label} · level ${e.level} · ${kindInfo(e).label}${SLOT_INFO[e.slot].familiar ? ' · for the familiar' : ''}`;
    const own = e.weapon && this.hero && HEROES[this.hero].preferred === e.weapon ? `<p class="small good">★ ${HEROES[this.hero].name}’s own kind of weapon</p>` : '';
    const power = e.slot === 'weapon' ? `<p>${powerWords(weaponPower(e, g, this.hero), s.from !== 'gear' && g.weapon ? weaponPower(g.weapon, g, this.hero) : null)}</p>` : '';
    const against = s.from === 'gear' ? '' : this.places(e).map((p) => compare(e, g[p])).join('');
    const spells = (e.spells ?? []).map((x) => inscribedHtml(x, false)).join('') + roomHtml(e, true);
    const rule = ruleOf(e.name);
    return `<p class="small">${kind}</p>${own}${rule ? `<p class="good">★ ${esc(rule.words)}</p>` : ''}<ul>${statLines(e.stats).map((l) => `<li>${esc(l)}</li>`).join('')}</ul>${power}${against}${spells}`;
  }

  /** The card under the mouse. */
  private cardHtml(e: Thing, s: NonNullable<Selection>): string {
    const how = s.from === 'keepsake' ? 'It stays with you' : s.from === 'shop' ? 'Double-click to buy' : s.from === 'back' ? 'Double-click to buy it back' : s.from === 'gear' ? 'Double-click to take off' : s.from === 'part' ? (this.shop ? 'Double-click to sell them all' : 'Sell them to the merchant, between the levels') : e.kind === 'potion' ? 'Double-click to drink' : `Double-click to wear${this.shop ? ' · Shift-click to sell' : ''}`;
    return `<h3>${esc(nameOf(e))}</h3>${this.about(e, s)}<p class="small">${how}</p>`;
  }

  /** The parchment: what's picked, and what can be done with it. */
  private inspector(): string {
    const e = this.thingAt(this.sel);
    const s = this.sel;
    const st = this.state!;
    const read = (html: string) => `<div class="read" data-scroll="read">${html}</div>`;
    const back = btn('data-act="unpick"', `${glyph('back')} Back`, 'small only-small');
    // At the merchant's, everything the monsters left can go at once.
    const lot = pouchCount(st.parts);
    const sellLot = this.shop && lot ? btn('data-act="sellparts"', `Sell ${lot > 1 ? `all ${lot} parts` : 'your one part'} <span class="nowrap">${GOLD} ${pouchWorth(st.parts)}</span>`, 'primary big') : '';
    if (this.bought && !e) return back + read(`<h3>Done!</h3>${leafLine}<p>${esc(this.bought)}</p>`) + sellLot;
    if (!e && s?.from === 'gear') {
      const some = st.bag.some((b) => b?.kind === 'item' && fits(b.slot, s.slot));
      return back + read(`<h3>${SLOT_INFO[s.slot].label}</h3>${leafLine}<p>${s.slot === 'weapon' ? 'Bare hands.' : 'Nothing worn here.'}</p>${s.slot === 'weapon' ? this.weaponsHtml() : `<p>${some ? 'What fits is lit up in the bag.' : 'Nothing in the bag fits.'}</p>`}`);
    }
    if (!e || !s) {
      return read(
        this.shop
          ? `${lot ? this.lotHtml() : ''}<p${lot ? ' class="small"' : ''}>Choose one of his things to buy it, or one of yours to sell it.</p>`
          : this.role === 'hero'
            ? '<p>Choose a thing to see what it does.</p><p class="small">Double-click wears it or drinks it. Click a place on the hero to see what fits there.</p>'
            : '<p>Tap a thing to see what it does.</p><p class="small">Tap twice to wear it or drink it, or drag it where it goes.</p>',
      ) + sellLot;
    }
    if (e.kind === 'keepsake') return `${back}${read(`<span class="art" style="--rc:${colorOf(e)}">${iconOf(e)}</span><h3>${e.name}</h3>${leafLine}${this.about(e, s)}`)}<p class="why">It stays with you: it can’t be worn, sold or thrown away.</p>`;
    if (this.shop && s.from !== 'gear' && s.from !== 'keepsake') {
      const deal = this.dealHtml(e, s);
      return `${back}${read(deal.read)}${deal.acts}`;
    }
    const full = st.bag.every((b) => b);
    const why = (t: string) => `<p class="why">${t}</p>`;
    let acts = '';
    if (s.from === 'part') acts = why('Sell them to the merchant, between the levels.');
    else if (s.from === 'gear') acts = btn('data-act="unequip"', 'Take off', 'primary', full) + (full ? why('Your bag is full. Make room first.') : '');
    else {
      const places = e.kind === 'item' ? this.places(e) : [];
      const wear = places.length > 1 ? `<div class="pair">${places.map((p, i) => btn(`data-act="equip" data-to="${p}"`, `${i ? 'Right' : 'Left'} ring`, 'small')).join('')}</div>` : e.kind === 'item' ? btn('data-act="equip"', 'Equip', 'primary') : e.kind === 'potion' ? btn('data-act="use"', 'Drink', 'primary') : '';
      acts = `${places.length > 1 ? why('Which ring should it replace?') : ''}${wear}${btn('data-act="drop"', countOf(e) > 1 ? `Drop all ${countOf(e)}` : 'Drop', 'small')}`;
    }
    const others = s.from === 'gear' && s.slot === 'weapon' ? this.weaponsHtml() : '';
    return `${back}${read(`<span class="art" style="--rc:${colorOf(e)}">${iconOf(e)}${many(e)}</span><h3>${esc(nameOf(e))}</h3>${leafLine}${this.about(e, s)}${others}`)}${acts}`;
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
