import type { HeroClass } from './heroes';
import { profileKey } from './profiles';
import { loadProgress } from './progress';

/** The opening (docs/requirements/story.md): pictures with words, once for each new player. A blank line in the words starts a new paragraph. */
export interface TalePage {
  look: 'village' | 'room' | 'visitor' | 'amulet' | 'trail';
  words: string;
}

/** What Triphonus is, and what he's like, in the user's words; and how he gets ready (`ready`: drafts, for the user to correct). */
const TRIPHONUS: Record<HeroClass, { type: string; like?: string; ready: string }> = {
  elf: { type: 'Elf', like: 'A rather good archer, a terrible fisherman, and far too curious for his own good.', ready: 'strung his bow' },
  knight: { type: 'Knight', like: 'Brave, honourable, and still waiting for something worth fighting.', ready: 'polished his shield' },
  mage: { type: 'Mage', like: 'A talented student of magic with a remarkable ability to set things on fire accidentally.', ready: 'put out a small fire' },
  barbarian: { type: 'Barbarian', like: 'Exceptionally strong, surprisingly gentle, and always hungry.', ready: 'ate a second breakfast' },
  beastmaster: { type: 'Wildkeeper', like: 'More comfortable talking to animals than to most villagers.', ready: 'said goodbye to the chickens' },
  gnomewarrior: { type: 'Gnome Warrior', ready: 'sharpened his axe' },
  gnomemechanic: { type: 'Gnome Mechanic', like: 'A brilliant inventor whose inventions occasionally worked as intended.', ready: 'tightened a few loose screws' },
};

export function talePages(hero: HeroClass = 'elf'): TalePage[] {
  const { type, like, ready } = TRIPHONUS[hero];
  return [
    { look: 'village', words: 'Nestled between the mountains and the ancient forests lay the little village of Udech.\n\nLife here was peaceful, predictable, and, according to some, terribly boring.' },
    { look: 'room', words: `Among its villagers was a young ${type} named Triphonus.${like ? `\n\n${like}` : ''}` },
    { look: 'visitor', words: 'That night, while Triphonus slept, a strange little creature appeared beside his bed. Wrapped in magical flames, it stood there silently.\n\nThen, somewhere deep within his dreams, Triphonus heard a sound…' },
    { look: 'amulet', words: 'When Triphonus awoke, the creature was gone.\n\nHe would have dismissed it all as a dream, if not for the broken amulet lying on his windowsill.\n\nA faint trail of magic led from it, deep into the forest.' },
    { look: 'trail', words: `Triphonus ${ready}, packed some provisions, and followed the glowing trail into the woods.\n\nHe had no idea how far this journey would take him.\n\nOr how much depended on it.` },
  ];
}

/** The recorded voice, dropped into `src/voice/`: `tale-<look>.mp3` for every hero, `tale-<look>-<hero>.mp3` for one alone. */
const VOICES: Record<string, string> = Object.fromEntries(
  Object.entries(import.meta.glob<string>('../voice/*.mp3', { query: '?url', import: 'default', eager: true })).map(([path, url]) => [path.replace(/^.*\/|\.mp3$/g, ''), url]),
);

/** The voice for a picture: the hero's own, or else the one for all. */
export const taleVoice = (look: TalePage['look'], hero: HeroClass): string | undefined => VOICES[`tale-${look}-${hero}`] ?? VOICES[`tale-${look}`];

type Store = Pick<Storage, 'getItem' | 'setItem'>;
const store = (): Store | null => (typeof localStorage === 'undefined' ? null : localStorage);

/** Whether this player has seen it. (Whoever has been past the first level isn't new.) */
export function taleSeen(s?: Store | null): boolean {
  try {
    const at = s === undefined ? store() : s;
    return !at || at.getItem(profileKey('tale')) === '1' || loadProgress(at).furthest > 0;
  } catch {
    return true; // (nothing can be kept: not again at every start)
  }
}

export function sawTale(s?: Store | null): void {
  try {
    (s === undefined ? store() : s)?.setItem(profileKey('tale'), '1');
  } catch {
    // not saved: they'll see it again
  }
}
