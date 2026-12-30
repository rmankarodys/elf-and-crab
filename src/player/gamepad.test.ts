import { describe, expect, it } from 'vitest';
import { PAD_NAMES, RESERVED_KEYS, keyLabel, showPadKeys } from '../game/abilities';
import { B, keyFor, nextBox, stick } from './gamepad';

describe('The gamepad', () => {
  it('presses the skills\' keys wherever they are, and the letters with the left bumper', () => {
    expect(keyFor(B.b, false, ['KeyG', 'Digit2', 'Digit3', 'Digit4'])).toBe('KeyG');
    expect(keyFor(B.a, false)).toBe('KeyF');
    expect([B.a, B.b, B.x, B.y, B.left, B.right].map((b) => keyFor(b, true))).toEqual(['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN']);
    expect(keyFor(B.rt, false)).toBeNull();
  });

  it('has a name for every key it presses', () => {
    for (let b = 0; b < 16; b++) for (const l of [true, false]) {
      const k = keyFor(b, l);
      if (k && !/Digit[1-4]/.test(k)) expect(PAD_NAMES[k], k).toBeTruthy();
      if (k?.startsWith('Key')) expect(RESERVED_KEYS.has(k)).toBe(true);
    }
  });

  it('shows its buttons in place of the keys while it is in use', () => {
    showPadKeys(['KeyG', 'Digit2', 'Digit3', 'Digit4']);
    expect([keyLabel('KeyG'), keyLabel('Digit4'), keyLabel('KeyF')]).toEqual(['B', 'RB', 'A']);
    showPadKeys(null);
    expect(keyLabel('KeyF')).toBe('F');
  });

  it('rests near the middle of a stick, and is full at its edge', () => {
    expect(stick(0.1, 0.1)).toEqual({ x: 0, y: 0 });
    expect(stick(1, 0).x).toBeCloseTo(1);
    expect(Math.hypot(...Object.values(stick(1, 1)))).toBeCloseTo(1);
  });

  it('goes to what is straight ahead, not only to what is near', () => {
    const box = (x: number, y: number) => ({ left: x, top: y, right: x + 40, bottom: y + 40 });
    const all = [box(0, 0), box(50, 0), box(0, 50), box(200, 60)];
    expect(nextBox(all[0], all, 1, 0)).toBe(1);
    expect(nextBox(all[0], all, 0, 1)).toBe(2);
    expect(nextBox(all[0], all, -1, 0)).toBe(-1);
  });
});
