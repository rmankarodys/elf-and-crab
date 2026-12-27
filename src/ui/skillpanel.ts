import { pics, GOLD, STAMINA } from './icon';
import { menuIcon } from './menuIcons';
import { HEROES, RACES, type HeroClass } from '../game/heroes';
import { MAX_LEVEL, type LearnBlock } from '../game/progression';
import { KITS, SKILLS, ULTIMATE_LEVEL, type HeroSkill, type SkillId } from '../game/skills';

/** What the panel shows (the hero's browser fills it from the run's Leveling). */
export interface SkillView {
  hero: HeroClass;
  level: number;
  /** Way to the next level, 0..1. */
  progress: number;
  points: number;
  rank: (id: SkillId) => number;
  block: (id: SkillId) => LearnBlock | null;
  /** The merchant's respec: its price, and whether it can be done now (at the camp, with the gold). */
  respec: { cost: number; here: boolean; affordable: boolean; anySpent: boolean };
}

const KIND = { active: 'active', passive: 'always on', ultimate: 'ultimate' };
const WHY: Record<LearnBlock, string> = {
  'no-points': 'Level up for another point',
  maxed: 'Mastered',
  'too-early': `Opens at level ${ULTIMATE_LEVEL}`,
  'in-a-row': 'Raised last time: pick another first',
  'not-in-kit': '',
};

/**
 * The hero's skills (T, or its button beside the gem): a card for each, with what every level does. A click on
 * a card that can grow spends a point. At the merchant's camp the points can be reset for gold.
 */
export class SkillPanel {
  onLearn?: (id: SkillId) => void;
  onRespec?: () => void;
  onClose?: () => void;
  private readonly el: HTMLElement;
  private view: SkillView | null = null;
  private key = '';

  constructor(root: HTMLElement) {
    root.insertAdjacentHTML('beforeend', '<div class="tree-panel" hidden></div>');
    this.el = root.querySelector<HTMLElement>('.tree-panel')!;
    // Clicks inside stay inside (they mustn't shoot or unpause).
    for (const type of ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend', 'mousedown'] as const)
      this.el.addEventListener(type, (e) => e.stopPropagation(), { passive: type.startsWith('touch') });
    this.el.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-tree-close]')) {
        this.close();
        this.onClose?.();
        return;
      }
      if (t.closest('[data-respec]:not([disabled])')) {
        this.onRespec?.();
        return;
      }
      const card = t.closest<HTMLElement>('[data-skill]:not([disabled])');
      if (card) this.onLearn?.(card.dataset.skill as SkillId);
    });
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  open(): void {
    this.el.hidden = false;
    this.render(true);
  }

  close(): void {
    this.el.hidden = true;
  }

  update(view: SkillView): void {
    this.view = view;
    if (this.isOpen) this.render(false);
  }

  private render(force: boolean): void {
    const v = this.view;
    if (!v) return;
    const kit = KITS[v.hero];
    const key = JSON.stringify([v.hero, v.level, v.points, Math.round(v.progress * 100), v.respec, kit?.map((id) => [v.rank(id), v.block(id)])]);
    if (!force && key === this.key) return;
    this.key = key;
    const hero = HEROES[v.hero];
    const first = v.level === 1 && v.points > 0;
    const head = `<div class="tree-head">
        <h2>${first ? 'Choose your first skill' : `${menuIcon('skills')} Skills`}</h2>
        <span class="tree-who">${pics(hero.icon)} ${hero.name} · level ${v.level}${v.level >= MAX_LEVEL ? ' (max)' : ` · ${Math.round(v.progress * 100)}% to ${v.level + 1}`} · ${RACES[hero.race].perk}</span>
        ${kit ? `<span class="tree-points${v.points ? ' some' : ''}">${v.points} point${v.points === 1 ? '' : 's'} to spend</span>` : ''}
        <button type="button" class="bag-close" data-tree-close title="Close (T / Esc)">✕</button>
      </div>`;
    if (!kit) {
      this.el.innerHTML = `${head}<p class="tree-soon">The ${hero.name}’s new skills are still being made. Until then the first ones are ready from the start.</p>`;
      return;
    }
    const respec = v.respec.here
      ? `<button type="button" class="tree-respec" data-respec ${v.respec.affordable && v.respec.anySpent ? '' : 'disabled'}>↺ Reset points · ${v.respec.cost} ${GOLD}</button>`
      : `<span class="tree-respec-note">One point each level. The same skill can’t grow twice in a row.</span>`;
    this.el.innerHTML = `${head}<div class="skill-cards">${kit.map((id) => this.cardHtml(SKILLS[id], v)).join('')}</div><div class="tree-foot">${respec}</div>`;
  }

  private cardHtml(s: HeroSkill, v: SkillView): string {
    const rank = v.rank(s.id);
    const block = v.block(s.id);
    const cd = s.cooldown.length ? s.cooldown[Math.max(0, Math.min(rank, s.levels.length) - 1)] : 0;
    const cost = s.kind === 'passive' ? 'no stamina' : `${STAMINA.repeat(s.cost)} · ${cd} s`;
    const lines = s.levels.map((l, i) => `<li class="${i < rank ? 'have' : i === rank ? 'next' : ''}"><b>${i + 1}</b><span>${l}</span></li>`).join('');
    return `<button type="button" class="skill-card ${s.kind}${rank ? ' has' : ''}${block ? '' : ' open'}" data-skill="${s.id}" ${block ? 'disabled' : ''}>
        <span class="skill-top"><span class="skill-icon">${pics(s.icon)}</span><span class="skill-name">${s.name}<small>${KIND[s.kind]} · ${cost}</small></span></span>
        <span class="skill-text">${s.description}</span>
        <ul>${lines}</ul>
        <span class="skill-act">${block ? WHY[block] : rank ? `Raise to level ${rank + 1}` : 'Learn'}</span>
      </button>`;
  }
}
