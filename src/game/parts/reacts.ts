import * as THREE from 'three';
import { BLAZES, FUSE, TENT_BURNS, isReacting, strikeCode, type ReactingKind } from '../../world/reacting';
import { walkMap } from '../combat';
import { q } from '../../net/snapshot';
import { ENCHANT_FIRE, type Knock } from '../arrows';
import { inSwing } from '../heroes';
import type { Enemy } from '../enemies';
import type { Game } from '../Game';

/** What each does to those near: within `r` m (of a place `out` m ahead, for what falls over), times a plain shot. First guesses. */
export const REACTS = {
  brazier: { out: 1.9, r: 2.2, power: 1.5, burns: 3, share: 0.35 },
  boiler: { r: 3.6, power: 3, hero: 14, shove: 3 },
  tent: { r: 3.4, wakes: 10, burns: 2, share: 0.4 },
  rack: { out: 1.4, r: 1.7, power: 2 },
  stalagmite: { hits: 3, r: 2.4, power: 2.5, dazed: 1 },
  crystal: { reach: 14 },
};
const HINTS: Partial<Record<ReactingKind, string>> = {
  brazier: 'Shoot through the flames, and your arrow burns',
  boiler: 'A boiler under steam. Hit it, and get away!',
  tent: 'Dry hide burns well: try a burning arrow on that tent',
  stalagmite: 'That stone is cracked: a few hits bring it down',
  crystal: 'A shot leaps off a crystal, at whoever is nearest',
};

/** Braziers, boilers, tents, racks, tombs, stalagmites and crystals (world/reacting.ts): what happens when a shot or a blow finds them. */
export class Reacts {
  private readonly g: Game;
  private down = new Set<number>();
  private readonly codes: number[] = [];
  private readonly chipped = new Map<number, number>();
  /** Boilers about to burst, and tents on fire (s left; the next burn). */
  private fuses: { x: number; z: number; t: number }[] = [];
  private tents: { x: number; z: number; t: number; next: number }[] = [];
  private readonly told = new Set<ReactingKind>();

  constructor(g: Game) {
    this.g = g;
  }

  /** A new level: everything stands. */
  reset(): void {
    this.down.clear();
    this.codes.length = 0;
    this.chipped.clear();
    this.fuses = [];
    this.tents = [];
    // (Of the tombs, only those with somebody in them stop a shot.)
    const { ambushes } = this.g.level;
    for (const o of this.g.dungeon.obstacles) if (o.vault && o.prop !== undefined) o.shot = ambushes.includes(o.prop);
  }

  /** What has been struck, for the tablet. */
  get struck(): readonly number[] {
    return this.codes;
  }

  /** An arrow, a bolt or a spear flew into it. */
  knock(k: Knock): void {
    this.strike(k.prop, k.dirX, k.dirZ, !!(k.enchant & ENCHANT_FIRE));
  }

  /** A swing of the hero's weapon. */
  swing(x: number, z: number, dirX: number, dirZ: number, range: number, arc: number, fire: boolean): void {
    for (const o of [...this.g.dungeon.obstacles]) {
      if (o.prop === undefined || this.down.has(o.prop) || !inSwing(x, z, dirX, dirZ, range, arc, o)) continue;
      const d = Math.hypot(o.x - x, o.z - z) || 1;
      this.strike(o.prop, (o.x - x) / d, (o.z - z) / d, fire, true);
    }
  }

  /** Fire bursts at (x, z): everything within `r` feels it. */
  blast(x: number, z: number, r: number): void {
    for (const o of [...this.g.dungeon.obstacles]) {
      if (o.prop === undefined || this.down.has(o.prop)) continue;
      const d = Math.hypot(o.x - x, o.z - z);
      if (d <= r + o.radius) this.strike(o.prop, (o.x - x) / (d || 1), (o.z - z) / (d || 1), true, true);
    }
  }

  /** `heavy`: a blow, not a shot (a brazier only lights shots). */
  private strike(i: number, dirX: number, dirZ: number, fire: boolean, heavy = false): void {
    const p = this.g.level.props[i];
    if (!p || this.down.has(i) || !isReacting(p.kind)) return;
    const { g } = this;
    switch (p.kind) {
      case 'brazier': {
        if (!heavy) return;
        const V = REACTS.brazier;
        const [x, z] = [p.x + dirX * V.out, p.z + dirZ * V.out];
        this.fell(i, dirX, dirZ);
        g.dungeon.openFires.splice(0, Infinity, ...g.dungeon.openFires.filter((f) => f.prop !== i));
        this.hurt(x, z, V.r, V.power, 'fire', (s, base) => g.magic.burns.light(s, V.burns, base * V.share));
        g.burnGround(x, z, V.r * 0.8);
        this.show(x, z, V.r, 0xff8a3d, 30);
        g.sfx.clang();
        return;
      }
      case 'boiler':
        this.fell(i, dirX, dirZ);
        this.fuses.push({ x: p.x, z: p.z, t: FUSE });
        this.show(p.x, p.z, REACTS.boiler.r, 0xe8f2f6, 0);
        g.sfx.steam();
        return;
      case 'tent': {
        if (!fire) return;
        this.fell(i, dirX, dirZ);
        if (this.tents.length >= BLAZES) this.tents.shift();
        this.tents.push({ x: p.x, z: p.z, t: TENT_BURNS, next: 0 });
        g.burnGround(p.x, p.z, REACTS.tent.r * 0.8);
        for (const s of g.enemies.all) if (s.alive && Math.hypot(s.x - p.x, s.z - p.z) < REACTS.tent.wakes) g.enemies.wake(s);
        this.show(p.x, p.z, REACTS.tent.r, 0xff8a3d, 34);
        g.sfx.burst();
        return;
      }
      case 'rack': {
        const V = REACTS.rack;
        this.fell(i, dirX, dirZ);
        this.hurt(p.x + dirX * V.out, p.z + dirZ * V.out, V.r, V.power, 'physical');
        this.show(p.x + dirX * V.out, p.z + dirZ * V.out, 0, 0xc9b08a, 16);
        g.sfx.clang();
        return;
      }
      case 'stalagmite': {
        const V = REACTS.stalagmite;
        const n = (this.chipped.get(i) ?? 0) + 1;
        this.chipped.set(i, n);
        this.show(p.x, p.z, 0, 0xb8b0a4, n < V.hits ? 8 : 34);
        if (n < V.hits) return;
        this.fell(i, dirX, dirZ);
        this.hurt(p.x, p.z, V.r, V.power, 'physical', (s) => s.stun(V.dazed));
        g.sfx.rocks();
        return;
      }
      case 'sarcophagus':
        if (g.level.ambushes.includes(i)) g.openTomb(i);
    }
  }

  private fell(i: number, dirX: number, dirZ: number): void {
    const code = strikeCode(i, dirX, dirZ);
    this.down.add(i);
    this.codes.push(code);
    this.told.add(this.g.level.props[i].kind as ReactingKind);
    this.g.dungeon.reacting.strike(code);
    this.g.events.push({ e: 'prop', i: code });
  }

  private hurt(x: number, z: number, r: number, power: number, type: 'fire' | 'physical', then?: (s: Enemy, base: number) => void): void {
    const { g } = this;
    const base = g.arrowDamage();
    for (const s of [...g.enemies.all]) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (!s.alive || s.hidden || d > r + s.radius) continue;
      g.enemies.wake(s);
      g.damage(s, (s.x - x) / (d || 1), (s.z - z) / (d || 1), base * power, true, type);
      if (s.alive && !s.inert && s.kind !== 'runestone') then?.(s, base);
    }
  }

  /** Sparks (or dust), and a ring as wide as it reaches (0: none), on both screens. */
  private show(x: number, z: number, r: number, color: number, n: number): void {
    const { g } = this;
    if (n) {
      g.effects.burst(x, 1, z, new THREE.Color(color), n, 5, 0.15);
      g.events.push({ e: 'burst', x: q(x), z: q(z), c: color, n });
    }
    if (!r) return;
    g.effects.ring(x, z, new THREE.Color(color), r);
    g.events.push({ e: 'ring', x: q(x), z: q(z), r, c: color });
  }

  /** Off a crystal at (x, z), a shot goes for the nearest foe in sight. */
  readonly leap = (x: number, z: number): { x: number; z: number } | null => {
    let best: Enemy | null = null;
    let far = REACTS.crystal.reach;
    for (const s of this.g.enemies.all) {
      const d = Math.hypot(s.x - x, s.z - z);
      if (!s.alive || s.hidden || s.inert || d >= far || !walkMap().lineOfSight({ x, z }, s)) continue;
      [best, far] = [s, d];
    }
    if (best) this.show(x, z, 0, 0xc89bff, 10);
    return best;
  };

  update(dt: number): void {
    const { g } = this;
    for (const f of this.fuses) if ((f.t -= dt) <= 0) this.burst(f.x, f.z);
    this.fuses = this.fuses.filter((f) => f.t > 0);
    const V = REACTS.tent;
    for (const t of this.tents) {
      t.t -= dt;
      if ((t.next -= dt) > 0) continue;
      t.next = 1;
      const share = g.arrowDamage() * V.share;
      for (const s of g.enemies.all) if (s.alive && !s.hidden && !s.inert && s.kind !== 'runestone' && Math.hypot(s.x - t.x, s.z - t.z) <= V.r + s.radius) g.magic.burns.light(s, V.burns, share);
    }
    this.tents = this.tents.filter((t) => t.t > 0);
    if (g.steps % 30 === 15) this.hint();
  }

  private burst(x: number, z: number): void {
    const { g } = this;
    const V = REACTS.boiler;
    this.hurt(x, z, V.r, V.power, 'physical', (s) => {
      const d = Math.hypot(s.x - x, s.z - z) || 1;
      if (!s.bossName) s.shove((s.x - x) / d, (s.z - z) / d, V.shove);
    });
    const p = g.player.position;
    const d = Math.hypot(p.x - x, p.z - z);
    if (d <= V.r && g.invulnerable <= 0 && !g.player.dashing) g.hurtPlayer(V.hero, (p.x - x) / (d || 1), (p.z - z) / (d || 1));
    this.show(x, z, V.r, 0xe8f2f6, 44);
    g.sfx.burst();
    g.shake = Math.max(g.shake, 0.35);
  }

  /** The first of each kind he comes to with foes about: one line about it. */
  private hint(): void {
    const { g } = this;
    if (g.phase !== 'fight') return;
    const p = g.player.position;
    for (const o of g.dungeon.obstacles) {
      if (o.prop === undefined || Math.hypot(o.x - p.x, o.z - p.z) > 11) continue;
      const kind = g.level.props[o.prop].kind as ReactingKind;
      const text = HINTS[kind];
      if (!text || this.told.has(kind) || !g.enemies.all.some((s) => s.alive && !s.inert && Math.hypot(s.x - o.x, s.z - o.z) < 14)) continue;
      this.told.add(kind);
      g.hud.toast(text, 0xffd36b);
      g.events.push({ e: 'note', t: text });
      return;
    }
  }
}
