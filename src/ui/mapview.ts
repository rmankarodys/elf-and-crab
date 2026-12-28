import { glyph } from './frame';

/** The painted map of the land, whole, as large as the screen lets it be. */
export class MapView {
  private readonly el: HTMLElement;

  constructor(root: HTMLElement, onClose: () => void) {
    this.el = document.createElement('div');
    this.el.className = 'map-view ec';
    this.el.hidden = true;
    this.el.tabIndex = -1;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-modal', 'true');
    this.el.setAttribute('aria-label', 'Map of the land');
    this.el.innerHTML = `<figure><img alt="A painted map of the land, from Udech in the south, through the Woodland, up to the Ash King’s Lair"><button type="button" class="ec-x" aria-label="Close" title="Close (F)">${glyph('x')}</button></figure>`;
    root.append(this.el);
    // Clicks stay in here (they mustn't shoot, steer or unpause); one anywhere puts the map away.
    for (const type of ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend', 'mousedown'] as const)
      this.el.addEventListener(type, (e) => e.stopPropagation(), { passive: type.startsWith('touch') });
    this.el.addEventListener('click', onClose);
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  open(): void {
    // (Fetched only once there's someone to look at it.)
    this.el.querySelector('img')!.src = `${import.meta.env.BASE_URL}art/world-map.webp`;
    this.el.hidden = false;
    this.el.focus({ preventScroll: true });
  }

  close(): void {
    if (this.el.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    this.el.hidden = true;
  }
}
