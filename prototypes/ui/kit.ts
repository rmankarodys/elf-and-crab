/** Parts both screens share: little pictures, frames, and the line between them. */
import { pics } from '../../src/ui/icon';
import type { FamiliarKind, SpellId } from '../../src/game/familiars';
export { pics };
export { ico } from '../../src/icons';

const G: Record<string, string> = {
  play: 'M6 3l15 9-15 9z', people: 'M8 11a4 4 0 100-8 4 4 0 000 8zm8 0a4 4 0 100-8 4 4 0 000 8zM1 21c0-5 3-8 7-8 2 0 3 .6 4 1.700C13 13.600 14 13 16 13c4 0 7 3 7 8z',
  shield: 'M12 2l9 3v7c0 5-4 8.500-9 10-5-1.500-9-5-9-10V5z', book: 'M2 4c4-1 7-.5 9 1.500V21c-2-2-5-2.500-9-1.500zm20 0c-4-1-7-.5-9 1.500V21c2-2 5-2.500 9-1.500z',
  gear: 'M10 2h4l.6 3 2 .9L19.300 4 22 6.800l-1.800 2.600.8 2.100 3 .5v3l-3 .6-.8 2 1.800 2.600-2.700 2.800-2.700-1.700-2 .8L14 24h-4l-.6-2.900-2-.8L4.700 22 2 19.200l1.800-2.600-.8-2L0 14v-3l3-.5.8-2.100L2 5.800 4.700 3l2.700 1.900 2-.9zM12 9a4 4 0 100 8 4 4 0 000-8z',
  sound: 'M3 9h4l6-5v16l-6-5H3zm12-1c3 2 3 6 0 8zm2-4c6 4 6 12 0 16l-1-2c4-3 4-9 0-12z', mute: 'M3 9h4l6-5v16l-6-5H3zm12 0l2-2 2.500 2.500L22 7l2 2-2.500 2.500L24 14l-2 2-2.500-2.500L17 16l-2-2 2.500-2.500z',
  key: 'M4 4h16l3 16H1zm4 3l-1 9h10l-1-9z', home: 'M12 2l11 10h-3v9h-6v-6h-4v6H4v-9H1z', leaf: 'M3 21C2 9 9 3 22 2c0 13-6 20-15 17l6-8-8 7z', close: 'M5 2l7 7 7-7 3 3-7 7 7 7-3 3-7-7-7 7-3-3 7-7-7-7z',
  check: 'M2 12l3-3 5 5L20 4l3 3-13 13z', lock: 'M6 10V7a6 6 0 0112 0v3h2v12H4V10zm3 0h6V7a3 3 0 00-6 0z', arrow: 'M12 1l8 20-8-5-8 5z', link: 'M2 9c6-6 14-6 20 0l-2.500 2.500c-4-4-11-4-15 0zm4.500 4.500c3-3 8-3 11 0L12 20z', off: 'M12 2l11 19H1zm-1.500 6v6h3V8zm0 8v3h3v-3z', back: 'M11 3v5h11v8H11v5L1 12z',
};
export const g = (name: string): string => `<svg class="g" viewBox="0 0 24 24" fill-rule="evenodd" aria-hidden="true"><path d="${G[name]}"/></svg>`;
export const esc = (t: string): string => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const hex = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
export const ribbon = (title: string): string => `<div class="ribbon">${g('leaf')}<h1>${title}</h1>${g('leaf')}</div>`;
export const btn = (act: string, label: string, cls = '', more = ''): string => `<button class="btn ${cls}" data-do="${act}" ${more}>${label}</button>`;

/** What the hero's game tells the tablet, twice a second and whenever it changes. */
export interface Told {
  t: 'hero'; phase: 'lobby' | 'play' | 'pause' | 'panel' | 'over'; hp: number; max: number; known: boolean;
  /** Seconds left for each ability, how full the ultimate is (0..1), whether something is about to bite, and whether the hero has a shield. */
  cd: Partial<Record<SpellId, number>>; ult: number; warn: boolean; shield: boolean;
}
/** What the tablet sends: it's here (every second), an ability, a signal. */
export type Asked = { t: 'here'; kind: FamiliarKind; ready: boolean } | { t: 'cast'; id: SpellId | 'ult'; n: number } | { t: 'ping'; k: string } | { t: 'bye' };
export const line = new BroadcastChannel('elf-and-crab:ui-prototype');
export const CODE = 'MOSS';
export const send = (m: Told | Asked): void => line.postMessage(m);
