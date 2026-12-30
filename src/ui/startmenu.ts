import type { Channel } from '../game/settings';
import { keyLabel, loadKeys } from '../game/abilities';
import { SPELLS } from '../game/familiars';
import { ULTIMATES } from '../game/teamplay';
import { ico } from '../icons';
import { btn, glyph, ribbon, trapTab } from './frame';
import { pics } from './icon';
import { DIFFICULTIES, DIFFICULTY_LIST, difficulty, reloadDifficulty, setDifficulty, type Difficulty } from '../game/difficulty';
import { HEROES, loadHero, PLAYED, RACES, saveHero, type HeroClass } from '../game/heroes';
import { activeProfile, addProfile, MAX_NAME, MAX_PROFILES, profiles, removeProfile, renameProfile, savedBy, useProfile, type Profile } from '../game/profiles';
import { loadProgress, type Progress } from '../game/progress';
import { loadSaves, whenWords, type Save } from '../game/saves';
import { levelFor } from '../game/progression';
import { ANNEX_ICONS, ANNEX_NAMES } from '../world/annexes';
import { CHANGELOG, VERSION } from '../changelog';
import { KITS, SKILLS } from '../game/skills';
import { normalizeCode } from '../net/protocol';
import { ROOMS } from '../world/rooms';
import { fullscreenSupported, isFullscreen, onFullscreenChange, toggleFullscreen } from './fullscreen';
import { settingsRows, showSettings, workSettings } from './settings';

/**
 * The menu. `home`: the title over the painting, and where to go from there. `setup`: the hero by the fire
 * (heroStage.ts), and a card with the player's name, the difficulty, the level to start in and Play. Besides
 * them: how to play, playing together, the players kept, the settings (from the title or a paused run), and the card of a paused or finished run.
 */
export type Screen = 'home' | 'setup' | 'who' | 'help' | 'together' | 'settings' | 'saves' | 'news' | 'pause';
const HELP = ['basics', 'hero', 'familiar', 'controls'] as const;
type HelpTab = (typeof HELP)[number];

const CRESTS = ['#d8573c', '#3c7fd8', '#3fa35b', '#a052c8', '#d99a26', '#2aa5a0'];

export interface MenuEvents {
  /** Start a run, or go on with the paused one. */
  play(): void;
  hero(h: HeroClass): void;
  /** Go on from a save. */
  load(save: Save): void;
  /** Give the run up and go back to the title. */
  leave(): void;
  keys(): void;
  /** The opening, once more. */
  tale(): void;
  /** Another player: their best score is to be shown. */
  profile(): void;
  /** Sound off, or on again. */
  mute(): void;
  /** A setting was changed: a moment to hear it. */
  setting(c: Channel): void;
}

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const dayWords = (d: string) => new Date(`${d}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
/** A small shield with the player's initial. */
const crest = (p: Profile) =>
  `<svg class="crest" viewBox="0 0 40 46" aria-hidden="true"><path d="M20 2 37 7v16c0 11-8 17-17 21C11 40 3 34 3 23V7Z" fill="${CRESTS[(p.id - 1) % CRESTS.length]}" stroke="#f3cf7a" stroke-width="3" stroke-linejoin="round"/><path d="M20 4 35 8.500v14.500c0 9.500-7 15-15 18.500Z" fill="#000" opacity=".16"/><text x="20" y="29" text-anchor="middle" font-size="20" font-weight="800" fill="#fff">${esc([...p.name][0].toUpperCase())}</text></svg>`;

const key = (...keys: string[]) => keys.map((k) => `<kbd>${k}</kbd>`).join(' ');
export const KEYBOARD: [string, string][] = [
  [key('W', 'A', 'S', 'D'), 'Move'],
  [key('Mouse'), 'Look and aim'],
  [key('Click'), 'Attack (hold it down)'],
  [key('1', '2', '3', '4'), 'Skills · <kbd>Space</kbd> is the first one'],
  [`${key('Z', 'X', 'C', 'V', 'B', 'N')}`, 'Type a spell, then <kbd>Left Shift</kbd> or right click casts it'],
  [key('5', '6', '…'), 'Cast the spell in an artifact you wear: no letters'],
  [key('Q', 'E'), 'Drink a health / mana potion'],
  [key('F'), 'Talk, trade, open'],
  [key('I', 'T', 'R', 'J'), 'Bag, skills, spells, quests'],
  [key('Shift', '1–4'), 'Raise that skill after a level-up'],
  [key('M'), 'Map · mouse wheel zooms'],
  [key('Esc'), 'Pause · <kbd>U</kbd> everything silent'],
  ['Gamepad', 'Plug it in and press a button: its buttons show in place of the keys. <kbd>RT</kbd> attacks, <kbd>B</kbd> <kbd>X</kbd> <kbd>Y</kbd> <kbd>RB</kbd> are the skills, <kbd>LB</kbd> held types a spell, <kbd>LT</kbd> casts it'],
];
export const THUMBS: [string, string][] = [
  ['Left thumb', 'Move'],
  ['Right thumb', 'Look and aim'],
  ['Weapon button', 'Attack (hold it down)'],
  ['Round buttons', 'Skills · tap <b>+</b> on one to raise it after a level-up'],
  ['Letters, then Cast', 'Cast a spell'],
  ['Spells with a gold diamond', 'Tap to cast: they are in your artifacts'],
  ['Star, book, bag', 'Skills, spells, bag'],
];
/** How to play, one page at a time: the one thing to do first, then three to know. */
function helpPage(tab: HelpTab, touch: boolean): string {
  const row = (icon: string, title: string, text: string) => `<div class="ec-row"><span class="ic">${pics(icon)}</span><div><b>${title}</b><p>${text}</p></div></div>`;
  const page = (lead: string, ...rows: string[]) => `<p class="ec-lede">${lead}</p><div class="ec-rows">${rows.join('')}</div>`;
  if (tab === 'basics')
    return page(
      touch ? 'Your left thumb moves, your right thumb looks around. Hold the weapon button to shoot.' : `Move with ${key('W', 'A', 'S', 'D')}. Hold click to shoot.`,
      row(ico('quests/fox'), 'Go north', 'There are seven levels. In each, find the guardian in the north and beat it, and the gate to the next one opens.'),
      row(ico('signals/loot'), 'Look around', 'Monsters leave parts of themselves, like fangs and horns: sell them to the merchant. Orcs, goblins and chests have gold. You also find gear and potions. The first chest and the guardian of a level hold spells. Blue diamonds on the map are places worth a visit.'),
      row(ico('powerups/heart'), 'No health left?', 'Go on from one of your last three saves. The game saves by itself at the start of a level, and when you go into a building or come out.'),
    );
  if (tab === 'hero') {
    const keys = loadKeys().map((k) => key(keyLabel(k))).join(' ');
    return page(
      'Four skills, and spells you type.',
      row(ico('items/stamina'), 'Skills use stamina', `The yellow dots, which fill up by themselves. ${touch ? 'Tap a round button to use one.' : `${keys} · ${key('Space')} is always the first.`} Each new level gives a point to raise one.`),
      row(ico('spells/haste'), 'Spells use mana', `The blue gem. ${touch ? 'Tap a spell’s letters, then Cast.' : `Type a spell’s letters, like ${key('C')} ${key('C')}, then right click or ${key('Left Shift')}.`}`),
      row(ico('items/potion-health'), 'Between the levels', `The merchant trades. At the god of magic’s statue you choose your spells. ${touch ? 'Potions are beside the heart.' : `${key('Q')} drinks a health potion, ${key('E')} a mana potion.`}`),
    );
  }
  if (tab === 'familiar')
    return page(
      'A friend can help you on a tablet or a phone.',
      row(SPELLS.shell.icon, SPELLS.shell.name, SPELLS.shell.description),
      row(SPELLS.burst.icon, SPELLS.burst.name, SPELLS.burst.description),
      row(ULTIMATES.crab.icon, ULTIMATES.crab.name, `Fills up while you help. ${ULTIMATES.crab.description}`),
    );
  return `<dl class="keys-fixed">${(touch ? THUMBS : KEYBOARD).map(([k, what]) => `<dt>${k}</dt><dd>${what}</dd>`).join('')}</dl>`;
}

export class StartMenu {
  screen: Screen = 'home';
  hero: HeroClass = loadHero();
  private progress: Progress = loadProgress();
  private start = 0;
  /** A new player is choosing: nothing is kept until they have a name. */
  private fresh = !activeProfile();
  /** The profile being renamed (0: none). */
  private renaming = 0;
  private removing = 0;
  /** Players: with Rename and Remove. */
  private managing = false;
  private helpTab: HelpTab = 'basics';
  private readonly touch: boolean;
  private leaving = false;
  /** The card is a paused run's, not a finished one's. */
  private going = false;
  private cardTitle = '';
  /** The settings were opened from the pause card. */
  private fromCard = false;
  /** The saves were opened from a finished run's card. */
  private savesOnCard = false;
  private saves: Save[] = loadSaves();
  /** The familiar is the crab (or nobody plays one): it naps on the pause card. */
  crab = true;
  private readonly el: HTMLElement;

  private readonly on: MenuEvents;

  constructor(overlay: HTMLElement, touch: boolean, on: MenuEvents) {
    this.el = overlay;
    this.on = on;
    this.touch = touch;
    overlay.innerHTML = `
      <section class="screen home ec" data-screen="home">
        <div class="home-col"><h1><img class="logo" src="${import.meta.env.BASE_URL}art/logo.webp" width="562" height="331" alt="Elf &amp; Crab" /></h1>
          ${btn('data-go="saves"', `${glyph('clock')}<span>Continue</span>`, 'primary')}
          ${btn('data-go="setup"', `${glyph('play')}<span>Play</span>`, 'primary')}
          ${btn('data-go="together"', `${glyph('people')}<span>Play Together</span>`, 'coop')}
          ${btn('data-go="who"', `${glyph('shield')}<span>Players</span>`)}
          ${btn('data-go="help"', `${glyph('book')}<span>How to Play</span>`)}
          ${btn('data-go="settings"', `${glyph('gear')}<span>Settings</span>`)}
          <p class="home-who"><span data-me></span><span data-best hidden></span><span data-trophies hidden></span></p>
        </div>
        <button type="button" class="home-version home-tale" data-tale>The story</button>
        <button type="button" class="home-version" data-go="news">Version ${VERSION}</button>
        <button type="button" class="home-sound" data-mute></button>
        ${fullscreenSupported() ? '<button type="button" class="home-sound home-full" data-full></button>' : ''}
      </section>

      <section class="screen setup ec" data-screen="setup" hidden>
        <aside class="ec-panel setup-card" role="dialog" aria-label="Your hero">${ribbon('', 'data-hero-name')}
          <div class="ec-body">
            <div class="pick-about" data-about></div>
            <form class="name-form" data-name-form><label><h3>Your name</h3><input data-name maxlength="${MAX_NAME}" placeholder="Type your name" autocomplete="off" spellcheck="false" /></label><p class="refused" data-bad-name role="status" hidden></p></form>
            <div class="setup-me" data-setup-me></div>
            <h3>Difficulty</h3>
            <div class="seg" data-difficulty>${DIFFICULTY_LIST.map((d) => btn(`data-diff="${d}"`, DIFFICULTIES[d].label, 'small')).join('')}</div>
            <p class="small" data-diff-about></p>
            <div data-levels-wrap><h3>Start in</h3><div class="seg levels" data-levels></div><p class="small" data-level-name></p></div>
          </div>
          <div class="ec-acts">${btn('data-go="home"', 'Back')}${btn('data-play', `${glyph('play')}<span>Play</span>`, 'primary')}</div>
        </aside>
        <div class="stage-foot"${PLAYED.length < 2 ? ' hidden' : ''}>${PLAYED.map((h) => btn(`data-hero="${h}"`, HEROES[h].name, 'small')).join('')}</div>
      </section>

      <section class="screen framed help" data-screen="help" hidden>
        <div class="ec ec-wrap"><div class="ec-panel" role="dialog" aria-modal="true" aria-label="How to Play">${ribbon('How to Play')}
          <div class="ec-body"><div class="tabs" data-help-tabs></div><div data-help-page></div></div>
          <div class="ec-acts">${btn('data-go="home"', 'Back')}${touch ? '' : btn('data-keys', `${glyph('key')}Change the skill keys`)}</div>
        </div></div>
      </section>

      <section class="screen framed who" data-screen="who" hidden>
        <div class="ec ec-wrap"><div class="ec-panel" role="dialog" aria-modal="true" aria-labelledby="who-title">${ribbon('Players', 'id="who-title" data-who-title')}
          <div class="ec-body" data-who-list></div>
          <div class="ec-acts" data-who-acts></div>
        </div></div>
      </section>

      <section class="screen framed together" data-screen="together" hidden>
        <div class="ec ec-wrap"><div class="ec-panel" role="dialog" aria-modal="true" aria-label="Play Together">${ribbon('Play Together')}
          <div class="ec-body"><div class="lobby">
            <div class="ec-box host"><h3>Host</h3><canvas class="qr" data-qr width="172" height="172" aria-label="QR code to join" hidden></canvas><div class="code" data-code>····</div><p data-invite-how></p></div>
            <div class="ec-rows">
              <div class="ec-box friend" data-friend role="status"></div>
              <form class="ec-box" data-join><h3>Join</h3>
                <div class="lobby-code"><input data-join-code maxlength="9" placeholder="ABCD" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="The code on your friend’s screen" /><button type="submit" class="ec-btn coop">Join</button></div>
                <p class="refused" data-join-note role="status" hidden>A code has four letters or numbers. Look at your friend’s screen again.</p>
                <p><a href="?join=TEST">Practise being a familiar</a></p>
              </form>
            </div>
          </div></div>
          <div class="ec-acts"><button type="button" class="ec-btn" data-go="home">Back</button><button type="button" class="ec-btn primary" data-begin>${glyph('play')}<span>Start alone</span></button></div>
        </div></div>
      </section>

      <section class="screen framed saves" data-screen="saves" hidden>
        <div class="ec ec-wrap"><div class="ec-panel" role="dialog" aria-modal="true" aria-label="Continue">${ribbon('Continue')}
          <div class="ec-body" data-saves></div>
          <div class="ec-acts">${btn('data-saves-back', 'Back')}</div>
        </div></div>
      </section>

      <section class="screen framed news" data-screen="news" hidden>
        <div class="ec ec-wrap"><div class="ec-panel" role="dialog" aria-modal="true" aria-label="What’s New">${ribbon('What’s New')}
          <div class="ec-body">${CHANGELOG.map((v) => `<h3>Version ${v.version} <span>${dayWords(v.date)}</span></h3><ul>${v.news.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`).join('')}</div>
          <div class="ec-acts">${btn('data-go="home"', 'Back')}</div>
        </div></div>
      </section>

      <section class="screen framed settings" data-screen="settings" hidden>
        <div class="ec ec-wrap"><div class="ec-panel compact" role="dialog" aria-modal="true" aria-label="Settings">${ribbon('Settings')}
          <div class="ec-body" data-settings>${settingsRows(true)}</div>
          <div class="ec-acts">${btn('data-settings-back', 'Back')}</div>
        </div></div>
      </section>

      <section class="screen pause" data-screen="pause" hidden>
        <div class="ec ec-wrap"><div class="ec-panel compact" role="dialog" aria-modal="true" aria-labelledby="card-title" tabindex="-1" data-frame>${ribbon('', 'id="card-title" data-title')}
          <div class="sleeper" data-sleeper aria-hidden="true"><img src="${import.meta.env.BASE_URL}art/sleep.webp" alt="" /><b>zZZ</b></div>
          <div class="ec-body" data-card><p class="ec-lede" data-message></p>
            <div class="ec-rows"><button type="button" class="ec-btn primary" data-last>${glyph('clock')}<span>Continue from a save</span></button>
              <button type="button" class="ec-btn primary" data-resume>${glyph('play')}<span></span></button>
              <div class="ec-two"><button type="button" class="ec-btn" data-keys>${glyph('key')}Controls</button><button type="button" class="ec-btn" data-leave>${glyph('home')}Main Menu</button></div>
              <button type="button" class="ec-btn" data-go="settings">${glyph('gear')}Settings</button></div>
          </div>
          <div class="ec-body" data-sure hidden><p class="ec-lede" data-sure-text></p>
            <div class="ec-rows"><button type="button" class="ec-btn primary" data-stay>Keep playing</button><button type="button" class="ec-btn danger" data-leave>Leave the run</button></div>
          </div>
        </div></div>
      </section>`;
    overlay.addEventListener('click', (e) => this.click(e.target as HTMLElement, e.clientX, e.clientY));
    // Letters typed into a box mustn't work the game's keys.
    for (const type of ['keydown', 'keyup'] as const)
      overlay.addEventListener(type, (e) => {
        if (e.target instanceof HTMLInputElement && (e as KeyboardEvent).code !== 'Escape' && (e as KeyboardEvent).code !== 'Tab') e.stopPropagation();
      });
    this.q('[data-name-form]').addEventListener('submit', (e) => {
      e.preventDefault();
      this.play();
    });
    this.q('[data-name]').addEventListener('input', () => this.complain(''));
    this.q('[data-who-list]').addEventListener('submit', (e) => {
      e.preventDefault();
      this.rename();
    });
    const code = this.q<HTMLInputElement>('[data-join-code]');
    this.q('[data-join]').addEventListener('submit', (e) => {
      e.preventDefault();
      const c = normalizeCode(code.value);
      if (c) location.search = `?join=${c}`;
      else {
        this.q('[data-join-note]').hidden = false; // (what was typed stays, to be put right)
        code.focus();
      }
    });
    code.addEventListener('input', () => (this.q('[data-join-note]').hidden = true));
    addEventListener('keydown', (e) => this.key(e));
    this.setMuted(false);
    workSettings(this.q('[data-settings]'), (c) => this.on.setting(c));
    this.el.querySelector('[data-full]')?.addEventListener('click', () => void toggleFullscreen());
    onFullscreenChange(() => this.showFull());
    this.showFull();
    this.draw();
  }

  private q<T extends HTMLElement = HTMLElement>(s: string): T {
    return this.el.querySelector<T>(s)!;
  }

  get open(): boolean {
    return !this.el.hidden;
  }

  /** The card of a run is up, or the settings opened from it: the run stays in view behind. */
  get overRun(): boolean {
    return this.screen === 'pause' || (this.screen === 'settings' && this.fromCard);
  }

  /** The level the next run starts in. */
  get startRoom(): number {
    return Math.min(this.start, this.progress.furthest);
  }

  setProgress(p: Progress): void {
    this.progress = p;
    this.draw();
  }

  show(screen: Screen): void {
    this.removing = this.renaming = 0;
    this.leaving = false;
    this.managing = false;
    if (!activeProfile()) this.fresh = true;
    const from = this.screen;
    if (screen === 'settings') this.fromCard = from === 'pause';
    if (screen === 'saves') this.savesOnCard = from === 'pause';
    this.screen = screen;
    this.draw();
    if (!this.open || screen === 'pause') return;
    // The focus: back on what opened the screen just left, or on what comes first in the new one.
    const back = screen === 'home' ? this.q(`.home-col [data-go="${from}"]`) : null;
    if (screen === 'setup') this.q(this.fresh && !this.touch ? '[data-name]' : '[data-play]').focus({ preventScroll: true });
    else if (screen === 'home') (back?.offsetParent ? back : this.q(`.home-col [data-go="${this.saves.length ? 'saves' : 'setup'}"]`)).focus({ preventScroll: true });
    else (this.q(`[data-screen="${screen}"] .ec-panel button`) as HTMLElement | null)?.focus({ preventScroll: true });
  }

  /** Who has joined (HTML), and what starting will be called. */
  setFriend(html: string, start: string): void {
    this.q('[data-friend]').innerHTML = html;
    this.q('[data-begin] span').textContent = start;
  }

  /** The card of a paused (`going`) or finished run. `message` is HTML. */
  card(title: string, message: string, button: string, going = false): void {
    this.going = going;
    this.cardTitle = title;
    this.q('[data-message]').innerHTML = message;
    this.q('[data-resume] span').textContent = button;
    this.show('pause');
    // (A finished run: not on the button, or a player still tapping Space for a dash would start the next one unseen.)
    this.q(going ? '[data-resume]' : '[data-frame]').focus({ preventScroll: true });
  }

  /** Which hero is drawn at this spot of the window (the stage knows). */
  onStageClick?: (x: number, y: number) => HeroClass | null;

  /** How much of the window the setup's panels cover, at the right and at the bottom (0 … 1). */
  covered(): { right: number; below: number } {
    const card = this.q('.setup-card').getBoundingClientRect();
    const foot = this.q('.stage-foot');
    const floor = foot.hidden ? innerHeight : foot.getBoundingClientRect().top;
    const wide = card.left > innerWidth * 0.35;
    return { right: wide ? 1 - card.left / innerWidth : 0, below: 1 - (wide ? floor : Math.min(card.top, floor)) / innerHeight };
  }

  /** The heroes have come: until then the painting is shown. */
  stageReady(): void {
    this.el.classList.add('staged');
  }

  pickHero(h: HeroClass): void {
    if (h !== this.hero) {
      this.hero = h;
      if (!this.fresh) saveHero(h);
      this.on.hero(h);
    }
    this.draw();
  }

  private click(t: HTMLElement, x: number, y: number): void {
    const has = (name: string) => t.closest<HTMLElement>(`[data-${name}]`)?.getAttribute(`data-${name}`) ?? null;
    let v: string | null;
    if ((v = has('go')) !== null) this.show(v as Screen);
    else if (has('settings-back') !== null) this.closeSettings();
    else if (has('saves-back') !== null) this.show(this.savesOnCard ? 'pause' : 'home');
    else if (has('last') !== null) this.show('saves');
    else if ((v = has('save')) !== null) this.on.load(this.saves[Number(v)]);
    else if (has('keys') !== null) this.on.keys();
    else if (has('tale') !== null) this.on.tale();
    else if (has('mute') !== null) this.on.mute();
    else if ((v = has('help-tab')) !== null) {
      this.helpTab = v as HelpTab;
      this.draw();
      this.q(`[data-help-tab="${v}"]`).focus();
    }
    else if (has('play') !== null) this.play();
    else if (has('begin') !== null) {
      if (this.fresh) this.show('setup'); // (someone new gives their name first)
      this.play();
    }
    else if (has('resume') !== null) this.on.play();
    else if (has('leave') !== null) this.leave();
    else if (has('stay') !== null) this.stay();
    else if ((v = has('hero')) !== null) this.pickHero(v as HeroClass);
    else if ((v = has('diff')) !== null) {
      setDifficulty(v as Difficulty, !this.fresh);
      this.draw();
    } else if ((v = has('level')) !== null) {
      this.start = Number(v);
      this.draw();
      this.q(`[data-level="${v}"]`).focus();
    } else if ((v = has('rename')) !== null) {
      this.renaming = Number(v);
      this.draw();
      this.q<HTMLInputElement>('[data-new-name]').select();
    } else if ((v = has('remove')) !== null) {
      this.removing = Number(v);
      this.draw();
      this.q('[data-keep]').focus();
    } else if (has('keep') !== null) this.keep();
    else if (has('forget') !== null) this.forget();
    else if (has('manage') !== null) {
      this.managing = !this.managing;
      this.renaming = 0;
      this.draw();
      this.q('[data-manage]').focus();
    } else if (has('new') !== null) this.newPlayer();
    else if ((v = has('profile')) !== null) {
      useProfile(Number(v));
      this.changedProfile();
      this.draw();
      this.q('[data-screen="who"] [data-go="home"]').focus();
    } else if (this.screen === 'setup' && !t.closest('.setup-card, .stage-foot')) {
      const h = this.onStageClick?.(x, y);
      if (h) this.pickHero(h);
    } else if (this.screen === 'pause' && !t.closest('.ec-panel') && this.going && !this.leaving) this.on.play();
  }

  private key(e: KeyboardEvent): void {
    const frame = this.open && this.el.querySelector<HTMLElement>(`[data-screen="${this.screen}"] .ec-panel`);
    if (frame) trapTab(frame, e);
    // (Typing a name: only Esc is the menu's.)
    if (this.open && e.code === 'Escape' && e.target instanceof HTMLInputElement) {
      if (this.renaming) {
        this.renaming = 0;
        this.draw();
      } else if (this.screen === 'settings') this.closeSettings();
      else this.show('home');
      return;
    }
    if (!this.open || e.repeat || e.target instanceof HTMLInputElement || document.querySelector('.keys-panel:not([hidden])')) return;
    if (this.screen === 'home') {
      // (On a button, Enter presses that button.)
      if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault(); // (or it would press the button that is about to have the focus)
        this.show(this.saves.length ? 'saves' : 'setup');
      }
    } else if (this.screen === 'setup') {
      const step = e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowRight' ? 1 : 0;
      if (step) this.pickHero(PLAYED[(PLAYED.indexOf(this.hero) + step + PLAYED.length) % PLAYED.length]);
      if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) this.play();
      if (e.code === 'Escape') this.show('home');
    } else if (e.code === 'Escape') {
      if (this.screen === 'settings') this.closeSettings();
      else if (this.screen === 'saves' && this.savesOnCard) this.show('pause');
      else if (this.removing) this.keep();
      else if (this.screen !== 'pause') this.show('home');
      else if (this.leaving) this.stay();
    }
  }

  /** Off to play; a new player needs a name first. */
  private play(): void {
    if (this.fresh) {
      const box = this.q<HTMLInputElement>('[data-name]');
      if (!addProfile(box.value)) {
        this.complain(box.value.trim() ? 'Someone already has that name.' : 'Type your name first.');
        box.focus();
        return;
      }
      box.value = '';
      box.blur();
      this.fresh = false;
      saveHero(this.hero);
      setDifficulty(difficulty());
      this.progress = loadProgress();
      this.on.profile();
      this.draw();
    }
    this.on.play();
  }

  private complain(text: string): void {
    const el = this.q('[data-bad-name]');
    el.textContent = text;
    el.hidden = !text;
  }

  /** Someone new: they start from the first level, with whichever hero stands in front. */
  private newPlayer(): void {
    this.fresh = true;
    this.progress = { furthest: 0, wins: [] };
    this.start = 0;
    this.complain('');
    this.show('setup');
    this.q('[data-name]').focus();
  }

  /** Giving up a run that's still going is asked about first. */
  private leave(): void {
    if (!this.leaving && this.going) {
      this.leaving = true;
      this.draw();
      this.q('[data-stay]').focus();
      return;
    }
    this.on.leave();
    this.show('home');
  }

  /** Not leaving after all: back to the card. */
  private stay(): void {
    this.leaving = false;
    this.draw();
    this.q('[data-card] [data-leave]').focus();
  }

  private rename(): void {
    const box = this.q<HTMLInputElement>('[data-new-name]');
    if (!renameProfile(this.renaming, box.value)) {
      box.classList.add('bad');
      box.focus();
      return;
    }
    this.renaming = 0;
    this.draw();
  }

  /** Not removing them after all. */
  private keep(): void {
    const id = this.removing;
    this.removing = 0;
    this.draw();
    this.q(`[data-remove="${id}"]`).focus();
  }

  private forget(): void {
    const was = activeProfile()?.id;
    removeProfile(this.removing);
    if (was === this.removing) this.changedProfile();
    this.removing = 0;
    if (!profiles().length) return this.show('home');
    this.draw();
    this.q('[data-manage]').focus();
  }

  /** Back to where they were opened: the title, or the pause card. */
  private closeSettings(): void {
    this.show(this.fromCard ? 'pause' : 'home');
    if (this.screen === 'pause') this.q('[data-card] [data-go="settings"]').focus({ preventScroll: true });
  }

  /** The page fills the screen, or not. */
  private showFull(): void {
    showSettings(this.q('[data-settings]'));
    const b = this.el.querySelector<HTMLElement>('[data-full]');
    if (!b) return;
    b.innerHTML = glyph(isFullscreen() ? 'unfull' : 'full');
    b.ariaLabel = b.title = isFullscreen() ? 'Leave full screen' : 'Full screen';
  }

  /** Everything is silent, or not (called after every change of the settings). */
  setMuted(muted: boolean): void {
    showSettings(this.q('[data-settings]'));
    const b = this.q('[data-mute]');
    b.innerHTML = glyph(muted ? 'mute' : 'sound');
    b.setAttribute('aria-pressed', String(muted));
    b.ariaLabel = b.title = `Sound ${muted ? 'off' : 'on'} (U)`;
  }

  /** The run was saved, or somebody else plays. */
  savesChanged(): void {
    this.saves = activeProfile() ? loadSaves() : [];
    this.draw();
  }

  /** Someone else plays: their hero, difficulty and levels. */
  private changedProfile(): void {
    this.saves = activeProfile() ? loadSaves() : [];
    this.fresh = !activeProfile();
    this.complain('');
    reloadDifficulty();
    this.hero = loadHero();
    this.progress = loadProgress();
    this.start = 0;
    this.on.hero(this.hero);
    this.on.profile();
  }

  private draw(): void {
    for (const s of this.el.querySelectorAll<HTMLElement>('[data-screen]')) s.hidden = s.dataset.screen !== this.screen;
    this.el.dataset.at = this.overRun ? 'pause' : this.screen;
    const me = activeProfile();
    const { wins } = this.progress;
    this.q('[data-trophies]').hidden = !wins.length;
    this.q('[data-trophies]').textContent = `Ash King beaten: ${DIFFICULTY_LIST.filter((d) => wins.includes(d)).map((d) => DIFFICULTIES[d].label).join(', ')}`;
    if (this.screen === 'who') this.drawWho(me);
    if (this.screen === 'home') this.drawHome(me);
    if (this.screen === 'setup') this.drawSetup(me);
    if (this.screen === 'help') this.drawHelp();
    if (this.screen === 'saves') this.drawSaves();
    this.q('[data-last]').hidden = this.going || !this.saves.length;
    this.q('[data-resume]').classList.toggle('primary', this.going || !this.saves.length);
    this.q('[data-sure-text]').textContent = this.saves.length ? 'You can go on from your last save. What you did since then is lost.' : 'This run will be over. Its score still counts.';
    this.q('[data-title]').textContent = this.leaving ? 'Leave this run?' : this.cardTitle;
    this.q('[data-card]').hidden = this.leaving;
    this.q('[data-sure]').hidden = !this.leaving;
    this.q('[data-sleeper]').hidden = !this.going || !this.crab;
  }

  /** The furthest level somebody has reached (0 …), and their best score. */
  private reached(id: number): { level: number; best: number } {
    const read = (what: string) => {
      try {
        return JSON.parse(savedBy(id, what) ?? '{}') ?? {};
      } catch {
        return {}; // junk: nothing reached
      }
    };
    return { level: Math.min(ROOMS.length - 1, Math.max(0, Number(read('progress').furthest) || 0)), best: Number(read('best').score) || 0 };
  }

  private drawWho(me: Profile | null): void {
    const all = profiles();
    const gone = all.find((p) => p.id === this.removing);
    this.q('[data-who-title]').textContent = gone ? `Remove ${gone.name}?` : 'Players';
    if (gone) {
      const { level, best } = this.reached(gone.id);
      const has = [level ? `the levels up to ${ROOMS[level].name}` : '', best ? `the best score, ${best} points` : '', (JSON.parse(savedBy(gone.id, 'saves') ?? '[]') as unknown[]).length ? 'the saved games' : ''].filter(Boolean).join(', and ');
      this.q('[data-who-list]').innerHTML = `<p class="ec-lede">${has ? `This deletes ${has}.` : `${esc(gone.name)} has nothing saved yet.`} It can’t be undone.</p>`;
      this.q('[data-who-acts]').innerHTML = btn('data-keep', `Keep ${esc(gone.name)}`, 'primary') + btn('data-forget', `Remove ${esc(gone.name)}`, 'danger');
      return;
    }
    this.q('[data-who-list]').innerHTML = `<div class="ec-rows">${all
      .map((p) => {
        const { level, best } = this.reached(p.id);
        const on = p.id === me?.id && !this.fresh;
        if (p.id === this.renaming)
          return `<form class="ec-row">${crest(p)}<input data-new-name maxlength="${MAX_NAME}" value="${esc(p.name)}" autocomplete="off" spellcheck="false" aria-label="New name" /><button type="submit" class="ec-btn small primary">Save</button></form>`;
        const side = this.managing
          ? btn(`data-rename="${p.id}"`, 'Rename', 'small') + btn(`data-remove="${p.id}"`, 'Remove', 'small')
          : on ? `<span class="on-now">${glyph('check')}Playing now</span>` : btn(`data-profile="${p.id}"`, 'Choose', 'small');
        return `<div class="ec-row${on ? ' sel' : ''}">${crest(p)}<div><b>${esc(p.name)}</b><p>${ROOMS[level].name} · level ${level + 1}${best ? ` · best ${best}` : ''}</p></div><span class="end">${side}</span></div>`;
      })
      .join('')}</div>`;
    this.q('[data-who-acts]').innerHTML =
      btn('data-go="home"', 'Back') + btn('data-manage', this.managing ? 'Done' : 'Manage', '') + (all.length < MAX_PROFILES ? btn('data-new', 'New player') : '');
  }

  /** The last three saves, the newest first. */
  private drawSaves(): void {
    this.q('[data-saves]').innerHTML = `<div class="ec-rows">${this.saves
      .map((s, i) => {
        const spot = s.where === 'road' ? 'On the road' : s.where === 'start' || !s.place ? 'The start of the level' : `${s.where === 'in' ? 'Going into' : 'Coming out of'} ${ANNEX_NAMES[s.place].replace(/^The /, 'the ')}`;
        const who = `${PLAYED.length > 1 ? `${HEROES[s.hero].name} · ` : ''}Hero level ${levelFor(s.run.skills[0])} · ${s.run.inv.g} gold · ${DIFFICULTIES[s.difficulty].label}`;
        const pic = s.where !== 'start' && s.place ? pics(ANNEX_ICONS[s.place]) : `<span class="num">${s.room + 1}</span>`;
        return `<div class="ec-row"><span class="ic">${pic}</span><div><b>Level ${s.room + 1} · ${ROOMS[s.room].name}</b><p>${spot}</p><p>${who}</p><p class="when">${whenWords(s.at)}</p></div><span class="end">${btn(`data-save="${i}" aria-label="Play from ${ROOMS[s.room].name}, ${spot}"`, `${glyph('play')}<span>Play</span>`, i ? 'small' : 'small primary')}</span></div>`;
      })
      .join('')}</div>`;
  }

  private drawHelp(): void {
    this.q('[data-help-tabs]').innerHTML = HELP.map((t) => btn(`data-help-tab="${t}"`, t[0].toUpperCase() + t.slice(1), `small${t === this.helpTab ? ' on' : ''}`).replace('<button', `<button aria-pressed="${t === this.helpTab}"`)).join('');
    this.q('[data-help-page]').innerHTML = helpPage(this.helpTab, this.touch);
  }

  private drawHome(me: Profile | null): void {
    this.q('[data-me]').innerHTML = me ? `Playing as <b>${esc(me.name)}</b>` : '';
    this.q('.home-col [data-go="who"]').hidden = !profiles().length;
    this.q('.home-col [data-go="saves"]').hidden = !this.saves.length;
    const play = this.q('.home-col [data-go="setup"]');
    play.classList.toggle('primary', !this.saves.length);
    play.querySelector('span')!.textContent = this.saves.length ? 'New Game' : 'Play';
  }

  private drawSetup(me: Profile | null): void {
    // The name: a box for someone new, or who is playing.
    this.q('[data-name-form]').hidden = !this.fresh;
    this.q('[data-setup-me]').hidden = this.fresh;
    this.q('[data-setup-me]').innerHTML = me ? `${crest(me)}<b>${esc(me.name)}</b>${btn('data-go="who"', 'Change', 'small')}` : '';
    const d = HEROES[this.hero];
    const press = (b: HTMLElement, on: boolean) => b.setAttribute('aria-pressed', String(on));
    for (const b of this.el.querySelectorAll<HTMLElement>('[data-hero]')) press(b, b.dataset.hero === this.hero);
    for (const b of this.el.querySelectorAll<HTMLElement>('[data-diff]')) press(b, b.dataset.diff === difficulty());
    this.q('[data-diff-about]').textContent = DIFFICULTIES[difficulty()].blurb;
    this.q('[data-hero-name]').textContent = d.name;
    this.q('[data-about]').innerHTML = `<p>${d.blurb} <span class="perk">${RACES[d.race].perk}.</span></p>
      <ul class="kit">${KITS[this.hero].map((id) => `<li title="${esc(SKILLS[id].description)}"><span>${pics(SKILLS[id].icon)}</span><b>${SKILLS[id].name}</b></li>`).join('')}</ul>`;
    const far = this.progress.furthest;
    this.q('[data-levels-wrap]').hidden = far === 0;
    this.q('[data-levels]').innerHTML = ROOMS.map((_, i) => btn(`data-level="${i}"`, String(i + 1), 'small', i > far).replace('<button', `<button aria-pressed="${i === this.startRoom}"`)).join('');
    this.q('[data-level-name]').textContent = ROOMS[this.startRoom].name;
  }
}
