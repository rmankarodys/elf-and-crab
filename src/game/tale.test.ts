import { describe, expect, it } from 'vitest';
import { HERO_CLASSES } from './heroes';
import { sawTale, talePages, taleSeen, taleVoice } from './tale';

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

  it('tells of Triphonus as the hero who goes', () => {
    const words = (h: 'elf' | 'knight' | 'barbarian') => talePages(h).map((p) => p.words).join(' ');
    expect(words('elf')).toContain('a young Elf named Triphonus.\n\nA rather good archer');
    expect(words('knight')).toContain('a young Knight named Triphonus.\n\nBrave');
    expect(words('barbarian')).toContain('a young Barbarian named Triphonus.\n\nExceptionally strong');
    for (const h of ['knight', 'barbarian'] as const) expect(words(h)).not.toMatch(/Elf|archer/);
  });

  it('has five pictures, and ends on the trail, each hero ready in his own way', () => {
    const last = HERO_CLASSES.map((h) => talePages(h).at(-1)!.words);
    for (const h of HERO_CLASSES) expect(talePages(h).map((p) => p.look)).toEqual(['village', 'room', 'visitor', 'amulet', 'trail']);
    expect(last[0]).toContain('packed some provisions, and followed the glowing trail');
    expect(new Set(last).size).toBe(HERO_CLASSES.length);
  });

  it('is told aloud, every picture, whoever the hero is', () => {
    for (const h of HERO_CLASSES) for (const p of talePages(h)) expect(taleVoice(p.look, h), `${h}: ${p.look}`).toBeTruthy();
  });
});
