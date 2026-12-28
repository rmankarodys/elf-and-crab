import { ico } from '../icons';
import { hasChest, type AnnexKind } from '../world/annexes';
import type { Item } from './items';
import { newId, RARITY_INFO } from './items';

/**
 * The quests of the Woodland's places (world/annexes.ts): pure rules, unit tested. All are optional,
 * can't be failed, and give the same reward every run.
 *
 * Q04 Under the Great Oak: beetles have eaten into the oak's roots. Beat their queen; the clutches of
 * eggs either player treads on beforehand don't hatch at her call.
 * Q05 The Old Mill: wolves have moved in, and the mill has stood still ever since. Set the stones
 * turning: such a din that they run (or fight them, if you'd rather). The top window shows the whole forest.
 * Q06 The Fox Den: once the kit is home, its family lets you through their burrow. Tiptoe past the
 * snakes; the foxes' present lies in the nest.
 * The Lost Mine (Crystal Cave): a miner's chest at the bottom, beside the runaway cart (src/quests/cave.ts).
 */
export type PlaceState = 'unknown' | 'active' | 'open' | 'done';
export const PLACE_STATES: PlaceState[] = ['unknown', 'active', 'open', 'done']; // index = wire code

export const PLACES = {
  /** Seen from this close (m), the mill's wolves are your business. */
  millSeen: 24,
  /** Either player this close to a chest, the nest or a clutch of eggs. */
  prizeReach: 2.4,
  nestReach: 2.2,
  eggReach: 1.5,
  windowReach: 2.2,
  /** The mill's lever is by the stones: this close (m), so long to pull it (s). */
  leverReach: 3.7,
  leverSeconds: 1.4,
  /** The queen calls: a clutch hatches this often while she lives, so many beetles each. */
  hatchEvery: 9,
  hatchFirst: 5,
  hatchlings: 2,
  xp: { oak: 250, mill: 200, den: 100, mine: 120, catacombs: 0, kitchen: 0, pumps: 0, workshop: 0, vault: 0 } as Record<AnnexKind, number>, // (0: its side quest gives it)
  /** The miller's savings. */
  gold: 120,
  /** What the last miner left behind. */
  mineGold: 80,
};

/** What the world looks like to a place's quest this step. */
export interface PlaceInput {
  /** A player has come upon it (gone in; for the mill, come near). */
  found: boolean;
  /** Its own foes still standing (the queen; the wolves). */
  foes: number;
  /** A player is at the chest (or the nest; without either: its side quest is won). */
  atPrize: boolean;
  /** Seconds the mill's lever was pulled this step. */
  lever?: number;
  /** The hero is at the mill's window. */
  atWindow: boolean;
}

export type PlaceEvent = 'found' | 'running' | 'cleared' | 'prize' | 'view';

export class PlaceQuest {
  readonly kind: AnnexKind;
  state: PlaceState = 'unknown';
  /** The chest has been opened (never twice). */
  prize = false;
  /** The mill's view has been seen. */
  view = false;
  foes = 0;
  /** How far the mill's lever is, and whether the stones turn. */
  pull = 0;
  running = false;

  constructor(kind: AnnexKind) {
    this.kind = kind;
  }

  step(i: PlaceInput): PlaceEvent[] {
    const out: PlaceEvent[] = [];
    this.foes = i.foes;
    if (this.state === 'unknown') {
      if (!i.found) return out;
      this.state = 'active';
      out.push('found');
    }
    if (this.kind === 'mill' && !this.running) {
      this.pull = i.lever ? this.pull + i.lever : 0;
      if (this.pull >= PLACES.leverSeconds) {
        this.running = true;
        out.push('running');
        this.foes = i.foes = 0; // (none of them stays for that)
      }
    }
    // (The den's snakes and the mine's spiders are only in the way: there's nobody to beat.)
    const quiet = this.kind === 'den' || this.kind === 'mine' || !hasChest(this.kind);
    if (this.state === 'active' && (quiet || i.foes === 0)) {
      this.state = 'open';
      if (!quiet) out.push('cleared');
    }
    if (this.state !== 'open') return out;
    if (!this.prize && i.atPrize) {
      this.prize = true;
      out.push('prize');
    }
    if (this.kind === 'mill' && !this.view && i.atWindow) {
      this.view = true;
      out.push('view');
    }
    if (this.prize && (this.kind !== 'mill' || this.view)) this.state = 'done';
    return out;
  }

  /** Network form: [state, foes, prize, view (+2: the mill runs)]. */
  tuple(): number[] {
    return [PLACE_STATES.indexOf(this.state), this.foes, this.prize ? 1 : 0, (this.view ? 1 : 0) + (this.running ? 2 : 0)];
  }
}

/** Clutches of eggs in the oak: whole ones hatch one after the other at the queen's call. */
export class Eggs {
  readonly whole: boolean[];
  private timer = PLACES.hatchFirst;

  constructor(n: number) {
    this.whole = Array<boolean>(n).fill(true);
  }

  /** Trodden on: true if it was still whole. */
  squash(i: number): boolean {
    const was = this.whole[i];
    this.whole[i] = false;
    return was;
  }

  /** While the queen fights: which clutch hatches now (null: none). `hurry`: she's enraged. */
  call(dt: number, hurry: boolean): number | null {
    this.timer -= dt * (hurry ? 1.6 : 1);
    if (this.timer > 0) return null;
    this.timer = PLACES.hatchEvery;
    // (The last ones are nearest to her.)
    const i = this.whole.lastIndexOf(true);
    if (i < 0) return null;
    this.whole[i] = false;
    return i;
  }

  /** Bit i: clutch i is whole. */
  get bits(): number {
    return this.whole.reduce((b, w, i) => b | (w ? 1 << i : 0), 0);
  }
}

/** The tracker's line for a place (null: nothing to show yet). `inside`: the party is in it. */
export function placeLine(kind: AnnexKind, state: PlaceState, foes: number, prize: boolean, eggs: number, inside: boolean): { text: string; done: boolean } | null {
  if (state === 'unknown' || (kind !== 'den' && !hasChest(kind))) return null; // (its side quest has a line of its own)
  // (Done, it stays up while you're there, not all level.)
  if (state === 'done') return inside ? { text: { oak: `${ico('places/oak')} The Great Oak can heal now`, mill: `${ico('places/mill')} The mill is yours, and the whole forest with it`, den: `${ico('places/den')} The foxes’ way leads to the guardian`, mine: `${ico('places/mine')} The miner’s chest is yours` }[kind as 'mine'], done: true } : null;
  switch (kind) {
    case 'oak':
      if (state === 'open') return { text: `${ico('places/oak')} Open the chest in the oak’s heart`, done: false };
      return { text: `${ico('places/oak')} Beat the Beetle Queen under the Great Oak${inside && eggs ? ` · tread on her eggs (${eggs} left)` : ''}`, done: false };
    case 'mill':
      if (state === 'active') return { text: inside ? `${ico('places/mill')} Start the millstones: the din will clear the mill` : `${ico('places/mill')} Wolves live in the Old Mill · ${foes} of them`, done: false };
      return { text: prize ? `${ico('places/mill')} Look out of the mill’s top window` : `${ico('places/mill')} The mill is free: find the miller’s chest, and the window`, done: false };
    case 'den':
      return { text: inside ? `${ico('places/den')} Tiptoe past the sleeping snakes to the foxes’ nest` : `${ico('places/den')} The foxes left you a present in their den, under the Hollow Oak`, done: false };
    case 'mine':
      return inside ? { text: `${ico('places/mine')} Go down to where the miners stopped: they left a chest, and a cart`, done: false } : null;
    default:
      return null;
  }
}

/** What lies in the oak's chest: the same every run. */
export function heartroot(): Item {
  return { kind: 'item', id: newId(), slot: 'amulet', rarity: 'epic', name: 'Heartroot Amulet', art: 5, stats: { maxHp: 25, maxMana: 20, manaRegen: 0.6 }, value: RARITY_INFO.epic.value };
}
