/**
 * What each kind of foe shrugs off: a share of the damage of one or two types, never more than
 * MAX_RESIST. Whatever isn't listed does full damage. Pure data, unit tested.
 */
import type { EnemyKind } from './enemies';
import { toughened } from './difficulty';
import { SCHOOLS, type DamageType, type School } from './spells';

/** A school of magic, or plain weapons. */
export type ResistKey = School | 'dark' | 'physical';
export type Resists = Partial<Record<ResistKey, number>>;
export const MAX_RESIST = 0.8;

const SCHOOL_OF: Record<Exclude<DamageType, 'pure'>, ResistKey> = { physical: 'physical', fire: 'fire', ice: 'water', electric: 'lightning', earth: 'earth', light: 'light', air: 'air' };

/** (Dark counts once there's dark magic.) */
export const RESISTS: Record<EnemyKind, Resists> = {
  // The Woodland: shells, scales and fur.
  beetle: { physical: 0.4 },
  snake: { earth: 0.3 },
  direwolf: { water: 0.4 },
  boar: { earth: 0.4 },
  beetlequeen: { earth: 0.4 },
  bear: { physical: 0.5, earth: 0.5 }, // (its crystals: gone once they're broken)
  // The elementals: nearly deaf to what they're made of.
  vine: { water: 0.5, earth: 0.5 },
  wind: { air: 0.8, lightning: 0.4 },
  water: { water: 0.8 },
  fire: { fire: 0.8 },
  treant: { water: 0.5, earth: 0.6 },
  golem: { earth: 0.8, physical: 0.3 },
  // The goblins' machines: used to the furnace; the flying one to the wind.
  brawler: { fire: 0.3 },
  rotor: { air: 0.5 },
  riveter: { fire: 0.3 },
  lobber: { fire: 0.5 },
  tinkerer: { physical: 0.3, fire: 0.6 },
  scrapboss: { physical: 0.3, fire: 0.6 },
  // The undead: cold already, and creatures of the dark.
  skeleton: { water: 0.4, dark: 0.5 },
  skelarcher: { water: 0.4, dark: 0.5 },
  ghost: { physical: 0.5, dark: 0.5 },
  zombie: { water: 0.3, dark: 0.5 },
  knight: { water: 0.4, dark: 0.5 },
  necromancer: { water: 0.4, dark: 0.8 },
  // The orcs: tough. The shaman's amulet is a thick disc of bone, which heat and lightning hardly pass through (orcs.ts).
  orcscout: { air: 0.2 },
  orcwarrior: { physical: 0.2, fire: 0.3 },
  orcarcher: { air: 0.2 },
  shaman: { fire: 0.4, lightning: 0.4 },
  shieldguard: { physical: 0.3, fire: 0.3 },
  chieftain: { physical: 0.3, fire: 0.4 },
  // The caves: damp and underground.
  spider: { earth: 0.3 },
  ooze: { physical: 0.4, water: 0.6 },
  sporecrawler: { earth: 0.4 },
  mushroom: { water: 0.4, earth: 0.4 },
  mold: { water: 0.5, earth: 0.5 },
  caveworm: { physical: 0.4, earth: 0.7 },
  // Fire and ash.
  inferno: { fire: 0.8, earth: 0.3 },
  ashking: { fire: 0.8, earth: 0.4 },
  // Things, not creatures.
  horntotem: {},
  runestone: {},
  mark: {},
};

/** The share of `type` damage a foe of this kind shrugs off. */
export function resist(kind: EnemyKind, type: DamageType): number {
  return type === 'pure' ? 0 : RESISTS[kind][SCHOOL_OF[type]] ?? 0;
}

/** "🔥 80% · ⛰️ 40%" (dark left out until there's dark magic), or nothing. */
export function resistText(kind: EnemyKind): string {
  return (Object.entries(RESISTS[kind]) as [ResistKey, number][])
    .filter(([k]) => k !== 'dark')
    .map(([k, v]) => `${k === 'physical' ? '⚔️' : SCHOOLS[k as School].icon} ${Math.round(toughened(v, k === 'physical') * 100)}%`)
    .join(' · ');
}
