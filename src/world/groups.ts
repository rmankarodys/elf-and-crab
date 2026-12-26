import type { EnemyKind } from '../game/enemies';

/** A natural group: who lives together (kind, fewest, most), and how common it is on its level. */
export interface PackGroup {
  weight: number;
  members: readonly (readonly [EnemyKind, number, number])[];
  /** Too much for somebody who has only just arrived: not near the start. */
  late?: boolean;
}

/** Every animal with its own kind. (How each group fights: game/habits.ts.) */
export const GROUPS = {
  woodland: [
    { weight: 8, members: [['beetle', 5, 7]] },
    { weight: 5, members: [['snake', 1, 2]] },
    { weight: 3, members: [['boar', 1, 2]] },
    { weight: 3, members: [['direwolf', 3, 4]], late: true },
    { weight: 2, members: [['treant', 1, 1], ['vine', 2, 3]], late: true },
  ],
  cave: [
    { weight: 6, members: [['spider', 4, 6]] },
    { weight: 4, members: [['ooze', 2, 3]] },
    { weight: 4, members: [['mushroom', 1, 1], ['sporecrawler', 2, 3]] },
    { weight: 2, members: [['mold', 1, 1], ['mushroom', 1, 1]], late: true },
  ],
  crypt: [
    { weight: 8, members: [['skeleton', 2, 3], ['skelarcher', 1, 2]] },
    { weight: 4, members: [['ghost', 2, 3]] },
    { weight: 3, members: [['zombie', 2, 2]], late: true },
    { weight: 2, members: [['knight', 1, 1], ['skeleton', 2, 3], ['skelarcher', 1, 1]], late: true },
  ],
  camp: [
    { weight: 4, members: [['orcscout', 3, 4]] },
    { weight: 5, members: [['orcwarrior', 2, 3], ['orcarcher', 1, 2]] },
    { weight: 3, members: [['shieldguard', 1, 1], ['shaman', 1, 1], ['orcwarrior', 1, 1], ['orcarcher', 1, 1]], late: true },
  ],
  workshop: [
    { weight: 6, members: [['brawler', 4, 5]] },
    { weight: 4, members: [['rotor', 2, 3]] },
    { weight: 5, members: [['riveter', 2, 3], ['lobber', 1, 1]] },
    { weight: 2, members: [['tinkerer', 1, 1], ['brawler', 2, 2], ['lobber', 1, 1]], late: true },
    { weight: 2, members: [['water', 2, 2]] },
  ],
  forge: [
    { weight: 5, members: [['fire', 2, 4]] },
    { weight: 4, members: [['wind', 3, 4]] },
    { weight: 3, members: [['golem', 1, 1], ['fire', 2, 2]], late: true },
    { weight: 3, members: [['fire', 2, 2], ['wind', 2, 2]] },
  ],
} satisfies Record<string, readonly PackGroup[]>;

/** How many there are in a group, on average. */
export const groupSize = (groups: readonly PackGroup[]): number =>
  groups.reduce((n, g) => n + g.weight * g.members.reduce((m, [, lo, hi]) => m + (lo + hi) / 2, 0), 0) / groups.reduce((n, g) => n + g.weight, 0);

/** The mix of kinds these groups come to: of a hundred foes, how many of each. */
export function mixOf(groups: readonly PackGroup[]): Partial<Record<EnemyKind, number>> {
  const count: Partial<Record<EnemyKind, number>> = {};
  for (const g of groups) for (const [k, lo, hi] of g.members) count[k] = (count[k] ?? 0) + (g.weight * (lo + hi)) / 2;
  const total = Object.values(count).reduce((a, b) => a + b, 0);
  return Object.fromEntries(Object.entries(count).map(([k, n]) => [k, Math.round((n / total) * 100)])) as Partial<Record<EnemyKind, number>>;
}
