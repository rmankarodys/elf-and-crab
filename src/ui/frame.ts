/** The parts every framed menu shares (looks in frame.css; rules in docs/requirements/interface.md). */

const GLYPHS = {
  clock: 'M12 1a11 11 0 100 22 11 11 0 000-22zm-1.500 5h3v5.200l4 2.300-1.500 2.600-5.500-3.200z',
  play: 'M6 3l15 9-15 9z',
  key: 'M4 4h16l3 16H1zm4 3l-1 9h10l-1-9z',
  home: 'M12 2l11 10h-3v9h-6v-6h-4v6H4v-9H1z',
  check: 'M2 12l3-3 5 5L20 4l3 3-13 13z',
  link: 'M2 9c6-6 14-6 20 0l-2.5 2.5c-4-4-11-4-15 0zm4.5 4.5c3-3 8-3 11 0L12 20z',
  off: 'M12 2l11 19H1zm-1.5 6v6h3V8zm0 8v3h3v-3z',
  back: 'M11 3v5h11v8H11v5L1 12z',
  to: 'M13 3v5H2v8h11v5l10-9z',
  undo: 'M9 2v5h6a7 7 0 0 1 0 14H6v-4h9a3 3 0 0 0 0-6H9v5L1 9z',
  x: 'M5 2l7 7 7-7 3 3-7 7 7 7-3 3-7-7-7 7-3-3 7-7-7-7z',
  people: 'M8 11a4 4 0 100-8 4 4 0 000 8zm8 0a4 4 0 100-8 4 4 0 000 8zM1 21c0-5 3-8 7-8 2 0 3 .6 4 1.700C13 13.600 14 13 16 13c4 0 7 3 7 8z',
  shield: 'M12 2l9 3v7c0 5-4 8.500-9 10-5-1.500-9-5-9-10V5z',
  book: 'M2 4c4-1 7-.5 9 1.500V21c-2-2-5-2.500-9-1.500zm20 0c-4-1-7-.5-9 1.500V21c2-2 5-2.500 9-1.500z',
  sound: 'M3 9h4l6-5v16l-6-5H3zm12-1c3 2 3 6 0 8zm2-4c6 4 6 12 0 16l-1-2c4-3 4-9 0-12z',
  mute: 'M3 9h4l6-5v16l-6-5H3zm12 0l2-2 2.500 2.500L22 7l2 2-2.500 2.500L24 14l-2 2-2.500-2.500L17 16l-2-2 2.500-2.500z',
  full: 'M3 3h7v3H6v4H3zM14 3h7v7h-3V6h-4zM3 14h3v4h4v3H3zM18 14h3v7h-7v-3h4z',
  unfull: 'M7 3h3v7H3V7h4zM14 3h3v4h4v3h-7zM3 14h7v7H7v-4H3zM14 14h7v3h-4v4h-3z',
  gear: 'M9.9 4.3L10.3 1.1L13.7 1.1L14.1 4.3L16.0 5.1L18.5 3.1L20.9 5.5L18.9 8.0L19.7 9.9L22.9 10.3L22.9 13.7L19.7 14.1L18.9 16.0L20.9 18.5L18.5 20.9L16.0 18.9L14.1 19.7L13.7 22.9L10.3 22.9L9.9 19.7L8.0 18.9L5.5 20.9L3.1 18.5L5.1 16.0L4.3 14.1L1.1 13.7L1.1 10.3L4.3 9.9L5.1 8.0L3.1 5.5L5.5 3.1L8.0 5.1zM12 8a4 4 0 100 8 4 4 0 000-8z',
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

/**
 * A framed window over the game: the bag, the merchant, skills, magic. Its frame stays while what's in it is
 * drawn anew, so the focus and the scrolling stay where they were (parts that scroll carry `data-scroll`).
 */
export class Sheet {
  readonly el: HTMLElement;
  private readonly panel: HTMLElement;
  private readonly body: HTMLElement;
  private readonly acts: HTMLElement;
  private readonly title: HTMLElement;
  private readonly x: HTMLElement;

  constructor(root: HTMLElement, name: string, onX: () => void) {
    this.el = document.createElement('div');
    this.el.className = `ec-sheet ec ec-wrap ${name}`;
    this.el.hidden = true;
    this.el.innerHTML = `<section class="ec-panel" role="dialog" aria-modal="true" tabindex="-1">${ribbon('')}<button type="button" class="ec-x" aria-label="Close" title="Close (Esc)">${glyph('x')}</button><div class="ec-body" data-scroll="body"></div><div class="ec-acts"></div></section>`;
    root.append(this.el);
    const $ = (q: string) => this.el.querySelector<HTMLElement>(q)!;
    [this.panel, this.body, this.acts, this.title, this.x] = [$('.ec-panel'), $('.ec-body'), $('.ec-acts'), $('h2'), $('.ec-x')];
    this.x.addEventListener('click', onX);
    // Taps and clicks stay in here (they mustn't shoot, steer or unpause), and so do the keys that press its buttons.
    for (const type of ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend', 'mousedown'] as const)
      this.el.addEventListener(type, (e) => e.stopPropagation(), { passive: type.startsWith('touch') });
    this.el.addEventListener('keydown', (e) => {
      trapTab(this.panel, e);
      if (['Enter', 'NumpadEnter', 'Space'].includes(e.code)) e.stopPropagation();
    });
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  open(): void {
    if (this.isOpen) return;
    this.el.hidden = false;
    this.panel.focus({ preventScroll: true });
  }

  close(): void {
    if (this.el.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    this.el.hidden = true;
  }

  /** `closable`: with the ✕ in its corner. */
  draw(title: string, body: string, acts = '', closable = true): void {
    const was = document.activeElement;
    const inside = this.panel.contains(was);
    const mark = inside && was !== this.panel ? [...was!.attributes].filter((a) => a.name.startsWith('data-')).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join('') : '';
    const scrolled = [...this.panel.querySelectorAll<HTMLElement>('[data-scroll]')].map((e) => [e.dataset.scroll!, e.scrollTop] as const);
    this.title.textContent = title;
    this.panel.setAttribute('aria-label', title);
    this.body.innerHTML = body;
    this.acts.innerHTML = acts;
    this.x.hidden = !closable;
    for (const [name, top] of scrolled) if (top) this.panel.querySelector<HTMLElement>(`[data-scroll="${name}"]`)?.scrollTo(0, top);
    if (!inside || this.panel.contains(document.activeElement)) return;
    const again = mark ? this.panel.querySelector<HTMLElement>(`button${mark}:not(:disabled)`) : null;
    (again ?? this.panel).focus({ preventScroll: true });
  }
}

/** A button in the frame's look. */
export const btn = (attr: string, text: string, look = '', off = false): string => `<button type="button" class="ec-btn ${look}" ${attr} ${off ? 'disabled' : ''}>${text}</button>`;
/** The line under a heading on parchment. */
export const leafLine = `<div class="leaf">${glyph('leaf')}</div>`;
