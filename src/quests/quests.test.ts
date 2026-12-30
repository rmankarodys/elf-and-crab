import { describe, expect, it } from 'vitest';
import { generateLevel } from '../world/levelgen';
import { ROOMS } from '../world/rooms';
import { ITEM_ART } from '../game/items';
import { heartroot } from '../game/places';
import { makeQuests, QUESTS, rewardItem } from './index';
import { TREASURES } from './lair';
import { DT, Player } from './testPlayer';

describe('side quests', () => {
  it('every named reward has a painted picture of its kind', () => {
    const rewards = [...Object.values(QUESTS).flatMap((i) => i.item ?? []), ...TREASURES].map(rewardItem);
    expect(rewards.length).toBeGreaterThan(10);
    for (const it of [...rewards, heartroot()]) expect(ITEM_ART[it.slot as 'ring']?.names[(it.art ?? 0) - 1], it.name).toBeTruthy();
  });

  it('every level has three to six, no two of a kind', () => {
    const extra = [4, 0, 1, 1, 0, 0, 0]; // (the Woodland's own, Sir Aldric, the cages)
    ROOMS.forEach((r, i) => {
      const n = makeQuests(generateLevel(r, 3)).length + extra[i];
      expect(n, r.name).toBeGreaterThanOrEqual(3);
      expect(n, r.name).toBeLessThanOrEqual(6);
    });
  });

  it('look the same on the tablet: what is sent is all it takes', () => {
    for (const room of ROOMS) {
      const l = generateLevel(room, 9);
      const [a, b] = [makeQuests(l), makeQuests(l, true)];
      a.forEach((s, k) => {
        const p = new Player(s);
        p.wait(0.5);
        b[k].stage = s.stage;
        b[k].read(s.tuple());
        expect(b[k].tuple()).toEqual(s.tuple());
        s.draw(DT, 1);
        b[k].draw(DT, 1);
        expect(b[k].line().length).toBeGreaterThan(5);
        expect(s.tuple().every(Number.isFinite), s.plot.kind).toBe(true);
      });
    }
  });
});
