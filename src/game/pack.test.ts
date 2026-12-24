import { describe, expect, it } from 'vitest';
import { HUNT, Pack, type Prey } from './pack';
import { SKILL_VALUES } from './skills';

const hero = { x: 0, z: 0 };
const open = () => true;
const foe = (x: number, z: number, bossName: string | null = null): Prey => ({ x, z, radius: 0.6, bossName });
const run = (pack: Pack, foes: Prey[], seconds: number) => {
  const blows: { kind: string; foe: Prey }[] = [];
  for (let i = 0; i < seconds * 60; i++)
    for (const b of pack.update(1 / 60, { hero, foes, obstacles: [], time: i / 60, clear: open, way: () => null }, () => {}, () => {})) blows.push({ kind: b.by.kind, foe: b.foe });
  return blows;
};

describe('the Beast Master’s animals', () => {
  it('one more wolf, and a healthier pack, with every level', () => {
    const pack = new Pack();
    [1, 2, 3, 4].forEach((rank) => {
      pack.setWolves(rank, hero);
      expect(pack.wolves.map((w) => w.health)).toEqual(Array(rank).fill(SKILL_VALUES.wolfpack.health[rank - 1]));
    });
    pack.setWolves(0, hero);
    expect(pack.wolves).toHaveLength(0);
  });

  it('wolves bite a little over once a second, each its own monster when there are several', () => {
    const pack = new Pack();
    pack.setWolves(2, hero);
    const foes = [foe(4, 0), foe(-4, 0)];
    const blows = run(pack, foes, 10);
    expect(blows.length).toBeGreaterThan(17);
    expect(blows.length).toBeLessThan(24);
    for (const f of foes) expect(blows.filter((b) => b.foe === f).length).toBeGreaterThan(7);
  });

  it('leaves monsters far from the hero alone', () => {
    const pack = new Pack();
    pack.setWolves(1, hero);
    expect(run(pack, [foe(HUNT + 3, 0)], 3)).toHaveLength(0);
  });

  it('Wild Roar: faster, and health back', () => {
    const pack = new Pack();
    pack.setWolves(1, hero);
    const wolf = pack.wolves[0];
    pack.hurt(wolf, 30);
    pack.roar(3);
    expect(wolf.health).toBe(30);
    expect(pack.haste).toBe(0.5);
    run(pack, [foe(2, 1)], SKILL_VALUES.wildroar.seconds + 0.1);
    expect(pack.haste).toBe(0);
  });

  it('a fallen wolf is back, well again, after 15 s', () => {
    const pack = new Pack();
    pack.setWolves(1, hero);
    expect(pack.hurt(pack.wolves[0], 100)).toBe(true);
    run(pack, [], 14);
    expect(pack.standing).toHaveLength(0);
    run(pack, [], 1.2);
    expect(pack.standing[0].health).toBe(40);
  });

  it('monsters near the bear go for it; bosses do not; a bitten one turns on the wolf for a moment', () => {
    const pack = new Pack();
    pack.setWolves(1, hero);
    const [near, far, boss] = [foe(3, 0), foe(30, 0), foe(3, 1, 'The Boss')];
    expect(pack.lure(near, open)).toBeNull();
    run(pack, [near], 1.5);
    expect(pack.lure(near, open)).toBe(pack.wolves[0]);
    pack.summonBear(0, { x: 1, z: 0 });
    expect(pack.lure(near, open)).toBe(pack.bear);
    expect(pack.lure(near, () => false)).toBeNull();
    expect(pack.lure(far, open)).toBeNull();
    expect(pack.lure(boss, open)).toBeNull();
  });

  it('the bear stays 20 s, or until it falls', () => {
    const pack = new Pack();
    pack.summonBear(0, hero);
    run(pack, [], 19.5);
    expect(pack.bear).not.toBeNull();
    run(pack, [], 1);
    expect(pack.bear).toBeNull();
    pack.summonBear(3, hero);
    expect(pack.bear!.health).toBe(300);
    pack.hurt(pack.bear!, 400);
    run(pack, [], 1.2);
    expect(pack.bear).toBeNull();
  });
});
