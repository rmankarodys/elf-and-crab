import { ico } from '../icons';
import * as THREE from 'three';
import { beam, box, ease, glow, matte, near, part, q2, ring, SideQuest, thing, Treads, tube, type QuestEvent, type Spot, type Step, weld } from './kit';
import type { QuestPlot } from '../world/plots';

/** Q10 The Last Flame: carry fire from the brazier to four cold lamps before it burns down; a lit lamp feeds it again. */
export const FLAME = { burns: 11, gust: 0.22, reach: 1.9 };

export class LastFlame extends SideQuest {
  /** What's left of the flame each carries, 0–1: the hero's, the familiar's. */
  fuel: [number, number] = [0, 0];
  /** Bit k: lamp k burns. */
  lit = 0;
  private wasWild = false;
  private pulse = 0;
  private readonly who: [Spot | null, Spot | null] = [null, null];
  private readonly lamps: { fire: THREE.Group; beam: THREE.Sprite }[] = [];
  private readonly carried: THREE.Group[] = [];

  constructor(plot: QuestPlot) {
    super(plot);
    this.put(thing(part(tube(0.9, 0.5, 0.5, 10), 0x4a4650, 0, 0.95, 0), part(tube(0.16, 0.3, 0.75, 8), 0x3a3640, 0, 0.37, 0), fire(1.1, 1.2)), plot);
    this.solids.push({ x: plot.x, z: plot.z, radius: 0.8 });
    for (const p of plot.spots) {
      const flame = fire(0.7, 1.75);
      const b = beam(0x8fb6ff);
      this.put(thing(part(tube(0.12, 0.3, 1.5, 7), 0x57525e, 0, 0.75, 0), part(tube(0.42, 0.2, 0.25, 8), 0x6a6472, 0, 1.6, 0), flame, b), p);
      this.solids.push({ ...p, radius: 0.4 });
      // (An old artifact: its circle still holds a little mana.)
      this.put(ring(0.95, 0x7fa8ff, 0.09, 0.7), p, 0.06);
      this.put(ring(0.7, 0x7fa8ff, 0.04, 0.5), p, 0.06);
      this.lamps.push({ fire: flame, beam: b });
    }
    for (let k = 0; k < 2; k++) this.carried.push(this.put(thing(fire(0.55, 0)), plot, 2.6));
  }

  get count(): number {
    return [0, 1, 2, 3].filter((k) => this.lit & (1 << k)).length;
  }

  step(i: Step): QuestEvent[] {
    const out: QuestEvent[] = [];
    if (this.stage === 2) return out;
    if (this.stage === 0 && near(i.hero, this.plot, this.plot.r + 2)) this.stage = 1;
    const gust = i.wild && !this.wasWild;
    this.wasWild = i.wild;
    [i.hero, i.fam].forEach((at, w) => {
      this.who[w] = at;
      if (!at) return void (this.fuel[w] = 0);
      const had = this.fuel[w];
      let left = Math.max(0, had - i.dt / FLAME.burns - (w === 0 && gust && had ? FLAME.gust : 0));
      if (had && !left) out.push({ e: 'sound', name: 'fizzle' }, { e: 'toast', text: `${ico('quests/flame')} The flame went out. Back to a fire` });
      if (near(at, this.plot, FLAME.reach) || this.plot.spots.some((p, k) => this.lit & (1 << k) && near(at, p, FLAME.reach))) {
        if (!left) out.push({ e: 'sound', name: 'whoosh' });
        left = 1;
        if (this.stage === 0) this.stage = 1;
      }
      this.fuel[w] = left;
      if (!left) return;
      this.plot.spots.forEach((p, k) => {
        if (this.lit & (1 << k) || !near(at, p, FLAME.reach)) return;
        this.lit |= 1 << k;
        this.fuel[w] = 1;
        out.push({ e: 'note', n: this.count + 1 }, { e: 'burst', ...p, color: 0xffa040 }, { e: 'foes', ...p, r: 12, do: 'scare', s: 4 });
      });
    });
    // A lit lamp is a safe place: nothing dead comes near it.
    this.pulse += i.dt;
    if (this.pulse > 0.7) {
      this.pulse = 0;
      this.plot.spots.forEach((p, k) => {
        if (this.lit & (1 << k) && near(i.hero, p, 9)) out.push({ e: 'foes', ...p, r: 8, do: 'scare', s: 1.2 });
      });
    }
    if (this.count < this.plot.spots.length) return out;
    this.fuel = [0, 0];
    // By the old lamps' light the dead remember they are at rest: down here, and round the door above.
    return this.win(...out, ...this.plot.spots.map((p): QuestEvent => ({ e: 'foes', ...p, r: 24, do: 'calm', s: 40 })), { e: 'foes', x: this.plot.x, z: this.plot.z, r: 60, do: 'calm', s: 90 });
  }

  /** How bright it is round `at`: by the flames carried there, 0–1. */
  light(at: Spot): number {
    if (this.stage === 2) return 1;
    return Math.max(0.14, ...this.fuel.map((f, w) => (f && near(this.who[w], at, 9) ? 0.4 + f * 0.6 : 0)));
  }

  tuple(): number[] {
    const [h, f] = this.who;
    return [this.lit, q2(this.fuel[0]), q2(this.fuel[1]), q2(h?.x ?? 0), q2(h?.z ?? 0), q2(f?.x ?? 0), q2(f?.z ?? 0)];
  }
  read(t: readonly number[]): void {
    this.lit = t[0];
    this.fuel = [t[1], t[2]];
    this.who[0] = { x: t[3], z: t[4] };
    this.who[1] = { x: t[5], z: t[6] };
  }
  draw(dt: number, time: number): void {
    this.lamps.forEach((l, k) => {
      const on = !!(this.lit & (1 << k));
      l.fire.visible = on;
      l.beam.visible = this.stage === 1 && !on;
      flicker(l.fire, time + k, 1);
    });
    this.carried.forEach((c, w) => {
      const at = this.who[w];
      c.visible = !!at && this.fuel[w] > 0;
      if (!at || !c.visible) return;
      const far = Math.hypot(c.position.x - at.x, c.position.z - at.z) > 4;
      c.position.x = far ? at.x : ease(c.position.x, at.x, dt, 25);
      c.position.z = far ? at.z : ease(c.position.z, at.z, dt, 25);
      flicker(c, time * 1.3, 0.35 + this.fuel[w] * 0.8);
    });
  }
  line(): string {
    if (this.stage === 2) return 'The old lamps burn again';
    const f = Math.max(...this.fuel);
    return f > 0 ? `Carry the flame to a cold lamp · ${Math.ceil(f * FLAME.burns)} s · ${this.count} of 4` : `Take fire from the brazier · ${this.count} of 4 lamps lit`;
  }
}

function fire(size: number, y: number): THREE.Group {
  const g = new THREE.Group();
  const a = part(new THREE.ConeGeometry(size * 0.32, size, 7), matte(0xff8a20, 1.2), 0, y + size * 0.5, 0);
  const b = part(new THREE.ConeGeometry(size * 0.18, size * 0.6, 6), matte(0xffe070, 1.5), 0, y + size * 0.35, 0.02);
  a.castShadow = b.castShadow = false;
  const halo = glow(0xff9a40, size * 4, 0.5);
  halo.position.y = y + size * 0.5;
  g.add(a, b, halo);
  return g;
}
function flicker(g: THREE.Object3D, time: number, size: number): void {
  g.scale.set(size * (1 + Math.sin(time * 11) * 0.08), size * (1 + Math.sin(time * 17) * 0.13), size);
}

/**
 * Q11 The Gambler: three cups, one coin, three rounds, each quicker. In the last he cheats, in plain
 * sight: the coin hops into his hat. Any cup is empty then; the answer is him.
 */
const CUPS = { rounds: [{ swaps: 3, time: 0.75 }, { swaps: 5, time: 0.5 }, { swaps: 6, time: 0.42 }], gap: 1.9 };
type CupPhase = 'idle' | 'show' | 'mix' | 'pick' | 'reveal';
const PHASES: CupPhase[] = ['idle', 'show', 'mix', 'pick', 'reveal'];

export class Gambler extends SideQuest {
  phase: CupPhase = 'idle';
  round = 0;
  /** Which cup hides the coin (−1: his hat), and where each cup stands (0–2 from the left). */
  coin = 1;
  slots = [0, 1, 2];
  private t = 0;
  private swaps = 0;
  private pair: [number, number] = [0, 1];
  /** Cup shown lifted, and how far the shuffle in hand is. */
  lifted = -1;
  private turn = 0;
  private readonly treads = new Treads();
  private readonly pads: Spot[];
  readonly him: Spot;
  private readonly cups: THREE.Group[] = [];
  private readonly gold: THREE.Group;
  private readonly head: THREE.Group;
  private readonly hand: THREE.Mesh[] = [];

  constructor(plot: QuestPlot) {
    super(plot);
    this.him = this.at(0, -2.7);
    this.pads = [0, 1, 2].map((k) => this.at((k - 1) * CUPS.gap, 1.5));
    const bone = 0xe6dec8;
    this.put(thing(...weld(part(box(6, 0.16, 1.5), 0x5a3b26, 0, 0.92, 0), part(box(0.3, 0.9, 1.2), 0x452c1c, -2.5, 0.45, 0), part(box(0.3, 0.9, 1.2), 0x452c1c, 2.5, 0.45, 0))), this.at(0, -0.6));
    for (const x of [-2, 0, 2]) this.solids.push({ ...this.at(x, -0.6), radius: 1 });
    this.solids.push({ ...this.him, radius: 0.6 });
    this.head = thing(...weld(
      part(new THREE.SphereGeometry(0.32, 12, 9), bone, 0, 0, 0), part(box(0.3, 0.14, 0.24), bone, 0, -0.27, 0.1),
      part(new THREE.SphereGeometry(0.08, 8, 6), 0x18121c, -0.12, 0.02, 0.27), part(new THREE.SphereGeometry(0.08, 8, 6), 0x18121c, 0.12, 0.02, 0.27),
      part(tube(0.55, 0.55, 0.06, 14), 0x5b2a6a, 0, 0.24, 0), part(tube(0.3, 0.36, 0.42, 12), 0x5b2a6a, 0, 0.46, 0), part(tube(0.37, 0.37, 0.09, 12), 0xd8a840, 0, 0.32, 0),
    ));
    this.put(this.head, this.him, 2.05);
    this.put(thing(...weld(part(box(0.62, 0.8, 0.36), 0x6d3a7e, 0, 1.3, 0), part(tube(0.1, 0.1, 0.4, 7), bone, 0, 1.75, 0), part(box(0.7, 0.9, 0.5), 0x3b2a22, 0, 0.45, -0.05))), this.him);
    for (const s of [-1, 1]) this.hand.push(this.put(part(new THREE.SphereGeometry(0.15, 8, 6), bone), this.at(s, -1.1), 1.1));
    for (let k = 0; k < 3; k++) {
      this.cups.push(this.put(thing(...weld(part(tube(0.24, 0.38, 0.62, 12), 0xb8763a, 0, 0.31, 0), part(tube(0.39, 0.39, 0.08, 12), 0xd8a840, 0, 0.05, 0))), this.at(0, -0.4), 1));
      this.put(ring(0.75, 0xffd060, 0.12, 0.55), this.pads[k], 0.06);
    }
    this.gold = this.put(thing(part(tube(0.2, 0.2, 0.07, 14), matte(0xffd34d, 0.5)), glow(0xffd34d, 1, 0.4)), this.at(0, -0.4), 1.05);
  }

  private go(phase: CupPhase): void {
    this.phase = phase;
    this.t = 0;
  }

  step(i: Step): QuestEvent[] {
    const picks = this.treads.step(i, this.pads, 0.8);
    if (this.stage === 2) return [];
    const here = near(i.hero, this.plot, this.plot.r + 1);
    if (this.stage === 0) {
      if (!here) return [];
      this.stage = 1;
    }
    this.t += i.dt;
    const R = CUPS.rounds[this.round];
    const cheat = this.round === 2;
    switch (this.phase) {
      case 'idle':
        if (!i.pressed || !near(i.hero, this.at(0, 1), 3.4)) return [];
        this.slots = [0, 1, 2];
        this.coin = Math.floor(i.rng() * 3);
        this.go('show');
        return [{ e: 'sound', name: 'coin' }];
      case 'show':
        // The coin is put under a cup, for all to see (or into the hat: just as plain, if you watch).
        this.lifted = this.t < 1.1 ? this.coin : -1;
        if (this.t < (cheat ? 2.6 : 1.5)) return [];
        if (cheat) this.coin = -1;
        this.swaps = 0;
        this.nextPair(i);
        this.go('mix');
        return [];
      case 'mix': {
        this.turn = Math.min(1, this.t / R.time);
        if (this.t < R.time) return [];
        const [a, b] = this.pair;
        [this.slots[a], this.slots[b]] = [this.slots[b], this.slots[a]];
        this.turn = 0;
        if (++this.swaps < R.swaps) {
          this.nextPair(i);
          this.t = 0;
          return [{ e: 'sound', name: 'pop' }];
        }
        this.go('pick');
        return [{ e: 'toast', text: `${ico('quests/cups')} “Well? Where is it?”` }];
      }
      case 'pick': {
        if (!here) return [];
        if (i.pressed && near(i.hero, this.at(0, 1), 3.4)) {
          if (cheat) return this.win({ e: 'toast', text: `${ico('quests/cups')} It was in his hat! “…All right. You win.”` }, { e: 'sound', name: 'coin' });
          return [{ e: 'toast', text: `${ico('quests/cups')} “My hat? Search it. Not this time!”` }];
        }
        if (!picks.length) return [];
        const cup = this.slots.indexOf(picks[0]);
        this.lifted = cup;
        this.go('reveal');
        if (cup !== this.coin) return [{ e: 'sound', name: 'fizzle' }, { e: 'toast', text: cheat ? `${ico('quests/cups')} “Ha! Empty. Were you watching the coin… or me?”` : `${ico('quests/cups')} “Empty! Watch closer.”` }];
        this.round++;
        return [{ e: 'sound', name: 'coin' }, { e: 'note', n: 4 + this.round }, { e: 'toast', text: this.round === 2 ? `${ico('quests/cups')} “Again! Last one. Keep an eye on me.”` : `${ico('quests/cups')} “Lucky. Faster now!”` }];
      }
      case 'reveal':
        if (this.t < 1.6) return [];
        this.lifted = -1;
        this.go('idle');
    }
    return [];
  }

  private nextPair(i: Step): void {
    const a = Math.floor(i.rng() * 3);
    this.pair = [a, (a + 1 + Math.floor(i.rng() * 2)) % 3];
  }

  tuple(): number[] {
    return [PHASES.indexOf(this.phase), this.round, this.coin, this.lifted, ...this.slots, ...this.pair, q2(this.turn), q2(this.t)];
  }
  read(t: readonly number[]): void {
    this.phase = PHASES[t[0]] ?? 'idle';
    [, this.round, this.coin, this.lifted] = t;
    this.slots = t.slice(4, 7);
    this.pair = [t[7], t[8]];
    this.turn = t[9];
    this.t = t[10];
  }
  draw(dt: number, time: number): void {
    const x: number[] = [];
    this.cups.forEach((c, k) => {
      let at = this.slots[k];
      let z = 0;
      if (this.phase === 'mix') {
        const j = this.pair.indexOf(k);
        if (j >= 0) {
          const to = this.slots[this.pair[1 - j]];
          const s = (1 - Math.cos(this.turn * Math.PI)) / 2;
          z = Math.sin(this.turn * Math.PI) * (j ? 0.42 : -0.42);
          at += (to - at) * s;
        }
      }
      x[k] = (at - 1) * CUPS.gap;
      const p = this.at(x[k], -0.5 + z);
      c.position.set(p.x, ease(c.position.y, this.lifted === k ? 1.75 : 1, dt, 12), p.z);
    });
    const cheating = this.phase === 'show' && this.round === 2 && this.t > 1.2;
    const under = this.coin < 0 ? null : this.at(x[this.coin], -0.5);
    this.gold.visible = this.stage === 2 || cheating || (!!under && this.lifted === this.coin && this.phase !== 'idle');
    if (this.stage === 2) this.gold.position.set(this.him.x, 3.4 + Math.sin(time * 3) * 0.1, this.him.z);
    else if (cheating && under) {
      // Out from under the cup, over the table, into the hat.
      const s = Math.min(1, (this.t - 1.2) / 1.1);
      this.gold.position.set(under.x + (this.him.x - under.x) * s, 1.1 + Math.sin(s * Math.PI) * 1.6 + s * 1.5, under.z + (this.him.z - under.z) * s);
    } else if (under) this.gold.position.set(under.x, 1.08, under.z);
    this.gold.rotation.set(Math.PI / 2, 0, time * 3);
    this.head.rotation.set(Math.sin(time * 1.7) * 0.06, Math.sin(time * 0.9) * 0.25, this.phase === 'reveal' ? Math.sin(time * 20) * 0.12 : 0);
    this.head.position.y = 2.05 + (this.phase === 'reveal' ? Math.abs(Math.sin(time * 14)) * 0.08 : 0);
    this.hand.forEach((h, s) => {
      const k = this.phase === 'mix' ? this.pair[s] : s * 2;
      h.position.x = ease(h.position.x, this.plot.x + (this.phase === 'mix' ? x[k] : (s - 0.5) * 2.2), dt, 14);
      h.position.y = 1.15 + (this.phase === 'mix' ? 0.5 : 0);
    });
  }
  line(): string {
    if (this.stage === 2) return 'The gambler pays his debts';
    if (this.phase === 'idle') return `Play the gambler’s game · round ${this.round + 1} of 3`;
    return this.phase === 'pick' ? 'Stand before the right cup' : 'Watch the coin';
  }
  override prompt(hero: Spot): { text: string } | null {
    if (this.stage !== 1 || !near(hero, this.at(0, 1), 3.4)) return null;
    if (this.phase === 'idle') return { text: this.round ? 'Next round' : 'Play a game of cups' };
    return this.phase === 'pick' ? { text: '“It’s in your hat!”' } : null;
  }
}
