import { afterEach, describe, expect, it } from 'vitest';
import { hillAt, landAt, makeHills, RAMP, setHills, standAt, STEEPEST } from './hills';
import { generateLevel } from './levelgen';
import { ROOMS } from './rooms';
import { TILE } from '../game/walkmap';

afterEach(() => setHills(null));

describe('hills', () => {
  for (const room of ROOMS)
    it(`${room.name}: rises and falls, never too steep, level at the start and the door`, () => {
      for (const seed of [3, 71]) {
        const level = generateLevel(room, seed);
        const h = makeHills(level, room.layout)!;
        expect(makeHills(level, room.layout)!.at).toEqual(h.at); // (the tablet's is the same)
        let [lo, hi, steep] = [Infinity, -Infinity, 0];
        for (let r = 0; r < h.rows; r++)
          for (let c = 0; c < h.cols; c++) {
            const y = h.at[r * h.cols + c];
            expect(Number.isFinite(y)).toBe(true);
            if (level.map.isFloor(c, r)) [lo, hi] = [Math.min(lo, y), Math.max(hi, y)];
            if (c) steep = Math.max(steep, Math.abs(y - h.at[r * h.cols + c - 1]) / TILE);
            if (r) steep = Math.max(steep, Math.abs(y - h.at[(r - 1) * h.cols + c]) / TILE);
          }
        // (The crypt is built level: only its stairs lead up and down.)
        if (room.layout === 'crypt') expect(steep).toBe(0);
        else expect(hi - lo, 'how much it rises').toBeGreaterThan(1.5);
        expect(steep).toBeLessThan(STEEPEST + 0.06);
        // (Steeper, and the shader would take a ramp for a ledge: feet wouldn't follow it.)
        for (const s of level.storey?.stairs ?? []) expect(level.storey!.high / (s.up.x ? s.x1 - s.x0 : s.z1 - s.z0)).toBeLessThan(RAMP);
        setHills(h);
        for (const p of [level.start, ...(level.exit ? [level.exit] : [])]) expect(Math.abs(landAt(p.x + 3, p.z) - landAt(p.x - 3, p.z))).toBeLessThan(1);
        standAt(level.start.x, level.start.z);
        expect(hillAt(level.start.x, level.start.z)).toBeCloseTo(0);
      }
    });
});
