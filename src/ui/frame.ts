/** The parts every framed menu shares (looks in frame.css; rules in docs/requirements/interface.md). */

const GLYPHS = {
  play: 'M6 3l15 9-15 9z',
  key: 'M4 4h16l3 16H1zm4 3l-1 9h10l-1-9z',
  home: 'M12 2l11 10h-3v9h-6v-6h-4v6H4v-9H1z',
  check: 'M2 12l3-3 5 5L20 4l3 3-13 13z',
  link: 'M2 9c6-6 14-6 20 0l-2.5 2.5c-4-4-11-4-15 0zm4.5 4.5c3-3 8-3 11 0L12 20z',
  off: 'M12 2l11 19H1zm-1.5 6v6h3V8zm0 8v3h3v-3z',
  leaf: 'M3 21C2 9 9 3 22 2c0 13-6 20-15 17l6-8-8 7z',
};
export const glyph = (name: keyof typeof GLYPHS): string => `<svg class="ec-g" viewBox="0 0 24 24" fill-rule="evenodd" aria-hidden="true"><path d="${GLYPHS[name]}"/></svg>`;

/** The title on its ribbon, across the frame's top edge. */
export const ribbon = (title: string, attr = ''): string => `<div class="ec-ribbon">${glyph('leaf')}<h2 ${attr}>${title}</h2>${glyph('leaf')}</div>`;

/** Keeps Tab inside an open frame: from its last button to its first, and back in from anywhere else. */
export function trapTab(frame: HTMLElement, e: KeyboardEvent): void {
  if (e.key !== 'Tab') return;
  const all = [...frame.querySelectorAll<HTMLElement>('button:not(:disabled), input, [href]')].filter((b) => b.offsetParent);
  if (!all.length) return;
  const at = all.indexOf(document.activeElement as HTMLElement);
  if (at > 0 && at < all.length - 1) return;
  if (at === 0 && !e.shiftKey && all.length > 1) return;
  if (at > 0 && e.shiftKey) return;
  e.preventDefault();
  (e.shiftKey ? all[all.length - 1] : all[0]).focus();
}
