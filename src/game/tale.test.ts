import { describe, expect, it } from 'vitest';
import { sawTale, talePages, taleSeen } from './tale';

const box = (o: Record<string, string> = {}) => ({ getItem: (k: string) => o[k] ?? null, setItem: (k: string, v: string) => void (o[k] = v) });

describe('The opening', () => {
  it('is for someone new, once', () => {
    const s = box();
    expect(taleSeen(s)).toBe(false);
    sawTale(s);
    expect(taleSeen(s)).toBe(true);
    expect(taleSeen(box({ 'elf-and-crab:progress': JSON.stringify({ furthest: 2, wins: [] }) }))).toBe(true);
    expect(taleSeen(null)).toBe(true);
  });

  it('tells of the hero who goes: only the Elf’s has his bow in it', () => {
    const words = (h: 'elf' | 'knight' | 'barbarian') => talePages(null, h).map((p) => p.words).join(' ');
    expect(words('elf')).toContain('The Elf');
    expect(words('knight')).toContain('the Knight took up his sword');
    expect(words('barbarian')).toContain('the Barbarian took up his axe');
    for (const h of ['knight', 'barbarian'] as const) expect(words(h)).not.toMatch(/Elf|bow/);
  });

  it('has four pictures, and ends with whoever came along', () => {
    expect(talePages(null)).toHaveLength(4);
    expect(talePages('crab').at(-1)!.words).toBe('And he didn’t go alone.');
    expect(talePages(null).at(-1)!.words).toBe('The road begins in the Woodland.');
  });
});
