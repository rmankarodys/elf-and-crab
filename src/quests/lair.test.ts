import { describe, expect, it } from 'vitest';
import { BEASTS_OF_STARS, DwarfDoor, StarBeast, TREASURES, Watcher } from './lair';
import { at, DT, play, SEEDS } from './testPlayer';

describe('side quests', () => {
  it('The Stone Watcher: seen on the move you’re back at the line; stopping gets you there', () => {
    for (const seed of SEEDS) {
      const p = play<Watcher>('watcher', seed);
      const start = at(p.q, 0, 10.6);
      const goal = at(p.q, 0, -8);
      p.hero = { ...start };
      p.walk(goal, 3);
      expect(p.log.some((e) => e.e === 'put')).toBe(true);
      expect(p.won()).toBe(false);
      for (let t = 0; t < 60 && !p.won(); t += DT) {
        if (p.q.eye === 0) {
          const [dx, dz] = [goal.x - p.hero.x, goal.z - p.hero.z];
          const d = Math.hypot(dx, dz) || 1;
          p.hero = { x: p.hero.x + (dx / d) * 7 * DT, z: p.hero.z + (dz / d) * 7 * DT };
          p.tick(7);
        } else p.tick(0);
      }
      expect(p.won()).toBe(true);
    }
  });

  it('Draw a Star Beast: each beast can be drawn, and each helps in its own way', () => {
    const gifts = ['guardian', 'hardy', 'swift'];
    BEASTS_OF_STARS.forEach((b, k) => {
      const p = play<StarBeast>('stars');
      for (const s of b.way) {
        p.walk(p.q.star(s));
        p.tick();
      }
      expect(p.won()).toBe(true);
      expect(p.q.beast).toBe(k);
      expect(p.log.some((e) => e.e === gifts[k])).toBe(true);
    });
  });

  it('The Dwarves’ Door: two boulders and one hero are enough', () => {
    for (const seed of [1, 2]) {
      const p = play<DwarfDoor>('plates', seed);
      p.tick();
      [0, 1].forEach((r) => {
        const goal = p.q.plates[r];
        for (let t = 0; t < 60 && Math.hypot(p.q.rocks[r].x - goal.x, p.q.rocks[r].z - goal.z) > 0.6; t += DT) {
          const rock = p.q.rocks[r];
          const [dx, dz] = [goal.x - rock.x, goal.z - rock.z];
          const d = Math.hypot(dx, dz);
          const back = { x: rock.x - (dx / d) * 1.3, z: rock.z - (dz / d) * 1.3 };
          const [hx, hz] = [back.x - p.hero.x, back.z - p.hero.z];
          const h = Math.hypot(hx, hz);
          if (h > 0.4) p.hero = { x: back.x, z: back.z }; // (gone round)
          else p.hero = { x: p.hero.x + (dx / d) * 5 * DT, z: p.hero.z + (dz / d) * 5 * DT };
          p.tick(5);
        }
      });
      expect(p.q.down & 3).toBe(3);
      p.hero = { ...p.q.plates[2] };
      p.wait(1.5);
      expect(p.q.opened).toBe(true);
      expect(p.won()).toBe(false);
      // It stays open; one treasure, and only one.
      p.hero = { ...p.q.plot.spots[2] };
      p.wait(1);
      expect(p.q.prompt(p.hero)?.text).toContain(TREASURES[2].name);
      p.press();
      expect(p.won()).toBe(true);
      expect(p.q.prize).toBe(TREASURES[2]);
      p.hero = { ...p.q.plot.spots[0] };
      p.press();
      expect(p.q.prize).toBe(TREASURES[2]);
      expect(p.wins()).toBe(1);
    }
  });
});
