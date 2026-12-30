import { ico } from '../icons';
import * as THREE from 'three';
import { box, ease, either, glow, matte, near, ownMatte, part, q2, ring, SideQuest, thing, tube, type QuestEvent, type Spot, type Step, weld } from './kit';
import type { QuestPlot } from '../world/plots';

/** Q17 The Floor Is Lava: which stones hold? They show you once; whoever plays the familiar sees them all along. */
export const FLOOR = { cols: 5, rows: 6, size: 2.3, show: 0.42, hold: 1.2, foot: 0.82, burn: 5 };

export class LavaFloor extends SideQuest {
  /** The safe way, stone by stone (row × cols + col), from the south. */
  way: number[] = [];
  /** Seconds since the stones began to show the way (−1: they don't). */
  shows = -1;
  /** The row reached (−1: not on yet), and the stone that gave way last. */
  row = -1;
  sunk = -1;
  private sunkFor = 0;
  private readonly tiles: { mesh: THREE.Group; mat: THREE.MeshStandardMaterial }[] = [];
  private readonly chest: THREE.Group;

  constructor(plot: QuestPlot) {
    super(plot);
    const [w, h] = [FLOOR.cols * FLOOR.size + 0.5, FLOOR.rows * FLOOR.size + 0.5];
    const lava = part(box(w, 0.05, h), ownMatte(0xff5a14, 0.9), 0, 0.05, 0);
    lava.castShadow = false;
    this.put(thing(lava), plot);
    for (let k = 0; k < FLOOR.cols * FLOOR.rows; k++) {
      const mat = ownMatte(0x5a4a48, 0);
      this.tiles.push({ mesh: this.put(thing(part(tube(0.98, 1.06, 0.24, 7).rotateY(k * 1.7), mat, 0, 0.1, 0)), this.centre(k)), mat });
    }
    this.chest = this.put(thing(part(tube(0.7, 0.85, 0.5, 8), 0x4a3c3a, 0, 0.25, 0), part(new THREE.OctahedronGeometry(0.34), matte(0xffc040, 1), 0, 1.1, 0), glow(0xffa030, 2.4, 0.5)), this.at(0, -h / 2 - 0.9));
    this.block(this.at(0, -h / 2 - 0.9), 0.8, true);
  }

  centre(k: number): Spot {
    return this.at(((k % FLOOR.cols) - (FLOOR.cols - 1) / 2) * FLOOR.size, ((FLOOR.rows - 1) / 2 - Math.floor(k / FLOOR.cols)) * FLOOR.size);
  }

  /** The stone under `p` (−1: none, or between two). */
  private under(p: Spot): number {
    const c = Math.round((p.x - this.plot.x) / FLOOR.size + (FLOOR.cols - 1) / 2);
    const r = Math.round((FLOOR.rows - 1) / 2 - (p.z - this.plot.z) / FLOOR.size);
    if (c < 0 || r < 0 || c >= FLOOR.cols || r >= FLOOR.rows) return -1;
    const k = r * FLOOR.cols + c;
    return near(p, this.centre(k), FLOOR.foot) ? k : -1;
  }
  private get door(): Spot {
    return this.at(0, (FLOOR.rows * FLOOR.size) / 2 + 1.1);
  }

  step(i: Step): QuestEvent[] {
    if (!this.way.length) {
      // North, now and then a step aside.
      let c = Math.floor(i.rng() * FLOOR.cols);
      let side = 0;
      for (let r = 0; r < FLOOR.rows; ) {
        this.way.push(r * FLOOR.cols + c);
        const d = i.rng() < 0.5 ? -1 : 1;
        if (!side && r > 0 && r < FLOOR.rows - 1 && i.rng() < 0.6 && c + d >= 0 && c + d < FLOOR.cols) {
          c += d;
          side = 1;
        } else {
          r++;
          side = 0;
        }
      }
    }
    if (this.stage === 2) return [];
    if (this.stage === 0) {
      if (!near(i.hero, this.plot, this.plot.r + 1)) return [];
      this.stage = 1;
      this.shows = 0;
    }
    const out: QuestEvent[] = [];
    this.sunkFor = Math.max(0, this.sunkFor - i.dt);
    if (!this.sunkFor) this.sunk = -1;
    if (this.shows >= 0) {
      const n = Math.floor(this.shows / FLOOR.show);
      this.shows += i.dt;
      const m = Math.floor(this.shows / FLOOR.show);
      if (m !== n && m < this.way.length) out.push({ e: 'note', n: m % 8 });
      if (this.shows > this.way.length * FLOOR.show + FLOOR.hold) this.shows = -1;
    } else if (i.pressed && near(i.hero, this.door, 2.6)) this.shows = 0;
    if (i.wild) return out; // (in the air)
    const k = this.under(i.hero);
    if (k < 0) {
      if (!near(i.hero, this.plot, this.plot.r)) this.row = -1;
      return out;
    }
    const r = Math.floor(k / FLOOR.cols);
    if (this.way.includes(k) && r <= this.row + 2) {
      if (r > this.row) {
        this.row = r;
        out.push({ e: 'note', n: r + 1 });
      }
      return r === FLOOR.rows - 1 ? this.win(...out, { e: 'burst', ...this.at(0, -8), color: 0xffb040, big: true }) : out;
    }
    this.sunk = k;
    this.sunkFor = 1;
    this.row = -1;
    this.shows = 0;
    const back = this.door;
    out.push({ e: 'burst', ...this.centre(k), color: 0xff5a14, big: true }, { e: 'sound', name: 'splash' }, { e: 'ouch', n: FLOOR.burn }, { e: 'put', ...back }, { e: 'toast', text: '🔥 Hot hot hot! Watch the stones again' });
    return out;
  }

  tuple(): number[] {
    return [q2(this.shows), this.row, this.sunk, ...this.way];
  }
  read(t: readonly number[]): void {
    [this.shows, this.row, this.sunk] = t;
    this.way = t.slice(3);
  }
  draw(dt: number, time: number): void {
    const n = this.shows < 0 ? -1 : Math.floor(this.shows / FLOOR.show);
    this.tiles.forEach((t, k) => {
      const at = this.way.indexOf(k);
      const lit = at >= 0 && (this.stage === 2 || (n >= at && n >= 0) || (this.forFamiliar && this.stage === 1));
      t.mat.emissive.setHex(0xffd060);
      t.mat.emissiveIntensity = ease(t.mat.emissiveIntensity, lit ? (this.shows >= 0 ? 0.9 : 0.35) : 0, dt, 10);
      t.mesh.position.y = ease(t.mesh.position.y, k === this.sunk ? -0.5 : 0, dt, 9);
    });
    this.chest.children[1].rotation.y = time * 1.4;
    this.chest.children[1].visible = this.stage < 2;
  }
  line(): string {
    if (this.stage === 2) return 'You know where to put your feet';
    return this.shows >= 0 ? 'Remember which stones light up' : this.forFamiliar ? 'Show the hero the way: only you see it' : 'Cross on the stones that lit up';
  }
  override prompt(hero: Spot): { text: string } | null {
    return this.stage === 1 && this.shows < 0 && near(hero, this.door, 2.6) ? { text: 'Look again' } : null;
  }
}

/** Q18 Build a Golem: three pieces of six make one. What you build it of is what it does. */
export const GOLEM = { pieces: 3, speed: 6.5, every: 2.6, reach: 3.4, blow: 9 };
/** So many blows open the way out. */
const BREAK = 3;
const STUFF_COLOR = [0x8b8078, 0xff6a20, 0x6fd8ff];
const STUFF_NAME = ['🪨 a boulder: heavy fists', '🔥 an ember core: it burns', '💎 a crystal: it dazzles'];

export class Golem extends SideQuest {
  /** Bit k: piece k is taken (0–1 stone, 2–3 ember, 4–5 crystal); the one in hand (−1 none), and what's built in. */
  taken = 0;
  hand = -1;
  built: number[] = [];
  x: number;
  z: number;
  private t = 0;
  /** Counts its blows (the pictures follow). */
  blows = 0;
  private seen = 0;
  private swing = 0;
  private hero: Spot = { x: 0, z: 0 };
  /** Blows struck at the fallen rock before the way out (BREAK: it's open). */
  broke = 0;
  private readonly rubble: THREE.Mesh[] = [];
  private readonly fallen: { x: number }[];
  private readonly pieces: THREE.Group[] = [];
  private readonly body: THREE.Group;
  private readonly mats = [ownMatte(0x4a4240), ownMatte(0x4a4240), ownMatte(0x4a4240)];
  private readonly parts: THREE.Object3D[][];
  private readonly arms: THREE.Mesh[];

  constructor(plot: QuestPlot) {
    super(plot);
    this.x = plot.x;
    this.z = plot.z;
    this.put(ring(2, 0xffa050, 0.2, 0.7), plot);
    plot.spots.forEach((p, k) => {
      const s = Math.floor(k / 2);
      const m = matte(STUFF_COLOR[s], s ? 0.7 : 0.1);
      const o = thing(part(s === 2 ? new THREE.OctahedronGeometry(0.5) : new THREE.IcosahedronGeometry(0.5, 0), m, 0, 0.5, 0), glow(STUFF_COLOR[s], 2.4, 0.45));
      this.pieces.push(this.put(o, p));
    });
    // The back way, buried.
    const way = plot.path[0];
    for (let k = 0; k < 11; k++) {
      const r = 0.75 + ((k * 7) % 5) * 0.13;
      const rock = part(new THREE.IcosahedronGeometry(r, 0), k % 2 ? 0x4c454a : 0x5c5258, -2.7 + ((k * 3.1) % 5.4), r * 0.7 + (k > 6 ? 1.2 : 0), ((k * 5) % 3) * 0.6 - 0.6);
      rock.rotation.set(k, k * 2, k * 3);
      this.rubble.push(rock);
    }
    this.put(thing(...this.rubble), way);
    this.fallen = [-2.2, 0, 2.2].map((x) => ({ x: way.x + x, z: way.z, radius: 1.35 }));
    this.solids.push(...(this.fallen as (Spot & { radius: number })[]));
    const [low, mid, top] = this.mats;
    const legs = [-1, 1].map((s) => part(box(0.5, 0.75, 0.55), low, s * 0.42, 0.38, 0));
    const chest = part(new THREE.IcosahedronGeometry(0.85, 0).scale(1.15, 0.9, 0.85), mid, 0, 1.35, 0);
    this.arms = [-1, 1].map((s) => part(box(0.42, 1.25, 0.46).translate(0, -0.5, 0), mid, s * 1.12, 1.75, 0));
    const head = part(box(0.62, 0.52, 0.56), top, 0, 2.25, 0.08);
    const eyes = [-1, 1].map((s) => part(new THREE.SphereGeometry(0.07, 7, 6), matte(0xfff0a0, 1.2), s * 0.15, 2.29, 0.38));
    this.parts = [legs, [chest, ...this.arms], [head, ...eyes]];
    this.body = thing(...this.parts.flat());
    this.put(this.body, plot);
  }

  private has(s: number): number {
    return this.built.filter((b) => b === s).length;
  }

  step(i: Step): QuestEvent[] {
    const out: QuestEvent[] = [];
    this.hero = i.hero;
    if (this.stage === 2) {
      // By the hero's side for the rest of the level; whatever comes near is its business.
      this.t += i.dt;
      const foe = i.foes.filter((f) => f.awake && near(f, i.hero, 13)).sort((a, b) => Math.hypot(a.x - this.x, a.z - this.z) - Math.hypot(b.x - this.x, b.z - this.z))[0];
      const to = foe ? foe : { x: i.hero.x + 2.2, z: i.hero.z + 1.8 };
      const d = Math.hypot(to.x - this.x, to.z - this.z);
      if (Math.hypot(i.hero.x - this.x, i.hero.z - this.z) > 28) [this.x, this.z] = [i.hero.x + 1.5, i.hero.z + 1.5];
      else if (d > (foe ? 1.8 : 0.6)) {
        const s = Math.min(d, GOLEM.speed * i.dt) / d;
        this.x += (to.x - this.x) * s;
        this.z += (to.z - this.z) * s;
      }
      if (!foe || d > 2.4 + foe.radius || this.t < GOLEM.every) return out;
      this.t = 0;
      this.blows = (this.blows + 1) % 1000;
      const at = { x: this.x, z: this.z };
      out.push({ e: 'hit', ...at, r: GOLEM.reach + this.has(1) * 0.8, n: GOLEM.blow + this.has(0) * 7 + this.has(1) * 4 }, { e: 'sound', name: 'land' }, { e: 'burst', ...at, color: STUFF_COLOR[this.built[1]] });
      if (this.has(2)) out.push({ e: 'foes', ...at, r: GOLEM.reach + 1, do: 'stun', s: 0.7 + this.has(2) * 0.5 });
      return out;
    }
    if (this.stage === 0 && near(i.hero, this.plot, this.plot.r + 2)) this.stage = 1;
    if (this.built.length === GOLEM.pieces) return this.dig(i);
    if (this.hand < 0)
      this.plot.spots.forEach((p, k) => {
        if (this.hand >= 0 || this.taken & (1 << k) || !(near(i.hero, p, 1.4))) return;
        this.stage = 1;
        this.taken |= 1 << k;
        this.hand = Math.floor(k / 2);
        out.push({ e: 'sound', name: 'rocks' }, { e: 'toast', text: `You carry ${STUFF_NAME[this.hand]}` });
      });
    else if (near(i.hero, this.plot, 2.3)) {
      this.built.push(this.hand);
      out.push({ e: 'sound', name: 'land' }, { e: 'note', n: this.built.length * 2 }, { e: 'burst', x: this.plot.x, z: this.plot.z, color: STUFF_COLOR[this.hand] });
      this.hand = -1;
      // (What moves it isn't fire, stone or crystal. Nobody says what.)
      if (this.built.length === GOLEM.pieces) out.push({ e: 'burst', x: this.plot.x, z: this.plot.z, color: 0x3a1d5c, big: true }, { e: 'sound', name: 'powerUp' }, { e: 'toast', text: `${ico('quests/golem')} Something dark slips into the stone… and it opens its eyes` });
    }
    return out;
  }

  override get next(): Spot {
    return this.built.length === GOLEM.pieces ? this.plot.path[0] : this.plot;
  }

  /** Its first deed: to the fallen rock, and through it. */
  private dig(i: Step): QuestEvent[] {
    const to = { x: this.plot.path[0].x, z: this.plot.path[0].z + 2.7 };
    const d = Math.hypot(to.x - this.x, to.z - this.z);
    if (d > 0.1) {
      const s = Math.min(d, GOLEM.speed * 0.6 * i.dt) / d;
      this.x += (to.x - this.x) * s;
      this.z += (to.z - this.z) * s;
      this.t = 0;
      return [];
    }
    this.t += i.dt;
    if (this.t < 0.9) return [];
    this.t = 0;
    this.blows++;
    this.crack(this.broke + 1);
    const out: QuestEvent[] = [{ e: 'sound', name: 'rocks' }, { e: 'burst', ...this.plot.path[0], color: 0x8b8078, big: this.broke === BREAK }];
    return this.broke < BREAK ? out : this.win(...out, { e: 'sound', name: 'door' });
  }

  private crack(n: number): void {
    this.broke = n;
    if (n >= BREAK) this.unblock(this.fallen);
  }

  tuple(): number[] {
    return [this.taken, this.hand, q2(this.x), q2(this.z), this.blows, q2(this.hero.x), q2(this.hero.z), this.broke, ...this.built];
  }
  read(t: readonly number[]): void {
    [this.taken, this.hand, this.x, this.z, this.blows] = t;
    this.hero = { x: t[5], z: t[6] };
    if (t[7] !== this.broke) this.crack(t[7]);
    this.built = t.slice(8);
  }
  draw(dt: number, time: number): void {
    this.rubble.forEach((r, k) => (r.visible = this.broke < BREAK && k % BREAK >= this.broke));
    // The piece in hand floats over the hero.
    let shown = false;
    this.pieces.forEach((o, k) => {
      const taken = !!(this.taken & (1 << k));
      const mine = taken && !shown && this.hand === Math.floor(k / 2);
      shown ||= mine;
      o.visible = !taken || mine;
      if (mine) o.position.set(this.hero.x, 2.5, this.hero.z);
      o.children[0].rotation.y = time;
    });
    this.parts.forEach((ps, k) => {
      const b = this.built[k];
      for (const p of ps) p.visible = b !== undefined;
      if (b === undefined) return;
      this.mats[k].color.setHex(STUFF_COLOR[b]);
      this.mats[k].emissive.setHex(STUFF_COLOR[b]);
      this.mats[k].emissiveIntensity = b ? 0.45 : 0;
    });
    const p = this.body.position;
    const [dx, dz] = [this.x - p.x, this.z - p.z];
    const far = Math.hypot(dx, dz);
    p.x = far > 10 ? this.x : ease(p.x, this.x, dt, 14);
    p.z = far > 10 ? this.z : ease(p.z, this.z, dt, 14);
    const walk = far > 0.05;
    if (walk) this.body.rotation.y = Math.atan2(dx, dz);
    p.y = walk ? Math.abs(Math.sin(time * 9)) * 0.1 : 0;
    this.parts[0].forEach((l, s) => (l.position.z = walk ? Math.sin(time * 9 + s * Math.PI) * 0.22 : 0));
    if (this.blows !== this.seen) {
      this.seen = this.blows;
      this.swing = 1;
    }
    this.swing = Math.max(0, this.swing - dt * 3);
    this.arms.forEach((a, s) => (a.rotation.x = -Math.sin(this.swing * Math.PI) * 2.4 + (walk ? Math.sin(time * 9 + s * Math.PI) * 0.35 : 0)));
  }
  line(): string {
    if (this.stage === 2) return 'Your golem walks with you';
    if (this.built.length === GOLEM.pieces) return 'It walks to the fallen rock…';
    return this.hand >= 0 ? `Bring it to the ring · ${this.built.length} of 3` : `Build a golem: 🪨 strong, 🔥 burning or 💎 dazzling · ${this.built.length} of 3`;
  }
}

/** Q19 Runaway Embers: five little fires have jumped out of the hearth. They run from you: use that. */
export const EMBERS = { n: 5, flee: 3.6, speed: 5.2, hearth: 1.7 };

export class Embers extends SideQuest {
  readonly them: { x: number; z: number; vx: number; vz: number; home: boolean }[] = [];
  private readonly bodies: { group: THREE.Group; halo: THREE.Sprite }[] = [];
  private readonly hearth: Spot;
  private readonly fire: THREE.Sprite;
  private readonly flames: THREE.Mesh;

  constructor(plot: QuestPlot) {
    super(plot);
    this.hearth = this.at(0, 0);
    for (let k = 0; k < EMBERS.n; k++) {
      const a = k * 1.257 + 0.6;
      this.them.push({ ...this.at(Math.sin(a) * 6.6, Math.cos(a) * 6.6), vx: 0, vz: 0, home: false });
      const eyes = [-1, 1].map((s) => part(new THREE.SphereGeometry(0.06, 7, 6), 0x2a0c04, s * 0.11, 0.36, 0.23));
      const halo = glow(0xff7a20, 1.7, 0.5);
      halo.position.y = 0.4;
      this.bodies.push({ group: this.put(thing(part(new THREE.SphereGeometry(0.27, 11, 8), matte(0xff7a20, 1.1), 0, 0.3, 0), part(new THREE.ConeGeometry(0.17, 0.42, 7), matte(0xffc040, 1.2), 0, 0.68, -0.03), halo, ...weld(...eyes)), plot), halo });
    }
    const stones: THREE.Mesh[] = [];
    for (let k = 0; k < 11; k++) if (k % 3) stones.push(part(new THREE.IcosahedronGeometry(0.34, 0), 0x5a4c4a, Math.cos(k * 0.571) * EMBERS.hearth, 0.16, Math.sin(k * 0.571) * EMBERS.hearth));
    this.fire = glow(0xffa040, 4, 0.2);
    this.fire.position.y = 0.8;
    this.flames = part(new THREE.ConeGeometry(0.5, 1.5, 8), matte(0xff9a30, 1.2), 0, 0.75, 0);
    this.put(thing(...weld(part(tube(1.5, 1.6, 0.08, 16), 0x2c2322, 0, 0.05, 0), ...stones), this.flames, this.fire), this.hearth);
    this.block(this.hearth, 0.6, true);
  }

  get count(): number {
    return this.them.filter((e) => e.home).length;
  }

  step(i: Step): QuestEvent[] {
    if (this.stage === 2) return [];
    if (this.stage === 0) {
      if (!either(i, this.plot, this.plot.r)) return [];
      this.stage = 1;
    }
    const out: QuestEvent[] = [];
    const edge = this.plot.r - 1;
    this.them.forEach((e, k) => {
      if (e.home) return;
      let [fx, fz] = [0, 0];
      for (const p of [i.hero, i.fam]) {
        if (!p) continue;
        const [dx, dz] = [e.x - p.x, e.z - p.z];
        const d = Math.hypot(dx, dz) || 0.01;
        const reach = EMBERS.flee * (i.wild && p === i.hero ? 1.6 : 1);
        if (d < reach) {
          fx += (dx / d) * (1 - d / reach) * 16;
          fz += (dz / d) * (1 - d / reach) * 16;
        }
      }
      const run = fx || fz;
      // Left alone they wander a little, never into the hearth by themselves.
      if (!run) {
        fx = Math.sin(i.time * 0.9 + k * 2.4) * 1.5;
        fz = Math.cos(i.time * 0.7 + k * 1.7) * 1.5;
        const [hx, hz] = [e.x - this.hearth.x, e.z - this.hearth.z];
        const h = Math.hypot(hx, hz) || 0.01;
        if (h < 3.4) {
          fx += (hx / h) * 4;
          fz += (hz / h) * 4;
        }
      }
      // (Round the edge, not over it.)
      const [cx, cz] = [e.x - this.plot.x, e.z - this.plot.z];
      const c = Math.hypot(cx, cz) || 0.01;
      if (c > edge - 1) {
        fx -= (cx / c) * 14 * (c - edge + 1);
        fz -= (cz / c) * 14 * (c - edge + 1);
      }
      const drag = Math.exp(-2.6 * i.dt);
      e.vx = (e.vx + fx * i.dt * 2.4) * drag;
      e.vz = (e.vz + fz * i.dt * 2.4) * drag;
      const v = Math.hypot(e.vx, e.vz);
      if (v > EMBERS.speed) {
        e.vx *= EMBERS.speed / v;
        e.vz *= EMBERS.speed / v;
      }
      e.x += e.vx * i.dt;
      e.z += e.vz * i.dt;
      const over = Math.hypot(e.x - this.plot.x, e.z - this.plot.z);
      if (over > edge) {
        e.x = this.plot.x + ((e.x - this.plot.x) * edge) / over;
        e.z = this.plot.z + ((e.z - this.plot.z) * edge) / over;
      }
      if (!near(e, this.hearth, EMBERS.hearth - 0.2)) return;
      e.home = true;
      out.push({ e: 'note', n: this.count + 1 }, { e: 'burst', ...this.hearth, color: 0xffa040 });
    });
    return this.count === EMBERS.n ? this.win(...out, { e: 'burst', ...this.hearth, color: 0xffc050, big: true }) : out;
  }

  tuple(): number[] {
    return this.them.flatMap((e) => [q2(e.x), q2(e.z), e.home ? 1 : 0]);
  }
  read(t: readonly number[]): void {
    this.them.forEach((e, k) => {
      [e.x, e.z] = [t[k * 3], t[k * 3 + 1]];
      e.home = t[k * 3 + 2] === 1;
    });
  }
  draw(dt: number, time: number): void {
    this.bodies.forEach((b, k) => {
      const e = this.them[k];
      const p = b.group.position;
      const at = e.home ? { x: this.hearth.x + Math.cos(k * 1.26 + time * 0.5) * 0.85, z: this.hearth.z + Math.sin(k * 1.26 + time * 0.5) * 0.85 } : e;
      const [dx, dz] = [at.x - p.x, at.z - p.z];
      if (Math.hypot(dx, dz) > 0.02) b.group.rotation.y = Math.atan2(dx, dz);
      p.x = ease(p.x, at.x, dt, 14);
      p.z = ease(p.z, at.z, dt, 14);
      p.y = Math.abs(Math.sin(time * (e.home ? 4 : 9) + k)) * 0.22;
      b.halo.material.opacity = 0.42 + Math.sin(time * 8 + k * 2) * 0.12;
    });
    const n = this.count / EMBERS.n;
    this.flames.scale.setScalar(0.05 + n * (1 + Math.sin(time * 12) * 0.08));
    this.fire.material.opacity = 0.1 + n * 0.7;
  }
  line(): string {
    return this.stage === 2 ? 'The hearth is warm again' : `Chase the embers into the hearth · ${this.count} of ${EMBERS.n}`;
  }
}

