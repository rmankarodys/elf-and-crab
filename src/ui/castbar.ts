import { pics } from './icon';
import { LETTERS, LETTER_COLOR, SPELLBOOK, type Letter, type SpellKey } from '../game/spells';

const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

/** A spell's letters as little tiles. */
export function lettersHtml(letters: string): string {
  return `<span class="letters">${[...letters].map((l) => `<i style="--c:${css(LETTER_COLOR[l as Letter])}">${l}</i>`).join('')}</span>`;
}

/** What the letters typed so far come to. */
export interface CastView {
  letters: string;
  match: SpellKey | null;
  /** What it costs, and whether there's mana enough. */
  cost: number;
  affordable: boolean;
  /** An enchantment that's on already (casting it again puts it out). */
  on: boolean;
  /** The key that keeps it for later (Spell in Reserve), if it can be. */
  keep: string | null;
  /** Activated, its circle up: the next click sends it. */
  aiming: boolean;
  /** An artifact's spell: the key that touches it (no letters). */
  touch: string | null;
  /** On its way: its mana is flowing in. */
  charging: boolean;
  /** Spells they could still become. */
  ahead: SpellKey[];
}

/** A gamepad is in use (gamepad.ts). */
const byPad = () => document.documentElement.classList.contains('by-pad');

/** The spell letters, above the skills: what's typed, the spell it makes, and what it could still make. On touch screens, the buttons to type them too. */
export class CastBar {
  onLetter?: (l: Letter) => void;
  onCast?: () => void;
  private readonly el: HTMLElement;
  private readonly pad: HTMLElement | null = null;
  private readonly touch: boolean;
  private key = '';

  constructor(root: HTMLElement, touch: boolean) {
    this.touch = touch;
    root.insertAdjacentHTML('beforeend', '<div class="cast-bar" hidden><div class="cast-tiles"></div><div class="cast-name"></div><div class="cast-ahead"></div></div>');
    this.el = root.querySelector('.cast-bar')!;
    if (!touch) return;
    root.insertAdjacentHTML(
      'beforeend',
      `<div class="cast-pad" hidden>${LETTERS.map((l) => `<button type="button" data-letter="${l}" style="--c:${css(LETTER_COLOR[l])}">${l}</button>`).join('')}<button type="button" data-cast>Cast</button></div>`,
    );
    this.pad = root.querySelector('.cast-pad')!;
    this.pad.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      if (b.dataset.letter) this.onLetter?.(b.dataset.letter as Letter);
      else this.onCast?.();
    });
  }

  /** Touch: only the letters some active spell uses (none: no pad). */
  setPad(visible: boolean, active: readonly SpellKey[]): void {
    if (!this.pad) return;
    this.pad.hidden = !visible || !active.length;
    for (const b of this.pad.querySelectorAll<HTMLElement>('[data-letter]')) b.hidden = !active.some((k) => SPELLBOOK[k].letters.includes(b.dataset.letter!));
  }

  /** null: nothing typed. */
  show(v: CastView | null): void {
    const key = v ? JSON.stringify(v) : '';
    if (key === this.key) return;
    this.key = key;
    this.el.classList.remove('fizzle');
    this.el.hidden = !v;
    if (!v) return;
    const [tiles, name, ahead] = this.el.children;
    tiles.innerHTML = lettersHtml(v.letters);
    const d = v.match ? SPELLBOOK[v.match] : null;
    this.el.classList.toggle('ready', !!d && v.affordable);
    name.innerHTML = d
      ? `${pics(d.icon)} ${v.on ? `Put out ${d.name}` : d.name}${v.charging ? '<small>charging…</small>' : v.affordable ? `<small>${v.aiming ? (this.touch ? (v.touch ? 'aim, tap it again' : 'aim, tap Cast') : `aim, ${v.touch ? `${v.touch}, ` : ''}${byPad() ? 'LT' : 'Shift or right click'}`) : this.touch ? 'tap Cast' : byPad() ? 'LT' : 'Shift or right click'}${v.keep && !this.touch ? ` · ${v.keep}: keep for later` : ''}</small>` : `<small class="poor">needs ${v.cost} mana</small>`}`
      : v.ahead.length
        ? ''
        : '<span class="poor">no such spell</span>';
    ahead.innerHTML = (v.aiming || v.charging ? [] : v.ahead).map((k) => `<span>${lettersHtml(SPELLBOOK[k].letters)} ${SPELLBOOK[k].name}</span>`).join('');
  }

  /** The letters made nothing: they shake and go out. */
  fizzle(): void {
    if (!this.key) return;
    this.key = '';
    this.el.classList.remove('ready');
    this.el.classList.add('fizzle');
    this.el.hidden = false;
  }
}
