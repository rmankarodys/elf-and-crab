import { ico } from '../icons';
import * as THREE from 'three';
import { box, ease, either, glow, matte, near, ownMatte, part, q2, ring, SideQuest, sign, thing, tube, type QuestEvent, type Spot, type Step, type QuestInfo, weld } from './kit';
import type { QuestPlot } from '../world/plots';

/** Q20 The Stone Watcher: move while its eye is shut. Pillars hide you, and it can only look at one of you. */
export const WATCH = { open: 1.9, shut: [1.6, 3], warn: 0.55, still: 0.7, line: 9.2, reach: 2.2 };

/** How high its eye is (m). */
const EYE = 2.1;

export class Watcher extends SideQuest {
  /** The eye: shut, about to open, or open; and whether the familiar has caught it. */
  eye: 0 | 1 | 2 = 0;
  fooled = false;
  /** The hero has set out from the line. */
  out = false;
  private t = 0;
  private due = 2;
  private famWas: Spot | null = null;
  private readonly stand: Spot;
  private readonly pillars: Spot[];
  private readonly lid: THREE.Mesh;
  private readonly iris: THREE.Mesh;
  private readonly shine: THREE.Sprite;
  private readonly head: THREE.Group;
  private readonly look: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly fire: THREE.Group;

  constructor(plot: QuestPlot) {
    super(plot);
    this.stand = this.at(0, -10);
    const stone = 0x5c5660;
    this.iris = part(new THREE.SphereGeometry(0.8, 18, 12), ownMatte(0xffb020, 1), 0, EYE, 0.8);
    this.lid = part(new THREE.SphereGeometry(0.92, 18, 12), 0x4a444e, 0, EYE, 0.77);
    this.shine = glow(0xffb030, 6, 0.6);
    this.shine.position.set(0, EYE, 1.7);
    this.head = new THREE.Group();
    this.head.add(part(new THREE.IcosahedronGeometry(1.7, 1).scale(1.1, 0.95, 0.75), stone, 0, EYE, 0), part(box(3, 0.45, 0.9), 0x4a444e, 0, EYE + 1.15, 0.35), this.iris, this.lid, this.shine);
    this.put(thing(part(box(4.4, 0.6, 2), 0x443f48, 0, 0.3, 0), part(box(0.9, 2.2, 1.2), stone, -2, 1.1, 0.2), part(box(0.9, 2.2, 1.2), stone, 2, 1.1, 0.2), this.head), this.stand);
    this.solids.push({ ...this.stand, radius: 1.7 });
    this.pillars = [[-4, 3.5], [3.6, 0.6], [-3, -3.4]].map(([x, z]) => this.at(x, z));
    for (const p of this.pillars) {
      this.put(thing(part(tube(0.75, 0.9, 2.6, 8), 0x6a636e, 0, 1.3, 0), part(tube(1, 1, 0.3, 8), 0x57515b, 0, 2.65, 0)), p);
      this.solids.push({ ...p, radius: 0.95 });
    }
    this.look = this.put(ring(WATCH.line, 0xffb030, WATCH.line - 0.1, 0.1), plot);
    this.look.position.y = 0.08;
    this.fire = this.put(thing(part(new THREE.OctahedronGeometry(0.32), matte(0xff6a20, 1.2), 0, 1, 0), glow(0xff7a30, 2, 0.6)), this.at(0, -8));
  }

  /** Behind a pillar, as the Watcher sees it. */
  private hidden(p: Spot): boolean {
    return this.pillars.some((c) => {
      const [ax, az] = [c.x - this.stand.x, c.z - this.stand.z];
      const len = Math.hypot(ax, az);
      const along = ((p.x - this.stand.x) * ax + (p.z - this.stand.z) * az) / len;
      const aside = Math.abs((p.x - this.stand.x) * az - (p.z - this.stand.z) * ax) / len;
      return along > len && along < len + 3.2 && aside < 1;
    });
  }

  step(i: Step): QuestEvent[] {
    const famRuns = !!i.fam && !!this.famWas && Math.hypot(i.fam.x - this.famWas.x, i.fam.z - this.famWas.z) / i.dt > 1.5;
    this.famWas = i.fam && { ...i.fam };
    if (this.stage === 2) return [];
    if (this.stage === 0) {
      if (!near(i.hero, this.plot, this.plot.r + 1)) return [];
      this.stage = 1;
    }
    const out: QuestEvent[] = [];
    this.t += i.dt;
    const line = this.plot.z + WATCH.line;
    const inside = near(i.hero, this.plot, this.plot.r + 1);
    if (!inside) this.out = false;
    else if (i.hero.z > line) this.out = true; // (from the line on it counts)
    if (this.t >= this.due) {
      this.t = 0;
      if (this.eye === 0) {
        this.eye = 1;
        this.due = WATCH.warn;
        if (inside) out.push({ e: 'sound', name: 'rocks' });
      } else if (this.eye === 1) {
        this.eye = 2;
        this.due = WATCH.open;
        // Something running about under its nose has its eye first.
        this.fooled = famRuns && near(i.fam, this.stand, 7);
        if (inside) out.push({ e: 'note', n: 0 });
      } else {
        this.eye = 0;
        this.fooled = false;
        this.due = WATCH.shut[0] + i.rng() * (WATCH.shut[1] - WATCH.shut[0]);
        if (inside) out.push({ e: 'note', n: 3 });
      }
    }
    // (A moment to stop in, once it's open.)
    const seen = this.eye === 2 && this.t > 0.22 && !this.fooled && inside && i.hero.z < line && (i.speed > WATCH.still || i.wild) && !this.hidden(i.hero);
    if (seen) {
      this.eye = 0;
      this.t = 0;
      this.due = 1.6;
      return [...out, { e: 'put', ...this.at(0, WATCH.line + 1.6) }, { e: 'sound', name: 'whoosh' }, { e: 'burst', x: i.hero.x, z: i.hero.z, color: 0xffb030 }, { e: 'toast', text: `${ico('quests/watcher')} It saw you move. Back to the line!` }];
    }
    if (this.out && near(i.hero, this.at(0, -8), WATCH.reach)) return this.win(...out, { e: 'guardian', share: 0.12 }, { e: 'burst', ...this.at(0, -8), color: 0xff7a30, big: true });
    return out;
  }

  tuple(): number[] {
    return [this.eye, this.fooled ? 1 : 0];
  }
  read(t: readonly number[]): void {
    this.eye = t[0] as 0 | 1 | 2;
    this.fooled = t[1] === 1;
  }
  draw(dt: number, time: number): void {
    const open = this.stage === 2 ? 0 : [0, 0.25, 1][this.eye];
    this.lid.scale.y = ease(this.lid.scale.y, 1 - open * 0.88, dt, 12);
    this.lid.position.y = EYE + (1 - this.lid.scale.y) * 0.8;
    this.shine.material.opacity = ease(this.shine.material.opacity, open * 0.75, dt, 12);
    this.head.rotation.y = ease(this.head.rotation.y, this.fooled ? 0.7 : 0, dt, 8);
    const m = this.look.material;
    m.opacity = ease(m.opacity, this.stage === 1 ? (this.eye === 2 ? (this.fooled ? 0.05 : 0.42) : this.eye ? 0.16 : 0.04) : 0, dt, 12);
    m.color.setHex(this.eye === 2 ? 0xff5030 : 0xffb030);
    this.fire.visible = this.stage < 2;
    this.fire.children[0].rotation.y = time * 1.6;
  }
  line(): string {
    if (this.stage === 2) return 'The Watcher’s fire is out';
    return this.eye === 2 ? (this.fooled ? 'It’s looking at your friend: run!' : 'Don’t move!') : 'Creep up and take its fire · stop when the eye opens';
  }
}

/** Q21 Draw a Star Beast: walk from star to star. Which beast you draw is which help you get. */
const STARS = 7;
export const BEASTS_OF_STARS = [
  { icon: '🐻', name: 'the Bear', color: 0xffb050, way: [0, 2, 5, 3, 0], gift: 'It will strike the first blow at the guardian' },
  { icon: '🐢', name: 'the Turtle', color: 0x60e090, way: [2, 4, 6, 1, 3, 2], gift: 'Its shell makes you hardier' },
  { icon: '🦅', name: 'the Eagle', color: 0x70b8ff, way: [5, 1, 4, 0, 5], gift: 'Its feather makes you lighter on your feet' },
];

export class StarBeast extends SideQuest {
  /** Stars walked, in order; and which beast it became (−1). */
  walked: number[] = [];
  beast = -1;
  private hero: Spot;
  private readonly stars: { at: Spot; mat: THREE.MeshStandardMaterial; halo: THREE.Sprite }[] = [];
  private readonly drawn: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly hints: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; beast: number; leg: number }[] = [];
  private readonly spirits: THREE.Sprite[] = [];
  private on = -1;

  constructor(plot: QuestPlot) {
    super(plot);
    this.hero = plot;
    const disc = part(new THREE.CircleGeometry(plot.r - 0.6, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x141a34, roughness: 0.35, emissive: 0x0a1030, emissiveIntensity: 0.6 }), 0, 0.05, 0);
    disc.castShadow = false;
    this.put(thing(disc), plot);
    for (let k = 0; k < STARS; k++) {
      const at = this.star(k);
      const mat = ownMatte(0xe8f0ff, 0.4);
      const halo = glow(0xbcd0ff, 1.8, 0.4);
      halo.position.y = 0.5;
      this.put(thing(part(tube(0.62, 0.7, 0.14, 5), mat, 0, 0.1, 0), halo), at);
      this.stars.push({ at, mat, halo });
    }
    const strip = (color: number, opacity: number) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
      this.group.add(m);
      return m;
    };
    BEASTS_OF_STARS.forEach((b, k) => {
      for (let leg = 0; leg + 1 < b.way.length; leg++) {
        const mesh = strip(b.color, 0.35);
        this.span(mesh, this.star(b.way[leg]), this.star(b.way[leg + 1]), 0.1, (k - 1) * 0.16);
        this.hints.push({ mesh, beast: k, leg });
      }
      const s = sign(b.icon, 1.5);
      const p = this.star(b.way[0]);
      this.spirits.push(this.put(s, { x: plot.x + (p.x - plot.x) * 1.16, z: plot.z + (p.z - plot.z) * 1.16 }, 2.2));
    });
    for (let k = 0; k < 6; k++) this.drawn.push(strip(0xffffff, 0.95));
  }

  star(k: number): Spot {
    const a = (k / STARS) * Math.PI * 2 + 0.2;
    return this.at(Math.sin(a) * (this.plot.r - 2.6), Math.cos(a) * (this.plot.r - 2.6));
  }

  private span(m: THREE.Mesh, a: Spot, b: Spot, w: number, aside = 0): void {
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const len = Math.hypot(dx, dz) || 0.01;
    m.position.set((a.x + b.x) / 2 - (dz / len) * aside, 0.13, (a.z + b.z) / 2 + (dx / len) * aside);
    m.rotation.y = Math.atan2(dx, dz);
    m.scale.set(w, 1, len);
  }

  /** The beasts the stars walked so far can still become. */
  private get open(): number[] {
    return BEASTS_OF_STARS.flatMap((b, k) => (this.walked.every((s, j) => b.way[j] === s) ? [k] : []));
  }

  step(i: Step): QuestEvent[] {
    this.hero = i.hero;
    if (this.stage === 2) return [];
    if (this.stage === 0) {
      if (!near(i.hero, this.plot, this.plot.r + 1)) return [];
      this.stage = 1;
    }
    const at = this.stars.findIndex((s) => near(i.hero, s.at, 0.95));
    if (at === this.on) return [];
    this.on = at;
    if (at < 0 || at === this.walked[this.walked.length - 1]) return [];
    const before = this.walked.length;
    this.walked.push(at);
    if (!this.open.length) {
      // (Only as much is lost as doesn't fit: the last stars may be another beast's first.)
      while (this.walked.length && !this.open.length) this.walked.shift();
      return before > 1 && !this.walked.length ? [{ e: 'sound', name: 'fizzle' }, { e: 'toast', text: '✨ That line isn’t in the sky. Begin at one of the pictures' }] : [];
    }
    const out: QuestEvent[] = [{ e: 'note', n: this.walked.length + 1 }];
    const done = this.open.find((k) => BEASTS_OF_STARS[k].way.length === this.walked.length);
    if (done === undefined) return out;
    this.beast = done;
    const b = BEASTS_OF_STARS[done];
    out.push({ e: 'toast', text: `${b.icon} ${b.name[0].toUpperCase()}${b.name.slice(1)} wakes. ${b.gift}` }, { e: 'burst', x: this.plot.x, z: this.plot.z, color: b.color, big: true });
    if (done === 0) out.push({ e: 'guardian', share: 0.15 });
    else if (done === 1) out.push({ e: 'hardy', n: 25 });
    else out.push({ e: 'swift', by: 0.12 });
    return this.win(...out);
  }

  tuple(): number[] {
    return [this.beast, q2(this.hero.x), q2(this.hero.z), ...this.walked];
  }
  read(t: readonly number[]): void {
    this.beast = t[0];
    this.hero = { x: t[1], z: t[2] };
    this.walked = t.slice(3);
  }
  draw(dt: number, time: number): void {
    const open = this.open;
    this.hints.forEach((h) => {
      const next = this.walked.length ? h.leg === this.walked.length - 1 : true;
      h.mesh.visible = this.stage < 2 && open.includes(h.beast) && h.leg >= this.walked.length - 1;
      h.mesh.material.opacity = next && this.walked.length ? 0.55 + Math.sin(time * 5) * 0.25 : 0.22;
    });
    this.drawn.forEach((m, k) => {
      const a = this.walked[k];
      const b = this.walked[k + 1];
      const last = k === this.walked.length - 1 && this.stage === 1 && near(this.hero, this.plot, this.plot.r);
      m.visible = a !== undefined && (b !== undefined || last);
      if (!m.visible) return;
      this.span(m, this.star(a), b !== undefined ? this.star(b) : this.hero, 0.2);
      if (this.beast >= 0) m.material.color.setHex(BEASTS_OF_STARS[this.beast].color);
    });
    this.stars.forEach((s, k) => {
      const on = this.walked.includes(k);
      s.mat.emissiveIntensity = ease(s.mat.emissiveIntensity, on ? 1.3 : 0.35 + Math.sin(time * 2 + k) * 0.12, dt, 8);
      s.halo.material.opacity = on ? 0.9 : 0.35;
    });
    this.spirits.forEach((s, k) => {
      const won = this.beast === k;
      s.visible = this.stage < 2 ? open.includes(k) : won;
      s.position.y = ease(s.position.y, won ? 5 + Math.sin(time) * 0.3 : 2.2 + Math.sin(time * 2 + k) * 0.12, dt, 3);
      s.scale.setScalar(ease(s.scale.x, won ? 4 : 1.5, dt, 3));
      if (won) {
        s.position.x = ease(s.position.x, this.plot.x, dt, 3);
        s.position.z = ease(s.position.z, this.plot.z, dt, 3);
      }
    });
  }
  line(): string {
    if (this.stage === 2) return `${BEASTS_OF_STARS[this.beast]?.icon ?? '✨'} ${BEASTS_OF_STARS[this.beast]?.name ?? 'The beast'} watches over you`.replace('the ', 'The ');
    return this.walked.length > 1 ? 'Follow the bright line to the next star' : 'Draw a star beast with your feet: 🐻 strikes, 🐢 protects, 🦅 quickens';
  }
}

/** Q22 The Dwarves' Door: three plates, all down at once. Two boulders, and whoever else you can find. */
export const DOOR = { plate: 1.15, hold: 0.8, rock: 0.85 };

/** What stands in the vault: one may be taken. */
export const TREASURES: (NonNullable<QuestInfo['item']> & { good: string })[] = [
  { slot: 'gloves', rarity: 'epic', name: 'Forge-King’s Gauntlets', art: 10, stats: { damage: 0.12, crit: 0.06 }, good: 'to hit hard' },
  { slot: 'armor', rarity: 'epic', name: 'Dragonfire Mail', art: 10, stats: { armor: 0.12, maxHp: 25 }, good: 'to stand firm' },
  { slot: 'helmet', rarity: 'epic', name: 'Emberstone Crown', art: 9, stats: { maxMana: 24, manaRegen: 1.4 }, good: 'to cast more' },
];

export class DwarfDoor extends SideQuest {
  readonly rocks: Spot[];
  readonly plates: Spot[];
  /** Bit k: plate k is down; how far the door is up, 0–1. */
  down = 0;
  up = 0;
  /** The door is up for good; which treasure was taken (−1: none yet). */
  opened = false;
  chosen = -1;
  private readonly shut: { x: number }[];
  private readonly stands: { prize: THREE.Group; cage: THREE.Group }[] = [];
  private rumble = 0;
  private readonly boulders: THREE.Group[] = [];
  private readonly pads: { group: THREE.Group; mat: THREE.MeshStandardMaterial }[] = [];
  private readonly slab: THREE.Group;
  private readonly seen: Spot[];

  constructor(plot: QuestPlot) {
    super(plot);
    this.rocks = [this.at(-2.4, 0.2), this.at(2.2, -0.6)];
    this.seen = this.rocks.map((r) => ({ ...r }));
    this.plates = [this.at(-4.4, 3), this.at(4.4, 2.6), this.at(0, 4.6)];
    for (const p of this.plates) {
      const mat = ownMatte(0xc09040, 0.15);
      this.pads.push({ group: this.put(thing(part(box(2, 0.22, 2), mat, 0, 0.11, 0), part(box(2.4, 0.08, 2.4), 0x3c3638, 0, 0.03, 0)), p), mat });
    }
    for (const r of this.rocks) this.boulders.push(this.put(thing(part(new THREE.IcosahedronGeometry(DOOR.rock, 1), 0x7a7078, 0, DOOR.rock * 0.92, 0)), r));
    const wall = 0x4c464a;
    const gate = this.at(0, -6);
    this.slab = new THREE.Group();
    this.slab.add(part(box(2.3, 2.9, 0.4), 0x7d6a4a, 0, 1.45, 0), part(new THREE.OctahedronGeometry(0.34), matte(0xffb040, 0.8), 0, 1.7, 0.25), part(box(1.6, 0.12, 0.08), 0xc09040, 0, 2.4, 0.22), part(box(1.6, 0.12, 0.08), 0xc09040, 0, 0.7, 0.22));
    this.put(thing(part(box(2, 3.6, 1.6), wall, -2.2, 1.8, 0), part(box(2, 3.6, 1.6), wall, 2.2, 1.8, 0), part(box(6.4, 0.9, 1.6), wall, 0, 3.4, 0), part(box(0.3, 3, 0.2), 0xc09040, -1.35, 1.5, 0.76), part(box(0.3, 3, 0.2), 0xc09040, 1.35, 1.5, 0.76), this.slab), gate);
    const blade = { ...this.at(0, -6), radius: 1.1 };
    this.shut = [blade];
    this.solids.push(blade, { ...this.at(-2.15, -6), radius: 0.85 }, { ...this.at(2.15, -6), radius: 0.85 });
    // The treasures, each on its stand under a cage that is up.
    const gold = matte(0xffc040, 0.35);
    plot.spots.forEach((p, k) => {
      const shapes = [
        [-1, 1].flatMap((e) => [part(box(0.26, 0.34, 0.2), 0xb8542c, e * 0.24, 0.22, 0), part(tube(0.17, 0.13, 0.26, 8), gold, e * 0.24, 0, 0)]),
        [part(new THREE.SphereGeometry(0.4, 10, 8).scale(1, 1.15, 0.6), 0xb8542c, 0, 0.15, 0), part(box(0.86, 0.14, 0.4), gold, 0, 0.42, 0), part(new THREE.OctahedronGeometry(0.12), matte(0xff7a20, 1), 0, 0.2, 0.27)],
        [part(new THREE.TorusGeometry(0.33, 0.07, 6, 16).rotateX(Math.PI / 2), gold, 0, 0.05, 0), ...[0, 1, 2, 3, 4].map((j) => part(new THREE.ConeGeometry(0.08, 0.32, 5), gold, Math.sin(j * 1.257) * 0.33, 0.24, Math.cos(j * 1.257) * 0.33)), part(new THREE.OctahedronGeometry(0.13), matte(0xff7a20, 1), 0, 0.16, 0.36)],
      ][k];
      const prize = this.put(thing(...shapes, glow(0xffb040, 2.2, 0.4)), p, 1.6);
      this.put(thing(...weld(part(tube(0.62, 0.8, 1.05, 8), 0x5c5458, 0, 0.52, 0), part(tube(0.72, 0.72, 0.14, 8), 0xc09040, 0, 1.08, 0))), p);
      const cage = this.put(thing(...weld(...[0, 1, 2, 3, 4, 5, 6, 7].map((j) => part(tube(0.04, 0.04, 1.5, 5), 0x3a3b40, Math.sin(j * 0.785) * 0.7, 0.75, Math.cos(j * 0.785) * 0.7)), part(tube(0.76, 0.76, 0.1, 12), 0x3a3b40, 0, 1.52, 0))), p, 3.4);
      this.stands.push({ prize, cage });
      this.solids.push({ ...p, radius: 0.8 });
    });
  }

  step(i: Step): QuestEvent[] {
    if (this.stage === 2) return [];
    if (this.stage === 0) {
      if (!either(i, this.plot, this.plot.r)) return [];
      this.stage = 1;
    }
    if (this.opened) return this.choose(i);
    const out: QuestEvent[] = [];
    this.rumble = Math.max(0, this.rumble - i.dt);
    // Lean on a boulder and it rolls ahead of you.
    const roll = (r: Spot, from: Spot, reach: number): boolean => {
      const [dx, dz] = [r.x - from.x, r.z - from.z];
      const d = Math.hypot(dx, dz) || 0.01;
      if (d >= reach) return false;
      r.x = from.x + (dx / d) * reach;
      r.z = from.z + (dz / d) * reach;
      return true;
    };
    for (const r of this.rocks) {
      for (const p of [i.hero, i.fam]) if (p && roll(r, p, DOOR.rock + 0.5) && !this.rumble) {
        this.rumble = 0.9;
        out.push({ e: 'sound', name: 'rocks' });
      }
    }
    roll(this.rocks[1], this.rocks[0], DOOR.rock * 2);
    for (const r of this.rocks) {
      for (const s of this.solids) roll(r, s, DOOR.rock + s.radius);
      // Never so far out that nobody could get behind it.
      const [dx, dz] = [r.x - this.plot.x, r.z - this.plot.z];
      const d = Math.hypot(dx, dz);
      const most = this.plot.r - 2.6;
      if (d > most) {
        r.x = this.plot.x + (dx / d) * most;
        r.z = this.plot.z + (dz / d) * most;
      }
      r.z = Math.max(r.z, this.plot.z - 2.8); // (nor against the wall)
    }
    const was = this.down;
    this.down = this.plates.reduce((b, p, k) => b | (near(i.hero, p, DOOR.plate) || near(i.fam, p, DOOR.plate) || this.rocks.some((r) => near(r, p, DOOR.plate)) ? 1 << k : 0), 0);
    const n = (b: number) => [0, 1, 2].filter((k) => b & (1 << k)).length;
    if (n(this.down) > n(was)) out.push({ e: 'sound', name: 'clang' }, { e: 'note', n: n(this.down) * 2 });
    this.up = Math.max(0, Math.min(1, this.up + (this.down === 7 ? i.dt / DOOR.hold : -i.dt)));
    if (this.up < 1) return out;
    this.raise();
    return [...out, { e: 'sound', name: 'door' }, { e: 'banner', text: `${ico('quests/plates')} The dwarves’ door is open!` }, { e: 'hardy', n: 20 }, { e: 'toast', text: '“Three we made. One is yours.”' }];
  }

  override get next(): Spot {
    return this.opened ? this.plot.spots[1] : this.plot;
  }

  private raise(): void {
    this.opened = true;
    this.unblock(this.shut);
  }

  /** Which treasure the hero stands at (−1: none). */
  private atStand(hero: Spot): number {
    return this.opened && this.chosen < 0 ? this.plot.spots.findIndex((p) => near(hero, p, 2.2)) : -1;
  }

  /** In the vault: take one, and the cages come down over the others. */
  private choose(i: Step): QuestEvent[] {
    const k = this.atStand(i.hero);
    if (k < 0 || !i.pressed) return [];
    this.chosen = k;
    this.prize = TREASURES[k];
    return this.win({ e: 'sound', name: 'clang' }, ...this.plot.spots.flatMap((p, j): QuestEvent[] => (j === k ? [] : [{ e: 'burst', ...p, color: 0x8a8690 }])));
  }

  override prompt(hero: Spot): { text: string } | null {
    const k = this.atStand(hero);
    return this.stage !== 1 || k < 0 ? null : { text: `Take the ${TREASURES[k].name}: ${TREASURES[k].good}` };
  }

  tuple(): number[] {
    return [this.down, q2(this.up), this.opened ? 1 : 0, this.chosen, ...this.rocks.flatMap((r) => [q2(r.x), q2(r.z)])];
  }
  read(t: readonly number[]): void {
    [this.down, this.up] = t;
    if (t[2] && !this.opened) this.raise();
    this.chosen = t[3];
    this.rocks.forEach((r, k) => {
      r.x = t[4 + k * 2];
      r.z = t[5 + k * 2];
    });
  }
  draw(dt: number, time: number): void {
    this.stands.forEach((s, k) => {
      s.prize.visible = this.chosen !== k;
      s.prize.rotation.y = time * 0.7 + k;
      s.cage.position.y = ease(s.cage.position.y, this.chosen >= 0 && this.chosen !== k ? 1.1 : 3.4, dt, 9);
    });
    this.boulders.forEach((b, k) => {
      const [r, s] = [this.rocks[k], this.seen[k]];
      const [x, z] = [ease(s.x, r.x, dt, 22), ease(s.z, r.z, dt, 22)];
      // (It rolls as far as it goes.)
      const [dx, dz] = [x - s.x, z - s.z];
      const d = Math.hypot(dx, dz);
      if (d > 1e-4) b.children[0].rotateOnWorldAxis(new THREE.Vector3(dz / d, 0, -dx / d), d / DOOR.rock);
      s.x = x;
      s.z = z;
      b.position.set(x, 0, z);
    });
    this.pads.forEach((p, k) => {
      const on = !!(this.down & (1 << k)) || this.opened;
      p.group.children[0].position.y = ease(p.group.children[0].position.y, on ? 0.02 : 0.11, dt, 12);
      p.mat.emissiveIntensity = on ? 0.8 : 0.12;
    });
    this.slab.position.y = ease(this.slab.position.y, (this.opened ? 1 : this.up) * 2.75, dt, 5);
  }
  line(): string {
    if (this.stage === 2) return `${TREASURES[Math.max(0, this.chosen)].name}: yours`;
    if (this.opened) return 'Take one treasure. Only one';
    return `Hold all three plates down: roll the boulders, stand on one · ${[0, 1, 2].filter((k) => this.down & (1 << k)).length} of 3`;
  }
}
