import { menuIcon } from './menuIcons';
import { HEROES, PREFERRED_BONUS, WEAPON_ATTACKS, type HeroClass } from '../game/heroes';
import { HERO_SLOTS, POTIONS, artKey, kindInfo, RARITY_INFO, SLOT_INFO, SPELL_ROOM, STAT_INFO, fits, itemScore, sellPrice, statLines, type BagEntry, type GearSlot, type Item, type StatKey, type PotionKind } from '../game/items';
import { isMagic, type InvOp, type InvState, type Magic, type StockEntry } from '../game/inventory';
import { ELEMENT_COLOR, SPELLBOOK, chargeTime, manaCost, isEnchant, type Inscribed, type SpellKey } from '../game/spells';
import { lettersHtml } from './castbar';

type Selection = { from: 'bag'; i: number } | { from: 'gear'; slot: GearSlot } | { from: 'shop'; i: number } | null;
type Thing = BagEntry | Magic;

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
/** How far (px) a press has to move before it's a drag rather than a tap. */
const DRAG_START = 6;
/** Two clicks / taps on the same thing within this long (ms) are a double-click. */
const DOUBLE_TAP_MS = 350;

const BASE = import.meta.env.BASE_URL;
/** Gear kinds shown with a basic placeholder picture until they get painted art. */
const PLACEHOLDER = new Set(['offhand', 'collar', 'charm', 'onehand', 'twohand', 'staff']);

/** A round flask: red for health, blue for mana. */
function flask(potion: PotionKind): string {
  const [deep, bright] = potion === 'health' ? ['#b30d20', '#ff3344'] : ['#1238c0', '#3a86ff'];
  return `<svg class="item-art" viewBox="0 0 64 64" aria-hidden="true"><g stroke="#1a1018" stroke-width="3" stroke-linejoin="round"><path d="M26,14 V25 C16,29 11,36 11,43 C11,54 20,60 32,60 C44,60 53,54 53,43 C53,36 48,29 38,25 V14 Z" fill="#cfe2ee"/><path d="M13,38 C20,34 26,41 33,38 C40,35 46,37 51,38 C55,51 45,60 32,60 C19,60 9,51 13,38 Z" fill="${deep}"/><rect x="24" y="4" width="16" height="11" rx="3" fill="#a06a3c"/><rect x="22" y="14" width="20" height="5" rx="2.5" fill="#f2b83c"/></g><path d="M17,43 C23,39 28,45 34,42 C31,50 24,54 18,50 C16,48 16,45 17,43 Z" fill="${bright}"/><circle cx="40" cy="49" r="3" fill="${bright}"/><path d="M20,33 C18,35 16,38 16,40" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg>`;
}

/** An item's icon: its painted picture where it has one (bows, armor), otherwise an emoji. */
export function iconOf(e: Thing): string {
  if (e.kind === 'book') return '📖';
  if (e.kind === 'scroll') return '📜';
  if (e.kind === 'potion') return flask(e.potion);
  const key = artKey(e);
  if (e.art) return `<img class="item-art" src="${BASE}art/items/${key}-${e.art}.webp" alt="" draggable="false" />`;
  // Kinds still waiting for their art: a plain placeholder picture.
  if (PLACEHOLDER.has(key)) return `<img class="item-art" src="${BASE}art/items/${key}-0.svg" alt="" draggable="false" />`;
  return kindInfo(e).icon;
}

const spellColor = (k: SpellKey) => `#${ELEMENT_COLOR[SPELLBOOK[k].element].toString(16).padStart(6, '0')}`;

/** The slots for spells along the top of a thing's picture: filled ones show their spell. */
export function runesHtml(e: Thing): string {
  if (e.kind !== 'item' || !SPELL_ROOM[e.slot]) return '';
  const has = e.spells ?? [];
  return `<span class="runes">${Array.from({ length: SPELL_ROOM[e.slot] }, (_, i) => (has[i] ? `<i class="rune" data-rune="${i}" style="--c:${spellColor(has[i].k)}">${SPELLBOOK[has[i].k].icon}</i>` : '<i class="rune empty"></i>')).join('')}</span>`;
}

/** A spell in an artifact, in a few lines. */
function inscribedHtml({ k, l }: Inscribed, full: boolean): string {
  const d = SPELLBOOK[k];
  const charge = chargeTime(k, l);
  const mana = isEnchant(k) ? '' : ` · ${manaCost(k, l)} mana`;
  return `<div class="bd-spell" style="--c:${spellColor(k)}"><b>${d.icon} ${d.name}</b><small>one key, no letters · level ${l}${mana}${charge ? ` · charges ${charge} s` : ''}</small><p>${d.describe(l)}</p>${full ? `<p>${d.description}</p>` : ''}</div>`;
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
  private readonly el: HTMLElement;
  private readonly role: 'hero' | 'familiar';
  private state: InvState | null = null;
  private shop: StockEntry[] | null = null;
  private sel: Selection = null;
  /** Who wears it all (their own kind of weapon is marked). */
  hero: HeroClass | null = null;
  private statsLine = '';
  /** A word from the merchant (quests: docs/quests.md), shown over the wares. */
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
    root.insertAdjacentHTML('beforeend', `<div class="bag-panel ${role}" hidden></div>`);
    this.el = root.querySelector<HTMLElement>(`.bag-panel.${role}`)!;
    // Taps and clicks inside the panel stay in the panel (they mustn't shoot, steer or unpause).
    for (const type of ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend', 'mousedown'] as const)
      this.el.addEventListener(type, (e) => e.stopPropagation(), { passive: type.startsWith('touch') });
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
    this.tip.className = 'bag-tip';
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
    return !this.el.hidden;
  }

  open(): void {
    this.el.hidden = false;
    this.key = '';
    this.render();
  }

  close(): void {
    if (this.el.hidden) return;
    this.endDrag();
    this.el.hidden = true;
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
    else this.onAction?.({ op: 'buy', i: src.i });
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
    if (!src || !thing) {
      this.tip.hidden = true;
      return;
    }
    // Over one of its spells: that spell's card.
    const rune = (e.target as HTMLElement).closest<HTMLElement>('[data-rune]');
    const spell = rune && thing.kind === 'item' ? thing.spells?.[Number(rune.dataset.rune)] : undefined;
    const key = `${JSON.stringify(src)}${this.state?.v ?? 0}${spell ? spell.k : ''}`;
    if (this.tip.dataset.key !== key) {
      this.tip.dataset.key = key;
      this.tip.innerHTML = spell ? inscribedHtml(spell, true) : this.cardHtml(thing, src, true);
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
      const act = btn.dataset.act!;
      if (act === 'close') {
        this.close();
        this.onClose?.();
        return;
      }
      if (act === 'continue') {
        this.onContinue?.();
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
      else if (s?.from === 'bag' && (act === 'equip' || act === 'use' || act === 'drop' || act === 'sell')) this.onAction?.({ op: act, i: s.i });
      else if (act === 'buy' && s?.from === 'shop') this.onAction?.({ op: 'buy', i: s.i });
      if (act !== 'buy') this.sel = null;
      this.key = '';
      this.render();
      return;
    }
    const cell = t.closest<HTMLElement>('[data-bag],[data-gear],[data-shop]');
    if (!cell) return;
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
      this.el.innerHTML = '<div class="bag-wait">…</div>';
      return;
    }
    const key = JSON.stringify([st.v, st.g, this.hero, this.sel, this.shop?.map((s) => s.sold), this.statsLine]);
    if (key === this.key) return;
    this.key = key;
    if (this.sel && this.sel.from !== 'gear' && !this.thingAt(this.sel)) this.sel = null;
    const gearCell = (slot: GearSlot) => {
      const it = st.gear[slot];
      const on = this.sel?.from === 'gear' && this.sel.slot === slot;
      return `<button type="button" class="doll-slot${it ? ' full' : ''}${on ? ' on' : ''}" data-gear="${slot}" style="grid-area:${slot};${it ? `--rc:${colorOf(it)}` : ''}" title="${esc(it ? it.name : SLOT_INFO[slot].label)}">
        <span class="ds-icon">${it ? iconOf(it) : SLOT_INFO[slot].icon}</span>${it ? '' : `<span class="ds-label">${SLOT_INFO[slot].label}</span>`}${it ? runesHtml(it) : ''}</button>`;
    };
    // A place on the body picked: what could go there stands out.
    const place = this.sel?.from === 'gear' ? this.sel.slot : null;
    const bag = st.bag
      .map((e, i) => {
        const on = this.sel?.from === 'bag' && this.sel.i === i;
        const fresh = e && !this.seen.has(e.id) ? ' new' : '';
        const better = e?.kind === 'item' && this.isUpgrade(e) ? '<span class="up-mark" title="Better than what’s worn">▲</span>' : '';
        return `<button type="button" class="bag-cell${e ? '' : ' empty'}${on ? ' on' : ''}${fresh}${place && e ? (e.kind === 'item' && fits(e.slot, place) ? ' fit' : ' unfit') : ''}" data-bag="${i}" style="${e ? `--rc:${colorOf(e)}` : ''}">${e ? iconOf(e) + runesHtml(e) : ''}${better}</button>`;
      })
      .join('');
    const shopHtml = this.shop
      ? `<section class="shop" data-sell-zone><h3>🛒 The merchant <small>drag here to sell</small></h3>${this.note ? `<p class="shop-note">${esc(this.note)}</p>` : ''}<div class="shop-list">${this.shop
          .map((s, i) => {
            const on = this.sel?.from === 'shop' && this.sel.i === i;
            const poor = st.g < s.price;
            return `<button type="button" class="shop-row${s.sold ? ' sold' : ''}${on ? ' on' : ''}${poor && !s.sold ? ' poor' : ''}" data-shop="${i}" style="--rc:${colorOf(s.what)}" ${s.sold ? 'disabled' : ''}>
              <span class="sr-icon">${iconOf(s.what)}${runesHtml(s.what)}</span><span class="sr-name">${esc(nameOf(s.what))}</span><span class="sr-price">${s.sold ? 'sold' : `🪙 ${s.price}`}</span></button>`;
          })
          .join('')}</div>
          ${this.role === 'hero' ? '<button type="button" class="shop-go" data-act="continue">Done trading</button>' : '<p class="shop-wait">The hero is trading.</p>'}</section>`
      : '';
    this.el.innerHTML = `
      <header class="bag-head"><h2>${menuIcon('bag')} ${this.shop ? 'Trade' : 'Bag'}</h2><span class="bag-gold">🪙 ${st.g}</span>
        <span class="bag-count${st.bag.every((e) => e) ? ' full' : ''}">${st.bag.filter((e) => e).length}/${st.bag.length}</span>
        <button type="button" class="bag-sort" data-act="sort" title="Sort the bag">⇅ Sort</button>${this.shop ? '' : '<button type="button" class="bag-close" data-act="close">✕</button>'}</header>
      <div class="bag-body">
        <section class="doll" data-buy-zone>
          <div class="doll-grid">
            <canvas class="doll-hero" aria-hidden="true"></canvas>
            ${HERO_SLOTS.filter((s) => s !== 'weapon').map(gearCell).join('')}
          </div>
          <div class="doll-fam"><span class="df-label">Familiar</span>${gearCell('collar')}${gearCell('charm')}</div>
          ${this.statsLine ? `<p class="bag-stats">${this.statsLine}</p>` : ''}
        </section>
        <section class="bag-side">
          ${this.weaponsHtml()}
          <h3>Bag</h3>
          <div class="bag-grid" data-buy-zone>${bag}</div>
          <div class="bag-trash" data-trash>🗑 drag here to drop</div>
        </section>
        ${shopHtml}
        <div class="bag-detail">${this.detailHtml()}</div>
      </div>`;
    // (The hero's picture stays: only what's round it is new.)
    if (this.picture) this.el.querySelector('.doll-hero')!.replaceWith(this.picture);
    else this.picture = this.el.querySelector<HTMLCanvasElement>('.doll-hero');
  }

  /** Where the hero is drawn (HeroPortrait), once the bag has been open. */
  picture: HTMLCanvasElement | null = null;

  /** Every weapon at hand, the one held first, then the strongest: compared, and one click to change. */
  private weaponsHtml(): string {
    const st = this.state!;
    const own = this.hero && HEROES[this.hero].preferred;
    const held = st.gear.weapon;
    const now = held ? weaponPower(held, st.gear, this.hero) : 0;
    const row = (it: Item, i: number) => {
      const power = i < 0 ? now : weaponPower(it, st.gear, this.hero);
      const diff = Math.round(power) - Math.round(now);
      const on = i < 0 ? this.sel?.from === 'gear' && this.sel.slot === 'weapon' : this.sel?.from === 'bag' && this.sel.i === i;
      return `<div class="wpn${i < 0 ? ' held' : ''}${on ? ' on' : ''}" ${i < 0 ? 'data-gear="weapon"' : `data-bag="${i}"`} style="--rc:${colorOf(it)}"><span class="sr-icon">${iconOf(it)}${runesHtml(it)}</span>
        <span class="wpn-name"><b>${esc(it.name)}</b><small>${kindInfo(it).label}${it.weapon === own ? ` · <em>★ ${HEROES[this.hero!].name}’s own</em>` : ''}</small></span>
        <span class="wpn-power" title="Damage a second"><b>${Math.round(power)}</b>${i >= 0 && held && diff ? `<small class="${diff > 0 ? 'up' : 'down'}">${diff > 0 ? '▲' : '▼'} ${Math.abs(diff)}</small>` : '<small>a second</small>'}</span>
        ${i < 0 ? '<span class="wpn-held">In hand</span>' : `<button type="button" data-act="wield" data-i="${i}">Use</button>`}</div>`;
    };
    const spare = st.bag
      .flatMap((e, i) => (e?.kind === 'item' && e.slot === 'weapon' ? [{ e, i }] : []))
      .sort((a, b) => weaponPower(b.e, st.gear, this.hero) - weaponPower(a.e, st.gear, this.hero));
    const rows = [held ? row(held, -1) : '<div class="wpn none" data-gear="weapon">Bare hands. Pick a weapon.</div>', ...spare.map(({ e, i }) => row(e, i))];
    return `<h3>Weapons</h3><div class="wpns">${rows.join('')}</div>${spare.length ? '' : '<p class="wpn-hint">Other weapons you find are listed here.</p>'}`;
  }

  /** Would wearing `it` beat what's worn now (an empty place counts as worse)? */
  private isUpgrade(it: Item): boolean {
    const g = this.state!.gear;
    const worn = it.slot === 'ring' ? (g.ring && g.ring2 ? (itemScore(g.ring) < itemScore(g.ring2) ? g.ring : g.ring2) : null) : g[it.slot];
    return itemScore(it) > itemScore(worn) + 0.01;
  }

  /** An item's card: name, kind, what it does (against what's worn), worth. */
  private cardHtml(e: Thing, s: NonNullable<Selection>, hint: boolean): string {
    let lines: string[] = [];
    let sub = '';
    let magic = '';
    if (e.kind === 'item') {
      sub = `${RARITY_INFO[e.rarity].label} ${kindInfo(e).label.toLowerCase()}${e.slot === 'weapon' ? ' weapon' : ''}${SLOT_INFO[e.slot].familiar ? ' · for the familiar' : ''}`;
      lines = statLines(e.stats);
      const free = SPELL_ROOM[e.slot] - (e.spells?.length ?? 0);
      magic = (e.spells ?? []).map((s) => inscribedHtml(s, false)).join('') + (free ? `<p class="bd-room">◌ Room for ${free > 1 ? `${free} spells` : 'a spell'}: at the god of magic’s statue</p>` : '');
      const g = this.state!.gear;
      const worn = e.slot === 'ring' ? (g.ring && g.ring2 ? g.ring : null) : g[e.slot];
      if (s.from !== 'gear' && worn) lines.push(...compare(e, worn));
      if (s.from !== 'gear' && !worn) lines.push('▲ nothing worn there yet');
    } else if (e.kind === 'potion') {
      const p = POTIONS[e.potion];
      sub = 'Potion';
      lines = [e.potion === 'health' ? `Restores ${p.amount} health` : `Restores ${p.amount} mana`];
    } else if (e.kind === 'scroll') {
      const d = SPELLBOOK[e.spell];
      sub = `Teaches ${d.name} ${lettersHtml(d.letters)}, or raises it a level`;
      lines = [d.description, `Level 1: ${d.describe(1)}`];
    } else sub = 'Three spells to pick one from: a new one, or a level more';
    const worth =
      s.from === 'shop' ? `Price 🪙 ${this.shop![s.i].price}` : !isMagic(e) && this.shop ? `Sells for 🪙 ${sellPrice(e)}` : !isMagic(e) ? `Worth 🪙 ${e.value}` : '';
    const how =
      s.from === 'shop' ? 'Double-click or right-click to buy' : s.from === 'gear' ? 'Double-click to take off' : e.kind === 'potion' ? 'Double-click to drink' : `Double-click to equip${this.shop ? ' · Shift-click to sell' : ''}`;
    return `<div class="bd-title" style="--rc:${colorOf(e)}"><span>${iconOf(e)}</span><b>${esc(nameOf(e))}</b></div>
      <p class="bd-sub">${sub}</p>
      <ul>${lines.map((l) => `<li class="${l.startsWith('▲') ? 'up' : l.startsWith('▼') ? 'down' : ''}">${esc(l)}</li>`).join('')}</ul>${magic}
      ${worth ? `<p class="bd-worth">${worth}</p>` : ''}${hint ? `<p class="bd-how">${how}</p>` : ''}`;
  }

  private detailHtml(): string {
    const e = this.thingAt(this.sel);
    const s = this.sel;
    if (!e && s?.from === 'gear') return `<div class="bd-title" style="--rc:#c9b8a0"><b>${SLOT_INFO[s.slot].label}</b></div><p class="hint">Nothing worn here. ${this.state!.bag.some((b) => b?.kind === 'item' && fits(b.slot, s.slot)) ? 'What fits is lit up in the bag.' : 'Nothing in the bag fits.'}</p>`;
    if (!e || !s) {
      return this.role === 'hero'
        ? '<p class="hint">Click a thing to see what it does. Double-click wears it or drinks it.</p><p class="hint">Click a place on the hero to see what fits there.</p><p class="hint"><kbd>Q</kbd> <kbd>E</kbd> drink a potion while playing.</p>'
        : '<p class="hint">Tap anything to see it · double-tap to wear or drink · drag it where it goes.</p>';
    }
    const buttons: string[] = [];
    if (e.kind === 'item' && s.from === 'bag') buttons.push('<button type="button" data-act="equip">Equip</button>');
    if (e.kind === 'item' && s.from === 'gear') buttons.push('<button type="button" data-act="unequip">Take off</button>');
    if (e.kind === 'potion' && s.from === 'bag') buttons.push('<button type="button" data-act="use">Drink</button>');
    if (s.from === 'shop') {
      const entry = this.shop![s.i];
      buttons.push(`<button type="button" data-act="buy" ${this.state!.g < entry.price ? 'disabled' : ''}>Buy · 🪙 ${entry.price}</button>`);
    }
    if (s.from === 'bag') {
      if (this.shop && !isMagic(e)) buttons.push(`<button type="button" data-act="sell">Sell · 🪙 ${sellPrice(e)}</button>`);
      buttons.push('<button type="button" class="ghost" data-act="drop">Drop</button>');
    }
    return `${this.cardHtml(e, s, false)}<div class="bd-actions">${buttons.join('')}</div>`;
  }
}

/** "▲ +3% arrow damage" / "▼ −10 max health" lines: this item against the worn one. */
function compare(a: Item, worn: Item): string[] {
  const keys = new Set([...Object.keys(a.stats), ...Object.keys(worn.stats)] as StatKey[]);
  const out: string[] = [];
  for (const k of keys) {
    const d = (a.stats[k] ?? 0) - (worn.stats[k] ?? 0);
    if (Math.abs(d) < 1e-6) continue;
    out.push(d > 0 ? `▲ ${STAT_INFO[k].label(d)} vs worn` : `▼ ${STAT_INFO[k].label(-d)} less than worn`);
  }
  return out;
}
