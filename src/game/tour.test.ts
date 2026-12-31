import { expect, it } from 'vitest';
import { generateLevel } from '../world/levelgen';
import { ROOMS } from '../world/rooms';
import { raised } from '../world/storey';
import { tourChests, tourStops, withTrials } from './tour';

it.each(ROOMS.map((r) => [r.name, r] as const))('the test run stands on solid ground everywhere in %s', (_, room) => {
  const level = generateLevel(room, 1);
  const stops = tourStops(level);
  expect(stops.length).toBeGreaterThan(1);
  for (const s of stops) {
    if (!s.outpost) expect(level.map.floorAt(s.x, s.z), s.name).toBe(true);
    if (s.name.endsWith('on top')) expect(raised(level.storey, s.x, s.z), s.name).toBeGreaterThan(2.9);
    if (s.name.endsWith('from below')) expect(raised(level.storey, s.x, s.z), s.name).toBeLessThan(0.5);
  }
  expect(stops.some((s) => s.name.startsWith('High ground'))).toBe(!!level.storey);
});

it.each(ROOMS.map((r, i) => [r.name, i] as const))('the test run shows every kind of chest by the start of %s', (_, room) => {
  for (const seed of [1, 5]) {
    const level = generateLevel(ROOMS[room], seed);
    const chests = tourChests(level, room, []);
    expect(new Set(chests.map((c) => `${c.feature} ${c.wild}`)).size).toBe(12);
    if (ROOMS[room].hasExit) expect(chests.slice(0, 2).every((c) => c.feature === ROOMS[room].feature)).toBe(true);
    for (const c of chests) expect(level.map.clear(c.x, c.z, 1)).toBe(true);
  }
});

it.each(ROOMS.map((r) => [r.name, r] as const))('the test run shows by the start of %s what hangs there and answers a blow, and nothing that isn’t at home there', (_, room) => {
  for (const seed of [1, 5]) {
    const level = generateLevel(room, seed);
    const own = level.hangings?.length ?? 0;
    const trial = withTrials(level);
    const extra = trial.hangings!.slice(own);
    expect(trial.hangings!.slice(0, own)).toEqual(level.hangings ?? []);
    expect(extra.map((h) => h.kind)).toEqual(['lamp', 'stones', 'bell'].filter((k) => level.hangings?.some((h) => h.kind === k && !h.tree)));
    const props = trial.props.slice(level.props.length);
    const kinds = ['boiler', 'brazier', 'campfire', 'candles', 'crystal', 'rack', 'sarcophagus', 'stalagmite', 'tent'];
    expect(props.map((p) => p.kind).sort()).toEqual(kinds.filter((k) => level.props.some((p) => p.kind === k)));
    if (props.some((p) => p.kind === 'sarcophagus')) expect(trial.props[trial.ambushes[trial.ambushes.length - 1]].kind).toBe('sarcophagus');
    expect(tourChests(trial, ROOMS.indexOf(room), trial.props.map((p) => ({ x: p.x, z: p.z, radius: p.r }))).length).toBe(12);
    for (const t of [...extra, ...props]) {
      expect(level.map.clear(t.x, t.z, 1.5)).toBe(true);
      expect(Math.hypot(t.x - level.start.x, t.z - level.start.z)).toBeLessThan(45);
    }
    expect(level.hangings?.length ?? 0).toBe(own);
  }
});
