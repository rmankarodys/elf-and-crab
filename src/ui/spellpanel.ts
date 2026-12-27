import { pics, GOLD } from './icon';
import { menuIcon } from './menuIcons';
import { HEROES, type HeroClass } from '../game/heroes';
import { canCarry, type StockEntry } from '../game/inventory';
import { RARITY_INFO, type Item } from '../game/items';
import { iconOf, runesHtml } from './inventory';
import { ELEMENT_COLOR, HERO_MAGIC, MAX_SPELL_LEVEL, SCHOOLS, SPELLBOOK, SPELL_KEYS, chargeTime, raisePrice, topLevel, type Element, type School, type SpellKey } from '../game/spells';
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
  /** What can carry spells, worn and in the bag. */
  artifacts: { item: Item; worn: boolean }[];
  /** The spells in what's worn, and the places the lit ones leave for them. */
  worn: { key: SpellKey; level: number; awake: boolean; active: boolean }[];
  artifactRoom: number;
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
  /** Copies spell `k` onto item `id`, for good. */
  onInscribe?: (id: number, k: SpellKey) => void;
  /** Wakes an artifact's spell, or puts it to sleep. */
  onWake?: (k: SpellKey) => void;
  onClose?: () => void;
  private readonly el: HTMLElement;
  private view: SpellView | null = null;
  private key = '';
  /** Whose details show. */
  private sel: SpellKey = 'fireEnchant';
  /** Waiting for the active spell it should replace. */
  private arm: SpellKey | null = null;
  /** The spell being copied onto an artifact, and which one is picked for it. */
  private copying: SpellKey | null = null;
  private onto: number | null = null;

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
      else if (d.wake) this.onWake?.(d.wake as SpellKey);
      else if ('copy' in d) this.copy(this.sel);
      else if ('fill' in d) this.fill();
      else if (d.copyspell) {
        this.copying = this.sel = d.copyspell as SpellKey;
        if (!this.carriers(this.copying).some((a) => a.item.id === this.onto)) this.onto = null;
        this.render(false);
      }
      else if (d.onto) {
        this.onto = Number(d.onto);
        this.render(false);
      } else if ('uncopy' in d) this.copy(null);
      else if ('inscribe' in d && this.copying && this.onto !== null) {
        const [id, k] = [this.onto, this.copying];
        this.copying = this.onto = null;
        this.onInscribe?.(id, k);
        this.render(false);
      } else if (d.raise) this.onRaise?.(d.raise as SpellKey);
      else if (d.spell) this.look(d.spell as SpellKey);
      else if (d.out) this.onToggle?.(d.out as SpellKey);
      else if ('use' in d) this.choose(this.sel);
    });
    // A double click lights a spell or puts it out straight away.
    this.el.addEventListener('dblclick', (e) => {
      const k = (e.target as HTMLElement).closest<HTMLElement>('.wheel-spell')?.dataset.spell as SpellKey | undefined;
      if (k && !this.arm) this.choose(k);
    });
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  open(view: SpellView): void {
    this.view = view;
    this.arm = this.copying = null;
    this.onto = null;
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

  private copy(k: SpellKey | null): void {
    this.copying = k;
    this.onto = null;
    this.render(false);
  }

  /** Opens the choice of a spell and the thing to hold it (starting with the spell that's picked, if anything can take it). */
  private fill(): void {
    const k = [this.sel, ...this.view!.known.map((s) => s.key)].find((q) => this.view!.level(q) && this.carriers(q).length);
    if (k) this.copy((this.sel = k));
  }

  /** The way to put spells into things: always here, and what's missing when it can't be done. */
  private artifactsHtml(): string {
    const v = this.view!;
    const room = v.artifacts.filter((a) => v.known.some((s) => canCarry(a.item, s.key)));
    const title = '<b>◇ Put a spell into an artifact</b>';
    if (!v.here) return `<div class="worn-spells fill">${title} <small>Go to the god of magic’s statue in a camp between levels, and open this there. Weapons, rings, gloves and other gear can each hold a spell; one key then casts it, no letters.</small></div>`;
    if (!v.known.length) return `<div class="worn-spells fill">${title} <small>Learn a spell first.</small></div>`;
    if (!room.length) return `<div class="worn-spells fill">${title} <small>Nothing you have has room for one. Find or buy some gear.</small></div>`;
    return `<div class="worn-spells fill">${title} <small>One key then casts it, no letters. ${room.length} of your things ${room.length > 1 ? 'have' : 'has'} room.</small><div><button type="button" class="spell-act go" data-fill>Choose a spell and a thing</button></div></div>`;
  }

  /** What could still take spell `k`. */
  private carriers(k: SpellKey): { item: Item; worn: boolean }[] {
    return this.view!.artifacts.filter((a) => canCarry(a.item, k));
  }

  private isActive(k: SpellKey): boolean {
    return !!this.view!.known.find((s) => s.key === k)?.active;
  }

  private get active(): number {
    return this.view!.known.filter((s) => s.active).length;
  }

  /** A click on a spell shows it; while one waits for a place, a click on a lit one gives it that place. */
  private look(k: SpellKey): void {
    if (this.arm && this.isActive(k)) {
      this.choose(k);
      return;
    }
    this.arm = null;
    this.sel = k;
    this.render(false);
  }

  /** The spells ready to cast, with their letters, and the room left. */
  private readyHtml(): string {
    const v = this.view!;
    const lit = v.known.filter((s) => s.active);
    const awake = v.worn.filter((s) => s.awake && !s.active);
    const slot = (k: SpellKey, how: string, out: boolean) => `<div class="ready${this.sel === k ? ' sel' : ''}${this.arm && out ? ' swap' : ''}" style="--c:${colorOf(k)}"><button type="button" data-spell="${k}"><span class="ic">${pics(SPELLBOOK[k].icon)}</span><span><b>${SPELLBOOK[k].name}</b>${how}</span></button>${out && v.here && !this.arm ? `<button type="button" class="out" data-out="${k}" title="Put it away" aria-label="Put away ${SPELLBOOK[k].name}">✕</button>` : ''}</div>`;
    const free = Math.max(0, v.limit - lit.length - awake.length);
    return `<div class="readies"><b class="readies-name">Ready to cast <small>${lit.length + awake.length} of ${v.limit}</small></b>${lit.map((s) => slot(s.key, lettersHtml(SPELLBOOK[s.key].letters), true)).join('')}${awake.map((s) => slot(s.key, '<small>from an artifact</small>', false)).join('')}${'<div class="ready free">Free place</div>'.repeat(free)}</div>`;
  }

  /** Before the statue: lights a spell, puts it out, or swaps it in. */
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
    const key = JSON.stringify([v.hero, v.known, v.offer, v.here, v.gifts, v.gold, this.sel, this.arm, this.copying, this.onto, v.worn, v.artifacts.map((a) => [a.item.id, a.worn, a.item.spells])]);
    if (!force && key === this.key) return;
    this.key = key;
    const hero = HEROES[v.hero];
    const mine = HERO_MAGIC[v.hero].schools;
    const names = mine.map((s) => `${pics(SCHOOLS[s].icon)} ${SCHOOLS[s].name}`);
    const special = `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
    const head = `<div class="tree-head">
        <h2>${v.offer ? '📖 Pick a spell' : v.here ? '🔮 The god of magic' : `${menuIcon('magic')} Magic`}</h2>
        <span class="tree-who">${pics(hero.icon)} ${hero.name}, specialises in ${special}</span>
        <span class="tree-points">${GOLD} ${v.gold}</span>
        <button type="button" class="bag-close" data-spells-close title="Close (R / Esc)">✕</button>
      </div>`;
    if (v.offer) {
      this.el.innerHTML = `${head}<div class="spell-offer">${v.offer.map((k) => this.details(k, `<button type="button" class="spell-act go" data-pick="${k}">${v.level(k) ? `Raise to level ${v.level(k) + 1}` : 'Learn'}</button>`)).join('')}</div>`;
      return;
    }
    if (this.copying && v.here) {
      this.el.innerHTML = head + this.copyHtml(this.copying);
      return;
    }
    const how = this.arm
      ? `No room for ${SPELLBOOK[this.arm].name}: click the ready spell it should replace.`
      : v.here
        ? 'Click a spell to read about it. Double-click makes it ready, or puts it away.'
        : 'Click a spell to read about it. Change which are ready at the god of magic’s statue, in the camps between levels.';
    const book = v.gifts?.findIndex((g) => g.what.kind === 'book') ?? -1;
    const bookBtn = book >= 0 ? `<button type="button" class="spell-book" data-gift="${book}" ${v.gifts![book].sold || v.gold < v.gifts![book].price ? 'disabled' : ''}><span>📖 Spell book: pick one of three</span><span class="price">${v.gifts![book].sold ? 'given' : `${v.gifts![book].price} gold`}</span></button>` : '';
    this.el.innerHTML = `${head}<p class="spell-how${this.arm ? ' ask' : ''}">${how}</p>${this.readyHtml()}<div class="spell-cols">${this.wheel(mine)}<div>${this.details(this.sel, this.actions(this.sel))}${bookBtn}${this.wornHtml()}${this.artifactsHtml()}</div></div>`;
  }

  /** Which artifact should carry `k`? Picked, it's asked once more: it can't be undone. */
  private copyHtml(k: SpellKey): string {
    const v = this.view!;
    const d = SPELLBOOK[k];
    const to = this.carriers(k);
    const picked = to.find((a) => a.item.id === this.onto);
    const cells = to
      .map(({ item, worn }) => `<button type="button" class="carrier${item.id === this.onto ? ' on' : ''}" data-onto="${item.id}" style="--rc:${RARITY_INFO[item.rarity].color}"><span class="cr-icon">${iconOf(item)}${runesHtml(item)}</span><span>${item.name}<small>${worn ? 'worn' : 'in the bag'}</small></span></button>`)
      .join('');
    const ask = picked
      ? `<p>Put <b>${pics(d.icon)} ${d.name}</b>, level ${v.level(k)}, into <b>${picked.item.name}</b>? It stays there for good: it can’t be changed or taken out.</p><button type="button" class="spell-act go" data-inscribe>Put it in</button>`
      : `<p>Which one should carry <b>${pics(d.icon)} ${d.name}</b>, level ${v.level(k)}? Wear it, and one key casts the spell, with no letters. You keep the spell too.</p>`;
    const spells = v.known.filter((s) => this.carriers(s.key).length).map((s) => `<button type="button" class="worn-spell${s.key === k ? ' on' : ''}" data-copyspell="${s.key}" style="--c:${colorOf(s.key)}">${pics(SPELLBOOK[s.key].icon)} ${SPELLBOOK[s.key].name} <small>${s.level}</small></button>`).join('');
    return `<div class="worn-spells"><b>1. The spell</b><div>${spells}</div></div><p class="spell-how"><b>2. The thing that holds it</b></p><div class="carriers">${cells}</div><div class="copy-ask" style="--c:${colorOf(k)}">${ask}<button type="button" class="spell-act" data-uncopy>Back</button></div>`;
  }

  /** The spells in what's worn: awake ones can be cast; a click wakes one or puts it to sleep. */
  private wornHtml(): string {
    const v = this.view!;
    if (!v.worn.length) return '';
    const chips = v.worn
      .map(({ key: k, level, awake, active }) => `<button type="button" class="worn-spell${awake || active ? ' on' : ''}" data-wake="${k}" style="--c:${colorOf(k)}" ${active ? 'disabled' : ''} title="${active ? 'Among your lit spells already' : awake ? 'Awake: click to put it to sleep' : 'Asleep: click to wake it'}">${pics(SPELLBOOK[k].icon)} ${SPELLBOOK[k].name} <small>${active ? 'lit' : level}</small></button>`)
      .join('');
    return `<div class="worn-spells"><b>In your artifacts</b> <small>${v.worn.filter((s) => s.awake).length} awake, room for ${v.artifactRoom} · one key casts them, no letters</small><div>${chips}</div></div>`;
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
      return `<button type="button" class="wheel-spell${cls}" data-spell="${k}" style="--c:${colorOf(k)};${place}" aria-label="${d.name}" aria-pressed="${on}"><span class="ic">${pics(d.icon)}</span><span class="nm">${d.name}</span>${this.levels(k)}${v.level(k) ? `<span class="kl">${d.letters}</span>` : ''}${gift ? `<span class="price">${gift.price} gold</span>` : ''}</button>`;
    }).join('');
    return `<div class="wheel"><svg viewBox="0 0 100 100" aria-hidden="true">${schools}${beams}</svg><div class="wheel-god"><b>${this.active + v.worn.filter((s) => s.awake).length} of ${v.limit}</b></div>${spells}</div>`;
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
    const use = v.here && l ? `<button type="button" class="spell-act${this.isActive(k) || this.arm === k ? '' : ' go'}" data-use>${this.arm === k ? 'Cancel' : this.isActive(k) ? 'Put away' : this.active < v.limit ? 'Make ready' : 'Swap in'}</button>` : '';
    const g = this.gift(k);
    const buy = g ? `<button type="button" class="spell-act go" data-gift="${v.gifts!.indexOf(g)}" ${v.gold < g.price ? 'disabled' : ''}>Learn for ${g.price} gold</button>` : '';
    // A spell the hero knows can always be raised here, for gold.
    const price = v.here && l && l < topLevel(v.hero, k) ? raisePrice(k, l) : 0;
    const raise = price ? `<button type="button" class="spell-act go" data-raise="${k}" ${v.gold < price ? 'disabled' : ''}>Raise to level ${l + 1} for ${price} gold</button>${v.gold < price ? `<p class="only">You have ${v.gold} gold.</p>` : ''}` : '';
    const copy = v.here && l ? `<button type="button" class="spell-act" data-copy ${this.carriers(k).length ? '' : 'disabled'}>${this.carriers(k).length ? 'Put into an artifact' : 'No artifact with room for it'}</button>` : '';
    return use + raise + buy + copy + (l || g ? '' : '<p class="only">Not learned yet: scrolls and books teach it. Monsters and chests drop them, and the god of magic gives them for gold.</p>');
  }

  private details(k: SpellKey, actions: string): string {
    const v = this.view!;
    const d = SPELLBOOK[k];
    const l = v.level(k);
    const top = topLevel(v.hero, k);
    const says = (n: number) => `${d.describe(n)}${chargeTime(k, n) ? ` · charges ${chargeTime(k, n)} s` : ''}`;
    const lines = `<li class="${l ? 'have' : ''}"><b>${l ? `Now, level ${l}` : 'Level 1'}</b>${says(l || 1)}</li>${l && l < top ? `<li><b>Next, level ${l + 1}</b>${says(l + 1)}</li>` : ''}${top > (l || 1) + (l ? 1 : 0) ? `<li><b>In the end, level ${top}</b>${says(top)}</li>` : ''}`;
    return `<aside class="spell-info" style="--c:${colorOf(k)}">
        <h3>${pics(d.icon)} ${d.name}</h3>${lettersHtml(d.letters)}
        <p>${d.description}${d.mana && !d.manaGrows ? ` ${d.mana} mana.` : ''}</p>
        <ul>${lines}</ul>
        ${top < MAX_SPELL_LEVEL ? `<p class="only">${SCHOOLS[d.school].name} isn’t the ${HEROES[v.hero].name}’s speciality: it stays at level 1.</p>` : ''}
        ${actions}
      </aside>`;
  }
}
