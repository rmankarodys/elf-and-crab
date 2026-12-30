import { btn, glyph, leafLine, Sheet } from './frame';
import { pics } from './icon';
import { HEROES, type HeroClass } from '../game/heroes';
import { canCarry } from '../game/inventory';
import { RARITY_INFO, isJewel, spellLetters, type Item } from '../game/items';
import { iconOf, runesHtml } from './inventory';
import { BOOK_LETTERS, ELEMENT_COLOR, HERO_MAGIC, LETTER_COLOR, MAX_SPELL_LEVEL, SCHOOLS, SPELLBOOK, SPELL_KEYS, chargeTime, isEnchant, manaCost, topLevel, type BookLevel, type Letter, type School, type SpellKey } from '../game/spells';

/** What the panel shows (the hero's browser fills it from the run's Spellbook). */
export interface SpellView {
  hero: HeroClass;
  known: { key: SpellKey; level: number; active: boolean }[];
  limit: number;
  /** An open book's spells to pick from. */
  offer: SpellKey[] | null;
  /** That book's level. */
  book: BookLevel | null;
  level: (k: SpellKey) => number;
  /** Before the god of magic's statue: active spells can be changed. */
  here: boolean;
  /** At the jeweller's: what he asks for engraving a ring or an amulet. */
  jeweller: number | null;
  gold: number;
  /** What can carry spells, worn and in the bag. */
  artifacts: { item: Item; worn: boolean }[];
  /** The spells in what's worn, and how many of them can be awake. */
  worn: { key: SpellKey; level: number; awake: boolean; active: boolean }[];
  artifactRoom: number;
}

/** The wheel, clockwise from the top: in the order of the letters Z X C V B N. */
const WHEEL: School[] = ['fire', 'water', 'air', 'earth', 'lightning', 'light'];
const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const colorOf = (k: SpellKey) => css(ELEMENT_COLOR[SPELLBOOK[k].element]);
const ofSchool = (s: School) => SPELL_KEYS.filter((k) => SPELLBOOK[k].school === s).sort((a, b) => SPELLBOOK[a].letters.length - SPELLBOOK[b].letters.length);
/** The spells that have a painting (public/art/spells); the others show their icon on their school's colours. */
const PAINTED = new Set<SpellKey>(['gust', 'haste', 'secondChance']);
/** Where `deg` round the wheel is, `r` % out from its middle. */
const at = (deg: number, r: number): [number, number] => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [50 + r * Math.cos(a), 50 + r * Math.sin(a)];
};
const keysHtml = (k: SpellKey) => `<span class="keys">${[...SPELLBOOK[k].letters].map((l) => `<kbd style="--c:${css(LETTER_COLOR[l as Letter])}">${l}</kbd>`).join('')}</span>`;
/** Is `s` one of the hero's specialities, whose spells can be raised? */
const isOwn = (hero: HeroClass, s: School) => HERO_MAGIC[hero].schools.includes(s);
const costOf = (k: SpellKey, l: number) => (isEnchant(k) ? 'Stays on until you stop it' : `${manaCost(k, l)} mana`);

/**
 * The hero's spells (R, its button beside the gem, or before the god of magic): a wheel of all there are, with a
 * list by school in its place on small screens, and a parchment about the chosen one. Before the statue they're
 * made ready, put away and put into artifacts. And a book's three to pick from.
 */
export class SpellPanel {
  onPick?: (k: SpellKey) => void;
  onToggle?: (k: SpellKey) => void;
  /** No room: `k` takes the place of active spell `out`. */
  onSwap?: (out: SpellKey, k: SpellKey) => void;
  /** Copies spell `k` onto item `id`, for good. */
  onInscribe?: (id: number, k: SpellKey) => void;
  /** Wakes an artifact's spell, or puts it to sleep. */
  onWake?: (k: SpellKey) => void;
  onClose?: () => void;
  private readonly sheet: Sheet;
  private view: SpellView | null = null;
  private key = '';
  /** Whose details show. */
  private sel: SpellKey = 'fireEnchant';
  /** The ready spell that would make room for it. */
  private out: SpellKey | null = null;
  /** The one picked of a book's three. */
  private chosen: SpellKey | null = null;
  /** The spell being copied onto an artifact, and which one is picked for it. */
  private copying: SpellKey | null = null;
  private onto: number | null = null;

  constructor(root: HTMLElement) {
    this.sheet = new Sheet(root, 'spell-panel', () => {
      this.close();
      this.onClose?.();
    });
    const { el } = this.sheet;
    el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!b || b.disabled) return;
      const d = b.dataset;
      if (d.spell) this.look(d.spell as SpellKey);
      else if (d.school) this.look(this.known(ofSchool(d.school as School))[0]);
      else if (d.card) {
        this.chosen = d.card as SpellKey;
        this.render(false);
      } else if ('pick' in d && this.chosen) {
        const k = this.chosen;
        this.chosen = null;
        this.onPick?.(k);
      } else if (d.wake) this.onWake?.(d.wake as SpellKey);
      else if ('use' in d) this.use(this.sel);
      else if (d.out) {
        this.out = d.out as SpellKey;
        this.render(false);
      } else if ('fill' in d) this.fill();
      else if (d.copyspell) {
        this.copying = this.sel = d.copyspell as SpellKey;
        if (!this.carriers(this.copying).some((a) => a.item.id === this.onto)) this.onto = null;
        this.render(false);
      } else if (d.onto) {
        this.onto = Number(d.onto);
        this.render(false);
      } else if ('uncopy' in d) this.copy(null);
      else if ('inscribe' in d && this.copying && this.onto !== null) {
        const [id, k] = [this.onto, this.copying];
        this.copying = this.onto = null;
        this.onInscribe?.(id, k);
        this.render(false);
      }
    });
    // A double click makes a spell ready or puts it away, straight away.
    el.addEventListener('dblclick', (e) => {
      const k = (e.target as HTMLElement).closest<HTMLElement>('.node')?.dataset.spell as SpellKey | undefined;
      if (k) this.use(k);
    });
  }

  get isOpen(): boolean {
    return this.sheet.isOpen;
  }

  open(view: SpellView): void {
    this.view = view;
    this.out = this.copying = this.chosen = null;
    this.onto = null;
    this.sel = view.known.find((k) => k.active)?.key ?? view.known[0]?.key ?? this.sel;
    this.sheet.open();
    if (view.jeweller !== null && !view.offer) this.fill();
    this.render(true);
  }

  close(): void {
    this.sheet.close();
  }

  update(view: SpellView): void {
    // Something new was learned: show it.
    const news = view.known.find((k) => k.level !== this.view?.known.find((o) => o.key === k.key)?.level);
    if (news) this.sel = news.key;
    this.view = view;
    if (this.out && !this.isActive(this.out)) this.out = null;
    if (this.chosen && !view.offer?.includes(this.chosen)) this.chosen = null;
    if (this.isOpen) this.render(false);
  }

  private look(k: SpellKey): void {
    this.sel = k;
    this.out = null;
    this.render(false);
  }

  /** `keys`, those the hero knows first. */
  private known(keys: SpellKey[]): SpellKey[] {
    return [...keys].sort((a, b) => +!!this.view!.level(b) - +!!this.view!.level(a));
  }

  private isActive(k: SpellKey): boolean {
    return !!this.view!.known.find((s) => s.key === k)?.active;
  }

  private get active(): SpellKey[] {
    return this.view!.known.filter((s) => s.active).map((s) => s.key);
  }

  /** Before the statue: makes a spell ready, puts it away, or swaps it in for the one picked to go. */
  private use(k: SpellKey): void {
    const v = this.view!;
    if (!v.here || !v.level(k)) return;
    const out = this.sel === k ? this.out : null;
    this.sel = k;
    if (this.isActive(k) || this.active.length < v.limit) this.onToggle?.(k);
    else if (out) {
      this.out = null;
      this.onSwap?.(out, k);
    }
    this.render(false);
  }

  private copy(k: SpellKey | null): void {
    this.copying = k;
    this.onto = null;
    this.render(false);
  }

  /** Opens the choice of a spell and the thing to hold it (starting with the spell that's picked, if it isn't ready already and anything can take it). */
  private fill(): void {
    // (One that isn't ready to type comes first: a copy of one that is adds nothing new.)
    const others = this.view!.known.map((s) => s.key).filter((q) => !this.isActive(q));
    const k = [...(this.isActive(this.sel) ? others : []), this.sel, ...others, ...this.active].find((q) => this.view!.level(q) && this.carriers(q).length);
    if (k) this.copy((this.sel = k));
  }

  /** What could still take spell `k` here: rings and amulets at the jeweller's, the rest at the statue. */
  private carriers(k: SpellKey): { item: Item; worn: boolean }[] {
    return this.view!.artifacts.filter((a) => (isJewel(a.item) ? this.view!.jeweller !== null : this.view!.here) && canCarry(a.item, k));
  }

  private render(force: boolean): void {
    const v = this.view!;
    const key = JSON.stringify([v.hero, v.known, v.offer, v.here, this.sel, this.out, this.chosen, this.copying, this.onto, v.worn, v.jeweller, v.gold, v.artifacts.map((a) => [a.item.id, a.worn, a.item.spells])]);
    if (!force && key === this.key) return;
    this.key = key;
    if (v.offer) this.drawOffer(v.offer);
    else if (this.copying && (v.here || v.jeweller !== null)) this.drawCopy(this.copying);
    else {
      const foot = this.artifacts();
      this.sheet.draw(v.here ? 'The God of Magic' : v.jeweller !== null ? 'The Jeweller' : 'Magic', `${this.top()}<div class="magic-grid">${this.wheel()}${this.list()}<div class="paper inspect">${this.details(this.sel)}</div></div>`, foot);
    }
  }

  // ── Above it all: what to do here, and what the hero is good at ──────────────────────────────

  private top(): string {
    const v = this.view!;
    const n = `<b>${v.limit} ${v.limit === 1 ? 'spell' : 'spells'}</b>`;
    const say = v.here ? `Choose up to ${n} to have ready. You can only change them at a statue like this one.` : `You can have up to ${n} ready. Change them at the god of magic’s statue.`;
    const row = (keys: SpellKey[], n: number, cls = '') => Array.from({ length: n }, (_, i) => (keys[i] ? `<i class="f${cls}" style="--c:${colorOf(keys[i])}">${pics(SPELLBOOK[keys[i]].icon)}</i>` : `<i class="${cls}"></i>`)).join('');
    const awake = v.worn.filter((s) => s.awake).map((s) => s.key);
    const places = row(this.active, v.limit) + row(awake, v.artifactRoom, ' thing');
    const things = ` And <b>${v.artifactRoom}</b> in the things you wear, cast with one key.`;
    return `<div class="magic-top"><div class="say"><span class="places" role="img" aria-label="${this.count}">${places}</span><p>${say}${things}</p></div>${this.specialities()}</div>`;
  }

  /** The schools whose spells the hero can raise, and what becomes of the others. */
  private specialities(): string {
    const { hero } = this.view!;
    const own = WHEEL.filter((s) => isOwn(hero, s));
    const chips = own.map((s) => `<span class="own" style="--c:${colorOf(ofSchool(s)[0])}">${pics(SCHOOLS[s].icon)} ${SCHOOLS[s].name}</span>`).join('');
    return `<div class="special"><p><b>★ ${HEROES[hero].name}’s specialities</b>${chips}</p><p class="small">Scrolls and books can raise these spells to level ${MAX_SPELL_LEVEL}. Spells of other schools stay at level 1.</p></div>`;
  }

  // ── The wheel, and the list for small screens ───────────────────────────────────────────────

  private get count(): string {
    const v = this.view!;
    return `${this.active.length} of ${v.limit} ready`;
  }

  private wheel(): string {
    const v = this.view!;
    const rays = WHEEL.map((s, i) => {
      const [[x, y], [x2, y2]] = [at(i * 60 - 28.5, 49.5), at(i * 60 + 28.5, 49.5)];
      const c = colorOf(ofSchool(s)[0]);
      return `<path d="M50 50L${x} ${y}A49.5 49.5 0 0 1 ${x2} ${y2}Z" fill="${c}" fill-opacity="${isOwn(v.hero, s) ? 0.3 : 0.04}" stroke="${c}" stroke-opacity="${isOwn(v.hero, s) ? 0.9 : 0.25}" stroke-width="${isOwn(v.hero, s) ? 0.6 : 0.3}"/>`;
    }).join('');
    const node = (k: SpellKey, deg: number) => {
      const [x, y] = at(deg, 41);
      const [on, l] = [this.isActive(k), v.level(k)];
      const said = `${SPELLBOOK[k].name}${on ? ', ready' : l ? '' : ', not learned'}`;
      return `<button type="button" class="node${l ? '' : ' no'}${on ? ' on' : ''}${this.sel === k ? ' sel' : ''}" data-spell="${k}" style="--c:${colorOf(k)};left:${x}%;top:${y}%" aria-label="${said}" title="${SPELLBOOK[k].name}">${pics(SPELLBOOK[k].icon)}<kbd>${SPELLBOOK[k].letters}</kbd>${on ? `<span class="rdy">${glyph('check')}</span>` : ''}</button>`;
    };
    const schools = WHEEL.map((s, i) => {
      const [x, y] = at(i * 60, 25);
      const spells = ofSchool(s);
      return `<span class="school${isOwn(v.hero, s) ? ' own' : ''}" style="left:${x}%;top:${y}%;--c:${colorOf(spells[0])}">${pics(SCHOOLS[s].icon)}${SCHOOLS[s].name}<small>${isOwn(v.hero, s) ? `★ to level ${MAX_SPELL_LEVEL}` : 'level 1 only'}</small></span>${spells.map((k, j) => node(k, i * 60 + (j - 1) * 19.5)).join('')}`;
    }).join('');
    return `<div class="wheel-room"><div class="wheel"><svg viewBox="0 0 100 100" aria-hidden="true">${rays}</svg><div class="hub"><b>${this.count}</b></div>${schools}</div></div>`;
  }

  private list(): string {
    const v = this.view!;
    const school = SPELLBOOK[this.sel].school;
    const tabs = WHEEL.map((s) => btn(`data-school="${s}" role="tab" aria-label="${SCHOOLS[s].name}${isOwn(v.hero, s) ? ', speciality' : ''}" aria-selected="${s === school}"`, `${pics(SCHOOLS[s].icon)}${isOwn(v.hero, s) ? '<sup>★</sup>' : ''}`, 'small')).join('');
    const rows = ofSchool(school).map((k) => {
      const level = `level ${v.level(k)} of ${topLevel(v.hero, k)}`;
      const state = this.isActive(k) ? `Ready · ${level}` : v.level(k) ? `Known · ${level}` : 'Not learned yet';
      return `<button type="button" class="spell-row${v.level(k) ? '' : ' no'}${this.sel === k ? ' sel' : ''}" data-spell="${k}"><span class="ic">${pics(SPELLBOOK[k].icon)}</span><span><b>${SPELLBOOK[k].name}</b><small>${state}</small></span>${keysHtml(k)}</button>`;
    });
    return `<div class="splist"><div class="tabs" role="tablist">${tabs}</div>${rows.join('')}<p class="why">${this.count}</p></div>`;
  }

  // ── The parchment ───────────────────────────────────────────────────────────────────────────

  private details(k: SpellKey): string {
    const v = this.view!;
    const d = SPELLBOOK[k];
    const l = v.level(k);
    const top = topLevel(v.hero, k);
    const wait = chargeTime(k, l || 1);
    const ranks = Array.from({ length: top }, (_, i) => `<li class="${i < l ? 'got' : ''}${i === l - 1 ? ' now' : ''}"><i>${i < l ? glyph('check') : i + 1}</i><span>${d.describe(i + 1)}</span></li>`).join('');
    const only = top === MAX_SPELL_LEVEL ? `<p class="small good"><b>★ Speciality:</b> scrolls and books can raise it to level ${top}.</p>` : `<p class="small">${SCHOOLS[d.school].name} isn’t the ${HEROES[v.hero].name}’s speciality: it stays at level 1.</p>`;
    return `<div class="read" data-scroll="read"><span class="art">${pics(d.icon)}</span><h3>${d.name}</h3>${keysHtml(k)}<p><b>${costOf(k, l || 1)}</b>${wait ? ` · charges ${wait} s` : ''}</p>${leafLine}<p>${d.description}</p><ul class="ranks">${ranks}</ul>${only}</div>${this.actions(k)}`;
  }

  /** What can be done with `k` here, or why nothing can. */
  private actions(k: SpellKey): string {
    const v = this.view!;
    const l = v.level(k);
    const why = (t: string, cls = '') => `<p class="why ${cls}">${t}</p>`;
    if (!l) return why('Not learned yet. Scrolls and books teach new spells. Every level but the last hides one in a chest, its guardian drops another, and the merchant sells more.');
    const on = this.isActive(k);
    if (!v.here) return why(`${on ? 'Ready to cast.' : 'Known, but not ready.'} Change it at the god of magic’s statue, in the camps between levels.`);
    const grow = l < topLevel(v.hero, k) ? why('Scrolls and books you find can raise it.') : '';
    if (on) return btn('data-use', 'Put away', 'primary') + grow;
    if (this.active.length < v.limit) return btn('data-use', 'Make ready', 'primary') + grow;
    const outs = this.active.map((o) => btn(`data-out="${o}" aria-pressed="${this.out === o}"`, `${pics(SPELLBOOK[o].icon)} ${SPELLBOOK[o].name}`, 'small')).join('');
    return `${why(v.limit > 1 ? `All ${v.limit} places are taken. Which spell goes?` : 'Your one place is taken. Should this go?')}<div class="outs">${outs}</div>${btn('data-use', this.out ? `Swap for ${SPELLBOOK[k].name}` : 'Swap', 'primary', !this.out)}`;
  }

  // ── Artifacts ───────────────────────────────────────────────────────────────────────────────

  /** Under it all: the spells in what's worn, and the way to put one in. */
  private artifacts(): string {
    const v = this.view!;
    const chips = v.worn
      .map(({ key: k, awake }) => {
        const own = this.isActive(k);
        return btn(`data-wake="${k}" aria-pressed="${awake || own}" title="${own ? 'Among your ready spells already' : awake ? 'Awake: click to put it to sleep' : 'Asleep: click to wake it'}"`, `${pics(SPELLBOOK[k].icon)} ${SPELLBOOK[k].name}`, 'small', own);
      })
      .join('');
    const worn = chips ? `<div class="worn-spells"><small>In your artifacts: one key, no letters. Up to ${v.artifactRoom} awake</small>${chips}</div>` : '';
    if (!v.here && v.jeweller === null) return `${worn}<p class="small">Hard things can hold a spell too: the god of magic puts one into weapons and armour, the jeweller into rings and amulets.</p>`;
    const room = v.known.some((s) => this.carriers(s.key).length);
    const fill = room ? btn('data-fill', v.here ? 'Put a spell into an artifact' : 'Engrave a ring or an amulet', 'small') : `<p class="small">${v.known.length ? v.here ? 'Nothing you have can hold a spell you know. Cloth and leather bend, and long spells need big things.' : 'Bring a ring or an amulet with nothing on it, and know a one-letter spell.' : 'Learn a spell, and you can put it into your gear here.'}</p>`;
    return `${worn}${fill}`;
  }

  /** Which artifact should carry `k`? Picked, it's asked once more: it can't be undone. */
  private drawCopy(k: SpellKey): void {
    const v = this.view!;
    const d = SPELLBOOK[k];
    const to = this.carriers(k);
    const picked = to.find((a) => a.item.id === this.onto);
    const spells = v.known
      .filter((s) => this.carriers(s.key).length)
      .map((s) => btn(`data-copyspell="${s.key}" aria-pressed="${s.key === k}"`, `${pics(SPELLBOOK[s.key].icon)} ${SPELLBOOK[s.key].name}`, 'small'))
      .join('');
    const cells = to
      .map(({ item, worn }) => `<button type="button" class="carrier${item.id === this.onto ? ' sel' : ''}" data-onto="${item.id}" style="--rc:${RARITY_INFO[item.rarity].color}" aria-pressed="${item.id === this.onto}"><span class="cell full">${iconOf(item)}${runesHtml(item)}</span><span><b>${item.name}</b><small>${worn ? 'worn' : 'in the bag'} · up to ${spellLetters(item)} ${spellLetters(item) === 1 ? 'letter' : 'letters'}</small></span></button>`)
      .join('');
    const [price, poor] = [v.jeweller, v.jeweller !== null && v.gold < v.jeweller];
    const ask = poor
      ? `The jeweller asks <b>${price} gold</b> for his work, and you have ${v.gold}.`
      : picked
      ? `Put <b>${d.name}</b>, level ${v.level(k)}, into <b>${picked.item.name}</b>? It stays there for good: it can’t be changed or taken out.${this.isActive(k) ? ' You have it ready to type already.' : ''}${price !== null ? ` He asks <b>${price} gold</b>.` : ''}`
      : `Which thing should hold <b>${d.name}</b>, level ${v.level(k)}? Wear it, and one key casts the spell, with no letters. You keep the spell too.`;
    this.sheet.draw(
      price !== null ? 'The Jeweller' : 'Fill an Artifact',
      `<div class="copying"><h3>1. The spell</h3><div class="tabs">${spells}</div><h3>2. The thing that holds it</h3><div class="carriers">${cells}</div></div>`,
      `<p class="ask">${ask}</p>${btn('data-uncopy', 'Back')}${btn('data-inscribe', price !== null ? `Engrave it: ${price} gold` : 'Put it in', 'primary', !picked || poor)}`,
    );
  }

  // ── A book's three ──────────────────────────────────────────────────────────────────────────

  private drawOffer(offer: SpellKey[]): void {
    const v = this.view!;
    const cards = offer
      .map((k) => {
        const d = SPELLBOOK[k];
        const l = v.level(k);
        const on = this.chosen === k;
        const pic = PAINTED.has(k) ? `<span class="pic" style="background-image:url(${import.meta.env.BASE_URL}art/spells/${k}.webp)"></span>` : `<span class="pic plain">${pics(d.icon)}</span>`;
        return `<button type="button" class="card${on ? ' sel' : ''}" data-card="${k}" role="radio" aria-checked="${on}" style="--c:${colorOf(k)}">${pic}<span class="grows${isOwn(v.hero, d.school) ? ' own' : ''}">${isOwn(v.hero, d.school) ? `★ Speciality: to level ${MAX_SPELL_LEVEL}` : 'Level 1 only'}</span><h3>${d.name}</h3>${keysHtml(k)}<p>${d.describe(l + 1)}</p><b>${l ? `Level ${l} → ${l + 1}` : costOf(k, 1)}</b>${on ? `<span class="tick">${glyph('check')}</span>` : ''}</button>`;
      })
      .join('');
    const k = this.chosen;
    const top = k ? topLevel(v.hero, k) : 0;
    const more = k ? `${SPELLBOOK[k].description} ${top > 1 ? `Grows to level ${top}.` : `${SCHOOLS[SPELLBOOK[k].school].name} isn’t your speciality: it stays at level 1.`}` : 'Choose one to read more about it.';
    const l = k ? v.level(k) : 0;
    this.sheet.draw('Pick a Spell', `<div class="magic-top">${this.specialities()}</div>${v.book ? `<p class="from">Magic Book ${v.book} · ${BOOK_LETTERS[v.book]} spells</p>` : ''}<div class="cards" role="radiogroup">${cards}</div><p class="more">${more}</p>`, btn('data-pick', k ? (l ? `Raise ${SPELLBOOK[k].name} to level ${l + 1}` : `Learn ${SPELLBOOK[k].name}`) : 'Learn', 'primary', !k));
  }
}
