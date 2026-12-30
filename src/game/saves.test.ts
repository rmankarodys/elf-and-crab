import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CHANGELOG } from '../changelog';
import { makeQuests } from '../quests';
import { generateLevel } from '../world/levelgen';
import { ROOMS } from '../world/rooms';
import { mulberry32 } from '../util/rng';
import { Growth } from './famlife';
import { idsAfter, newId } from './items';
import { Leveling } from './progression';
import { addProfile, removeProfile, useProfile } from './profiles';
import { keepSave, levelMark, loadSaves, pack, SAVE_SHAPE, SAVES, unpack, whenWords, type Save } from './saves';
import { Spellbook } from './spells';

let kept: Map<string, string>;
let room = Infinity;
beforeEach(() => {
  kept = new Map();
  room = Infinity;
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (v.length > room) throw new Error('full');
      kept.set(k, v);
    },
    removeItem: (k: string) => void kept.delete(k),
  });
});
afterEach(() => vi.unstubAllGlobals());

const save = (at: number) => ({ v: SAVE_SHAPE, at, room: 1, seed: 5, hero: 'elf', run: { inv: { gear: {} }, skills: [0] }, world: { dead: [] } }) as unknown as Save;

describe('saves', () => {
  it('keeps the last three, the newest first, for each player', () => {
    addProfile('Ada');
    for (const at of [1, 2, 3, 4]) expect(keepSave(save(at))).toBe(true);
    expect(loadSaves().map((s) => s.at)).toEqual([4, 3, 2]);
    expect(SAVES).toBe(3);
    const bo = addProfile('Bo')!;
    expect(loadSaves()).toEqual([]);
    keepSave(save(9));
    useProfile(1);
    expect(loadSaves().map((s) => s.at)).toEqual([4, 3, 2]);
    removeProfile(bo.id);
    addProfile('Cy'); // (who gets Bo's place, not Bo's saves)
    expect(loadSaves()).toEqual([]);
  });

  it('one made on the road replaces the last one of that level, and nothing else', () => {
    const road = (at: number, seed = 5) => ({ ...save(at), where: 'road', seed }) as Save;
    keepSave(save(1));
    for (const at of [2, 3, 4]) keepSave(road(at));
    expect(loadSaves().map((s) => s.at)).toEqual([4, 1]);
    keepSave(road(5, 6));
    expect(loadSaves().map((s) => s.at)).toEqual([5, 4, 1]);
  });

  it('takes no junk, nor saves of another shape', () => {
    kept.set('elf-and-crab:saves', '{oops');
    expect(loadSaves()).toEqual([]);
    kept.set('elf-and-crab:saves', JSON.stringify([null, 3, { v: SAVE_SHAPE }, { ...save(1), v: 99 }, save(7)]));
    expect(loadSaves().map((s) => s.at)).toEqual([7]);
  });

  it('with the browser nearly full, keeps the newest rather than none', () => {
    keepSave(save(1));
    keepSave(save(2));
    room = JSON.stringify([save(3)]).length + 5;
    expect(keepSave(save(3))).toBe(true);
    expect(loadSaves().map((s) => s.at)).toEqual([3]);
    room = 3;
    expect(keepSave(save(4))).toBe(false);
    expect(loadSaves().map((s) => s.at)).toEqual([3]);
  });

  it('a map comes back as it was', () => {
    const rng = mulberry32(3);
    const map = Uint8Array.from({ length: 5000 }, (_, i) => (i % 700 < 300 ? 0 : Math.floor(rng() * 3)));
    expect(unpack(pack(map), map.length)).toEqual(map);
  });

  it('knows a level by what is in it', () => {
    for (const r of ROOMS) {
      expect(levelMark(generateLevel(r, 11))).toBe(levelMark(generateLevel(r, 11)));
      expect(levelMark(generateLevel(r, 11))).not.toBe(levelMark(generateLevel(r, 12)));
    }
  });

  it('skills, spells and the familiar’s cards come back as they were', () => {
    const [a, b] = [new Leveling(), new Leveling()];
    a.addXp(1200);
    a.learn('elf', 'doubleshot');
    b.decode(a.encode());
    b.lastRaised = a.lastRaised;
    expect([b.level, b.points, b.rank('doubleshot'), b.block('elf', 'doubleshot')]).toEqual([a.level, a.points, 1, a.block('elf', 'doubleshot')]);

    const [s, t] = [new Spellbook(), new Spellbook()];
    s.reset('elf');
    for (const k of s.learnable.slice(0, 7)) s.learn(k);
    s.learn(s.known[0]);
    s.toggleActive(s.active[0]);
    s.setWorn([{ k: 'haste', l: 2 }]);
    t.reset('elf');
    t.decode(JSON.parse(JSON.stringify(s.encode())));
    t.setWorn([{ k: 'haste', l: 2 }]);
    expect(t.encode()).toEqual(s.encode());

    const [g, h] = [new Growth(), new Growth()];
    g.offered(3);
    g.take(0);
    h.decode(g.encode());
    expect(h.encode()).toEqual(g.encode());
  });

  it('new things never get the number of a saved one', () => {
    const id = newId() + 500;
    idsAfter([null, { id }]);
    expect(newId()).toBeGreaterThan(id);
  });

  it('a side quest won stays won: no second reward', () => {
    let kinds = 0;
    for (const r of ROOMS) {
      const level = generateLevel(r, 1);
      for (const [i, q] of makeQuests(level).entries()) {
        const again = makeQuests(level)[i];
        q.stage = again.stage = 2;
        again.read(JSON.parse(JSON.stringify(q.tuple())));
        kinds++;
        for (let t = 0; t < 600; t++) {
          const at = q.plot.spots[Math.floor(t / 60) % Math.max(1, q.plot.spots.length)] ?? q.plot;
          const out = again.step({ dt: 1 / 60, time: t / 60, hero: { x: at.x, z: at.z }, speed: 0, wild: false, fam: null, trots: false, held: t % 40 < 20, pressed: t % 40 === 0, aim: { x: 0, z: -1 }, steer: { x: 0, z: 0 }, foes: [], rng: Math.random });
          expect(out.filter((e) => e.e === 'won' || e.e === 'gold'), q.plot.kind).toEqual([]);
          again.draw(1 / 60, t / 60);
        }
        expect(again.stage, q.plot.kind).toBe(2);
      }
    }
    expect(kinds).toBeGreaterThan(12);
  });

  it('says when', () => {
    const now = new Date(2026, 11, 29, 15, 0).getTime();
    expect(whenWords(new Date(2026, 11, 29, 9, 5).getTime(), now)).toBe('Today, 9:05');
    expect(whenWords(new Date(2026, 11, 28, 23, 50).getTime(), now)).toBe('Yesterday, 23:50');
    expect(whenWords(new Date(2026, 11, 3, 18, 0).getTime(), now)).toBe('3 Dec, 18:00');
  });
});

it('the changelog’s newest version is the game’s', () => {
  expect(CHANGELOG[0].version).toBe((JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version);
  expect(CHANGELOG.map((v) => v.date)).toEqual(CHANGELOG.map((v) => v.date).sort().reverse());
  expect(CHANGELOG.every((v) => v.news.length)).toBe(true);
});
