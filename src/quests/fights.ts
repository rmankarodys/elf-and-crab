import * as THREE from 'three';
import { ico } from '../icons';
import type { QuestPlot } from '../world/plots';
import { beam, box, ease, either, glow, matte, near, ownMatte, part, q2, ring, sign, SideQuest, thing, tube, weld, type Foe, type QuestEvent, type Spot, type Step } from './kit';

/**
 * Fights with a goal (docs/requirements/fights-with-a-goal.md): one on each level but the last, won by doing
 * something. Protect, close, take, stop, chase, hold: no two ask for the same. Whatever has to be shot is a
 * `mark`, a foe nobody sees; its picture is drawn here.
 */

/** Puts a foe of `kind` there, awake (none on the tablet, which only looks on). */
const call = (i: Step, kind: Parameters<NonNullable<Step['spawn']>>[0], p: Spot, hp?: number): Foe | null => i.spawn?.(kind, p.x, p.z, hp) ?? null;
const living = (list: readonly Foe[]) => list.filter((f) => f.alive);
/** A foe up to no good right now. */
const able = (f: Foe) => f.alive && !f.stunned && !f.calmed;
const legsAt = (legs: readonly THREE.Object3D[], time: number, on: boolean, rate = 14) => legs.forEach((l, s) => (l.rotation.x = on ? Math.sin(time * rate + s * Math.PI) * 0.8 : 0));

// ── 1 · The Woodland: protect ───────────────────────────────────────────────────────────────────

export const FAWN = { sees: 15, seconds: 32, waves: [0.5, 9, 18], each: 2, most: 4, from: 15, reach: 2.4, drain: 6, bites: 2, shield: 0.2, stands: 2.6, calms: 4, gone: 14 };

/** Wolves are after a fawn: keep them off it until the herd comes back. */
export class Fawn extends SideQuest {
  /** Seconds held out, the waves come so far, its courage (0–1), and seconds until it's back (it ran). */
  held = 0;
  wave = 0;
  heart = 1;
  away = 0;
  shielded = false;
  private wolves: Foe[] = [];
  private readonly fawn: THREE.Group;
  private readonly herd: THREE.Group[] = [];
  private readonly bar: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private readonly bubble: THREE.Mesh;
  private readonly here: THREE.Sprite;
  private readonly fear = sign('💧', 0.6);
  private home = 0;

  constructor(plot: QuestPlot) {
    super(plot);
    this.fawn = this.put(deer(0.84, false, true), plot);
    this.bar = this.put(ring(1.5, 0x9fe08a, 0.22, 0.9), plot, 0.07);
    this.bubble = this.put(new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 10), new THREE.MeshBasicMaterial({ color: 0x8fe8f5, transparent: true, opacity: 0.22, depthWrite: false })), plot, 0.6);
    this.here = this.put(beam(0x9fe08a), plot, 4);
    this.fear.position.set(plot.x, 2.4, plot.z);
    this.group.add(this.fear);
    for (const [k, stag] of [true, false].entries()) this.herd.push(this.put(deer(stag ? 1.12 : 0.95, stag), this.at(k * 3 - 1.5, -16)));
  }

  override lure(f: Foe): (Spot & { radius: number }) | null {
    return this.stage === 1 && !this.away && this.wolves.includes(f) ? { x: this.plot.x, z: this.plot.z, radius: 0.8 } : null;
  }

  step(i: Step): QuestEvent[] {
    if (this.stage === 2) return [];
    if (this.stage === 0) {
      if (near(i.hero, this.plot, FAWN.sees)) this.stage = 1;
      return [];
    }
    if (this.away > 0) {
      if ((this.away -= i.dt) > 0) return [];
      [this.away, this.held, this.wave, this.heart] = [0, 0, 0, 1];
      return [];
    }
    // (Nobody there: nothing happens to it.)
    if (!this.wave && !near(i.hero, this.plot, FAWN.sees)) return [];
    const out: QuestEvent[] = [];
    this.held += i.dt;
    if (this.wave < FAWN.waves.length && this.held > FAWN.waves[this.wave]) {
      const from = i.rng() * Math.PI * 2;
      for (let k = 0; k < FAWN.each && living(this.wolves).length < FAWN.most; k++) {
        const a = from + k * 1.1;
        const w = call(i, 'direwolf', this.at(Math.sin(a) * FAWN.from, Math.cos(a) * FAWN.from));
        if (w) this.wolves.push(w);
      }
      this.wave++;
      out.push({ e: 'sound', name: 'howl' });
    }
    this.shielded = near(i.fam, this.plot, FAWN.stands);
    const biting = Math.min(FAWN.bites, this.wolves.filter((w) => able(w) && near(w, this.plot, FAWN.reach + w.radius)).length);
    this.heart = Math.max(0, Math.min(1, this.heart + ((biting ? -biting * FAWN.drain * (this.shielded ? FAWN.shield : 1) : FAWN.calms) / 100) * i.dt));
    if (this.heart === 0) {
      this.away = FAWN.gone;
      return [...out, { e: 'toast', text: `${ico('quests/fawn')} The fawn bolts! It will be back in a moment` }, { e: 'sound', name: 'whoosh' }];
    }
    const beaten = this.wave === FAWN.waves.length && this.wolves.length > 0 && !living(this.wolves).length;
    if (this.held < FAWN.seconds && !beaten) return out;
    // The stag drives off whoever is left.
    return this.win(...out, { e: 'foes', x: this.plot.x, z: this.plot.z, r: 16, do: 'scare', s: 7 }, { e: 'sound', name: 'calm' });
  }

  tuple(): number[] {
    return [q2(this.held), this.wave, q2(this.heart), q2(this.away), +this.shielded];
  }
  read(t: readonly number[]): void {
    [this.held, this.wave, this.heart, this.away] = t;
    this.shielded = !!t[4];
  }
  draw(dt: number, time: number): void {
    const { x, z } = this.plot;
    const [busy, gone] = [this.stage === 1, this.away > 0];
    this.fawn.visible = !gone;
    this.bar.visible = this.here.visible = busy && !gone;
    this.bubble.visible = busy && !gone && this.shielded;
    this.fear.visible = busy && !gone && this.wave > 0 && this.heart < 0.95;
    this.bar.scale.setScalar(0.5 + this.heart * 0.5);
    this.bar.material.color.setHex(this.heart > 0.6 ? 0x9fe08a : this.heart > 0.3 ? 0xffc050 : 0xff6a50);
    this.fawn.position.x = x + (busy && this.wave ? Math.sin(time * 38) * 0.02 : 0); // (it trembles)
    if (this.stage === 1) this.fawn.rotation.y = Math.sin(time * 0.7) * 1.2;
    this.home = ease(this.home, this.stage === 2 ? 1 : 0, dt, 1.1);
    this.herd.forEach((d, k) => {
      d.visible = this.home > 0.02;
      d.position.set(x + k * 3 - 1.5, 0, z - 16 + this.home * 13.6);
      const running = this.home > 0.02 && this.home < 0.93;
      legsAt(d.userData.legs as THREE.Object3D[], time, running, 12);
      d.children[0].position.y = running ? Math.abs(Math.sin(time * 12)) * 0.25 : 0;
    });
  }
  line(): string {
    if (this.stage === 2) return 'The herd came back for the fawn';
    if (this.away > 0) return 'The fawn ran off. It comes back in a moment';
    return `Keep the wolves off the fawn: ${Math.max(0, Math.ceil(FAWN.seconds - this.held))} s`;
  }
}

/** A deer (the one in forestLife.ts, plain): `spots`: a fawn's. */
function deer(size: number, stag: boolean, spots = false): THREE.Group {
  const [coat, pale, dark] = [spots ? 0xc88a4c : 0xb0733c, 0xf0e2c8, 0x2c2018];
  const body = new THREE.Group();
  body.add(...weld(
    part(new THREE.CapsuleGeometry(0.27, 0.62, 4, 9).rotateX(Math.PI / 2), coat, 0, 0.98, 0), part(new THREE.SphereGeometry(0.13, 7, 5), pale, 0, 1.08, -0.58),
    part(tube(0.09, 0.17, 0.62, 7).rotateX(0.35), coat, 0, 1.38, 0.55), part(new THREE.CapsuleGeometry(0.12, 0.2, 3, 7).rotateX(Math.PI / 2 + 0.15), coat, 0, 1.72, 0.78), part(new THREE.SphereGeometry(0.055, 6, 4), dark, 0, 1.69, 1),
    ...[-1, 1].flatMap((s) => [
      part(new THREE.ConeGeometry(0.06, 0.25, 5).rotateZ(-s * 1.05), coat, s * 0.19, 1.88, 0.62), part(new THREE.SphereGeometry(0.035, 5, 4), dark, s * 0.11, 1.78, 0.84),
      ...(stag ? [part(tube(0.018, 0.032, 0.55, 5).rotateZ(-s * 0.55), pale, s * 0.2, 2.1, 0.66), part(tube(0.012, 0.022, 0.26, 4).rotateX(0.7), pale, s * 0.24, 2.2, 0.75), part(tube(0.012, 0.022, 0.24, 4).rotateZ(s * 0.4), pale, s * 0.31, 2.38, 0.66)] : []),
      ...(spots ? [0, 1, 2].map((k) => part(new THREE.SphereGeometry(0.045, 5, 4), pale, s * 0.24, 1.08 - (k % 2) * 0.1, 0.25 - k * 0.24)) : []),
    ]),
  ));
  const legs = [[-0.14, 0.34], [0.14, -0.34], [0.14, 0.34], [-0.14, -0.34]].map(([lx, lz]) => {
    const leg = part(tube(0.07, 0.04, 0.88, 6).translate(0, -0.44, 0), coat, lx, 0.88, lz);
    body.add(leg);
    return leg;
  });
  const g = thing(body);
  body.scale.setScalar(size);
  g.userData.legs = legs;
  return g;
}

// ── 2 · The Crystal Cave: close ─────────────────────────────────────────────────────────────────

export const NEST = { sees: 13, hp: 45, every: 6, most: 4, all: 10, under: 2.2 };

/** Three egg sacs hang from the roof, and keep letting spiders down: shoot them down. A familiar under one holds it shut. */
export class Nest extends SideQuest {
  /** Bit k: sac k still hangs; its share of health; held shut by the familiar (−1: none). */
  hangs = 7;
  readonly left = [1, 1, 1];
  shut = -1;
  private readonly marks: (Foe | null)[] = [];
  private spiders: Foe[] = [];
  private dropped = 0;
  private wait = 1.5;
  private turn = 0;
  private readonly sacs: { group: THREE.Group; skin: THREE.MeshStandardMaterial; feet: THREE.Mesh }[] = [];
  readonly places: Spot[] = [0, 1, 2].map((k) => this.at(Math.sin(k * 2.09) * 3.9, Math.cos(k * 2.09) * 3.9));

  constructor(plot: QuestPlot) {
    super(plot);
    this.places.forEach((p) => {
      const skin = ownMatte(0xe6def2, 0.12);
      const eggs = [[0, 0, 0.34], [0.26, 0.24, -0.2], [-0.24, 0.3, -0.18], [0.02, -0.34, -0.1]].map(([x, y, z]) => part(new THREE.SphereGeometry(0.3, 8, 6), 0x8a62b8, x, y, z));
      const body = thing(part(new THREE.SphereGeometry(0.72, 11, 9).scale(1, 1.35, 1), skin), ...weld(...eggs.map((e) => (e.scale.setScalar(1.05), e))), part(tube(0.05, 0.16, 5, 5), 0xd8d0e4, 0, 3.3, 0), glow(0xc79bff, 2.4, 0.35));
      const feet = ring(NEST.under, 0x8fe8f5, 0.14, 0.75);
      this.put(feet, p, 0.07);
      this.sacs.push({ group: this.put(body, p, 1.9), skin, feet });
    });
    // Webs over the floor.
    for (let k = 0; k < 9; k++) {
      const w = part(tube(0.02, 0.02, 7.5, 3).rotateX(Math.PI / 2), 0xdcd6e8, 0, 0.05, 0);
      w.rotation.y = (k * Math.PI) / 9;
      this.put(w, plot, 0.05);
    }
  }

  step(i: Step): QuestEvent[] {
    if (this.stage === 2) return [];
    if (this.stage === 0) {
      if (!near(i.hero, this.plot, NEST.sees)) return [];
      this.stage = 1;
      this.places.forEach((p, k) => (this.marks[k] = call(i, 'mark', p, NEST.hp)));
      return [];
    }
    const out: QuestEvent[] = [];
    this.places.forEach((p, k) => {
      const m = this.marks[k];
      if (!m || !(this.hangs & (1 << k))) return;
      m.setPosition(p.x, p.z);
      this.left[k] = Math.max(0, m.hp / NEST.hp);
      if (m.alive) return;
      this.hangs &= ~(1 << k);
      out.push({ e: 'burst', x: p.x, z: p.z, color: 0xc79bff, big: true }, { e: 'sound', name: 'pop' });
    });
    if (!this.hangs) return this.win(...out);
    this.shut = i.trots ? -1 : this.places.findIndex((p, k) => this.hangs & (1 << k) && near(i.fam, p, NEST.under));
    if (!near(i.hero, this.plot, NEST.sees + 6) || (this.wait -= i.dt) > 0) return out;
    this.wait = NEST.every;
    this.spiders = living(this.spiders);
    // (There's an end to its eggs.)
    if (this.dropped >= NEST.all) return this.spiders.length ? out : this.win(...out);
    if (this.spiders.length >= NEST.most) return out;
    const open = this.places.flatMap((_, k) => (this.hangs & (1 << k) && k !== this.shut ? [k] : []));
    if (!open.length) return out;
    const p = this.places[open[this.turn++ % open.length]];
    const s = call(i, 'spider', p);
    if (s) this.spiders.push(s);
    this.dropped++;
    out.push({ e: 'burst', x: p.x, z: p.z, color: 0x8a62b8 });
    return out;
  }

  tuple(): number[] {
    return [this.hangs, this.shut, ...this.left.map(q2)];
  }
  read(t: readonly number[]): void {
    [this.hangs, this.shut] = t;
    this.left.forEach((_, k) => (this.left[k] = t[2 + k]));
  }
  draw(_dt: number, time: number): void {
    this.sacs.forEach(({ group, skin, feet }, k) => {
      const on = this.stage < 2 && !!(this.hangs & (1 << k));
      group.visible = on;
      feet.visible = on && this.stage === 1 && this.forFamiliar;
      if (!on) return;
      const held = this.shut === k;
      const beat = held ? 0 : Math.max(0, Math.sin(time * 3 + k * 2)) * 0.09;
      group.scale.set(1 + beat, 1 - beat * 0.5, 1 + beat);
      group.rotation.z = Math.sin(time * 1.3 + k) * 0.06;
      skin.emissive.setHex(held ? 0x5cd6ff : this.left[k] < 0.5 ? 0xff6a50 : 0xc79bff);
      skin.emissiveIntensity = held ? 0.5 : 0.12 + beat * 3;
    });
  }
  line(): string {
    if (this.stage === 2) return 'The nest is closed';
    const n = [0, 1, 2].filter((k) => this.hangs & (1 << k)).length;
    return `Shoot down the egg sacs: ${n} left`;
  }
}

// ── 3 · The Crypt: take ─────────────────────────────────────────────────────────────────────────

export const LANTERN = { sees: 13, light: 9, up: 2.6, guards: 3, takes: 1.7, ours: 5.5, lasts: 45 };

/** In the light of a ghost's lantern the dead get up again and again. Take it, and in yours they lie down. */
export class GhostLantern extends SideQuest {
  /** Where the lantern is; 0 the ghost's, 1 on the ground, 2 the hero's, 3 the familiar's, 4 burnt out; seconds it still burns. */
  readonly it: Spot;
  who = 0;
  left = 0;
  private ghost: Foe | null = null;
  private dead: { f: Foe; t: number }[] = [];
  private pulse = 0;
  private readonly lamp: THREE.Group;
  private readonly pool: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  private readonly flame = ownMatte(0x7dffb0, 1.4);
  private readonly shine = glow(0x7dffb0, 3.4, 0.7);
  private readonly up: THREE.Sprite;

  constructor(plot: QuestPlot) {
    super(plot);
    this.it = { x: plot.x, z: plot.z };
    this.lamp = thing(
      ...weld(part(tube(0.3, 0.34, 0.1, 6), 0x2f3038), part(tube(0.1, 0.32, 0.24, 6), 0x2f3038, 0, 0.72, 0), part(new THREE.TorusGeometry(0.16, 0.03, 5, 12), 0x2f3038, 0, 0.98, 0), ...[0, 1, 2, 3].map((k) => part(box(0.05, 0.56, 0.05), 0x2f3038, Math.cos(k * 1.57) * 0.26, 0.34, Math.sin(k * 1.57) * 0.26))),
      part(new THREE.OctahedronGeometry(0.2), this.flame, 0, 0.34, 0), this.shine,
    );
    this.shine.position.y = 0.4;
    this.put(this.lamp, plot, 1.6);
    this.pool = this.put(new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x6fffa8, transparent: true, opacity: 0.13, depthWrite: false })), plot, 0.06);
    this.up = this.put(beam(0x7dffb0), plot, 4);
  }

  override get next(): Spot {
    return this.who < 2 ? this.it : this.plot;
  }

  step(i: Step): QuestEvent[] {
    if (this.stage === 0) {
      if (!near(i.hero, this.plot, LANTERN.sees)) return [];
      this.stage = 1;
      this.ghost = call(i, 'ghost', this.plot);
      for (let k = 0; k < LANTERN.guards; k++) this.raise(i, this.at(Math.sin(k * 2.1) * 3, Math.cos(k * 2.1) * 3));
      return [];
    }
    const out: QuestEvent[] = [];
    if (this.who === 0 && this.ghost) {
      this.it.x = this.ghost.x;
      this.it.z = this.ghost.z;
      if (!this.ghost.alive) {
        this.who = 1;
        out.push({ e: 'toast', text: `${ico('quests/lantern')} The lantern falls. Pick it up!` }, { e: 'sound', name: 'clang' });
      } else for (const d of [...this.dead]) {
        if (d.f.alive || !near(d.f, this.it, LANTERN.light)) continue;
        if ((d.t += i.dt) < LANTERN.up) continue;
        this.dead.splice(this.dead.indexOf(d), 1);
        const p = { x: d.f.x, z: d.f.z };
        this.raise(i, p);
        out.push({ e: 'burst', ...p, color: 0x7dffb0 });
      }
      return out;
    }
    if (this.who === 1) {
      const fam = near(i.fam, this.it, LANTERN.takes);
      if (!fam && !near(i.hero, this.it, LANTERN.takes)) return out;
      this.who = fam ? 3 : 2;
      this.left = LANTERN.lasts;
      return this.win(...out);
    }
    if (this.who < 2 || this.who > 3) return out;
    const bearer = this.who === 3 ? i.fam ?? i.hero : i.hero;
    this.it.x = bearer.x;
    this.it.z = bearer.z;
    if ((this.left -= i.dt) <= 0) {
      this.who = 4;
      return [{ e: 'toast', text: `${ico('quests/lantern')} The ghost light flickers, and goes out` }, { e: 'sound', name: 'fizzle' }];
    }
    if ((this.pulse -= i.dt) <= 0) {
      this.pulse = 0.4;
      out.push({ e: 'foes', x: this.it.x, z: this.it.z, r: LANTERN.ours, do: 'stun', s: 0.6 });
    }
    return out;
  }

  private raise(i: Step, p: Spot): void {
    const f = call(i, 'skeleton', p);
    if (f) this.dead.push({ f, t: 0 });
  }

  tuple(): number[] {
    return [q2(this.it.x), q2(this.it.z), this.who, q2(this.left)];
  }
  read(t: readonly number[]): void {
    [this.it.x, this.it.z, this.who, this.left] = t;
  }
  draw(dt: number, time: number): void {
    const p = this.lamp.position;
    const far = Math.hypot(this.it.x - p.x, this.it.z - p.z) > 6;
    p.x = far ? this.it.x : ease(p.x, this.it.x, dt, 14);
    p.z = far ? this.it.z : ease(p.z, this.it.z, dt, 14);
    p.y = ease(p.y, this.who === 1 ? 0.1 : this.who > 1 ? 2.5 : 1.3, dt, 6);
    const lit = this.who < 4;
    this.lamp.visible = lit;
    this.lamp.rotation.z = Math.sin(time * 2.4) * 0.14;
    this.flame.emissive.setHex(this.who > 1 ? 0xffd98a : 0x7dffb0);
    this.flame.emissiveIntensity = 1.2 + Math.sin(time * 9) * 0.3;
    this.shine.material.color.setHex(this.who > 1 ? 0xffd98a : 0x7dffb0);
    this.pool.visible = lit && this.stage > 0 && this.who !== 1;
    this.pool.position.set(p.x, 0.06, p.z);
    this.pool.scale.setScalar((this.who > 1 ? LANTERN.ours : LANTERN.light) * (1 + Math.sin(time * 2) * 0.02));
    this.pool.material.color.setHex(this.who > 1 ? 0xffd98a : 0x6fffa8);
    this.up.visible = this.who === 1;
    this.up.position.set(p.x, 4, p.z);
  }
  line(): string {
    if (this.stage === 2) return this.who < 4 ? `In your light the dead lie down: ${Math.ceil(this.left)} s` : 'The ghost’s lantern has burnt out';
    return this.who === 1 ? 'Pick up the lantern' : 'The dead get up in the ghost’s light. Take its lantern!';
  }
}

// ── 4 · The Orc Fort: stop ──────────────────────────────────────────────────────────────────────

export const DRUM = { sees: 24, hears: 34, hp: 170, beat: 0.62, by: 1.4, guards: ['orcwarrior', 'orcwarrior', 'orcarcher'] as const, grabs: 2, reach: 2.4 };

/** An orc beats a great drum, and everyone in hearing is faster for it. Stop him, or take his sticks from behind. */
export class Drummer extends SideQuest {
  left = 1;
  /** How far along the familiar is with his sticks (0–1). */
  grab = 0;
  private mark: Foe | null = null;
  private beat = 0;
  private readonly him: THREE.Group;
  private readonly arms: THREE.Group[];
  private readonly skin = ownMatte(0xe8d2a4, 0.05);
  private readonly torn: THREE.Object3D;
  private readonly waves: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[] = [];
  private readonly behind: THREE.Mesh;
  private readonly dizzy = sign('💫', 1);
  private readonly note = sign('🥁', 1.1);

  constructor(plot: QuestPlot) {
    super(plot);
    this.torn = part(new THREE.CircleGeometry(0.6, 7).rotateX(-Math.PI / 2), 0x1c1410, 0.1, 1.56, 0.1);
    this.put(thing(
      ...weld(
        part(tube(1.35, 1.05, 1.4, 14), 0x7a3b24, 0, 0.8, 0), part(new THREE.TorusGeometry(1.33, 0.1, 6, 20).rotateX(Math.PI / 2), 0xd8b040, 0, 1.48, 0), part(new THREE.TorusGeometry(1.1, 0.08, 6, 20).rotateX(Math.PI / 2), 0x4a2a18, 0, 0.2, 0),
        ...Array.from({ length: 7 }, (_, k) => part(new THREE.ConeGeometry(0.13, 0.4, 5).rotateX(Math.PI / 2).rotateY((k * Math.PI * 2) / 7), 0xf0e6cc, Math.sin((k * Math.PI * 2) / 7) * 1.35, 0.85, Math.cos((k * Math.PI * 2) / 7) * 1.35)),
        ...[-1, 1].flatMap((s) => [part(tube(0.1, 0.14, 3.6, 6), 0x55371f, s * 2.1, 1.8, -1.6), part(box(0.9, 1.5, 0.06), 0xa02a20, s * 2.1, 2.7, -1.5)]),
      ),
      part(tube(1.27, 1.27, 0.06, 18), this.skin, 0, 1.52, 0), this.torn,
    ), plot);
    const green = 0x7f9a4a;
    this.arms = [-1, 1].map((s) => {
      const arm = new THREE.Group();
      arm.position.set(s * 0.72, 1.85, 0.15);
      arm.add(...weld(part(tube(0.17, 0.2, 0.8, 7).rotateX(Math.PI / 2), green, 0, 0, 0.36), part(tube(0.05, 0.05, 0.9, 6).rotateX(Math.PI / 2), 0xcaa06a, 0, 0.04, 1.1), part(new THREE.SphereGeometry(0.19, 8, 6), 0xe8dcc0, 0, 0.04, 1.55)));
      return arm;
    });
    this.him = thing(
      ...weld(
        part(box(0.42, 0.8, 0.44), 0x4a3524, -0.3, 0.4, 0), part(box(0.42, 0.8, 0.44), 0x4a3524, 0.3, 0.4, 0), part(new THREE.SphereGeometry(0.78, 12, 9).scale(1, 1, 0.82), green, 0, 1.4, 0), part(tube(0.8, 0.74, 0.3, 12), 0x6a3a22, 0, 0.95, 0),
        part(new THREE.SphereGeometry(0.44, 11, 8), green, 0, 2.4, 0.08), part(box(0.52, 0.22, 0.3), green, 0, 2.2, 0.34), part(new THREE.SphereGeometry(0.46, 10, 6, 0, 7, 0, 1.3), 0x55505c, 0, 2.48, 0.04),
        ...[-1, 1].flatMap((e) => [part(new THREE.ConeGeometry(0.08, 0.26, 6), 0xf4ecd8, e * 0.18, 2.36, 0.48), part(new THREE.SphereGeometry(0.06, 7, 6), 0x1c1410, e * 0.17, 2.48, 0.46), part(new THREE.ConeGeometry(0.12, 0.5, 6).rotateZ(-e * 0.9), 0xf0e6cc, e * 0.5, 2.78, 0)]),
      ),
      ...this.arms, this.dizzy, this.note,
    );
    this.dizzy.position.y = 3.4;
    this.note.position.y = 3.6;
    this.put(this.him, this.at(0, -1.75));
    for (let k = 0; k < 3; k++) this.waves.push(this.put(ring(1, 0xffb040, 0.08, 0.5), plot, 0.08));
    this.behind = this.put(ring(1.1, 0x8fe8f5, 0.14, 0.8), this.at(0, -3.4), 0.07);
  }

  step(i: Step): QuestEvent[] {
    if (this.stage === 2) return [];
    if (this.stage === 0) {
      if (!near(i.hero, this.plot, DRUM.sees)) return [];
      this.stage = 1;
      this.mark = call(i, 'mark', this.at(0, -0.7), DRUM.hp);
      DRUM.guards.forEach((kind, k) => call(i, kind, this.at((k - 1) * 3.2, 4.4)));
      return [{ e: 'banner', text: `${ico('quests/drum')} The drum drives them on. Stop the drummer!` }];
    }
    const m = this.mark;
    if (m) {
      const p = this.at(0, -0.7);
      m.setPosition(p.x, p.z);
      this.left = Math.max(0, m.hp / DRUM.hp);
    }
    const sticks = !i.trots && near(i.fam, this.at(0, -3.4), DRUM.reach);
    this.grab = Math.max(0, Math.min(1, this.grab + ((sticks ? 1 : -2) * i.dt) / DRUM.grabs));
    if ((m && !m.alive) || this.grab >= 1) {
      if (m?.alive) m.removed = true;
      this.left = this.grab >= 1 ? this.left : 0;
      const { x, z } = this.plot;
      return this.win({ e: 'foes', x, z, r: DRUM.hears, do: 'stun', s: 2.5 }, { e: 'burst', x, z, color: 0xe8d2a4, big: true }, { e: 'sound', name: 'clang' });
    }
    if (!near(i.hero, this.plot, DRUM.hears + 8)) return [];
    const out: QuestEvent[] = [{ e: 'haste', x: this.plot.x, z: this.plot.z, r: DRUM.hears, by: DRUM.by }];
    if ((this.beat -= i.dt) <= 0) {
      this.beat += DRUM.beat;
      if (near(i.hero, this.plot, DRUM.hears)) out.push({ e: 'sound', name: 'drum' });
    }
    return out;
  }

  tuple(): number[] {
    return [q2(this.left), q2(this.grab)];
  }
  read(t: readonly number[]): void {
    [this.left, this.grab] = t;
  }
  draw(_dt: number, time: number): void {
    const [on, over] = [this.stage === 1, this.stage === 2];
    const t = (time / DRUM.beat) % 2;
    this.arms.forEach((a, k) => (a.rotation.x = over ? 0.9 : on ? -0.75 + Math.abs(((t + k) % 2) - 1) * 1.05 : -0.2));
    this.him.rotation.x = over ? -0.16 : 0;
    this.him.position.y = over ? -0.35 : on ? Math.abs(Math.sin((time * Math.PI) / DRUM.beat)) * 0.07 : 0;
    this.torn.visible = over && this.left <= 0;
    this.dizzy.visible = over;
    this.note.visible = on;
    this.dizzy.position.x = Math.sin(time * 4) * 0.3;
    this.skin.emissive.setHex(this.left < 0.4 ? 0xff5030 : 0xffc070);
    this.skin.emissiveIntensity = on ? 0.15 + Math.max(0, Math.cos((time * Math.PI * 2) / DRUM.beat)) * 0.35 : 0.05;
    this.waves.forEach((w, k) => {
      const s = (time / (DRUM.beat * 3) + k / 3) % 1;
      w.visible = on;
      w.scale.setScalar(1.5 + s * 9);
      w.material.opacity = 0.5 * (1 - s);
    });
    this.behind.visible = on && this.forFamiliar;
    this.behind.scale.setScalar(1 + Math.sin(time * 5) * 0.06 - this.grab * 0.5);
  }
  line(): string {
    if (this.stage === 2) return this.left > 0 ? 'Somebody has taken his sticks' : 'The drum is broken';
    return 'The drum makes the orcs faster. Stop the drummer!';
  }
}

// ── 5 · The Flooded Hall: chase ─────────────────────────────────────────────────────────────────

export const THIEF = { sees: 13, speed: 6.9, catch: 1.7, stumble: 0.9, again: 2.4, drops: 6, coin: 4, scared: 4.5, winds: 2.2, back: 18, easier: 0.07 };

/** A goblin runs off with a sack of gold: catch him before his rotor takes him away. He's back soon, if it does. */
export class Thief extends SideQuest {
  /** How far along his way he is (m); seconds he's still down (a stumble); what he does; seconds of it. */
  run = 0;
  down = 0;
  does: 'waits' | 'runs' | 'winds' | 'gone' = 'waits';
  private t = 0;
  tries = 0;
  private rest = 0;
  private spilt = 0;
  private mark: Foe | null = null;
  private readonly way: (Spot & { d: number })[] = [];
  readonly length: number;
  private readonly body: THREE.Group;
  private readonly legs: THREE.Mesh[] = [];
  private readonly blades: THREE.Object3D;
  private readonly here: THREE.Sprite;
  private readonly oof = sign('💢', 0.8);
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
    const skin = 0x7cb84a;
    this.blades = new THREE.Group();
    this.blades.add(...weld(part(box(2.1, 0.04, 0.2), 0x9aa0a8), part(box(0.2, 0.04, 2.1), 0x9aa0a8), part(tube(0.07, 0.07, 0.3, 6), 0x5a4632, 0, -0.12, 0)));
    this.blades.position.set(0, 2.1, -0.3);
    this.body = new THREE.Group();
    this.body.add(
      ...weld(
        part(new THREE.SphereGeometry(0.32, 10, 8).scale(1, 1.1, 0.8), 0x3a4a6a, 0, 0.75, 0), part(new THREE.SphereGeometry(0.29, 12, 9), skin, 0, 1.28, 0.02), part(box(0.6, 0.15, 0.32), 0x22202a, 0, 1.34, 0.12),
        part(new THREE.SphereGeometry(0.05, 7, 6), 0xfff2a0, -0.1, 1.35, 0.27), part(new THREE.SphereGeometry(0.05, 7, 6), 0xfff2a0, 0.1, 1.35, 0.27), part(new THREE.ConeGeometry(0.06, 0.24, 5).rotateX(Math.PI / 2), 0x5a9630, 0, 1.22, 0.36),
        part(new THREE.ConeGeometry(0.09, 0.45, 5).rotateZ(Math.PI / 2 - 0.2), skin, -0.42, 1.36, 0), part(new THREE.ConeGeometry(0.09, 0.45, 5).rotateZ(-Math.PI / 2 + 0.2), skin, 0.42, 1.36, 0),
        // His sack.
        part(new THREE.SphereGeometry(0.55, 10, 8).scale(1, 1.1, 0.9), 0xb08a52, 0, 1.15, -0.62), part(tube(0.24, 0.1, 0.3, 7), 0x94703e, 0, 1.8, -0.62), part(tube(0.14, 0.14, 0.05, 9), matte(0xffd34d, 0.4), 0.3, 1.66, -0.5),
      ),
      this.blades,
    );
    for (const s of [-1, 1]) {
      const leg = part(tube(0.08, 0.1, 0.5, 6).translate(0, -0.25, 0), skin, s * 0.14, 0.5, 0);
      this.legs.push(leg);
      this.body.add(leg);
    }
    this.here = beam(0xffd34d);
    this.oof.position.y = 2.6;
    this.put(thing(this.body, this.here, this.oof), plot);
  }

  private along(d: number): Spot {
    if (this.way.length < 2) return this.plot;
    let k = 0;
    while (k < this.way.length - 2 && this.way[k + 1].d < d) k++;
    const [a, b] = [this.way[k], this.way[k + 1]];
    const t = Math.max(0, Math.min(1, (d - a.d) / (b.d - a.d || 1)));
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
  }
  get spot(): Spot {
    return this.run > 0 ? this.along(this.run) : this.plot;
  }
  override get next(): Spot {
    return this.stage === 1 ? this.spot : this.plot;
  }

  step(i: Step): QuestEvent[] {
    if (this.stage === 2) return [];
    const out: QuestEvent[] = [];
    if (this.does === 'gone') {
      if ((this.t -= i.dt) > 0) return [];
      this.does = 'waits';
      this.run = this.spilt = 0;
      return this.stage ? [{ e: 'toast', text: '👺 “Couldn’t catch me! Hee hee!” The thief is back' }] : [];
    }
    if (this.does === 'waits') {
      if (!near(i.hero, this.plot, THIEF.sees)) return [];
      this.stage = 1;
      this.does = 'runs';
      this.rest = 1;
      this.mark = call(i, 'mark', this.plot);
      out.push({ e: 'banner', text: `${ico('quests/thief')} Stop, thief!` });
    }
    const at = this.spot;
    if (either(i, at, THIEF.catch)) return this.caught(out, at);
    const m = this.mark;
    this.rest -= i.dt;
    if (m) {
      m.setPosition(at.x, at.z);
      if (m.hp < m.maxHp) {
        // A hit trips him up (not again at once), and coins fly.
        m.hp = m.maxHp;
        if (this.rest <= 0) this.trip(out, at);
      }
    }
    // The familiar in his way: he's frightened out of his wits.
    if (this.rest <= 0 && this.does === 'runs' && !i.trots && near(i.fam, this.along(this.run + 3), THIEF.scared)) this.trip(out, at);
    if (this.down > 0) {
      this.down = Math.max(0, this.down - i.dt);
      return out;
    }
    if (this.does === 'runs') {
      this.run = Math.min(this.length, this.run + THIEF.speed * Math.max(0.65, 1 - this.tries * THIEF.easier) * i.dt);
      if (this.run / this.length > (this.spilt + 1) / (THIEF.drops + 1)) {
        this.spilt++;
        out.push({ e: 'coins', x: at.x, z: at.z, n: THIEF.coin });
      }
      if (this.run >= this.length) {
        this.does = 'winds';
        this.t = THIEF.winds;
        out.push({ e: 'toast', text: '👺 The thief winds up his rotor. Quick!' });
      }
    } else if ((this.t -= i.dt) <= 0) {
      this.does = 'gone';
      this.t = THIEF.back;
      this.tries++;
      if (m) m.removed = true;
      this.mark = null;
      out.push({ e: 'toast', text: `${ico('quests/thief')} He got away! But he’s never satisfied: he’ll be back` }, { e: 'sound', name: 'whoosh' });
    }
    return out;
  }

  private trip(out: QuestEvent[], at: Spot): void {
    this.down = THIEF.stumble;
    this.rest = THIEF.stumble + THIEF.again;
    out.push({ e: 'burst', x: at.x, z: at.z, color: 0xffd34d }, { e: 'sound', name: 'coin' });
  }

  private caught(out: QuestEvent[], at: Spot): QuestEvent[] {
    if (this.mark) this.mark.removed = true;
    this.mark = null;
    return this.win(...out, { e: 'burst', x: at.x, z: at.z, color: 0xffd34d, big: true });
  }

  tuple(): number[] {
    return [q2(this.run), q2(this.down), ['waits', 'runs', 'winds', 'gone'].indexOf(this.does), q2(this.t)];
  }
  read(t: readonly number[]): void {
    [this.run, this.down] = t;
    this.does = (['waits', 'runs', 'winds', 'gone'] as const)[t[2]] ?? 'waits';
    this.t = t[3];
  }
  draw(dt: number, time: number): void {
    this.shown = Math.abs(this.run - this.shown) > 6 ? this.run : ease(this.shown, this.run, dt, 20);
    const g = this.body.parent!;
    const [at, on] = [this.shown > 0 ? this.along(this.shown) : this.plot, this.shown > 0 ? this.along(this.shown + 0.6) : null];
    g.position.x = at.x;
    g.position.z = at.z;
    if (on && this.shown < this.length - 0.7) this.body.rotation.y = Math.atan2(on.x - at.x, on.z - at.z);
    const [won, runs] = [this.stage === 2, this.does === 'runs' && this.stage === 1 && !this.down];
    // Caught, he sits there without his sack's worth; gone, only for the moment he takes off.
    const flies = this.does === 'gone' ? (THIEF.back - this.t) * 7 : 0;
    g.visible = flies < 14;
    this.body.position.y = flies + (won || this.down ? -0.25 : runs ? Math.abs(Math.sin(time * 15)) * 0.16 : Math.abs(Math.sin(time * 4)) * 0.08);
    this.body.rotation.x = this.down ? 0.9 : won ? -0.3 : runs ? 0.18 : 0;
    this.blades.rotation.y = time * (this.does === 'winds' || this.does === 'gone' ? 26 : 0);
    this.here.visible = this.stage < 2;
    this.oof.visible = !!this.down || won;
    legsAt(this.legs, time, runs, 15);
  }
  line(): string {
    if (this.stage === 2) return 'Caught! The gold is yours';
    return this.does === 'gone' ? 'He’ll be back for more' : this.does === 'winds' ? 'Quick, before he takes off!' : 'Catch the thief! Arrows trip him up';
  }
}

// ── 6 · The Lava Chamber: hold ──────────────────────────────────────────────────────────────────

export const BELLOWS = { sees: 14, seconds: 20, both: 1.5, reach: 2.4, every: 9, most: 2, all: 6 };

/** The great bellows blow life into fire: turn their wheel until they're shut. One turns, the other keeps them off. */
export class Bellows extends SideQuest {
  /** How far shut (0–1), and who's at the wheel (1 hero, 2 familiar, 3 both). */
  shut = 0;
  hands = 0;
  private fires: Foe[] = [];
  private blown = 0;
  private wait = 2;
  private tick = 0;
  private readonly wheel: THREE.Group;
  private readonly bag: THREE.Group;
  private readonly mouth = ownMatte(0xff7a20, 1);
  private readonly heat: THREE.Sprite;
  private readonly foot: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private turned = 0;

  constructor(plot: QuestPlot) {
    super(plot);
    const [iron, wood, hide] = [0x4a4650, 0x6a4326, 0x8a4a2c];
    this.bag = thing(...weld(...[0, 1, 2, 3, 4].flatMap((k) => [part(box(2.6 - Math.abs(k - 2) * 0.12, 0.34, 2.8), hide, 0, 0.75 + k * 0.42, 0), part(box(2.75, 0.08, 2.95), iron, 0, 0.96 + k * 0.42, 0)])));
    this.put(this.bag, plot);
    this.put(thing(
      ...weld(
        part(box(3.1, 0.4, 3.3), wood, 0, 0.3, 0), ...[[-1.6, -1.7], [1.6, -1.7], [-1.6, 1.7], [1.6, 1.7]].map(([x, z]) => part(tube(0.16, 0.2, 3.9, 7), iron, x, 1.95, z)), part(box(3.6, 0.24, 3.8), wood, 0, 3.9, 0),
        part(tube(0.35, 0.75, 1.9, 10).rotateX(-Math.PI / 2), iron, 0, 0.9, -2.4), part(tube(0.11, 0.11, 1.8, 7).rotateX(Math.PI / 2), iron, 0, 1.45, 2.4),
      ),
      part(tube(0.42, 0.42, 0.1, 12).rotateX(Math.PI / 2), this.mouth, 0, 0.9, -3.36),
    ), plot);
    this.wheel = thing(...weld(part(new THREE.TorusGeometry(0.85, 0.1, 7, 20), 0xc89a3c), ...[0, 1, 2].map((k) => part(box(1.7, 0.1, 0.1).rotateZ((k * Math.PI) / 3), 0xc89a3c)), part(tube(0.18, 0.18, 0.24, 9).rotateX(Math.PI / 2), iron)));
    this.put(this.wheel, this.at(0, 3.3), 1.45);
    this.heat = this.put(glow(0xff7a20, 3.6, 0.7), this.at(0, -3.6), 1);
    this.foot = this.put(ring(1.5, 0xffd060, 0.16, 0.8), this.handle, 0.07);
    this.solids.push({ x: plot.x, z: plot.z, radius: 2.3 }, { ...this.at(0, -2.4), radius: 0.9 });
  }
  /** Where whoever turns the wheel stands. */
  get handle(): Spot {
    return this.at(0, 4.6);
  }

  step(i: Step): QuestEvent[] {
    if (this.stage === 2) return [];
    if (this.stage === 0) {
      if (near(i.hero, this.plot, BELLOWS.sees)) this.stage = 1;
      return [];
    }
    this.hands = +(i.held && near(i.hero, this.handle, BELLOWS.reach)) + (!i.trots && near(i.fam, this.handle, BELLOWS.reach) ? 2 : 0);
    const out: QuestEvent[] = [];
    if (this.hands) {
      this.shut = Math.min(1, this.shut + ((this.hands === 3 ? BELLOWS.both : 1) * i.dt) / BELLOWS.seconds);
      if ((this.tick -= i.dt) <= 0) {
        this.tick = 1.1;
        out.push({ e: 'sound', name: 'clang' });
      }
    }
    if (this.shut >= 1) return this.win(...out, { e: 'foes', x: this.plot.x, z: this.plot.z, r: 18, do: 'stun', s: 5 }, { e: 'sound', name: 'fizzle' });
    if (!near(i.hero, this.plot, BELLOWS.sees + 6) || (this.wait -= i.dt) > 0) return out;
    this.wait = BELLOWS.every;
    this.fires = living(this.fires);
    if (this.fires.length >= BELLOWS.most || this.blown >= BELLOWS.all) return out;
    const p = this.at((i.rng() - 0.5) * 3, -5.4);
    const f = call(i, 'fire', p);
    if (f) this.fires.push(f);
    this.blown++;
    out.push({ e: 'burst', ...p, color: 0xff7a20, big: true }, { e: 'sound', name: 'whoosh' });
    return out;
  }

  tuple(): number[] {
    return [q2(this.shut), this.hands];
  }
  read(t: readonly number[]): void {
    [this.shut, this.hands] = t;
  }
  draw(dt: number, time: number): void {
    const works = this.stage < 2;
    const open = works ? 1 - this.shut * 0.7 : 0.25;
    this.bag.scale.y = open * (works ? 0.88 + Math.sin(time * 1.8) * 0.12 : 1);
    this.turned = ease(this.turned, this.hands && works ? 1 : 0, dt, 5);
    this.wheel.rotation.z -= this.turned * 2.6 * dt;
    this.mouth.emissiveIntensity = works ? 0.7 + Math.max(0, -Math.cos(time * 1.8)) * (1 - this.shut) : 0.02;
    this.heat.visible = works;
    this.heat.material.opacity = 0.75 * (1 - this.shut * 0.7);
    this.foot.visible = this.stage === 1;
    this.foot.material.color.setHex(this.hands ? 0x9fe08a : 0xffd060);
  }
  line(): string {
    return this.stage === 2 ? 'The bellows are shut' : `Turn the wheel to shut the bellows: ${Math.round(this.shut * 100)}%`;
  }
  override prompt(hero: Spot): { text: string; progress?: number } | null {
    return this.stage === 1 && near(hero, this.handle, BELLOWS.reach) ? { text: 'Hold — turn the wheel', progress: this.shut } : null;
  }
}
