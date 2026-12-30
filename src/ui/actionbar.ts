import { ribbon, trapTab } from './frame';
import { pics, write } from './icon';
import { DEFAULT_KEYS, SLOT_COUNT, bindKey, keyLabel, loadKeys, saveKeys, type Resources } from '../game/abilities';
import { LETTER_COLOR, SPELLBOOK, type Letter, type SpellKey } from '../game/spells';
import { POTIONS, type PotionKind } from '../game/items';
import { menuIcon, type MenuIcon } from './menuIcons';
import { KEYBOARD, THUMBS } from './startmenu';

const ASK_KEY = 'Choose a skill, then press the key you want.';

/** What a slot shows: a skill. */
export interface SlotDef {
  icon: string;
  name: string;
  description: string;
  /** Stamina charges. */
  cost: number;
  /** Skill level, shown as pips. */
  rank?: number;
  /** A skill not learned yet. */
  locked?: boolean;
  /** Always on: nothing to press. */
  passive?: boolean;
}

/** An active spell as the bar shows it. */
export interface SpellTile {
  /** In an artifact that's worn: that thing's picture. (It's cast with no letters.) */
  item?: string;
  /** In an artifact: the key that touches it. */
  touch?: string;
  /** In an artifact, but there's no place for it now. */
  asleep?: boolean;
  key: SpellKey;
  level: number;
  /** Not enough mana for it. */
  poor: boolean;
  /** An enchantment that's on. */
  on: boolean;
}

/**
 * The hero's skills and active spells on screen: the action bar along the bottom (tap a slot on touch
 * screens), the quests, skills, magic and bag buttons beside the gem, the stamina pips, and the key-binding
 * panel opened from the title / pause screen.
 */
export class ActionBar {
  /** Current key for each slot (KeyboardEvent.code). */
  readonly keys: string[] = loadKeys();
  /** The slot the panel waits for a new key for (-1: none). */
  private waiting = -1;
  /** What had the focus before the panel opened. */
  private opener: HTMLElement | null = null;
  onUse?: (slot: number) => void;
  /** The + over a skill that can take a point (or Shift and its key). */
  onLearn?: (slot: number) => void;
  /** A tap on a potion. */
  onPotion?: (kind: PotionKind) => void;
  /** A tap on an active spell. */
  onSpell?: (k: SpellKey) => void;
  /** The bag, spells and skills buttons beside the gem. */
  onBag?: () => void;
  onTree?: () => void;
  onSpells?: () => void;
  onQuests?: () => void;
  /** The interact prompt is held (pressed with a finger or the mouse) or let go. */
  onPromptHold?: (down: boolean) => void;
  private readonly bar: HTMLElement;
  /** The row along the bottom, and its two corners (the heart and the gem go there). */
  readonly low: HTMLElement;
  readonly left: HTMLElement;
  readonly right: HTMLElement;
  /** The quests, skills, magic and bag buttons, beside the gem. */
  private readonly menu: HTMLElement;
  private spellKey = '';
  private readonly slots: HTMLElement[];
  private readonly pips: HTMLElement;
  private readonly panel: HTMLElement;
  private lastKey = '';
  /** Each slot's cooldown as last drawn. */
  private readonly cooling: string[] = [];
  /** What's in each slot. */
  private readonly defs: (SlotDef | null)[] = Array<SlotDef | null>(SLOT_COUNT).fill(null);
  private readonly treeBadge: HTMLElement;
  private readonly prompt: HTMLElement;
  private promptKey = '';


  constructor(root: HTMLElement, touch: boolean) {
    // Along the bottom: health, stamina and the familiar; the bar; the menus and mana. (One row, so nothing lies over anything else.)
    root.insertAdjacentHTML('beforeend', '<div class="hud-low ec" hidden><div class="low-left"><div class="low-side"><div class="stamina" title="Stamina" hidden></div></div></div><div class="low-mid"></div><div class="low-right"></div></div>');
    this.low = root.querySelector('.hud-low')!;
    this.left = this.low.querySelector('.low-left')!;
    this.right = this.low.querySelector('.low-right')!;
    this.pips = this.low.querySelector('.stamina')!;

    const slotHtml = this.defs.map((_, i) => `<button type="button" class="slot" data-slot="${i}"></button>`).join('');
    const potion = (kind: PotionKind, key: string) => `<button type="button" class="slot potion none" data-potion="${kind}" title="${POTIONS[kind].name} (${key})" aria-label="${POTIONS[kind].name}"><span class="slot-icon">${pics(POTIONS[kind].icon)}</span><span class="slot-n">0</span><span class="slot-key">${key}</span></button>`;
    this.low.querySelector('.low-mid')!.insertAdjacentHTML('beforeend', `<div class="action-bar${touch ? ' touch-bar' : ''}" hidden>${slotHtml}<div class="spell-tiles typed-spells"></div><div class="spell-tiles artifact-spells"></div><div class="potions">${potion('health', 'Q')}${potion('mana', 'E')}</div></div>`);
    const button = (name: MenuIcon, title: string, key: string, attr: string) => `<button type="button" class="menu-btn ${name}" ${attr} title="${title} (${key})">${menuIcon(name)}<span class="menu-key">${key}</span><span class="tree-badge" hidden></span></button>`;
    this.right.insertAdjacentHTML('beforeend', `<div class="menu-bar${touch ? ' touch-menu' : ''}" hidden>${button('quests', 'Quests', 'J', 'data-quests-open')}${button('skills', 'Skills', 'T', 'data-tree-open')}${button('magic', 'Magic', 'R', 'data-spells-open')}${button('bag', 'Bag', 'I', 'data-bag-open')}</div>`);
    this.menu = this.low.querySelector('.menu-bar')!;
    this.bar = this.low.querySelector('.action-bar')!;
    this.slots = [...this.bar.querySelectorAll<HTMLElement>('.slot[data-slot]')];
    this.treeBadge = this.menu.querySelector('.skills .tree-badge')!;
    // The interact prompt (quests): "Hold F — …", over the bar; also held by touch / mouse.
    root.insertAdjacentHTML('beforeend', '<button type="button" class="interact-prompt" hidden><kbd>F</kbd><span></span><i></i></button>');
    this.prompt = root.querySelector('.interact-prompt')!;
    const hold = (down: boolean) => (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      this.onPromptHold?.(down);
    };
    this.prompt.addEventListener('pointerdown', hold(true));
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) this.prompt.addEventListener(type, hold(false));
    this.defs.forEach((_, i) => this.renderSlot(i));
    this.menu.addEventListener('pointerdown', (e) => {
      const b = (e.target as HTMLElement).closest('button');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      if (b.matches('[data-bag-open]')) this.onBag?.();
      else if (b.matches('[data-spells-open]')) this.onSpells?.();
      else if (b.matches('[data-quests-open]')) this.onQuests?.();
      else this.onTree?.();
    });
    this.bar.addEventListener('pointerdown', (e) => {
      const spell = (e.target as HTMLElement).closest<HTMLElement>('[data-spell]');
      if (spell) {
        e.preventDefault();
        e.stopPropagation();
        this.onSpell?.(spell.dataset.spell as SpellKey);
        return;
      }
      const drink = (e.target as HTMLElement).closest<HTMLElement>('[data-potion]');
      if (drink) {
        e.preventDefault();
        e.stopPropagation();
        this.onPotion?.(drink.dataset.potion as PotionKind);
        return;
      }
      const slot = (e.target as HTMLElement).closest<HTMLElement>('[data-slot]');
      if (!slot) return;
      e.preventDefault();
      e.stopPropagation();
      if ((e.target as HTMLElement).closest('.slot-plus')) {
        this.onLearn?.(Number(slot.dataset.slot));
        return;
      }
      this.onUse?.(Number(slot.dataset.slot));
    });

    root.insertAdjacentHTML(
      'beforeend',
      `<div class="keys-panel ec ec-wrap" data-keys-panel hidden><section class="ec-panel${touch ? ' compact' : ''}" role="dialog" aria-modal="true" aria-label="Controls" tabindex="-1">${ribbon('Controls')}
         <div class="ec-body">${touch ? '' : '<p class="ec-lede" data-keys-note aria-live="polite"></p>'}
           <div class="keys-cols${touch ? ' one' : ''}">${touch ? '' : '<div class="ec-rows" data-keys-list></div>'}<dl class="keys-fixed">${(touch ? THUMBS : KEYBOARD.filter(([k]) => !k.includes('1'))).map(([k, what]) => `<dt>${k}</dt><dd>${what}</dd>`).join('')}</dl></div></div>
         <div class="ec-acts">${touch ? '' : '<button type="button" class="ec-btn" data-keys-reset>Reset to 1–4</button>'}<button type="button" class="ec-btn primary" data-keys-close>Back</button></div>
       </section></div>`,
    );
    this.panel = root.querySelector('[data-keys-panel]')!;
    this.panel.addEventListener('click', (e) => {
      e.stopPropagation(); // don't start the game from behind the panel
      const t = e.target as HTMLElement;
      if (t.closest('[data-keys-close]')) this.closePanel();
      else if (t.closest('[data-keys-reset]')) {
        this.keys.splice(0, SLOT_COUNT, ...DEFAULT_KEYS);
        saveKeys(this.keys);
        this.waiting = -1;
        this.note('Back to 1, 2, 3 and 4.');
        this.renderPanel();
      }
      const row = t.closest<HTMLElement>('[data-bind]');
      if (!row) return;
      this.waiting = Number(row.dataset.bind);
      this.note(`Press the new key for ${this.skillName(this.waiting)}. Esc keeps the old one.`);
      this.renderPanel();
    });
    addEventListener('keydown', (e) => this.panelKey(e), true); // (before the game and the menu behind it)
    this.renderKeys();
  }

  /** The keys have other names now (a gamepad is in use, or no longer). */
  showKeys(): void {
    this.renderKeys();
    this.prompt.querySelector('kbd')!.textContent = keyLabel('KeyF');
    for (const [name, key] of [['quests', 'KeyJ'], ['skills', 'KeyT'], ['magic', 'KeyR'], ['bag', 'KeyI']]) this.menu.querySelector(`.${name} .menu-key`)!.textContent = keyLabel(key);
    for (const [kind, key] of [['health', 'KeyQ'], ['mana', 'KeyE']]) {
      const k = this.bar.querySelector(`[data-potion="${kind}"] .slot-key`);
      if (k) k.textContent = keyLabel(key);
    }
  }

  setVisible(v: boolean): void {
    this.bar.hidden = this.menu.hidden = this.pips.hidden = !v;
  }

  /** True while the panel waits for a key to bind. */
  get rebinding(): boolean {
    return this.waiting >= 0;
  }

  openPanel(): void {
    this.opener = document.activeElement as HTMLElement | null;
    this.note(ASK_KEY);
    this.renderPanel();
    this.panel.hidden = false;
    this.panel.querySelector<HTMLElement>('[data-bind], [data-keys-close]')!.focus();
  }

  closePanel(): void {
    this.panel.hidden = true;
    this.waiting = -1;
    this.opener?.focus();
  }

  get panelOpen(): boolean {
    return !this.panel.hidden;
  }

  /** Stamina, and which skills are affordable. */
  update(r: Resources): void {
    const key = `${r.maxStamina}:${r.stamina}:${Math.floor(r.staminaProgress * 8)}`;
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.pips.innerHTML = Array.from({ length: r.maxStamina }, (_, i) => {
        const full = i < r.stamina;
        const filling = i === r.stamina ? ` style="--p:${r.staminaProgress}"` : '';
        return `<span class="pip${full ? ' full' : ''}${filling ? ' filling' : ''}"${filling}></span>`;
      }).join('');
    }
    this.defs.forEach((d, i) => {
      const poor = !!d && !d.locked && !d.passive && r.stamina < d.cost;
      if (this.slots[i].classList.contains('poor') !== poor) this.slots[i].classList.toggle('poor', poor);
    });
  }

  /** Which slots can take a skill point now. */
  setLearnable(slots: readonly boolean[]): void {
    this.slots.forEach((s, i) => s.classList.toggle('can-learn', !!slots[i]));
  }

  /** Slot `i`'s cooldown: the share left (1 → 0) and the seconds. */
  setCooldown(i: number, share: number, seconds: number): void {
    const text = share > 0 ? String(Math.ceil(seconds)) : '';
    const key = `${text}:${Math.round(share * 60)}`;
    if (this.cooling[i] === key) return;
    this.cooling[i] = key;
    const el = this.slots[i].querySelector<HTMLElement>('.slot-cd')!;
    el.style.setProperty('--left', `${share * 360}deg`);
    el.textContent = text;
    el.hidden = share <= 0;
  }

  /** The interact prompt: what holding F (or the prompt itself) does here, and how far along (null hides it). */
  setPrompt(text: string | null, progress = 0): void {
    const key = text ? `${text}:${Math.round(progress * 50)}` : '';
    if (key === this.promptKey) return;
    this.promptKey = key;
    this.prompt.hidden = !text;
    if (!text) return;
    write(this.prompt.querySelector('span')!, text);
    (this.prompt.querySelector('i') as HTMLElement).style.width = `${Math.round(progress * 100)}%`;
  }

  /** How many potions the bag holds. */
  setPotions(count: Record<PotionKind, number>): void {
    for (const b of this.bar.querySelectorAll<HTMLElement>('[data-potion]')) {
      const n = count[b.dataset.potion as PotionKind];
      b.classList.toggle('none', !n);
      b.querySelector('.slot-n')!.textContent = String(n);
    }
  }

  /** The spells ready to cast, after the skills. `letters`: what's typed (the spells it can't become dim). */
  setSpells(spells: readonly SpellTile[], letters: string): void {
    const key = `${spells.map((s) => `${s.key}${s.level}${s.poor ? 'p' : ''}${s.on ? 'o' : ''}${s.asleep ? 'z' : ''}${s.touch ?? ''}${s.item ?? ''}`).join()}:${letters}`;
    if (key === this.spellKey) return;
    this.spellKey = key;
    const show = (group: string, tiles: readonly SpellTile[]) => {
      const el = this.bar.querySelector<HTMLElement>(group)!;
      el.classList.toggle('many', tiles.length > 6); // (trying things out)
      el.innerHTML = tiles.map((t) => this.spellTile(t, letters)).join('');
    };
    show('.typed-spells', spells.filter((s) => !s.item));
    show('.artifact-spells', spells.filter((s) => s.item));
  }

  private spellTile({ key: k, level, poor, on, item, touch, asleep }: SpellTile, letters: string): string {
    const d = SPELLBOOK[k];
    const typing = !letters ? '' : item ? ' off' : d.letters === letters ? ' typed' : d.letters.startsWith(letters) ? '' : ' off';
    const state = `${poor ? ' poor' : ''}${on ? ' on' : ''}${asleep ? ' asleep' : ''}${typing}`;
    const color = `#${LETTER_COLOR[d.letters[0] as Letter].toString(16).padStart(6, '0')}`;
    const how = !item ? '' : asleep ? ' (in an artifact, asleep: no place for it)' : ' (in an artifact: no letters)';
    const label = !item ? `<span class="st-letters">${d.letters}</span>` : `<span class="st-item">${item}</span>${asleep ? '<span class="st-key">zz</span>' : touch ? `<span class="st-key">${touch}</span>` : ''}`;
    return `<button type="button" class="spell-tile${state}" data-spell="${k}" style="--c:${color}" title="${d.name}${how} — ${d.describe(level)}"><span class="st-icon">${pics(d.icon)}</span>${label}</button>`;
  }

  /** The skills button's badge: points waiting to be spent (0 hides it). */
  setTreePoints(n: number): void {
    this.treeBadge.hidden = n <= 0;
    this.treeBadge.textContent = String(n);
    this.menu.querySelector('.skills')!.classList.toggle('has-points', n > 0);
  }

  /** The spells button's badge: books waiting to be read (0 hides it). */
  setBooks(n: number): void {
    const b = this.menu.querySelector<HTMLElement>('.magic .tree-badge')!;
    b.hidden = n <= 0;
    b.textContent = `📖${n > 1 ? n : ''}`;
    this.menu.querySelector('.magic')!.classList.toggle('has-points', n > 0);
  }

  /** Puts a skill (or nothing) in slot `i`. */
  setSlot(i: number, def: SlotDef | null): void {
    if (i < 0 || i >= this.defs.length) return;
    this.defs[i] = def;
    this.renderSlot(i);
    if (!def) this.slots[i].classList.remove('poor');
    if (!this.panel.hidden) this.renderPanel();
  }

  /** A quick glow on slot `i` (just learned / raised). */
  flash(i: number): void {
    const s = this.slots[i];
    if (!s) return;
    s.classList.remove('learned');
    void s.offsetWidth;
    s.classList.add('learned');
  }

  private renderSlot(i: number): void {
    const d = this.defs[i];
    const s = this.slots[i];
    const cost = d && !d.passive && !d.locked && d.cost ? `<span class="slot-cost">${'<i></i>'.repeat(d.cost)}</span>` : '';
    s.className = `slot${d ? '' : ' empty'}${d?.locked ? ' locked' : ''}${d?.passive ? ' passive' : ''}${s.classList.contains('can-learn') ? ' can-learn' : ''}`;
    this.cooling[i] = '';
    s.title = d ? `${d.name} — ${d.description}` : '';
    s.innerHTML = `<span class="slot-icon">${pics(d?.icon ?? '')}</span>${cost}<span class="slot-key">${this.slotKey(i)}</span><span class="slot-cd" hidden></span><span class="slot-plus">+</span>`;
  }

  /** A little counter on slot `i` (charges left; 0 hides it). */
  setSlotCharges(i: number, n: number): void {
    if (i < 0) return;
    const slot = this.slots[i];
    let badge = slot.querySelector<HTMLElement>('.slot-charges');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'slot-charges';
      slot.append(badge);
    }
    badge.textContent = n > 0 ? `×${n}` : '';
    slot.classList.toggle('charged', n > 0);
  }

  /** What slot `i` keeps (a stored spell's icon; none: nothing). It then costs nothing to press. */
  setSlotHeld(i: number, icons: readonly string[]): void {
    const slot = this.slots[i];
    if (!slot) return;
    let badge = slot.querySelector<HTMLElement>('.slot-held');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'slot-held';
      slot.append(badge);
    }
    badge.innerHTML = icons.map((s) => `<i>${pics(s)}</i>`).join('');
    slot.classList.toggle('holding', icons.length > 0);
  }

  /** Slot bound to this key, or -1. */
  slotFor(code: string): number {
    return this.keys.indexOf(code);
  }

  private renderKeys(): void {
    this.slots.forEach((s, i) => (s.querySelector('.slot-key')!.textContent = this.slotKey(i)));
  }

  private slotKey(i: number): string {
    return this.defs[i]?.passive ? 'always' : keyLabel(this.keys[i]);
  }

  private skillName(i: number): string {
    return this.defs[i]?.name ?? `skill ${i + 1}`;
  }

  /** What just happened, or what to do, over the keys. */
  private note(html: string): void {
    const el = this.panel.querySelector('[data-keys-note]');
    if (el) el.innerHTML = html;
  }

  private renderPanel(): void {
    const list = this.panel.querySelector('[data-keys-list]');
    if (list) {
      const at = (document.activeElement as HTMLElement | null)?.dataset?.bind;
      list.innerHTML = this.defs
        .map((d, i) => {
          const on = i === this.waiting;
          const about = i === 0 ? '<kbd>Space</kbd> works too' : d?.passive ? 'Always on: needs no key' : '';
          return `<button type="button" class="keys-row${on ? ' on' : ''}" data-bind="${i}"><span>${pics(d?.icon ?? '')}</span><div><b>${d?.name ?? `Skill ${i + 1}`}</b>${about}</div><kbd>${on ? 'Press a key…' : keyLabel(this.keys[i])}</kbd></button>`;
        })
        .join('');
      if (at) list.querySelector<HTMLElement>(`[data-bind="${at}"]`)?.focus();
    }
    this.renderKeys();
  }

  /** The open panel has the keyboard: a new key for a skill, Esc back, Tab round its buttons. */
  private panelKey(e: KeyboardEvent): void {
    if (this.panel.hidden) return;
    const slot = this.waiting;
    if (slot < 0) {
      if (e.code === 'Escape') {
        e.stopImmediatePropagation();
        if (!e.repeat) this.closePanel();
      } else trapTab(this.panel, e);
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat || e.key === 'Meta') return; // (Cmd: leaving for another window)
    if (e.code === 'Escape') this.note(ASK_KEY);
    else {
      const had = this.keys.indexOf(e.code);
      if (e.code === 'Tab' || !bindKey(this.keys, slot, e.code)) {
        this.note(`<span class="refused">${keyLabel(e.code)} is taken by the game. Try another key.</span>`);
        return;
      }
      saveKeys(this.keys);
      this.note(had >= 0 && had !== slot ? `${this.skillName(slot)} and ${this.skillName(had)} swapped keys.` : `${this.skillName(slot)} is now on ${keyLabel(e.code)}.`);
    }
    this.waiting = -1;
    this.renderPanel();
  }
}
