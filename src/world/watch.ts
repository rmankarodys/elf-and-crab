import { placeCampQuest } from '../game/quests';
import type { Level, LevelTheme } from './levelgen';
import { raised } from './storey';

/** The orcs' watchtower that can be climbed: how high its deck is, the foot of its ladder from its middle (to the south), and the eyes of whoever looks out. */
export const WATCH = { high: 6.72, foot: 2.44, eye: 6.72 + 1.8, lean: 0.95, half: 1.9 };

/** Where it stands: on open ground near the middle of the greatest yard, away from everything else there (null: no room). */
export function watchSpot(level: Level, theme: LevelTheme): { x: number; z: number } | null {
  const yard = level.halls.filter((h) => h.kind === 'normal').sort((a, b) => b.r - a.r)[0];
  if (!yard) return null;
  const camp = placeCampQuest(level, theme, level.seed);
  const near: [readonly { x: number; z: number }[], number][] = [
    [level.packs, 6], [level.chests, 5], [level.landmarks, 9], [camp?.cages ?? [], 10], [camp?.horns ?? [], 5],
    [(level.quests ?? []).flatMap((q) => [q, ...q.spots]), 7], [(level.annexes ?? []).flatMap((a) => a.doors.map((d) => d.out)), 9],
  ];
  const free = (x: number, z: number) =>
    level.map.clear(x, z, 4.5) &&
    [-3.5, 0, 3.5].every((dx) => [-3.5, 0, 3.5, 6].every((dz) => raised(level.storey, x + dx, z + dz) === 0)) &&
    level.props.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + 3.4) &&
    near.every(([list, r]) => list.every((p) => Math.hypot(p.x - x, p.z - z) > r));
  let best: { x: number; z: number } | null = null;
  let least = Infinity;
  for (let dx = -yard.r + 5; dx <= yard.r - 5; dx += 1.5) for (let dz = -yard.r + 5; dz <= yard.r - 5; dz += 1.5) {
    const d = Math.hypot(dx, dz);
    if (d < least && free(yard.x + dx, yard.z + dz)) [least, best] = [d, { x: yard.x + dx, z: yard.z + dz }];
  }
  return best;
}
