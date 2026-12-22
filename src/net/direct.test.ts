import { describe, expect, it } from 'vitest';
import { Direct, isSignal } from './direct';
import { SnapshotBuffer, type Snapshot } from './snapshot';

describe('the direct connection', () => {
  it('knows its own signals from game messages', () => {
    expect(isSignal({ rtc: 'offer', sdp: 'x' })).toBe(true);
    expect(isSignal({ rtc: 'over' })).toBe(true);
    expect(isSignal({ rtc: 'offer' })).toBe(false);
    expect(isSignal({ type: 'steer', dx: 0, dz: 1 })).toBe(false);
    expect(isSignal(null)).toBe(false);
  });

  it('leaves everything to the server where it is not to be had', async () => {
    const sent: unknown[] = [];
    const d = new Direct((s) => sent.push(s));
    d.offer(); // (no WebRTC here)
    await d.signal({ rtc: 'offer', sdp: 'x' });
    expect(d.isOpen).toBe(false);
    expect(d.send({ a: 1 })).toBe(false);
    expect(sent).toEqual([]);
  });
});

describe('how far in the past the tablet looks', () => {
  const run = (late: (i: number) => number) => {
    const buf = new SnapshotBuffer(0.065, 0.25);
    for (let i = 0; i < 200; i++) buf.push({ t: i * 0.05, ev: [] } as unknown as Snapshot, 5 + i * 0.05 + late(i));
    return buf.delay;
  };
  it('is short on an even connection, longer on an uneven one, and never too long', () => {
    expect(run(() => 0)).toBeCloseTo(0.065);
    expect(run((i) => (i % 4 === 0 ? 0.08 : 0))).toBeGreaterThan(0.11);
    expect(run((i) => (i % 3 === 0 ? 2 : 0))).toBeLessThanOrEqual(0.25);
  });
});
