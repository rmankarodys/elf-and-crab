import { describe, expect, it } from 'vitest';
import { Gambler, LastFlame } from './crypt';
import { at, play, type Spot } from './testPlayer';

describe('side quests', () => {
  it('The Last Flame: burns down on the way, and lit lamps feed it', () => {
    const p = play<LastFlame>('flame');
    const by = (s: Spot) => ({ x: s.x + 1.3, z: s.z });
    p.walk(by(p.q.plot));
    expect(p.q.fuel[0]).toBeCloseTo(1, 1);
    p.walk(at(p.q, 5, 0));
    p.wait(12);
    expect(p.q.fuel[0]).toBe(0);
    expect(p.q.lit).toBe(0);
    for (const s of p.q.plot.spots) {
      p.walk(by(p.q.plot));
      p.hero = by(s);
      p.tick();
    }
    expect(p.won()).toBe(true);
  });

  it('The Gambler: every coin can be followed; the last time it’s in his hat', () => {
    const p = play<Gambler>('cups');
    const front = at(p.q, 0, 3.6);
    p.walk(front);
    for (let r = 0; r < 2; r++) {
      p.until(() => p.q.phase === 'idle');
      p.press();
      p.until(() => p.q.phase === 'pick');
      const slot = p.q.slots[p.q.coin];
      p.walk(at(p.q, (slot - 1) * 1.9, 3.6));
      p.walk(at(p.q, (slot - 1) * 1.9, 1.5));
      expect(p.q.round).toBe(r + 1);
      p.walk(front);
    }
    p.until(() => p.q.phase === 'idle');
    p.press();
    p.until(() => p.q.phase === 'pick');
    p.walk(at(p.q, 0, 1.5)); // (any cup: empty)
    expect(p.won()).toBe(false);
    p.until(() => p.q.phase === 'idle');
    p.press();
    p.until(() => p.q.phase === 'pick');
    p.press();
    expect(p.won()).toBe(true);
  });
});
