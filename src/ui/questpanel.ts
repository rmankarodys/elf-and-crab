import { pics } from './icon';
import type { QuestEntry } from '../game/questLog';
import { btn, glyph, Sheet } from './frame';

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
  private readonly sheet: Sheet;
  private readonly tracker: HTMLElement;
  private key = '';
  private trackKey = '';
  /** Quests seen under way, and when those won since then were won. */
  private readonly open = new Set<string>();
  private readonly won = new Map<string, number>();

  constructor(root: HTMLElement, under: HTMLElement) {
    under.insertAdjacentHTML('beforeend', '<div class="q-track" hidden></div>');
    this.tracker = under.querySelector('.q-track')!;
    this.sheet = new Sheet(root, 'quest-panel', () => this.onClose?.());
    this.sheet.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-track]');
      if (b) this.onTrack?.(b.getAttribute('aria-pressed') === 'true' ? null : b.dataset.track!);
    });
  }

  get isOpen(): boolean {
    return this.sheet.isOpen;
  }

  show(): void {
    this.sheet.open();
    this.key = '';
  }

  close(): void {
    this.sheet.close();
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

  /** The log. `picked`: the quest the player chose to track, if they did (else it's the nearest); `hero`: where they stand. */
  update(level: string, list: readonly QuestEntry[], tracked: QuestEntry | null, picked: string | null, hero: { x: number; z: number }): void {
    if (!this.sheet.isOpen) return;
    const far = (e: QuestEntry) => (e.at ? Math.round(Math.hypot(e.at.x - hero.x, e.at.z - hero.z)) : null);
    const key = JSON.stringify([level, list.map((e) => [e.id, e.state, e.task, e.state === 'active' && far(e)]), tracked?.id, picked]);
    if (key === this.key) return;
    this.key = key;
    const of = (s: QuestEntry['state']) => list.filter((e) => e.state === s);
    const row = (e: QuestEntry) => {
      const on = e === tracked;
      const m = e.state === 'active' ? far(e) : null;
      const way = m === null ? '' : ` · <b class="far">${m > 4 ? `${m} m` : 'here'}</b>`;
      const mine = on && e.id === picked;
      const side =
        e.state === 'active'
          ? btn(`data-track="${e.id}" aria-pressed="${mine}"`, mine ? `${glyph('check')}Tracked` : 'Track', 'small') + (on && !picked ? '<small>Shown now</small>' : '')
          : `<span class="on-now${e.state === 'done' ? '' : ' late'}">${e.state === 'done' ? `${glyph('check')}Done` : 'Too late'}</span>`;
      return `<div class="ec-row${on ? ' sel' : ''}${e.state === 'active' ? '' : ' past'}"><span class="ic">${pics(e.icon)}</span><div><b>${e.name}</b><p>${e.task}${way}</p>${rewards(e)}</div><span class="end">${side}</span></div>`;
    };
    const hidden = of('hidden').length;
    const past = [...of('done'), ...of('missed')];
    const none = list.length ? '' : '<p class="ec-lede">There are no quests here. The way leads on.</p>';
    const find = hidden ? `<div class="ec-row find"><span class="ic">?</span><div><b>${hidden} still to find</b><p>Look around: the blue diamonds on the map (M) are places worth a visit.</p></div></div>` : '';
    this.sheet.draw('Quests', `<p class="quest-where">${level}${list.length ? ` · ${of('done').length} of ${list.length} done` : ''}</p><div class="ec-rows">${none}${of('active').map(row).join('')}${find}${past.length ? `<h3>Finished</h3>${past.map(row).join('')}` : ''}</div>`);
  }
}
