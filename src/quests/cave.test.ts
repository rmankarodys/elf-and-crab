import { describe, expect, it } from 'vitest';
import { Chimes, MineCart, ShyLight } from './cave';
import { at, DT, play, SEEDS } from './testPlayer';

describe('side quests', () => {
  it('The Singing Crystals: played back right three times they sing; a wrong note starts the round again', () => {
    for (const seed of SEEDS) {
      const p = play<Chimes>('chimes', seed);
      const spot = (k: number) => at(p.q, Math.sin((k - 2) * 0.62) * 3.7, -Math.cos((k - 2) * 0.62) * 3.7);
      const touch = (k: number) => {
        p.walk(spot(k));
        p.walk(at(p.q, 0, 0.6));
      };
      p.walk(at(p.q, 0, 0.6));
      p.until(() => !p.q.listening);
      touch((p.q.tune[0] + 1) % 5);
      expect(p.q.got).toBe(0);
      for (let r = 0; r < 3; r++) {
        p.until(() => !p.q.listening);
        const n = [3, 4, 5][r];
        for (let k = 0; k < n; k++) touch(p.q.tune[k]);
      }
      expect(p.won()).toBe(true);
      expect(p.wins()).toBe(1);
    }
  });

  it('The Runaway Cart: rides to the end whatever you do; leaning well catches more', () => {
    const ride = (lean: boolean, seed: number) => {
      const p = play<MineCart>('minecart', seed);
      p.hero = { ...p.q.plot.path[0] };
      p.tick();
      p.press();
      for (let t = 0; t < 60 && !p.won(); t += DT) {
        const next = p.q.gems.find((g) => g.d > p.q.way);
        const yaw = p.q.carry?.yaw ?? 0;
        const s = lean && next ? next.side : 0;
        p.steer = { x: -Math.cos(yaw) * s, z: Math.sin(yaw) * s };
        p.tick();
      }
      expect(p.won()).toBe(true);
      expect(p.q.carry).toBeNull();
      expect(Math.hypot(p.hero.x - p.q.plot.path.at(-1)!.x, p.hero.z - p.q.plot.path.at(-1)!.z)).toBeLessThan(2);
      return p.q;
    };
    for (const seed of SEEDS) {
      const [good, idle] = [ride(true, seed), ride(false, seed)];
      expect(good.caught).toBe(good.gems.length);
      expect(idle.caught).toBeLessThan(good.gems.length / 2);
    }
  });

  it('The Shy Light: comes to whoever stands still, flees from whoever runs at it', () => {
    const p = play<ShyLight>('glow');
    p.walk(at(p.q, 0, 2));
    p.wait(4);
    expect(p.q.trust).toBeGreaterThan(0.4);
    p.walk({ x: p.q.x, z: p.q.z }, 7);
    expect(p.q.trust).toBeLessThan(0.6);
    p.walk(at(p.q, 0, 2));
    p.until(() => p.won(), 30);
    // Then it keeps to the hero's side.
    p.walk(at(p.q, 30, 0));
    expect(Math.hypot(p.q.x - p.hero.x, p.q.z - p.hero.z)).toBeLessThan(6);
  });
});
