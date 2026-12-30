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

  it('has four pictures, and ends with whoever came along', () => {
    expect(talePages(null)).toHaveLength(4);
    expect(talePages('crab').at(-1)!.words).toBe('And he didn’t go alone.');
    expect(talePages(null).at(-1)!.words).toBe('The road begins in the Woodland.');
  });
});
