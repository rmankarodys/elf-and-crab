import { describe, expect, it } from 'vitest';
import { makeHills, STEEPEST } from './hills';
import { generateLevel } from './levelgen';
import { CLIMB, offShore, setFloor, SHORE } from './outposts';
import { ROOMS, runLabel } from './rooms';
import { OUTPOSTS, SEEDS } from './testOutposts';
import { vaultAhead, vaultClear } from './vaults';

describe('the outpost beyond the exit gate', () => {
  it('is solid ground until the gate opens, and leaves the level itself as it was', () => {
    for (const [room] of OUTPOSTS) for (const seed of SEEDS) {
      const [l, plain] = [generateLevel({ ...room, flat: true }, seed), generateLevel({ ...room, outpost: undefined, flat: true }, seed)];
      const o = l.outpost!;
      expect(l.map.floorAt(o.x, o.z)).toBe(false);
      expect([l.start, l.exit, l.packs, l.props, l.chests]).toEqual([plain.start, plain.exit, plain.packs, plain.props, plain.chests]);
      for (let z = -198; z < 200; z += 7) for (let x = -98; x < 100; x += 7) expect(l.map.floorAt(x, z)).toBe(plain.map.floorAt(x, z));
    }
  });

  it('has things to jump or vault, with room to come down behind them', () => {
    for (const [room, works] of OUTPOSTS) for (const seed of SEEDS) {
      const l = generateLevel(room, seed);
      const o = l.outpost!;
      setFloor(l.map, o.floor, true);
      const { blocks, logs, folk } = works(o, seed);
      const solid = [...blocks, { ...o.merchant, radius: 2.1 }, { ...o.shrine, radius: 1.9 }];
      expect(logs).toHaveLength(4);
      // (Inward, he comes down before the fire.)
      for (const g of logs) expect(Math.hypot(g.x - o.x, g.z - o.z) + 1.25 - g.far!).toBeGreaterThan(1.5 + 0.45);
      const pieces = new Map(blocks.filter((b) => b.vault).map((b) => [b.vault!.piece, blocks.filter((c) => c.vault?.piece === b.vault!.piece)]));
      expect(pieces.size).toBeGreaterThan(0);
      let open = 0; // (a miners' wall may end too near the rock)
      for (const row of pieces.values()) {
        const free = row.flatMap((of) => {
          expect(of.vault!.high).toBeLessThanOrEqual(1);
          const n = of.vault!.along ? { x: -of.vault!.along.z, z: of.vault!.along.x } : { x: 0, z: 1 };
          const ways = of.vault!.along ? [n, { x: -n.x, z: -n.z }] : [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ x: Math.sin(i * 0.785), z: Math.cos(i * 0.785) }));
          return ways.filter((w) => {
            const v = vaultAhead(blocks, { x: of.x - w.x * 1.7, z: of.z - w.z * 1.7 }, w.x, w.z);
            return v?.of.vault?.piece === of.vault!.piece && vaultClear(solid, v!, (x, z) => l.map.floorAt(x, z)) && l.map.floorAt(of.x - w.x * 1.7, of.z - w.z * 1.7)
              && folk.every((f) => Math.hypot(f.x - v!.mid.x - w.x * 1.7, f.z - v!.mid.z - w.z * 1.7) > 0.8);
          });
        });
        if (free.length) open++;
      }
      expect(open, `${o.kind} ${seed}`).toBeGreaterThanOrEqual(Math.max(1, pieces.size - 1));
    }
  });

  it('has the River Dock up on the mountain, a climb from the throne room that nobody finds too steep', () => {
    for (const seed of SEEDS) {
      const l = generateLevel(ROOMS[3], seed);
      const [o, e] = [l.outpost!, l.exit!];
      const h = makeHills(l, ROOMS[3].layout)!;
      const at = (z: number) => h.at[Math.round((z - h.originZ) / 2) * h.cols + Math.round((o.x - h.originX) / 2)];
      expect(at(o.z) - at(e.z)).toBeGreaterThan(CLIMB.high - 1);
      for (let z = e.z; z > o.z; z -= 2) expect(at(z - 2) - at(z)).toBeLessThan(STEEPEST * 2 + 0.01);
    }
  });

  it('is reached by a narrow stair that winds, wide enough for anyone', () => {
    for (const seed of SEEDS) {
      const l = generateLevel(ROOMS[3], seed);
      const o = l.outpost!;
      const off = o.stair!.map((p) => p.x - o.x);
      expect(Math.max(...off)).toBeGreaterThan(6);
      expect(Math.min(...off)).toBeLessThan(-6);
      setFloor(l.map, o.floor, true);
      for (const p of o.stair!) {
        // (The capybara is the widest: it's pushed aside a little at most.)
        const q = { x: p.x, z: p.z };
        l.map.clampCircle(q, 1);
        expect(l.map.floorAt(p.x, p.z)).toBe(true);
        expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeLessThan(1.1);
      }
      const rows = new Map<number, number>();
      for (const i of o.passage) rows.set(Math.floor(i / l.map.cols), (rows.get(Math.floor(i / l.map.cols)) ?? 0) + 1);
      const wide = [...rows.values()].sort((a, b) => a - b);
      expect(wide[Math.floor(wide.length / 2)]).toBeLessThanOrEqual(3);
    }
  });

  it('lies on every road to a next level', () => {
    for (const r of ROOMS) expect(!!r.outpost).toBe(r.hasExit);
  });

  it('is told of at the top of the screen', () => {
    expect(runLabel(0, 0, 'cleared', null)).toContain('gate north is open');
    expect(runLabel(0, 0, 'cleared', null, true)).toContain('Hunters’ Camp');
    expect(runLabel(1, 0, 'cleared', null, true)).toContain('Miners’ Post');
    expect(runLabel(5, 0, 'cleared', null, true)).toContain('Last Watch');
    expect(runLabel(2, 0, 'cleared', null, true)).toContain('Great Bridge');
    expect(runLabel(2, 0, 'cleared', null, true, true)).toContain('rope');
    expect(runLabel(3, 0, 'cleared', null, false, false, true)).toContain('Search the throne room');
  });

  it('shots fly on over the ravine and the dock\'s river, and nowhere else', () => {
    const [chapel, dock, miners] = [ROOMS[2], ROOMS[3], ROOMS[1]].map((room) => generateLevel(room, 7).outpost!);
    expect([chapel.kind, dock.kind]).toEqual(['chapel', 'dock']);
    const b = chapel.bridge!;
    expect(offShore(chapel, b.x + 7, b.from - 20)).toBe(true);
    expect(offShore(chapel, b.x, b.to - 5)).toBe(true);
    expect(offShore(chapel, chapel.x + 30, chapel.z)).toBe(false);
    expect(offShore(dock, dock.x + SHORE.x + 2, dock.z)).toBe(true);
    expect(offShore(dock, dock.x - 30, dock.z)).toBe(false);
    expect(offShore(miners, miners.x + 30, miners.z)).toBe(false);
  });
});
