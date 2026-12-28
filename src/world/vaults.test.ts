import { describe, expect, it } from 'vitest';
import type { Circle } from '../game/combat';
import { vaultAhead, vaultClear } from './vaults';

const rock: Circle = { x: 0, z: 0, radius: 1.2, vault: { high: 0.9 } };
const tomb: Circle = { x: 0, z: 0, radius: 1.3, vault: { high: 0.94, along: { x: 1, z: 0 } } };
const all = () => true;

describe('vaults', () => {
  it('starts only when he heads straight at it', () => {
    expect(vaultAhead([rock], { x: 0, z: 1.7 }, 0, -1)).toMatchObject({ x: 0, z: -1, off: 1.7 });
    expect(vaultAhead([rock], { x: 0, z: 1.7 }, 0, 1)).toBeNull();
    expect(vaultAhead([rock], { x: 1.1, z: 1.4 }, 0, -1)).toBeNull(); // passing by
    expect(vaultAhead([{ x: 0, z: 0, radius: 1.2 }], { x: 0, z: 1.7 }, 0, -1)).toBeNull(); // a tree
  });

  it('a tomb from either long side, not over its ends', () => {
    for (const side of [1, -1]) expect(vaultAhead([tomb], { x: 0.4, z: 1.8 * side }, 0, -side)).toMatchObject({ off: 1.8, mid: { x: 0.4, z: 0 } });
    expect(vaultAhead([tomb], { x: 1.8, z: 0 }, -1, 0)).toBeNull();
  });

  it('needs room to come down, and for his legs on the right', () => {
    const v = vaultAhead([rock], { x: 0, z: 1.7 }, 0, -1)!;
    expect(vaultClear([rock], v, all)).toBe(true);
    expect(vaultClear([rock], v, (_, z) => z > -1.5)).toBe(false); // a wall behind
    expect(vaultClear([rock, { x: 0, z: -2.6, radius: 0.7 }], v, all)).toBe(false); // a tree behind
    expect(vaultClear([rock, { x: 1.5, z: 0, radius: 0.7 }], v, all)).toBe(false); // one to his right
    expect(vaultClear([rock, { x: -1.9, z: 0, radius: 0.7 }], v, all)).toBe(true);
  });
});
