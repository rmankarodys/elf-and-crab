import { FAMILIARS, type FamiliarKind } from '../game/familiars';
import type { EndPage } from '../game/deeds';
import type { HeroClass } from '../game/heroes';
import { loudness } from '../game/settings';
import { talePages, taleVoice, type TalePage } from '../game/tale';
import { btn } from './frame';

const ART: Record<TalePage['look'], string> = { village: 'tale-village.webp', room: 'tale-room.webp', visitor: 'tale-visitor.webp', amulet: 'tale-amulet.webp', trail: 'tale-trail.webp' };
/** Seconds a picture stays by itself: time to read its words aloud. (The last one waits to be put away.) */
const stays = (words: string) => Math.max(13, 5 + words.split(/\s+/).length * 0.5);

/** Seconds a picture stays once its voice has finished. */
const AFTER_VOICE = 1.5;

/** Shows the opening over everything; `done` once it's over. */
export function showTale(root: HTMLElement, hero: HeroClass, done: () => void): void {
  tell(root, talePages(hero).map((p) => ({ ...p, art: ART[p.look], voice: taleVoice(p.look, hero) })), null, 'Follow the trail', done);
}

/** Shows how it ended. */
export function showEnd(root: HTMLElement, pages: EndPage[], familiar: FamiliarKind | null, done: () => void): void {
  tell(root, pages, familiar, 'The end', done);
}

/** Picture after picture, with words. Any key or tap: the next one. Esc or Skip: the end. */
function tell(root: HTMLElement, pages: { look: string; art: string; words: string; voice?: string }[], familiar: FamiliarKind | null, lastly: string, done: () => void): void {
  const base = import.meta.env.BASE_URL;
  const el = document.createElement('div');
  el.className = 'tale ec';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'The story');
  el.innerHTML = `${pages.map((p) => `<div class="tale-art" data-look="${p.look}"><img src="${base}art/${p.art}" alt="" /></div>`).join('')}
    ${familiar ? `<div class="tale-friend"><img src="${base}${FAMILIARS[familiar].art}" alt="${FAMILIARS[familiar].name}" /></div>` : ''}
    <div class="tale-foot"><p class="tale-words" aria-live="polite"></p>
      <div class="tale-acts"><span class="tale-dots">${pages.map(() => '<i></i>').join('')}</span>${btn('data-skip', 'Skip', 'small')}${btn('data-next', 'Next', 'primary')}</div></div>`;
  root.append(el);
  const arts = [...el.querySelectorAll<HTMLElement>('.tale-art')];
  const dots = [...el.querySelectorAll<HTMLElement>('.tale-dots i')];
  const [words, next, skip] = ['.tale-words', '[data-next]', '[data-skip]'].map((s) => el.querySelector<HTMLElement>(s)!);
  let at = -1;
  let timer = 0;
  // (One player for all the voices: Safari lets it speak on by itself after the first tap.)
  const voice = new Audio();
  const wait = (s: number) => {
    clearTimeout(timer);
    if (at < pages.length - 1) timer = window.setTimeout(turn, s * 1000);
  };
  voice.onplaying = () => clearTimeout(timer); // the picture stays until it has been told
  voice.onended = () => voice.ended && wait(AFTER_VOICE);
  const speak = (url?: string) => {
    voice.pause();
    if (!url) return;
    voice.src = url;
    voice.volume = loudness('sound');
    voice.muted = voice.volume === 0; // (an iPad ignores the volume, but not this)
    voice.play().catch(() => {}); // no sound: the picture turns by its own time
  };

  const end = () => {
    clearTimeout(timer);
    voice.onplaying = voice.onended = null;
    voice.pause();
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
    words.replaceChildren(...pages[at].words.split('\n\n').map((t) => Object.assign(document.createElement('span'), { textContent: t })));
    words.style.animation = 'none';
    void words.offsetWidth; // (the fade starts again)
    words.style.animation = '';
    if (last) {
      next.textContent = lastly;
      skip.hidden = true;
    }
    wait(stays(pages[at].words));
    speak(pages[at].voice);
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
