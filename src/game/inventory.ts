/**
 * The party's belongings this run: the elf's five gear slots, the familiar's two, a 16-slot bag
 * shared by both, a pouch for monsters' parts, and the gold purse. Plus the merchant's stock between levels. Pure rules, unit
 * tested; the hero's game owns the one true inventory and the familiar's tablet sends requests.
 */
import { SPELLBOOK, bookLevel, rollSpell, type BookLevel, type Inscribed, type SpellKey } from './spells';
import { PARTS, PART_KINDS, type PartKind, type Pouch } from './spoils';
import { FAM_SLOTS, HERO_SLOTS, ITEM_SLOTS, RARITIES, gearLevel, spellLetters, STACK, WEAPON_TYPES, countOf, fits, itemScore, makeItem, makePotion, rollRarity, sellPrice, totalStats, type BagEntry, type GearSlot, type Item, type ItemSlot, type Potion, type Stats } from './items';

export const BAG_SIZE = 16;
/** How many of the things sold to him the merchant keeps aside, to be bought back. */
export const BUYBACK = 12;

export type InvOp =
  | { op: 'equip'; i: number; to?: GearSlot } // bag slot → a place it fits (what was worn there goes back to that bag slot)
  | { op: 'unequip'; slot: GearSlot; to?: number } // gear slot → bag slot `to` (or the first free one)
  | { op: 'move'; i: number; j: number } // bag slot i ↔ bag slot j
  | { op: 'sort' } // gear by kind (best first), then potions, gaps at the end
  | { op: 'use'; i: number } // drink a potion
  | { op: 'drop'; i: number }
  | { op: 'sell'; i: number; n?: number } // only at the merchant (`n`: so many of a stack, else all of it)
  | { op: 'sellparts'; part?: PartKind; n?: number } // only at the merchant: `n` (or all) of a part, or the whole pouch
  | { op: 'buyback'; i: number } // what was sold to him, for what he paid
  | { op: 'buy'; i: number; n?: number; wear?: GearSlot }; // stock entry i, only at the merchant (`n` potions of it; `wear`: put straight on there)

/** Magic isn't carried in the bag: it's read on the spot (a scroll: one spell; a book: a pick of three). */
export type Magic = { kind: 'book'; book: BookLevel } | { kind: 'scroll'; spell: SpellKey };
export const isMagic = (e: { kind: string }): e is Magic => e.kind === 'book' || e.kind === 'scroll';

/** What's for sale (`price` for one): gear, potions and magic, all at the merchant's. */
export type StockEntry = { what: BagEntry | Magic; price: number; sold: boolean };

/** Has it room for `k`? (Never the same spell twice.) */
export const canCarry = (it: Item, k: SpellKey): boolean => !it.spells?.length && SPELLBOOK[k].letters.length <= spellLetters(it);
/** What the jeweller asks, after level `level`, to engrave a spell on a ring or an amulet. */
export const engravePrice = (level: number): number => 40 + level * 20;

export class Inventory {
  readonly gear: Record<GearSlot, Item | null> = Object.fromEntries([...HERO_SLOTS, ...FAM_SLOTS].map((s) => [s, null])) as Record<GearSlot, Item | null>;
  readonly bag: (BagEntry | null)[] = Array(BAG_SIZE).fill(null);
  gold = 0;
  /** The monsters' parts gathered, to sell. */
  parts: Pouch = {};
  /** What was sold to this level's merchant, the last first: it can be had back for what he paid (`price`, for all of it). */
  back: StockEntry[] = [];
  /** Goes up on every change (so the tablet only gets the inventory when it changed). */
  version = 0;

  clear(): void {
    for (const s of Object.keys(this.gear) as GearSlot[]) this.gear[s] = null;
    this.bag.fill(null);
    this.gold = 0;
    this.parts = {};
    this.back = [];
    this.version++;
  }

  get full(): boolean {
    return !this.bag.includes(null);
  }

  addGold(n: number): void {
    this.gold += n;
    this.version++;
  }

  addPart(k: PartKind): void {
    this.parts[k] = (this.parts[k] ?? 0) + 1;
    this.version++;
  }

  /** How many things like `e` the bag still takes. */
  room(e: BagEntry): number {
    const free = this.bag.filter((b) => !b).length;
    return e.kind === 'potion' ? this.stacks(e).reduce((n, b) => n + STACK - countOf(b), free * STACK) : free;
  }

  private stacks(e: Potion): Potion[] {
    return this.bag.filter((b): b is Potion => b?.kind === 'potion' && b.potion === e.potion && b !== e);
  }

  /** Puts something in the first free bag slot (potions on their stack first); false, and nothing taken, if it doesn't all fit. */
  add(e: BagEntry): boolean {
    if (this.room(e) < countOf(e)) return false;
    let left = countOf(e);
    if (e.kind === 'potion')
      for (const b of this.stacks(e)) {
        const k = Math.min(left, STACK - countOf(b));
        if (k > 0) b.n = countOf(b) + k;
        left -= k;
      }
    if (left) this.bag[this.bag.indexOf(null)] = e.kind === 'potion' ? { ...e, n: left } : e;
    this.version++;
    return true;
  }

  /** The elf's totals from gear. */
  heroStats(): Required<Stats> {
    return totalStats(HERO_SLOTS.map((s) => this.gear[s]));
  }

  /** Everything that can carry spells, what's worn first. */
  get artifacts(): { item: Item; worn: boolean }[] {
    const worn = HERO_SLOTS.map((s) => this.gear[s]).filter((it): it is Item => !!it);
    const kept = this.bag.filter((e): e is Item => e?.kind === 'item' && spellLetters(e) > 0);
    return [...worn.map((item) => ({ item, worn: true })), ...kept.map((item) => ({ item, worn: false }))];
  }

  /** The spells in what the hero wears. */
  get wornSpells(): Inscribed[] {
    return HERO_SLOTS.flatMap((s) => this.gear[s]?.spells ?? []);
  }

  /** Copies spell `k` (at level `l`) onto item `id`, for good and for `price` gold. False if it can't hold it, or there isn't the gold. */
  inscribe(id: number, k: SpellKey, l: number, price = 0): boolean {
    const it = this.artifacts.find((a) => a.item.id === id)?.item;
    if (!it || !canCarry(it, k) || this.gold < price) return false;
    this.gold -= price;
    it.spells = [...(it.spells ?? []), { k, l }];
    this.version++;
    return true;
  }

  /** The familiar's totals from gear. */
  familiarStats(): Required<Stats> {
    return totalStats(FAM_SLOTS.map((s) => this.gear[s]));
  }

  /**
   * Applies a request. `shop`: the merchant's stock if the party is at the merchant (selling and
   * buying need it). Returns what happened, or null if it wasn't possible. A potion used is
   * returned for the caller to apply; magic bought likewise.
   */
  apply(req: InvOp, shop: StockEntry[] | null): { used?: BagEntry; bought?: StockEntry['what'] } | null {
    switch (req.op) {
      case 'equip': {
        const e = this.bag[req.i];
        if (!e || e.kind !== 'item') return null;
        // Where: the place asked for, else the free one of its places (rings), else the first.
        const places = (Object.keys(this.gear) as GearSlot[]).filter((g) => fits(e.slot, g));
        const to = req.to ? (fits(e.slot, req.to) ? req.to : null) : (places.find((g) => !this.gear[g]) ?? places[0]);
        if (!to) return null;
        this.bag[req.i] = this.gear[to];
        this.gear[to] = e;
        break;
      }
      case 'unequip': {
        const it = this.gear[req.slot];
        if (!it) return null;
        const to = req.to ?? -1;
        const there = to >= 0 && to < BAG_SIZE ? this.bag[to] : undefined;
        if (there === null) {
          this.bag[to] = it; // dropped on an empty bag slot
          this.gear[req.slot] = null;
        } else if (there?.kind === 'item' && fits(there.slot, req.slot)) {
          this.bag[to] = it; // onto gear for the same slot: swap them
          this.gear[req.slot] = there;
        } else {
          const free = this.bag.indexOf(null);
          if (free < 0) return null;
          this.bag[free] = it;
          this.gear[req.slot] = null;
        }
        break;
      }
      case 'sort': {
        const rank = (e: BagEntry) =>
          e.kind === 'item' ? ITEM_SLOTS.indexOf(e.slot) * 1000 - RARITIES.indexOf(e.rarity) * 100 - Math.min(99, itemScore(e)) : 100000 + (e.potion === 'health' ? 0 : 1);
        const things = this.bag.filter((e): e is BagEntry => e !== null).sort((a, b) => rank(a) - rank(b));
        this.bag.fill(null);
        things.forEach((e) => this.add(e)); // (half stacks become whole ones)
        break;
      }
      case 'move': {
        const { i, j } = req;
        if (i === j || i < 0 || j < 0 || i >= BAG_SIZE || j >= BAG_SIZE || !this.bag[i]) return null;
        const [a, b] = [this.bag[i], this.bag[j]];
        if (a?.kind === 'potion' && b?.kind === 'potion' && a.potion === b.potion && countOf(b) < STACK) {
          // Onto the same kind: one stack, as far as it goes.
          const k = Math.min(countOf(a), STACK - countOf(b));
          b.n = countOf(b) + k;
          this.take(i, k);
        } else [this.bag[i], this.bag[j]] = [b, a];
        break;
      }
      case 'use': {
        const e = this.bag[req.i];
        if (!e || e.kind !== 'potion') return null;
        this.take(req.i, 1);
        this.version++;
        return { used: e };
      }
      case 'drop': {
        if (!this.bag[req.i]) return null;
        this.bag[req.i] = null;
        break;
      }
      case 'sell': {
        const e = this.bag[req.i];
        if (!e || !shop) return null;
        const n = Math.max(1, Math.min(countOf(e), Math.floor(req.n ?? STACK)));
        const price = sellPrice(e) * n;
        this.gold += price;
        this.take(req.i, n);
        this.back = [{ what: e.kind === 'potion' ? { ...e, n } : e, price, sold: false }, ...this.back].slice(0, BUYBACK);
        break;
      }
      case 'sellparts': {
        if (!shop) return null;
        let sold = 0;
        for (const k of req.part ? [req.part] : PART_KINDS) {
          const have = this.parts[k] ?? 0;
          const n = Math.min(have, Math.max(1, Math.floor((req.part && req.n) || have)));
          if (!n) continue;
          this.gold += PARTS[k].value * n;
          sold += n;
          if (have > n) this.parts[k] = have - n;
          else delete this.parts[k];
        }
        if (!sold) return null;
        break;
      }
      case 'buyback': {
        const s = this.back[req.i];
        if (!s || !shop || this.gold < s.price || isMagic(s.what) || !this.add(s.what)) return null;
        this.gold -= s.price;
        this.back = this.back.filter((e) => e !== s);
        this.version++;
        return { bought: s.what };
      }
      case 'buy': {
        const s = shop?.[req.i];
        if (!s || s.sold) return null;
        const { what } = s;
        const n = what.kind === 'potion' ? Math.max(1, Math.floor(req.n ?? 1)) : 1;
        if (n > countOf(what) || this.gold < s.price * n) return null;
        const got = what.kind === 'potion' ? { ...what, n } : what;
        if (req.wear && got.kind === 'item') {
          // Straight on; what was worn there goes into the bag.
          const old = fits(got.slot, req.wear) ? this.gear[req.wear] : undefined;
          if (old === undefined || (old && !this.add(old))) return null;
          this.gear[req.wear] = got;
        } else if (!isMagic(got) && !this.add(got)) return null;
        this.gold -= s.price * n;
        if (what.kind === 'potion' && countOf(what) > n) s.what = { ...what, n: countOf(what) - n };
        else s.sold = true;
        this.version++;
        return { bought: got };
      }
    }
    this.version++;
    return {};
  }

  /** `n` fewer in bag slot `i`. */
  private take(i: number, n: number): void {
    const e = this.bag[i];
    const left = e ? countOf(e) - n : 0;
    this.bag[i] = left > 0 && e?.kind === 'potion' ? { ...e, n: left } : null;
  }

  /** Network form (plain data). */
  encode(): InvState {
    return { v: this.version, g: this.gold, gear: { ...this.gear }, bag: [...this.bag], back: this.back, parts: { ...this.parts } };
  }
}

export interface InvState {
  v: number;
  g: number;
  gear: Record<GearSlot, Item | null>;
  bag: (BagEntry | null)[];
  /** What can be bought back from the merchant. */
  back: StockEntry[];
  parts: Pouch;
}

/** The longest spells sold after level `level`: of one letter after levels 1 and 2, up to two after 3 and 4, then all. */
export const soldUpTo = (level: number): BookLevel => (level <= 2 ? 1 : level <= 4 ? 2 : 3);
/** Those of `spells` that are for sale after level `level`, and the best book there is of them. */
function onSale(level: number, spells: readonly SpellKey[]): { from: SpellKey[]; book: StockEntry[] } {
  const from = spells.filter((k) => bookLevel(k) <= soldUpTo(level));
  const best = Math.max(...from.map(bookLevel)) as BookLevel;
  return { from, book: from.length ? [{ what: { kind: 'book', book: best }, price: 90 + level * 30, sold: false }] : [] };
}

/** The merchant's wares for the stop after level `level`, twelve of them: one weapon of each type, four kinds of gear, ten of each potion, and a scroll and a book for a hero with `spells` still to learn (more gear for one without). */
export function makeStock(level: number, rng: () => number, spells: readonly SpellKey[] = []): StockEntry[] {
  const odds: [number, number, number] = level <= 2 ? [55, 38, 7] : level <= 4 ? [40, 45, 15] : [25, 50, 25];
  const gear = (what: Item): StockEntry => ({ what, price: what.value, sold: false });
  const { from, book } = onSale(level, spells);
  const magic: StockEntry[] = from.length ? [...book, { what: { kind: 'scroll', spell: rollSpell(rng, from) }, price: 60 + level * 20, sold: false }] : [];
  const kinds: ItemSlot[] = ITEM_SLOTS.filter((s) => s !== 'weapon');
  return [
    ...Array.from({ length: 6 - magic.length }, () => gear(makeItem(rng, rollRarity(rng, odds), gearLevel(level - 1, rng), kinds.splice(Math.floor(rng() * kinds.length), 1)[0]))),
    ...magic,
    ...(['health', 'mana'] as const).map((p): StockEntry => ({ what: makePotion(p, STACK), price: makePotion(p).value * 2, sold: false })),
    ...WEAPON_TYPES.map((w) => gear(makeItem(rng, rollRarity(rng, odds), gearLevel(level - 1, rng), 'weapon', w))),
  ];
}
