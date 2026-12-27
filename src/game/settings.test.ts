import { beforeEach, describe, expect, it } from 'vitest';
import { loudness, onSettings, readSettings, setChannel, settings, silent, toggleSilence } from './settings';

beforeEach(() => {
  setChannel('music', { on: true, volume: 100 });
  setChannel('sound', { on: true, volume: 100 });
});

describe('settings', () => {
  it('starts with everything on and at full volume, also from junk', () => {
    const first = { music: { on: true, volume: 100 }, sound: { on: true, volume: 100 } };
    for (const kept of [null, '', '{', '7', 'null', '{"music":3}', '{"sound":{"volume":"loud"}}']) expect(readSettings(kept)).toEqual(first);
  });

  it('reads back what was kept, within its limits', () => {
    expect(readSettings('{"music":{"on":false,"volume":30},"sound":{"on":true,"volume":900}}')).toEqual({ music: { on: false, volume: 30 }, sound: { on: true, volume: 100 } });
  });

  it('turns music and sound off and down apart from each other', () => {
    setChannel('music', { on: false });
    setChannel('sound', { volume: 50 });
    expect([loudness('music'), loudness('sound')]).toEqual([0, 0.25]);
    setChannel('music', { on: true });
    expect(loudness('music')).toBe(1);
  });

  it('silences everything at once, and brings back only what was on', () => {
    setChannel('music', { on: false, volume: 40 });
    toggleSilence();
    expect(silent()).toBe(true);
    toggleSilence();
    expect(settings()).toEqual({ music: { on: false, volume: 40 }, sound: { on: true, volume: 100 } });
  });

  it('can be heard again after both sliders were pulled to nothing', () => {
    setChannel('music', { volume: 0 });
    setChannel('sound', { volume: 0 });
    toggleSilence();
    expect(silent()).toBe(false);
  });

  it('tells whoever listens', () => {
    let calls = 0;
    onSettings(() => calls++);
    setChannel('sound', { volume: 10 });
    expect(calls).toBe(2);
  });
});
