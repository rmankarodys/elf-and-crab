import { pics } from './icon';
import type { QuestEntry } from '../game/questLog';
import { menuIcon } from './menuIcons';

const rewards = (e: QuestEntry) => (e.reward.length ? `<div class="q-reward">${e.reward.map((r) => `<span>${pics(r)}</span>`).join('')}</div>` : '');
/** Seconds a quest just won stays on the tracker. */
const DONE_SHOWN = 8;
/** Other quests under way, named under the one tracked. */
const OTHERS = 2;

/** The hero's quests on screen: the tracker under the level bar, and the log (J). */
export class QuestPanel {
  onClose?: () => void;
  /** Point the way to this quest (null: to whichever is nearest). */
  onTrack?: (id: string | null) => void;
  private readonly el: HTMLElement;
  private readonly tracker: HTMLElement;
  private key = '';
  private trackKey = '';
  /** Quests seen under way, and when those won since then were won. */
  private readonly open = new Set<string>();
  private readonly won = new Map<string, number>();

  constructor(root: HTMLElement, under: HTMLElement) {
    under.insertAdjacentHTML('beforeend', '<div class="q-track" hidden></div>');
    this.tracker = under.querySelector('.q-track')!;
    root.insertAdjacentHTML('beforeend', '<div class="tree-panel quest-panel" hidden></div>');
    this.el = root.querySelector('.quest-panel')!;
    for (const type of ['pointerdown', 'pointerup', 'click', 'touchstart', 'touchend', 'mousedown'] as const)
      this.el.addEventListener(type, (e) => e.stopPropagation(), { passive: type.startsWith('touch') });
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('button');
      if (!b) return;
      if ('close' in b.dataset) {
        this.close();
        this.onClose?.();
      } else if (b.dataset.track !== undefined) this.onTrack?.(b.dataset.track || null);
    });
  }

  get isOpen(): boolean {
    return !this.el.hidden;
  }

  show(): void {
    this.el.hidden = false;
    this.key = '';
  }

  close(): void {
    this.el.hidden = true;
  }

  /** A new level: nothing under way. */
  reset(): void {
    this.open.clear();
    this.won.clear();
    this.trackKey = '';
    this.tracker.hidden = true;
  }

  /** The tracker: the tracked quest with the way there, those just won, and the names of the others. */
  track(list: readonly QuestEntry[], tracked: QuestEntry | null, metres: number, turn: number, now: number): void {
    for (const e of list) {
      if (e.state === 'active') this.open.add(e.id);
      else if (e.state === 'done' && this.open.delete(e.id)) this.won.set(e.id, now);
    }
    const done = list.filter((e) => now - (this.won.get(e.id) ?? -Infinity) < DONE_SHOWN);
    const others = list.filter((e) => e.state === 'active' && e !== tracked);
    const far = Math.round(metres);
    const key = JSON.stringify([done.map((e) => e.id), tracked?.id, tracked?.task, far, others.map((e) => e.id)]);
    if (key !== this.trackKey) {
      this.trackKey = key;
      this.tracker.hidden = !tracked && !done.length;
      const way = tracked?.at ? `<span class="q-way">${far > 4 ? `<i class="q-arrow"><svg viewBox="0 0 20 20"><path d="M10 1.5 17 17 10 13.4 3 17Z"/></svg></i>${far} m` : 'here'}</span>` : '';
      this.tracker.innerHTML =
        done.map((e) => `<div class="q-now won"><span class="q-icon">${pics(e.icon)}</span><div><b>${e.name}</b><p>✓ ${e.task}</p>${rewards(e)}</div></div>`).join('') +
        (tracked ? `<div class="q-now"><span class="q-icon">${pics(tracked.icon)}</span><div><b>${tracked.name}</b>${way}<p>${tracked.task}</p></div></div>` : '') +
        (others.length ? `<div class="q-more">${others.slice(0, OTHERS).map((e) => `<span>${pics(e.icon)} ${e.name}</span>`).join('')}${others.length > OTHERS ? `<span>+${others.length - OTHERS} more</span>` : ''}</div>` : '');
    }
    this.tracker.querySelector<HTMLElement>('.q-arrow')?.style.setProperty('rotate', `${Math.round(turn)}deg`);
  }

  /** The log. `picked`: the quest the player chose to track, if they did. */
  update(level: string, list: readonly QuestEntry[], tracked: QuestEntry | null, picked: string | null): void {
    if (this.el.hidden) return;
    const key = JSON.stringify([level, list.map((e) => [e.id, e.state, e.task]), tracked?.id, picked]);
    if (key === this.key) return;
    this.key = key;
    const of = (s: QuestEntry['state']) => list.filter((e) => e.state === s);
    const card = (e: QuestEntry) => {
      const on = e === tracked;
      const said = (t: string) => `<span class="q-state">${t}</span>`;
      const side = e.state !== 'active' ? said(e.state === 'done' ? '✓ Done' : 'Too late') : on && !picked ? said('Tracked') : `<button type="button" class="spell-act${on ? '' : ' go'}" data-track="${on ? '' : e.id}">${on ? 'Stop tracking' : 'Track'}</button>`;
      return `<div class="q-card ${e.state}${on ? ' on' : ''}"><span class="q-icon">${pics(e.icon)}</span><div class="q-text"><b>${e.name}</b><p>${e.task}</p>${rewards(e)}</div>${side}</div>`;
    };
    const hidden = of('hidden').length;
    const none = list.length ? '' : '<p class="q-none">There are no quests here. The way leads on.</p>';
    this.el.innerHTML = `<div class="tree-head"><h2>${menuIcon('quests')} Quests</h2><span class="tree-who">${level}</span>${list.length ? `<span class="tree-points">${of('done').length} of ${list.length} done</span>` : ''}<button type="button" class="bag-close" data-close title="Close (J / Esc)">✕</button></div>
      <div class="q-list">${[...of('active'), ...of('done'), ...of('missed')].map(card).join('')}${hidden ? `<div class="q-card hidden-one"><span class="q-icon">?</span><div class="q-text"><b>${hidden} still to find</b><p>Look around: the blue diamonds on the map (M) are places worth a visit.</p></div></div>` : ''}${none}</div>`;
  }
}
