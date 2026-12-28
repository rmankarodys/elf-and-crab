import { describe, expect, it } from 'vitest';
import { landAt, makeHills, riverAt, setHills } from './hills';
import { generateLevel } from './levelgen';
import { hammerSpot, inRiver, pastBank, RIVER_WIDTH, VIEW, WADE, wading } from './river';
import { ROOMS } from './rooms';

const wood = ROOMS.find((r) => r.feature === 'woodland')!;

describe.each([1, 7, 42, 99, 2024])('the river, seed %i', (seed) => {
  const level = generateLevel(wood, seed);
  const { map: m, river } = level;
  const floor = Array.from(m.tiles, (t, i) => ({ t, c: i % m.cols, r: Math.floor(i / m.cols) })).filter((q) => q.t).map((q) => ({ ...q, ...m.centre(q.c, q.r) }));

  it('is the east edge all along, and can only be waded into a few steps', () => {
    const deepest = Math.max(...floor.map((p) => pastBank(river, p.x, p.z)));
    expect(deepest).toBeGreaterThan(2);
    expect(deepest).toBeLessThan(WADE);
    for (let z = level.start.z; z > -190; z -= 20) {
      const east = Math.max(...floor.filter((p) => Math.abs(p.z - z) < 2).map((p) => pastBank(river, p.x, p.z)));
      expect(east).toBeGreaterThan(-12);
    }
  });

  it('holds nothing: no pack, chest, tree or landmark', () => {
    for (const p of [...level.packs, ...level.chests, ...level.props, ...level.landmarks]) expect(pastBank(river, p.x, p.z)).toBeLessThan(-0.5);
  });

  it('takes in the brook, and has open views, one of them there', () => {
    const mouth = level.brook!.at(-1)!;
    expect(Math.abs(pastBank(river, mouth.x, mouth.z))).toBeLessThan(2.5);
    expect(river!.views.length).toBeGreaterThanOrEqual(3);
    expect(river!.views).toContain(mouth.z);
    for (const p of level.props) if (p.kind === 'tree' && pastBank(river, p.x, p.z) > -20) for (const v of river!.views) expect(Math.abs(p.z - v)).toBeGreaterThanOrEqual(VIEW);
  });

  it('has the king\'s hammer lying in the middle, out of reach and in plain sight', () => {
    const at = hammerSpot(river!)!;
    const off = pastBank(river, at.x, at.z);
    // (With what broke off it, it's some 7 m to either side.)
    expect(off - 7).toBeGreaterThan(WADE);
    expect(off + 7).toBeLessThan(RIVER_WIDTH);
    expect(river!.views).toContain(at.z);
  });

  it('lies below its banks and above its bed', () => {
    setHills(makeHills(level, wood.layout));
    for (const b of river!.bank.filter((p) => Math.abs(p.z) < 220)) {
      expect(landAt(b.x - 5, b.z)).toBeGreaterThan(riverAt());
      expect(landAt(b.x + 4, b.z)).toBeLessThan(riverAt() - 0.25);
      expect(landAt(b.x + RIVER_WIDTH + 6, b.z)).toBeGreaterThan(riverAt());
    }
    setHills(null);
  });
});

it('knows how deep in someone is', () => {
  const river = { bank: [{ x: 0, z: 0 }, { x: 0, z: 2 }], views: [] };
  expect([-1, 0, WADE / 2, WADE, 9].map((x) => wading(river, x, 1))).toEqual([0, 0, 0.5, 1, 1]);
  expect(inRiver(river, RIVER_WIDTH + 1, 1)).toBe(false);
  expect(wading(undefined, 5, 1)).toBe(0);
});
