import { describe, expect, it } from 'vitest';
import { Eggs, heartroot, placeLine, PlaceQuest, PLACES, type PlaceInput } from './places';

const at = (o: Partial<PlaceInput> = {}): PlaceInput => ({ found: false, foes: 3, atPrize: false, atWindow: false, ...o });

describe('the places’ quests', () => {
  it('start only once found, and pay out once', () => {
    const q = new PlaceQuest('oak');
    expect(q.step(at({ atPrize: true }))).toEqual([]);
    expect(placeLine('oak', q.state, 1, false, 6, false)).toBeNull();
    expect(q.step(at({ found: true, foes: 1 }))).toEqual(['found']);
    expect(q.step(at({ foes: 1, atPrize: true }))).toEqual([]); // (not while the queen lives)
    expect(q.step(at({ foes: 0 }))).toEqual(['cleared']);
    expect(q.step(at({ foes: 0, atPrize: true }))).toEqual(['prize']);
    expect(q.state).toBe('done');
    expect(q.step(at({ foes: 0, atPrize: true }))).toEqual([]);
  });

  it('the mill wants its chest and its window, in any order', () => {
    const q = new PlaceQuest('mill');
    q.step(at({ found: true, foes: 7 }));
    expect(q.step(at({ foes: 0, atWindow: true }))).toEqual(['cleared', 'view']);
    expect(q.state).toBe('open');
    expect(q.step(at({ foes: 0, atWindow: true, atPrize: true }))).toEqual(['prize']);
    expect(q.state).toBe('done');
  });

  it('the den has nobody to beat', () => {
    const q = new PlaceQuest('den');
    expect(q.step(at({ found: true, foes: 7 }))).toEqual(['found']);
    expect(q.step(at({ foes: 7, atPrize: true }))).toEqual(['prize']);
    expect(q.state).toBe('done');
  });

  it('whole clutches hatch one by one; trodden ones never', () => {
    const e = new Eggs(3);
    expect(e.squash(2)).toBe(true);
    expect(e.squash(2)).toBe(false);
    expect(e.bits).toBe(0b011);
    const hatched: number[] = [];
    for (let t = 0; t < 60; t += 0.1) {
      const i = e.call(0.1, false);
      if (i !== null) hatched.push(i);
    }
    expect(hatched).toEqual([1, 0]);
    expect(e.bits).toBe(0);
  });

  it('gives a fixed amulet', () => {
    expect(heartroot().slot).toBe('amulet');
    expect(heartroot().id).not.toBe(heartroot().id);
    expect(PLACES.xp.oak).toBeGreaterThan(PLACES.xp.den);
  });
});
