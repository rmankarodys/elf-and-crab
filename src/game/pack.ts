import * as THREE from 'three';
import { solid } from '../world/hills';
import { Aura } from '../player/aura';
import { BeastVisual, type BeastPose } from './beastVisual';
import { clampToArena, pushOutOfCircles, type Circle, type Point } from './combat';
import { SKILL_VALUES } from './skills';

export type AnimalKind = 'wolf' | 'bear';

/**
 * How each fights: metres a second, seconds between attacks and from raising a paw to the blow, reach
 * past the foe's own size, body radius, and its size against the monster of the same shape.
 */
const ANIMALS: Record<AnimalKind, { speed: number; every: number; wind: number; reach: number; radius: number; size: number; bar: number }> = {
  wolf: { speed: 9.5, every: 0.9, wind: 0, reach: 0.95, radius: 0.5, size: 0.52, bar: 1.35 },
  bear: { speed: 8, every: 1.2, wind: 0.32, reach: 2, radius: 1.2, size: 0.78, bar: 2.75 },
};

/** Where they trot when there's nothing to fight: beside and behind the hero (wolves, then the bear). */
const HEEL: Point[] = [{ x: 2.2, z: 1.1 }, { x: -2.2, z: 1.1 }, { x: 1.1, z: 2.5 }, { x: -1.1, z: 2.5 }];
const BEAR_HEEL: Point = { x: -3.4, z: -0.6 };
/** They hunt monsters this near the hero (m). */
export const HUNT = 14;
/** A blow taken: safe from the next one for this long (s). */
const SAFE = 1;
/** A bitten monster turns on the wolf for the first of these (s), and not again for the second. */
const GRUDGE = 1.5;
const GRUDGE_REST = 4;
/** Share of their health they get back each second with nobody to fight. */
const REST = 0.08;
const FALL = 0.9;
const RAGE = 0xffa53a;

/** What the pack needs to know of a monster. */
export interface Prey extends Point {
  radius: number;
  bossName: string | null;
}

export interface Around<F extends Prey> {
  hero: Point;
  /** Awake monsters it may go for. */
  foes: readonly F[];
  obstacles: readonly Circle[];
  time: number;
  /** Is it clear between two spots? */
  clear(a: Point, b: Point): boolean;
  /** The next step round the walls to the hero. */
  way(from: Point, radius: number): Point | null;
  /** Moves `p` back from an edge it would fall off. */
  keepOn?(p: Point): void;
}

/** A health bar over an animal: the back, and what's left of it. */
export class Bar {
  readonly group = new THREE.Group();
  private readonly left = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x7ddc5a, depthTest: false, transparent: true }));
  private readonly wide: number;

  constructor(wide: number, y: number) {
    this.wide = wide;
    const back = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x1b1720, depthTest: false, transparent: true, opacity: 0.8 }));
    back.scale.set(wide + 0.08, 0.17, 1);
    back.renderOrder = 8;
    this.left.renderOrder = 9;
    this.group.position.y = y;
    this.group.add(back, this.left);
  }

  /** Only shown once it's hurt. `color`: instead of green, yellow, red. */
  set(share: number, color?: number): void {
    this.group.visible = share > 0 && share < 0.995;
    if (!this.group.visible) return;
    this.left.scale.set(this.wide * share, 0.09, 1);
    this.left.center.set(0.5 / share, 0.5); // (keeps its left end in place)
    this.left.material.color.setHex(color ?? (share > 0.5 ? 0x7ddc5a : share > 0.25 ? 0xffc24a : 0xff5a4a));
  }
}

/** One of the Beast Master's animals: a wolf or the bear. */
export class Animal {
  readonly group = solid(new THREE.Group());
  readonly kind: AnimalKind;
  /** Wolves 0-3, the bear 9. */
  readonly id: number;
  readonly radius: number;
  health = 1;
  maxHealth = 1;
  /** Seconds until a fallen wolf is back. */
  back = 0;
  /** Seconds nothing can hurt it. */
  safe = 0;
  private readonly visual: BeastVisual;
  private readonly pose: BeastPose = { x: 0, z: 0, yaw: 0, y: 0, speed: 0, act: 0, mode: 0, flash: 0, stun: 0, death: 0, calm: 0 };
  private readonly bar: Bar;
  private readonly at = new THREE.Group();
  private readonly aura: Aura;
  private readonly def: (typeof ANIMALS)[AnimalKind];
  private wait = Math.random() * 0.5;
  /** The paw is up: seconds until it comes down. */
  private raised = 0;
  private snap = 0;
  private lost = 0;

  constructor(kind: AnimalKind, id: number) {
    this.kind = kind;
    this.id = id;
    this.def = ANIMALS[kind];
    this.radius = this.def.radius;
    this.visual = new BeastVisual(kind === 'bear' ? 'bear' : 'direwolf', 'pet', this.def.size);
    this.bar = new Bar(kind === 'bear' ? 1.7 : 0.8, this.def.bar);
    this.aura = new Aura(this.at);
    if (kind === 'bear') this.at.scale.setScalar(1.5);
    this.at.add(this.bar.group);
    if (kind === 'bear') this.bar.group.position.y /= 1.5;
    this.group.add(this.visual.group, this.at);
  }

  get x(): number {
    return this.pose.x;
  }

  get z(): number {
    return this.pose.z;
  }

  get yaw(): number {
    return this.pose.yaw;
  }

  get up(): boolean {
    return this.health > 0;
  }

  /** It has fallen and is gone from sight. */
  get gone(): boolean {
    return !this.up && this.pose.death >= 1;
  }

  place(x: number, z: number): void {
    Object.assign(this.pose, { x, z, y: 0, speed: 0, mode: 0, act: 0, flash: 0, death: 0 });
    this.raised = this.snap = this.lost = 0;
  }

  heal(share: number): void {
    if (this.up) this.health = Math.min(this.maxHealth, this.health + this.maxHealth * share);
  }

  /** Hits it for `amount`; true if it falls. */
  hurt(amount: number): boolean {
    if (!this.up || this.safe > 0) return false;
    this.health = Math.max(0, this.health - amount);
    this.safe = SAFE;
    this.pose.flash = 0.4; // (a milder flash than a monster's: it is one of ours)
    return !this.up;
  }

  /** Moves; true on the step its bite or paw lands on `foe`. `heel`: where it waits; `haste`: attacks this much faster. */
  update<F extends Prey>(dt: number, foe: F | null, heel: Point, around: Around<F>, haste: number): boolean {
    const p = this.pose;
    const D = this.def;
    p.flash = Math.max(0, p.flash - dt * 5);
    this.safe = Math.max(0, this.safe - dt);
    if (!this.up) {
      p.speed = 0;
      p.death = Math.min(1, p.death + dt / FALL);
      this.draw(dt, around.time, false);
      return false;
    }
    const quick = 1 + haste;
    this.wait = Math.max(0, this.wait - dt * quick);
    this.snap = Math.max(0, this.snap - dt);
    let landed = false;

    // To the foe, or to heel; round the walls when it can't get there straight.
    let goal: Point = foe ?? heel;
    let stop = foe ? foe.radius + D.reach * 0.75 : 0.5;
    const seen = around.clear(p, goal);
    if (!seen) {
      const step = around.way(p, D.radius);
      if (step) {
        goal = step;
        stop = 0.3;
      }
    }
    const away = Math.hypot(around.hero.x - p.x, around.hero.z - p.z);
    this.lost = !seen && away > 9 ? this.lost + dt : 0;
    if (away > 32 || this.lost > 3) {
      this.place(around.hero.x + HEEL[0].x * 0.6, around.hero.z + HEEL[0].z);
      goal = p;
    }
    const dx = goal.x - p.x;
    const dz = goal.z - p.z;
    const d = Math.hypot(dx, dz);
    if (this.raised > 0) {
      p.speed = 0;
      if (foe) p.yaw = Math.atan2(foe.x - p.x, foe.z - p.z);
      this.raised -= dt * quick;
      p.act = Math.min(1, 1 - this.raised / D.wind);
      if (this.raised <= 0) {
        this.snap = 0.22;
        landed = !!foe && Math.hypot(foe.x - p.x, foe.z - p.z) <= foe.radius + D.reach + 0.8;
      }
    } else {
      if (d > stop) {
        const speed = Math.min(D.speed * (d > 8 ? 1.2 : 1), (d - stop) * 8 + 1);
        p.x += (dx / d) * speed * dt;
        p.z += (dz / d) * speed * dt;
        p.yaw = Math.atan2(dx, dz);
        p.speed = speed;
      } else {
        p.speed = 0;
        if (foe) p.yaw = Math.atan2(dx, dz);
      }
      if (foe && seen && d <= foe.radius + D.reach && this.wait === 0) {
        this.wait = D.every;
        if (D.wind) this.raised = D.wind;
        else {
          this.snap = 0.22;
          landed = true;
        }
      }
    }
    p.mode = this.raised > 0 ? 1 : this.snap > 0 ? 2 : 0;
    if (p.mode === 2) p.act = 1;
    pushOutOfCircles(p, D.radius, around.obstacles);
    clampToArena(p, D.radius);
    around.keepOn?.(p);
    this.draw(dt, around.time, haste > 0);
    return landed;
  }

  /** Keeps clear of another one of the pack. */
  spread(o: Animal): void {
    const dx = this.x - o.x;
    const dz = this.z - o.z;
    const d = Math.hypot(dx, dz);
    const room = (this.radius + o.radius) * 0.95;
    if (d >= room) return;
    const push = (room - d) / 2;
    const [nx, nz] = d > 0.01 ? [dx / d, dz / d] : [1, 0];
    this.pose.x += nx * push;
    this.pose.z += nz * push;
    o.pose.x -= nx * push;
    o.pose.z -= nz * push;
  }

  private draw(dt: number, time: number, raging: boolean): void {
    this.group.visible = this.pose.death < 1;
    if (!this.group.visible) return;
    this.visual.apply(this.pose, dt, time);
    this.at.position.set(this.pose.x, 0, this.pose.z);
    this.bar.set(this.health / this.maxHealth);
    this.aura.set(raging ? RAGE : 0);
    this.aura.update(dt);
  }

  /** Network form: [id, x, z, yaw, speed, mode, act, flash, death, share of its health, raging]. */
  tuple(raging: boolean): number[] {
    const p = this.pose;
    return [this.id, p.x, p.z, p.yaw, p.speed, p.mode, p.act, p.flash, p.death, this.health / this.maxHealth, raging ? 1 : 0].map((v) => Math.round(v * 100) / 100);
  }

  /** Shows it from a network tuple (the familiar's tablet). */
  show(t: readonly number[], dt: number, time: number): void {
    const p = this.pose;
    [, p.x, p.z, p.yaw, p.speed, p.mode, p.act, p.flash, p.death, this.health] = t;
    this.draw(dt, time, t[10] === 1);
  }
}

/** The Beast Master's animals: up to four wolves, and the bear while it's there. */
export class Pack {
  readonly group = new THREE.Group();
  readonly wolves: Animal[] = [];
  bear: Animal | null = null;
  /** Seconds the bear still stays, and its level (index). */
  bearLeft = 0;
  bearRank = 0;
  /** Wild Roar: seconds left, and how much faster they attack. */
  rage = 0;
  private faster = 0;
  private wolfRank = 0;
  private readonly grudges = new Map<Prey, { wolf: Animal; t: number }>();

  /** Everyone still standing. */
  get standing(): Animal[] {
    const all = this.wolves.filter((w) => w.up);
    if (this.bear?.up) all.push(this.bear);
    return all;
  }

  get haste(): number {
    return this.rage > 0 ? this.faster : 0;
  }

  /** As many wolves as Wolf Pack at `rank` (0: none) gives, new ones beside the hero. */
  setWolves(rank: number, hero: Point): void {
    if (rank === this.wolfRank) return;
    this.wolfRank = rank;
    const V = SKILL_VALUES.wolfpack;
    const n = rank ? V.wolves[rank - 1] : 0;
    while (this.wolves.length > n) this.group.remove(this.wolves.pop()!.group);
    while (this.wolves.length < n) {
      const i = this.wolves.length;
      const w = new Animal('wolf', i);
      w.maxHealth = w.health = V.health[rank - 1];
      w.place(hero.x + HEEL[i].x, hero.z + HEEL[i].z);
      this.wolves.push(w);
      this.group.add(w.group);
    }
    for (const w of this.wolves) {
      if (w.up) w.health += V.health[rank - 1] - w.maxHealth;
      w.maxHealth = V.health[rank - 1];
    }
  }

  summonBear(r: number, at: Point): void {
    this.dismiss();
    const b = new Animal('bear', 9);
    b.maxHealth = b.health = SKILL_VALUES.bear.health[r];
    b.place(at.x, at.z);
    this.bear = b;
    this.bearRank = r;
    this.bearLeft = SKILL_VALUES.bear.seconds;
    this.group.add(b.group);
  }

  dismiss(): void {
    if (this.bear) this.group.remove(this.bear.group);
    this.bear = null;
    this.bearLeft = 0;
  }

  roar(r: number): void {
    const V = SKILL_VALUES.wildroar;
    this.rage = V.seconds;
    this.faster = V.faster[r];
    for (const a of this.standing) a.heal(V.heal[r]);
  }

  /** A new level: the wolves all there and well, the bear gone. */
  arrive(hero: Point): void {
    this.dismiss();
    this.rage = 0;
    this.grudges.clear();
    this.wolves.forEach((w, i) => {
      w.health = w.maxHealth;
      w.back = 0;
      w.place(hero.x + HEEL[i].x, hero.z + HEEL[i].z);
    });
  }

  /** Everyone back at the hero's heels at once (a gate has shut between them). */
  regroup(hero: Point): void {
    this.wolves.forEach((w, i) => w.place(hero.x + HEEL[i].x, hero.z + HEEL[i].z));
    this.bear?.place(hero.x + HEEL[0].x, hero.z + HEEL[0].z);
  }

  /** Who `s` goes for instead of the hero: the bear when it's near, else a wolf that has just bitten it. */
  lure(s: Prey, clear: (a: Point, b: Point) => boolean): Animal | null {
    if (s.bossName) return null;
    const b = this.bear;
    if (b?.up && Math.hypot(b.x - s.x, b.z - s.z) <= SKILL_VALUES.bear.lure + s.radius && clear(s, b)) return b;
    const g = this.grudges.get(s);
    return g && g.t > 0 && g.wolf.up && clear(s, g.wolf) ? g.wolf : null;
  }

  /** Moves everyone and returns the blows that landed. `onBack`: a fallen wolf is back; `onLeave`: the bear's time is up. */
  update<F extends Prey>(dt: number, around: Around<F>, onBack: (w: Animal) => void, onLeave: (b: Animal) => void): { by: Animal; foe: F }[] {
    const blows: { by: Animal; foe: F }[] = [];
    this.rage = Math.max(0, this.rage - dt);
    for (const [s, g] of this.grudges) if ((g.t -= dt) <= -GRUDGE_REST) this.grudges.delete(s);
    const { hero } = around;
    const taken = new Map<F, number>();
    const near = around.foes.filter((s) => Math.hypot(s.x - hero.x, s.z - hero.z) - s.radius < HUNT);
    /** The nearest, but rather one that nobody is on yet. */
    const pick = (a: Animal): F | null => {
      let best: F | null = null;
      let least = Infinity;
      for (const s of near) {
        const d = Math.hypot(s.x - a.x, s.z - a.z) + (taken.get(s) ?? 0) * 4;
        if (d < least && around.clear(a, s)) [best, least] = [s, d];
      }
      if (best) taken.set(best, (taken.get(best) ?? 0) + 1);
      return best;
    };
    this.wolves.forEach((w, i) => {
      if (!w.up && (w.back -= dt) <= 0) {
        w.health = w.maxHealth;
        w.place(hero.x + HEEL[i].x, hero.z + HEEL[i].z);
        onBack(w);
      }
      const foe = w.up ? pick(w) : null;
      if (w.update(dt, foe, { x: hero.x + HEEL[i].x, z: hero.z + HEEL[i].z }, around, this.haste)) {
        blows.push({ by: w, foe: foe! });
        if (!this.grudges.has(foe!)) this.grudges.set(foe!, { wolf: w, t: GRUDGE });
      }
    });
    const b = this.bear;
    if (b) {
      const foe = b.up ? pick(b) : null;
      if (b.update(dt, foe, { x: hero.x + BEAR_HEEL.x, z: hero.z + BEAR_HEEL.z }, around, this.haste)) blows.push({ by: b, foe: foe! });
      this.bearLeft -= dt;
      if (b.gone) this.dismiss();
      else if (b.up && this.bearLeft <= 0) {
        onLeave(b);
        this.dismiss();
      }
    }
    const all = this.standing;
    for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length; k++) all[i].spread(all[k]);
    if (!near.length) for (const a of all) a.heal(REST * dt);
    return blows;
  }

  /** `a` is hit; true if it falls. */
  hurt(a: Animal, amount: number): boolean {
    if (!a.hurt(amount)) return false;
    a.back = SKILL_VALUES.wolfpack.back;
    return true;
  }

  tuples(): number[][] {
    const all = [...this.wolves, ...(this.bear ? [this.bear] : [])];
    return all.filter((a) => !a.gone).map((a) => a.tuple(this.haste > 0));
  }

  /** The tablet: exactly these. */
  show(list: readonly number[][], dt: number, time: number): void {
    const seen = new Set<number>();
    for (const t of list) {
      seen.add(t[0]);
      let a = t[0] === 9 ? this.bear : this.wolves.find((w) => w.id === t[0]);
      if (!a) {
        a = new Animal(t[0] === 9 ? 'bear' : 'wolf', t[0]);
        if (t[0] === 9) this.bear = a;
        else this.wolves.push(a);
        this.group.add(a.group);
      }
      a.show(t, dt, time);
    }
    if (this.bear && !seen.has(9)) this.dismiss();
    for (let i = this.wolves.length - 1; i >= 0; i--)
      if (!seen.has(this.wolves[i].id)) this.group.remove(this.wolves.splice(i, 1)[0].group);
  }
}
