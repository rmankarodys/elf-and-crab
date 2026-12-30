import { VERSION } from '../changelog';
import { ico } from '../icons';
import { Sheet, btn, glyph, ribbon } from '../ui/frame';
import { settingsRows, showSettings, workSettings } from '../ui/settings';
import { onSettings, type Channel } from '../game/settings';
import { pics, GOLD, STAR, write } from '../ui/icon';
import { POWER_CODES } from '../net/snapshot';
import type { Snapshot } from '../net/snapshot';
import { normalizeCode } from '../net/protocol';
import { fullscreenSupported, isAppleTouch, isFullscreen, isStandalone, onFullscreenChange, toggleFullscreen } from '../ui/fullscreen';
import { BossBar, Fade, Popups, TeamPops, hpBarHtml, powerChipsHtml, powerChipsKey, questTrackerHtml, xpBarHtml } from '../ui/shared';
import { PINGS, PING_KINDS, ULTIMATES, type PingKind } from '../game/teamplay';
import { ROOMS, runLabel } from '../world/rooms';
import { enemyName, type EnemyKind } from '../game/enemies';
import { CARD_IDS, CARD_RANKS, FAMILIAR_MODES, MODES, cardFace, type FamiliarMode } from '../game/famlife';
import type { PowerUpType } from '../game/powerups';
import { FAMILIARS, FAMILIAR_KINDS, SPELLS, SPELL_IDS, type FamiliarKind, type SpellId } from '../game/familiars';

export type Blocking = 'pick' | 'no-room' | 'room-full' | 'hero-left' | null;

const BASE = import.meta.env.BASE_URL;
const MODE_KEY = 'elf-and-crab:familiar-mode';

function savedMode(): FamiliarMode {
  try {
    return localStorage.getItem(MODE_KEY) === 'little' ? 'little' : 'grown';
  } catch {
    return 'grown';
  }
}

/** Who this tablet played last: chosen already when it joins again. */
const KIND_KEY = 'elf-and-crab:familiar-kind';

function savedKind(): FamiliarKind {
  try {
    const k = localStorage.getItem(KIND_KEY) as FamiliarKind;
    return FAMILIAR_KINDS.includes(k) ? k : 'crab';
  } catch {
    return 'crab';
  }
}

const NEW_RIDDLE = 'Wrong rune! The runes shift… a new riddle appears.';

/** Four corner brackets (drawn, so it looks the same on every device); they point inward while full screen. */
const FS_ICON = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
  <g class="fs-open"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></g>
  <g class="fs-close"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></g></svg>`;

/** Spells that keep the hero safe: a little one's button lights up when a foe comes close. */
const GUARDS: readonly SpellId[] = ['shell', 'bubble', 'ward', 'spring', 'calm', 'howl'];
const GUARD_AT = 6;
/** Alive and on the move or attacking (see EnemyTuple); not asleep, and not calmed. */
const threat = ([, , , , , , speed, , mode, , , death, calm]: Snapshot['slimes'][number]): boolean => !death && !calm && (speed > 0.3 || mode === 1 || mode === 2);

/**
 * The familiar's tablet HUD: the hero's hearts / wave / score / power-ups, a status pill, the
 * creature picker, one big button per spell with a cooldown ring, and full-screen cards for start
 * and errors.
 */
export class FamiliarHud {
  readonly popups: Popups;
  readonly bossBar: BossBar;
  readonly fade: Fade;
  onStart?: () => void;
  onChoose?: (kind: FamiliarKind, mode: FamiliarMode) => void;
  /** A card was picked: the first or the second. */
  onGrow?: (i: 0 | 1) => void;
  /** How it's played now; and the choice in the open picker. */
  mode: FamiliarMode = savedMode();
  private picking: FamiliarMode = this.mode;
  private pickingKind: FamiliarKind = savedKind();
  private readonly root: HTMLElement;
  private readonly life: HTMLElement;
  private readonly grow: HTMLElement;
  private readonly pad: HTMLElement;
  /** A setting was changed: a moment to hear it. */
  onSetting?: (c: Channel) => void;
  /** Over everything while there's nothing to do: the hero paused, or the line is down. */
  private readonly rest: HTMLElement;
  private restKey = '';
  private growKey = '';
  private face = '';
  onSpell?: (id: SpellId) => void;
  /** The power meter's ultimate, and a ping for the hero. */
  onUltimate?: () => void;
  onPing?: (kind: PingKind) => void;
  /** Rune Seal: an answer was picked; practice room: start a seal to try. */
  onAnswer?: (value: number) => void;
  onRiddle?: () => void;
  private readonly seal: HTMLElement;
  private readonly riddleTry: HTMLButtonElement;
  private sealMisses = 0;
  private sealKey = '';
  /** Practice room: show this monster. */
  onParade?: (kind: EnemyKind) => void;
  private readonly paradeBtn: HTMLButtonElement;
  private readonly paradePanel: HTMLElement;
  private readonly hearts: HTMLElement;
  private readonly xp: HTMLElement;
  private xpKey = '';
  private readonly team: TeamPops;
  private readonly ultBtn: HTMLElement;
  private meterKey = '';
  private readonly quests: HTMLElement;
  private questsKey = '';
  private readonly powers: HTMLElement;
  private readonly wave: HTMLElement;
  private readonly score: HTMLElement;
  private readonly gold: HTMLElement;
  private readonly status: HTMLElement;
  private readonly spellBar: HTMLElement;
  private readonly changeBtn: HTMLButtonElement;
  private readonly overlay: HTMLElement;
  private readonly card: HTMLElement;
  private readonly picker: HTMLElement;
  private readonly about: HTMLElement;
  private readonly title: HTMLElement;
  private readonly message: HTMLElement;
  private readonly action: HTMLButtonElement;
  private readonly retry: HTMLFormElement;
  private readonly pickerClose: HTMLButtonElement;
  private powersKey = '';
  private blocking: Blocking = 'pick';
  private kind: FamiliarKind | null = null;
  private canChange = true;

  constructor(root: HTMLElement, code: string) {
    this.root = root;
    const cards = FAMILIAR_KINDS.map(
      (k) => `<button type="button" class="kind" data-kind="${k}"><span class="pic" style="background-image:url(${BASE}${FAMILIARS[k].art})"></span><b>${FAMILIARS[k].name}</b><span class="ic">${FAMILIARS[k].spells.map((id) => pics(SPELLS[id].icon)).join('')}</span>${glyph('check')}</button>`,
    ).join('');

    root.insertAdjacentHTML(
      'beforeend',
      `<div class="hud fam-hud">
         <div class="left"><div class="hearts" data-f-hearts></div><div class="fam-life" data-f-life hidden><span class="ec-face"></span><div class="fl-bar"><i></i><b></b></div></div><div class="xp-row" data-f-xp></div><div class="powers" data-f-powers></div></div>
         <div class="mid"><div class="wave" data-f-wave></div><div class="quest-list" data-f-quests></div></div>
         <div class="right">
           <button type="button" class="role-badge parade-btn" data-f-riddle-try hidden title="Try a rune seal">🔮</button>
           <button type="button" class="role-badge parade-btn" data-f-parade hidden>👾 Monsters</button>
           <button type="button" class="role-badge" data-f-change title="Change creature">🐾 ${code}</button>
           <button type="button" class="role-badge fs-btn" data-f-settings title="Settings" aria-label="Settings">${glyph('gear')}</button>
           <button type="button" class="role-badge fs-btn" data-f-fullscreen title="Full screen" aria-label="Full screen" hidden>${FS_ICON}</button>
           <div class="gold" data-f-gold title="Gold">${GOLD} 0</div>
           <div class="score" data-f-score>0</div>
         </div>
       </div>
       <div class="fam-status" data-f-status hidden></div>
       <div class="grow ec" data-f-grow hidden></div>
       <div class="pad ec" data-f-pad hidden>
         <div class="abils"><div data-f-spells></div><button type="button" class="tb ult" data-f-ult><span class="tb-icon"></span><i class="wipe"></i><b></b></button></div>
         <div class="sig" role="group" aria-label="Signals to the hero">${PING_KINDS.map((k) => `<button type="button" data-ping="${k}" aria-label="${PINGS[k].label || 'Hearts'}">${pics(PINGS[k].icon)}</button>`).join('')}</div>
       </div>
       <div class="rest ec" data-f-rest role="status" hidden><div class="rest-pic"></div><p></p><button type="button" class="ec-btn" data-f-other>Be someone else</button></div>
       <div class="overlay fam-overlay ec" style="--landing-art:url(${new URL(`${BASE}art/landing.jpg`, location.href).href})">
         <div class="ec-wrap" data-f-card hidden><div class="ec-panel compact" role="alertdialog" aria-labelledby="fam-title">${ribbon('', 'id="fam-title" data-f-title')}
           <div class="ec-body"><p class="ec-lede" data-f-message></p>
             <form class="lobby-code" data-f-retry hidden><input maxlength="9" placeholder="ABCD" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="The code on the hero’s screen" /><button type="submit" class="ec-btn primary">Join</button></form>
             <p class="refused" data-f-bad role="status" hidden>A code has four letters or numbers.</p>
             <div class="ec-acts"><button type="button" class="ec-btn primary" data-f-action hidden>Try again</button></div>
             <p class="fam-solo"><a href="./">Play alone as the hero</a> · Version ${VERSION}</p></div>
         </div></div>
         <div class="ec-wrap" data-f-picker hidden><div class="ec-panel" role="dialog" aria-label="Who are you?">${ribbon('Who are you?')}
           <div class="ec-body">
             <div class="ec-tabs" role="group" aria-label="How to play">${FAMILIAR_MODES.map((m) => `<button type="button" class="ec-btn small" data-mode="${m}">${MODES[m].name} · ${MODES[m].blurb.split(':')[0]}</button>`).join('')}</div>
             <div class="kinds">${cards}</div>
             <p class="kind-about" data-f-about></p></div>
           <div class="ec-acts"><button type="button" class="ec-btn" data-f-picker-close hidden>Back</button><button type="button" class="ec-btn primary" data-f-ready>${glyph('check')}Ready</button></div>
         </div></div>
       </div>`,
    );
    this.popups = new Popups(root);
    this.bossBar = new BossBar(root);
    this.fade = new Fade(root);
    this.hearts = root.querySelector('[data-f-hearts]')!;
    this.xp = root.querySelector('[data-f-xp]')!;
    this.quests = root.querySelector('[data-f-quests]')!;
    this.powers = root.querySelector('[data-f-powers]')!;
    this.wave = root.querySelector('[data-f-wave]')!;
    this.score = root.querySelector('[data-f-score]')!;
    this.gold = root.querySelector('[data-f-gold]')!;
    this.status = root.querySelector('[data-f-status]')!;
    this.spellBar = root.querySelector('[data-f-spells]')!;
    this.team = new TeamPops(root);
    this.life = root.querySelector('[data-f-life]')!;
    this.pad = root.querySelector('[data-f-pad]')!;
    this.rest = root.querySelector('[data-f-rest]')!;
    this.rest.querySelector('[data-f-other]')!.addEventListener('click', () => this.setBlocking('pick'));
    this.grow = root.querySelector('[data-f-grow]')!;
    this.grow.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-card]');
      if (!b || this.isBlocked) return;
      e.preventDefault();
      e.stopPropagation();
      this.grow.hidden = true; // (the next pair, if any, comes with the hero's answer)
      this.onGrow?.(b.dataset.card === '1' ? 1 : 0);
    });
    root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
      b.addEventListener('click', () => {
        this.picking = b.dataset.mode as FamiliarMode;
        this.showPicking();
      }),
    );
    this.ultBtn = root.querySelector('[data-f-ult]')!;
    this.ultBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!this.isBlocked && this.ultBtn.classList.contains('ready')) this.onUltimate?.();
    });
    root.querySelector('.sig')!.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-ping]');
      if (b && !this.isBlocked) this.onPing?.(b.dataset.ping as PingKind);
    });
    const sheet = new Sheet(root, 'settings-panel', () => sheet.close());
    sheet.draw('Settings', settingsRows());
    workSettings(sheet.el, (c) => this.onSetting?.(c));
    onSettings(() => showSettings(sheet.el));
    root.querySelector('[data-f-settings]')!.addEventListener('click', () => sheet.open());
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && sheet.isOpen) sheet.close();
    });
    this.changeBtn = root.querySelector('[data-f-change]')!;
    this.overlay = root.querySelector('.fam-overlay')!;
    this.about = root.querySelector('[data-f-about]')!;
    this.card = root.querySelector('[data-f-card]')!;
    this.picker = root.querySelector('[data-f-picker]')!;
    this.title = root.querySelector('[data-f-title]')!;
    this.message = root.querySelector('[data-f-message]')!;
    this.action = root.querySelector('[data-f-action]')!;
    this.retry = root.querySelector('[data-f-retry]')!;
    this.pickerClose = root.querySelector('[data-f-picker-close]')!;

    this.action.addEventListener('click', () => location.reload());
    this.picker.querySelectorAll<HTMLElement>('.kind').forEach((b) =>
      b.addEventListener('click', () => {
        this.pickingKind = b.dataset.kind as FamiliarKind;
        this.showPicking();
      }),
    );
    root.querySelector('[data-f-ready]')!.addEventListener('click', () => {
      this.onStart?.(); // (a tap: sound may start)
      this.setMode(this.picking);
      this.setKind(this.pickingKind);
      this.setBlocking(null);
      this.onChoose?.(this.pickingKind, this.mode);
    });
    this.pickerClose.addEventListener('click', () => this.setBlocking(null));
    // Rune Seal: a carved stone tablet with the riddle and four rune stones to choose from.
    root.insertAdjacentHTML(
      'beforeend',
      `<div class="seal ec ec-wrap" data-seal hidden>
         <section class="ec-panel">${ribbon('', 'data-seal-title')}<div class="ec-body">
           <div class="seal-sub" data-seal-sub>The door is bound by old magic. Solve the runes to break it.</div>
           <div class="seal-gems" data-seal-gems></div>
           <div class="seal-riddle" data-seal-riddle></div>
           <div class="seal-choices" data-seal-choices></div>
           <div class="seal-msg" data-seal-msg></div>
         </div></section>
       </div>`,
    );
    this.seal = root.querySelector('[data-seal]')!;
    this.seal.querySelector('[data-seal-choices]')!.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-answer]');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      this.onAnswer?.(Number(b.dataset.answer));
    });
    this.riddleTry = root.querySelector('[data-f-riddle-try]')!;
    this.riddleTry.addEventListener('click', () => this.onRiddle?.());

    // Practice room: a picker of every monster, by room; the chosen one appears and strolls about.
    this.paradeBtn = root.querySelector('[data-f-parade]')!;
    const groups = ROOMS.map((room) => {
      const kinds = [...new Set([...(Object.keys(room.pool) as EnemyKind[]), ...(room.boss ? [room.boss] : [])])];
      const buttons = kinds.map((k) => btn(`data-kind="${k}"`, enemyName(k), 'small')).join('');
      return `<section><h3>${room.name}</h3><div class="parade-list">${buttons}</div></section>`;
    }).join('');
    root.insertAdjacentHTML('beforeend', `<div class="parade-panel ec ec-wrap" hidden><section class="ec-panel" role="dialog" aria-label="Fight a monster">${ribbon('Fight a monster')}<button type="button" class="ec-x" data-parade-close aria-label="Close">${glyph('x')}</button><div class="ec-body">${groups}</div></section></div>`);
    this.paradePanel = root.querySelector('.parade-panel')!;
    this.paradeBtn.addEventListener('click', () => (this.paradePanel.hidden = !this.paradePanel.hidden));
    this.paradePanel.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-parade-close]')) this.paradePanel.hidden = true;
      const kind = t.closest<HTMLElement>('[data-kind]')?.dataset.kind as EnemyKind | undefined;
      if (!kind) return;
      this.onParade?.(kind);
      this.paradePanel.hidden = true;
    });

    // Full screen: a toggle in the top bar (hidden where the browser can't, e.g. iPhone Safari).
    const fsBtn = root.querySelector<HTMLButtonElement>('[data-f-fullscreen]')!;
    if (fullscreenSupported()) {
      fsBtn.hidden = false;
      const show = (on: boolean) => {
        fsBtn.classList.toggle('on', on);
        fsBtn.title = fsBtn.ariaLabel = on ? 'Exit full screen' : 'Full screen';
      };
      fsBtn.addEventListener('click', () => void toggleFullscreen());
      onFullscreenChange(show);
      show(isFullscreen());
    } else if (isAppleTouch() && !isStandalone()) {
      // iPad / iPhone: the browser's full screen folds away when you drag down (an iOS gesture);
      // the button explains how to get real full screen — the game from the Home Screen.
      fsBtn.hidden = false;
      root.insertAdjacentHTML(
        'beforeend',
        `<div class="fs-tip ec paper" data-fs-tip hidden>
           <h3>Play full screen on iPad</h3>
           <p>Add the game to your Home Screen and open it from there — it runs full screen, with no browser bars and nothing to fold away.</p>
           <ol><li>Tap the <b>Share</b> button <span class="fs-share">⬆︎</span> (Chrome: top right; Safari: top bar)</li><li>Choose <b>Add to Home Screen</b></li><li>Open <b>Elf &amp; Crab</b> from your Home Screen and join with the same code</li></ol>
           <button type="button" class="ec-btn primary" data-fs-tip-close>Got it</button>
         </div>`,
      );
      const tip = root.querySelector<HTMLElement>('[data-fs-tip]')!;
      fsBtn.addEventListener('click', () => (tip.hidden = !tip.hidden));
      tip.querySelector('[data-fs-tip-close]')!.addEventListener('click', () => (tip.hidden = true));
    }

    this.changeBtn.addEventListener('click', () => {
      if (this.canChange && this.blocking === null) this.setBlocking('pick');
    });
    this.retry.addEventListener('submit', (e) => {
      e.preventDefault();
      const input = this.retry.querySelector('input')!;
      const c = normalizeCode(input.value);
      if (c) location.search = `?join=${c}`;
      else {
        root.querySelector<HTMLElement>('[data-f-bad]')!.hidden = false;
        input.focus();
      }
    });
    this.setBlocking('pick');
  }

  get isBlocked(): boolean {
    return this.blocking !== null;
  }

  get chosen(): FamiliarKind | null {
    return this.kind;
  }

  setBlocking(b: Blocking, code = ''): void {
    // An error (bad code, full room, hero gone) replaces whatever card is showing.
    this.blocking = b;
    this.overlay.hidden = b === null;
    this.picker.hidden = b !== 'pick';
    this.card.hidden = b === 'pick';
    this.pickerClose.hidden = this.kind === null;
    this.overlay.classList.toggle('first', this.kind === null || (b !== null && b !== 'pick'));
    this.picking = this.mode;
    if (this.kind) this.pickingKind = this.kind;
    this.showPicking();
    if (b === null || b === 'pick') return;
    this.retry.querySelector('input')!.value = code;
    this.retry.hidden = !(b === 'no-room' || b === 'room-full');
    this.action.hidden = b !== 'hero-left';
    if (b === 'no-room') {
      this.title.textContent = 'No such game';
      this.message.innerHTML = `No game has the code <strong>${code}</strong>. Look at the hero’s screen again.`;
    } else if (b === 'room-full') {
      this.title.textContent = 'Game is full';
      this.message.innerHTML = `Game <strong>${code}</strong> already has a familiar. There is room for one.`;
    } else if (b === 'hero-left') {
      this.title.textContent = 'The hero left';
      this.message.innerHTML = 'The game has ended. Ask them for a new code to play again.';
    }
  }

  private showPicking(): void {
    this.root.querySelectorAll<HTMLElement>('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === this.picking)));
    this.picker.querySelectorAll<HTMLElement>('.kind').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.kind === this.pickingKind)));
    const f = FAMILIARS[this.pickingKind];
    const how = MODES[this.picking].blurb.split(': ')[1];
    this.about.innerHTML = `<b>${f.name}:</b> ${f.blurb} ${f.spells.map((id) => `<b>${SPELLS[id].name}:</b> ${SPELLS[id].description}`).join(' ')}<br><b>${MODES[this.picking].name}:</b> ${how}.`;
  }

  /** Little: only the big buttons, and pictures instead of words. */
  private setMode(mode: FamiliarMode): void {
    this.mode = mode;
    this.root.classList.toggle('fam-little', mode === 'little');
    try {
      localStorage.setItem(MODE_KEY, mode);
    } catch {
      // not remembered, still applies now
    }
  }

  /** The familiar's own health. */
  private showLife(f: Snapshot['fam']): void {
    this.life.hidden = !f;
    if (!f) return;
    const down = f.d !== undefined;
    const share = down ? f.d! : f.hp / f.mx;
    this.life.style.setProperty('--p', String(share));
    this.life.classList.toggle('down', down);
    this.life.classList.toggle('low', !down && share < 0.3);
    const face = `url(${BASE}${FAMILIARS[FAMILIAR_KINDS[f.k]]?.art})`;
    const text = down ? (this.mode === 'little' ? '💫' : 'Knocked out! The hero can help you up') : String(f.hp);
    const [a, b] = [this.life.querySelector<HTMLElement>('.ec-face')!, this.life.querySelector('b')!];
    if (this.face !== face) a.style.backgroundImage = this.face = face;
    if (b.textContent !== text) b.textContent = text;
  }

  /** It was hit (0), went down (1) or got up (2). */
  famHurt(k: number): void {
    if (k === 2) return;
    this.life.classList.remove('hit');
    void this.life.offsetWidth; // restart the shake
    this.life.classList.add('hit');
  }

  /** Two cards to choose from after a level. */
  private showGrow(up: number[] | undefined): void {
    const key = up && this.kind ? `${this.kind}:${up.join()}` : '';
    if (key === this.growKey) return;
    this.growKey = key;
    this.grow.hidden = !key;
    if (!up || !this.kind) return;
    this.grow.innerHTML = `<div class="grow-head">${STAR} Pick one!</div>${[0, 1]
      .map((i) => {
        const f = cardFace(CARD_IDS[up[i * 2]], this.kind!);
        const n = up[i * 2 + 1];
        return `<button type="button" data-card="${i}"><span class="gc-icon">${pics(f.icon)}</span><b>${f.name}</b><small>${f.text}</small><span class="gc-pips">${Array.from({ length: CARD_RANKS }, (_, k) => `<i class="${k < n ? 'on' : k === n ? 'next' : ''}"></i>`).join('')}</span></button>`;
      })
      .join('')}`;
  }

  /** Builds the spell buttons and badge for the chosen creature. */
  setKind(kind: FamiliarKind): void {
    this.kind = kind;
    const f = FAMILIARS[kind];
    this.changeBtn.innerHTML = `${f.emoji} ${f.name} <span class="chg">▾</span>`;
    try {
      localStorage.setItem(KIND_KEY, kind);
    } catch {
      // not remembered, still applies now
    }
    this.pad.hidden = false;
    this.spellBar.innerHTML = f.spells.map((id) => `<button type="button" class="tb ready" data-spell="${id}" aria-label="${SPELLS[id].name}"><span class="tb-icon">${pics(SPELLS[id].icon)}</span><i class="wipe"></i><b>${SPELLS[id].name}</b></button>`).join('');
    this.spellBar.querySelectorAll<HTMLButtonElement>('.tb').forEach((b) =>
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!this.isBlocked && b.classList.contains('ready')) this.onSpell?.(b.dataset.spell as SpellId);
      }),
    );
  }

  /** Nothing to do for now: says why over the picture of the familiar (asleep, if it may nap). Null: back to work. */
  setRest(text: string | null, nap = false): void {
    const key = text && this.kind ? `${text}${nap}${this.kind}${this.canChange}` : '';
    if (key === this.restKey) return;
    this.restKey = key;
    this.rest.hidden = !key;
    this.root.classList.toggle('resting', !!key);
    if (!key) return;
    const asleep = nap && this.kind === 'crab';
    const pic = this.rest.querySelector<HTMLElement>('.rest-pic')!;
    pic.classList.toggle('ec-face', !asleep);
    pic.style.backgroundImage = `url(${BASE}${asleep ? 'art/sleep.webp' : FAMILIARS[this.kind!].art})`;
    this.rest.querySelector('p')!.textContent = text;
    this.rest.querySelector<HTMLElement>('[data-f-other]')!.hidden = !this.canChange;
  }

  /** Small non-blocking status pill (connecting, waiting, paused…); null hides it. */
  setStatus(text: string | null): void {
    this.status.hidden = text === null;
    if (text !== null && this.status.textContent !== text) this.status.textContent = text;
  }


  /** Shows (or hides) the Rune Seal; redraws only when the riddle changes. */
  private showSeal(r: Snapshot['rid']): void {
    this.seal.hidden = !r;
    if (!r) {
      this.sealKey = '';
      this.sealMisses = 0;
      return;
    }
    const key = `${r.lk?.join('') ?? ''}${r.a}${r.op}${r.b}:${r.n}:${r.m ?? 0}`;
    if (key === this.sealKey) return;
    const fresh = !this.sealKey;
    const missed = (r.m ?? 0) > this.sealMisses;
    const ask = r.lk && !r.fc ? 'How many are there?' : r.lk?.includes('❓') ? 'What comes next?' : r.lk ? 'Find the same one.' : 'Tap the rune stone with the answer.';
    this.sealMisses = r.m ?? 0;
    this.sealKey = key;
    // The door's seal, or Sir Aldric's rune stones (Q02).
    this.seal.querySelector('[data-seal-title]')!.textContent = r.k ? 'Sir Aldric’s Rune' : 'Rune Seal';
    this.seal.querySelector('[data-seal-sub]')!.textContent = r.k ? 'A spell binds the knight’s spirit. Solve the rune to break this stone!' : 'The door is bound by old magic. Solve the runes to break it.';
    this.seal.querySelector('[data-seal-gems]')!.innerHTML = Array.from({ length: r.t }, (_, i) => `<span class="gem${i < r.n ? ' lit' : ''}"></span>`).join('');
    const row = this.seal.querySelector('[data-seal-riddle]')!;
    row.classList.toggle('pictures', !!r.lk);
    row.innerHTML = r.lk ? r.lk.map((p) => `<span${p === '❓' ? ' class="q"' : ''}>${p}</span>`).join('') : `<span>${r.a}</span><span class="op">${r.op}</span><span>${r.b}</span><span class="op">=</span><span class="q">?</span>`;
    this.seal.querySelector('[data-seal-choices]')!.innerHTML = r.c.map((v) => `<button type="button" class="seal-rune" data-answer="${v}">${r.fc?.[v] ?? v}</button>`).join('');
    this.seal.querySelector('[data-seal-msg]')!.textContent = missed && !fresh ? NEW_RIDDLE : ask;
    if (!missed) this.seal.classList.remove('wrong');
  }

  /** The hero judged an answer: shake on a wrong one, celebrate the last right one. */
  riddleResult(ok: boolean, done: boolean): void {
    const msg = this.seal.querySelector('[data-seal-msg]')!;
    if (ok) {
      if (done) msg.textContent = 'The seal breaks!';
      return;
    }
    msg.textContent = NEW_RIDDLE;
    this.seal.classList.remove('wrong');
    void this.seal.offsetWidth; // restart the shake
    this.seal.classList.add('wrong');
  }

  /** The power meter round the ultimate button (0..100): a full one glows, says its name and can be tapped. */
  setMeter(value: number, kind: FamiliarKind | null): void {
    const key = `${kind}:${Math.round(value)}`;
    if (key === this.meterKey) return;
    this.meterKey = key;
    this.ultBtn.hidden = !kind;
    if (!kind) return;
    const u = ULTIMATES[kind];
    this.ultBtn.style.setProperty('--p', `${Math.min(100, value)}%`);
    this.ultBtn.classList.toggle('ready', value >= 100);
    write(this.ultBtn.querySelector('.tb-icon')!, u.icon);
    this.ultBtn.querySelector('b')!.textContent = u.name;
    this.ultBtn.ariaLabel = `${u.name}: ${u.description}`;
  }

  combo(chain: number): void {
    this.team.combo(chain);
  }

  showHighlights(card: Parameters<TeamPops['card']>[0]): void {
    this.team.card(card);
  }

  /** The quest tracker lines (docs/requirements/quests.md). */
  setQuests(lines: readonly { text: string; done: boolean }[]): void {
    const html = questTrackerHtml(lines);
    if (html === this.questsKey) return;
    this.questsKey = html;
    this.quests.innerHTML = html;
  }

  /** The party level (shared with the elf) and the way to the next. */
  setXp(level: number, progress: number, max: number): void {
    const key = `${level}:${Math.round(progress * 200)}`;
    if (key === this.xpKey) return;
    this.xpKey = key;
    this.xp.innerHTML = xpBarHtml(level, progress, max);
  }

  update(s: Snapshot): void {
    this.hearts.innerHTML = hpBarHtml(s.health, s.maxHealth);
    const list = s.powers.map(([code, remaining]) => ({ type: POWER_CODES[code] as PowerUpType, remaining }));
    const key = powerChipsKey(list);
    if (key !== this.powersKey) {
      this.powersKey = key;
      this.powers.innerHTML = powerChipsHtml(list);
    }
    const w = s.seal ? '🔮 Go to the exit door (follow the light) to break the rune seal' : s.rid?.k ? `🔵 Break Sir Aldric’s rune stones (${s.rid.n}/3)` : s.rid && !s.practice ? `🔮 Break the rune seal to open the door (${s.rid.n}/${s.rid.t})` : s.practice ? '🧪 Practice room' : s.phase === 'ready' ? 'Waiting for the hero to start…' : runLabel(s.room, s.remaining, s.phase, s.boss?.name ?? null, !!s.op, !!s.wo, !!s.hid);
    if (this.wave.textContent !== w) this.wave.textContent = w;
    this.score.textContent = String(s.score);
    write(this.gold, `${ico('items/gold')} ${s.gold ?? 0}`);
    this.bossBar.set(s.boss);
    this.fade.set(s.phase === 'transition' || !!s.cx, s.card ?? -1);

    // Creature can be changed between runs or while paused (or before it's placed at all).
    this.canChange = s.state !== 'playing' || !s.fam || !!s.practice; // any time in the practice room
    if (this.paradeBtn.hidden === !!s.practice) this.paradeBtn.hidden = !s.practice;
    if (this.riddleTry.hidden === !!s.practice) this.riddleTry.hidden = !s.practice;
    this.showSeal(s.rid);
    this.showLife(s.fam);
    this.showGrow(s.up);
    this.grow.classList.toggle('away', !!s.rid);
    this.changeBtn.hidden = !s.practice; // (in a game: on the resting screen)

    const danger = this.mode === 'little' && s.state === 'playing' && s.slimes.some((e) => threat(e) && Math.hypot(e[2] - s.hero.x, e[3] - s.hero.z) < GUARD_AT);
    for (const [code, secs] of s.cds) {
      const id = SPELL_IDS[code];
      const btn = this.spellBar.querySelector<HTMLElement>(`[data-spell="${id}"]`);
      if (!btn || !id) continue;
      const ready = secs <= 0.05;
      btn.classList.toggle('ready', ready);
      btn.classList.toggle('now', ready && danger && GUARDS.includes(id));
      btn.style.setProperty('--p', `${100 - Math.min(1, secs / SPELLS[id].cooldown) * 100}%`);
      const left = btn.querySelector('.wipe')!;
      const text = ready ? '' : String(Math.ceil(secs));
      if (left.textContent !== text) left.textContent = text;
    }
  }
}
