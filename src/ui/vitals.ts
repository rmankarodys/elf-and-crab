/** Health and mana in the bottom corners: a heart and a blue gem that empty from the top. */
import { ico } from '../icons';
import { write } from './icon';

const HEART = 'M55 98C20 74 6 56 6 34 6 8 40 0 55 26 70 0 104 8 104 34 104 56 90 74 55 98z';
const GEM = 'M55 3L98 34 84 82 55 101 26 82 12 34z';

interface Vessel {
  el: HTMLElement;
  level: SVGGElement;
  text: HTMLElement;
  top: number;
  height: number;
  key: string;
}

/** A share of the mana an enchantment keeps for itself, in its colour. */
export interface HeldMana {
  share: number;
  color: number;
}

/** `path` as a cut stone that empties from the top. */
function vesselSvg(id: string, path: string): string {
  return `<svg viewBox="0 0 110 104" aria-hidden="true">
      <defs><clipPath id="${id}-clip"><path d="${path}"/></clipPath><pattern id="${id}-held" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="4" height="9" class="held-bar"/></pattern></defs>
      <path d="${path}" class="v-back"/>
      <g clip-path="url(#${id}-clip)"><rect width="110" height="110" class="v-empty"/><g class="v-held"></g><g class="v-level"><rect width="110" height="110" class="v-full"/><rect width="110" height="4" class="v-top"/></g><path d="M0 0H110L60 40 40 104H0z" class="v-gloss"/></g>
      <path d="${path}" class="v-rim"/>
    </svg>`;
}

export class Vitals {
  private readonly heart: Vessel;
  private readonly gem: Vessel;

  constructor(left: HTMLElement, right: HTMLElement) {
    left.insertAdjacentHTML('afterbegin', `<div class="vessel heart" title="Health" role="img" aria-label="Health">${vesselSvg('vh', HEART)}<b></b><div class="v-chips"><i class="plates" hidden></i><i class="chance" hidden></i></div></div>`);
    right.insertAdjacentHTML('beforeend', `<div class="vessel mana" title="Mana" role="img" aria-label="Mana">${vesselSvg('vg', GEM)}<b></b></div>`);
    const vessel = (root: HTMLElement, name: string, top: number, height: number): Vessel => {
      const el = root.querySelector<HTMLElement>(`.vessel.${name}`)!;
      return { el, level: el.querySelector('.v-level')!, text: el.querySelector('b')!, top, height, key: '' };
    };
    this.heart = vessel(left, 'heart', 9, 89);
    this.gem = vessel(right, 'mana', 3, 98);
  }

  private fill(v: Vessel, share: number, text: string): boolean {
    const key = `${share.toFixed(3)}:${text}`;
    if (key === v.key) return false;
    v.key = key;
    // (Drained to nothing, the surface sinks out of sight.)
    v.level.style.transform = `translateY(${(v.top + v.height * (1 - share) + (share <= 0 ? 6 : 0)).toFixed(1)}px)`;
    v.text.textContent = text;
    return true;
  }

  setHealth(health: number, max: number): void {
    const hp = Math.max(0, Math.ceil(health));
    const share = Math.max(0, Math.min(1, hp / max));
    if (this.fill(this.heart, share, String(hp))) this.heart.el.classList.toggle('low', share <= 0.25);
  }

  /** Stone Skin: what it can still soak up. */
  setPlates(left: number): void {
    const el = this.heart.el.querySelector<HTMLElement>('.plates')!;
    el.hidden = left <= 0;
    write(el, `${ico('spells/stoneSkin')} ${Math.ceil(left)}`);
    this.heart.el.classList.toggle('stone', left > 0);
  }

  /** Second Chance: seconds it still holds (0: it's off). */
  setChance(left: number): void {
    const el = this.heart.el.querySelector<HTMLElement>('.chance')!;
    const text = left > 0 ? `${ico('spells/secondChance')} ${Math.ceil(left)}` : '';
    write(el, text);
    el.hidden = !text;
    this.heart.el.classList.toggle('blessed', !!text);
  }

  /** Mana streaming back beside the god of magic's statue. */
  setBlessed(on: boolean): void {
    this.gem.el.classList.toggle('streaming', on);
  }

  /** `held`: the shares the enchantments keep for themselves, off the top, each in its colour. */
  setMana(mana: number, max: number, held: readonly HeldMana[]): void {
    const v = this.gem;
    this.fill(v, Math.max(0, Math.min(1, mana / max)), String(Math.floor(mana)));
    const key = held.map((h) => `${h.share}:${h.color}`).join();
    if ((v.el.dataset.held ?? '') === key) return;
    v.el.dataset.held = key;
    let y = 0;
    let html = '';
    held.forEach((h, i) => {
      const height = v.height * h.share + (i ? 0 : v.top); // (the first starts above the outline)
      const color = `#${h.color.toString(16).padStart(6, '0')}`;
      html += `<rect y="${y}" width="110" height="${height}" class="held-back" style="--held:${color}"/><rect y="${y}" width="110" height="${height}" fill="url(#vg-held)"/>`;
      y += height;
    });
    v.el.querySelector('.v-held')!.innerHTML = html;
  }
}
