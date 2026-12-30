import { describe, expect, it } from 'vitest';
import { generateLevel } from '../world/levelgen';
import { pastBank } from '../world/river';
import { ROOMS } from '../world/rooms';
import type { QuestKind } from '../world/plots';
import { mulberry32 } from '../util/rng';
import { BELLOWS, Bellows, DRUM, Drummer, FAWN, Fawn, GhostLantern, LANTERN, NEST, Nest, THIEF, Thief } from './fights';
import { QUESTS, type Foe, type QuestEvent, type SideQuest, type Step } from './index';

type Spot = { x: number; z: number };
const DT = 1 / 30;
const SEEDS = [1, 2, 3, 77, 1234, 99991];
const KINDS: QuestKind[] = ['fawn', 'nest', 'lantern', 'drum', 'thief', 'bellows'];
const plot = (k: number, seed: number) => generateLevel(ROOMS[k], seed).quests?.find((q) => q.kind === KINDS[k]);

type Dummy = { -readonly [K in keyof Foe]: Foe[K] } & {
  kind: string;
}

/** Somebody at one of the fights; the foes it calls up only stand there. */
class Fight<T extends SideQuest> {
  readonly q: T;
  hero: Spot;
  fam: Spot | null = null;
  held = false;
  time = 0;
  foes: Dummy[] = [];
  log: QuestEvent[] = [];
  private readonly rng = mulberry32(4);

  constructor(k: number, seed = 1) {
    this.q = new QUESTS[KINDS[k]].make(plot(k, seed)!) as T;
    this.hero = { x: this.q.plot.x, z: this.q.plot.z + 5 };
  }
  tick(): void {
    this.time += DT;
    const i: Step = {
      dt: DT, time: this.time, hero: this.hero, speed: 0, wild: false, fam: this.fam, trots: false, held: this.held, pressed: false, aim: { x: 0, z: -1 }, steer: { x: 0, z: 0 }, foes: [], rng: this.rng,
      spawn: (kind, x, z, hp = 100) => {
        const f: Dummy = { kind, x, z, radius: 0.6, hp, maxHp: hp, alive: true, removed: false, stunned: false, calmed: false, setPosition: (a, b) => void ([f.x, f.z] = [a, b]) };
        this.foes.push(f);
        return f;
      },
    };
    this.log.push(...this.q.step(i));
  }
  wait(s: number, each: () => void = () => {}): this {
    for (let t = 0; t < s && this.q.stage < 2; t += DT) (each(), this.tick());
    return this;
  }
  of(kind: string): Dummy[] {
    return this.foes.filter((f) => f.kind === kind);
  }
  kill(f: Dummy): void {
    f.hp = 0;
    (f as { alive: boolean }).alive = false;
  }
  get won(): boolean {
    return this.q.stage === 2 && this.log.filter((e) => e.e === 'won').length === 1;
  }
}

describe('Fights with a goal', () => {
  it('there is one on each level but the last, on open ground that can be reached', () => {
    ROOMS.forEach((r, k) => {
      for (const seed of SEEDS) {
        const l = generateLevel(r, seed);
        const here = (l.quests ?? []).filter((q) => KINDS.includes(q.kind));
        expect(here.map((q) => q.kind), `${r.name} ${seed}`).toEqual(k < 6 ? [KINDS[k]] : []);
        for (const q of here) {
          expect(l.map.clear(q.x, q.z, Math.min(q.r, 5) - 1), `${r.name} ${seed}`).toBe(true);
          expect(Math.hypot(q.x - l.start.x, q.z - l.start.z)).toBeGreaterThan(12);
          if (l.brook) expect(Math.min(...l.brook.map((b) => Math.hypot(b.x - q.x, b.z - q.z)))).toBeGreaterThan(q.r);
          if (l.river) expect(pastBank(l.river, q.x, q.z)).toBeLessThan(-q.r);
        }
      }
    });
  }, 120000);

  it('The Fawn: left alone with the wolves it bolts, and is back; shielded it holds out', () => {
    const alone = new Fight<Fawn>(0);
    const close = (f: Fight<Fawn>) => () => f.of('direwolf').forEach((w) => ([w.x, w.z] = [f.q.plot.x + 1, f.q.plot.z]));
    for (let n = 0; n < 120 && !alone.q.away; n++) alone.wait(0.1, close(alone));
    expect(alone.q.away).toBeGreaterThan(0);
    expect(alone.q.stage).toBe(1);
    alone.wait(FAWN.gone + 0.2);
    expect(alone.q.away).toBe(0);
    expect(alone.q.heart).toBeGreaterThan(0.9);
    alone.wait(60, close(alone));
    expect(alone.of('direwolf')).toHaveLength(FAWN.most); // (no more and more of them)
    const both = new Fight<Fawn>(0);
    both.fam = { ...both.q.plot };
    both.wait(FAWN.seconds + 2, close(both));
    expect(both.won).toBe(true);
    // The wolves are after it, not the hero.
    const f = new Fight<Fawn>(0).wait(2);
    expect(f.q.lure(f.of('direwolf')[0])).toMatchObject({ x: f.q.plot.x });
    expect(f.q.lure({ ...f.of('direwolf')[0] })).toBeNull();
    // Beating them all is as good.
    for (let n = 0; n < 40 && !f.won; n++) (f.of('direwolf').forEach((w) => f.kill(w)), f.wait(1));
    expect(f.won).toBe(true);
    expect(f.time).toBeLessThan(FAWN.seconds);
  });

  it('The Spiders’ Nest: three sacs, and never too many spiders; the familiar holds one shut', () => {
    const p = new Fight<Nest>(1).wait(40);
    expect(p.of('mark')).toHaveLength(3);
    expect(p.of('spider')).toHaveLength(NEST.most);
    for (let n = 0; n < 20; n++) (p.of('spider').forEach((s) => p.kill(s)), p.wait(7));
    expect(p.of('spider')).toHaveLength(NEST.all);
    expect(p.won).toBe(true); // (its eggs are all out, and beaten)
    const q = new Fight<Nest>(1);
    q.fam = { ...q.q.places[0] };
    q.wait(30);
    expect(q.q.shut).toBe(0);
    expect(q.of('spider').some((s) => s.x === q.q.places[0].x && s.z === q.q.places[0].z)).toBe(false);
    q.of('mark').forEach((m) => q.kill(m));
    q.wait(0.2);
    expect(q.won).toBe(true);
  });

  it('The Ghost’s Lantern: the dead get up in its light; taken, they lie down in yours, for a while', () => {
    const p = new Fight<GhostLantern>(2).wait(0.2);
    const n = p.of('skeleton').length;
    p.kill(p.of('skeleton')[0]);
    p.wait(LANTERN.up + 0.3);
    expect(p.of('skeleton')).toHaveLength(n + 1);
    p.kill(p.of('ghost')[0]);
    p.kill(p.of('skeleton')[1]);
    p.wait(LANTERN.up + 2);
    expect(p.of('skeleton')).toHaveLength(n + 1);
    expect(p.q.who).toBe(1);
    p.hero = { ...p.q.it };
    p.tick();
    expect(p.won).toBe(true);
    p.log = [];
    for (let t = 0; t < LANTERN.lasts + 1; t += DT) p.tick();
    expect(p.log).toContainEqual(expect.objectContaining({ e: 'foes', do: 'stun' }));
    expect(p.q.who).toBe(4);
  });

  it('The Drummer: everyone is faster until he’s stopped, by arrows or by the familiar behind him', () => {
    const p = new Fight<Drummer>(3).wait(3);
    expect(p.log).toContainEqual(expect.objectContaining({ e: 'haste', by: DRUM.by }));
    p.kill(p.of('mark')[0]);
    p.tick();
    expect(p.won).toBe(true);
    p.log = [];
    p.wait(1);
    expect(p.log.some((e) => e.e === 'haste')).toBe(false);
    const q = new Fight<Drummer>(3).wait(1);
    const { x, z, yaw } = { yaw: 0, ...q.q.plot };
    q.fam = { x: x - Math.sin(yaw) * 3.4, z: z - Math.cos(yaw) * 3.4 };
    q.wait(DRUM.grabs + 0.3);
    expect(q.won).toBe(true);
    expect(q.of('mark')[0].removed).toBe(true);
  });

  it('Stop, Thief!: a hero at a run can’t just catch him up, but trips him; he gets away and comes back', () => {
    for (const seed of SEEDS) {
      const p = new Fight<Thief>(4, seed);
      p.hero = { x: p.q.plot.x, z: p.q.plot.z + 9 };
      const chase = () => {
        const [dx, dz] = [p.q.spot.x - p.hero.x, p.q.spot.z - p.hero.z];
        const d = Math.hypot(dx, dz) || 1;
        p.hero = { x: p.hero.x + (dx / d) * Math.min(d, 7.5 * DT), z: p.hero.z + (dz / d) * Math.min(d, 7.5 * DT) };
        const m = p.of('mark').at(-1);
        if (m && p.time % 1.5 < DT) m.hp -= 10;
      };
      p.wait(20, chase);
      expect(p.won, `${seed}`).toBe(true);
    }
    const slow = new Fight<Thief>(4);
    slow.hero = { x: slow.q.plot.x, z: slow.q.plot.z + 9 };
    for (let n = 0; n < 200 && slow.q.does !== 'gone'; n++) slow.wait(0.1);
    expect(slow.q.does).toBe('gone');
    expect(slow.log.filter((e) => e.e === 'coins')).toHaveLength(THIEF.drops);
    slow.wait(THIEF.back + 0.5);
    expect(['waits', 'runs']).toContain(slow.q.does);
  });

  it('The Great Bellows: twenty seconds at the wheel in all, quicker with two', () => {
    const p = new Fight<Bellows>(5);
    p.hero = { ...p.q.handle };
    p.held = true;
    p.wait(8);
    const half = p.q.shut;
    p.held = false;
    p.wait(5);
    expect(p.q.shut).toBe(half); // (it stays where it was)
    p.held = true;
    p.wait(BELLOWS.seconds);
    expect(p.won).toBe(true);
    const q = new Fight<Bellows>(5);
    q.hero = { ...q.q.handle };
    q.fam = { ...q.q.handle };
    q.held = true;
    q.wait(60);
    expect(q.won).toBe(true);
    expect(q.time).toBeLessThan(BELLOWS.seconds * 0.75);
    const idle = new Fight<Bellows>(5).wait(120, function () {});
    expect(idle.of('fire').length).toBeLessThanOrEqual(BELLOWS.all);
  });
});
