import { describe, expect, it } from 'vitest';
import { Catapult, Stew } from './camp';
import { at, play, SEEDS } from './testPlayer';

describe('side quests', () => {
  it('What’s for Dinner: what goes in decides what comes of it', () => {
    const cook = (which: number[]) => {
      const p = play<Stew>('stew');
      // All by oneself: ring a pan in the scullery, out by the back into the larder, then to the pot.
      for (const [x, z] of [[8, 7], [12, 1], [25.5, 1], [22, -5], [22, -21], [12, -21]]) p.walk(at(p.q, x, z), 6);
      expect(p.q.does).toBe('listen');
      for (const k of which) p.walk(p.q.plot.spots[k], 6);
      for (const [x, z] of [[0, -16], [0, -10], [-2.2, 0]]) p.walk(at(p.q, x, z), 6);
      for (let n = 0; n < 3; n++) p.press();
      expect(p.won()).toBe(false);
      p.hero = at(p.q, 3.4, 0.6);
      p.press();
      expect(p.won()).toBe(true);
      expect(p.log.some((e) => e.e === 'put')).toBe(false);
      return p;
    };
    expect(cook([0, 1, 2]).log).toContainEqual(expect.objectContaining({ e: 'foes', do: 'calm' }));
    expect(cook([3, 4, 5]).log).toContainEqual(expect.objectContaining({ e: 'guardian', share: 0.18 }));
    expect(cook([0, 3, 5]).log).toContainEqual(expect.objectContaining({ e: 'foes', do: 'scare' }));
  });

  it('The cook throws out whoever he sees, and what they picked goes back; the familiar he doesn’t mind', () => {
    const p = play<Stew>('stew');
    p.hero = { ...p.q.plot.spots[0] };
    p.tick();
    expect(p.q.bag).toEqual([1, 0]);
    p.fam = at(p.q, 0, 1);
    p.wait(1);
    expect(p.log.some((e) => e.e === 'put')).toBe(false);
    p.hero = at(p.q, 0, 2);
    p.tick();
    expect(p.hero.z).toBeGreaterThan(p.q.plot.z + 10);
    expect(p.q.bag).toEqual([0, 0]);
    expect(p.q.picked).toBe(0);
    // A pan the familiar runs into calls him too.
    p.fam = { ...p.q.plot.path[1] };
    p.tick();
    p.until(() => Math.hypot(p.q.cook.x - p.fam!.x, p.q.cook.z - p.fam!.z) < 0.5, 20);
    // And he goes back to his pot, whichever pan it was.
    p.fam = null;
    p.until(() => Math.hypot(p.q.cook.x - p.q.plot.x, p.q.cook.z - p.q.plot.z + 2.8) < 0.5, 60);
  });

  it('Their Own Catapult: aimed and held for as far as it is, it hits', () => {
    for (const seed of SEEDS) {
      const p = play<Catapult>('catapult', seed);
      p.hero = at(p.q, 0, 2);
      p.tick();
      for (const s of p.q.plot.spots) {
        const [dx, dz] = [s.x - p.q.plot.x, s.z - p.q.plot.z];
        const d = Math.hypot(dx, dz);
        p.aim = { x: dx / d, z: dz / d };
        p.held = true;
        p.until(() => Math.abs(p.q.reach - d) < 1, 8);
        p.held = false;
        p.until(() => p.q.air < 0 && p.log.some((e) => e.e === 'hit'), 4);
        p.wait(2.5);
      }
      expect(p.won(), `${seed}`).toBe(true);
    }
  });
});
