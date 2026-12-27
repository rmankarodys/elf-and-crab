/** Health and mana in the bottom corners: a glass body that fills with blood, and a brain that fills with mana. */
import { ico } from '../icons';
import { write } from './icon';

const BODY =
  'M50,3 C58.5,3 63.5,10 63.5,19 C63.5,26 61,31 58,34.5 C58,37 58.5,39 60,41 C64,44 70,45 76,47 C87,49 91,57 91,67 C92.5,79 95,87 96.5,99 C97.5,106 100,112 100.5,119 C101,128 96.5,133 92.5,131 C89,129 88,123 87.5,117 C85,107 80.5,98 78,87 C77,82 76.5,78 76,75 C75.5,86 70.5,94 70,103 C71,112 74,120 74.5,131 C75,148 70,158 70.5,170 C71,181 67,189 66.5,197 C70,200 73.5,204 71,207 C66,208.5 59.5,208.5 55.5,207 C53.5,203 55,196 54.5,188 C54,174 52.8,160 52,149 C51.6,144 51,141.5 50,141 C49,141.5 48.4,144 48,149 C47.2,160 46,174 45.5,188 C45,196 46.5,203 44.5,207 C40.5,208.5 34,208.5 29,207 C26.5,204 30,200 33.5,197 C33,189 29,181 29.5,170 C30,158 25,148 25.5,131 C26,120 29,112 30,103 C29.5,94 24.5,86 24,75 C23.5,78 23,82 22,87 C19.5,98 15,107 12.5,117 C12,123 11,129 7.5,131 C3.5,133 -1,128 -0.5,119 C0,112 2.5,106 3.5,99 C5,87 7.5,79 9,67 C9,57 13,49 24,47 C30,45 36,44 40,41 C41.5,39 42,37 42,34.5 C39,31 36.5,26 36.5,19 C36.5,10 41.5,3 50,3 Z';
/** Half the muscles (the other half is mirrored). */
const MUSCLES =
  'M50,50 V124 M50,68 C58,77 70,75 75,64 M61,45 C66,49 72,50 77,48 M75,50 C70,56 71,65 76,75 M51,84 C57,87 62,86 67,81 M51,96 C57,99 62,98 67,94 M51,108 C57,111 61,110 67,106 M71,80 C68,85 67,90 69,96 M71,118 C65,128 58,135 51,139 M61,140 C59,151 60,160 63,167 M58,169 C61,174 66,174 70,169 M65,178 C63,185 62,190 62,196 M82,66 C82,75 83,82 85,89 M84,92 C88,99 90,106 91,113 M43,17 C45,15 47,15 48,17 M46,28 C48,29 50,29.5 50,29.5 M47,50 C52,54 57,52 61,47';

const BRAIN =
  'M18,68 C9,62 8,48 16,42 C13,31 23,21 34,23 C38,13 51,9 60,14 C67,6 82,6 89,13 C99,8 112,13 114,22 C125,22 133,31 131,42 C141,48 142,61 135,68 C138,78 130,87 120,86 C123,96 114,104 103,102 C98,106 92,105 88,102 C89,108 91,113 94,118 L80,118 C79,110 77,104 73,99 C62,102 50,98 47,91 C38,93 30,87 31,79 C25,80 19,75 18,68 Z';
/** The folds. */
const FOLDS =
  'M16,42 C22,40 27,43 28,49 M34,23 C38,26 39,31 36,35 M60,14 C57,20 59,26 65,27 M89,13 C85,19 87,26 94,27 M114,22 C108,24 106,30 110,35 M131,42 C125,42 121,46 122,52 M31,79 C36,72 46,72 52,66 C60,58 72,62 80,56 C88,50 98,54 106,48 M24,60 C30,56 38,60 42,54 C46,47 40,42 46,37 C52,33 58,39 55,46 C53,52 62,53 66,47 C70,40 64,36 70,32 C77,29 81,36 77,42 M47,91 C52,84 62,86 68,80 C75,73 86,78 94,71 C100,65 110,70 116,63 M88,36 C94,32 100,37 97,43 M60,72 C66,69 72,72 78,68 M112,56 C117,53 124,56 125,62 M120,86 C112,86 104,88 92,87 M117,92 C109,92 101,94 92,92 M112,98 C105,98 100,99 93,97 M88,102 C86,95 88,88 94,83 C102,79 112,81 120,86';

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

/** The outline of `path` in glass, holding a liquid that stands at a level. */
function vesselSvg(id: string, w: number, h: number, path: string, lines: string): string {
  const wave = `M${-w},4 ${Array.from({ length: 8 }, () => `q${w / 8},-6 ${w / 4},0 t${w / 4},0`).join(' ')} V${h + 40} H${-w} Z`;
  return `<svg viewBox="-7 -5 ${w + 14} ${h + 12}" aria-hidden="true">
      <defs>
        <clipPath id="${id}-clip"><path d="${path}"/></clipPath>
        <linearGradient id="${id}-liquid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="lq-top"/><stop offset="1" class="lq-low"/></linearGradient>
        <linearGradient id="${id}-metal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b9bec9"/><stop offset="0.45" stop-color="#5d626e"/><stop offset="1" stop-color="#2c2f38"/></linearGradient>
        <linearGradient id="${id}-gloss" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0.34"/><stop offset="0.4" stop-color="#fff" stop-opacity="0.04"/><stop offset="1" stop-color="#000" stop-opacity="0.35"/></linearGradient>
        <pattern id="${id}-held" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="2.6" height="7" class="held-bar"/></pattern>
      </defs>
      <path d="${path}" class="v-shadow"/>
      <g clip-path="url(#${id}-clip)">
        <rect x="-5" y="-5" width="${w + 10}" height="${h + 10}" class="v-empty"/>
        <g class="v-held"></g>
        <g class="v-level"><path d="${wave}" class="v-wave back"/><path d="${wave}" class="v-wave" fill="url(#${id}-liquid)"/></g>
        ${lines}
        <path d="${path}" class="v-inner"/>
        <rect x="-5" y="-5" width="${w + 10}" height="${h + 10}" fill="url(#${id}-gloss)"/>
      </g>
      <path d="${path}" class="v-rim"/>
      <path d="${path}" class="v-metal" stroke="url(#${id}-metal)"/>
    </svg>`;
}

export class Vitals {
  private readonly body: Vessel;
  private readonly brain: Vessel;

  constructor(root: HTMLElement) {
    root.insertAdjacentHTML(
      'beforeend',
      `<div class="vessel body" title="Health">${vesselSvg('vb', 100, 211, BODY, `<path d="${MUSCLES}" class="v-lines"/><path d="${MUSCLES}" class="v-lines" transform="translate(100 0) scale(-1 1)"/>`)}<b></b><i class="plates" hidden></i><i class="chance" hidden></i></div>
       <div class="vessel brain" title="Mana">${vesselSvg('vm', 150, 122, BRAIN, `<path d="${FOLDS}" class="v-lines"/>`)}<b></b></div>`,
    );
    const vessel = (name: string, top: number, height: number): Vessel => {
      const el = root.querySelector<HTMLElement>(`.vessel.${name}`)!;
      return { el, level: el.querySelector('.v-level')!, text: el.querySelector('b')!, top, height, key: '' };
    };
    this.body = vessel('body', 4, 203);
    this.brain = vessel('brain', 8, 110);
  }

  private fill(v: Vessel, share: number, text: string): boolean {
    const key = `${share.toFixed(3)}:${text}`;
    if (key === v.key) return false;
    v.key = key;
    // (Drained to nothing, the surface sinks out of sight.)
    v.level.style.transform = `translateY(${(v.top + v.height * (1 - share) + (share <= 0 ? 12 : -2)).toFixed(1)}px)`;
    v.text.textContent = text;
    return true;
  }

  setHealth(health: number, max: number): void {
    const hp = Math.max(0, Math.ceil(health));
    const share = Math.max(0, Math.min(1, hp / max));
    if (this.fill(this.body, share, String(hp))) this.body.el.classList.toggle('low', share <= 0.25);
  }

  /** Stone Skin: what it can still soak up. */
  setPlates(left: number): void {
    const el = this.body.el.querySelector<HTMLElement>('.plates')!;
    el.hidden = left <= 0;
    write(el, `${ico('spells/stoneSkin')} ${Math.ceil(left)}`);
    this.body.el.classList.toggle('stone', left > 0);
  }

  /** Second Chance: seconds it still holds (0: it's off). */
  setChance(left: number): void {
    const el = this.body.el.querySelector<HTMLElement>('.chance')!;
    const text = left > 0 ? `${ico('spells/secondChance')} ${Math.ceil(left)}` : '';
    write(el, text);
    el.hidden = !text;
    this.body.el.classList.toggle('blessed', !!text);
  }

  /** Mana streaming back beside the god of magic's statue. */
  setBlessed(on: boolean): void {
    this.brain.el.classList.toggle('streaming', on);
  }

  /** `held`: the shares the enchantments keep for themselves, off the top, each in its colour. */
  setMana(mana: number, max: number, held: readonly HeldMana[]): void {
    const v = this.brain;
    this.fill(v, Math.max(0, Math.min(1, mana / max)), String(Math.floor(mana)));
    const key = held.map((h) => `${h.share}:${h.color}`).join();
    if ((v.el.dataset.held ?? '') === key) return;
    v.el.dataset.held = key;
    let y = 0;
    let html = '';
    held.forEach((h, i) => {
      const height = v.height * h.share + (i ? 0 : v.top); // (the first starts above the outline)
      const color = `#${h.color.toString(16).padStart(6, '0')}`;
      html += `<rect x="-5" y="${y}" width="160" height="${height}" class="held-back" style="--held:${color}"/><rect x="-5" y="${y}" width="160" height="${height}" fill="url(#vm-held)"/>`;
      y += height;
    });
    v.el.querySelector('.v-held')!.innerHTML = html;
  }
}
