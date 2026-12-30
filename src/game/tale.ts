import type { FamiliarKind } from './familiars';
import type { HeroClass } from './heroes';
import { profileKey } from './profiles';
import { loadProgress } from './progress';

/** The opening (docs/requirements/story.md): four pictures, once for each new player. */
export interface TalePage {
  look: 'king' | 'udech' | 'elf' | 'road';
  words: string;
}

/** Who else can go, and what they take along. (The Elf's own page is about how he came to Udech.) */
const GOES: Partial<Record<HeroClass, string>> = { knight: 'So the Knight took up his sword', barbarian: 'So the Barbarian took up his axe' };

export function talePages(familiar: FamiliarKind | null, hero: HeroClass = 'elf'): TalePage[] {
  const goes = GOES[hero];
  return [
    { look: 'king', words: 'Far in the north, under the burning mountain, the Ash King slept for a hundred years. Now he is awake.' },
    { look: 'udech', words: 'Ash began to fall on Udech. It fell on the wheat, and on the apple trees. If it doesn’t stop, nothing will grow.' },
    goes ? { look: 'road', words: `${goes}, and went north to stop it.` } : { look: 'elf', words: 'The Elf wasn’t born in Udech. But they had given him a home. So he took his bow, and went north to stop it.' },
    { look: 'road', words: familiar ? 'And he didn’t go alone.' : 'The road begins in the Woodland.' },
  ];
}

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
