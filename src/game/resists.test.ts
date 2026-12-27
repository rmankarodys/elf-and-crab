import { ico } from '../icons';
import { describe, expect, it } from 'vitest';
import { ENEMY_KIND_LIST } from './enemyKinds';
import { MAX_RESIST, RESISTS, resist, resistText } from './resists';

describe('resists', () => {
  it('no foe has more than two, nor more than 80%', () => {
    for (const k of ENEMY_KIND_LIST) {
      const all = Object.values(RESISTS[k]);
      expect(all.length, k).toBeLessThanOrEqual(2);
      for (const v of all) expect(v > 0 && v <= MAX_RESIST, k).toBe(true);
    }
  });

  it('elementals shrug off their own element, and nothing else', () => {
    expect(resist('fire', 'fire')).toBe(0.8);
    expect(resist('water', 'ice')).toBe(0.8);
    expect(resist('wind', 'air')).toBe(0.8);
    expect(resist('fire', 'ice')).toBe(0);
    expect(resist('fire', 'physical')).toBe(0);
  });

  it('reads well', () => {
    expect(resistText('inferno')).toBe(`${ico('schools/fire')} 80% · ${ico('schools/earth')} 30%`);
    expect(resistText('necromancer')).toBe(`${ico('schools/water')} 40%`);
    expect(resistText('runestone')).toBe('');
  });
});
