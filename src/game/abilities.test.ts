import { describe, expect, it } from 'vitest';
import { DEFAULT_KEYS, RESOURCES, Resources, artifactKeys, bindKey, keyLabel, loadKeys, saveKeys } from './abilities';

describe('elf resources', () => {
  it('starts full: 100 mana, 4 stamina', () => {
    const r = new Resources();
    expect(r.mana).toBe(100);
    expect(r.stamina).toBe(4);
  });

  it('skills spend stamina charges, and refuse when out', () => {
    const r = new Resources();
    expect(r.spendStamina(3)).toBe(true);
    expect(r.spendStamina(2)).toBe(false);
    expect(r.stamina).toBe(1); // nothing taken by the refusal
    expect(r.spendStamina(1)).toBe(true);
    expect(r.spendStamina(1)).toBe(false);
  });

  it('a human has one more', () => {
    const r = new Resources();
    r.maxStamina = 5;
    r.tick(RESOURCES.staminaEvery * 20);
    expect(r.stamina).toBe(5);
  });

  it('stamina comes back one charge at a time, never past the most; mana refills too', () => {
    const r = new Resources();
    r.stamina = 0;
    r.mana = 90;
    r.tick(RESOURCES.staminaEvery * 1.5);
    expect(r.stamina).toBe(1);
    r.tick(RESOURCES.staminaEvery * 20);
    expect(r.stamina).toBe(RESOURCES.maxStamina);
    expect(r.mana).toBe(RESOURCES.maxMana);
  });
});

describe('blocked mana', () => {
  it('mana comes back one a second; gear adds to that, and to the pool', () => {
    const r = new Resources();
    r.mana = 10;
    r.tick(10);
    expect(r.mana).toBeCloseTo(20);
    r.manaBonus = 1;
    r.tick(10);
    expect(r.mana).toBeCloseTo(40);
    r.poolBonus = 20;
    r.reset();
    expect(r.mana).toBe(120);
  });

  it('an enchantment holds back its share, and gives the room back', () => {
    const r = new Resources();
    r.block(0.3);
    expect(r.mana).toBe(70);
    r.addMana(50);
    expect(r.mana).toBe(70);
    r.block(0);
    expect(r.mana).toBe(70); // it still has to refill
    r.tick(60);
    expect(r.mana).toBe(100);
  });
});

describe('key bindings', () => {
  it('defaults to 1-4 and labels keys nicely', () => {
    expect(loadKeys(null)).toEqual(DEFAULT_KEYS);
    expect(keyLabel('Digit3')).toBe('3');
    expect(keyLabel('KeyQ')).toBe('Q');
  });

  it('rebinding swaps with a slot that already had the key; movement keys are refused', () => {
    const keys = [...DEFAULT_KEYS];
    expect(bindKey(keys, 0, 'KeyG')).toBe(true);
    expect(keys[0]).toBe('KeyG');
    expect(bindKey(keys, 1, 'KeyG')).toBe(true);
    expect(keys[1]).toBe('KeyG');
    expect(keys[0]).toBe('Digit2'); // swapped
    expect(bindKey(keys, 2, 'KeyW')).toBe(false);
    expect(bindKey(keys, 2, 'KeyQ')).toBe(false); // potions
    expect(bindKey(keys, 2, 'KeyI')).toBe(false); // the bag
    expect(bindKey(keys, 2, 'KeyZ')).toBe(false); // spell letters
    expect(bindKey(keys, 2, 'Space')).toBe(false);
  });

  it('saves and loads, ignoring junk', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    const keys = [...DEFAULT_KEYS];
    bindKey(keys, 3, 'KeyG');
    saveKeys(keys, storage);
    expect(loadKeys(storage)[3]).toBe('KeyG');
    // From when the bar had twelve slots: the skills' keys are kept.
    store.set('elf-and-crab:keys', JSON.stringify(['KeyG', 'Digit2', 'KeyR', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal']));
    expect(loadKeys(storage)).toEqual(['KeyG', 'Digit2', 'Digit3', 'Digit4']);
    store.set('elf-and-crab:keys', '"nonsense"');
    expect(loadKeys(storage)).toEqual(DEFAULT_KEYS);
  });

  it('artifacts take the number keys no skill has', () => {
    expect(artifactKeys(DEFAULT_KEYS).slice(0, 2)).toEqual(['Digit5', 'Digit6']);
    expect(artifactKeys(['Digit1', 'Digit6', 'KeyG', 'Digit4'])).toEqual(['Digit5', 'Digit7', 'Digit8', 'Digit9', 'Digit0']);
  });
});

describe('the god of magic', () => {
  it('gives mana back five times as fast beside his statue, gear and all', () => {
    const r = new Resources();
    r.manaBonus = 1;
    r.mana = 0;
    r.tick(1);
    const usual = r.mana;
    r.mana = 0;
    r.tick(1, true);
    expect(r.mana).toBeCloseTo(usual * 5);
  });
});
