import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BEAR, BEETLE, BOAR, Beast, DIREWOLF, SNAKE } from './beasts';
import { Elemental, GRAB, ROOTED } from './elementals';
import type { Enemy, Strike } from './enemies';
import { setWalkMap } from './combat';
import { WalkMap } from './walkmap';

const room = () => setWalkMap(WalkMap.fromShape('square', 24));
const at = (x: number, z: number) => new THREE.Vector3(x, 0, z);
function run(all: Enemy[], target: THREE.Vector3, seconds: number, each?: () => void) {
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    for (const e of all) e.update(1 / 60, target, all, []);
    each?.();
  }
}

describe('the Woodland’s tricks', () => {
  it('a strong push turns a beetle on its back: harmless, unarmoured, hurt twice as much; then it is up again', () => {
    room();
    const b = new Beast('beetle', 0, 10);
    b.shove(0, 1, BEETLE.push - 0.5);
    expect(b.harmless).toBe(false);
    b.shove(0, 1, 4);
    expect(b.harmless).toBe(true);
    expect(b.guard('physical', 5)).toBe(0);
    const before = b.hp;
    b.hurt(1, 0, 0);
    expect(before - b.hp).toBe(BEETLE.hurt);
    run([b], at(0, 0), BEETLE.seconds + 0.1);
    expect(b.harmless).toBe(false);
    expect(b.guard('physical', 5)).toBeNull();
  });

  it('the snake’s bite is poisonous', () => {
    const b = new Beast('snake', 0, 3);
    let bite: Strike | null = null;
    run([b], at(0, 0), 1.2, () => (bite ??= b.strike));
    expect(bite!.poison).toEqual(SNAKE.poison);
  });

  it('the wolf leaps to bite, and comes down again even if stopped in the air', () => {
    const b = new Beast('direwolf', 0, 5);
    let [top, bite]: [number, Strike | null] = [0, null];
    run([b], at(0, 0), 1.2, () => {
      top = Math.max(top, b.group.position.y);
      bite ??= b.strike;
    });
    expect(top).toBeGreaterThan(0.6);
    expect(bite!.damage).toBe(b.def.touch);
    const c = new Beast('direwolf', 0, 5);
    run([c], at(0, 0), DIREWOLF.leapWindup + DIREWOLF.leapTime / 2);
    expect(c.group.position.y).toBeGreaterThan(0.3);
    c.stun(1);
    run([c], at(0, 0), 0.2);
    expect(c.group.position.y).toBeLessThan(0.1);
  });

  it('a wolf with its pack howls and they run faster; alone it does not', () => {
    const cries = (n: number) => {
      const pack = Array.from({ length: n }, (_, i) => new Beast('direwolf', i * 2, 12));
      let howls = 0;
      // (The hero keeps his distance.)
      const hero = at(0, 0);
      run(pack, hero, 7, () => {
        hero.set(pack[0].x, 0, pack[0].z - 12);
        for (const w of pack) if (w.cry) (howls++, (w.cry = null));
      });
      return howls;
    };
    expect(cries(1)).toBe(0);
    expect(cries(3)).toBe(1);
  });

  it('the boar is thorny until it runs into a wall', () => {
    const b = new Beast('boar', 0, 8);
    expect(b.thorny).toBe(true);
    run([b], at(0, 15), BOAR.paw + BOAR.chargeTime + 0.5);
    expect(b.thorny).toBe(false);
  });

  it('the bear’s crystals halve blows until they are broken', () => {
    const b = new Beast('bear', 0, 0);
    expect(b.guard('physical', 10)).toBe(0.5);
    expect(b.guard('fire', 10)).toBe(0);
    expect(b.bare).toBe(false);
    b.guard('physical', b.maxHp * BEAR.crystals);
    expect(b.bare).toBe(true);
    expect(b.cry).not.toBeNull();
    expect(b.guard('physical', 10)).toBe(0);
  });

  it('the vine grabs from afar and drags the hero in; up close it lashes', () => {
    const v = new Elemental('vine', 0, 6);
    let hit: Strike | null = null;
    // (Standing still, 6 m away, long enough for it to be ready.)
    run([v], at(0, 0), 4, () => {
      v.setPosition(0, 6);
      hit ??= v.strike;
    });
    expect(hit!.pull).toBe(true);
    expect(hit!.damage).toBe(GRAB.damage);
    const w = new Elemental('vine', 0, 2);
    let lash: Strike | null = null;
    run([w], at(0, 0), 1.5, () => (lash ??= w.strike));
    expect(lash!.pull).toBeUndefined();
  });

  it('a hurt treant takes root and heals, at most twice; fire stops it', () => {
    const t = new Elemental('treant', 0, 20);
    t.hp = t.maxHp * 0.3;
    run([t], at(0, 0), ROOTED.seconds);
    expect(t.hp).toBeGreaterThan(t.maxHp * 0.55);
    const u = new Elemental('treant', 0, 20);
    u.hp = u.maxHp * 0.3;
    run([u], at(0, 0), 1);
    u.guard('fire');
    const then = u.hp;
    run([u], at(0, 0), 3);
    expect(u.hp).toBe(then);
    // However long the fight, it runs out.
    const v = new Elemental('treant', 0, 20);
    let healed = 0;
    for (let i = 0; i < 60; i++) {
      v.hp = v.maxHp * 0.1;
      run([v], at(0, 0), 1);
      healed += v.hp - v.maxHp * 0.1;
    }
    expect(healed).toBeLessThan(v.maxHp * ROOTED.heal * ROOTED.seconds * ROOTED.times + 1);
  });
});
