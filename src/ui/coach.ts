/** One line that teaches something while playing (lessons.ts). */
export class Coach {
  private readonly el: HTMLElement;
  private shown = '';

  constructor(root: HTMLElement) {
    root.insertAdjacentHTML('beforeend', '<div class="coach" role="status" hidden></div>');
    this.el = root.querySelector('.coach')!;
  }

  /** '': puts it away. */
  show(html: string): void {
    if (html === this.shown) return;
    this.shown = html;
    this.el.hidden = !html;
    if (html) this.el.innerHTML = html;
  }
}
