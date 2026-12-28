import { describe, expect, it } from 'vitest';
import { downLadder, LADDER, onLadder, onRope, OVER, overAt, overIt, upLadder, VAULT, vaultAt, vaultIt, WALL, wallAt, wallIt, type Hold, type Spot } from './climb';

/** What each hand and foot does as he goes from 0 to `to`: how long each keeps hold, and how high above his feet they get. */
function follow(to: number, at: (u: number) => Hold, path: (u: number) => { up: number; ahead: number }) {
  const world = (u: number) => {
    const [h, p] = [at(u), path(u)];
    return [...h.feet, ...(h.hands ?? [])].map(([x, y, z]: Spot) => [x, y + p.up, z + p.ahead]);
  };
  const N = 2000;
  let was = world(0);
  let [least, jump] = [9, 0];
  for (let i = 1; i <= N; i++) {
    const now = world((i / N) * to);
    const moved = now.map((s, j) => Math.hypot(s[0] - was[j][0], s[1] - was[j][1], s[2] - was[j][2]));
    least = Math.min(least, moved.filter((m) => m < 1e-6).length);
    jump = Math.max(jump, ...moved);
    was = now;
  }
  return { least, jump };
}

describe('climbing', () => {
  it('always has a hand and a foot on the ladder, and moves none of them with a jolt', () => {
    const { least, jump } = follow(4, (u) => onLadder(u), (u) => ({ up: u, ahead: 0 }));
    expect(least).toBeGreaterThanOrEqual(2);
    expect(jump).toBeLessThan(0.03);
  });

  it('takes hold of rungs, not of the air between them', () => {
    for (let up = 0; up < 3; up += 0.01) {
      const h = onLadder(up);
      for (const [, y, z] of [...h.hands!, ...h.feet]) if (z === LADDER.out) expect(Math.abs(((y + up) / LADDER.rung) - Math.round((y + up) / LADDER.rung))).toBeLessThan(1e-6);
    }
  });

  it('holds the rails at the top, never above their ends', () => {
    const high = 12 * LADDER.rung;
    for (let up = 0; up <= high; up += 0.02) for (const [, y] of onLadder(up, high).hands!) expect(y + up).toBeLessThan(high + LADDER.rails);
    expect(onLadder(high, high).flat).toEqual([0, 0]);
  });

  it('keeps a hand on the rope, up and down', () => {
    expect(follow(5, (u) => onRope(u), (u) => ({ up: u, ahead: 0 })).least).toBeGreaterThanOrEqual(1);
    expect(follow(-9, (u) => onRope(u), (u) => ({ up: u, ahead: 0 })).least).toBeGreaterThanOrEqual(1);
  });

  it('goes up a ladder and steps off it, and comes down the same way', () => {
    const { time } = upLadder(3, 0);
    expect(upLadder(3, 0)).toMatchObject({ up: 0, ahead: 0, hold: 0 });
    expect(upLadder(3, time)).toMatchObject({ up: 3, hold: 0 });
    expect(upLadder(3, time).ahead).toBeGreaterThan(LADDER.out);
    expect(downLadder(3, time)).toMatchObject({ up: 0, ahead: 0, hold: 0 });
  });

  it('steps over things with a foot down all the time, one of them on top', () => {
    for (const high of [0.3, 0.5, OVER.high]) {
      const { least, jump } = follow(1, (k) => overIt(k, high), (k) => overAt(k, high));
      expect(least).toBeGreaterThanOrEqual(1);
      expect(jump).toBeLessThan(0.03);
      const mid = overAt(0.5, high);
      expect(overIt(0.5, high).feet[1][1] + mid.up).toBeCloseTo(high);
      expect(overAt(0, high).up + overAt(1, high).up).toBeCloseTo(0);
    }
  });

  it('vaults a table with the hand down and both feet clear of it', () => {
    for (const high of VAULT.high) {
      expect(follow(1, (k) => vaultIt(k, high), (k) => vaultAt(k, high)).jump).toBeLessThan(0.03);
      for (let k = 0; k <= 1; k += 0.005) {
        const [h, at] = [vaultIt(k, high), vaultAt(k, high)];
        for (const [, y, z] of h.feet) if (Math.abs(z + at.ahead) < VAULT.deep / 2) expect(y + at.up).toBeGreaterThan(high);
        if (h.vault!.down > 0) expect(h.vault!.palm[1] + at.up).toBeCloseTo(high);
      }
      expect(vaultIt(0.45, high).vault!.down).toBe(1);
      for (const k of [0, 1]) expect(vaultAt(k, high).up).toBeCloseTo(0);
    }
  });

  it('climbs a wall: hands on its edge, no foot through it, and up on top at the end', () => {
    for (const high of WALL.high) {
      expect(follow(1, (k) => wallIt(k, high), (k) => wallAt(k, high)).jump).toBeLessThan(0.05);
      for (let k = 0; k <= 1; k += 0.005) {
        const [h, at] = [wallIt(k, high), wallAt(k, high)];
        for (const [, y, z] of h.feet) if (z + at.ahead > 0) expect(y + at.up).toBeGreaterThanOrEqual(high - 1e-6);
        for (const [, y] of h.wall!.palms) expect(y + at.up).toBeCloseTo(high);
        if (k > 0.25 && k < 0.75) expect(h.wall!.down).toEqual([1, 1]);
      }
      expect(wallAt(0, high)).toEqual({ ahead: -WALL.from, up: 0 });
      expect(wallAt(1, high).ahead).toBeCloseTo(WALL.to);
      expect(wallAt(1, high).up).toBeCloseTo(high);
    }
  });
});
