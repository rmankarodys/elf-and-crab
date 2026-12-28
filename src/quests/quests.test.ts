import { describe, expect, it } from 'vitest';
import { generateLevel } from '../world/levelgen';
import { ROOMS } from '../world/rooms';
import type { QuestKind } from '../world/plots';
import { mulberry32 } from '../util/rng';
import { ITEM_ART } from '../game/items';
import { heartroot } from '../game/places';
import { Catapult, Stew } from './camp';
import { Chimes, MineCart, ShyLight } from './cave';
import { Gambler, LastFlame } from './crypt';
import { Fishing, flow, Pipes, POOL, Race } from './flood';
import { makeQuests, QUESTS, rewardItem, type QuestEvent, type SideQuest, type Step } from './index';
import { BEASTS_OF_STARS, DwarfDoor, StarBeast, TREASURES, Watcher } from './lair';
import { Embers, Golem, LavaFloor } from './lava';

type Spot = { x: number; z: number };
const DT = 1 / 60;

/** Somebody playing one quest: walks, stands, presses F. */
class Player {
  hero: Spot;
  fam: Spot | null = null;
  time = 0;
  held = false;
  aim: Spot = { x: 0, z: -1 };
  steer: Spot = { x: 0, z: 0 };
  wild = false;
  trots = false;
  log: QuestEvent[] = [];
  private was = false;
  private readonly rng: () => number;
  readonly q: SideQuest;

  constructor(q: SideQuest, seed = 5) {
    this.q = q;
    this.rng = mulberry32(seed);
    this.hero = { x: q.plot.x, z: q.plot.z + q.plot.r - 0.4 };
  }
  tick(speed = 0): QuestEvent[] {
    this.time += DT;
    const i: Step = { dt: DT, time: this.time, hero: this.hero, speed, wild: this.wild, fam: this.fam, trots: this.trots, held: this.held, pressed: this.held && !this.was, aim: this.aim, steer: this.steer, foes: [], rng: this.rng };
    this.was = this.held;
    const out = this.q.step(i);
    for (const e of out) if (e.e === 'put') this.hero = { x: e.x, z: e.z };
    if (this.q.carry) this.hero = { x: this.q.carry.x, z: this.q.carry.z };
    this.log.push(...out);
    return out;
  }
  wait(seconds: number): void {
    for (let t = 0; t < seconds; t += DT) this.tick();
  }
  until(done: () => boolean, most = 60): void {
    for (let t = 0; t < most && !done(); t += DT) this.tick();
    expect(done()).toBe(true);
  }
  press(): void {
    this.held = true;
    this.tick();
    this.held = false;
    this.tick();
  }
  /** Straight there at a run (until `stop`). */
  walk(to: Spot, speed = 7.5, stop: () => boolean = () => false): void {
    for (let n = 0; n < 6000 && !stop(); n++) {
      const [dx, dz] = [to.x - this.hero.x, to.z - this.hero.z];
      const d = Math.hypot(dx, dz);
      if (d < 0.05) return;
      const k = Math.min(1, (speed * DT) / d);
      this.hero = { x: this.hero.x + dx * k, z: this.hero.z + dz * k };
      const put = this.tick(speed).some((e) => e.e === 'put');
      if (put) return;
    }
  }
  won(): boolean {
    return this.q.stage === 2;
  }
  wins(): number {
    return this.log.filter((e) => e.e === 'won').length;
  }
}

const SEEDS = [1, 2, 3, 77, 1234, 99991];
const play = <T extends SideQuest>(kind: QuestKind, seed = 1): Player & { q: T } => {
  const room = ROOMS.find((r) => generateLevel(r, seed).quests?.some((p) => p.kind === kind))!;
  const plot = generateLevel(room, seed).quests!.find((p) => p.kind === kind)!;
  return new Player(new QUESTS[kind].make(plot)) as Player & { q: T };
};
const at = (q: SideQuest, x: number, z: number) => ({ x: q.plot.x + x, z: q.plot.z + z });

describe('side quests', () => {
  it('every named reward has a painted picture of its kind', () => {
    const rewards = [...Object.values(QUESTS).flatMap((i) => i.item ?? []), ...TREASURES].map(rewardItem);
    expect(rewards.length).toBeGreaterThan(10);
    for (const it of [...rewards, heartroot()]) expect(ITEM_ART[it.slot as 'ring']?.names[(it.art ?? 0) - 1], it.name).toBeTruthy();
  });

  it('every level has three to five, no two of a kind', () => {
    const extra = [4, 0, 1, 1, 0, 0, 0]; // (the Woodland's own, Sir Aldric, the cages)
    ROOMS.forEach((r, i) => {
      const n = makeQuests(generateLevel(r, 3)).length + extra[i];
      expect(n, r.name).toBeGreaterThanOrEqual(3);
      expect(n, r.name).toBeLessThanOrEqual(5);
    });
  });

  it('look the same on the tablet: what is sent is all it takes', () => {
    for (const room of ROOMS) {
      const l = generateLevel(room, 9);
      const [a, b] = [makeQuests(l), makeQuests(l, true)];
      a.forEach((s, k) => {
        const p = new Player(s);
        p.wait(0.5);
        b[k].stage = s.stage;
        b[k].read(s.tuple());
        expect(b[k].tuple()).toEqual(s.tuple());
        s.draw(DT, 1);
        b[k].draw(DT, 1);
        expect(b[k].line().length).toBeGreaterThan(5);
        expect(s.tuple().every(Number.isFinite), s.plot.kind).toBe(true);
      });
    }
  });

  it('The Singing Crystals: played back right three times they sing; a wrong note starts the round again', () => {
    for (const seed of SEEDS) {
      const p = play<Chimes>('chimes', seed);
      const spot = (k: number) => at(p.q, Math.sin((k - 2) * 0.62) * 3.7, -Math.cos((k - 2) * 0.62) * 3.7);
      const touch = (k: number) => {
        p.walk(spot(k));
        p.walk(at(p.q, 0, 0.6));
      };
      p.walk(at(p.q, 0, 0.6));
      p.until(() => !p.q.listening);
      touch((p.q.tune[0] + 1) % 5);
      expect(p.q.got).toBe(0);
      for (let r = 0; r < 3; r++) {
        p.until(() => !p.q.listening);
        const n = [3, 4, 5][r];
        for (let k = 0; k < n; k++) touch(p.q.tune[k]);
      }
      expect(p.won()).toBe(true);
      expect(p.wins()).toBe(1);
    }
  });

  it('The Runaway Cart: rides to the end whatever you do; leaning well catches more', () => {
    const ride = (lean: boolean, seed: number) => {
      const p = play<MineCart>('minecart', seed);
      p.hero = { ...p.q.plot.path[0] };
      p.tick();
      p.press();
      for (let t = 0; t < 60 && !p.won(); t += DT) {
        const next = p.q.gems.find((g) => g.d > p.q.way);
        const yaw = p.q.carry?.yaw ?? 0;
        const s = lean && next ? next.side : 0;
        p.steer = { x: -Math.cos(yaw) * s, z: Math.sin(yaw) * s };
        p.tick();
      }
      expect(p.won()).toBe(true);
      expect(p.q.carry).toBeNull();
      expect(Math.hypot(p.hero.x - p.q.plot.path.at(-1)!.x, p.hero.z - p.q.plot.path.at(-1)!.z)).toBeLessThan(2);
      return p.q;
    };
    for (const seed of SEEDS) {
      const [good, idle] = [ride(true, seed), ride(false, seed)];
      expect(good.caught).toBe(good.gems.length);
      expect(idle.caught).toBeLessThan(good.gems.length / 2);
    }
  });

  it('The Shy Light: comes to whoever stands still, flees from whoever runs at it', () => {
    const p = play<ShyLight>('glow');
    p.walk(at(p.q, 0, 2));
    p.wait(4);
    expect(p.q.trust).toBeGreaterThan(0.4);
    p.walk({ x: p.q.x, z: p.q.z }, 7);
    expect(p.q.trust).toBeLessThan(0.6);
    p.walk(at(p.q, 0, 2));
    p.until(() => p.won(), 30);
    // Then it keeps to the hero's side.
    p.walk(at(p.q, 30, 0));
    expect(Math.hypot(p.q.x - p.hero.x, p.q.z - p.hero.z)).toBeLessThan(6);
  });

  it('The Last Flame: burns down on the way, and lit lamps feed it', () => {
    const p = play<LastFlame>('flame');
    const by = (s: Spot) => ({ x: s.x + 1.3, z: s.z });
    p.walk(by(p.q.plot));
    expect(p.q.fuel[0]).toBeCloseTo(1, 1);
    p.walk(at(p.q, 5, 0));
    p.wait(12);
    expect(p.q.fuel[0]).toBe(0);
    expect(p.q.lit).toBe(0);
    for (const s of p.q.plot.spots) {
      p.walk(by(p.q.plot));
      p.hero = by(s);
      p.tick();
    }
    expect(p.won()).toBe(true);
  });

  it('The Gambler: every coin can be followed; the last time it’s in his hat', () => {
    const p = play<Gambler>('cups');
    const front = at(p.q, 0, 3.6);
    p.walk(front);
    for (let r = 0; r < 2; r++) {
      p.until(() => p.q.phase === 'idle');
      p.press();
      p.until(() => p.q.phase === 'pick');
      const slot = p.q.slots[p.q.coin];
      p.walk(at(p.q, (slot - 1) * 1.9, 3.6));
      p.walk(at(p.q, (slot - 1) * 1.9, 1.5));
      expect(p.q.round).toBe(r + 1);
      p.walk(front);
    }
    p.until(() => p.q.phase === 'idle');
    p.press();
    p.until(() => p.q.phase === 'pick');
    p.walk(at(p.q, 0, 1.5)); // (any cup: empty)
    expect(p.won()).toBe(false);
    p.until(() => p.q.phase === 'idle');
    p.press();
    p.until(() => p.q.phase === 'pick');
    p.press();
    expect(p.won()).toBe(true);
  });

  it('What’s for Dinner: what goes in decides what comes of it', () => {
    const cook = (which: number[]) => {
      const p = play<Stew>('stew');
      // All by oneself: ring a pan in the scullery, out by the back into the larder, then to the pot.
      for (const [x, z] of [[8, 7], [12, 1], [25.5, 1], [22, -5], [22, -21], [12, -21]]) p.walk(at(p.q, x, z), 6);
      expect(p.q.does).toBe('listen');
      for (const k of which) p.walk(p.q.plot.spots[k], 6);
      for (const [x, z] of [[0, -16], [0, -10], [-2.2, 0]]) p.walk(at(p.q, x, z), 6);
      for (let n = 0; n < 3; n++) p.press();
      expect(p.won()).toBe(false);
      p.hero = at(p.q, 3.4, 0.6);
      p.press();
      expect(p.won()).toBe(true);
      expect(p.log.some((e) => e.e === 'put')).toBe(false);
      return p;
    };
    expect(cook([0, 1, 2]).log).toContainEqual(expect.objectContaining({ e: 'foes', do: 'calm' }));
    expect(cook([3, 4, 5]).log).toContainEqual(expect.objectContaining({ e: 'guardian', share: 0.18 }));
    expect(cook([0, 3, 5]).log).toContainEqual(expect.objectContaining({ e: 'foes', do: 'scare' }));
  });

  it('The cook throws out whoever he sees, and what they picked goes back; the familiar he doesn’t mind', () => {
    const p = play<Stew>('stew');
    p.hero = { ...p.q.plot.spots[0] };
    p.tick();
    expect(p.q.bag).toEqual([1, 0]);
    p.fam = at(p.q, 0, 1);
    p.wait(1);
    expect(p.log.some((e) => e.e === 'put')).toBe(false);
    p.hero = at(p.q, 0, 2);
    p.tick();
    expect(p.hero.z).toBeGreaterThan(p.q.plot.z + 10);
    expect(p.q.bag).toEqual([0, 0]);
    expect(p.q.picked).toBe(0);
    // A pan the familiar runs into calls him too.
    p.fam = { ...p.q.plot.path[1] };
    p.tick();
    p.until(() => Math.hypot(p.q.cook.x - p.fam!.x, p.q.cook.z - p.fam!.z) < 0.5, 20);
    // And he goes back to his pot, whichever pan it was.
    p.fam = null;
    p.until(() => Math.hypot(p.q.cook.x - p.q.plot.x, p.q.cook.z - p.q.plot.z + 2.8) < 0.5, 60);
  });

  it('Their Own Catapult: aimed and held for as far as it is, it hits', () => {
    for (const seed of SEEDS) {
      const p = play<Catapult>('catapult', seed);
      p.hero = at(p.q, 0, 2);
      p.tick();
      for (const s of p.q.plot.spots) {
        const [dx, dz] = [s.x - p.q.plot.x, s.z - p.q.plot.z];
        const d = Math.hypot(dx, dz);
        p.aim = { x: dx / d, z: dz / d };
        p.held = true;
        p.until(() => Math.abs(p.q.reach - d) < 1, 8);
        p.held = false;
        p.until(() => p.q.air < 0 && p.log.some((e) => e.e === 'hit'), 4);
        p.wait(2.5);
      }
      expect(p.won(), `${seed}`).toBe(true);
    }
  });

  it('The Goblin’s Race: a straight run wins it, a stroll doesn’t, and it can always be tried again', () => {
    for (const seed of SEEDS) {
      const p = play<Race>('race', seed);
      p.walk(p.q.plot);
      p.press();
      p.wait(20 + p.q.plot.path.length);
      expect(p.q.tries).toBe(1);
      p.press();
      p.until(() => p.q.clock >= 0, 5);
      for (const s of p.q.plot.path) p.walk(s, 7.5, () => p.won());
      expect(p.won(), `${seed}`).toBe(true);
    }
  });

  it('Gone Fishing: patience, a strike in time, and a line that isn’t kept taut', () => {
    const p = play<Fishing>('fishing');
    p.hero = at(p.q, 0, 4.4);
    p.tick();
    p.wait(0.5);
    p.press();
    p.wait(1);
    p.press(); // (too soon)
    expect(p.q.phase).toBe('idle');
    for (let n = 0; n < 3; n++) {
      p.wait(0.6);
      p.press();
      p.until(() => p.q.phase === 'bite', 10);
      p.press();
      expect(p.q.phase).toBe('fight');
      for (let t = 0; t < 60 && p.q.phase === 'fight'; t += DT) {
        p.held = !p.q.pulling && p.q.taut < 0.85;
        p.tick();
      }
      p.held = false;
      expect(p.q.caught).toBe(n + 1);
    }
    expect(p.won()).toBe(true);
    // Just holding on snaps the line on the last two.
    const r = play<Fishing>('fishing');
    r.q.caught = 2;
    r.hero = at(r.q, 0, 4.4);
    r.wait(0.6);
    r.press();
    r.until(() => r.q.phase === 'bite', 10);
    r.held = true;
    r.until(() => r.q.phase === 'idle', 30);
    expect(r.q.caught).toBe(2);
  });

  it('The Old Waterworks: three rooms, never solved to begin with, always solvable; each opens the next', () => {
    for (const seed of SEEDS) {
      const p = play<Pipes>('pipes', seed);
      p.tick();
      POOL.forEach((pool, n) => {
        const { bent, turns, centres } = p.q.pools[n];
        expect(flow(pool, bent, turns).through).toBe(false);
        // Some way of turning them lets the water through (few enough to try the lot).
        let right: number[] | null = null;
        for (let k = 0; k < 4 ** turns.length && !right; k++) {
          const t = turns.map((_, i) => (k >> (i * 2)) & 3);
          if (flow(pool, bent, t).through) right = t;
        }
        expect(right, `${seed} room ${n + 1}`).not.toBeNull();
        expect(p.q.solved).toBe(n);
        const shut = p.q.solids.filter((o) => Math.abs(o.z - (p.q.plot.spots[n].z - 9)) < 0.1 && o.x < 1e5);
        expect(shut).toHaveLength(3);
        // Stepping on a plate turns it once.
        for (let k = 0; k < turns.length && p.q.solved === n; k++)
          while (turns[k] !== right![k] && p.q.solved === n) {
            const was = turns[k];
            p.hero = { ...centres[k] };
            p.tick();
            expect(turns[k]).toBe((was + 1) % 4);
            p.hero = { x: p.q.plot.spots[n].x, z: p.q.plot.spots[n].z + 6.5 };
            p.tick();
          }
        expect(p.q.solved).toBe(n + 1);
        expect(shut.every((o) => o.x > 1e5)).toBe(true);
      });
      expect(p.won()).toBe(true);
    }
  });

  it('A little familiar trotting after the hero turns no pipes; steered onto one, it does', () => {
    const p = play<Pipes>('pipes');
    p.tick();
    const { turns, centres } = p.q.pools[0];
    const was = [...turns];
    p.trots = true;
    p.fam = { ...centres[0] };
    p.tick();
    p.trots = false; // (it stops there)
    p.tick();
    expect(turns).toEqual(was);
    p.fam = { ...centres[1] };
    p.tick();
    expect(turns[1]).toBe((was[1] + 1) % 4);
  });

  it('Build a Golem: any three pieces make one; it breaks the way out open, then fights as it’s built', () => {
    const p = play<Golem>('golem');
    for (const k of [0, 2, 5]) {
      p.hero = { ...p.q.plot.spots[k] };
      p.tick();
      expect(p.q.hand).toBe(Math.floor(k / 2));
      p.hero = at(p.q, 0, 1.5);
      p.tick();
    }
    expect(p.won()).toBe(false);
    expect(p.q.solids.some((o) => o.x < 1e5)).toBe(true);
    p.until(() => p.won(), 12);
    expect(p.q.solids.every((o) => o.x > 1e5)).toBe(true);
    p.hero = { x: p.q.x, z: p.q.z + 2 };
    const foes = [{ x: p.q.x + 2, z: p.q.z, radius: 0.6, awake: true }];
    const out: QuestEvent[] = [];
    for (let t = 0; t < 4; t += DT) out.push(...p.q.step({ dt: DT, time: t, hero: p.hero, speed: 0, wild: false, fam: null, held: false, pressed: false, aim: p.aim, steer: p.steer, foes, rng: Math.random }));
    expect(out).toContainEqual(expect.objectContaining({ e: 'hit' }));
    expect(out).toContainEqual(expect.objectContaining({ do: 'stun' }));
  });

  it('Runaway Embers: chased from behind they run home', () => {
    for (const seed of SEEDS) {
      const p = play<Embers>('embers', seed);
      p.tick();
      for (let t = 0; t < 120 && !p.won(); t += DT) {
        const e = p.q.them.find((o) => !o.home)!;
        const [dx, dz] = [e.x - p.q.plot.x, e.z - p.q.plot.z];
        const d = Math.hypot(dx, dz) || 1;
        const goal = { x: e.x + (dx / d) * 1.3, z: e.z + (dz / d) * 1.3 };
        // Round it, not through it.
        const side = { x: goal.x - (dz / d) * 2, z: goal.z + (dx / d) * 2 };
        const behind = Math.hypot(p.hero.x - p.q.plot.x, p.hero.z - p.q.plot.z) > d;
        const to = behind ? goal : side;
        const [hx, hz] = [to.x - p.hero.x, to.z - p.hero.z];
        const h = Math.hypot(hx, hz) || 1;
        const k = Math.min(1, (7 * DT) / h);
        p.hero = { x: p.hero.x + hx * k, z: p.hero.z + hz * k };
        p.tick(7);
      }
      expect(p.won(), `${seed}: ${p.q.count}`).toBe(true);
    }
  });

  it('The Floor Is Lava: the stones shown hold, others don’t, and it can’t be walked round', () => {
    for (const seed of SEEDS) {
      const p = play<LavaFloor>('stones', seed);
      const south = at(p.q, 0, 8);
      p.walk(south);
      p.until(() => p.q.shows < 0);
      const wrong = [0, 1, 2, 3, 4].find((k) => !p.q.way.includes(k))!;
      const spot = (k: number) => p.q.centre(k);
      p.walk({ x: spot(wrong).x, z: spot(wrong).z + 1.5 });
      p.walk(spot(wrong));
      expect(p.log.some((e) => e.e === 'ouch')).toBe(true);
      // Straight onto the last stone from the side: it gives way.
      p.hero = spot(p.q.way.at(-1)!);
      p.tick();
      expect(p.won()).toBe(false);
      p.walk({ x: spot(p.q.way[0]).x, z: south.z });
      for (const k of p.q.way) p.walk(spot(k));
      expect(p.won(), `${seed}`).toBe(true);
    }
  });

  it('The Stone Watcher: seen on the move you’re back at the line; stopping gets you there', () => {
    for (const seed of SEEDS) {
      const p = play<Watcher>('watcher', seed);
      const start = at(p.q, 0, 10.6);
      const goal = at(p.q, 0, -8);
      p.hero = { ...start };
      p.walk(goal, 3);
      expect(p.log.some((e) => e.e === 'put')).toBe(true);
      expect(p.won()).toBe(false);
      for (let t = 0; t < 60 && !p.won(); t += DT) {
        if (p.q.eye === 0) {
          const [dx, dz] = [goal.x - p.hero.x, goal.z - p.hero.z];
          const d = Math.hypot(dx, dz) || 1;
          p.hero = { x: p.hero.x + (dx / d) * 7 * DT, z: p.hero.z + (dz / d) * 7 * DT };
          p.tick(7);
        } else p.tick(0);
      }
      expect(p.won()).toBe(true);
    }
  });

  it('Draw a Star Beast: each beast can be drawn, and each helps in its own way', () => {
    const gifts = ['guardian', 'hardy', 'swift'];
    BEASTS_OF_STARS.forEach((b, k) => {
      const p = play<StarBeast>('stars');
      for (const s of b.way) {
        p.walk(p.q.star(s));
        p.tick();
      }
      expect(p.won()).toBe(true);
      expect(p.q.beast).toBe(k);
      expect(p.log.some((e) => e.e === gifts[k])).toBe(true);
    });
  });

  it('The Dwarves’ Door: two boulders and one hero are enough', () => {
    for (const seed of [1, 2]) {
      const p = play<DwarfDoor>('plates', seed);
      p.tick();
      [0, 1].forEach((r) => {
        const goal = p.q.plates[r];
        for (let t = 0; t < 60 && Math.hypot(p.q.rocks[r].x - goal.x, p.q.rocks[r].z - goal.z) > 0.6; t += DT) {
          const rock = p.q.rocks[r];
          const [dx, dz] = [goal.x - rock.x, goal.z - rock.z];
          const d = Math.hypot(dx, dz);
          const back = { x: rock.x - (dx / d) * 1.3, z: rock.z - (dz / d) * 1.3 };
          const [hx, hz] = [back.x - p.hero.x, back.z - p.hero.z];
          const h = Math.hypot(hx, hz);
          if (h > 0.4) p.hero = { x: back.x, z: back.z }; // (gone round)
          else p.hero = { x: p.hero.x + (dx / d) * 5 * DT, z: p.hero.z + (dz / d) * 5 * DT };
          p.tick(5);
        }
      });
      expect(p.q.down & 3).toBe(3);
      p.hero = { ...p.q.plates[2] };
      p.wait(1.5);
      expect(p.q.opened).toBe(true);
      expect(p.won()).toBe(false);
      // It stays open; one treasure, and only one.
      p.hero = { ...p.q.plot.spots[2] };
      p.wait(1);
      expect(p.q.prompt(p.hero)?.text).toContain(TREASURES[2].name);
      p.press();
      expect(p.won()).toBe(true);
      expect(p.q.prize).toBe(TREASURES[2]);
      p.hero = { ...p.q.plot.spots[0] };
      p.press();
      expect(p.q.prize).toBe(TREASURES[2]);
      expect(p.wins()).toBe(1);
    }
  });
});
