import { ico } from '../icons';
import * as THREE from 'three';
import { beam, box, ease, either, near, ownMatte, part, q2, ring, SideQuest, thing, Treads, tube, type QuestEvent, type Spot, type Step, weld } from './kit';
import type { QuestPlot } from '../world/plots';

/** Q14 The Goblin's Race: through the gates in order, any way you like, before the goblin. Lose, and it only laughs: again! */
export const RACE = { goblin: 6.3, gate: 3, every: 13 };

export class Race extends SideQuest {
  /** Seconds since the call (−3 … 0: counting down); −9: not running. */
  clock = -9;
  /** The next gate, and how far the goblin is (m). */
  gate = 0;
  run = 0;
  tries = 0;
  readonly gates: Spot[] = [];
  private readonly way: { x: number; z: number; d: number }[] = [];
  private readonly length: number;
  private readonly goblin: THREE.Group;
  private readonly legs: THREE.Mesh[] = [];
  private readonly posts: { group: THREE.Group; light: THREE.Sprite; mat: THREE.MeshStandardMaterial }[] = [];
  private shown = 0;

  constructor(plot: QuestPlot) {
    super(plot);
    let d = 0;
    plot.path.forEach((p, k) => {
      const a = plot.path[Math.max(0, k - 1)];
      d += Math.hypot(p.x - a.x, p.z - a.z);
      this.way.push({ ...p, d });
    });
    this.length = d;
    const n = Math.max(4, Math.round(d / RACE.every));
    for (let k = 1; k <= n; k++) this.gates.push(this.along((d * k) / n));
    this.gates.forEach((g, k) => {
      const before = this.along((d * (k + 1)) / n - 2);
      const last = k === n - 1;
      const mat = ownMatte(last ? 0xffd34d : 0xff8a3c, 0.3);
      const light = beam(last ? 0xffd34d : 0xffa050);
      const group = thing(...weld(
        part(tube(0.12, 0.16, 3.2, 7), 0x6a4a2c, -2.1, 1.6, 0), part(tube(0.12, 0.16, 3.2, 7), 0x6a4a2c, 2.1, 1.6, 0), part(box(4.4, 0.5, 0.08), mat, 0, 3.1, 0),
        part(new THREE.ConeGeometry(0.3, 0.6, 3).rotateX(Math.PI), mat, -1.2, 2.6, 0), part(new THREE.ConeGeometry(0.3, 0.6, 3).rotateX(Math.PI), mat, 1.2, 2.6, 0),
      ), light);
      group.rotation.y = Math.atan2(g.x - before.x, g.z - before.z);
      this.posts.push({ group: this.put(group, g), light, mat });
    });
    const skin = 0x6fae3e;
    const body = new THREE.Group();
    body.add(...weld(
      part(new THREE.SphereGeometry(0.3, 10, 8).scale(1, 1.1, 0.8), 0xc0482c, 0, 0.75, 0), part(new THREE.SphereGeometry(0.28, 12, 9), skin, 0, 1.25, 0.02),
      part(new THREE.ConeGeometry(0.09, 0.45, 5).rotateZ(Math.PI / 2 - 0.2), skin, -0.42, 1.32, 0), part(new THREE.ConeGeometry(0.09, 0.45, 5).rotateZ(-Math.PI / 2 + 0.2), skin, 0.42, 1.32, 0),
      part(new THREE.ConeGeometry(0.06, 0.22, 5).rotateX(Math.PI / 2), 0x5a9630, 0, 1.22, 0.34), part(new THREE.SphereGeometry(0.055, 7, 6), 0xfff2a0, -0.1, 1.32, 0.23), part(new THREE.SphereGeometry(0.055, 7, 6), 0xfff2a0, 0.1, 1.32, 0.23),
      part(box(0.6, 0.12, 0.1), 0xf0e8d0, 0, 1.45, 0.16),
    ));
    for (const s of [-1, 1]) {
      const leg = part(tube(0.08, 0.1, 0.5, 6).translate(0, -0.25, 0), skin, s * 0.14, 0.5, 0);
      this.legs.push(leg);
      body.add(leg);
    }
    this.goblin = this.put(thing(body), this.at(1.6, 0));
    this.put(ring(3, 0xffd34d, 0.25, 0.6), plot);
  }

  private along(d: number): Spot {
    let k = 0;
    while (k < this.way.length - 2 && this.way[k + 1].d < d) k++;
    const [a, b] = [this.way[k], this.way[k + 1] ?? this.way[k]];
    const t = Math.max(0, Math.min(1, (d - a.d) / (b.d - a.d || 1)));
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
  }

  step(i: Step): QuestEvent[] {
    if (this.stage === 2) return [];
    if (this.stage === 0) {
      if (near(i.hero, this.plot, this.plot.r + 2)) this.stage = 1;
      return [];
    }
    if (this.clock < -8) {
      if (!i.pressed || !near(i.hero, this.plot, 3.4)) return [];
      this.clock = -3;
      this.gate = this.run = 0;
      return [{ e: 'toast', text: `${ico('quests/race')} Ready…` }, { e: 'note', n: 1 }];
    }
    const out: QuestEvent[] = [];
    const was = this.clock;
    this.clock += i.dt;
    if (this.clock < 0) {
      if (Math.floor(was) !== Math.floor(this.clock)) out.push({ e: 'note', n: 1 });
      if (!near(i.hero, this.plot, 4.2)) {
        this.clock = -9;
        out.push({ e: 'toast', text: '👺 “Hey! No early start!”' });
      }
      return out;
    }
    if (was < 0) out.push({ e: 'banner', text: `${ico('quests/race')} Go!` }, { e: 'note', n: 6 });
    // It sets off with a stumble, and goes a little easier on whoever has lost a few times.
    const pace = RACE.goblin * Math.max(0.8, 1 - this.tries * 0.05);
    if (this.clock > 0.7) this.run = Math.min(this.length, this.run + pace * i.dt);
    if (near(i.hero, this.gates[this.gate], RACE.gate)) {
      out.push({ e: 'note', n: Math.min(7, this.gate + 1) }, { e: 'burst', ...this.gates[this.gate], color: 0xffc050 });
      if (++this.gate === this.gates.length) return this.win(...out, { e: 'toast', text: `🥇 ${this.clock.toFixed(1)} seconds! The goblin wants to know your secret` });
    }
    if (this.run >= this.length) {
      this.clock = -9;
      this.tries++;
      this.run = 0;
      out.push({ e: 'toast', text: '👺 “Too slow! Again, again!”' }, { e: 'sound', name: 'fizzle' });
    }
    return out;
  }

  tuple(): number[] {
    return [q2(this.clock), this.gate, q2(this.run)];
  }
  read(t: readonly number[]): void {
    [this.clock, this.gate, this.run] = t;
  }
  draw(dt: number, time: number): void {
    const going = this.clock > 0.7 && this.stage < 2;
    this.shown = Math.abs(this.run - this.shown) > 8 ? this.run : ease(this.shown, this.run, dt, 20);
    const at = this.run > 0 ? this.along(this.shown) : this.stage === 2 ? this.gates[this.gates.length - 1] : this.at(1.6, 0);
    const p = this.goblin.position;
    const [dx, dz] = [at.x - p.x, at.z - p.z];
    p.x = at.x;
    p.z = at.z;
    if (Math.hypot(dx, dz) > 0.02 && going) this.goblin.rotation.y = Math.atan2(dx, dz);
    this.goblin.children[0].position.y = going ? Math.abs(Math.sin(time * 14)) * 0.16 : Math.abs(Math.sin(time * 4)) * 0.1;
    this.legs.forEach((l, s) => (l.rotation.x = going ? Math.sin(time * 14 + s * Math.PI) * 0.9 : 0));
    const on = this.clock > -8 && this.stage === 1;
    this.posts.forEach((g, k) => {
      g.light.visible = on && k === this.gate;
      g.mat.emissiveIntensity = on && k === this.gate ? 0.9 + Math.sin(time * 8) * 0.3 : k < this.gate ? 0.05 : 0.25;
    });
  }
  line(): string {
    if (this.stage === 2) return 'Fastest feet in the Flooded Hall';
    return this.clock > -8 ? `Through the gates! ${this.gate} of ${this.gates.length}` : 'A goblin wants to race you';
  }
  override prompt(hero: Spot): { text: string } | null {
    return this.stage === 1 && this.clock < -8 && near(hero, this.plot, 3.4) ? { text: 'Race the goblin' } : null;
  }
  /** Where to run next. */
  get goal(): Spot | null {
    return this.stage === 1 && this.clock > 0 ? this.gates[this.gate] : null;
  }
}

/** Q15 Gone Fishing: wait for the float to dip, strike, then reel in when it rests and give line when it pulls. */
export const ROD = { bite: 1.3, reel: 0.3, strain: 0.62, rest: 0.75, pull: 0.55 };
const CATCH = ['👢 An old boot. Somebody will miss it', '🐟 A silver fish!', '🐡 The big one! It looks as surprised as you'];
type RodPhase = 'idle' | 'wait' | 'bite' | 'fight';
const ROD_PHASES: RodPhase[] = ['idle', 'wait', 'bite', 'fight'];

export class Fishing extends SideQuest {
  phase: RodPhase = 'idle';
  caught = 0;
  /** How far in it is, and how taut the line, 0–1. */
  reeled = 0;
  taut = 0;
  /** It's pulling away right now. */
  pulling = false;
  private t = 0;
  private due = 0;
  private float: Spot;
  private readonly bob: THREE.Group;
  private readonly fish: THREE.Group;
  private readonly rings: THREE.Mesh[] = [];
  private readonly trophies: THREE.Group[] = [];

  constructor(plot: QuestPlot) {
    super(plot);
    this.float = this.at(0, 0);
    const water = new THREE.MeshStandardMaterial({ color: 0x1b6f86, roughness: 0.15, metalness: 0.1, emissive: 0x0c3c4c, emissiveIntensity: 0.7 });
    const pool = part(new THREE.CircleGeometry(3, 32).rotateX(-Math.PI / 2), water, 0, 0.1, 0);
    pool.castShadow = false;
    const rim: THREE.Mesh[] = [];
    for (let k = 0; k < 16; k++) rim.push(part(box(1.15, 0.42, 0.6).rotateY(-k * (Math.PI / 8) + Math.PI / 2), k % 3 ? 0x6f7a78 : 0x5d6967, Math.cos((k * Math.PI) / 8) * 3.15, 0.2, Math.sin((k * Math.PI) / 8) * 3.15));
    this.put(thing(pool, ...weld(...rim)), plot);
    this.solids.push({ x: plot.x, z: plot.z, radius: 3.35 });
    this.bob = this.put(thing(part(new THREE.SphereGeometry(0.17, 10, 8), 0xf04030, 0, 0.05, 0), part(new THREE.SphereGeometry(0.15, 10, 8), 0xffffff, 0, -0.04, 0), part(tube(0.02, 0.02, 0.35, 5), 0x2a2020, 0, 0.3, 0)), plot);
    this.fish = this.put(thing(part(new THREE.SphereGeometry(0.4, 12, 8).scale(0.4, 0.3, 1), 0x0c3038), part(new THREE.ConeGeometry(0.2, 0.35, 4).rotateX(Math.PI / 2).scale(0.4, 1, 1), 0x0c3038, 0, 0, -0.5)), plot, 0.12);
    for (let k = 0; k < 2; k++) this.rings.push(this.put(ring(0.5, 0xd8f6ff, 0.06, 0.6), plot, 0.14));
    // The catch, laid out on the rim.
    const boot = thing(part(box(0.26, 0.5, 0.3), 0x5a3b26, 0, 0.3, 0), part(box(0.26, 0.22, 0.55), 0x4a2f1e, 0, 0.12, 0.15));
    const fishy = (s: number, c: number) => thing(part(new THREE.SphereGeometry(0.35 * s, 12, 8).scale(0.45, 0.6, 1), c, 0, 0.25 * s, 0), part(new THREE.ConeGeometry(0.22 * s, 0.35 * s, 4).rotateX(Math.PI / 2), c, 0, 0.25 * s, -0.42 * s), part(new THREE.SphereGeometry(0.05 * s, 6, 5), 0x101010, 0.13 * s, 0.32 * s, 0.2 * s));
    [boot, fishy(1, 0xb8ccd6), fishy(1.9, 0xffb040)].forEach((o, k) => this.trophies.push(this.put(o, this.at(4.3, -1.4 + k * 1.3), 0)));
  }

  private go(p: RodPhase): void {
    this.phase = p;
    this.t = 0;
  }

  step(i: Step): QuestEvent[] {
    if (this.stage === 2) return [];
    const by = near(i.hero, this.plot, 5.2);
    if (this.stage === 0) {
      if (near(i.hero, this.plot, this.plot.r + 1)) this.stage = 1;
      return [];
    }
    this.t += i.dt;
    if (!by && this.phase !== 'idle') {
      this.go('idle');
      return [];
    }
    switch (this.phase) {
      case 'idle': {
        if (!i.pressed || !by || this.t < 0.4) return [];
        const a = Math.atan2(i.hero.x - this.plot.x, i.hero.z - this.plot.z);
        this.float = this.at(Math.sin(a) * 0.9, Math.cos(a) * 0.9);
        this.due = 1.8 + i.rng() * 2.6;
        this.go('wait');
        return [{ e: 'sound', name: 'whoosh' }];
      }
      case 'wait':
        if (i.pressed && this.t > 0.4) {
          this.go('idle');
          return [{ e: 'toast', text: `${ico('quests/fishing')} Too soon! Wait until the float goes under` }];
        }
        if (this.t < this.due) return [];
        this.go('bite');
        return [{ e: 'sound', name: 'splash' }, { e: 'note', n: 6 }];
      case 'bite':
        if (i.pressed) {
          this.reeled = 0.15;
          this.taut = 0.3;
          this.pulling = false;
          this.due = 1.2;
          this.go('fight');
          return [{ e: 'toast', text: `${ico('quests/fishing')} Got it! Reel while it rests, let go when it pulls` }];
        }
        if (this.t < ROD.bite) return [];
        this.go('idle');
        return [{ e: 'toast', text: `${ico('quests/fishing')} It got away. Try again` }];
      case 'fight': {
        const wild = this.caught * 0.28; // (the boot hardly pulls, the big one does)
        if (this.t > this.due) {
          this.pulling = !this.pulling;
          this.t = 0;
          this.due = this.pulling ? 0.7 + wild + i.rng() * 0.4 : 1 + i.rng() * 0.8;
          if (this.pulling) return [{ e: 'sound', name: 'splash' }];
        }
        if (i.held) {
          this.reeled += ROD.reel * i.dt * (this.pulling ? 0.3 : 1);
          this.taut += ROD.strain * i.dt * (this.pulling ? 1.3 + wild : 0.35);
        } else {
          this.taut -= ROD.rest * i.dt * (this.pulling ? 0.5 : 1);
          this.reeled -= ROD.pull * i.dt * (this.pulling ? 0.2 : 0.02);
        }
        this.taut = Math.max(0, this.taut);
        this.reeled = Math.max(0, this.reeled);
        if (this.taut >= 1) {
          this.go('idle');
          return [{ e: 'sound', name: 'pop' }, { e: 'toast', text: `${ico('quests/fishing')} Snap! Let go when it pulls` }];
        }
        if (this.reeled < 1) return [];
        const out: QuestEvent[] = [{ e: 'toast', text: CATCH[this.caught] }, { e: 'note', n: 4 + this.caught }, { e: 'burst', ...this.float, color: 0x9fe8ff }];
        this.caught++;
        this.go('idle');
        return this.caught === 3 ? this.win(...out) : out;
      }
    }
  }

  tuple(): number[] {
    return [ROD_PHASES.indexOf(this.phase), this.caught, q2(this.reeled), q2(this.taut), this.pulling ? 1 : 0, q2(this.float.x), q2(this.float.z)];
  }
  read(t: readonly number[]): void {
    this.phase = ROD_PHASES[t[0]] ?? 'idle';
    [, this.caught, this.reeled, this.taut] = t;
    this.pulling = t[4] === 1;
    this.float = { x: t[5], z: t[6] };
  }
  draw(dt: number, time: number): void {
    const out = this.phase !== 'idle';
    this.bob.visible = out;
    const wild = this.phase === 'fight' ? (this.pulling ? 0.35 : 0.12) : 0;
    this.bob.position.set(this.float.x + Math.sin(time * 9) * wild, (this.phase === 'bite' ? -0.06 : 0.16) + Math.sin(time * 3) * 0.03, this.float.z + Math.cos(time * 7) * wild);
    // The shadow circles, comes nearer, bites.
    const a = time * (this.pulling ? 3 : 0.7);
    const near_ = this.phase === 'bite' || this.phase === 'fight' ? 0.4 : this.phase === 'wait' ? 1.1 : 1.7;
    const c = out ? this.float : this.plot;
    const f = this.fish.position;
    f.x = ease(f.x, c.x + Math.cos(a) * near_, dt, 3);
    f.z = ease(f.z, c.z + Math.sin(a) * near_, dt, 3);
    this.fish.rotation.y = -a;
    this.fish.scale.setScalar(0.8 + this.caught * 0.45);
    this.fish.visible = this.stage < 2;
    this.rings.forEach((r, k) => {
      const t = (time * (this.pulling ? 2 : 0.6) + k / 2) % 1;
      r.visible = out;
      r.position.set(this.bob.position.x, 0.14, this.bob.position.z);
      r.scale.setScalar(0.4 + t * 2);
      (r.material as THREE.MeshBasicMaterial).opacity = 0.5 * (1 - t);
    });
    this.trophies.forEach((o, k) => (o.visible = k < this.caught));
  }
  line(): string {
    if (this.stage === 2) return 'A boot, a fish and a very big fish';
    if (this.phase === 'bite') return 'Now! It bites!';
    if (this.phase === 'fight') return this.pulling ? 'It pulls! Let go!' : 'Reel it in!';
    return this.phase === 'wait' ? 'Wait for the float to go under…' : `Fish in the old pool · ${this.caught} of 3`;
  }
  override prompt(hero: Spot): { text: string; progress?: number } | null {
    if (this.stage !== 1 || !near(hero, this.plot, 5.2)) return null;
    if (this.phase === 'idle') return { text: 'Cast the line' };
    if (this.phase === 'fight') return { text: this.pulling ? `Let go! (line ${Math.round(this.taut * 100)}%)` : `Hold to reel (line ${Math.round(this.taut * 100)}%)`, progress: this.reeled };
    return { text: this.phase === 'bite' ? 'Strike!' : 'Wait…' };
  }
}

/**
 * Q16 The Old Waterworks, in the Pump House: step on a plate to turn its pipe; lead the water across to
 * the drain. Then the room beyond runs dry and its sluice goes up. Three rooms, each with more pipes.
 */
const STEP = 3.3;
/** Sides: 0 north, 1 east, 2 south, 3 west. A pipe joins two: straight 0–2, elbow 0–1, turned clockwise. */
const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;
export const pipeSides = (bent: boolean, turn: number): [number, number] => [turn % 4, (turn + (bent ? 1 : 2)) % 4];

/** One room's pipes: how many, the rows the water comes in at (west) and has to go out at (east), and ways it might run. */
interface Pool {
  cols: number;
  rows: number;
  from: number;
  to: number;
  ways: number[][];
}
export const POOL: Pool[] = [
  { cols: 2, rows: 2, from: 1, to: 0, ways: [[2, 0, 1], [2, 3, 1]] },
  { cols: 3, rows: 2, from: 0, to: 1, ways: [[0, 3, 4, 5], [0, 1, 4, 5], [0, 1, 2, 5], [0, 3, 4, 1, 2, 5]] },
  { cols: 3, rows: 3, from: 1, to: 1, ways: [[3, 0, 1, 4, 5], [3, 6, 7, 4, 5], [3, 4, 1, 2, 5], [3, 4, 7, 8, 5], [3, 0, 1, 2, 5], [3, 6, 7, 8, 5], [3, 0, 1, 4, 7, 8, 5], [3, 6, 7, 4, 1, 2, 5]] },
];

/** Which plates the water reaches, and whether it gets out east where it should. */
export function flow(pool: Pool, bent: readonly boolean[], turns: readonly number[]): { wet: number[]; through: boolean } {
  const { cols, rows } = pool;
  const wet: number[] = [];
  let [c, r, from] = [0, pool.from, 3];
  for (;;) {
    if (c === cols && r === pool.to) return { wet, through: true };
    if (c < 0 || r < 0 || c >= cols || r >= rows) return { wet, through: false };
    const k = r * cols + c;
    const s = pipeSides(bent[k], turns[k]);
    if (!s.includes(from) || wet.includes(k)) return { wet, through: false };
    wet.push(k);
    const to = s[0] === from ? s[1] : s[0];
    c += DIRS[to][0];
    r += DIRS[to][1];
    from = (to + 2) % 4;
  }
}

/** One room's pipes as they lie, for `seed`: never right to begin with. */
function lay(pool: Pool, seed: number): { bent: boolean[]; turns: number[] } {
  const { cols, rows, ways } = pool;
  const way = ways[seed % ways.length];
  const dir = (a: number, b: number) => DIRS.findIndex(([x, z]) => x === (b % cols) - (a % cols) && z === Math.floor(b / cols) - Math.floor(a / cols));
  const bent: boolean[] = [];
  const turns = Array.from({ length: cols * rows }, (_, k) => {
    const at = way.indexOf(k);
    const sides = at < 0 ? [] : [at ? dir(k, way[at - 1]) : 3, at < way.length - 1 ? dir(k, way[at + 1]) : 1];
    bent[k] = at < 0 ? (seed + k) % 2 === 0 : (sides[0] + sides[1]) % 2 === 1;
    const right = at < 0 ? 0 : [0, 1, 2, 3].find((t) => pipeSides(bent[k], t).every((d) => sides.includes(d)))!;
    return (right + 1 + ((seed >> k % 5) + k) % 3) % 4;
  });
  while (flow(pool, bent, turns).through) turns[way[0]] = (turns[way[0]] + 1) % 4;
  return { bent, turns };
}

/** How far north of a room's middle its sluice is, and the middle of what it holds back. */
const SLUICE = 9;
const BEYOND = 18;

export class Pipes extends SideQuest {
  /** Each room's pipes. */
  readonly pools: { bent: boolean[]; turns: number[]; centres: Spot[]; treads: Treads }[] = [];
  /** So many rooms' water runs. */
  solved = 0;
  private readonly plates: { pipe: THREE.Group; mat: THREE.MeshStandardMaterial; shown: number }[][] = [];
  private readonly gates: { bars: THREE.Group; flood: THREE.Mesh; solids: { x: number }[] }[] = [];
  private readonly wheel: THREE.Group;
  private readonly water = ownMatte(0x3ab6e8, 0.7);

  constructor(plot: QuestPlot) {
    super(plot);
    // (The puzzles come from where they lie: the same on both screens.)
    const seed = Math.abs(Math.round(plot.x * 7 + plot.z * 13 + plot.path[0].z));
    POOL.forEach((pool, n) => {
      const mid = plot.spots[n];
      const { bent, turns } = lay(pool, seed + n * 5);
      const at = (c: number, r: number): Spot => ({ x: mid.x + (c - (pool.cols - 1) / 2) * STEP, z: mid.z + (r - (pool.rows - 1) / 2) * STEP });
      const centres = turns.map((_, k) => at(k % pool.cols, Math.floor(k / pool.cols)));
      this.pools.push({ bent, turns, centres, treads: new Treads() });
      this.plates.push(centres.map((p, k) => {
        const mat = ownMatte(0x9a7a4a, 0);
        const pipe = new THREE.Group();
        const arm = (d: number) => {
          const a = part(box(0.5, 0.34, 1.3), mat, DIRS[d][0] * 0.62, 0.3, DIRS[d][1] * 0.62);
          if (d % 2) a.rotation.y = Math.PI / 2;
          return a;
        };
        const s = pipeSides(bent[k], 0);
        pipe.add(...weld(arm(s[0]), arm(s[1]), part(tube(0.36, 0.36, 0.4, 10), mat, 0, 0.3, 0)));
        this.put(thing(part(box(2.5, 0.16, 2.5), 0x59645f, 0, 0.06, 0), pipe), p);
        return { pipe, mat, shown: turns[k] };
      }));
      // Where the water comes from, and the drain it has to reach.
      const [from, to] = [at(-0.9, pool.from), at(pool.cols - 0.1, pool.to)];
      this.put(thing(part(box(1.2, 1.5, 1.6), 0x4c5753, 0, 0.75, 0), part(box(1.1, 0.36, 0.5), this.water, 0.85, 0.3, 0)), from);
      this.put(thing(...weld(part(tube(0.85, 0.95, 0.5, 12), 0x4c5753, 0, 0.25, 0), part(tube(0.62, 0.62, 0.04, 12), 0x0c1418, 0, 0.52, 0), part(box(1.3, 0.06, 0.1), 0xc09040, 0, 0.56, 0), part(box(0.1, 0.06, 1.3), 0xc09040, 0, 0.56, 0))), to);
      this.solids.push({ ...from, radius: 0.9 }, { ...to, radius: 0.9 });
      // The sluice, and the water it holds back.
      const bars = new THREE.Group();
      bars.add(...weld(...[-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4].map((x) => part(box(0.62, 2.6, 0.22), 0x6a5a40, x, 1.3, 0)), part(box(6, 0.24, 0.34), 0x3a3b40, 0, 0.6, 0), part(box(6, 0.24, 0.34), 0x3a3b40, 0, 2.1, 0)));
      this.put(thing(bars), { x: mid.x, z: mid.z - SLUICE });
      const flood = new THREE.Mesh(new THREE.PlaneGeometry(18, n === 2 ? 16 : 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1f7f9c, emissive: 0x0d4a60, emissiveIntensity: 0.6, transparent: true, opacity: 0.82, roughness: 0.15 }));
      this.put(flood, { x: mid.x, z: mid.z - BEYOND - (n === 2 ? 1 : 0) }, 1.1);
      const solids = [-2.2, 0, 2.2].map((x) => ({ x: mid.x + x, z: mid.z - SLUICE, radius: 1.25 }));
      this.solids.push(...solids);
      this.gates.push({ bars, flood, solids });
    });
    const spokes: THREE.Mesh[] = [part(new THREE.TorusGeometry(2.1, 0.16, 6, 24), 0x7a5430)];
    for (let k = 0; k < 10; k++) spokes.push(part(box(0.9, 0.6, 0.6).translate(0, 2.1, 0).rotateZ((k * Math.PI) / 5), 0x8b6238), part(box(0.13, 2.1, 0.13).translate(0, 1.05, 0).rotateZ((k * Math.PI) / 5), 0x6a4626));
    this.wheel = new THREE.Group();
    this.wheel.position.y = 2;
    this.wheel.add(...weld(...spokes));
    const at = plot.path[0];
    this.put(thing(this.wheel, part(box(0.4, 2.2, 0.4), 0x4c5753, 0, 1.1, -0.7), part(tube(0.2, 0.2, 1.4, 8).rotateX(Math.PI / 2), 0x3a3b40, 0, 2, -0.2)), at);
    this.solids.push({ ...at, radius: 1.6 });
  }

  override get next(): Spot {
    return this.plot.spots[Math.min(this.solved, POOL.length - 1)];
  }

  private open(n: number): void {
    this.solved = n;
    for (let k = 0; k < n; k++) this.unblock(this.gates[k].solids);
  }

  step(i: Step): QuestEvent[] {
    if (this.stage === 2) return [];
    if (this.stage === 0) {
      if (!either(i, this.plot, this.plot.r + 1)) return [];
      this.stage = 1;
    }
    const out: QuestEvent[] = [];
    const n = this.solved;
    const [pool, { bent, turns, centres, treads }] = [POOL[n], this.pools[n]];
    for (const k of treads.step(i, centres, 0.95)) {
      const before = flow(pool, bent, turns).wet.length;
      turns[k] = (turns[k] + 1) % 4;
      const f = flow(pool, bent, turns);
      out.push({ e: 'sound', name: 'clang' });
      if (f.through) {
        const mid = this.plot.spots[n];
        this.open(n + 1);
        out.push({ e: 'sound', name: 'splash' }, { e: 'sound', name: 'door' }, { e: 'burst', x: mid.x, z: mid.z - SLUICE + 1.5, color: 0x7fdcff, big: true });
        if (this.solved === POOL.length) return this.win(...out);
        return [...out, { e: 'note', n: 6 + n }, { e: 'toast', text: `${ico('quests/pipes')} The next room runs dry. Its sluice goes up!` }];
      }
      if (f.wet.length > before) out.push({ e: 'note', n: f.wet.length });
    }
    return out;
  }

  tuple(): number[] {
    return [this.solved, ...this.pools.flatMap((p) => p.turns)];
  }
  read(t: readonly number[]): void {
    if (t[0] !== this.solved) this.open(t[0]);
    let i = 1;
    for (const p of this.pools) for (let k = 0; k < p.turns.length; k++) p.turns[k] = t[i++];
  }
  draw(dt: number, time: number): void {
    this.plates.forEach((plates, n) => {
      const { bent, turns } = this.pools[n];
      const wet = n <= this.solved ? flow(POOL[n], bent, turns).wet : [];
      plates.forEach((p, k) => {
        let d = (turns[k] - p.shown) % 4;
        if (d < 0) d += 4;
        p.shown += d * (1 - Math.exp(-12 * dt));
        p.pipe.rotation.y = -p.shown * (Math.PI / 2);
        const on = wet.includes(k);
        p.mat.color.setHex(on ? 0x3ab6e8 : 0x9a7a4a);
        p.mat.emissive.setHex(on ? 0x2a9ad0 : 0);
        p.mat.emissiveIntensity = on ? 0.6 + Math.sin(time * 5 - wet.indexOf(k)) * 0.2 : 0;
      });
    });
    this.gates.forEach((g, n) => {
      const open = n < this.solved;
      g.bars.position.y = ease(g.bars.position.y, open ? 2.7 : 0, dt, 2.5);
      g.flood.position.y = ease(g.flood.position.y, open ? -0.3 : 1.1 + Math.sin(time * 1.3 + n) * 0.04, dt, 1.2);
      g.flood.visible = g.flood.position.y > 0;
    });
    if (this.stage === 2) this.wheel.rotation.z -= dt * 1.6;
  }
  line(): string {
    return this.stage === 2 ? 'The great wheel turns again. There’s a way out behind it' : `Step on the plates to turn the pipes: lead the water to the drain · room ${this.solved + 1} of 3`;
  }
}
