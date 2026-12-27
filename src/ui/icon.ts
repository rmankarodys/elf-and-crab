import atlasUrl from '../assets/icons.webp';
import { ICON_CELL, ICON_COLS, ICON_ROWS } from '../iconNames';
import { ICON_CHARS, ico, iconIndex } from '../icons';

/** Draws the painted icons (src/icons.ts) on the page and on canvases, all out of one picture. */
const place = (i: number) => `${((i % ICON_COLS) / (ICON_COLS - 1)) * 100}% ${(Math.floor(i / ICON_COLS) / (ICON_ROWS - 1)) * 100}%`;

/** `html` with every icon character as a picture. (An element of its own: rules for `i` and `span` leave it alone.) */
export function pics(html: string): string {
  return html.replace(ICON_CHARS, (ch) => `<x-ico style="background-position:${place(iconIndex(ch))}"></x-ico>`);
}
export const GOLD = pics(ico('items/gold'));
export const STAR = pics(ico('items/star'));
export const STAMINA = pics(ico('items/stamina'));

const shown = new WeakMap<Element, string>();
/** Puts plain text with icons into `el` (nothing in it is read as HTML). Does nothing if it's there already. */
export function write(el: Element, text: string): void {
  if (shown.get(el) === text) return;
  shown.set(el, text);
  const parts: (string | Node)[] = [];
  let from = 0;
  for (const m of text.matchAll(ICON_CHARS)) {
    if (m.index > from) parts.push(text.slice(from, m.index));
    const pic = document.createElement('x-ico');
    pic.style.backgroundPosition = place(iconIndex(m[0]));
    parts.push(pic);
    from = m.index + 1;
  }
  if (from < text.length) parts.push(text.slice(from));
  el.replaceChildren(...parts);
}

let atlas: HTMLImageElement | null = null;
/** Draws icon `ch` in a square of `size` about (x, y); `later` runs once the picture is in, if it isn't yet. */
export function drawIcon(ctx: CanvasRenderingContext2D, ch: string, x: number, y: number, size: number, later?: () => void): void {
  const i = iconIndex(ch);
  if (i < 0) return;
  if (!atlas) {
    atlas = new Image();
    atlas.src = atlasUrl;
  }
  const draw = () => ctx.drawImage(atlas!, (i % ICON_COLS) * ICON_CELL, Math.floor(i / ICON_COLS) * ICON_CELL, ICON_CELL, ICON_CELL, x - size / 2, y - size / 2, size, size);
  if (atlas.complete && atlas.naturalWidth) draw();
  else if (later) atlas.addEventListener('load', () => (draw(), later()), { once: true });
}
