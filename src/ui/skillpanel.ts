import { btn, glyph, leafLine, Sheet } from './frame';
import { pics, GOLD, STAMINA, STAR } from './icon';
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
  /** The names of the four skills' keys. */
  keys: string[];
  rank: (id: SkillId) => number;
  block: (id: SkillId) => LearnBlock | null;
  /** The merchant's respec: its price, and whether it can be done now (at the camp, with the gold). */
  respec: { cost: number; here: boolean; affordable: boolean; anySpent: boolean };
}

const WHY: Record<LearnBlock, string> = {
  'no-points': 'Level up for another point',
  maxed: 'Mastered',
  'too-early': `Opens at level ${ULTIMATE_LEVEL}`,
  'in-a-row': 'You raised this one last. Raise another first.',
  'not-in-kit': '',
};

/**
 * The hero's skills (T, or its button beside the gem): the four, and on the parchment all that the chosen one
 * does as it grows. One button spends a point. At the merchant's camp the points can be had back for gold.
 */
export class SkillPanel {
  onLearn?: (id: SkillId) => void;
  onRespec?: () => void;
  onClose?: () => void;
  private readonly sheet: Sheet;
  private view: SkillView | null = null;
  private key = '';
  private sel: SkillId | null = null;

  constructor(root: HTMLElement) {
    this.sheet = new Sheet(root, 'skill-panel', () => {
      this.close();
      this.onClose?.();
    });
    this.sheet.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button');
      if (!b || b.disabled) return;
      if (b.dataset.skill) {
        this.sel = b.dataset.skill as SkillId;
        this.render(false);
      } else if ('learn' in b.dataset && this.sel) this.onLearn?.(this.sel);
      else if ('respec' in b.dataset) this.onRespec?.();
    });
  }

  get isOpen(): boolean {
    return this.sheet.isOpen;
  }

  open(): void {
    const v = this.view;
    const kit = v && KITS[v.hero];
    // What can grow now is looked at first.
    if (v && kit) this.sel = kit.find((id) => !v.block(id)) ?? (this.sel && kit.includes(this.sel) ? this.sel : kit[0]);
    this.sheet.open();
    this.render(true);
  }

  close(): void {
    this.sheet.close();
  }

  update(view: SkillView): void {
    this.view = view;
    if (this.isOpen) this.render(false);
  }

  private render(force: boolean): void {
    const v = this.view;
    if (!v) return;
    const kit = KITS[v.hero];
    const key = JSON.stringify([v.hero, v.level, v.points, Math.round(v.progress * 100), v.respec, v.keys, this.sel, kit.map((id) => [v.rank(id), v.block(id)])]);
    if (!force && key === this.key) return;
    this.key = key;
    const hero = HEROES[v.hero];
    const top = v.level >= MAX_LEVEL;
    const pills = `<span class="pill">${pics(hero.icon)} Level ${v.level}<small>${top ? 'the highest' : `${Math.round(v.progress * 100)}% to ${v.level + 1}`}</small></span><span class="pill${v.points ? ' some' : ''}">${STAR} ${v.points} ${v.points === 1 ? 'point' : 'points'} to spend</span>`;
    const body = `<div class="tabs">${pills}<small>${RACES[hero.race].perk}</small></div><div class="skill-grid">${kit.map((id, i) => this.card(SKILLS[id], v, v.keys[i])).join('')}${this.details(SKILLS[this.sel && kit.includes(this.sel) ? this.sel : kit[0]], v)}</div>`;
    const respec = v.respec.here ? btn('data-respec', `Take all points back · ${GOLD} ${v.respec.cost}`, 'small', !v.respec.affordable || !v.respec.anySpent) : '';
    this.sheet.draw(v.level === 1 && v.points ? 'Choose your first skill' : 'Skills', body, respec);
  }

  private card(s: HeroSkill, v: SkillView, k: string): string {
    const n = v.rank(s.id);
    const on = this.sel === s.id;
    return `<button type="button" class="skill ${s.kind}${n ? '' : ' none'}${on ? ' sel' : ''}" data-skill="${s.id}" aria-pressed="${on}">
      <span class="ic">${pics(s.icon)}${v.block(s.id) ? '' : '<span class="can">+</span>'}</span><b>${s.name}</b>
      <span class="pips" aria-label="Rank ${n} of ${s.levels.length}">${s.levels.map((_, i) => `<i class="${i < n ? 'f' : ''}"></i>`).join('')}</span>
      <small>${s.kind === 'passive' ? 'Always on' : `<kbd>${k}</kbd> ${STAMINA.repeat(s.cost)}`}</small>
      <span class="next">${n < s.levels.length ? `Next: ${s.levels[n]}` : 'Mastered'}</span></button>`;
  }

  private details(s: HeroSkill, v: SkillView): string {
    const n = v.rank(s.id);
    const block = v.block(s.id);
    // (No more points come at the highest level.)
    const why = block === 'no-points' && v.level >= MAX_LEVEL ? 'All your points are spent' : block === 'no-points' ? `Next point at level ${v.level + 1}` : block ? WHY[block] : '';
    const wait = s.cooldown.length ? `${s.cooldown[Math.max(0, Math.min(n, s.cooldown.length) - 1)]} s between uses` : '';
    const about = s.kind === 'passive' ? 'Always on' : `${s.kind === 'ultimate' ? 'Ultimate · ' : ''}${s.cost} stamina${wait ? ` · ${wait}` : ''}`;
    return `<div class="paper inspect"><div class="read" data-scroll="read"><h3>${s.name}</h3><p class="small">${about}</p><p>${s.description}</p>${leafLine}
      <ul class="ranks">${s.levels.map((l, i) => `<li class="${i < n ? 'got' : ''}${i === n - 1 ? ' now' : ''}"><i>${i < n ? glyph('check') : i + 1}</i><span>${l}</span></li>`).join('')}</ul></div>
      ${btn('data-learn', n >= s.levels.length ? 'Mastered' : n ? `Raise to rank ${n + 1}` : 'Learn', 'primary', !!block)}${why ? `<p class="why">${why}</p>` : ''}</div>`;
  }
}
