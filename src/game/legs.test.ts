import { describe, expect, it } from 'vitest';
import { reach, stepAt, stepRate, stride, type LegShape } from './legs';

const HIND: LegShape = { hip: { y: 1, z: -0.5 }, knee: { y: 0.5, z: -0.6 }, foot: { y: 0, z: -0.45 } };
const FORE: LegShape = { hip: { y: 1, z: 0.5 }, knee: { y: 0.5, z: 0.55 }, foot: { y: 0, z: 0.45 } };
const turned = (y: number, z: number, a: number) => [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
/** Where the sole ends up. */
function sole(l: LegShape, hip: number, knee: number) {
  const [by, bz] = turned(l.foot.y - l.knee.y, l.foot.z - l.knee.z, knee);
  const [y, z] = turned(l.knee.y - l.hip.y + by, l.knee.z - l.hip.z + bz, hip);
  return { y: l.hip.y + y, z: l.hip.z + z };
}

describe('legs', () => {
  it('standing still they are as they were made', () => {
    for (const leg of [HIND, FORE]) {
      const t = reach(leg, leg.foot);
      expect(t.hip).toBeCloseTo(0);
      expect(t.knee).toBeCloseTo(0);
    }
  });

  it('the sole comes to where it is sent', () => {
    for (const leg of [HIND, FORE])
      for (const [dy, dz] of [[0, 0.2], [0.25, 0], [0.1, -0.25]]) {
        const to = { y: leg.foot.y + dy, z: leg.foot.z + dz };
        const t = reach(leg, to);
        const at = sole(leg, t.hip, t.knee);
        expect(at.y).toBeCloseTo(to.y);
        expect(at.z).toBeCloseTo(to.z);
      }
  });

  it('a foot on the ground stays where it is while the body goes on', () => {
    for (const speed of [1, 4, 8, 15]) {
      const duty = 0.4;
      const rate = stepRate(speed, duty, 0.5);
      const half = stride(speed, duty, rate);
      expect(half).toBeLessThanOrEqual(0.5001);
      const at = (s: number) => speed * s + stepAt((rate * s) / (2 * Math.PI), duty).ahead * half;
      const grounded = (duty * 2 * Math.PI) / rate;
      expect(at(grounded * 0.9)).toBeCloseTo(at(grounded * 0.1));
    }
  });
});
