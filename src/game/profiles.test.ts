import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { activeProfile, addProfile, cleanName, MAX_PROFILES, profileKey, profiles, removeProfile, renameProfile, useProfile } from './profiles';
import { loadProgress, reachRoom } from './progress';
import { loadHero, saveHero } from './heroes';

let kept: Map<string, string>;
beforeEach(() => {
  kept = new Map();
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
});
afterEach(() => vi.unstubAllGlobals());

describe('profiles', () => {
  it('the first name takes over what was saved before; the next starts afresh', () => {
    reachRoom(4);
    saveHero('mage');
    expect(activeProfile()).toBeNull();
    addProfile('  Ada   L ');
    expect(activeProfile()?.name).toBe('Ada L');
    expect(loadProgress().furthest).toBe(4);
    expect(localStorage.getItem(profileKey('hero'))).toBe('mage'); // (kept, though on the shelf:)
    expect(loadHero()).toBe('elf');
    const second = addProfile('Bo')!;
    expect(loadProgress().furthest).toBe(0);
    expect(loadHero()).toBe('elf');
    reachRoom(2);
    useProfile(1);
    expect(loadProgress().furthest).toBe(4);
    useProfile(second.id);
    expect(loadProgress().furthest).toBe(2);
  });

  it('refuses empty and taken names, and a seventh player', () => {
    expect(addProfile('   ')).toBeNull();
    addProfile('Ada');
    expect(addProfile('ada')).toBeNull();
    for (let i = 1; i < MAX_PROFILES; i++) expect(addProfile(`P${i}`)).not.toBeNull();
    expect(addProfile('One more')).toBeNull();
    expect(renameProfile(1, 'p1')).toBe(false);
    expect(renameProfile(1, 'ADA')).toBe(true);
    expect(cleanName('x'.repeat(40))).toHaveLength(14);
  });

  it('a removed profile leaves nothing for whoever gets its place', () => {
    addProfile('Ada');
    addProfile('Bo');
    reachRoom(5);
    removeProfile(2);
    expect(activeProfile()?.name).toBe('Ada');
    addProfile('Cy');
    expect(profileKey('progress')).toBe('elf-and-crab:p2:progress');
    expect(loadProgress().furthest).toBe(0);
    expect(profiles().map((p) => p.name)).toEqual(['Ada', 'Cy']);
  });

  it('survives junk', () => {
    kept.set('elf-and-crab:profiles', '{"active":9,"list":[{"id":2,"name":"Ada"},{"id":"x"},null,{"id":2,"name":"Twin"}]}');
    expect(profiles()).toEqual([{ id: 2, name: 'Ada' }]);
    expect(activeProfile()?.name).toBe('Ada');
    kept.set('elf-and-crab:profiles', 'nonsense');
    expect(profiles()).toEqual([]);
  });
});
