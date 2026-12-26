import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { setWalkMap } from './combat';
import { DIVE, Elemental, FLARE } from './elementals';
import { Enemies, type Enemy, type EnemyKind, type Strike } from './enemies';
import { Monster, MONSTERS } from './monsters';
import { WalkMap } from './walkmap';
import { GROUPS } from '../world/groups';
import { ROOMS } from '../world/rooms';
import { generateLevel } from '../world/levelgen';

const at = (x: number, z: number) => new THREE.Vector3(x, 0, z);
function field(kinds: EnemyKind[], x: number, z: number, boss = false): { e: Enemies; pack: Enemy[] } {
  setWalkMap(WalkMap.fromShape('square', 60));
  const e = new Enemies();
  return { e, pack: e.spawnPacks([{ x, z, kinds, boss }], []) };
}
const step = (s: Enemy, hero: THREE.Vector3, seconds: number, each?: () => void) => {
  for (let i = 0; i < seconds * 60; i++) {
    s.update(1 / 60, hero, [s], []);
    each?.();
  }
};
const monster = (k: EnemyKind) => (setWalkMap(WalkMap.fromShape('square', 60)), field([k], 0, 0).pack[0] as Monster);
const elemental = (k: EnemyKind) => field([k], 0, 0).pack[0] as Elemental;

describe('groups of the Throne Room, the Flooded Hall and the Lava Chamber', () => {
  it('every one lives with its own', () => {
    for (const [room, groups] of [[3, GROUPS.camp], [4, GROUPS.workshop], [5, GROUPS.forge]] as const)
      for (const p of generateLevel(ROOMS[room], 5).packs) {
        if (p.boss) continue;
        expect(groups.some((g) => p.kinds.every((k) => (g.members as readonly (readonly [EnemyKind, number, number])[]).some(([m]) => m === k))), p.kinds.join()).toBe(true);
      }
  });

  it('the shield guard walks between the hero and its shaman', () => {
    const { e, pack } = field(['shieldguard', 'shaman'], 0, 16);
    const hero = at(0, 0);
    pack[0].hurt(1, 0, 0);
    for (let i = 0; i < 60 * 6; i++) e.update(1 / 60, hero, []);
    const [g, s] = pack;
    expect(Math.hypot(g.x, g.z)).toBeLessThan(Math.hypot(s.x, s.z));
  });

  it('the last scout runs and fetches a sleeping pack', () => {
    setWalkMap(WalkMap.fromShape('square', 60));
    const e = new Enemies();
    const all = e.spawnPacks([{ x: 0, z: 8, kinds: ['orcscout', 'orcscout'], boss: false }, { x: 0, z: 44, kinds: ['orcwarrior'], boss: false }], []);
    const hero = at(0, 0);
    for (let i = 0; i < 90; i++) e.update(1 / 60, hero, []);
    expect(e.isAsleep(all[2])).toBe(true);
    all[1].hurt(1000, 0, 0);
    for (let i = 0; i < 60 * 7; i++) e.update(1 / 60, hero, []);
    expect(e.isAsleep(all[2])).toBe(false);
  });
});

describe('orcs', () => {
  it('scouts throw bolas while they circle', () => {
    const { e } = field(Array<EnemyKind>(4).fill('orcscout'), 0, 14);
    const hero = at(0, 0);
    let bolas = 0;
    for (let i = 0; i < 60 * 14; i++) bolas += e.update(1 / 60, hero, []).strikes.filter((s) => s.slow).length;
    expect(bolas).toBeGreaterThan(0);
  });

  it('a warrior is furious once another falls beside it', () => {
    const { pack } = field(['orcwarrior', 'orcwarrior'], 0, 0);
    pack[1].hurt(1000, 0, 0);
    const w = pack[0];
    for (let i = 0; i < 60; i++) w.update(1 / 60, at(0, 40), pack, []);
    const z = w.z;
    for (let i = 0; i < 60; i++) w.update(1 / 60, at(0, 40), pack, []);
    expect(w.z - z).toBeGreaterThan(MONSTERS.orcwarrior.speed * 1.3);
  });

  it('a strong push knocks the shield aside', () => {
    const g = monster('shieldguard');
    step(g, at(0, 10), 0.3);
    const f = [0, 1]; // (it faces the hero)
    const loses = () => {
      const h = g.hp;
      g.hurt(20, -f[0], -f[1]);
      return h - g.hp;
    };
    expect(loses()).toBeCloseTo(3);
    g.shove(-f[0], -f[1], 3);
    expect(loses()).toBeCloseTo(20);
  });

  it('hitting the shaman stops the healing', () => {
    const { pack } = field(['shaman', 'orcwarrior'], 0, 0);
    pack[1].hp = 10;
    for (let i = 0; i < 60 * 5; i++) {
      if (i % 60 === 0) pack[0].hurt(0.1, 0, 0);
      pack[1].setPosition(pack[0].x + 2, pack[0].z);
      pack[0].update(1 / 60, at(0, 12), pack, []);
    }
    expect(pack[1].hp).toBe(10);
    for (let i = 0; i < 60 * 8; i++) {
      pack[1].setPosition(pack[0].x + 2, pack[0].z); // (it wanders about: keep the other beside it)
      pack[0].update(1 / 60, at(0, 12), pack, []);
    }
    expect(pack[1].hp).toBeGreaterThan(10);
  });
});

describe('goblins', () => {
  it('lightning shorts their machines, not again straight away', () => {
    const b = monster('brawler');
    b.guard('electric');
    expect(b.stunned).toBe(true);
    step(b, at(0, 12), 1.5);
    expect(b.stunned).toBe(false);
    b.guard('electric');
    expect(b.stunned).toBe(false);
  });

  it('a lobber blows up a moment after it dies, hurting its friends too', () => {
    const l = monster('lobber');
    l.hurt(1000, 0, 0);
    const strikes: Strike[] = [];
    let when = 0;
    for (let i = 0; i < 90 && !strikes.length; i++) {
      l.update(1 / 60, at(0, 8), [l], []);
      if (i === 10) expect(l.telegraph).not.toBeNull();
      if (l.strike) (strikes.push(l.strike), (l.strike = null));
      when = i / 60;
    }
    expect(strikes).toHaveLength(1);
    expect(strikes[0].both).toBeGreaterThan(0);
    expect(when).toBeGreaterThan(0.6);
  });

  it('the Scrap Boss is open for a while when shorted', () => {
    const b = field(['scrapboss'], 0, 0, true).pack[0] as Monster;
    b.guard('electric');
    const h = b.hp;
    b.hurt(20, 0, 0);
    expect(h - b.hp).toBeCloseTo(30);
  });
});

describe('elementals', () => {
  it('cold puts fire out: no casting, no flare when it dies', () => {
    const f = elemental('fire');
    expect(f.guard('ice')).toBe(-0.5);
    f.hurt(1000, 0, 0);
    expect(f.telegraph).toBeNull();
    const g = elemental('fire');
    g.hurt(1000, 0, 0);
    let flare: Strike | null = null;
    step(g, at(0, 8), FLARE.fuse + 0.2, () => (flare ??= g.strike));
    expect(flare!.zone).toBe('fire');
  });

  it('wind whirls arrows aside until earth brings it down', () => {
    const w = elemental('wind');
    for (let i = 0; i < 60 * 12 && w.guard('physical') !== 0.8; i++) w.update(1 / 60, at(0, 14), [w], []);
    expect(w.guard('physical')).toBe(0.8);
    w.guard('earth');
    expect(w.guard('physical')).toBeNull();
  });

  it('water melts away from somebody close and comes up further off', () => {
    const w = elemental('water');
    const hero = at(0, 3);
    let hid = false;
    step(w, hero, 7, () => (hid ||= w.hidden));
    expect(hid).toBe(true);
    expect(Math.hypot(w.x - hero.x, w.z - hero.z)).toBeGreaterThan(DIVE.near);
    expect(w.hidden).toBe(false);
    expect(w.harmless).toBe(false);
  });

  it('a golem sheds its shell at half health and is quicker without it', () => {
    const g = elemental('golem');
    const run = () => {
      const z = g.z;
      step(g, at(0, 45), 1);
      return g.z - z;
    };
    run();
    const slow = run();
    g.hurt(g.maxHp * 0.6, 0, 0);
    expect(g.guard('physical')).toBe(0);
    run();
    expect(run()).toBeGreaterThan(slow * 1.4);
  });
});

describe('the last bosses', () => {
  it('charging into a wall leaves the Chieftain dazed', () => {
    const c = field(['chieftain'], 0, 0, true).pack[0] as Monster;
    const rock = [{ x: 0, z: 5, radius: 1.5 }];
    let dazed = false;
    for (let i = 0; i < 60 * 30 && !dazed; i++) {
      c.update(1 / 60, at(0, 11), [c], rock as never);
      dazed = (c as unknown as { mode: string }).mode === 'stuck';
    }
    expect(dazed).toBe(true);
  });

  it('the Ash King lies worn out after his swoops, once below half health', () => {
    const d = field(['ashking'], 0, 0, true).pack[0] as Monster;
    d.hurt(d.maxHp * 0.6, 0, 0);
    let tired = false;
    const hero = at(0, 14);
    for (let i = 0; i < 60 * 60 && !tired; i++) {
      d.update(1 / 60, hero, [d], []);
      if (Math.hypot(d.x - hero.x, d.z - hero.z) < 6) hero.z = d.z > 0 ? -14 : 14;
      tired = (d as unknown as { mode: string }).mode === 'stuck';
    }
    expect(tired).toBe(true);
  });
});
