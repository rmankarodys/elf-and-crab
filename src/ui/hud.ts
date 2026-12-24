import type { Best } from '../game/highscore';
import type { InputMode } from '../player/controls';
import type { PowerUpType } from '../game/powerups';
import { BossBar, Fade, Popups, TeamPops, powerChipsHtml, powerChipsKey, questTrackerHtml, xpBarHtml } from './shared';
import { ActionBar } from './actionbar';
import { CastBar } from './castbar';
import { Vitals, type HeldMana } from './vitals';
import type { HeroClass } from '../game/heroes';
import type { Progress } from '../game/progress';
import { StartMenu, type MenuEvents } from './startmenu';
import type { ConnStatus } from '../net/client';
import QRCode from 'qrcode';
import { FAMILIARS, type FamiliarKind } from '../game/familiars';

const KEYS_MOUSE =
  '<kbd>W A S D</kbd> move · <kbd>Mouse</kbd> aim · <kbd>Click</kbd> shoot (hold) · <kbd>Space</kbd> first skill · <kbd>Z X C V B N</kbd> then <kbd>Shift</kbd> or <kbd>Right click</kbd> cast a spell · <kbd>Scroll</kbd> zoom · <kbd>M</kbd> map · <kbd>U</kbd> mute · <kbd>Esc</kbd> pause';
const KEYS_TOUCH = 'Left thumb: move · Right thumb: look · Hold 🏹 to shoot · round button: first skill · Letters, then Cast: cast a spell';

/** DOM overlay: health and mana, wave and score, wave banners, hurt flash, and the title / pause / game-over screen. */
export class Hud {
  private readonly vitals: Vitals;
  readonly castBar: CastBar;
  private readonly xp: HTMLElement;
  private xpKey = '';
  private readonly quests: HTMLElement;
  private questsKey = '';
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
  private readonly overlay: HTMLElement;
  readonly menu: StartMenu;
  private readonly best: HTMLElement;
  private readonly familiarBadge: HTMLElement;
  private readonly team: TeamPops;
  private meterKey = -1;
  private readonly qr: HTMLCanvasElement;
  private readonly codeEl: HTMLElement;
  private readonly linkEl: HTMLElement;
  private readonly inviteStatus: HTMLElement;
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
         <div class="mid"><div class="wave" data-wave></div><div class="quest-list" data-quests></div></div>
         <div class="right">
           <span class="familiar-badge fam-meter" data-familiar hidden title="Familiar connected"><span>🦀</span></span>
           <span class="muted" data-muted hidden>🔇</span>
           <div class="gold" data-gold title="Gold">🪙 0</div>
           <div class="score" data-score>0</div>
         </div>
       </div>
       <div class="overlay start-menu"></div>`,
    );
    this.xp = root.querySelector('[data-xp]')!;
    this.quests = root.querySelector('[data-quests]')!;
    this.wave = root.querySelector('[data-wave]')!;
    this.score = root.querySelector('[data-score]')!;
    this.gold = root.querySelector('[data-gold]')!;
    this.muted = root.querySelector('[data-muted]')!;
    this.powers = root.querySelector('[data-powers]')!;
    this.popups = new Popups(root);
    this.actionBar = new ActionBar(root, mode === 'touch');
    this.castBar = new CastBar(root, mode === 'touch');
    this.vitals = new Vitals(root.querySelector('.hud')!);
    root.classList.toggle('touch-hud', mode === 'touch');
    this.bossBar = new BossBar(root);
    this.fade = new Fade(root);
    this.hud = root.querySelector('.hud')!;
    this.overlay = root.querySelector('.overlay')!;
    // Absolute: a relative url() in a CSS variable resolves against the stylesheet (assets/) in the build.
    this.overlay.style.setProperty('--landing-art', `url(${new URL(`${import.meta.env.BASE_URL}art/landing.jpg`, location.href).href})`);
    this.menu = new StartMenu(this.overlay, mode === 'touch' ? KEYS_TOUCH : KEYS_MOUSE, { ...events, keys: () => this.actionBar.openPanel() });
    this.best = root.querySelector('[data-best]')!;
    this.familiarBadge = root.querySelector('[data-familiar]')!;
    this.team = new TeamPops(root);
    this.qr = root.querySelector('[data-qr]')!;
    this.codeEl = root.querySelector('[data-code]')!;
    this.linkEl = root.querySelector('[data-link]')!;
    this.inviteStatus = root.querySelector('[data-istatus]')!;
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
    else this.hud.hidden = false;
    if (paused && inGame) this.menu.card('Paused', 'The monsters will wait. Probably.', 'Resume');
  }

  /** Back to the title: nothing of the run is left on the screen. */
  showTitle(): void {
    this.hud.hidden = true;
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

  /** The quest tracker lines (docs/quests.md). */
  setQuests(lines: readonly { text: string; done: boolean }[]): void {
    const html = questTrackerHtml(lines);
    if (html === this.questsKey) return;
    this.questsKey = html;
    this.quests.innerHTML = html;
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

  /** `held`: the shares of the pool the enchantments hold back, each in its colour. */
  setMana(mana: number, max: number, held: readonly HeldMana[]): void {
    this.vitals.setMana(mana, max, held);
  }

  /** Active power-up chips with a countdown bar; only touches the DOM when something visible changes. */
  setPowers(list: { type: PowerUpType; remaining: number }[]): void {
    const key = powerChipsKey(list);
    if (key === this.powersKey) return;
    this.powersKey = key;
    this.powers.innerHTML = powerChipsHtml(list);
  }

  toast(text: string, color: number): void {
    this.popups.toast(text, color);
  }

  /** Room code for inviting a familiar: shows the code, a join link and a QR code for the tablet. */
  setInviteCode(code: string): void {
    const link = `${location.origin}${location.pathname}?join=${code}`;
    this.codeEl.textContent = code;
    this.linkEl.textContent = link.replace(/^https?:\/\//, '');
    this.qr.hidden = false;
    void QRCode.toCanvas(this.qr, link, { width: 112, margin: 1, color: { dark: '#1a1005', light: '#ffd36e' } });
  }

  setInviteStatus(status: ConnStatus, familiarConnected: boolean, kind: FamiliarKind | null): void {
    const def = kind ? FAMILIARS[kind] : null;
    this.familiarBadge.hidden = !def;
    if (def) {
      this.familiarBadge.querySelector('span')!.textContent = def.emoji;
      this.familiarBadge.title = `${def.name} familiar — its power meter`;
    }
    this.inviteStatus.classList.toggle('ok', familiarConnected);
    this.inviteStatus.textContent = familiarConnected
      ? def
        ? `${def.emoji} Your ${def.name.toLowerCase()} familiar is here!`
        : 'Familiar connected — choosing a creature…'
      : status === 'open'
        ? 'Waiting for a familiar to join…'
        : status === 'unavailable'
          ? 'Multiplayer unavailable right now — solo works fine.'
          : status === 'reconnecting'
            ? 'Reconnecting…'
            : 'Connecting to the server… (can take a minute to wake up)';
  }

  setMuted(muted: boolean): void {
    this.muted.hidden = !muted;
  }

  setBest(best: Best | null): void {
    this.best.hidden = !best?.score;
    if (best) this.best.textContent = `Best: ${best.score} points · wave ${best.wave}`;
  }

  /** Max health changed (gear): redraws the bar at its new length. */
  setMaxHealth(max: number): void {
    this.maxHealth = max;
  }

  setScore(score: number): void {
    this.score.textContent = String(score);
  }

  setGold(gold: number): void {
    const t = `🪙 ${gold}`;
    if (this.gold.textContent !== t) this.gold.textContent = t;
  }

  /** The "Start" prompt before the first wave: a button on touch screens, a hint for Enter with a mouse (the pointer is locked). */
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
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60).toString().padStart(2, '0');
    this.menu.card('Victory!', `The Ash King has fallen. You cleared all seven rooms in <strong>${m}:${s}</strong> with <strong>${score}</strong> points${isBest ? ' — a new best!' : '.'}`, 'Play again');
    this.overlay.hidden = false;
  }

  showGameOver(wave: number, score: number, isBest: boolean): void {
    this.menu.card(isBest && score > 0 ? 'New best!' : 'Overwhelmed', `You held out until wave <strong>${wave}</strong> with <strong>${score}</strong> points.`, 'Try again');
    this.overlay.hidden = false;
  }
}
