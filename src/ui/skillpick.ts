import { pics } from './icon';
import type { SkillId } from '../game/skills';
import { SKILLS } from '../game/skills';

export interface SkillChoice {
  slot: number;
  id: SkillId;
  /** Its key's name. */
  key: string;
}

/** The first skill of a run: a small strip over the skill bar. The game goes on under it; the skill's own key (or a tap) picks. */
export class SkillPick {
  onPick?: (slot: number) => void;
  private readonly el: HTMLElement;
  private shown = '';

  constructor(root: HTMLElement, touch: boolean) {
    root.insertAdjacentHTML('beforeend', `<div class="skill-pick${touch ? ' touch' : ''}" hidden></div>`);
    this.el = root.querySelector('.skill-pick')!;
    this.el.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-pick]');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      this.onPick?.(Number(b.dataset.pick));
    });
  }

  /** null: puts it away. */
  show(choices: readonly SkillChoice[] | null): void {
    const key = choices?.map((c) => c.id + c.key).join() ?? '';
    if (key === this.shown) return;
    this.shown = key;
    this.el.hidden = !choices?.length;
    if (!choices) return;
    this.el.innerHTML = `<b>Pick a skill</b><div>${choices
      .map(({ slot, id, key: k }) => {
        const s = SKILLS[id];
        return `<button type="button" data-pick="${slot}"><kbd>${k}</kbd><i>${pics(s.icon)}</i><span>${s.name}<small>${s.levels[0]}</small></span></button>`;
      })
      .join('')}</div>`;
  }
}
