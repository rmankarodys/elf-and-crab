import type { AnnexKind } from '../world/annexes';
import type { Level } from '../world/levelgen';
import type { CageState, CampStatus, FoxState, KnightState } from './quests';
import type { Difficulty } from './difficulty';
import type { FamiliarStats } from './teamplay';
import type { InvState } from './inventory';
import type { BagEntry } from './items';
import type { HeroClass } from './heroes';
import type { SpellKey } from './spells';
import type { PickupKind } from './pickups';
import { profileKey } from './profiles';

/**
 * A run as it's kept in the browser, per profile: made by the game itself at the start of every level and at the
 * door of every building, going in and coming out. The last three are kept. A level is built again from its seed,
 * so only what has changed in it is written down (parts/saving.ts does both).
 */
export interface Save {
  /** The shape of all this: one of another shape is no use. */
  v: number;
  /** When it was made (ms). */
  at: number;
  /** The start of a level, the door of a place, on the way in or out, or somewhere on the road. */
  where: 'start' | 'in' | 'out' | 'road';
  place: AnnexKind | null;
  hero: HeroClass;
  difficulty: Difficulty;
  room: number;
  seed: number;
  /** The level as it was built (`levelMark`): after an update of the game a seed can give another one. */
  mark: string;
  score: number;
  playTime: number;
  run: RunState;
  world: WorldState;
}

/** The hero, and all that's his. */
export interface RunState {
  health: number;
  mana: number;
  hardy: number;
  /** Experience and skills (`Leveling.encode`), and the skill raised last. */
  skills: number[];
  last: string | null;
  spells: { levels: [SpellKey, number][]; active: SpellKey[]; awake: SpellKey[]; asleep: SpellKey[] };
  books: { book: 1 | 2 | 3; fresh: boolean }[];
  offer: SpellKey[] | null;
  inv: Omit<InvState, 'back' | 'v'>;
  /** The merchant told about the captives. */
  hooked: boolean;
  /** Who was helped (deeds.ts). (Older saves don't say.) */
  deeds?: string[];
  /** The familiar's cards, its power, and what it did. */
  cards: [string, number][];
  meter: number;
  famStats: FamiliarStats;
  runStats: FamiliarStats;
}

/** What has changed in the level since it was built. */
export interface WorldState {
  x: number;
  z: number;
  /** Who's gone, of those there at first (their places in the list). */
  dead: number[];
  chests: number;
  ambushed: number[];
  logs: number;
  landmarks: string[];
  /** The Orc Fort's secret passage is found. */
  passage: boolean;
  /** The map: how many tiles in a row are unseen, floor, wall, unseen… */
  seen: number[];
  /** The same, of what's only been seen from a tower. */
  far?: number[];
  loot: { type: PickupKind; x: number; z: number; amount: number; what?: BagEntry }[];
  /** Side quests won: which, and how they stand. (Those not finished start over.) */
  quests: { kind: string; t: number[] }[];
  fleet: number;
  places: { kind: AnnexKind; state: number; prize: boolean; view: boolean; running: boolean; eggs: boolean[] }[];
  fox: FoxState | null;
  camp: { status: CampStatus; cages: CageState[]; direct: number; late: number } | null;
  knight: { state: KnightState; runes: number; untold: boolean } | null;
  /** The orcs' watchtower has been climbed. (Older saves don't say.) */
  watched?: boolean;
}

export const SAVE_SHAPE = 1;
/** How many are kept. */
export const SAVES = 3;
type Store = Pick<Storage, 'getItem' | 'setItem'>;

function store(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

const sound = (s: Partial<Save> | null): s is Save =>
  !!s && s.v === SAVE_SHAPE && Number.isFinite(s.at) && Number.isInteger(s.room) && s.room! >= 0 && Number.isInteger(s.seed) && typeof s.hero === 'string' && !!s.run?.inv?.gear && Array.isArray(s.run.skills) && Array.isArray(s.world?.dead);

/** The last saves of whoever is playing, the newest first. */
export function loadSaves(s: Store | null = store()): Save[] {
  try {
    const v = JSON.parse(s?.getItem(profileKey('saves')) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter(sound).slice(0, SAVES) : [];
  } catch {
    return [];
  }
}

/** Keeps `save` as the newest; the oldest goes when there are more than three. False: the browser won't keep it. */
export function keepSave(save: Save, s: Store | null = store()): boolean {
  if (!s) return false;
  // (One on the road takes the place of the last one, so they don't push out the others.)
  const old = loadSaves(s);
  if (save.where === 'road' && old[0]?.where === 'road' && old[0].seed === save.seed) old.shift();
  const all = [save, ...old].slice(0, SAVES);
  // (No room left in the browser: rather fewer than none.)
  for (let n = all.length; n > 0; n--) {
    try {
      s.setItem(profileKey('saves'), JSON.stringify(all.slice(0, n)));
      return true;
    } catch {
      // one less, then
    }
  }
  return false;
}

/** What a level is known by: who and what stands where in it, before anybody touched it. */
export function levelMark(l: Level): string {
  let h = 0x811c9dc5;
  const add = (n: number) => (h = Math.imul(h ^ (Math.round(n * 10) | 0), 0x01000193) >>> 0);
  add(l.map.cols);
  add(l.map.rows);
  for (const list of [l.packs, l.chests, l.landmarks, l.props, l.logs ?? [], l.quests ?? [], ...(l.annexes ?? []).flatMap((a) => [a.doors.map((d) => d.outTo), a.packs])]) {
    add(list.length);
    for (const p of list) (add(p.x), add(p.z));
  }
  for (const p of [...l.packs, ...(l.annexes ?? []).flatMap((a) => a.packs)]) for (const c of p.kinds.join()) add(c.charCodeAt(0));
  return h.toString(36);
}

/** A list of small numbers as runs: how many 0s, 1s, 2s, 0s… one after the other. */
export function pack(list: Uint8Array): number[] {
  const out: number[] = [];
  for (let i = 0, k = 0; i < list.length; k = (k + 1) % 3) {
    let n = 0;
    while (i < list.length && list[i] === k) (n++, i++);
    out.push(n);
  }
  return out;
}

export function unpack(runs: readonly number[], long: number): Uint8Array {
  const out = new Uint8Array(long);
  let i = 0;
  runs.forEach((n, k) => {
    out.fill(k % 3, i, i + n);
    i += n;
  });
  return out;
}

/** "Today, 14:05", "Yesterday, 9:30", "3 Dec, 18:00". */
export function whenWords(at: number, now = Date.now()): string {
  const [d, n] = [new Date(at), new Date(now)];
  const day = (t: Date) => new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();
  const ago = Math.round((day(n) - day(d)) / 86_400_000);
  const time = `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  return `${ago === 0 ? 'Today' : ago === 1 ? 'Yesterday' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${time}`;
}
