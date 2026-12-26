import * as THREE from 'three';
import { beam, box, glow, matte, near, part, q2, ring, sign, SideQuest, thing, tube, type QuestEvent, type Spot, type Step, weld } from './kit';
import type { QuestPlot } from '../world/plots';

/** Q12 What's for Dinner: put three of what grows about the camp in the orcs' pot, then ring for dinner. What you put in decides. */
const POT = 3;
export type Dinner = 'sleepy' | 'fiery' | 'odd';

export class Stew extends SideQuest {
  /** Bit k: plant k is picked (0–2 dreamcaps, 3–5 fire peppers); what's in the bag and in the pot. */
  picked = 0;
  bag: [number, number] = [0, 0];
  pot: [number, number] = [0, 0];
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
    plot.spots.forEach((p, k) => {
      const bits: THREE.Mesh[] = [];
      for (let j = 0; j < 3; j++) {
        const [x, z] = [Math.cos(j * 2.1) * 0.35, Math.sin(j * 2.1) * 0.35];
        if (k < 3) bits.push(part(tube(0.07, 0.1, 0.4, 6), 0xe8e4f4, x, 0.2, z), part(new THREE.SphereGeometry(0.24, 9, 6, 0, 7, 0, 1.6), matte(0x5a78ff, 0.6), x, 0.36, z));
        else bits.push(part(new THREE.ConeGeometry(0.1, 0.42, 6).rotateX(Math.PI), matte(0xff3a18, 0.6), x, 0.5, z), part(new THREE.ConeGeometry(0.3, 0.3, 5), 0x3f7a30, x, 0.72, z));
      }
      const b = beam(k < 3 ? 0x7a96ff : 0xff6a40);
      this.plants.push(this.put(thing(...weld(...bits), b), p));
    });
  }

  get dinner(): Dinner {
    return this.pot[0] === POT ? 'sleepy' : this.pot[1] === POT ? 'fiery' : 'odd';
  }
  private get full(): boolean {
    return this.pot[0] + this.pot[1] >= POT;
  }

  step(i: Step): QuestEvent[] {
    if (this.stage === 2) return [];
    const out: QuestEvent[] = [];
    if (this.stage === 0 && near(i.hero, this.plot, this.plot.r + 2)) this.stage = 1;
    this.plot.spots.forEach((p, k) => {
      if (this.picked & (1 << k) || !(near(i.hero, p, 1.4) || near(i.fam, p, 1.4))) return;
      this.stage = 1;
      this.picked |= 1 << k;
      this.bag[k < 3 ? 0 : 1]++;
      out.push({ e: 'sound', name: 'pop' }, { e: 'toast', text: k < 3 ? '🍄 A dreamcap. It makes you yawn' : '🌶️ A fire pepper. Your eyes water' });
    });
    if (!i.pressed) return out;
    if (this.full) {
      if (!near(i.hero, this.at(3.4, -1.2), 2.6)) return out;
      const { x, z } = this.plot;
      const all: QuestEvent = { e: 'sound', name: 'clang' };
      if (this.dinner === 'sleepy') return this.win(...out, all, { e: 'toast', text: '😴 The camp yawns… and sits down' }, { e: 'foes', x, z, r: 70, do: 'calm', s: 45 });
      if (this.dinner === 'fiery') return this.win(...out, all, { e: 'toast', text: '🥵 The chieftain had three bowls!' }, { e: 'guardian', share: 0.18 }, { e: 'hit', x, z, r: 40, n: 8 });
      return this.win(...out, all, { e: 'toast', text: '🤢 Everybody runs for the bushes' }, { e: 'foes', x, z, r: 55, do: 'scare', s: 16 }, { e: 'guardian', share: 0.08 });
    }
    const w = this.offer(i.hero);
    if (w < 0) return out;
    this.bag[w]--;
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
    return [this.picked, ...this.bag, ...this.pot];
  }
  read(t: readonly number[]): void {
    this.picked = t[0];
    this.bag = [t[1], t[2]];
    this.pot = [t[3], t[4]];
  }
  draw(_dt: number, time: number): void {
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
    return this.bag[0] + this.bag[1] ? `Into the pot: 🍄 to sleep, 🌶️ to burn · ${this.pot[0] + this.pot[1]} of 3` : `Spoil the orcs’ stew: pick 🍄 or 🌶️ nearby · ${this.pot[0] + this.pot[1]} of 3`;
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
  private readonly stores: { whole: THREE.Group; ash: THREE.Group }[] = [];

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
      this.stores.push({ whole, ash });
    }
  }

  get count(): number {
    return [0, 1, 2].filter((k) => this.down & (1 << k)).length;
  }

  step(i: Step): QuestEvent[] {
    const out: QuestEvent[] = [];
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
          out.push({ e: 'sound', name: 'burst' }, { e: 'burst', ...p, color: 0xff5020, big: true }, { e: 'hit', ...p, r: 7, n: SHOT.damage * 1.5 }, { e: 'toast', text: `💥 ${this.count} of 3 powder stores` });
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
