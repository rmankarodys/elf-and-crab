/**
 * The hero's resources: stamina (a counter of charges) for skills, mana for spells (spells.ts). Four
 * skill slots, used with keys 1-4 by default (rebindable, saved in the browser). Pure data and
 * rules, unit tested; Game applies the effects.
 */

/** Action slots: the hero's skills. */
export const SLOT_COUNT = 4;

export const RESOURCES = {
  /** The pool before gear. */
  maxMana: 100,
  /** Mana per second. */
  manaRegen: 1,
  /** Beside the god of magic's statue all mana comes back this many times as fast. */
  statueMana: 5,
  /** Everyone's; a race may add to it (heroes.ts). */
  maxStamina: 4,
  /** Seconds to get one stamina charge back. */
  staminaEvery: 4,
};

/** The elf's mana and stamina. */
export class Resources {
  mana: number = RESOURCES.maxMana;
  stamina: number = RESOURCES.maxStamina;
  /** The most charges held at once (the hero's race). */
  maxStamina: number = RESOURCES.maxStamina;
  /** Progress (0..1) toward the next stamina charge. */
  staminaProgress = 0;
  /** Share of the mana pool the enchantments that are on hold back. */
  blocked = 0;

  /** The whole pool: everyone's, and what gear adds. */
  get maxMana(): number {
    return RESOURCES.maxMana + this.poolBonus;
  }

  /** The most mana there can be now. */
  get manaCap(): number {
    return this.maxMana * (1 - this.blocked);
  }

  /** Holds back `share` of the pool (0: none). */
  block(share: number): void {
    this.blocked = share;
    this.mana = Math.min(this.mana, this.manaCap);
  }

  addStamina(charges: number): void {
    this.stamina = Math.min(this.maxStamina, this.stamina + charges);
  }

  addMana(amount: number): void {
    this.mana = Math.min(this.manaCap, this.mana + amount);
  }

  reset(): void {
    this.blocked = 0;
    this.mana = this.maxMana;
    this.stamina = this.maxStamina;
    this.staminaProgress = 0;
  }

  /** A bigger mana pool, extra mana per second, and faster stamina (+share), from gear. */
  poolBonus = 0;
  manaBonus = 0;
  staminaBonus = 0;

  /** `blessed`: beside the god of magic's statue. */
  tick(dt: number, blessed = false): void {
    this.addMana((RESOURCES.manaRegen + this.manaBonus) * (blessed ? RESOURCES.statueMana : 1) * dt);
    if (this.stamina >= this.maxStamina) {
      this.staminaProgress = 0;
      return;
    }
    this.staminaProgress += (dt * (1 + this.staminaBonus)) / RESOURCES.staminaEvery;
    while (this.staminaProgress >= 1 && this.stamina < this.maxStamina) {
      this.staminaProgress -= 1;
      this.stamina++;
    }
  }

  /** Pays `cost` mana for a spell if there's enough; returns whether it was paid. */
  spendMana(cost: number): boolean {
    if (this.mana < cost) return false;
    this.mana -= cost;
    return true;
  }

  /** Pays `cost` stamina charges for a skill if there are enough; returns whether it was paid. */
  spendStamina(cost: number): boolean {
    if (this.stamina < cost) return false;
    this.stamina -= cost;
    return true;
  }
}

// ── Key bindings ────────────────────────────────────────────────────────────────────────────────

const STORAGE_KEY = 'elf-and-crab:keys';
export const DEFAULT_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];

/** Keys that are already taken by movement, the spell letters and the menus. */
export const RESERVED_KEYS = new Set(['Space', 'ShiftLeft', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape', 'KeyM', 'KeyN', 'KeyU', 'Enter', 'NumpadEnter', 'KeyI', 'KeyJ', 'KeyB', 'KeyQ', 'KeyE', 'KeyT', 'KeyF', 'KeyR', 'KeyZ', 'KeyX', 'KeyC', 'KeyV']);

/** The keys that touch the artifacts worn, in order: the number keys after the skills', but those a skill took. */
export function artifactKeys(skills: readonly string[]): string[] {
  return ['Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'].filter((k) => !skills.includes(k));
}

/** What a key is on the gamepad. */
export const PAD_NAMES: Record<string, string> = {
  KeyF: 'A', ShiftLeft: 'LT', KeyM: 'View', KeyQ: '◀', KeyE: '▶', KeyI: '▲', KeyT: '▼', KeyJ: 'L3', KeyR: 'R3', Escape: 'Menu', Enter: 'A',
  KeyZ: 'LB+A', KeyX: 'LB+B', KeyC: 'LB+X', KeyV: 'LB+Y', KeyB: 'LB+◀', KeyN: 'LB+▶', Digit5: 'LB+▲', Digit6: 'LB+▼',
};
export const SLOT_NAMES = ['B', 'X', 'Y', 'RB'];

let padKeys: Map<string, string> | null = null;

/** While a gamepad is in use, its buttons are named instead of the keys (`slots`: the skills' keys; null: the keyboard again). */
export function showPadKeys(slots: readonly string[] | null): void {
  padKeys = slots && new Map([...Object.entries(PAD_NAMES), ...slots.map((k, i) => [k, SLOT_NAMES[i]] as [string, string])]);
}

/** "Digit1" → "1", "KeyQ" → "Q", "Minus" → "-", "Space" → "Space". */
export function keyLabel(code: string): string {
  const button = padKeys?.get(code);
  if (button) return button;
  if (code.startsWith('Unbound')) return '–';
  if (code === 'Minus') return '-';
  if (code === 'Equal') return '=';
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  return code;
}

export function loadKeys(storage: Pick<Storage, 'getItem'> | null = safeStorage()): string[] {
  try {
    const saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? 'null') as unknown;
    // Keys taken by something else since they were saved fall back to the default for that slot.
    // (Saved when the bar still had spell slots after the skills: only the skills' keys count.)
    if (Array.isArray(saved) && saved.length >= SLOT_COUNT && saved.every((k) => typeof k === 'string' && k.length < 32)) {
      const keys = (saved as string[]).slice(0, SLOT_COUNT);
      return keys.map((k, i) => (RESERVED_KEYS.has(k) && !keys.includes(DEFAULT_KEYS[i]) ? DEFAULT_KEYS[i] : k));
    }
  } catch {
    // fall through to the defaults
  }
  return [...DEFAULT_KEYS];
}

export function saveKeys(keys: string[], storage: Pick<Storage, 'setItem'> | null = safeStorage()): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(keys));
  } catch {
    // private mode etc.: bindings just won't persist
  }
}

/**
 * Binds `code` to slot `slot`; if another slot had that key, the two swap so every key stays
 * unique. Reserved keys are refused (returns false).
 */
export function bindKey(keys: string[], slot: number, code: string): boolean {
  if (RESERVED_KEYS.has(code)) return false;
  const other = keys.indexOf(code);
  if (other >= 0 && other !== slot) keys[other] = keys[slot];
  keys[slot] = code;
  return true;
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
