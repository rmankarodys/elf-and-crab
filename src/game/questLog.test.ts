import { describe, expect, it } from 'vitest';
import { arrowTurn, plainTask, trackedQuest, type QuestEntry } from './questLog';

const quest = (id: string, x: number, state: QuestEntry['state'] = 'active'): QuestEntry => ({ id, icon: '🎵', name: id, task: '', state, reward: [], at: { x, z: 0 } });
const hero = { x: 0, z: 0 };

describe('the quest log', () => {
  it('points to the nearest quest under way, or to the one picked until it is over', () => {
    const list = [quest('far', 90), quest('near', 10), quest('nearer', 5, 'done'), quest('unknown', 2, 'hidden')];
    expect(trackedQuest(list, null, hero)?.id).toBe('near');
    expect(trackedQuest(list, 'far', hero)?.id).toBe('far');
    expect(trackedQuest(list, 'nearer', hero)?.id).toBe('near');
    expect(trackedQuest([quest('a', 1, 'done')], null, hero)).toBeNull();
  });

  it('turns the arrow the way the hero has to turn', () => {
    const north = { x: 0, z: -1 }; // (looking up the map, east is on the right)
    expect(arrowTurn(hero, north, { x: 0, z: -10 })).toBeCloseTo(0);
    expect(arrowTurn(hero, north, { x: 10, z: 0 })).toBeCloseTo(90);
    expect(arrowTurn(hero, north, { x: -10, z: 0 })).toBeCloseTo(-90);
  });

  it('drops the picture a line starts with, and nothing else', () => {
    expect(plainTask('🕯️ Light the lamps 2/4')).toBe('Light the lamps 2/4');
    expect(plainTask('“Race me!”')).toBe('“Race me!”');
    expect(plainTask('⚔️ You took it')).toBe('You took it');
  });
});
