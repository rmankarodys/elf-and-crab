import { describe, expect, it } from 'vitest';
import { generateLevel, type Level } from '../world/levelgen';
import { ROOMS } from '../world/rooms';
import { CAMP, cageSolids, KNIGHT, placeCampQuest, placeKnightQuest, tombSolids } from '../game/quests';
import { thief, racer } from '../game/goblins';
import { TILE } from '../game/walkmap';
import { makeQuests } from './index';
import { Player } from './testPlayer';

type Ring = { x: number; z: number; radius: number };
const CELL = 0.5;
const HERO = 0.5;

type Reach = (p: { x: number; z: number }, r: number) => boolean;

/** Everywhere the hero can walk to from the start, round the walls and the level's props: without `solids`, and with them. */
function walked(level: Level, solids: readonly Ring[]): [Reach, Reach] {
  const { map } = level;
  const [w, h] = [Math.ceil((map.cols * TILE) / CELL), Math.ceil((map.rows * TILE) / CELL)];
  const [ox, oz] = [map.originX, map.originZ];
  const shut = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!map.clear(ox + i * CELL, oz + j * CELL, HERO)) shut[j * w + i] = 1;
  const around = (x: number, z: number, r: number, f: (k: number) => void) => {
    for (let j = Math.max(0, Math.ceil((z - r - oz) / CELL)); j <= Math.min(h - 1, (z + r - oz) / CELL); j++)
      for (let i = Math.max(0, Math.ceil((x - r - ox) / CELL)); i <= Math.min(w - 1, (x + r - ox) / CELL); i++)
        if ((ox + i * CELL - x) ** 2 + (oz + j * CELL - z) ** 2 < r * r) f(j * w + i);
  };
  const go = (more: readonly Ring[]): Reach => {
    for (const s of more) around(s.x, s.z, s.radius + HERO, (k) => (shut[k] = 1));
    const seen = new Uint8Array(w * h);
    const todo: number[] = [];
    around(level.start.x, level.start.z, 1, (k) => shut[k] || ((seen[k] = 1), todo.push(k)));
    while (todo.length) {
      const k = todo.pop()!;
      for (const n of [k + 1, k - 1, k + w, k - w]) if (n >= 0 && n < seen.length && !seen[n] && !shut[n]) (seen[n] = 1), todo.push(n);
    }
    return (p, r) => {
      let any = false;
      around(p.x, p.z, r, (k) => (any ||= !!seen[k]));
      return any;
    };
  };
  return [go(level.props.map((p) => ({ x: p.x, z: p.z, radius: p.r }))), go(solids)];
}

describe('what stands at the quests is solid', () => {
  it.each(ROOMS.map((r, i) => [r.name, i] as const))('%s: and never shuts anything off', (_, i) => {
    for (const seed of [1, 2, 3, 5, 8, 13]) {
      const level = generateLevel(ROOMS[i], seed);
      const camp = placeCampQuest(level, ROOMS[i], level.seed);
      const knight = placeKnightQuest(level, ROOMS[i], level.seed);
      const solids = [...makeQuests(level).flatMap((s) => s.solids), ...(camp ? cageSolids(camp) : []), ...(knight ? tombSolids(knight) : [])];
      const [before, after] = walked(level, solids);
      const goals = [...level.chests, ...level.packs, ...(level.exit ? [level.exit] : []), ...(level.quests ?? []).flatMap((q) => [...q.spots, ...q.path.slice(-1)])];
      for (const g of goals) if (before(g, 2.5)) expect(after(g, 2.5), `seed ${seed}: ${g.x.toFixed(0)}, ${g.z.toFixed(0)}`).toBe(true);
      if (ROOMS[i].feature === 'throne') expect(camp, `seed ${seed}: no room for the cages`).toBeTruthy();
      if (camp) for (const c of camp.cages) expect(after(c, CAMP.unlatchRange), `seed ${seed}: a cage`).toBe(true);
      if (knight) expect(after(knight.tomb, KNIGHT.plunderRange), `seed ${seed}: the tomb`).toBe(true);
    }
  }, 60000);

  const quest = (kind: string) => {
    for (let seed = 1; seed < 12; seed++) {
      const s = makeQuests(generateLevel(ROOMS[3], seed)).find((q) => q.plot.kind === kind);
      if (s) return s;
    }
    throw new Error(`no ${kind}`);
  };
  const at = (list: readonly Ring[], p: { x: number; z: number }) => list.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < s.radius);

  it('the drummer, his drum, the cook and the barrels', () => {
    const cook = quest('stew');
    expect(at(cook.solids, { x: cook.plot.x, z: cook.plot.z - 2.8 })).toBe(true);
    const drum = quest('drum');
    expect(at(drum.solids, drum.plot)).toBe(true);
    expect(at(drum.solids, { x: drum.plot.x, z: drum.plot.z - 1.9 })).toBe(true);
    expect(drum.solids.every((s) => s.low)).toBe(true); // (or no shot would reach him)
    const guns = quest('catapult');
    for (const p of guns.plot.spots) expect(at(guns.solids, p)).toBe(true);
    guns.stage = 2;
    guns.read([7, 0, 0, -1, 0, 0]);
    new Player(guns).wait(0.1);
    for (const p of guns.plot.spots) expect(at(guns.solids, p)).toBe(false);
  }, 60000);

  it('the goblins on the run are light enough, and whole', () => {
    for (const make of [thief, racer]) {
      let n = 0;
      for (const b of make().build()) if (b.paint) {
        const p = b.paint.getAttribute('position');
        n += p.count / 3;
        expect((p.array as Float32Array).every(Number.isFinite)).toBe(true);
      }
      expect(n).toBeLessThan(8000);
    }
  });
});
