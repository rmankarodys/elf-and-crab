import { describe, expect, it } from 'vitest';
import { AutoQuality } from './quality';

function fakeRenderer() {
  let ratio = 2;
  return { getPixelRatio: () => ratio, setPixelRatio: (r: number) => (ratio = r), shadowMap: { enabled: true } };
}

describe('automatic quality', () => {
  it('leaves a fast device alone', () => {
    const r = fakeRenderer();
    const q = new AutoQuality(r as never);
    for (let i = 0; i < 60 * 20; i++) q.frame(1 / 60);
    expect(r.getPixelRatio()).toBe(2);
    expect(r.shadowMap.enabled).toBe(true);
  });

  it('lowers resolution, then turns shadows off, on a slow one', () => {
    const r = fakeRenderer();
    const q = new AutoQuality(r as never);
    for (let i = 0; i < 25 * 10; i++) q.frame(1 / 25);
    expect(r.getPixelRatio()).toBeLessThan(2);
    for (let i = 0; i < 25 * 30; i++) q.frame(1 / 25);
    expect(r.getPixelRatio()).toBe(1);
    expect(r.shadowMap.enabled).toBe(false);
  });

  it('only softens the picture where it’s nearly smooth, and keeps the shadows', () => {
    const r = fakeRenderer();
    const q = new AutoQuality(r as never);
    for (let i = 0; i < 48 * 60; i++) q.frame(1 / 48);
    expect(r.getPixelRatio()).toBe(1);
    expect(r.shadowMap.enabled).toBe(true);
  });

  it('stops as soon as it’s smooth again', () => {
    const r = fakeRenderer();
    const q = new AutoQuality(r as never);
    for (let i = 0; i < 60 * 60; i++) q.frame(r.getPixelRatio() > 1.7 ? 1 / 45 : 1 / 60);
    expect(r.getPixelRatio()).toBeCloseTo(1.6);
  });

  describe('on a tablet', () => {
    const box = (o: Record<string, string> = {}) => ({ o, getItem: (k: string) => o[k] ?? null, setItem: (k: string, v: string) => void (o[k] = v) });
    const run = (q: AutoQuality, fps: number, seconds: number) => {
      for (let i = 0; i < fps * seconds; i++) q.frame(1 / fps);
    };

    it('goes to a steady 30 before the shadows go, and starts there the next time', () => {
      const [r, s] = [fakeRenderer(), box()];
      const q = new AutoQuality(r as never, 50, true, s);
      run(q, 40, 60);
      expect(r.getPixelRatio()).toBe(1);
      expect(q.state).toContain('steady 30');
      expect(r.shadowMap.enabled).toBe(true);
      const again = fakeRenderer();
      expect(new AutoQuality(again as never, 50, true, s).state).toBe(q.state);
      expect(again.getPixelRatio()).toBe(1);
    });

    it('leaves out every other frame of 60 for it, and none before', () => {
      const s = box();
      const q = new AutoQuality(fakeRenderer() as never, 50, true, s);
      const drawn = () => Array.from({ length: 60 }, (_, i) => q.skips(i * 16.67)).filter((x) => !x).length;
      expect(drawn()).toBe(60);
      run(q, 40, 60);
      expect(drawn()).toBe(30);
    });

    it('tries one step better after a week', () => {
      const s = box({ 'elf-and-crab:quality': JSON.stringify({ steps: 1, at: Date.now() - 8 * 24 * 3600 * 1000 }) });
      const r = fakeRenderer();
      new AutoQuality(r as never, 50, true, s);
      expect(r.getPixelRatio()).toBe(2);
    });
  });
});
