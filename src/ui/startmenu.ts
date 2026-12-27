import { glyph, ribbon, trapTab } from './frame';
import { pics } from './icon';
import { DIFFICULTIES, DIFFICULTY_LIST, difficulty, reloadDifficulty, setDifficulty, type Difficulty } from '../game/difficulty';
import { HEROES, loadHero, PLAYED, RACES, saveHero, type HeroClass } from '../game/heroes';
import { activeProfile, addProfile, MAX_NAME, MAX_PROFILES, profiles, removeProfile, renameProfile, savedBy, useProfile, type Profile } from '../game/profiles';
import { loadProgress, type Progress } from '../game/progress';
import { KITS, SKILLS } from '../game/skills';
import { normalizeCode } from '../net/protocol';
import { ROOMS } from '../world/rooms';

/**
 * The menu. Its main screen has everything needed to start: the heroes on a 3D stage (heroStage.ts),
 * and a card with the chosen one, the player's name, the difficulty and Play. Besides it: how to play,
 * playing together, the players kept (to rename or remove), and the card of a paused or finished run.
 */
export type Screen = 'home' | 'who' | 'help' | 'together' | 'pause';

const CRESTS = ['#d8573c', '#3c7fd8', '#3fa35b', '#a052c8', '#d99a26', '#2aa5a0'];

export interface MenuEvents {
  /** Start a run, or go on with the paused one. */
  play(): void;
  hero(h: HeroClass): void;
  /** Give the run up and go back to the title. */
  leave(): void;
  keys(): void;
  /** Another player: their best score is to be shown. */
  profile(): void;
}

const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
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
  [key('Esc'), 'Pause · <kbd>U</kbd> sound off'],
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
const RULES = [
  '<b>Seven levels.</b> In each, find the guardian in the north and beat it. Then the door to the next level opens.',
  '<b>Monsters sleep in packs</b> until you come near, so take them one pack at a time.',
  '<b>Skills use stamina</b> (yellow dots), <b>spells use mana</b> (the blue gem). Both come back by themselves.',
  '<b>Levelling up</b> gives a point to raise a skill. The strongest skill opens at level 8.',
  '<b>Monsters and chests</b> drop gold, gear, potions and spell scrolls. Gear works once you put it on in the bag.',
  '<b>After a guardian</b> the merchant comes to trade, and the god of magic teaches new spells for gold.',
  '<b>No health left?</b> The run is over, but you can start again from any level you have reached.',
];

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
  private leaving = false;
  /** The card is a paused run's, not a finished one's. */
  private going = false;
  private cardTitle = '';
  /** The familiar is the crab (or nobody plays one): it naps on the pause card. */
  crab = true;
  private readonly el: HTMLElement;

  private readonly on: MenuEvents;

  constructor(overlay: HTMLElement, touch: boolean, on: MenuEvents) {
    this.el = overlay;
    this.on = on;
    overlay.innerHTML = `
      <section class="screen home" data-screen="home">
        <h1 class="logo"><span>Elf</span><i>&amp;</i><span>Crab</span></h1>
        <aside class="hero-card">
          <div class="pick-about" data-about></div>
          <div class="player">
            <span class="label">Your name</span>
            <form class="name-form" data-name-form><input data-name maxlength="${MAX_NAME}" placeholder="Type your name" autocomplete="off" spellcheck="false" aria-label="Your name" /></form>
            <p class="bad-name" data-bad-name hidden></p>
            <div class="players" data-players></div>
          </div>
          <span class="label">Difficulty</span>
          <div class="seg" data-difficulty>${DIFFICULTY_LIST.map((d) => `<button type="button" data-diff="${d}">${DIFFICULTIES[d].label}</button>`).join('')}</div>
          <div data-levels-wrap><span class="label">Start in</span><div class="levels" data-levels></div><span class="hint" data-level-name></span></div>
          <button type="button" class="big-btn" data-play>Play</button>
        </aside>
        <div class="stage-foot">
          <div class="pick-names" data-heroes${PLAYED.length < 2 ? ' hidden' : ''}>${PLAYED.map((h) => `<button type="button" data-hero="${h}">${HEROES[h].name}</button>`).join('')}</div>
          <div class="home-row"><button type="button" class="soft-btn" data-go="help">How to play</button><button type="button" class="soft-btn" data-go="together">Play together</button></div>
          <p class="home-best"><span data-best hidden></span><span data-trophies hidden></span></p>
        </div>
      </section>

      <section class="screen help" data-screen="help" hidden>
        <div class="sheet wide"><h2>How to play</h2>
          <div class="help-cols">
            <div><h3>${touch ? 'Controls' : 'Keyboard and mouse'}</h3><dl class="controls">${(touch ? THUMBS : KEYBOARD).map(([k, what]) => `<dt>${k}</dt><dd>${what}</dd>`).join('')}</dl></div>
            <div><h3>The game</h3><ul class="rules">${RULES.map((r) => `<li>${r}</li>`).join('')}</ul></div>
          </div>
          <div class="sheet-foot"><button type="button" class="soft-btn" data-go="home">Back</button>${touch ? '' : '<button type="button" class="soft-btn" data-keys>Controls</button>'}</div>
        </div>
      </section>

      <section class="screen who" data-screen="who" hidden>
        <div class="sheet"><h2>Players</h2><div class="who-list" data-who-list></div>
          <button type="button" class="soft-btn back" data-go="home">Back</button>
        </div>
      </section>

      <section class="screen together" data-screen="together" hidden>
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

      <section class="screen pause" data-screen="pause" hidden>
        <div class="ec ec-wrap"><div class="ec-panel compact" role="dialog" aria-modal="true" aria-labelledby="card-title" tabindex="-1" data-frame>${ribbon('', 'id="card-title" data-title')}
          <div class="sleeper" data-sleeper aria-hidden="true"><img src="${import.meta.env.BASE_URL}art/sleep.webp" alt="" /><b>zZZ</b></div>
          <div class="ec-body" data-card><p class="ec-lede" data-message></p>
            <div class="ec-rows"><button type="button" class="ec-btn primary" data-resume>${glyph('play')}<span></span></button>
              <div class="ec-two"><button type="button" class="ec-btn" data-keys>${glyph('key')}Controls</button><button type="button" class="ec-btn" data-leave>${glyph('home')}Main Menu</button></div></div>
          </div>
          <div class="ec-body" data-sure hidden><p class="ec-lede">This run will be over. Its score still counts.</p>
            <div class="ec-rows"><button type="button" class="ec-btn primary" data-stay>Keep playing</button><button type="button" class="ec-btn danger" data-leave>Leave the run</button></div>
          </div>
        </div></div>
      </section>`;
    overlay.addEventListener('click', (e) => this.click(e.target as HTMLElement, e.clientX, e.clientY));
    // Letters typed into a box mustn't work the game's keys.
    for (const type of ['keydown', 'keyup'] as const)
      overlay.addEventListener(type, (e) => {
        if (e.target instanceof HTMLInputElement) e.stopPropagation();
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
    this.draw();
  }

  private q<T extends HTMLElement = HTMLElement>(s: string): T {
    return this.el.querySelector<T>(s)!;
  }

  get open(): boolean {
    return !this.el.hidden;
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
    if (screen === 'home' && !activeProfile()) this.fresh = true;
    const from = this.screen;
    this.screen = screen;
    this.draw();
    if (screen === 'home' && from === 'together') this.q('.stage-foot [data-go="together"]').focus();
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

  /** How much of the window the main screen's panels cover, at the right and at the bottom (0 … 1). */
  covered(): { right: number; below: number } {
    const card = this.q('.hero-card').getBoundingClientRect();
    const foot = this.q('.stage-foot').getBoundingClientRect();
    const wide = card.left > innerWidth * 0.35;
    return { right: wide ? 1 - card.left / innerWidth : 0, below: 1 - (wide ? foot.top : Math.min(card.top, foot.top)) / innerHeight };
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
    else if (has('keys') !== null) this.on.keys();
    else if (has('play') !== null) this.play();
    else if (has('begin') !== null) {
      if (this.fresh) this.show('home'); // (someone new gives their name first)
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
    } else if ((v = has('rename')) !== null) {
      this.renaming = Number(v);
      this.removing = 0;
      this.draw();
      this.q<HTMLInputElement>('[data-new-name]').select();
    } else if ((v = has('remove')) !== null) this.remove(Number(v));
    else if (has('new') !== null) this.newPlayer();
    else if ((v = has('profile')) !== null) {
      useProfile(Number(v));
      this.changedProfile();
      this.show('home');
    } else if (this.screen === 'home' && !t.closest('.hero-card, .stage-foot')) {
      const h = this.onStageClick?.(x, y);
      if (h) this.pickHero(h);
    } else if (this.screen === 'pause' && !t.closest('.ec-panel') && this.going && !this.leaving) this.on.play();
  }

  private key(e: KeyboardEvent): void {
    const frame = this.open && this.el.querySelector<HTMLElement>(`[data-screen="${this.screen}"] .ec-panel`);
    if (frame) trapTab(frame, e);
    if (!this.open || e.repeat || e.target instanceof HTMLInputElement || document.querySelector('.keys-panel:not([hidden])')) return;
    if (this.screen === 'home') {
      const step = e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowRight' ? 1 : 0;
      if (step) this.pickHero(PLAYED[(PLAYED.indexOf(this.hero) + step + PLAYED.length) % PLAYED.length]);
      // (On a button, Enter presses that button.)
      if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) this.play();
    } else if (e.code === 'Escape') {
      if (this.screen !== 'pause') this.show('home');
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
    this.show('home');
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

  private remove(id: number): void {
    if (this.removing !== id) {
      this.removing = id; // (a second press does it)
      this.draw();
      return;
    }
    const was = activeProfile()?.id;
    removeProfile(id);
    this.removing = 0;
    if (was === id) this.changedProfile();
    if (profiles().length) this.draw();
    else this.show('home');
  }

  /** Someone else plays: their hero, difficulty and levels. */
  private changedProfile(): void {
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
    this.el.dataset.at = this.screen;
    const me = activeProfile();
    const { wins } = this.progress;
    this.q('[data-trophies]').hidden = !wins.length;
    this.q('[data-trophies]').textContent = `Ash King beaten: ${DIFFICULTY_LIST.filter((d) => wins.includes(d)).map((d) => DIFFICULTIES[d].label).join(', ')}`;
    if (this.screen === 'who') this.drawWho(me);
    if (this.screen === 'home') this.drawHome(me);
    this.q('[data-title]').textContent = this.leaving ? 'Leave this run?' : this.cardTitle;
    this.q('[data-card]').hidden = this.leaving;
    this.q('[data-sure]').hidden = !this.leaving;
    this.q('[data-sleeper]').hidden = !this.going || !this.crab;
  }

  private drawWho(me: Profile | null): void {
    const all = profiles();
    const list = this.q('[data-who-list]');
    list.innerHTML =
      all
        .map((p) => {
          let level = 1;
          try {
            level = (JSON.parse(savedBy(p.id, 'progress') ?? '{}').furthest ?? 0) + 1;
          } catch {
            // junk: level 1
          }
          const saved = savedBy(p.id, 'hero') as HeroClass;
          const hero = HEROES[PLAYED.includes(saved) ? saved : 'elf'];
          if (p.id === this.renaming)
            return `<form class="name-form who-row">${crest(p)}<input data-new-name maxlength="${MAX_NAME}" value="${esc(p.name)}" autocomplete="off" spellcheck="false" aria-label="New name" /><button type="submit" class="mini-btn">Save</button></form>`;
          return `<div class="who-row${p.id === me?.id ? ' on' : ''}"><button type="button" class="who-main" data-profile="${p.id}">${crest(p)}<span><b>${esc(p.name)}</b><small>${hero.name} · level ${Math.min(ROOMS.length, level)}</small></span></button>
            <button type="button" class="mini-btn" data-rename="${p.id}">Rename</button><button type="button" class="mini-btn${this.removing === p.id ? ' sure' : ''}" data-remove="${p.id}">${this.removing === p.id ? 'Sure?' : 'Remove'}</button></div>`;
        })
        .join('');
  }

  private drawHome(me: Profile | null): void {
    // The name: a box for someone new, or who of those kept is playing.
    const all = profiles();
    this.q('[data-name-form]').hidden = !this.fresh;
    this.q('[data-players]').innerHTML =
      all.map((p) => `<button type="button" data-profile="${p.id}" class="${!this.fresh && p.id === me?.id ? 'on' : ''}">${crest(p)}${esc(p.name)}</button>`).join('') +
      (all.length && all.length < MAX_PROFILES && !this.fresh ? '<button type="button" data-new>+ New</button>' : '') +
      (all.length ? '<button type="button" class="edit" data-go="who">Edit</button>' : '');
    const h = this.hero;
    const d = HEROES[h];
    for (const b of this.el.querySelectorAll<HTMLElement>('[data-hero]')) b.classList.toggle('on', b.dataset.hero === h);
    for (const b of this.el.querySelectorAll<HTMLElement>('[data-diff]')) b.classList.toggle('on', b.dataset.diff === difficulty());
    const bar = (label: string, k: number, color: string) => `<div class="bar"><span>${label}</span><i style="--k:${k};--c:${color}"></i></div>`;
    this.q('[data-about]').innerHTML = `<h3>${d.name}</h3><p class="race">${RACES[d.race].perk}</p><p>${d.blurb}</p>
      ${bar('Health', d.hp / 150, '#e2483d')}${bar('Armour', d.armor / 0.25, '#9fb0c8')}${bar('Magic', d.mana ? 1 : 0.5, '#4f8dff')}
      <ul class="kit">${KITS[h].map((id) => `<li title="${esc(SKILLS[id].description)}"><span>${pics(SKILLS[id].icon)}</span>${SKILLS[id].name}</li>`).join('')}</ul>`;
    const far = this.progress.furthest;
    this.q('[data-levels-wrap]').hidden = far === 0;
    this.q('[data-levels]').innerHTML = ROOMS.map((_, i) => `<button type="button" data-level="${i}"${i > far ? ' disabled' : ''} class="${i === this.startRoom ? 'on' : ''}">${i + 1}</button>`).join('');
    this.q('[data-level-name]').textContent = ROOMS[this.startRoom].name;
  }
}
