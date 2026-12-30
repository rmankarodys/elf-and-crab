import type { Comfort } from '../game/deeds';
import { glyph } from './frame';
import { ico } from '../icons';
import { GOLD, pics, write } from './icon';
import { RUSH } from '../game/adrenaline';
import type { Best } from '../game/highscore';
import type { InputMode } from '../player/controls';
import type { PowerUpType } from '../game/powerups';
import { BossBar, Fade, Popups, TeamPops, powerChipsHtml, powerChipsKey, xpBarHtml } from './shared';
import { ActionBar } from './actionbar';
import { CastBar } from './castbar';
import { Vitals, type HeldMana } from './vitals';
import type { HeroClass } from '../game/heroes';
import type { Progress } from '../game/progress';
import { StartMenu, type MenuEvents } from './startmenu';
import type { ConnStatus } from '../net/client';
import QRCode from 'qrcode';
import { FAMILIARS, type FamiliarKind } from '../game/familiars';


const comfortHtml = ({ who, words }: Comfort): string =>
  `<span class="comfort">${who === 'fox' ? pics(ico('quests/fox')) : `<img src="${import.meta.env.BASE_URL}art/merchant.webp" alt="" />`}<span>“${words}”</span></span>`;

/** DOM overlay: health and mana, wave and score, wave banners, hurt flash, and the title / pause / game-over screen. */
export class Hud {
  private readonly vitals: Vitals;
  readonly castBar: CastBar;
  private readonly xp: HTMLElement;
  private xpKey = '';
  private readonly wave: HTMLElement;
  private readonly score: HTMLElement;
  private readonly gold: HTMLElement;
  private readonly muted: HTMLElement;
  private readonly powers: HTMLElement;
  private powersKey = '';
  private readonly popups: Popups;
  readonly bossBar: BossBar;
  readonly actionBar: ActionBar;
  readonly fade: Fade;
  private readonly hud: HTMLElement;
  private readonly low: HTMLElement;
  private readonly overlay: HTMLElement;
  readonly menu: StartMenu;
  private readonly best: HTMLElement;
  private readonly familiarBadge: HTMLElement;
  private readonly team: TeamPops;
  private meterKey = -1;
  private readonly qr: HTMLCanvasElement;
  /** The familiar that's playing, and the one whose tablet went away. */
  private friend: FamiliarKind | null = null;
  private lost: FamiliarKind | null = null;
  private readonly codeEl: HTMLElement;
  private maxHealth: number;
  private readonly startPrompt: HTMLElement;

  constructor(root: HTMLElement, maxHealth: number, mode: InputMode, events: Omit<MenuEvents, 'keys'>, onStart: () => void) {
    this.maxHealth = maxHealth;
    root.insertAdjacentHTML(
      'beforeend',
      `<div class="hud" hidden>
         <div class="left">
           <div class="xp-row" data-xp></div>
           <div class="powers" data-powers></div>
         </div>
         <div class="mid"><div class="wave" data-wave></div></div>
         <div class="right">
           <span class="muted" data-muted hidden>🔇</span>
           <div class="score" data-score title="Points">0</div>
           <div class="gold" data-gold title="Gold">${GOLD} 0</div>
         </div>
       </div>
       <div class="overlay start-menu"></div>`,
    );
    this.xp = root.querySelector('[data-xp]')!;
    this.wave = root.querySelector('[data-wave]')!;
    this.score = root.querySelector('[data-score]')!;
    this.gold = root.querySelector('[data-gold]')!;
    this.muted = root.querySelector('[data-muted]')!;
    this.powers = root.querySelector('[data-powers]')!;
    this.popups = new Popups(root);
    this.actionBar = new ActionBar(root, mode === 'touch');
    this.castBar = new CastBar(root, mode === 'touch');
    const { low, left, right } = this.actionBar;
    this.vitals = new Vitals(left, right);
    left.querySelector('.low-side')!.insertAdjacentHTML('afterbegin', '<div class="low-friend" data-familiar hidden><span class="ec-face"></span><i></i></div>');
    this.low = low;
    root.classList.add('hero-ui');
    root.classList.toggle('touch-hud', mode === 'touch');
    this.bossBar = new BossBar(root);
    this.fade = new Fade(root);
    this.hud = root.querySelector('.hud')!;
    this.overlay = root.querySelector('.overlay')!;
    // Absolute: a relative url() in a CSS variable resolves against the stylesheet (assets/) in the build.
    this.overlay.style.setProperty('--landing-art', `url(${new URL(`${import.meta.env.BASE_URL}art/landing.jpg`, location.href).href})`);
    this.menu = new StartMenu(this.overlay, mode === 'touch', { ...events, keys: () => this.actionBar.openPanel() });
    this.best = root.querySelector('[data-best]')!;
    this.familiarBadge = root.querySelector('[data-familiar]')!;
    this.team = new TeamPops(root);
    this.qr = root.querySelector('[data-qr]')!;
    this.codeEl = root.querySelector('[data-code]')!;
    // Its own layer (not inside the HUD bar), so it sits above the touch controls.
    root.insertAdjacentHTML(
      'beforeend',
      `<button type="button" class="start-prompt" data-start data-touch="${mode === 'touch' ? 1 : 0}" hidden>${mode === 'touch' ? '▶ Start' : 'Press <kbd>Enter</kbd> to start'}</button>`,
    );
    this.startPrompt = root.querySelector('[data-start]')!;
    // pointerdown, not click: the touch controls cancel the click a tap would make.
    this.startPrompt.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      onStart();
    });
  }

  /** The room the next run starts in (0 unless the player picked a room they've reached). */
  get startRoom(): number {
    return this.menu.startRoom;
  }

  /** The levels reached so far, and the difficulties beaten. */
  setProgress(p: Progress): void {
    this.menu.setProgress(p);
  }

  /** The hero chosen in the menu (remembered per player). */
  get hero(): HeroClass {
    return this.menu.hero;
  }
  set hero(h: HeroClass) {
    this.menu.hero = h;
  }

  /** `inGame`: a run is in progress (so un-pausing resumes it). */
  setPaused(paused: boolean, inGame: boolean): void {
    this.overlay.hidden = !paused;
    if (paused) this.setStartPrompt(false);
    else this.hud.hidden = this.low.hidden = false;
    if (paused && inGame) this.menu.card('Paused', this.lost ? `${FAMILIARS[this.lost].name} disconnected. The code to come back is <strong>${this.inviteCode}</strong>.` : 'The monsters will wait. Probably.', 'Resume', true);
  }

  /** Back to the title: nothing of the run is left on the screen. */
  showTitle(): void {
    this.hud.hidden = this.low.hidden = true;
    this.overlay.hidden = false;
    this.setStartPrompt(false);
  }

  /** The familiar's power meter (0..1) round its badge; it glows when full. */
  setFamiliarMeter(fill: number): void {
    const k = Math.round(fill * 100);
    if (k === this.meterKey) return;
    this.meterKey = k;
    this.familiarBadge.style.setProperty('--p', String(fill));
    this.familiarBadge.classList.toggle('full', fill >= 1);
  }

  combo(chain: number): void {
    this.team.combo(chain);
  }

  showHighlights(card: Parameters<TeamPops['card']>[0]): void {
    this.team.card(card);
  }

  /** The party level and the way to the next. */
  setXp(level: number, progress: number, max: number): void {
    const key = `${level}:${Math.round(progress * 200)}`;
    if (key === this.xpKey) return;
    this.xpKey = key;
    this.xp.innerHTML = xpBarHtml(level, progress, max);
  }

  setHealth(health: number): void {
    this.vitals.setHealth(health, this.maxHealth);
  }

  setPlates(left: number): void {
    this.vitals.setPlates(left);
  }

  setChance(left: number): void {
    this.vitals.setChance(left);
  }

  /** Mana streaming back beside the god of magic's statue. */
  setBlessed(on: boolean): void {
    this.vitals.setBlessed(on);
  }

  /** `held`: the shares of the pool the enchantments hold back, each in its colour. */
  setMana(mana: number, max: number, held: readonly HeldMana[]): void {
    this.vitals.setMana(mana, max, held);
  }

  /** Active power-up chips with a countdown bar; only touches the DOM when something visible changes. */
  /** `rush`: how much longer the next shot is a strong one (adrenaline.ts). */
  setPowers(list: { type: PowerUpType; remaining: number }[], rush = 0): void {
    const key = `${powerChipsKey(list)}/${Math.ceil(rush * 4)}`;
    if (key === this.powersKey) return;
    this.powersKey = key;
    this.powers.innerHTML = powerChipsHtml(list) + (rush > 0 ? `<div class="chip" style="--c:#ffb03a" title="Adrenaline: a strong next shot"><span>${pics(ico('items/stamina'))}</span><b>${Math.ceil(rush)}</b><i style="width:${(rush / RUSH.seconds) * 100}%"></i></div>` : '');
  }

  /** The run has just been saved. */
  /** `quietly`: no need to say so. */
  saved(quietly = false): void {
    this.menu.savesChanged();
    if (quietly) return;
    this.toast('Saved', 0xbfe6c8);
  }

  toast(text: string, color: number): void {
    this.popups.toast(text, color);
  }

  /** Room code for inviting a familiar: shows the code, a join link and a QR code for the tablet. */
  setInviteCode(code: string): void {
    const link = `${location.origin}${location.pathname}?join=${code}`;
    this.codeEl.textContent = code;
    this.qr.hidden = false;
    void QRCode.toCanvas(this.qr, link, { width: 172, margin: 2, color: { dark: '#1a1005', light: '#ffffff' } });
    // (On this computer's own address a tablet would look for the game on itself.)
    this.overlay.querySelector('[data-invite-how]')!.textContent = /^(localhost|127\.|\[?::1)/.test(location.hostname)
      ? 'This game runs only on this computer, so a tablet can’t reach it yet. Another window can.'
      : 'Scan this with a tablet or phone, or type the code there.';
  }

  setInviteStatus(status: ConnStatus, familiarConnected: boolean, kind: FamiliarKind | null): void {
    this.menu.crab = !kind || kind === 'crab';
    const def = kind ? FAMILIARS[kind] : null;
    if (familiarConnected) this.lost = null;
    else this.lost ??= this.friend; // (it was here a moment ago)
    this.friend = familiarConnected ? kind : null;
    // Its picture beside the stamina, with its power round it; dim, with a warning, while its tablet is away.
    const shown = this.friend ?? this.lost;
    this.familiarBadge.hidden = !shown;
    this.familiarBadge.classList.toggle('lost', !this.friend);
    if (shown) {
      this.familiarBadge.title = this.friend ? `${FAMILIARS[shown].name}: the ring is its power` : `${FAMILIARS[shown].name} disconnected`;
      this.familiarBadge.querySelector<HTMLElement>('.ec-face')!.style.backgroundImage = `url(${import.meta.env.BASE_URL}${FAMILIARS[shown].art})`;
      this.familiarBadge.querySelector('i')!.innerHTML = this.friend ? '' : glyph('off');
    }
    const face = (k: FamiliarKind, cls = '') => `<div class="ec-face ${cls}" style="background-image:url(${import.meta.env.BASE_URL}${FAMILIARS[k].art})"></div>`;
    const lines = (title: string, more: string) => `<b>${title}</b><p>${more}</p>`;
    const html = def
      ? face(kind!) + lines(`${glyph('check')} ${def.name}`, 'is ready to go with you.')
      : familiarConnected
        ? face('crab', 'none') + lines('A friend is here', 'They are choosing a familiar…')
        : status === 'unavailable'
          ? lines('Playing together isn’t possible now', 'You can still play alone.')
          : status !== 'open'
            ? lines(status === 'reconnecting' ? 'Reconnecting…' : 'Getting your code…', 'It can take a minute.')
            : this.lost
              ? face(this.lost, 'none') + lines(`${glyph('off')} ${FAMILIARS[this.lost].name} disconnected`, 'The same code brings them back.')
              : face('crab', 'none') + lines('Waiting for a friend', 'The game starts when you say so.');
    this.menu.setFriend(html, def ? `Start with ${def.name}` : 'Start alone');
  }

  /** The code a familiar joins (or comes back) with. */
  get inviteCode(): string {
    return this.codeEl.textContent ?? '';
  }

  setMuted(muted: boolean): void {
    this.muted.hidden = !muted;
    this.menu.setMuted(muted);
  }

  setBest(best: Best | null): void {
    this.best.hidden = !best?.score;
    if (best) this.best.textContent = `Best: ${best.score} points`;
  }

  /** Max health changed (gear): redraws the bar at its new length. */
  setMaxHealth(max: number): void {
    this.maxHealth = max;
  }

  setScore(score: number): void {
    this.score.textContent = String(score);
  }

  setGold(gold: number): void {
    write(this.gold, `${ico('items/gold')} ${gold}`);
  }

  /** The "Start" prompt before the first wave: a button on touch screens, a hint for Enter with a mouse (the pointer is locked). */
  /** The gamepad's buttons, or the keyboard's keys, wherever one is named. */
  showKeys(pad: boolean): void {
    this.actionBar.showKeys();
    const start = this.startPrompt.querySelector('kbd');
    if (start) start.textContent = pad ? 'A' : 'Enter';
  }

  setStartPrompt(visible: boolean): void {
    if (this.startPrompt.hidden === visible) this.startPrompt.hidden = !visible;
  }

  /** The run label (room, wave, foes left…). */
  setWave(text: string): void {
    if (this.wave.textContent !== text) this.wave.textContent = text;
  }

  banner(text: string): void {
    this.popups.banner(text);
  }

  flashHurt(): void {
    this.popups.flashHurt();
  }

  showVictory(score: number, seconds: number, isBest: boolean): void {
    this.overlay.hidden = false; // (first: what's hidden can't take the focus)
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60).toString().padStart(2, '0');
    this.menu.card('Victory!', `The Ash King has flown away, and the ash has stopped. You cleared all seven rooms in <strong>${m}:${s}</strong> with <strong>${score}</strong> points${isBest ? ' — a new best!' : '.'}`, 'Play again');
  }

  /** `friend`: who has a word about it. */
  showGameOver(level: number, place: string, score: number, isBest: boolean, friend: Comfort): void {
    this.overlay.hidden = false;
    this.menu.card(isBest && score > 0 ? 'New best!' : 'Overwhelmed', `You reached level <strong>${level}</strong>, ${place}, with <strong>${score}</strong> points.${comfortHtml(friend)}`, 'Try again');
  }
}
