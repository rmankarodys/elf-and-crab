import { ico } from '../icons';
import { pics, GOLD, STAR, write } from './icon';
import { ribbon } from './frame';
import { POWER_UPS, type PowerUpType } from '../game/powerups';
import { ROOMS } from '../world/rooms';
import { enemyName } from '../game/enemies';

/** HUD pieces shared by the hero's screen and the familiar's tablet. */

/** The hero's health bar (HP out of max), shaded by how much is left. */
export function hpBarHtml(health: number, max: number): string {
  const hp = Math.max(0, Math.ceil(health));
  const pct = Math.max(0, Math.min(100, (hp / max) * 100));
  const tone = pct > 50 ? 'ok' : pct > 25 ? 'warn' : 'low';
  return `<div class="hp ${tone}"><span class="hp-heart">♥</span><div class="hp-track"><div class="hp-fill" style="width:${pct}%"></div></div><b>${hp}</b></div>`;
}

/** Team play on screen (both screens): the "Combo ×N" pop and the familiar's highlights card. */
export class TeamPops {
  private readonly comboEl: HTMLElement;
  private readonly cardEl: HTMLElement;
  private cardTimer = 0;

  constructor(root: HTMLElement) {
    root.insertAdjacentHTML('beforeend', '<div class="combo-pop ec" hidden></div><div class="hl-overlay ec ec-wrap" hidden></div>');
    this.comboEl = root.querySelector('.combo-pop')!;
    this.cardEl = root.querySelector('.hl-overlay')!;
    const close = (e: Event) => {
      e.stopPropagation();
      this.cardEl.hidden = true;
    };
    this.cardEl.addEventListener('pointerdown', close);
  }

  combo(chain: number): void {
    const el = this.comboEl;
    el.textContent = chain > 1 ? `⚡ Combo ×${chain}!` : '⚡ Combo!';
    el.classList.toggle('big', chain >= 3);
    el.hidden = false;
    el.classList.remove('pop');
    void el.offsetWidth; // restart the animation
    el.classList.add('pop');
  }

  card(c: Parameters<typeof highlightsHtml>[0]): void {
    this.cardEl.innerHTML = highlightsHtml(c);
    this.cardEl.hidden = false;
    clearTimeout(this.cardTimer);
    this.cardTimer = window.setTimeout(() => (this.cardEl.hidden = true), 9000);
  }
}

/** The familiar's highlights card (both screens). */
export function highlightsHtml(c: { name: string; emoji: string; heading: string; title: string; icon: string; stuns: number; saves: number; combos: number; gold: number; ultimates: number }): string {
  const row = (icon: string, label: string, n: number) => `<div class="hl-row${n ? '' : ' none'}"><span>${icon}</span><span>${label}</span><b>${n}</b></div>`;
  return `<section class="ec-panel">${ribbon('Highlights')}<div class="ec-body">
      <div class="hl-head"><span>${c.emoji}</span><div>${c.name}<small>${c.heading}</small></div></div>
      <div class="hl-title">${pics(c.icon)} ${c.title}</div>
      ${row('💫', 'Foes stunned, calmed or slowed', c.stuns)}
      ${row(pics(ico('powerups/shield')), 'Saves', c.saves)}
      ${row(pics(ico('schools/lightning')), 'Combos', c.combos)}
      ${row(GOLD, 'Gold picked up', c.gold)}
      ${row('🌟', 'Ultimates', c.ultimates)}
      <div class="hl-hint">Tap to close</div>
    </div></section>`;
}

/** Seconds a finished quest's line stays on the tracker. */
const DONE_SHOWN = 10;
const doneSince = new Map<string, number>();

/** The quest tracker: a line per quest (icon first, a few words); finished ones show a little while, then go. */
export function questTrackerHtml(lines: readonly { text: string; done: boolean }[], now = performance.now() / 1000): string {
  // Forget lines no longer on the list (a new level, a new run): the same quest done again shows again.
  for (const text of doneSince.keys()) if (!lines.some((l) => l.done && l.text === text)) doneSince.delete(text);
  return lines
    .filter((l) => {
      if (!l.done) return true;
      const since = doneSince.get(l.text) ?? doneSince.set(l.text, now).get(l.text)!;
      return now - since < DONE_SHOWN;
    })
    .map((l) => `<div class="quest-line${l.done ? ' done' : ''}">${pics(l.text)}</div>`)
    .join('');
}

/** The party's level and experience: a star with the level, and a thin bar to the next. */
export function xpBarHtml(level: number, progress: number, max: number): string {
  const pct = level >= max ? 100 : Math.max(0, Math.min(100, progress * 100));
  return `<div class="xp${level >= max ? ' maxed' : ''}" title="Party level ${level}${level >= max ? ' (max)' : ''}"><span class="xp-level">${STAR} ${level}</span><div class="xp-track"><div class="xp-fill" style="width:${pct}%"></div></div></div>`;
}

export function powerChipsHtml(list: { type: PowerUpType; remaining: number }[]): string {
  return list
    .map(({ type, remaining }) => {
      const def = POWER_UPS[type];
      const color = cssColor(def.color);
      const pct = Math.min(100, (remaining / def.duration) * 100);
      const low = remaining < 3 ? ' low' : '';
      return `<div class="chip${low}" style="--c:${color}" title="${def.label}"><span>${pics(def.icon)}</span><b>${Math.ceil(remaining)}</b><i style="width:${pct}%"></i></div>`;
    })
    .join('');
}

/** Key that changes only when the chips would visibly change (avoids DOM churn every frame). */
export function powerChipsKey(list: { type: PowerUpType; remaining: number }[]): string {
  return list.map((p) => `${p.type}:${Math.ceil(p.remaining * 4)}`).join('|');
}

export function waveText(wave: number, remaining: number): string {
  return wave === 0 ? 'Get ready…' : `Wave ${wave} · ${remaining} foe${remaining === 1 ? '' : 's'} left`;
}

export function cssColor(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function restartAnimation(el: HTMLElement, cls: string): void {
  el.classList.remove(cls);
  void el.offsetWidth; // reflow so the CSS animation plays again
  el.classList.add(cls);
}

/** How long (s) a big message stays: time to notice it and to read it, but never in the way for long. */
export const bannerTime = (text: string): number => Math.min(6, Math.max(3, 1.6 + text.trim().length * 0.07));

/** Big wave banner, small toast, and the red hurt vignette. */
export class Popups {
  private readonly bannerEl: HTMLElement;
  private readonly toastEl: HTMLElement;
  private readonly hurtEl: HTMLElement;
  private bannerTimer = 0;
  private toastTimer = 0;

  constructor(root: HTMLElement) {
    root.insertAdjacentHTML('beforeend', '<div class="hurt"></div><div class="banner ec"></div><div class="toast ec"></div>');
    this.hurtEl = root.querySelector('.hurt')!;
    this.bannerEl = root.querySelector('.banner')!;
    this.toastEl = root.querySelector('.toast')!;
  }

  banner(text: string): void {
    write(this.bannerEl, text);
    const time = bannerTime(this.bannerEl.textContent ?? '');
    this.bannerEl.style.setProperty('--time', `${time}s`);
    restartAnimation(this.bannerEl, 'show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => this.bannerEl.classList.remove('show'), time * 1000);
  }

  toast(text: string, color: number): void {
    write(this.toastEl, text);
    this.toastEl.style.color = cssColor(color);
    restartAnimation(this.toastEl, 'show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove('show'), 1400);
  }

  flashHurt(): void {
    restartAnimation(this.hurtEl, 'flash');
  }
}

/** A boss's health bar across the top of the screen. */
export class BossBar {
  private readonly el: HTMLElement;
  private readonly fill: HTMLElement;

  constructor(root: HTMLElement) {
    root.insertAdjacentHTML('beforeend', '<div class="boss-bar" hidden><span data-boss-name></span><div class="boss-track"><div class="boss-fill"></div></div></div>');
    this.el = root.querySelector('.boss-bar')!;
    this.fill = this.el.querySelector('.boss-fill')!;
    this.name = this.el.querySelector('[data-boss-name]')!;
  }
  private readonly name: HTMLElement;

  /** Shows the bar at hp/max with the boss's name, or hides it (null). */
  set(boss: { hp: number; max: number; name: string; r?: string } | null): void {
    this.el.hidden = !boss;
    if (!boss) return;
    this.fill.style.width = `${Math.max(0, (boss.hp / boss.max) * 100)}%`;
    const label = `${boss.name.includes('Bear') ? '🐻' : '👑'} ${boss.name}${boss.r ? `  —  🛡 ${boss.r}` : ''}`;
    write(this.name, label);
  }
}

function roomArtUrl(room: (typeof ROOMS)[number]): string {
  return `${import.meta.env.BASE_URL}art/${room.scene ?? room.art}.jpg`;
}

/** Full-screen fade to black between rooms, with the next room's intro card (its foes' illustration). */
export class Fade {
  private readonly el: HTMLElement;
  private readonly card: HTMLElement;
  private shown = -1;

  constructor(root: HTMLElement) {
    root.insertAdjacentHTML(
      'beforeend',
      `<div class="fade ec"><div class="room-card ec-panel">${ribbon('', 'class="rc-name"')}
         <img class="rc-art" alt="" />
         <div class="rc-text"><span class="rc-step pill"></span><p class="rc-who"></p></div>
         <p class="rc-skip">Tap or click to go on</p>
       </div></div>`,
    );
    this.el = root.querySelector('.fade')!;
    this.card = this.el.querySelector('.room-card')!;
    // The first room's art now; each next room's while the current one is played (preload()).
    this.preload(0);
  }

  private readonly fetched = new Set<number>();

  /** Fetches room `index`'s art ahead of time (once), so its card never waits on a half-loaded image. */
  preload(index: number): void {
    const room = ROOMS[index];
    if (!room || this.fetched.has(index)) return;
    this.fetched.add(index);
    new Image().src = roomArtUrl(room);
  }

  /** `card`: index of the room whose card to show on the black (-1: just black). */
  set(dark: boolean, card = -1): void {
    this.el.classList.toggle('on', dark);
    const show = dark && card >= 0;
    this.card.classList.toggle('on', show);
    if (!show || card === this.shown) return;
    this.shown = card;
    this.preload(card + 1); // the next room's art, ready by the time its door opens
    const room = ROOMS[card];
    const boss = room.boss;
    const img = this.card.querySelector<HTMLImageElement>('.rc-art')!;
    // Hidden until the new picture is decoded — otherwise the previous room's art shows for a moment.
    img.style.visibility = 'hidden';
    img.src = roomArtUrl(room);
    const reveal = () => {
      if (this.shown === card) img.style.visibility = '';
    };
    img.decode().then(reveal, reveal);
    this.card.querySelector('.rc-step')!.textContent = card === ROOMS.length - 1 ? `Level ${card + 1} of ${ROOMS.length} · the last one` : `Level ${card + 1} of ${ROOMS.length}`;
    this.card.querySelector('.rc-name')!.textContent = room.name;
    this.card.querySelector('.rc-who')!.textContent = `${room.group} · Boss: ${boss ? enemyName(boss) : '—'}`;
  }
}

/** Loading screen: a random illustration (painted room scenes first) while the models load. */
export function showLoading(root: HTMLElement): () => void {
  const scenes = ROOMS.filter((r) => r.scene);
  const pool = scenes.length ? scenes : ROOMS;
  const room = pool[Math.floor(Math.random() * pool.length)];
  root.insertAdjacentHTML(
    'beforeend',
    `<div class="loading ec"><img src="${roomArtUrl(room)}" alt="" /><p>Gathering the monsters…</p></div>`,
  );
  const el = root.querySelector<HTMLElement>('.loading')!;
  return () => {
    el.classList.add('done');
    setTimeout(() => el.remove(), 500);
  };
}
