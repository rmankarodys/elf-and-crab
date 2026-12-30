import { ico } from '../icons';
import * as THREE from 'three';
import { beam, box, ease, glow, matte, near, part, q2, ring, sign, SideQuest, thing, Treads, tube, type QuestEvent, type Spot, type Solid, type Step, weld } from './kit';
import type { QuestPlot } from '../world/plots';

/**
 * Q12 What's for Dinner, in the Orc Kitchen: put three things from the larder in the orcs' pot, then
 * ring for dinner. What you put in decides. The cook goes back and forth between pot and larder; what
 * he sees he throws out. But a pan that clangs in the next room, he has to go and look.
 */
const POT = 3;
/** How far (m) and how wide (cosine) the cook sees, and from how close he notices anyway; how fast he goes about, and to a noise. */
export const COOK = { sees: 7.5, wide: 0.55, close: 1.7, walk: 2.2, hurry: 4, stirs: 5, rummages: 6, listens: 10, again: 6 };
type CookDoes = 'stir' | 'rummage' | 'listen';
export type Dinner = 'sleepy' | 'fiery' | 'odd';

export class Stew extends SideQuest {
  /** Bit k: plant k is picked (0–2 dreamcaps, 3–5 fire peppers); what's in the bag and in the pot. */
  picked = 0;
  bag: [number, number] = [0, 0];
  pot: [number, number] = [0, 0];
  /** The plants in the hero's bag. */
  private carried: number[] = [];
  /** The cook: where he is, which way he looks, where he's going, what for, and how long he has been at it. */
  readonly cook: Spot & { yaw: number };
  does: CookDoes = 'stir';
  private route: Spot[] = [];
  private busy = 0;
  /** Seconds till each pan can be rung again. */
  private readonly rung = [0, 0, 0];
  private readonly treads = new Treads();
  private readonly pans: THREE.Group[] = [];
  private readonly him: THREE.Group;
  private readonly legs: THREE.Mesh[];
  /** Where he's in the way: he takes it along. */
  private readonly bulk: Solid;
  private readonly huh: THREE.Sprite;
  private readonly plants: THREE.Group[] = [];
  private readonly broth = new THREE.MeshStandardMaterial({ color: 0x7a6a3a, roughness: 0.4, emissive: 0x000000 });
  private readonly steam: THREE.Sprite[] = [];
  private readonly gong: THREE.Group;

  constructor(plot: QuestPlot) {
    super(plot);
    this.put(thing(
      part(new THREE.SphereGeometry(1.15, 16, 10, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58), new THREE.MeshStandardMaterial({ color: 0x35323a, roughness: 0.6, side: THREE.DoubleSide }), 0, 1.1, 0),
      ...weld(part(new THREE.TorusGeometry(1.13, 0.09, 6, 20).rotateX(Math.PI / 2), 0x4a4650, 0, 1.4, 0), ...[0, 1, 2, 3, 4].map((k) => part(tube(0.1, 0.13, 1.5, 6).rotateX(Math.PI / 2).rotateY(k * 1.26), 0x5a3a22, 0, 0.12, 0))),
      part(tube(1.06, 1.06, 0.05, 18), this.broth, 0, 1.28, 0),
      glow(0xff7a20, 2.6, 0.5),
    ), plot);
    this.solids.push({ x: plot.x, z: plot.z, radius: 1.25 });
    const g = this.at(3.4, -1.2);
    const disc = part(tube(0.7, 0.7, 0.08, 20).rotateX(Math.PI / 2), 0xc89a3c, 0, 1.6, 0);
    this.gong = thing(disc, ...weld(part(box(0.16, 2.6, 0.16), 0x55371f, -0.95, 1.3, 0), part(box(0.16, 2.6, 0.16), 0x55371f, 0.95, 1.3, 0), part(box(2.2, 0.16, 0.16), 0x55371f, 0, 2.55, 0)));
    this.put(this.gong, g);
    this.solids.push({ ...g, radius: 0.7 });
    for (let k = 0; k < 3; k++) {
      const s = glow(0xd8d0c0, 1.4, 0.18);
      this.steam.push(this.put(s, plot, 2));
    }
    this.cook = { ...this.at(0, -2.8), yaw: 0 };
    plot.path.forEach((p) => {
      // A rack with a pan and a ladle on it.
      this.put(thing(...weld(part(box(0.14, 2.3, 0.14), 0x55371f, -0.8, 1.15, 0), part(box(0.14, 2.3, 0.14), 0x55371f, 0.8, 1.15, 0), part(box(1.9, 0.14, 0.14), 0x55371f, 0, 2.3, 0))), p);
      const pan = thing(...weld(part(tube(0.42, 0.42, 0.1, 14).rotateX(Math.PI / 2), 0xb87a3a, 0, -0.95, 0), part(box(0.1, 0.6, 0.06), 0x3a3640, 0, -0.3, 0)));
      this.pans.push(this.put(pan, p, 2.25));
      this.put(ring(1.3, 0xffd060, 0.1, 0.45), p, 0.06);
      for (const s of [-0.8, 0.8]) this.block({ x: p.x + s, z: p.z }, 0.15);
    });
    const [skin, cloth] = [0x7f9a4a, 0xe8e0cc];
    this.legs = [-1, 1].map((e) => part(box(0.34, 0.7, 0.38), 0x4a3524, e * 0.28, 0.35, 0));
    this.huh = sign('❗', 0.9);
    this.huh.position.y = 3.5;
    this.him = thing(
      ...this.legs,
      ...weld(
        part(new THREE.SphereGeometry(0.78, 12, 9).scale(1, 0.95, 0.85), skin, 0, 1.35, 0), part(box(1.05, 1.15, 0.2), cloth, 0, 1.15, 0.62),
        part(new THREE.SphereGeometry(0.42, 11, 8), skin, 0, 2.25, 0.1), part(box(0.5, 0.2, 0.3), skin, 0, 2.05, 0.34),
        ...[-1, 1].flatMap((e) => [
          part(new THREE.ConeGeometry(0.07, 0.24, 6), 0xf4ecd8, e * 0.17, 2.22, 0.48), part(new THREE.SphereGeometry(0.06, 7, 6), 0x1c1410, e * 0.16, 2.36, 0.47),
          part(new THREE.ConeGeometry(0.12, 0.36, 5).rotateZ(-e * 1.5), skin, e * 0.52, 2.28, 0.05), part(tube(0.17, 0.2, 0.85, 7), skin, e * 0.82, 1.45, 0.2),
        ]),
        part(tube(0.34, 0.32, 0.34, 12), cloth, 0, 2.72, 0.05), part(new THREE.SphereGeometry(0.44, 12, 7).scale(1, 0.6, 1), cloth, 0, 2.95, 0.05),
        part(box(0.08, 1, 0.08), 0x6a4626, 0.86, 1.35, 0.55), part(new THREE.SphereGeometry(0.17, 8, 6), 0x8a8690, 0.86, 0.85, 0.55),
      ),
      this.huh,
    );
    // What he can see, on the floor.
    const fan = new THREE.Mesh(new THREE.CircleGeometry(COOK.sees, 24, Math.PI / 2 - Math.acos(COOK.wide), Math.acos(COOK.wide) * 2).rotateX(-Math.PI / 2).scale(1, 1, -1), new THREE.MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }));
    fan.position.y = 0.09;
    this.him.add(fan);
    this.put(this.him, this.cook);
    this.bulk = this.block(this.cook, 0.75);
    plot.spots.forEach((p, k) => {
      const bits: THREE.Mesh[] = [];
      for (let j = 0; j < 3; j++) {
        const [x, z] = [Math.cos(j * 2.1) * 0.35, Math.sin(j * 2.1) * 0.35];
        if (k < 3) bits.push(part(tube(0.07, 0.1, 0.4, 6), 0xe8e4f4, x, 0.2, z), part(new THREE.SphereGeometry(0.24, 9, 6, 0, 7, 0, 1.6), matte(0x5a78ff, 0.6), x, 0.36, z));
        else bits.push(part(new THREE.ConeGeometry(0.1, 0.42, 6).rotateX(Math.PI), matte(0xff3a18, 0.6), x, 0.5, z), part(new THREE.ConeGeometry(0.3, 0.3, 5), 0x3f7a30, x, 0.72, z));
      }
      const b = beam(k < 3 ? 0x7a96ff : 0xff6a40);
      this.put(thing(...weld(part(box(1.3, 0.12, 1.3), 0x6d4a2c, 0, 0.06, 0), part(box(1.3, 0.16, 0.1), 0x94683f, 0, 0.18, 0.62), part(box(1.3, 0.16, 0.1), 0x94683f, 0, 0.18, -0.62))), p);
      this.plants.push(this.put(thing(...weld(...bits), b), p));
    });
  }

  get dinner(): Dinner {
    return this.pot[0] === POT ? 'sleepy' : this.pot[1] === POT ? 'fiery' : 'odd';
  }
  private get full(): boolean {
    return this.pot[0] + this.pot[1] >= POT;
  }

  /** Which room somewhere is in: 0 the kitchen, 1 the larder, 2 and 3 the sculleries west and east. */
  private room(p: Spot): number {
    const [x, z] = [p.x - this.plot.x, p.z - this.plot.z];
    return z < -11 ? 1 : x < -14 ? 2 : x > 14 ? 3 : 0;
  }

  /** The cook sets off to `to`, by the doorways, for `what`. */
  private send(to: Spot, what: CookDoes): void {
    const gate = [null, this.at(0, -11), this.at(-14, 1), this.at(14, 1)];
    const [from, into] = [this.room(this.cook), this.room(to)];
    // (Out by one, in by the other; the pot is in nobody's way: he walks north of it.)
    const round = from > 1 && into > 1 ? this.at(0, -2.8) : null;
    this.route = [...(from === into ? [] : [gate[from], round, gate[into]].filter((g) => g !== null)), to];
    this.does = what;
    this.busy = 0;
  }

  /** The cook goes about his work; true if he sees the hero. */
  private stepCook(i: Step): boolean {
    const c = this.cook;
    const to = this.route[0];
    const turn = (yaw: number) => {
      const d = Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw));
      c.yaw += d * (1 - Math.exp(-6 * i.dt));
    };
    if (to) {
      const [dx, dz] = [to.x - c.x, to.z - c.z];
      const d = Math.hypot(dx, dz);
      const by = Math.min(d, (this.does === 'listen' ? COOK.hurry : COOK.walk) * i.dt);
      if (d > 0.05) {
        c.x += (dx / d) * by;
        c.z += (dz / d) * by;
        turn(Math.atan2(dx, dz));
      }
      if (d < 0.1) this.route.shift();
    } else {
      this.busy += i.dt;
      if (this.does === 'stir') turn(0);
      else turn(Math.PI + Math.sin(this.busy * 1.1) * (this.does === 'listen' ? 2.4 : 1.3));
      if (this.busy > (this.does === 'stir' ? COOK.stirs : this.does === 'rummage' ? COOK.rummages : COOK.listens)) {
        if (this.does === 'stir') this.send(this.at(0, -21), 'rummage');
        else this.send(this.at(0, -2.8), 'stir');
      }
    }
    [this.bulk.x, this.bulk.z] = [c.x, c.z];
    if (this.room(i.hero) !== this.room(c)) return false;
    const [dx, dz] = [i.hero.x - c.x, i.hero.z - c.z];
    const d = Math.hypot(dx, dz);
    return d < COOK.close || (d < COOK.sees && (dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw)) / d > COOK.wide);
  }

  step(i: Step): QuestEvent[] {
    if (this.stage === 2) {
      this.unblock([this.bulk]); // (he has run for it)
      return [];
    }
    const out: QuestEvent[] = [];
    if (this.stage === 0 && near(i.hero, this.plot, this.plot.r + 2)) this.stage = 1;
    // A pan run into clangs: he goes to look.
    this.rung.forEach((t, k) => (this.rung[k] = Math.max(0, t - i.dt)));
    for (const k of this.treads.step(i, this.plot.path, 1.4)) {
      if (this.rung[k]) continue;
      this.rung[k] = COOK.again;
      this.send(this.plot.path[k], 'listen');
      out.push({ e: 'sound', name: 'clang' }, { e: 'toast', text: '🍳 CLANG! “Who’s there?” The cook goes to look' });
    }
    if (this.stepCook(i)) {
      // Thrown out, without what they picked: that goes back on its shelf.
      const door = this.at(0, 14);
      for (const k of this.carried) this.picked &= ~(1 << k);
      const lost = this.carried.length;
      this.carried = [];
      this.bag = [0, 0];
      return [...out, { e: 'put', ...door }, { e: 'sound', name: 'fizzle' }, { e: 'toast', text: `👨‍🍳 “Out of my kitchen!”${lost ? ' He takes back what you picked' : ''}` }];
    }
    this.plot.spots.forEach((p, k) => {
      if (this.picked & (1 << k) || !(near(i.hero, p, 1.4) || near(i.fam, p, 1.4))) return;
      this.stage = 1;
      this.picked |= 1 << k;
      this.bag[k < 3 ? 0 : 1]++;
      this.carried.push(k);
      out.push({ e: 'sound', name: 'pop' }, { e: 'toast', text: k < 3 ? '🍄 A dreamcap. It makes you yawn' : '🌶️ A fire pepper. Your eyes water' });
    });
    if (!i.pressed) return out;
    if (this.full) {
      if (!near(i.hero, this.at(3.4, -1.2), 2.6)) return out;
      const { x, z } = this.plot;
      const all: QuestEvent = { e: 'sound', name: 'clang' };
      if (this.dinner === 'sleepy') return this.win(...out, all, { e: 'toast', text: '😴 The camp yawns… and sits down' }, { e: 'foes', x, z, r: 70, do: 'calm', s: 75 });
      if (this.dinner === 'fiery') return this.win(...out, all, { e: 'toast', text: '🥵 The chieftain had three bowls!' }, { e: 'guardian', share: 0.18 }, { e: 'hit', x, z, r: 45, n: 8 });
      return this.win(...out, all, { e: 'toast', text: '🤢 Everybody runs for the bushes' }, { e: 'foes', x, z, r: 55, do: 'scare', s: 30 }, { e: 'guardian', share: 0.08 });
    }
    const w = this.offer(i.hero);
    if (w < 0) return out;
    this.bag[w]--;
    this.carried.splice(this.carried.findIndex((k) => (k < 3 ? 0 : 1) === w), 1);
    this.pot[w]++;
    out.push({ e: 'sound', name: 'splash' }, { e: 'burst', x: this.plot.x, z: this.plot.z, color: w ? 0xff5a30 : 0x6a86ff });
    if (this.full) out.push({ e: 'toast', text: '🔔 It’s ready. Ring for dinner!' });
    return out;
  }

  /** What F would put in: whichever is on the hero's side of the pot (west dreamcaps, east peppers); −1 nothing. */
  private offer(hero: Spot): number {
    if (this.full || !near(hero, this.plot, 2.9)) return -1;
    const side = hero.x < this.plot.x ? 0 : 1;
    return this.bag[side] ? side : this.bag[1 - side] ? 1 - side : -1;
  }

  tuple(): number[] {
    return [this.picked, ...this.bag, ...this.pot, q2(this.cook.x), q2(this.cook.z), q2(this.cook.yaw), this.route.length ? 1 : 0, this.does === 'listen' ? 1 : 0, ...this.rung.map(q2)];
  }
  read(t: readonly number[]): void {
    [this.cook.x, this.cook.z, this.cook.yaw] = t.slice(5, 8);
    this.route = t[8] ? [{ ...this.cook }] : [];
    this.does = t[9] ? 'listen' : 'stir';
    t.slice(10, 13).forEach((v, k) => (this.rung[k] = v));
    this.picked = t[0];
    this.bag = [t[1], t[2]];
    this.pot = [t[3], t[4]];
  }
  draw(dt: number, time: number): void {
    // (Dinner served, he has run for it.)
    this.him.visible = this.stage !== 2;
    this.him.position.x = ease(this.him.position.x, this.cook.x, dt, 14);
    this.him.position.z = ease(this.him.position.z, this.cook.z, dt, 14);
    this.him.rotation.y = this.cook.yaw;
    const goes = this.route.length > 0;
    this.him.position.y = goes ? Math.abs(Math.sin(time * 7)) * 0.07 : 0;
    this.legs.forEach((l, k) => (l.position.z = goes ? Math.sin(time * 7 + k * Math.PI) * 0.2 : 0));
    this.huh.visible = this.does === 'listen';
    this.pans.forEach((p, k) => (p.rotation.x = this.rung[k] > COOK.again - 2.5 ? Math.sin(time * 14) * 0.35 * (this.rung[k] - COOK.again + 2.5) : 0));
    this.plants.forEach((p, k) => {
      p.visible = !(this.picked & (1 << k));
    });
    this.broth.color.setRGB(0.4 + this.pot[1] * 0.2, 0.36 - (this.pot[0] + this.pot[1]) * 0.07, 0.18 + this.pot[0] * 0.25);
    this.broth.emissive.copy(this.broth.color).multiplyScalar(0.15 * (this.pot[0] + this.pot[1]));
    this.steam.forEach((s, k) => {
      const t = (time * 0.35 + k / 3) % 1;
      s.position.set(this.plot.x + Math.sin(k * 4 + time) * 0.3, 1.5 + t * 1.8, this.plot.z);
      s.material.opacity = 0.22 * Math.sin(t * Math.PI);
    });
    this.gong.children[0].rotation.x = this.stage === 2 ? Math.sin(time * 9) * 0.12 : this.full ? Math.sin(time * 5) * 0.07 : 0;
  }
  line(): string {
    if (this.stage === 2) return this.dinner === 'sleepy' ? 'The camp is having a nap' : this.dinner === 'fiery' ? 'The chieftain has a belly ache' : 'Nobody asked for seconds';
    if (this.full) return 'Ring the dinner gong!';
    return this.bag[0] + this.bag[1] ? `Into the pot: 🍄 to sleep, 🌶️ to burn · ${this.pot[0] + this.pot[1]} of 3` : `Spoil the stew: 🍄 or 🌶️ from the larder. A clanging pan sends the cook away · ${this.pot[0] + this.pot[1]} of 3`;
  }
  override prompt(hero: Spot): { text: string } | null {
    if (this.stage !== 1) return null;
    if (this.full) return near(hero, this.at(3.4, -1.2), 2.6) ? { text: 'Ring for dinner' } : null;
    const w = this.offer(hero);
    return w < 0 ? null : { text: w ? 'Drop in a fire pepper 🌶️' : 'Drop in a dreamcap 🍄' };
  }
}

/** Q13 Their Own Catapult: turn it by looking, hold for how far, let go. Three powder stores to hit, or whatever else you like. */
export const SHOT = { near: 7, far: 42, swing: 2.6, fly: 1.3, blast: 3.8, damage: 26, wait: 0.9 };

export class Catapult extends SideQuest {
  /** Bit k: store k is gone. */
  down = 0;
  yaw = Math.PI;
  /** How far the shot is set for (m; 0: not being set), and the stone in the air: 0–1 of its way. */
  reach = 0;
  air = -1;
  private from: Spot;
  to: Spot;
  private held = 0;
  private wait = 0;
  private readonly frame: THREE.Group;
  private readonly arm: THREE.Group;
  private readonly stone: THREE.Group;
  private readonly mark: THREE.Mesh;
  private readonly stores: { whole: THREE.Group; ash: THREE.Group; bulk: Solid }[] = [];

  constructor(plot: QuestPlot) {
    super(plot);
    this.from = this.to = { x: plot.x, z: plot.z };
    const wood = 0x6b4526;
    this.arm = new THREE.Group();
    this.arm.position.set(0, 1.15, 0.3);
    this.arm.add(...weld(part(box(0.2, 0.2, 2.6), wood, 0, 0, -0.9), part(tube(0.42, 0.25, 0.3, 9), 0x3f3a36, 0, 0.12, -2.1), part(box(0.7, 0.7, 0.7), 0x55525c, 0, -0.1, 0.65)));
    this.frame = thing(this.arm, ...weld(
      part(box(0.24, 0.3, 3.2), wood, -0.75, 0.45, 0), part(box(0.24, 0.3, 3.2), wood, 0.75, 0.45, 0), part(box(1.7, 0.24, 0.24), wood, 0, 0.45, 1.3), part(box(1.7, 0.24, 0.24), wood, 0, 0.45, -1.3),
      part(box(0.2, 1.4, 0.2), wood, -0.75, 1, 0.3), part(box(0.2, 1.4, 0.2), wood, 0.75, 1, 0.3), part(tube(0.09, 0.09, 1.8, 7).rotateZ(Math.PI / 2), 0x8a8790, 0, 1.15, 0.3),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => part(tube(0.42, 0.42, 0.16, 12).rotateZ(Math.PI / 2), 0x4c321d, x * 0.96, 0.42, z * 1.05)),
    ));
    this.put(this.frame, plot);
    this.solids.push({ x: plot.x, z: plot.z, radius: 1.35 });
    this.stone = this.put(thing(part(new THREE.IcosahedronGeometry(0.42, 0), 0x77737d)), plot);
    this.mark = this.put(ring(SHOT.blast, 0xff8040, 0.35, 0.8), plot);
    for (const p of plot.spots) {
      const barrel = (x: number, y: number, z: number) => [part(tube(0.36, 0.36, 0.85, 10), 0x8a3a24, x, y, z), part(tube(0.39, 0.39, 0.1, 10), 0x3a3238, x, y + 0.2, z), part(tube(0.39, 0.39, 0.1, 10), 0x3a3238, x, y - 0.2, z)];
      const target = sign('🎯', 1.6);
      target.position.y = 3.6;
      const whole = this.put(thing(...weld(...barrel(-0.42, 0.43, 0), ...barrel(0.42, 0.43, 0.1), ...barrel(0, 0.43, -0.65), ...barrel(0, 1.28, -0.2)), target, beam(0xff8040)), p);
      const ash = this.put(thing(...weld(part(tube(1.1, 1.3, 0.06, 12), 0x1c1716, 0, 0.03, 0), part(box(0.5, 0.12, 0.2).rotateY(0.6), 0x33241c, 0.4, 0.1, 0.3), part(box(0.4, 0.12, 0.2).rotateY(-0.9), 0x33241c, -0.5, 0.1, -0.2))), p);
      this.stores.push({ whole, ash, bulk: this.block({ x: p.x, z: p.z - 0.15 }, 0.95) });
    }
  }

  get count(): number {
    return [0, 1, 2].filter((k) => this.down & (1 << k)).length;
  }

  step(i: Step): QuestEvent[] {
    const out: QuestEvent[] = [];
    this.unblock(this.stores.filter((_, k) => this.down & (1 << k)).map((s) => s.bulk));
    if (this.stage === 0 && near(i.hero, this.plot, this.plot.r + 3)) this.stage = 1;
    this.wait = Math.max(0, this.wait - i.dt);
    if (this.air >= 0) {
      this.air += i.dt / SHOT.fly;
      if (this.air >= 1) {
        this.air = -1;
        this.wait = SHOT.wait;
        const { x, z } = this.to;
        out.push({ e: 'sound', name: 'rocks' }, { e: 'burst', x, z, color: 0xffa050, big: true }, { e: 'hit', x, z, r: SHOT.blast, n: SHOT.damage }, { e: 'foes', x, z, r: SHOT.blast + 2, do: 'stun', s: 2 });
        this.plot.spots.forEach((p, k) => {
          if (this.down & (1 << k) || !near(p, this.to, SHOT.blast)) return;
          this.down |= 1 << k;
          out.push({ e: 'sound', name: 'burst' }, { e: 'burst', ...p, color: 0xff5020, big: true }, { e: 'hit', ...p, r: 7, n: SHOT.damage * 1.5 }, { e: 'toast', text: `${ico('quests/catapult')} ${this.count} of 3 powder stores` });
        });
        // Without powder the chieftain has nothing left to throw.
        if (this.stage < 2 && this.count === 3) return this.win(...out, { e: 'guardian', share: 0.15 });
      }
      return out;
    }
    const at = near(i.hero, this.plot, 3.1);
    if (at) this.yaw = Math.atan2(i.aim.x, i.aim.z);
    if (at && i.held && this.wait === 0) {
      this.held += i.dt;
      // Out and back again, as long as it's held.
      this.reach = SHOT.near + ((SHOT.far - SHOT.near) * (1 - Math.cos((this.held / SHOT.swing) * Math.PI))) / 2;
      this.to = { x: this.plot.x + Math.sin(this.yaw) * this.reach, z: this.plot.z + Math.cos(this.yaw) * this.reach };
    } else if (this.held > 0) {
      const thrown = at && this.held > 0.12;
      this.held = 0;
      this.reach = 0;
      if (thrown) {
        this.air = 0;
        this.from = { x: this.plot.x, z: this.plot.z };
        out.push({ e: 'sound', name: 'whoosh' });
      }
    }
    return out;
  }

  tuple(): number[] {
    return [this.down, q2(this.yaw), q2(this.reach), q2(this.air), q2(this.to.x), q2(this.to.z)];
  }
  read(t: readonly number[]): void {
    [this.down, this.yaw, this.reach, this.air] = t;
    this.to = { x: t[4], z: t[5] };
  }
  draw(dt: number, time: number): void {
    const turn = Math.atan2(Math.sin(this.yaw - this.frame.rotation.y), Math.cos(this.yaw - this.frame.rotation.y));
    this.frame.rotation.y += turn * (1 - Math.exp(-10 * dt));
    const up = this.air >= 0 && this.air < 0.5;
    this.arm.rotation.x += ((up ? 1.9 : -0.15 - (this.reach / SHOT.far) * 0.25) - this.arm.rotation.x) * (1 - Math.exp(-(up ? 22 : 4) * dt));
    this.mark.visible = this.reach > 0 || this.air >= 0;
    this.mark.position.set(this.to.x, 0.12, this.to.z);
    this.mark.rotation.y = time;
    this.stone.visible = this.air >= 0;
    const a = Math.max(0, this.air);
    this.stone.position.set(this.from.x + (this.to.x - this.from.x) * a, 2.4 * (1 - a) + Math.sin(a * Math.PI) * 9, this.from.z + (this.to.z - this.from.z) * a);
    this.stone.rotation.x = time * 8;
    this.stores.forEach((s, k) => {
      const gone = !!(this.down & (1 << k));
      s.whole.visible = !gone;
      s.ash.visible = gone;
    });
  }
  line(): string {
    return this.stage === 2 ? 'The powder is gone. The catapult is yours' : `Hit the powder stores with the catapult · ${this.count} of 3`;
  }
  override prompt(hero: Spot): { text: string; progress?: number } | null {
    if (!near(hero, this.plot, 3.1) || this.stage === 0) return null;
    return { text: this.air >= 0 ? 'Look out below…' : 'Look to aim, hold, let go', progress: this.reach ? (this.reach - SHOT.near) / (SHOT.far - SHOT.near) : 0 };
  }
}
