import { describe, expect, it } from 'vitest';
import type { QuestEvent } from './index';
import { Embers, Golem, LavaFloor } from './lava';
import { at, DT, play, SEEDS } from './testPlayer';

describe('side quests', () => {
  it('Build a Golem: any three pieces make one; it breaks the way out open, then fights as it’s built', () => {
    const p = play<Golem>('golem');
    for (const k of [0, 2, 5]) {
      p.hero = { ...p.q.plot.spots[k] };
      p.tick();
      expect(p.q.hand).toBe(Math.floor(k / 2));
      p.hero = at(p.q, 0, 1.5);
      p.tick();
    }
    expect(p.won()).toBe(false);
    expect(p.q.solids.some((o) => o.x < 1e5)).toBe(true);
    p.until(() => p.won(), 12);
    expect(p.q.solids.every((o) => o.x > 1e5)).toBe(true);
    p.hero = { x: p.q.x, z: p.q.z + 2 };
    const foes = [{ x: p.q.x + 2, z: p.q.z, radius: 0.6, awake: true }];
    const out: QuestEvent[] = [];
    for (let t = 0; t < 4; t += DT) out.push(...p.q.step({ dt: DT, time: t, hero: p.hero, speed: 0, wild: false, fam: null, held: false, pressed: false, aim: p.aim, steer: p.steer, foes, rng: Math.random }));
    expect(out).toContainEqual(expect.objectContaining({ e: 'hit' }));
    expect(out).toContainEqual(expect.objectContaining({ do: 'stun' }));
  });

  it('Runaway Embers: chased from behind they run home', () => {
    for (const seed of SEEDS) {
      const p = play<Embers>('embers', seed);
      p.tick();
      for (let t = 0; t < 120 && !p.won(); t += DT) {
        const e = p.q.them.find((o) => !o.home)!;
        const [dx, dz] = [e.x - p.q.plot.x, e.z - p.q.plot.z];
        const d = Math.hypot(dx, dz) || 1;
        const goal = { x: e.x + (dx / d) * 1.3, z: e.z + (dz / d) * 1.3 };
        // Round it, not through it.
        const side = { x: goal.x - (dz / d) * 2, z: goal.z + (dx / d) * 2 };
        const behind = Math.hypot(p.hero.x - p.q.plot.x, p.hero.z - p.q.plot.z) > d;
        const to = behind ? goal : side;
        const [hx, hz] = [to.x - p.hero.x, to.z - p.hero.z];
        const h = Math.hypot(hx, hz) || 1;
        const k = Math.min(1, (7 * DT) / h);
        p.hero = { x: p.hero.x + hx * k, z: p.hero.z + hz * k };
        p.tick(7);
      }
      expect(p.won(), `${seed}: ${p.q.count}`).toBe(true);
    }
  });

  it('The Floor Is Lava: the stones shown hold, others don’t, and it can’t be walked round', () => {
    for (const seed of SEEDS) {
      const p = play<LavaFloor>('stones', seed);
      const south = at(p.q, 0, 8);
      p.walk(south);
      p.until(() => p.q.shows < 0);
      const wrong = [0, 1, 2, 3, 4].find((k) => !p.q.way.includes(k))!;
      const spot = (k: number) => p.q.centre(k);
      p.walk({ x: spot(wrong).x, z: spot(wrong).z + 1.5 });
      p.walk(spot(wrong));
      expect(p.log.some((e) => e.e === 'ouch')).toBe(true);
      // Straight onto the last stone from the side: it gives way.
      p.hero = spot(p.q.way.at(-1)!);
      p.tick();
      expect(p.won()).toBe(false);
      p.walk({ x: spot(p.q.way[0]).x, z: south.z });
      for (const k of p.q.way) p.walk(spot(k));
      expect(p.won(), `${seed}`).toBe(true);
    }
  });
});
