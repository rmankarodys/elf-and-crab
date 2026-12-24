import { menuIcon } from './menuIcons';
import { HEROES, type HeroClass } from '../game/heroes';
import type { StockEntry } from '../game/inventory';
import { ELEMENT_COLOR, HERO_MAGIC, MAX_SPELL_LEVEL, SCHOOLS, SPELLBOOK, SPELL_KEYS, raisePrice, topLevel, type Element, type School, type SpellKey } from '../game/spells';
import { lettersHtml } from './castbar';

/** What the panel shows (the hero's browser fills it from the run's Spellbook). */
export interface SpellView {
  hero: HeroClass;
  known: { key: SpellKey; level: number; active: boolean }[];
  limit: number;
  /** An open book's spells to pick from. */
  offer: SpellKey[] | null;
  level: (k: SpellKey) => number;
  /** Before the god of magic's statue: active spells can be changed… */
  here: boolean;
  /** …and these learned for gold. */
  gifts: StockEntry[] | null;
  gold: number;
}

/** The wheel, clockwise from the top: each school's part has room for this many spells. */
const WHEEL: School[] = ['fire', 'water', 'air', 'lightning', 'earth', 'light'];
const PLACES = 3;
const SCHOOL_ELEMENT: Record<School, Element> = { fire: 'fire', water: 'ice', air: 'air', lightning: 'electric', earth: 'earth', light: 'light' };
const css = (s: School) => `#${ELEMENT_COLOR[SCHOOL_ELEMENT[s]].toString(16).padStart(6, '0')}`;
const colorOf = (k: SpellKey) => css(SPELLBOOK[k].school);

/** Where place `i` of the wheel is, `r` % out from its middle. */
const at = (i: number, r: number): [number, number] => {
  const a = ((i + 0.5) / (WHEEL.length * PLACES)) * Math.PI * 2 - Math.PI / 2;
  return [50 + Math.cos(a) * r, 50 + Math.sin(a) * r];
};
const PLACED = WHEEL.flatMap((s) => {
  const spells = SPELL_KEYS.filter((k) => SPELLBOOK[k].school === s).sort((a, b) => SPELLBOOK[a].letters.length - SPELLBOOK[b].letters.length);
  return Array.from({ length: PLACES }, (_, i): SpellKey | null => spells[i] ?? null);
});

/**
 * The hero's spells (R, its button over the brain, or before the god of magic): a wheel of all there are, the
 * active ones lit; before the statue a click lights or puts out, and scrolls are bought where their
 * spell stands. And a book's three to pick from.
 */
export class SpellPanel {
  onPick?: (k: SpellKey) => void;
  onToggle?: (k: SpellKey) => void;
  /** No room: `k` takes the place of active spell `out`. */
  onSwap?: (out: SpellKey, k: SpellKey) => void;
  /** Gold for gift `i`. */
  onOffer?: (i: number) => void;
  /** Gold to raise a known spell. */
  onRaise?: (k: SpellKey) => void;
  onClose?: () => void;
  private readonly el: HTMLElement;
  private view: SpellView | null = null;
  private key = '';
  /** Whose details show. */
  private sel: SpellKey = 'fireEnchant';
  /** Waiting for the active spell it should replace. */
  private arm: SpellKey | null = null;

  constructor(root: HTMLElement) {
    root.insertAdjacentHTML('beforeend', '<div class="tree-panel spell-panel" hidden></div>');
    this.el = root.querySelector<HTMLElement>('.spell-panel')!;
    // Clicks inside stay inside (they mustn't shoot or unpause).
    for (const type of ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend', 'mousedown'] as const)
      this.el.addEventListener(type, (e) => e.stopPropagation(), { passive: type.startsWith('touch') });
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!b || b.disabled) return;
      const d = b.dataset;
      if ('spellsClose' in d) {
        this.close();
        this.onClose?.();
      } else if (d.pick) this.onPick?.(d.pick as SpellKey);
      else if (d.gift) this.onOffer?.(Number(d.gift));
      else if (d.raise) this.onRaise?.(d.raise as SpellKey);
      else if (d.spell) this.choose(d.spell as SpellKey);
      else if ('use' in d) this.choose(this.sel);
    });
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  open(view: SpellView): void {
    this.view = view;
    this.arm = null;
    this.sel = view.known.find((k) => k.active)?.key ?? view.known[0]?.key ?? this.sel;
    this.el.hidden = false;
    this.render(true);
  }

  close(): void {
    this.el.hidden = true;
  }

  update(view: SpellView): void {
    // Something new was learned: show it.
    const news = view.known.find((k) => k.level !== this.view?.known.find((o) => o.key === k.key)?.level);
    if (news) this.sel = news.key;
    this.view = view;
    if (this.isOpen) this.render(false);
  }

  private isActive(k: SpellKey): boolean {
    return !!this.view!.known.find((s) => s.key === k)?.active;
  }

  private get active(): number {
    return this.view!.known.filter((s) => s.active).length;
  }

  /** A click on a spell: its details, and before the statue it's lit, put out or swapped in. */
  private choose(k: SpellKey): void {
    const v = this.view!;
    const armed = this.arm;
    this.arm = null;
    this.sel = k;
    if (v.here && v.level(k) && k !== armed) {
      if (this.isActive(k)) {
        if (armed) {
          this.sel = armed;
          this.onSwap?.(k, armed);
        } else this.onToggle?.(k);
      } else if (this.active < v.limit) this.onToggle?.(k);
      else this.arm = k;
    }
    this.render(false);
  }

  private render(force: boolean): void {
    const v = this.view!;
    const key = JSON.stringify([v.hero, v.known, v.offer, v.here, v.gifts, v.gold, this.sel, this.arm]);
    if (!force && key === this.key) return;
    this.key = key;
    const hero = HEROES[v.hero];
    const mine = HERO_MAGIC[v.hero].schools;
    const names = mine.map((s) => `${SCHOOLS[s].icon} ${SCHOOLS[s].name}`);
    const special = `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
    const head = `<div class="tree-head">
        <h2>${v.offer ? '📖 Pick a spell' : v.here ? '🔮 The god of magic' : `${menuIcon('magic')} Magic`}</h2>
        <span class="tree-who">${hero.icon} ${hero.name}, specialises in ${special}</span>
        <span class="tree-points">🪙 ${v.gold}</span>
        <button type="button" class="bag-close" data-spells-close title="Close (R / Esc)">✕</button>
      </div>`;
    if (v.offer) {
      this.el.innerHTML = `${head}<div class="spell-offer">${v.offer.map((k) => this.details(k, `<button type="button" class="spell-act go" data-pick="${k}">${v.level(k) ? `Raise to level ${v.level(k) + 1}` : 'Learn'}</button>`)).join('')}</div>`;
      return;
    }
    const how = this.arm
      ? `No room for ${SPELLBOOK[this.arm].name}: click the lit spell it should replace.`
      : v.here
        ? 'Click a spell to light it up, click again to put it out. Lit spells are the ones you can cast. Gold raises a spell you know.'
        : 'Lit spells are the ones you can cast. Change them at the god of magic’s statue, near each exit.';
    const book = v.gifts?.findIndex((g) => g.what.kind === 'book') ?? -1;
    const bookBtn = book >= 0 ? `<button type="button" class="spell-book" data-gift="${book}" ${v.gifts![book].sold || v.gold < v.gifts![book].price ? 'disabled' : ''}><span>📖 Spell book: pick one of three</span><span class="price">${v.gifts![book].sold ? 'given' : `${v.gifts![book].price} gold`}</span></button>` : '';
    this.el.innerHTML = `${head}<p class="spell-how${this.arm ? ' ask' : ''}">${how}</p><div class="spell-cols">${this.wheel(mine)}<div>${this.details(this.sel, this.actions(this.sel))}${bookBtn}</div></div>`;
  }

  private wheel(mine: readonly School[]): string {
    const v = this.view!;
    const point = (a: number, r: number) => `${(50 + Math.cos(a) * r).toFixed(2)} ${(50 + Math.sin(a) * r).toFixed(2)}`;
    const part = (Math.PI * 2) / WHEEL.length;
    const schools = WHEEL.map((s, i) => {
      const [a, b] = [i * part - Math.PI / 2 + 0.03, (i + 1) * part - Math.PI / 2 - 0.03];
      const own = mine.includes(s);
      // (The name goes between two places, clear of the beams.)
      const [x, y] = at(i * PLACES + 1.5, 25);
      return `<path d="M${point(a, 41)}A41 41 0 0 1 ${point(b, 41)}" fill="none" stroke="${css(s)}" stroke-width="17.5" opacity="${own ? 0.2 : 0.06}"/><text x="${x}" y="${y + 1}" fill="${css(s)}" opacity="${own ? 1 : 0.55}" font-size="3" font-weight="800" text-anchor="middle">${own ? '★ ' : ''}${SCHOOLS[s].name}</text>`;
    }).join('');
    const beams = PLACED.map((k, i) => {
      if (!k || !this.isActive(k)) return '';
      const [x, y] = at(i, 34);
      return `<line x1="50" y1="50" x2="${x}" y2="${y}" stroke="${colorOf(k)}" stroke-width="1.1"/>`;
    }).join('');
    const spells = PLACED.map((k, i) => {
      const [x, y] = at(i, 41);
      const place = `left:${x}%;top:${y}%`;
      if (!k) return `<span class="wheel-later" style="${place}" title="A spell still to come"></span>`;
      const d = SPELLBOOK[k];
      const on = this.isActive(k);
      const gift = this.gift(k);
      const cls = `${v.level(k) ? '' : ' no'}${on ? ' on' : ''}${this.sel === k ? ' sel' : ''}${this.arm === k ? ' arm' : ''}${this.arm && on ? ' swap' : ''}`;
      return `<button type="button" class="wheel-spell${cls}" data-spell="${k}" style="--c:${colorOf(k)};${place}" aria-label="${d.name}" aria-pressed="${on}"><span class="ic">${d.icon}</span><span class="nm">${d.name}</span>${this.levels(k)}${gift ? `<span class="price">${gift.price} gold</span>` : ''}</button>`;
    }).join('');
    return `<div class="wheel"><svg viewBox="0 0 100 100" aria-hidden="true">${schools}${beams}</svg><div class="wheel-god"><b>${this.active} of ${v.limit}</b></div>${spells}</div>`;
  }

  /** The scroll of `k` still to be had here. */
  private gift(k: SpellKey): StockEntry | null {
    return this.view!.gifts?.find((g) => !g.sold && g.what.kind === 'scroll' && g.what.spell === k) ?? null;
  }

  private levels(k: SpellKey): string {
    const l = this.view!.level(k);
    return `<span class="lv">${Array.from({ length: topLevel(this.view!.hero, k) }, (_, i) => `<i class="${i < l ? 'f' : ''}"></i>`).join('')}</span>`;
  }

  /** What can be done with `k` here. */
  private actions(k: SpellKey): string {
    const v = this.view!;
    const l = v.level(k);
    const use = v.here && l ? `<button type="button" class="spell-act${this.isActive(k) || this.arm === k ? '' : ' go'}" data-use>${this.arm === k ? 'Cancel' : this.isActive(k) ? 'Put out' : this.active < v.limit ? 'Light up' : 'Swap in'}</button>` : '';
    const g = this.gift(k);
    const buy = g ? `<button type="button" class="spell-act go" data-gift="${v.gifts!.indexOf(g)}" ${v.gold < g.price ? 'disabled' : ''}>Learn for ${g.price} gold</button>` : '';
    // A spell the hero knows can always be raised here, for gold.
    const price = v.here && l && l < topLevel(v.hero, k) ? raisePrice(k, l) : 0;
    const raise = price ? `<button type="button" class="spell-act go" data-raise="${k}" ${v.gold < price ? 'disabled' : ''}>Raise to level ${l + 1} for ${price} gold</button>${v.gold < price ? `<p class="only">You have ${v.gold} gold.</p>` : ''}` : '';
    return use + raise + buy + (l || g ? '' : '<p class="only">Not learned yet: scrolls and books teach it. Monsters and chests drop them, and the god of magic gives them for gold.</p>');
  }

  private details(k: SpellKey, actions: string): string {
    const v = this.view!;
    const d = SPELLBOOK[k];
    const l = v.level(k);
    const top = topLevel(v.hero, k);
    const lines = Array.from({ length: top }, (_, i) => `<li class="${i + 1 === l ? 'have' : ''}">${top > 1 ? `Level ${i + 1}: ` : ''}${d.describe(i + 1)}</li>`).join('');
    return `<aside class="spell-info" style="--c:${colorOf(k)}">
        <h3>${d.icon} ${d.name}</h3>${lettersHtml(d.letters)}
        <p>${d.description}${d.mana && !d.manaGrows ? ` ${d.mana} mana.` : ''}</p>
        <ul>${lines}</ul>
        ${top < MAX_SPELL_LEVEL ? `<p class="only">${SCHOOLS[d.school].name} isn’t the ${HEROES[v.hero].name}’s speciality: it stays at level 1.</p>` : ''}
        ${actions}
      </aside>`;
  }
}
