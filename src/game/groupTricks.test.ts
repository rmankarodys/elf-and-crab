import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { setWalkMap } from './combat';
import { Enemies, type Enemy, type EnemyKind, type Strike } from './enemies';
import { Monster, MONSTERS } from './monsters';
import { WalkMap } from './walkmap';
import { GROUPS, mixOf } from '../world/groups';
import { ROOMS } from '../world/rooms';
import { generateLevel } from '../world/levelgen';

const at = (x: number, z: number) => new THREE.Vector3(x, 0, z);
function field(kinds: EnemyKind[], x: number, z: number): { e: Enemies; pack: Enemy[] } {
  setWalkMap(WalkMap.fromShape('square', 60));
  const e = new Enemies();
  return { e, pack: e.spawnPacks([{ x, z, kinds, boss: false }], []) };
}
function run(e: Enemies, hero: THREE.Vector3, seconds: number, each?: () => void): void {
  for (let i = 0; i < seconds * 60; i++) {
    e.update(1 / 60, hero, []);
    each?.();
  }
}
const asleep = (e: Enemies, pack: Enemy[]) => pack.filter((s) => e.isAsleep(s)).length;
const far = (s: Enemy, h: THREE.Vector3) => Math.hypot(s.x - h.x, s.z - h.z);

describe('groups', () => {
  it('every animal lives with its own kind', () => {
    for (const [room, groups] of [[0, GROUPS.woodland], [1, GROUPS.cave], [2, GROUPS.crypt]] as const) {
      const level = generateLevel(ROOMS[room], 5);
      for (const p of level.packs) {
        if (p.boss) continue;
        const fits = groups.some((g) => p.kinds.every((k) => (g.members as readonly (readonly [EnemyKind, number, number])[]).some(([m]) => m === k)));
        expect(fits, p.kinds.join()).toBe(true);
      }
      for (const k of Object.keys(mixOf(groups))) expect(level.packs.some((p) => p.kinds.includes(k as EnemyKind)), k).toBe(true);
    }
  });

  it('a beetle swarm comes from all sides', () => {
    const { e, pack } = field(Array<EnemyKind>(6).fill('beetle'), 0, 14);
    const hero = at(0, 0);
    run(e, hero, 2.6);
    const quarters = new Set(pack.map((s) => Math.floor((Math.atan2(s.x, s.z) + Math.PI) / (Math.PI / 2)) % 4));
    expect(quarters.size).toBeGreaterThanOrEqual(3);
  });

  it('wolves take turns: most keep off while one or two go in; the last one shies away, and fights on', () => {
    const { e, pack } = field(Array<EnemyKind>(4).fill('direwolf'), 0, 14);
    const hero = at(0, 0);
    run(e, hero, 5);
    let [close, looks] = [0, 0];
    run(e, hero, 6, () => {
      close += pack.filter((s) => far(s, hero) < 2.5).length; // (near enough to bite)
      looks++;
    });
    expect(close / looks).toBeLessThan(2.4);
    expect(close / looks).toBeGreaterThan(0.2);
    for (const s of pack.slice(1)) s.hurt(1000, 0, 0);
    const from = far(pack[0], hero);
    run(e, hero, 1.1);
    expect(far(pack[0], hero)).toBeGreaterThan(from + 2);
    run(e, hero, 4);
    expect(asleep(e, pack.slice(0, 1))).toBe(0);
    expect(far(pack[0], hero)).toBeLessThan(5);
  });

  it('a snake lies still until somebody comes close, and does not chase far', () => {
    const { e, pack } = field(['snake'], 0, 0);
    run(e, at(0, 9), 3);
    expect(asleep(e, pack)).toBe(1);
    run(e, at(0, 4), 0.5);
    expect(asleep(e, pack)).toBe(0);
    run(e, at(0, 30), 8);
    expect(asleep(e, pack)).toBe(1);
    expect(Math.hypot(pack[0].x, pack[0].z)).toBeLessThan(2);
    // Hurt from afar, it comes all the same.
    pack[0].hurt(3, 0, 0);
    run(e, at(0, 30), 1);
    expect(asleep(e, pack)).toBe(0);
  });
});

describe('the caves’ and the crypt’s tricks', () => {
  const step = (m: Monster, hero: THREE.Vector3, seconds: number, each?: () => void, others: Enemy[] = [m]) => {
    for (let i = 0; i < seconds * 60; i++) {
      m.update(1 / 60, hero, others, []);
      each?.();
    }
  };

  it('a slime splits once, unless frozen', () => {
    const m = new Monster('ooze', 0, 9);
    m.guard('physical');
    m.hurt(1000, 0, 0);
    expect(m.summon).toEqual({ kind: 'ooze', count: 2, small: true });
    const half = new Monster('ooze', 0, 9, true);
    expect(half.maxHp).toBeLessThan(m.maxHp / 2);
    half.hurt(1000, 0, 0);
    expect(half.summon).toBeNull();
    const ice = new Monster('ooze', 0, 9);
    ice.guard('ice');
    ice.hurt(1000, 0, 0);
    expect(ice.summon).toBeNull();
  });

  it('a spore crawler bursts into a cloud when it dies, once', () => {
    const m = new Monster('sporecrawler', 0, 9);
    m.hurt(1000, 0, 0);
    const seen: Strike[] = [];
    step(m, at(0, 0), 1, () => m.strike && seen.push(m.strike));
    expect(seen.map((s) => s.zone)).toEqual(['poison']);
  });

  it('a mushroom shot from afar ducks: blows from ahead hardly count', () => {
    const m = new Monster('mushroom', 0, 12);
    m.hurt(1, 0, 1);
    step(m, at(0, 0), 0.1);
    const [a] = [m.hp];
    m.hurt(10, 0, 1); // (it looks at the hero, toward −z)
    expect(a - m.hp).toBeCloseTo(1.5);
    m.hurt(10, 0, -1);
    expect(a - m.hp).toBeCloseTo(11.5);
  });

  it('fire stops the mold from regrowing', () => {
    const m = new Monster('mold', 0, 30);
    m.hurt(40, 0, 1);
    m.guard('fire');
    const then = m.hp;
    step(m, at(0, -30), 5);
    expect(m.hp).toBe(then);
  });

  it('the worm is stuck for a moment once it has come up, and hurts twice as much', () => {
    const m = new Monster('caveworm', 0, 12);
    let [once, dived] = [0, false];
    step(m, at(0, 0), 5, () => {
      dived ||= m.hidden;
      if (once || !dived || m.harmless === false || m.hidden || (m.group.position.y ?? 0) < -0.01) return;
      const before = m.hp;
      m.hurt(10, 0, 0);
      once = before - m.hp;
    });
    expect(once).toBe(MONSTERS.caveworm.stuck!.hurt * 10);
  });

  it('a skeleton gets up again once, unless it is finished off or burnt; a knight hurries it', () => {
    const fall = (type: 'physical' | 'fire') => {
      const m = new Monster('skeleton', 0, 9);
      m.guard(type);
      return [m, m.hurt(1000, 0, 0)] as const;
    };
    expect(fall('fire')[1]).toBe(true);
    const [m, dead] = fall('physical');
    expect(dead).toBe(false);
    expect(m.harmless).toBe(true);
    step(m, at(0, 0), MONSTERS.skeleton.rise!.seconds + 0.2);
    expect(m.hp).toBeCloseTo(m.maxHp / 2);
    expect(m.hurt(1000, 0, 0)).toBe(true);
    const [n] = fall('physical');
    step(n, at(0, 0), MONSTERS.skeleton.rise!.seconds / 2 + 0.2, undefined, [n, new Monster('knight', 2, 9)]);
    expect(n.harmless).toBe(false);
    expect(fall('physical')[0].hurt(1000, 0, 0)).toBe(true);
  });

  it('a ghost far off hardly feels weapons; the Necromancer is shielded while a skeleton stands', () => {
    const g = new Monster('ghost', 0, 12);
    step(g, at(0, 0), 0.5);
    expect(g.guard('physical')).toBe(0.8);
    expect(g.guard('light')).toBeNull();
    const boss = new Monster('necromancer', 0, 12);
    const bones = new Monster('skeleton', 3, 12);
    step(boss, at(0, 0), 0.1, undefined, [boss, bones]);
    expect(boss.guard('fire')).toBe(0.5);
    bones.hurt(1000, 0, 0); // (a heap doesn't count)
    step(boss, at(0, 0), 0.1, undefined, [boss, bones]);
    expect(boss.guard('fire')).toBeNull();
  });
});
