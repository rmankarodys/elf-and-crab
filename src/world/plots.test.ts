import { describe, expect, it } from 'vitest';
import { generateLevel } from './levelgen';
import { ROOMS } from './rooms';

describe('the side quests’ plots', () => {
  for (const [i, room] of ROOMS.entries())
    it(`${room.name}: each on open ground of its own, to be walked to, away from packs and the guardian`, () => {
      for (const seed of [1, 2, 3, 77, 1234, 99991]) {
        const l = generateLevel(room, seed);
        if (!i) {
          expect(l.quests).toBeUndefined(); // (the Woodland's are laid out by annexes.ts and quests.ts)
          continue;
        }
        const indoors = l.quests!.filter((q) => l.annexes?.some((a) => a.quest === q)); // (annexes.test.ts)
        const plots = l.quests!.filter((q) => !indoors.includes(q));
        for (const p of indoors) if (p.kind === 'minecart') expect(p.path.length, `${p.kind} ${seed}`).toBeGreaterThan(80);
        expect(indoors.length).toBe(1);
        expect(plots.length).toBeGreaterThanOrEqual(1);
        const field = l.map.distanceField(l.start.x, l.start.z);
        const reach = (p: { x: number; z: number }) => field[l.map.row(p.z) * l.map.cols + l.map.col(p.x)];
        const boss = l.halls.find((h) => h.kind === 'boss')!;
        for (const p of plots) {
          const d = (o: { x: number; z: number }) => Math.hypot(o.x - p.x, o.z - p.z);
          expect(l.map.clear(p.x, p.z, p.r - 1), `${p.kind} ${seed} floor`).toBe(true);
          expect(reach(p)).toBeGreaterThan(0);
          expect(d(boss), `${p.kind} ${seed} guardian`).toBeGreaterThan(boss.r + p.r);
          expect(d(l.start), `${p.kind} ${seed} start`).toBeGreaterThan(p.r + 4);
          for (const o of l.props) expect(d(o), `${p.kind} ${seed} ${o.kind}`).toBeGreaterThan(p.r + o.r);
          for (const o of l.packs) if (!o.boss) expect(d(o), `${p.kind} ${seed} pack`).toBeGreaterThan(p.r + 8);
          for (const o of plots) if (o !== p) expect(d(o)).toBeGreaterThan(p.r + o.r);
          for (const s of [...p.spots, ...p.path]) expect(reach(s), `${p.kind} ${seed} spot`).toBeGreaterThanOrEqual(0);
          for (const s of p.path) for (const o of l.props) expect(Math.hypot(o.x - s.x, o.z - s.z), `${p.kind} ${seed} ${o.kind} on the way`).toBeGreaterThan(o.r + 0.6);
          if (p.kind === 'catapult') {
            expect(p.spots.length, `${seed}`).toBe(3);
            for (const s of p.spots) expect(d(s), `${seed} within its reach`).toBeLessThan(40);
          }
          if (p.kind === 'race') expect(p.path.length, `${p.kind} ${seed}`).toBeGreaterThan(45);
        }
      }
    });
});
