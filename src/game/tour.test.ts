import { expect, it } from 'vitest';
import { generateLevel } from '../world/levelgen';
import { ROOMS } from '../world/rooms';
import { raised } from '../world/storey';
import { tourStops } from './tour';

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
