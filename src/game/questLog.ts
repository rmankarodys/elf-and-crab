/** The hero's quest log: every quest of the level as the tracker, the log (J) and the map show it. */
export interface QuestEntry {
  id: string;
  icon: string;
  name: string;
  /** What to do now, or how it ended. */
  task: string;
  /** `hidden`: not come upon yet. */
  state: 'hidden' | 'active' | 'done' | 'missed';
  /** What it gives, a few words each. */
  reward: string[];
  /** Where to go for it. */
  at: { x: number; z: number } | null;
}

/** A tracker line without the picture it starts with. */
export const plainTask = (text: string): string => text.replace(/^[^\p{L}\p{N}“"]+/u, '');

/** Which quest the tracker points to: the one picked while it's under way, or else the nearest. */
export function trackedQuest(list: readonly QuestEntry[], picked: string | null, hero: { x: number; z: number }): QuestEntry | null {
  const open = list.filter((e) => e.state === 'active');
  const far = (e: QuestEntry) => (e.at ? Math.hypot(e.at.x - hero.x, e.at.z - hero.z) : Infinity);
  return open.find((e) => e.id === picked) ?? open.sort((a, b) => far(a) - far(b))[0] ?? null;
}

/** How far to turn an arrow that points up (degrees, clockwise) so it shows the way from `hero`, looking along `look`, to `at`. */
export function arrowTurn(hero: { x: number; z: number }, look: { x: number; z: number }, at: { x: number; z: number }): number {
  const a = Math.atan2(look.x, look.z) - Math.atan2(at.x - hero.x, at.z - hero.z);
  return (Math.atan2(Math.sin(a), Math.cos(a)) * 180) / Math.PI;
}
