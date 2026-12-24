import { DIFFICULTIES, DIFFICULTY_LIST, difficulty, reloadDifficulty, setDifficulty, type Difficulty } from '../game/difficulty';
import { HEROES, HERO_CLASSES, loadHero, RACES, saveHero, type HeroClass } from '../game/heroes';
import { activeProfile, addProfile, MAX_NAME, MAX_PROFILES, profiles, removeProfile, renameProfile, savedBy, useProfile, type Profile } from '../game/profiles';
import { loadProgress, type Progress } from '../game/progress';
import { KITS, SKILLS } from '../game/skills';
import { normalizeCode } from '../net/protocol';
import { ROOMS } from '../world/rooms';

/**
 * The menu's screens: the title, who's playing (profiles), the hero picker (its heroes stand on a 3D
 * stage behind it: heroStage.ts), playing together, and the card shown when a run is paused or over.
 */
export type Screen = 'home' | 'who' | 'pick' | 'together' | 'pause';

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

export class StartMenu {
  screen: Screen = 'home';
  hero: HeroClass = loadHero();
  private progress: Progress = loadProgress();
  private start = 0;
  /** The profile being renamed (0: a new one is being named; −1: neither). */
  private naming = -1;
  private removing = 0;
  /** Where the name screen leads to. */
  private next: Screen = 'home';
  private leaving = false;
  private readonly el: HTMLElement;

  private readonly on: MenuEvents;

  constructor(overlay: HTMLElement, keysHelp: string, on: MenuEvents) {
    this.el = overlay;
    this.on = on;
    overlay.innerHTML = `
      <section class="screen home" data-screen="home">
        <button type="button" class="who-chip" data-go="who"></button>
        <h1 class="logo"><span>Elf</span><i>&amp;</i><span>Crab</span></h1>
        <nav class="home-nav">
          <button type="button" class="big-btn" data-go="pick">Play</button>
          <div class="home-row">
            <button type="button" class="soft-btn" data-go="together">Play together</button>
            <button type="button" class="soft-btn" data-help>How to play</button>
            <button type="button" class="soft-btn" data-keys>Keys</button>
          </div>
          <div class="help" data-help-text hidden>${keysHelp}</div>
          <p class="home-best"><span data-best hidden></span><span data-trophies hidden></span></p>
        </nav>
      </section>

      <section class="screen who" data-screen="who" hidden>
        <div class="sheet"><h2 data-who-title>Who’s playing?</h2><div class="who-list" data-who-list></div>
          <form class="name-form" data-name-form hidden>
            <input data-name maxlength="${MAX_NAME}" placeholder="Your name" autocomplete="off" spellcheck="false" aria-label="Your name" />
            <button type="submit" class="big-btn small">OK</button>
            <p class="bad-name" data-bad-name></p>
          </form>
          <button type="button" class="soft-btn back" data-back>Back</button>
        </div>
      </section>

      <section class="screen pick" data-screen="pick" hidden>
        <header class="pick-head"><button type="button" class="soft-btn" data-go="home">Back</button><h2>Choose your hero</h2></header>
        <aside class="hero-card">
          <div class="pick-about" data-about></div>
          <span class="label">Difficulty</span>
          <div class="seg" data-difficulty>${DIFFICULTY_LIST.map((d) => `<button type="button" data-diff="${d}">${DIFFICULTIES[d].label}</button>`).join('')}</div>
          <div data-levels-wrap><span class="label">Start in</span><div class="levels" data-levels></div><span class="hint" data-level-name></span></div>
          <button type="button" class="big-btn" data-play>Begin</button>
        </aside>
        <div class="pick-names" data-heroes>${HERO_CLASSES.map((h) => `<button type="button" data-hero="${h}">${HEROES[h].name}</button>`).join('')}</div>
        <p class="stage-wait" data-stage-wait>The heroes are on their way…</p>
      </section>

      <section class="screen together" data-screen="together" hidden>
        <div class="sheet wide"><h2>Play together</h2><p class="lead">A friend helps you as your familiar, on a tablet or phone.</p>
          <div class="coop-cols">
            <div class="invite" data-invite>
              <canvas class="qr" data-qr width="112" height="112" hidden></canvas>
              <div class="invite-text"><span class="label">They scan or enter</span><div class="code" data-code>····</div><div class="invite-link" data-link></div><div class="invite-status" data-istatus>Connecting to the server…</div></div>
            </div>
            <form class="join" data-join><span class="label">Join someone’s game</span>
              <div class="join-row"><input data-join-code maxlength="5" placeholder="ABCD" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Room code" /><button type="submit" class="join-btn">Join</button></div>
              <span class="hint">Type <b>TEST</b> to practise as a familiar</span>
            </form>
          </div>
          <div class="sheet-foot"><button type="button" class="soft-btn" data-go="home">Back</button><button type="button" class="big-btn small" data-go="pick">Play</button></div>
        </div>
      </section>

      <section class="screen pause" data-screen="pause" hidden>
        <div class="sheet"><h2 data-title></h2><p class="lead" data-message></p>
          <button type="button" class="big-btn" data-resume></button>
          <div class="home-row"><button type="button" class="soft-btn" data-keys>Keys</button><button type="button" class="soft-btn" data-leave>Main menu</button></div>
        </div>
      </section>`;
    overlay.addEventListener('click', (e) => this.click(e.target as HTMLElement, e.clientX, e.clientY));
    // Letters typed into a box mustn't work the game's keys.
    for (const input of overlay.querySelectorAll('input')) for (const type of ['keydown', 'keyup'] as const) input.addEventListener(type, (e) => e.stopPropagation());
    this.q('[data-name-form]').addEventListener('submit', (e) => {
      e.preventDefault();
      this.saveName();
    });
    const code = this.q<HTMLInputElement>('[data-join-code]');
    this.q('[data-join]').addEventListener('submit', (e) => {
      e.preventDefault();
      const c = normalizeCode(code.value);
      if (c) location.search = `?join=${c}`;
      else {
        code.classList.add('bad');
        code.focus();
      }
    });
    code.addEventListener('input', () => code.classList.remove('bad'));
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
    if (screen === 'pick' && !activeProfile()) {
      // First a name.
      this.next = 'pick';
      this.naming = 0;
      screen = 'who';
    } else if (screen === 'who') {
      this.next = this.screen === 'who' ? this.next : 'home';
      this.naming = profiles().length ? -1 : 0;
    }
    this.removing = 0;
    this.leaving = false;
    this.screen = screen;
    this.q('[data-help-text]').hidden = true;
    this.draw();
    if (screen === 'who' && this.naming === 0) this.q('[data-name]').focus();
  }

  /** The card of a paused or finished run. `message` is HTML. */
  card(title: string, message: string, button: string): void {
    this.q('[data-title]').textContent = title;
    this.q('[data-message]').innerHTML = message;
    this.q('[data-resume]').textContent = button;
    this.show('pause');
  }

  /** Which hero is drawn at this spot of the window (the stage knows). */
  onStageClick?: (x: number, y: number) => HeroClass | null;

  /** How much of the window the picker's panels cover, at the right and at the bottom (0 … 1). */
  covered(): { right: number; below: number } {
    const card = this.q('.hero-card').getBoundingClientRect();
    const names = this.q('.pick-names').getBoundingClientRect();
    const wide = card.left > innerWidth * 0.35;
    return { right: wide ? 1 - card.left / innerWidth : 0, below: 1 - (wide ? names.top : Math.min(card.top, names.top)) / innerHeight };
  }

  /** The heroes have come: no need to wait for them. */
  stageReady(): void {
    this.q('[data-stage-wait]').hidden = true;
  }

  pickHero(h: HeroClass): void {
    if (h !== this.hero) {
      this.hero = h;
      saveHero(h);
      this.on.hero(h);
    }
    this.draw();
  }

  private click(t: HTMLElement, x: number, y: number): void {
    const has = (name: string) => t.closest<HTMLElement>(`[data-${name}]`)?.getAttribute(`data-${name}`) ?? null;
    let v: string | null;
    if ((v = has('go')) !== null) this.show(v as Screen);
    else if (has('back') !== null) this.back();
    else if (has('help') !== null) this.q('[data-help-text]').toggleAttribute('hidden');
    else if (has('keys') !== null) this.on.keys();
    else if (has('play') !== null || has('resume') !== null) this.on.play();
    else if (has('leave') !== null) this.leave();
    else if ((v = has('hero')) !== null) this.pickHero(v as HeroClass);
    else if ((v = has('diff')) !== null) {
      setDifficulty(v as Difficulty);
      this.draw();
    } else if ((v = has('level')) !== null) {
      this.start = Number(v);
      this.draw();
    } else if ((v = has('rename')) !== null) this.askName(Number(v));
    else if ((v = has('remove')) !== null) this.remove(Number(v));
    else if (has('new') !== null) this.askName(0);
    else if ((v = has('profile')) !== null) {
      useProfile(Number(v));
      this.changedProfile();
      this.show(this.next);
    } else if (this.screen === 'pick' && !t.closest('.hero-card, .pick-names, .pick-head')) {
      const h = this.onStageClick?.(x, y);
      if (h) this.pickHero(h);
    } else if (this.screen === 'pause' && !t.closest('.sheet') && this.q('[data-resume]').textContent === 'Resume') this.on.play();
  }

  private key(e: KeyboardEvent): void {
    if (!this.open || e.repeat || e.target instanceof HTMLInputElement || document.querySelector('.keys-panel:not([hidden])')) return;
    if (this.screen === 'pick') {
      const step = e.code === 'ArrowLeft' ? -1 : e.code === 'ArrowRight' ? 1 : 0;
      if (step) this.pickHero(HERO_CLASSES[(HERO_CLASSES.indexOf(this.hero) + step + HERO_CLASSES.length) % HERO_CLASSES.length]);
    }
    // (On a button, Enter presses that button.)
    if (e.code === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
      if (this.screen === 'home') this.show('pick');
      else if (this.screen === 'pick') this.on.play();
    } else if (e.code === 'Escape' && this.screen !== 'pause' && this.screen !== 'home') this.back();
  }

  private back(): void {
    if (this.screen === 'who' && this.naming >= 0 && profiles().length) {
      this.naming = -1;
      this.draw();
    } else this.show('home');
  }

  /** Giving a run up takes two presses while it's still going. */
  private leave(): void {
    if (!this.leaving && this.q('[data-resume]').textContent === 'Resume') {
      this.leaving = true;
      this.draw();
      return;
    }
    this.on.leave();
    this.show('home');
  }

  private askName(id: number): void {
    this.naming = id;
    this.removing = 0;
    const box = this.q<HTMLInputElement>('[data-name]');
    box.value = profiles().find((p) => p.id === id)?.name ?? '';
    this.q('[data-bad-name]').textContent = '';
    this.draw();
    box.focus();
    box.select();
  }

  private saveName(): void {
    const box = this.q<HTMLInputElement>('[data-name]');
    const ok = this.naming > 0 ? renameProfile(this.naming, box.value) : !!addProfile(box.value);
    if (!ok) {
      this.q('[data-bad-name]').textContent = box.value.trim() ? 'Someone already has that name.' : 'Type a name first.';
      box.focus();
      return;
    }
    const added = this.naming === 0;
    box.value = '';
    box.blur();
    this.naming = -1;
    if (added) {
      this.changedProfile();
      this.show(this.next);
    } else this.draw();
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
    if (!profiles().length) this.naming = 0;
    this.draw();
  }

  /** Someone else plays: their hero, difficulty and levels. */
  private changedProfile(): void {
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
    this.q('.who-chip').innerHTML = me ? `${crest(me)}<span><small>Playing as</small><b>${esc(me.name)}</b></span>` : '<span><b>Who’s playing?</b></span>';
    const { wins } = this.progress;
    this.q('[data-trophies]').hidden = !wins.length;
    this.q('[data-trophies]').textContent = `Ash King beaten: ${DIFFICULTY_LIST.filter((d) => wins.includes(d)).map((d) => DIFFICULTIES[d].label).join(', ')}`;
    if (this.screen === 'who') this.drawWho(me);
    if (this.screen === 'pick') this.drawPick();
    const leave = this.q('[data-leave]');
    leave.textContent = this.leaving ? 'Lose this run?' : 'Main menu';
    leave.classList.toggle('sure', this.leaving);
  }

  private drawWho(me: Profile | null): void {
    const all = profiles();
    const naming = this.naming >= 0;
    this.q('[data-who-title]').textContent = naming ? (this.naming ? 'New name' : 'What’s your name?') : 'Who’s playing?';
    this.q('[data-name-form]').hidden = !naming;
    const list = this.q('[data-who-list]');
    list.hidden = naming;
    list.innerHTML =
      all
        .map((p) => {
          let level = 1;
          try {
            level = (JSON.parse(savedBy(p.id, 'progress') ?? '{}').furthest ?? 0) + 1;
          } catch {
            // junk: level 1
          }
          const hero = HEROES[savedBy(p.id, 'hero') as HeroClass] ?? HEROES.elf;
          return `<div class="who-row${p.id === me?.id ? ' on' : ''}"><button type="button" class="who-main" data-profile="${p.id}">${crest(p)}<span><b>${esc(p.name)}</b><small>${hero.name} · level ${Math.min(ROOMS.length, level)}</small></span></button>
            <button type="button" class="mini-btn" data-rename="${p.id}">Rename</button><button type="button" class="mini-btn${this.removing === p.id ? ' sure' : ''}" data-remove="${p.id}">${this.removing === p.id ? 'Sure?' : 'Remove'}</button></div>`;
        })
        .join('') + (all.length < MAX_PROFILES ? '<button type="button" class="who-new" data-new>+ New player</button>' : '');
  }

  private drawPick(): void {
    const h = this.hero;
    const d = HEROES[h];
    for (const b of this.el.querySelectorAll<HTMLElement>('[data-hero]')) b.classList.toggle('on', b.dataset.hero === h);
    for (const b of this.el.querySelectorAll<HTMLElement>('[data-diff]')) b.classList.toggle('on', b.dataset.diff === difficulty());
    const bar = (label: string, k: number, color: string) => `<div class="bar"><span>${label}</span><i style="--k:${k};--c:${color}"></i></div>`;
    this.q('[data-about]').innerHTML = `<h3>${d.name}</h3><p class="race">${RACES[d.race].perk}</p><p>${d.blurb}</p>
      ${bar('Health', d.hp / 150, '#e2483d')}${bar('Armour', d.armor / 0.25, '#9fb0c8')}${bar('Magic', d.mana ? 1 : 0.5, '#4f8dff')}
      <ul class="kit">${KITS[h].map((id) => `<li title="${esc(SKILLS[id].description)}"><span>${SKILLS[id].icon}</span>${SKILLS[id].name}</li>`).join('')}</ul>`;
    const far = this.progress.furthest;
    this.q('[data-levels-wrap]').hidden = far === 0;
    this.q('[data-levels]').innerHTML = ROOMS.map((_, i) => `<button type="button" data-level="${i}"${i > far ? ' disabled' : ''} class="${i === this.startRoom ? 'on' : ''}">${i + 1}</button>`).join('');
    this.q('[data-level-name]').textContent = ROOMS[this.startRoom].name;
  }
}
