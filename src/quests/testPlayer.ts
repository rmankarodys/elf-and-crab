import { expect } from 'vitest';
import { generateLevel } from '../world/levelgen';
import { ROOMS } from '../world/rooms';
import type { QuestKind } from '../world/plots';
import { mulberry32 } from '../util/rng';
import { QUESTS, type QuestEvent, type SideQuest, type Step } from './index';

// (For the tests only.)
export type Spot = { x: number; z: number };
export const DT = 1 / 60;

/** Somebody playing one quest: walks, stands, presses F. */
export class Player {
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

export const SEEDS = [1, 2, 3, 77, 1234, 99991];
/** The quest as it lies on the first level that has it. */
export const play = <T extends SideQuest>(kind: QuestKind, seed = 1): Player & { q: T } => {
  for (const room of ROOMS) {
    const plot = generateLevel(room, seed).quests?.find((p) => p.kind === kind);
    if (plot) return new Player(new QUESTS[kind].make(plot)) as Player & { q: T };
  }
  throw new Error(`no ${kind} on any level`);
};
export const at = (q: SideQuest, x: number, z: number) => ({ x: q.plot.x + x, z: q.plot.z + z });
