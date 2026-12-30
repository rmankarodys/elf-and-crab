import * as THREE from 'three';
import { FALL } from '../../world/hangingVisual';
import { MARK, type HangingKind } from '../../world/hangings';
import { q } from '../../net/snapshot';
import type { Enemy } from '../enemies';
import type { Game } from '../Game';

/** What falls hits everyone within `r` (m), times a plain shot; the lamp's oil burns on, the stones daze. A bell calls whoever is within `calls`. */
export const HUNG = {
  lamp: { r: 2.8, power: 2, burns: 4, share: 0.35 },
  stones: { r: 2.5, power: 4, dazed: 1.6 },
  bell: { calls: 26, seconds: 7, again: 9 },
};
const HINTS: Record<HangingKind, string> = {
  lamp: 'A lamp hangs there. Shoot it when foes are under it!',
  stones: 'Stones in a net. Shoot it when foes are under it!',
  bell: 'A bell! Shoot it, and foes come to see who rang',
};

/** The lamps, nets and bells of the level (world/hangings.ts): what happens when a shot or a blow finds them. */
export class Hung {
  private readonly g: Game;
  private down = new Set<number>();
  private falling: { i: number; t: number }[] = [];
  /** The bell that rings, and for how long it still calls (s). */
  private rings: { i: number; x: number; z: number; t: number } | null = null;
  private rested = 0;
  private readonly told = new Set<HangingKind>();

  constructor(g: Game) {
    this.g = g;
  }

  /** A new level: everything hangs. */
  reset(): void {
    this.down.clear();
    this.falling = [];
    this.rings = null;
    this.rested = 0;
  }

  /** For trying things out (development only): /?hung stands the hero before the first of them, 0 before the next; the open fires come last. */
  hop(): void {
    const { g } = this;
    const all = [...(g.level.hangings ?? []), ...g.dungeon.openFires];
    if (!all.length) return;
    const at = all[this.hops++ % all.length];
    const { map } = g.level;
    for (let i = 0; i < 48; i++) {
      const [a, d] = [(i % 16) * (Math.PI / 8), 9 - 2 * Math.floor(i / 16)];
      const [x, z] = [at.x + Math.sin(a) * d, at.z + Math.cos(a) * d];
      if (!map.clear(x, z, 0.8) || !map.lineOfSight({ x, z }, at)) continue;
      g.player.spawn(x, z, a);
      break;
    }
    g.pack.arrive(g.player.position);
    g.health = g.maxHealth;
  }
  private hops = 0;

  /** What there still is to shoot at. */
  marks(): { i: number; x: number; z: number; radius: number }[] {
    return (this.g.level.hangings ?? []).flatMap((h, i) => (this.down.has(i) ? [] : [{ i, x: h.x, z: h.z, radius: MARK }]));
  }

  /** Those that are down, as bits. */
  get fallen(): number {
    let bits = 0;
    for (const i of this.down) bits |= 1 << i;
    return bits;
  }

  strike(i: number): void {
    const h = this.g.level.hangings?.[i];
    if (!h || this.down.has(i)) return;
    this.told.add(h.kind);
    if (h.kind === 'bell') {
      // (It always rings; foes fall for it only now and then.)
      if (this.rested <= 0) {
        this.rested = HUNG.bell.again;
        this.ring(i, h.x, h.z);
      }
    } else {
      this.down.add(i);
      this.falling.push({ i, t: FALL });
    }
    this.g.dungeon.hangings.strike(i);
    this.g.sfx.hung(h.kind === 'bell');
    this.g.events.push({ e: 'hang', i });
  }

  private ring(i: number, x: number, z: number): void {
    this.rings = { i, x, z, t: HUNG.bell.seconds };
    const { hold } = this.g.enemies;
    for (const s of this.g.enemies.all) {
      if (!this.hears(s, x, z) || (hold && Math.hypot(s.x - hold.x, s.z - hold.z) < hold.r)) continue;
      if (this.g.enemies.isAsleep(s)) this.g.enemies.wake(s, false);
    }
  }

  private hears(s: Enemy, x: number, z: number): boolean {
    return s.alive && !s.inert && !s.bossName && Math.hypot(s.x - x, s.z - z) <= HUNG.bell.calls;
  }

  /** Whoever hears the bell goes to it, unless the hero is right there. */
  lure(s: Enemy): { x: number; z: number; radius: number } | null {
    const r = this.rings;
    if (!r || !this.hears(s, r.x, r.z)) return null;
    const p = this.g.player.position;
    return Math.hypot(p.x - s.x, p.z - s.z) < 5 ? null : { x: r.x, z: r.z, radius: 0.8 };
  }

  get calling(): boolean {
    return !!this.rings;
  }

  update(dt: number): void {
    this.rested = Math.max(0, this.rested - dt);
    if (this.rings && (this.rings.t -= dt) <= 0) this.rings = null;
    for (const f of this.falling) if ((f.t -= dt) <= 0) this.land(f.i);
    this.falling = this.falling.filter((f) => f.t > 0);
    if (this.g.steps % 30 === 0) this.hint();
  }

  private land(i: number): void {
    const { g } = this;
    const h = g.level.hangings![i];
    const lamp = h.kind === 'lamp';
    const V = lamp ? HUNG.lamp : HUNG.stones;
    const base = g.arrowDamage();
    for (const s of g.enemies.all) {
      const d = Math.hypot(s.x - h.x, s.z - h.z);
      if (!s.alive || s.hidden || d > V.r + s.radius) continue;
      g.enemies.wake(s);
      g.damage(s, (s.x - h.x) / (d || 1), (s.z - h.z) / (d || 1), base * V.power, true, lamp ? 'fire' : 'physical');
      if (!s.alive || s.inert || s.kind === 'runestone') continue;
      if (lamp) g.magic.burns.light(s, HUNG.lamp.burns, base * HUNG.lamp.share);
      else s.stun(HUNG.stones.dazed);
    }
    if (lamp) {
      g.burnWebs(h.x, h.z, V.r);
      g.reacts.blast(h.x, h.z, V.r);
      g.burnGround(h.x, h.z, V.r * 0.8);
    }
    const color = lamp ? 0xff8a3d : 0xb8b0a4;
    g.effects.burst(h.x, 0.5, h.z, new THREE.Color(color), 30, 6, 0.16);
    g.effects.ring(h.x, h.z, new THREE.Color(color), V.r);
    g.events.push({ e: 'burst', x: q(h.x), z: q(h.z), c: color, n: 30 }, { e: 'ring', x: q(h.x), z: q(h.z), r: V.r, c: color });
    if (lamp) g.sfx.burst();
    else g.sfx.land();
    g.shake = Math.max(g.shake, 0.25);
  }

  /** The first of each kind he comes to: one line about it. */
  private hint(): void {
    const { g } = this;
    if (g.phase !== 'fight') return;
    const p = g.player.position;
    const near = (g.level.hangings ?? []).find((h, i) => !this.told.has(h.kind) && !this.down.has(i) && Math.hypot(h.x - p.x, h.z - p.z) < 17);
    if (!near) return;
    this.told.add(near.kind);
    g.hud.toast(HINTS[near.kind], 0xffd36b);
    g.events.push({ e: 'note', t: HINTS[near.kind] });
  }
}
