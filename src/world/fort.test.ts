import { describe, expect, it } from 'vitest';
import { behindWalls, gatehouse, planFort } from './fort';
import { generateLevel } from './levelgen';
import { ROOMS } from './rooms';
import { WATCH } from './watch';

const room = ROOMS.find((r) => r.layout === 'fortress')!;
const levels = [1, 2, 3, 77, 1234, 99991].map((seed) => generateLevel(room, seed));

describe('the Orc Fort', () => {
  it('has one main gate, on the way north out of the first courtyard', () => {
    for (const l of levels) {
      const main = planFort(l).gates.filter((g) => g.great);
      expect(main).toHaveLength(1);
      expect(main[0].z).toBeLessThan(l.start.z - 8);
      expect(Math.hypot(main[0].x - l.start.x, main[0].z - l.start.z)).toBeLessThan(35);
    }
  });

  it('is a few great yards full of orcs, not a maze of chambers like the Crypt', () => {
    for (const l of levels) {
      const yards = l.halls.filter((h) => h.kind === 'normal' && h.r > 10);
      expect(yards).toHaveLength(7);
      const orcs = yards.map((h) => l.packs.filter((p) => !p.boss && Math.abs(p.x - h.x) < h.r && Math.abs(p.z - h.z) < h.r).reduce((n, p) => n + p.kinds.length, 0));
      for (const h of yards) expect(h.r).toBeGreaterThanOrEqual(24);
      expect(Math.min(...orcs)).toBeGreaterThanOrEqual(5);
      expect(orcs.reduce((a, b) => a + b) / 7).toBeGreaterThan(14);
    }
  });

  it('has one bigger orc in each great yard, and nowhere else', () => {
    for (const l of levels) {
      const yards = l.halls.filter((h) => h.kind === 'normal' && h.r > 10);
      const led = l.packs.filter((p) => p.captain);
      expect(led).toHaveLength(yards.length);
      for (const h of yards) expect(led.filter((p) => Math.abs(p.x - h.x) < h.r && Math.abs(p.z - h.z) < h.r)).toHaveLength(1);
      for (const p of led) expect(['orcwarrior', 'orcscout']).toContain(p.kinds[0]);
    }
    for (const r of ROOMS) if (r !== room) expect(generateLevel(r, 3).packs.some((p) => p.captain)).toBe(false);
  });

  it('has the chieftain before his throne, well inside his hall', () => {
    for (const l of levels) {
      const [hall, pack, throne] = [l.halls.find((h) => h.kind === 'boss')!, l.packs.find((p) => p.boss)!, l.props.find((p) => p.kind === 'throne')!];
      expect(Math.abs(pack.x - hall.x)).toBeLessThan(1);
      expect(Math.abs(pack.z - hall.z)).toBeLessThan(hall.r - 8);
      expect(Math.hypot(pack.x - throne.x, pack.z - throne.z)).toBeLessThan(8);
    }
  });

  it('puts gatehouses between the courtyards, watchtowers at their corners, and a great tower behind the throne', () => {
    for (const l of levels) {
      const plan = planFort(l);
      const boss = l.halls.find((h) => h.kind === 'boss')!;
      expect(plan.gates.length).toBeGreaterThanOrEqual(9);
      const yards = l.halls.filter((h) => h.kind === 'normal');
      const watched = yards.filter((h) => plan.towers.some((t) => Math.hypot(t.x - h.x, t.z - h.z) < (h.r + 6) * 1.5));
      expect(watched.length).toBeGreaterThanOrEqual(yards.length * 0.9);
      const great = plan.keep.filter((k) => k.great);
      expect(great).toHaveLength(1);
      expect(great[0].z).toBeLessThan(boss.z - boss.r);
      expect(plan.keep.length).toBeGreaterThanOrEqual(3);
    }
  });

  it('has a watchtower to climb in its greatest yard, on open ground, away from the camps and the way in', () => {
    for (const l of levels) {
      const at = l.watch!;
      expect(at, `${l.seed}`).toBeTruthy();
      const yard = l.halls.filter((h) => h.kind === 'normal').sort((a, b) => b.r - a.r)[0];
      expect(Math.max(Math.abs(at.x - yard.x), Math.abs(at.z - yard.z))).toBeLessThan(yard.r - 4);
      expect(l.map.clear(at.x, at.z + WATCH.foot, 1.5)).toBe(true);
      for (const p of l.props) expect(Math.hypot(p.x - at.x, p.z - at.z)).toBeGreaterThan(p.r + 3);
      for (const p of l.packs) expect(Math.hypot(p.x - at.x, p.z - at.z)).toBeGreaterThan(5);
    }
  });

  it('takes no ground: everything stands behind the walls, and every way through stays open', () => {
    for (const l of levels) {
      const before = Array.from(l.map.tiles);
      const plan = planFort(l);
      expect(Array.from(l.map.tiles)).toEqual(before);
      for (const t of plan.towers) expect(behindWalls(l, t.x, t.z, 1.6)).toBe(true);
      for (const t of plan.keep) expect(behindWalls(l, t.x, t.z, t.great ? 3.4 : 2.6)).toBe(true);
      for (const g of plan.gates) {
        const [ax, az] = [Math.cos(g.turn), -Math.sin(g.turn)];
        for (const e of [-1, 1]) expect(behindWalls(l, g.x + ax * e * (g.span / 2 + 1.5), g.z + az * e * (g.span / 2 + 1.5), 1.2)).toBe(true);
        for (let u = -g.span / 2 + 0.5; u < g.span / 2; u += 1) expect(l.map.floorAt(g.x + ax * u, g.z + az * u)).toBe(true);
      }
    }
  });

  it('leaves room to pass under its gates', () => {
    for (const great of [false, true]) for (const span of [6, 10, 16]) {
      const p = gatehouse(span, great).still.getAttribute('position');
      for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < span / 2 - 0.6) expect(p.getY(i)).toBeGreaterThan(5);
    }
  });

  it('is the same on both screens (from the same seed)', () => {
    expect(planFort(generateLevel(room, 77))).toEqual(planFort(levels[3]));
  });
});
