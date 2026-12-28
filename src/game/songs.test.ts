import { describe, expect, it } from 'vitest';
import { SILENCE, SONGS, TITLE, ZonePicker, measure, songFor, songsOf } from './songs';

const songs = { '1-normal': 'n1', '1-fight': 'f1', '2-normal': 'n2', '3-boss': 'b3' };

describe('songs', () => {
  it('finds the files in src/music, named after a level and a zone', () => {
    expect(SONGS['1-normal']).toBeTruthy();
    for (const name of Object.keys(SONGS)) expect(name).toMatch(/^([1-7]-(normal|fight|boss|quest)|menu)$/);
  });

  it('falls back to the normal song, and to the composed music for a boss or a level without songs', () => {
    expect(songFor(0, 'fight', songs)).toBe('f1');
    expect(songFor(0, 'quest', songs)).toBe('n1');
    expect(songFor(1, 'fight', songs)).toBe('n2');
    expect(songFor(1, 'boss', songs)).toBeNull();
    expect(songFor(2, 'boss', songs)).toBe('b3');
    expect(songFor(2, 'normal', songs)).toBeNull();
    expect(songFor(TITLE, 'normal', songs)).toBeNull();
    expect(songFor(TITLE, 'normal', { ...songs, menu: 'm' })).toBe('m');
    expect(songsOf(TITLE, { ...songs, menu: 'm' })).toEqual(['m']);
    expect(songFor(SILENCE, 'normal', { ...songs, menu: 'm' })).toBeNull();
    expect(songsOf(0, songs)).toEqual(['n1', 'f1']);
  });

  it('puts the boss before a fight and a fight before a quest; the fight lingers', () => {
    const z = new ZonePicker();
    const off = { boss: false, fighting: false, quest: false };
    expect(z.step(0.1, off)).toBe('normal');
    expect(z.step(0.1, { ...off, quest: true })).toBe('quest');
    expect(z.step(0.1, { ...off, quest: true, fighting: true })).toBe('fight');
    expect(z.step(0.1, { boss: true, fighting: true, quest: true })).toBe('boss');
    expect(z.step(1, off)).toBe('fight');
    expect(z.step(ZonePicker.LINGER, off)).toBe('normal');
  });

  it('finds where the sound starts and ends', () => {
    const rate = 1000;
    const data = new Float32Array(4000);
    for (let i = 1000; i < 3000; i++) data[i] = i % 3 ? 0.5 : -0.5;
    const m = measure(data, rate);
    expect(m.start).toBeCloseTo(1, 1);
    expect(m.end).toBeCloseTo(3, 1);
    expect(m.rms).toBeCloseTo(0.5, 2);
  });
});
