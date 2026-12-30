import { DEFAULT_KEYS } from '../game/abilities';

/** What the buttons are, by their place in the standard layout. */
export const B = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, l3: 10, r3: 11, up: 12, down: 13, left: 14, right: 15 } as const;
type Button = (typeof B)[keyof typeof B];

/** A stick this near its middle is at rest. */
const DEAD = 0.18;
/** How fast the right stick turns the camera (rad/s). */
const TURN = 2.7;
/** A held direction moves on through a menu: after this long, then this often (s). */
const REPEAT_AFTER = 0.4;
const REPEAT_EVERY = 0.13;

/** Buttons that press a key of the game (the skills': `slots`). */
const KEYS: Partial<Record<Button, string>> = {
  [B.a]: 'KeyF', [B.back]: 'KeyM', [B.left]: 'KeyQ', [B.right]: 'KeyE', [B.up]: 'KeyI', [B.down]: 'KeyT', [B.l3]: 'KeyJ', [B.r3]: 'KeyR',
};
/** With the left bumper held: the letters of spells, and the first two artifacts. */
const LETTER_KEYS: Partial<Record<Button, string>> = {
  [B.a]: 'KeyZ', [B.b]: 'KeyX', [B.x]: 'KeyC', [B.y]: 'KeyV', [B.left]: 'KeyB', [B.right]: 'KeyN', [B.up]: 'Digit5', [B.down]: 'Digit6',
};
/** The skills, in order. */
const SLOTS: Button[] = [B.b, B.x, B.y, B.rb];

/** The key button `b` stands for in the game, `letters`: with the left bumper held; `slots`: the skills' keys. */
export function keyFor(b: number, letters: boolean, slots: readonly string[] = DEFAULT_KEYS): string | null {
  if (letters) return LETTER_KEYS[b as Button] ?? null;
  const slot = SLOTS.indexOf(b as Button);
  return slot >= 0 ? slots[slot] : KEYS[b as Button] ?? null;
}

/** A stick, its middle left out, and full again at the edge. */
export function stick(x: number, y: number): { x: number; y: number } {
  const len = Math.hypot(x, y);
  if (len < DEAD) return { x: 0, y: 0 };
  const k = Math.min(1, (len - DEAD) / (1 - DEAD)) / len;
  return { x: x * k, y: y * k };
}

interface Box { left: number; top: number; right: number; bottom: number }

/** The one of `boxes` to go to from `from`, towards (dx, dy); -1: none. Straight ahead counts for more than near. */
export function nextBox(from: Box, boxes: readonly Box[], dx: number, dy: number): number {
  const mid = (b: Box) => [(b.left + b.right) / 2, (b.top + b.bottom) / 2];
  const [fx, fy] = mid(from);
  let best = -1;
  let least = Infinity;
  boxes.forEach((b, i) => {
    const [x, y] = mid(b);
    const ahead = (x - fx) * dx + (y - fy) * dy;
    if (ahead <= 4) return;
    // (How far aside: nothing, if they overlap across the way.)
    const over = dx ? Math.min(from.bottom, b.bottom) - Math.max(from.top, b.top) : Math.min(from.right, b.right) - Math.max(from.left, b.left);
    const aside = over > 0 ? Math.abs(dx ? y - fy : x - fx) * 0.2 : Math.abs(dx ? y - fy : x - fx) * 2.5;
    const far = ahead + aside;
    if (far < least) [least, best] = [far, i];
  });
  return best;
}

export interface PadUser {
  /** In the game, not in a menu or a panel. */
  playing(): boolean;
  /** The skills' keys. */
  slots(): readonly string[];
  /** Waiting for Start. */
  ready(): boolean;
  move(x: number, y: number): void;
  /** Turns the camera (rad). */
  turn(dx: number, dy: number): void;
  shoot(down: boolean): void;
  cast(): void;
  pause(): void;
  /** Back to a paused game. */
  resume(): void;
  /** It was unplugged while in use. */
  lost(): void;
  /** The gamepad is in use now, or no longer. */
  used(on: boolean): void;
}

const FRAMES = '.tale:not([hidden]), .keys-panel:not([hidden]), .ec-sheet:not([hidden]), .overlay:not([hidden]) [data-screen]:not([hidden])';

/** The hero, and the menus, with a gamepad: its buttons press the game's keys; in a menu they move from button to button. */
export class Gamepads {
  private readonly user: PadUser;
  private readonly down = new Map<number, string | null>();
  private on = false;
  private moved = false;
  private heading = '';
  private wait = 0;

  constructor(user: PadUser) {
    this.user = user;
    const other = (e: Event) => e.isTrusted && this.use(false);
    for (const type of ['keydown', 'pointerdown'] as const) addEventListener(type, other, true);
  }

  private use(on: boolean): void {
    if (this.on === on) return;
    this.on = on;
    document.documentElement.classList.toggle('by-pad', on);
    this.user.used(on);
  }

  update(dt: number, pads: readonly (Gamepad | null)[] = navigator.getGamepads?.() ?? []): void {
    const pad = pads.find((p) => p?.connected && p.mapping === 'standard');
    if (!pad) {
      if (this.on) {
        this.letGo();
        this.user.lost();
      }
      return;
    }
    const left = stick(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
    const right = stick(pad.axes[2] ?? 0, pad.axes[3] ?? 0);
    const now = pad.buttons.map((b) => b.pressed || b.value > 0.35);
    if (now.some(Boolean) || left.x || left.y || right.x || right.y) this.use(true);
    if (!this.on) return;
    const playing = this.user.playing();
    if (playing || this.moved) this.user.move(playing ? left.x : 0, playing ? -left.y : 0);
    this.moved = playing && !!(left.x || left.y);
    if (playing && (right.x || right.y)) this.user.turn(right.x * TURN * dt, right.y * TURN * 0.7 * dt);
    now.forEach((is, b) => {
      if (is && !this.down.has(b)) this.press(b, playing, now[B.lb]);
      else if (!is && this.down.has(b)) this.release(b);
    });
    if (!playing) this.steer(dt, left, right, now);
  }

  private press(b: number, playing: boolean, letters: boolean): void {
    this.down.set(b, null);
    if (playing) {
      if (b === B.rt) this.user.shoot(true);
      else if (b === B.lt) this.user.cast();
      else if (b === B.start) this.user.pause();
      else {
        const key = b === B.a && this.user.ready() ? 'Enter' : keyFor(b, letters, this.user.slots());
        if (!key) return;
        this.down.set(b, key);
        send('keydown', key);
      }
    } else if (b === B.a) this.choose();
    else if (b === B.b) send('keydown', 'Escape');
    else if (b === B.start) this.user.resume();
    else if (([B.up, B.down, B.l3, B.r3] as number[]).includes(b) && !frame()) send('keydown', keyFor(b, false)!);
  }

  private release(b: number): void {
    const key = this.down.get(b);
    this.down.delete(b);
    if (b === B.rt) this.user.shoot(false);
    if (key) send('keyup', key);
  }

  private tap(key: string): void {
    send('keydown', key);
    send('keyup', key);
  }

  /** Unplugged: nothing stays pressed. */
  private letGo(): void {
    for (const b of [...this.down.keys()]) this.release(b);
    this.user.move(0, 0);
    this.use(false);
  }

  /** From button to button in a menu, held or tapped; the right stick scrolls. */
  private steer(dt: number, left: { x: number; y: number }, right: { x: number; y: number }, now: boolean[]): void {
    if (right.y) for (const e of frame()?.querySelectorAll('[data-scroll]') ?? []) e.scrollTop += right.y * 900 * dt;
    const dx = now[B.right] || left.x > 0.6 ? 1 : now[B.left] || left.x < -0.6 ? -1 : 0;
    const dy = dx ? 0 : now[B.down] || left.y > 0.6 ? 1 : now[B.up] || left.y < -0.6 ? -1 : 0;
    const heading = `${dx},${dy}`;
    if (heading !== this.heading) {
      this.heading = heading;
      this.wait = REPEAT_AFTER;
    } else {
      this.wait -= dt;
      if (this.wait > 0) return;
      this.wait = REPEAT_EVERY;
    }
    if (dx || dy) go(dx, dy);
  }

  private choose(): void {
    const at = document.activeElement;
    const top = frame();
    if (!top) return this.tap('KeyF'); // (a fork on the map, a finished card)
    if (at instanceof HTMLInputElement && at.type === 'text') {
      // (No letters on a gamepad: a name to start with.)
      if (!at.value) at.value = 'Hero';
      go(0, 1);
    } else if (at instanceof HTMLElement && top.contains(at) && at.matches('button')) {
      const was = at.getBoundingClientRect();
      at.click();
      // (Drawn anew by that: what's in the same place now.)
      if (frame() === top && !top.contains(document.activeElement)) near(top, was)?.focus({ preventScroll: true });
    } else go(0, 1);
  }
}

/** The menu or panel on top. */
function frame(): HTMLElement | null {
  return document.querySelector('.tale:not([hidden])') ?? [...document.querySelectorAll<HTMLElement>(FRAMES)].find((e) => e.getClientRects().length) ?? null;
}

/** What can be chosen in `top`. */
function choices(top: HTMLElement): HTMLElement[] {
  return [...top.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), a[href]')].filter((e) => e.getClientRects().length && !e.closest('[hidden]'));
}

function near(top: HTMLElement, at: Box): HTMLElement | undefined {
  const far = (e: HTMLElement) => {
    const b = e.getBoundingClientRect();
    return Math.hypot(b.left + b.right - at.left - at.right, b.top + b.bottom - at.top - at.bottom);
  };
  return choices(top).sort((a, b) => far(a) - far(b))[0];
}

function send(type: 'keydown' | 'keyup', code: string): void {
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(type, { code, key: code === 'Escape' || code === 'Enter' ? code : '', bubbles: true, cancelable: true }));
}

function go(dx: number, dy: number): void {
  const top = frame();
  if (!top) return;
  const at = document.activeElement as HTMLElement | null;
  if (dx && at instanceof HTMLInputElement && at.type === 'range') {
    at[dx > 0 ? 'stepUp' : 'stepDown'](5);
    at.dispatchEvent(new Event('input', { bubbles: true }));
    return;
  }
  const all = choices(top);
  const inside = at && top.contains(at) && all.includes(at);
  const next = inside ? all[nextBox(at.getBoundingClientRect(), all.map((e) => e.getBoundingClientRect()), dx, dy)] : all.find((e) => !e.matches('.ec-x, [aria-label^="Close"]')) ?? all[0];
  next?.focus({ preventScroll: true });
  next?.scrollIntoView({ block: 'nearest' });
}
