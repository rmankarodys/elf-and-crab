import { ico } from '../icons';
import * as THREE from 'three';
import { beam, box, ease, either, glow, matte, near, ownMatte, part, q2, SideQuest, thing, Treads, tube, type QuestEvent, type Spot, type Solid, type Step, weld } from './kit';
import type { QuestPlot } from '../world/plots';

/** Q07 The Singing Crystals: they hum a tune; touch them in the same order, and each time it grows. */
const TUNE = [3, 4, 5];
const SING = 0.62;
const HUES = [0xff5a6e, 0xffb52e, 0x5fe070, 0x3fb0ff, 0xc070ff];

export class Chimes extends SideQuest {
  tune: number[] = [];
  round = 0;
  /** How many of the tune the players have got right this round. */
  got = 0;
  /** Seconds into their singing (below 0: they're listening). */
  sing = -1;
  private last = -1;
  /** Lit crystal and how brightly, for the picture; `rang` counts notes (the tablet sees it change). */
  lit = -1;
  rang = 0;
  private bright = [0, 0, 0, 0, 0];
  private seen = 0;
  private readonly spots: Spot[];
  private readonly treads = new Treads();
  private readonly crystals: { mat: THREE.MeshStandardMaterial; glow: THREE.Sprite }[] = [];

  constructor(plot: QuestPlot) {
    super(plot);
    this.spots = HUES.map((_, k) => this.at(Math.sin((k - 2) * 0.62) * 5.2, -Math.cos((k - 2) * 0.62) * 5.2));
    this.spots.forEach((p, k) => {
      const mat = ownMatte(HUES[k], 0.25);
      const h = 2.6 - Math.abs(k - 2) * 0.35;
      const g = thing(...weld(
        part(new THREE.ConeGeometry(0.5, h, 6), mat, 0, h / 2, 0),
        part(new THREE.ConeGeometry(0.3, h * 0.6, 5).rotateZ(0.35), mat, -0.45, h * 0.27, 0.1),
        part(new THREE.ConeGeometry(0.26, h * 0.5, 5).rotateZ(-0.4), mat, 0.45, h * 0.22, 0.15),
        part(tube(0.85, 1, 0.25, 8), 0x4a4458, 0, 0.12, 0),
      ));
      const light = glow(HUES[k], 3.4, 0.2);
      light.position.y = h * 0.6;
      g.add(light);
      this.put(g, p);
      this.solids.push({ ...p, radius: 0.75 });
      this.crystals.push({ mat, glow: light });
    });
    this.put(part(tube(1.6, 1.8, 0.12, 12), 0x5a5470), this.at(0, 0.6), 0.05);
  }

  private ring(k: number): QuestEvent {
    this.lit = k;
    this.rang = (this.rang + 1) % 1000;
    return { e: 'note', n: k };
  }

  step(i: Step): QuestEvent[] {
    const out: QuestEvent[] = [];
    if (!this.tune.length) this.tune = Array.from({ length: TUNE[TUNE.length - 1] }, (_, k) => (k * 2 + Math.floor(i.rng() * 4)) % 5);
    if (this.stage === 0) {
      if (!either(i, this.plot, this.plot.r)) return out;
      this.stage = 1;
      this.sing = -0.8;
      this.last = -1;
    }
    const hits = this.treads.step(i, this.spots, 1.75);
    // (Won, they may be played as you like.)
    if (this.stage === 2) return hits.map((k) => this.ring(k));
    if (this.last < TUNE[this.round]) {
      // Singing (it waits for somebody to be there to hear it).
      if (!either(i, this.plot, this.plot.r + 1)) return out;
      this.sing += i.dt;
      const n = Math.floor(this.sing / SING);
      if (this.sing >= 0 && n > this.last) {
        this.last = n;
        if (n < TUNE[this.round]) out.push(this.ring(this.tune[n]));
      }
      return out;
    }
    for (const k of hits) {
      out.push(this.ring(k));
      if (k !== this.tune[this.got]) {
        // Not that one: they sing it again.
        this.got = 0;
        this.sing = -1.1;
        this.last = -1;
        out.push({ e: 'toast', text: `${ico('quests/chimes')} Not quite. Listen again…` });
        return out;
      }
      if (++this.got < TUNE[this.round]) continue;
      this.got = 0;
      if (++this.round === TUNE.length) {
        this.round = TUNE.length - 1;
        // The whole cave hums along, and everything in it listens.
        return this.win(...out, { e: 'foes', x: this.plot.x, z: this.plot.z, r: 60, do: 'calm', s: 25 }, { e: 'burst', x: this.plot.x, z: this.plot.z, color: 0xc070ff, big: true });
      }
      this.sing = -1.2;
      this.last = -1;
      out.push({ e: 'toast', text: `${ico('quests/chimes')} Right! It goes on…` });
      return out;
    }
    return out;
  }

  get listening(): boolean {
    return this.last < TUNE[this.round];
  }

  tuple(): number[] {
    return [this.lit, this.rang, this.round, this.got, this.listening ? 1 : 0];
  }
  read(t: readonly number[]): void {
    [this.lit, this.rang, this.round, this.got] = t;
    this.last = t[4] ? -1 : 99;
  }
  draw(dt: number, time: number): void {
    if (this.rang !== this.seen) {
      this.seen = this.rang;
      this.bright[this.lit] = 1;
    }
    this.crystals.forEach((c, k) => {
      const b = (this.bright[k] = Math.max(0, this.bright[k] - dt * 1.9));
      const idle = this.stage === 2 ? 0.5 + Math.sin(time * 2 + k) * 0.2 : 0.18;
      c.mat.emissiveIntensity = idle + b * 1.6;
      c.glow.material.opacity = 0.12 + idle * 0.2 + b * 0.75;
      c.glow.scale.setScalar(3.2 + b * 2.4);
    });
  }
  line(): string {
    if (this.stage === 2) return 'The crystals sing for you now';
    return this.listening ? 'Listen to the crystals' : `Touch them in the same order · ${this.got} of ${TUNE[this.round]}`;
  }
}

/** Q08 The Runaway Mine Cart: one ride, leaning left and right for what hangs over the rails. */
const CART = { speed: 7, fast: 13, lean: 1.25, reach: 0.75, gemEvery: 7, gold: 8 };

export class MineCart extends SideQuest {
  /** Metres along the rails (below 0: not yet), and the lean, −1 … 1. */
  way = -1;
  leaning = 0;
  /** Bit k: gem k is taken. */
  taken = 0;
  private readonly rails: { x: number; z: number; d: number; nx: number; nz: number }[] = [];
  private readonly length: number;
  readonly gems: { d: number; side: number }[] = [];
  private readonly cart: THREE.Group;
  private readonly stones: THREE.Group[] = [];
  private shownWay = 0;
  private readonly beacon: THREE.Sprite;
  /** The cart is in the way while it stands: before the ride, and after. */
  private readonly bulk: Solid;

  constructor(plot: QuestPlot) {
    super(plot);
    let d = 0;
    plot.path.forEach((p, k) => {
      const [a, b] = [plot.path[Math.max(0, k - 1)], plot.path[Math.min(plot.path.length - 1, k + 1)]];
      if (k) d += Math.hypot(p.x - a.x, p.z - a.z);
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      this.rails.push({ ...p, d, nx: -(b.z - a.z) / len, nz: (b.x - a.x) / len });
    });
    this.length = d;
    for (let k = 0, at = 14; at < d - 5 && k < 24; k++, at += CART.gemEvery) this.gems.push({ d: at, side: [1, -1, -1, 1, 0][(k * 3 + Math.round(plot.x)) % 5 < 0 ? 0 : (k * 3 + Math.abs(Math.round(plot.x))) % 5] });
    // Sleepers and two rails, bent along the way.
    const n = this.rails.length;
    const sleepers = new THREE.InstancedMesh(box(1.7, 0.08, 0.24), matte(0x5a4028), n);
    const iron = new THREE.InstancedMesh(box(0.08, 0.1, 1.32), matte(0x8d8a92), n * 2);
    const [m, qu, up, one] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 1, 1)];
    this.rails.forEach((r, k) => {
      qu.setFromAxisAngle(up, Math.atan2(-r.nz, r.nx) + Math.PI);
      sleepers.setMatrixAt(k, m.compose(new THREE.Vector3(r.x, 0.05, r.z), qu, one));
      for (const s of [0, 1]) iron.setMatrixAt(k * 2 + s, m.compose(new THREE.Vector3(r.x + r.nx * (s - 0.5) * 1.1, 0.13, r.z + r.nz * (s - 0.5) * 1.1), qu, one));
    });
    sleepers.receiveShadow = iron.receiveShadow = true;
    sleepers.frustumCulled = iron.frustumCulled = false;
    this.group.add(sleepers, iron);
    const wood = 0x7a5430;
    this.cart = thing(...weld(
      part(box(1.3, 0.14, 1.8), 0x4a3826, 0, 0.42, 0),
      part(box(0.12, 0.7, 1.8), wood, -0.64, 0.8, 0), part(box(0.12, 0.7, 1.8), wood, 0.64, 0.8, 0),
      part(box(1.3, 0.7, 0.12), wood, 0, 0.8, -0.86), part(box(1.3, 0.7, 0.12), wood, 0, 0.8, 0.86),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => part(tube(0.24, 0.24, 0.1, 10).rotateZ(Math.PI / 2), 0x55525c, x * 0.56, 0.3, z * 0.6)),
    ));
    this.beacon = beam(0xffd060);
    this.cart.add(this.beacon);
    this.put(this.cart, this.place(0));
    this.bulk = this.block(this.place(0), 0.85, true);
    this.gems.forEach((g, k) => {
      const color = [0x60e0ff, 0xffd34d, 0xff7ab0][k % 3];
      const gem = thing(part(new THREE.OctahedronGeometry(0.26), matte(color, 0.7)), glow(color, 1.3, 0.45));
      const p = this.place(g.d, g.side * CART.lean);
      this.stones.push(this.put(gem, p, 1.7));
    });
  }

  /** `d` m along the rails, `aside` m to the right of their middle. */
  private place(d: number, aside = 0): Spot & { yaw: number } {
    let k = 0;
    while (k < this.rails.length - 2 && this.rails[k + 1].d < d) k++;
    const [a, b] = [this.rails[k], this.rails[k + 1] ?? this.rails[k]];
    const t = Math.max(0, Math.min(1, (d - a.d) / (b.d - a.d || 1)));
    const [nx, nz] = [a.nx + (b.nx - a.nx) * t, a.nz + (b.nz - a.nz) * t];
    return { x: a.x + (b.x - a.x) * t + nx * aside, z: a.z + (b.z - a.z) * t + nz * aside, yaw: Math.atan2(nz, -nx) };
  }

  get caught(): number {
    let n = 0;
    for (let b = this.taken; b; b &= b - 1) n++;
    return n;
  }

  step(i: Step): QuestEvent[] {
    const start = this.place(0);
    const stands = this.stage === 2 ? this.place(this.length) : this.way < 0 ? start : null;
    if (stands) [this.bulk.x, this.bulk.z] = [stands.x, stands.z];
    else this.unblock([this.bulk]);
    if (this.stage === 0 && either(i, start, 7)) this.stage = 1;
    if (this.stage !== 1) return [];
    if (this.way < 0) {
      if (!i.pressed || !near(i.hero, start, 2.4)) return [];
      this.way = 0;
      return [{ e: 'banner', text: `${ico('quests/minecart')} Hold on! Lean left and right` }, { e: 'sound', name: 'clang' }];
    }
    const out: QuestEvent[] = [];
    const before = this.way;
    this.way += Math.min(CART.fast, CART.speed + this.way * 0.12) * i.dt;
    const at = this.place(this.way);
    // (Left and right as the hero steers, across the rails.)
    const across = i.steer.x * -Math.cos(at.yaw) + i.steer.z * Math.sin(at.yaw);
    this.leaning = ease(this.leaning, Math.max(-1, Math.min(1, across * 1.3)), i.dt, 7);
    this.gems.forEach((g, k) => {
      if (this.taken & (1 << k) || g.d <= before || g.d > this.way) return;
      if (Math.abs(this.leaning - g.side) * CART.lean > CART.reach) return;
      this.taken |= 1 << k;
      const p = this.place(g.d, g.side);
      out.push({ e: 'note', n: this.caught % 8 }, { e: 'burst', x: p.x, z: p.z, color: 0xffd34d }, { e: 'gold', n: CART.gold, x: p.x, z: p.z });
    });
    // Whoever stands on the rails is bowled over.
    if (i.foes.some((f) => near(f, at, 1.8 + f.radius))) out.push({ e: 'foes', x: at.x, z: at.z, r: 2, do: 'stun', s: 3 }, { e: 'hit', x: at.x, z: at.z, r: 2, n: 4 });
    this.carry = { ...this.place(this.way, this.leaning * CART.lean * 0.45), yaw: at.yaw };
    if (this.way < this.length) return out;
    this.way = this.length;
    this.carry = null;
    return this.win(...out, { e: 'toast', text: `💎 You caught ${this.caught} of ${this.gems.length} gems` }, { e: 'sound', name: 'land' });
  }

  tuple(): number[] {
    return [q2(this.way), q2(this.leaning), this.taken];
  }
  read(t: readonly number[]): void {
    [this.way, this.leaning, this.taken] = t;
  }
  draw(dt: number, time: number): void {
    const way = Math.max(0, this.way);
    this.shownWay = Math.abs(way - this.shownWay) > 6 ? way : ease(this.shownWay, way, dt, 30);
    const p = this.place(this.shownWay);
    this.cart.position.set(p.x, Math.abs(Math.sin(this.shownWay * 2.4)) * 0.04, p.z);
    this.cart.rotation.set(0, p.yaw, this.leaning * 0.22, 'YXZ');
    this.beacon.visible = this.way < 0;
    this.stones.forEach((g, k) => {
      g.visible = !(this.taken & (1 << k));
      g.rotation.y = time * 2 + k;
    });
  }
  line(): string {
    if (this.stage === 2) return `What a ride! ${this.caught} of ${this.gems.length} gems`;
    return this.way < 0 ? 'Climb into the old mine cart' : `Lean to catch the gems · ${this.caught}`;
  }
  override prompt(hero: Spot): { text: string } | null {
    return this.stage === 1 && this.way < 0 && near(hero, this.place(0), 2.4) ? { text: 'Climb into the mine cart' } : null;
  }
}

/** Q09 The Shy Light: stand still and leave it be, and it comes to you. Then it shows you where chests lie. */
const SHY = { room: 3.2, see: 9, calm: 7, still: 0.4 };

export class ShyLight extends SideQuest {
  x: number;
  z: number;
  /** How much it trusts you, 0–1. */
  trust = 0;
  /** Where the nearest unopened chest lies (the game fills it in). */
  hint: Spot | null = null;
  private fright = 0;
  private readonly home: Spot;
  private readonly body: THREE.Group;
  private readonly halo: THREE.Sprite;
  private readonly eyes: THREE.Mesh[] = [];
  private readonly rock: Spot;

  constructor(plot: QuestPlot) {
    super(plot);
    this.rock = this.at(0, -3.2);
    this.home = this.at(0, -4.9);
    this.x = this.home.x;
    this.z = this.home.z;
    this.put(thing(part(new THREE.IcosahedronGeometry(1.25, 1).scale(1.2, 0.8, 0.8), 0x57506a, 0, 0.6, 0), part(new THREE.IcosahedronGeometry(0.6, 0), 0x625a78, 1.35, 0.3, 0.3)), this.rock);
    this.solids.push({ ...this.rock, radius: 1.3 });
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9 + 0.4;
      const moss = part(new THREE.SphereGeometry(0.16, 7, 5).scale(1, 0.6, 1), matte(0x2f9a80, 0.5));
      this.put(moss, this.at(Math.sin(a) * (3 + (k % 3)), Math.cos(a) * (3 + (k % 3))), 0.08);
    }
    this.halo = glow(0xffe08a, 3.2, 0.6);
    this.body = thing(part(new THREE.SphereGeometry(0.24, 14, 10), matte(0xffe9a8, 0.9)), this.halo);
    for (const s of [-1, 1]) {
      const eye = part(new THREE.SphereGeometry(0.05, 8, 6), 0x2a1c10, s * 0.09, 0.05, 0.21);
      this.eyes.push(eye);
      const wing = part(new THREE.CircleGeometry(0.22, 10).scale(1, 0.55, 1), new THREE.MeshBasicMaterial({ color: 0xfff6d8, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }), s * 0.3, 0.12, -0.05);
      wing.castShadow = false;
      this.body.add(eye, wing);
    }
    this.put(this.body, this.home, 0.9);
  }

  step(i: Step): QuestEvent[] {
    const out: QuestEvent[] = [];
    const me = { x: this.x, z: this.z };
    const go = (to: Spot, speed: number) => {
      const [dx, dz] = [to.x - this.x, to.z - this.z];
      const d = Math.hypot(dx, dz);
      const k = d ? Math.min(1, (speed * i.dt) / d) : 0;
      this.x += dx * k;
      this.z += dz * k;
      return d;
    };
    if (this.stage === 2) {
      // A friend: it keeps by the hero, on the side of the nearest chest.
      const a = this.hint ? Math.atan2(this.hint.x - i.hero.x, this.hint.z - i.hero.z) : i.time * 0.5;
      const d = Math.hypot(i.hero.x - this.x, i.hero.z - this.z);
      if (d > 30) [this.x, this.z] = [i.hero.x, i.hero.z];
      go({ x: i.hero.x + Math.sin(a) * 2.4, z: i.hero.z + Math.cos(a) * 2.4 }, Math.max(5, d * 3));
      return out;
    }
    if (this.stage === 0) {
      if (!either(i, this.plot, SHY.see)) return out;
      this.stage = 1;
      out.push({ e: 'note', n: 5 });
    }
    const here = near(i.hero, this.plot, SHY.see + 2);
    this.fright = Math.max(0, this.fright - i.dt);
    const scared = i.wild || (here && i.speed > SHY.still && near(i.hero, me, SHY.room + 2)) || (here && i.speed > 5);
    if (scared) {
      if (this.trust > 0.15 && this.fright === 0) out.push({ e: 'sound', name: 'pop' });
      this.fright = 1.2;
      this.trust = Math.max(0, this.trust - i.dt * 0.6 - (i.wild ? 0.1 : 0));
    } else if (here && i.speed <= SHY.still) this.trust = Math.min(1, this.trust + i.dt / SHY.calm);
    // Out from behind its rock, a little further the more it trusts you.
    const side = { x: this.rock.x + 2, z: this.rock.z - 0.4 };
    const t = this.trust;
    const to = t < 0.15 || this.fright > 0 ? this.home : t < 0.35 ? side : { x: side.x + (i.hero.x - side.x) * (t - 0.35) * 1.5, z: side.z + (i.hero.z - side.z) * (t - 0.35) * 1.5 };
    go(to, this.fright > 0 ? 9 : 2.2);
    if (t < 1) return out;
    if (!near(i.hero, me, 1.1)) {
      go(i.hero, 2.4);
      return out;
    }
    return this.win(...out, { e: 'note', n: 7 }, { e: 'burst', x: this.x, z: this.z, color: 0xffe08a });
  }

  tuple(): number[] {
    return [q2(this.x), q2(this.z), q2(this.trust)];
  }
  read(t: readonly number[]): void {
    [this.x, this.z, this.trust] = t;
  }
  draw(dt: number, time: number): void {
    const p = this.body.position;
    const [dx, dz] = [this.x - p.x, this.z - p.z];
    if (Math.hypot(dx, dz) > 12) p.set(this.x, 1, this.z);
    p.x = ease(p.x, this.x, dt, 12);
    p.z = ease(p.z, this.z, dt, 12);
    p.y = 1.05 + Math.sin(time * 2.6) * 0.14 + (this.stage === 2 ? 0.7 : 0);
    if (Math.hypot(dx, dz) > 0.03) this.body.rotation.y = Math.atan2(dx, dz);
    else if (this.stage < 2) this.body.rotation.y = ease(this.body.rotation.y, 0, dt, 3);
    this.halo.material.opacity = 0.3 + this.trust * 0.4 + Math.sin(time * 3) * 0.06;
    const blink = Math.sin(time * 1.3) > 0.985 ? 0.1 : 1;
    for (const e of this.eyes) e.scale.y = blink;
  }
  line(): string {
    if (this.stage === 2) return this.hint ? 'The little light leans towards the nearest chest' : 'The little light keeps you company';
    return this.trust > 0.5 ? 'It’s coming… don’t move' : 'Something shy is hiding there. Stand quite still';
  }
}
