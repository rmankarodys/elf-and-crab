/**
 * Who's playing: names kept in this browser, each with its own hero, difficulty, levels reached and
 * best score and last saves (saves.ts). The first profile takes over whatever was saved before there were profiles.
 */
export interface Profile {
  id: number;
  name: string;
}

const KEY = 'elf-and-crab:profiles';
export const MAX_PROFILES = 6;
export const MAX_NAME = 14;
/** What's kept per profile (see `profileKey`). */
const OWN = ['hero', 'difficulty', 'progress', 'best', 'saves', 'learned', 'tale'];
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

interface Saved {
  active: number;
  list: Profile[];
}

function store(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** A name as it's kept: no odd spaces, not too long. */
export function cleanName(name: string): string {
  return [...name.replace(/\s+/g, ' ').trim()].slice(0, MAX_NAME).join('').trim();
}

function read(s: Store | null): Saved {
  try {
    const v = JSON.parse(s?.getItem(KEY) ?? 'null') as Partial<Saved> | null;
    const seen = new Set<number>();
    const list = (Array.isArray(v?.list) ? v!.list! : []).filter((p) => {
      const ok = Number.isInteger(p?.id) && p.id > 0 && typeof p.name === 'string' && !!cleanName(p.name) && !seen.has(p.id);
      if (ok) seen.add(p.id);
      return ok;
    });
    return { active: seen.has(v?.active as number) ? v!.active! : (list[0]?.id ?? 0), list: list.slice(0, MAX_PROFILES) };
  } catch {
    return { active: 0, list: [] };
  }
}

function write(v: Saved, s: Store | null): void {
  try {
    s?.setItem(KEY, JSON.stringify(v));
  } catch {
    // not saved: it lasts until the page is closed
  }
}

export function profiles(s: Store | null = store()): Profile[] {
  return read(s).list;
}

/** Who's playing now (null: nobody has given a name yet). */
export function activeProfile(s: Store | null = store()): Profile | null {
  const v = read(s);
  return v.list.find((p) => p.id === v.active) ?? null;
}

/** Where profile `id` keeps `what`. (The first one's things are where they were before profiles.) */
const keyOf = (id: number, what: string) => (id <= 1 ? `elf-and-crab:${what}` : `elf-and-crab:p${id}:${what}`);

/** Where whoever is playing keeps `what`. */
export function profileKey(what: string): string {
  return keyOf(activeProfile()?.id ?? 1, what);
}

/** Adds a profile and makes it the one playing. Null: no name, the name is taken, or there's no room. */
export function addProfile(name: string, s: Store | null = store()): Profile | null {
  const v = read(s);
  const clean = cleanName(name);
  if (!clean || v.list.length >= MAX_PROFILES || taken(v, clean)) return null;
  let id = 1;
  while (v.list.some((p) => p.id === id)) id++;
  const p = { id, name: clean };
  write({ active: id, list: [...v.list, p] }, s);
  return p;
}

const taken = (v: Saved, name: string, but = 0) => v.list.some((p) => p.id !== but && p.name.toLowerCase() === name.toLowerCase());

export function renameProfile(id: number, name: string, s: Store | null = store()): boolean {
  const v = read(s);
  const p = v.list.find((q) => q.id === id);
  const clean = cleanName(name);
  if (!p || !clean || taken(v, clean, id)) return false;
  p.name = clean;
  write(v, s);
  return true;
}

export function useProfile(id: number, s: Store | null = store()): void {
  const v = read(s);
  if (v.list.some((p) => p.id === id)) write({ ...v, active: id }, s);
}

/** Forgets a profile and everything it had. */
export function removeProfile(id: number, s: Store | null = store()): void {
  const v = read(s);
  if (!v.list.some((p) => p.id === id)) return;
  const list = v.list.filter((p) => p.id !== id);
  try {
    for (const what of OWN) s?.removeItem(keyOf(id, what));
  } catch {
    // storage is blocked: there was nothing kept
  }
  write({ active: v.active === id ? (list[0]?.id ?? 0) : v.active, list }, s);
}

/** What another profile has saved under `what` (for its card). */
export function savedBy(id: number, what: string, s: Store | null = store()): string | null {
  try {
    return s?.getItem(keyOf(id, what)) ?? null;
  } catch {
    return null;
  }
}
