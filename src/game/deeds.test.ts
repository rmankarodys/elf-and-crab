import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEEDS, comfort, endPages, type Deed } from './deeds';
import { ENEMY_KIND_LIST } from './enemyKinds';

const did = (...d: Deed[]) => new Set<Deed>(d);

describe('what the hero did for others', () => {
  it('fills the closing pictures with those who were helped, four at most', () => {
    expect(endPages(did(), 'elf', null).map((p) => p.look)).toEqual(['flies', 'heals', 'home']);
    const all = endPages(did(...DEEDS), 'elf', 'crab');
    expect(all.filter((p) => p.look === 'friend')).toHaveLength(4);
    for (const p of all) expect(existsSync(`public/art/${p.art}`), p.art).toBe(true);
    expect(endPages(did('aldric'), 'elf', null)[2].words).toContain('Sir Aldric');
  });

  it('lets the dragon live, and names the hero who went', () => {
    for (const h of ['elf', 'knight', 'barbarian'] as const) {
      const words = endPages(did(), h, null).map((p) => p.words).join(' ');
      expect(words).toContain('flew away');
      expect(words).toContain('Triphonus went back to Udech');
      expect(words).not.toMatch(/\bElf\b|\bKnight\b|Barbarian/);
    }
  });

  it('sends the fox after a loss if he was brought home, or else the merchant, with a tip about every foe', () => {
    expect(comfort(did('fox'), 'boar').who).toBe('fox');
    expect(comfort(did('aldric'), 'boar').who).toBe('merchant');
    const plain = comfort(did(), null).words;
    for (const k of ENEMY_KIND_LIST) if (!['horntotem', 'runestone', 'mark'].includes(k)) expect(comfort(did(), k).words, k).not.toBe(plain);
    expect(comfort(did(), 'ownfire').words).not.toBe(plain);
  });

  it('never tells him to use magic he hasn’t got', () => {
    expect(comfort(did(), 'beetle').words).not.toContain('Push');
    expect(comfort(did(), 'beetle', ['air']).words).toContain('Push');
    expect(comfort(did(), 'fire').words).not.toContain('Water!');
    expect(comfort(did(), 'fire', ['water']).words).toContain('Water!');
  });
});
