import { FAMILIARS, type FamiliarKind } from '../game/familiars';
import type { HeroClass } from '../game/heroes';
import { talePages, type TalePage } from '../game/tale';
import { btn } from './frame';

const ART: Record<TalePage['look'], string> = { king: 'scene-ash-king.jpg', udech: 'world-map.webp', elf: 'landing.jpg', road: 'world-map.webp' };
/** Seconds a picture stays by itself (the last one waits to be put away). */
const STAYS = 13;

/** Shows the opening over everything; `done` once it's over. Any key or tap: the next picture. Esc or Skip: the end. */
export function showTale(root: HTMLElement, familiar: FamiliarKind | null, hero: HeroClass, done: () => void): void {
  const base = import.meta.env.BASE_URL;
  const pages = talePages(familiar, hero);
  const el = document.createElement('div');
  el.className = 'tale ec';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'The story');
  el.innerHTML = `${pages.map((p) => `<div class="tale-art" data-look="${p.look}"><img src="${base}art/${ART[p.look]}" alt="" /></div>`).join('')}
    <i class="tale-ash"></i><i class="tale-ash near"></i>
    ${familiar ? `<div class="tale-friend"><img src="${base}${FAMILIARS[familiar].art}" alt="${FAMILIARS[familiar].name}" /></div>` : ''}
    <div class="tale-foot"><p class="tale-words" aria-live="polite"></p>
      <div class="tale-acts"><span class="tale-dots">${pages.map(() => '<i></i>').join('')}</span>${btn('data-skip', 'Skip', 'small')}${btn('data-next', 'Next', 'primary')}</div></div>`;
  root.append(el);
  const arts = [...el.querySelectorAll<HTMLElement>('.tale-art')];
  const dots = [...el.querySelectorAll<HTMLElement>('.tale-dots i')];
  const [words, next, skip] = ['.tale-words', '[data-next]', '[data-skip]'].map((s) => el.querySelector<HTMLElement>(s)!);
  let at = -1;
  let timer = 0;

  const end = () => {
    clearTimeout(timer);
    removeEventListener('keydown', key, true);
    removeEventListener('keyup', hush, true);
    el.remove();
    done();
  };
  const turn = () => {
    clearTimeout(timer);
    if (++at >= pages.length) return end();
    const last = at === pages.length - 1;
    el.dataset.at = pages[at].look;
    arts.forEach((a, k) => a.classList.toggle('on', k === at));
    dots.forEach((d, k) => d.classList.toggle('on', k <= at));
    words.textContent = pages[at].words;
    words.style.animation = 'none';
    void words.offsetWidth; // (the fade starts again)
    words.style.animation = '';
    if (last) {
      next.textContent = 'Go north';
      skip.hidden = true;
    } else timer = window.setTimeout(turn, STAYS * 1000);
  };
  // (Nothing behind it hears the keys.)
  const hush = (e: KeyboardEvent) => e.stopImmediatePropagation();
  const key = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    if (e.repeat || ['Shift', 'Meta', 'Control', 'Alt'].includes(e.key)) return;
    if (e.code === 'Escape' || (e.code !== 'Tab' && document.activeElement === skip && !skip.hidden)) end();
    else if (e.code === 'Tab') (document.activeElement === next && !skip.hidden ? skip : next).focus();
    else turn();
  };
  addEventListener('keydown', key, true);
  addEventListener('keyup', hush, true);
  el.addEventListener('click', (e) => ((e.target as HTMLElement).closest('[data-skip]') ? end() : turn()));
  turn();
  next.focus({ preventScroll: true });
}
