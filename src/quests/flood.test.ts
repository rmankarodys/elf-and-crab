import { describe, expect, it } from 'vitest';
import { Fishing, flow, Pipes, POOL, Race } from './flood';
import { at, DT, play, SEEDS } from './testPlayer';

describe('side quests', () => {
  it('The Goblin’s Race: a straight run wins it, a stroll doesn’t, and it can always be tried again', () => {
    for (const seed of SEEDS) {
      const p = play<Race>('race', seed);
      p.walk(p.q.plot);
      p.press();
      p.wait(20 + p.q.plot.path.length);
      expect(p.q.tries).toBe(1);
      p.press();
      p.until(() => p.q.clock >= 0, 5);
      for (const s of p.q.plot.path) p.walk(s, 7.5, () => p.won());
      expect(p.won(), `${seed}`).toBe(true);
    }
  });

  it('Gone Fishing: patience, a strike in time, and a line that isn’t kept taut', () => {
    const p = play<Fishing>('fishing');
    p.hero = at(p.q, 0, 4.4);
    p.tick();
    p.wait(0.5);
    p.press();
    p.wait(1);
    p.press(); // (too soon)
    expect(p.q.phase).toBe('idle');
    for (let n = 0; n < 3; n++) {
      p.wait(0.6);
      p.press();
      p.until(() => p.q.phase === 'bite', 10);
      p.press();
      expect(p.q.phase).toBe('fight');
      for (let t = 0; t < 60 && p.q.phase === 'fight'; t += DT) {
        p.held = !p.q.pulling && p.q.taut < 0.85;
        p.tick();
      }
      p.held = false;
      expect(p.q.caught).toBe(n + 1);
    }
    expect(p.won()).toBe(true);
    // Just holding on snaps the line on the last two.
    const r = play<Fishing>('fishing');
    r.q.caught = 2;
    r.hero = at(r.q, 0, 4.4);
    r.wait(0.6);
    r.press();
    r.until(() => r.q.phase === 'bite', 10);
    r.held = true;
    r.until(() => r.q.phase === 'idle', 30);
    expect(r.q.caught).toBe(2);
  });

  it('The Old Waterworks: three rooms, never solved to begin with, always solvable; each opens the next', () => {
    for (const seed of SEEDS) {
      const p = play<Pipes>('pipes', seed);
      p.tick();
      POOL.forEach((pool, n) => {
        const { bent, turns, centres } = p.q.pools[n];
        expect(flow(pool, bent, turns).through).toBe(false);
        // Some way of turning them lets the water through (few enough to try the lot).
        let right: number[] | null = null;
        for (let k = 0; k < 4 ** turns.length && !right; k++) {
          const t = turns.map((_, i) => (k >> (i * 2)) & 3);
          if (flow(pool, bent, t).through) right = t;
        }
        expect(right, `${seed} room ${n + 1}`).not.toBeNull();
        expect(p.q.solved).toBe(n);
        const shut = p.q.solids.filter((o) => Math.abs(o.z - (p.q.plot.spots[n].z - 9)) < 0.1 && o.x < 1e5);
        expect(shut).toHaveLength(3);
        // Stepping on a plate turns it once.
        for (let k = 0; k < turns.length && p.q.solved === n; k++)
          while (turns[k] !== right![k] && p.q.solved === n) {
            const was = turns[k];
            p.hero = { ...centres[k] };
            p.tick();
            expect(turns[k]).toBe((was + 1) % 4);
            p.hero = { x: p.q.plot.spots[n].x, z: p.q.plot.spots[n].z + 6.5 };
            p.tick();
          }
        expect(p.q.solved).toBe(n + 1);
        expect(shut.every((o) => o.x > 1e5)).toBe(true);
      });
      expect(p.won()).toBe(true);
    }
  });

  it('A little familiar trotting after the hero turns no pipes; steered onto one, it does', () => {
    const p = play<Pipes>('pipes');
    p.tick();
    const { turns, centres } = p.q.pools[0];
    const was = [...turns];
    p.trots = true;
    p.fam = { ...centres[0] };
    p.tick();
    p.trots = false; // (it stops there)
    p.tick();
    expect(turns).toEqual(was);
    p.fam = { ...centres[1] };
    p.tick();
    expect(turns[1]).toBe((was[1] + 1) % 4);
  });
});
