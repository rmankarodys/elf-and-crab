import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { partBodies, rollAmong, setWalkMap } from './combat';
import { Enemies, type EnemyKind } from './enemies';
import { ENEMY_KIND_LIST } from './enemyKinds';
import { WalkMap } from './walkmap';

const DT = 1 / 60;
const HERO = 0.5;

/** The hero stands at the origin; those of `kinds` come at them. */
function meet(kinds: EnemyKind[], heroRadius = HERO) {
  setWalkMap(WalkMap.fromShape('square', 40));
  const hero = new THREE.Vector3();
  const e = new Enemies();
  const foes = e.spawnAwake(kinds, 0, 9, []);
  e.heroRadius = heroRadius;
  const step = () => {
    const { strikes } = e.update(DT, hero, []);
    for (const s of e.all) if (s.alive && !s.harmless && Math.hypot(s.x, s.z) <= s.radius + HERO) return s.onHitTarget(), true;
    return strikes.length > 0;
  };
  return { e, foes, hero, step };
}

describe('foes are solid', () => {
  it('none walks into the hero, yet they still get near enough to touch', () => {
    const touching = new Set<EnemyKind>();
    for (const kind of ENEMY_KIND_LIST) {
      const { foes, step } = meet([kind]);
      for (let i = 0; i < 12 / DT; i++) {
        step();
        const [s] = foes;
        if (!s.alive || s.hidden) continue;
        const d = Math.hypot(s.x, s.z);
        // (One that comes up out of the ground under them, or appears there, is parted at once, not in the same step.)
        if (d < (s.radius + HERO) * 0.9 - 0.02) expect(kind === 'caveworm' || d > (s.radius + HERO) * 0.3, `${kind} ${d.toFixed(2)}`).toBe(true);
        if (d <= s.radius + HERO) touching.add(kind);
      }
    }
    for (const kind of ['beetle', 'direwolf', 'spider', 'skeleton', 'goblin'] as EnemyKind[]) if (ENEMY_KIND_LIST.includes(kind)) expect(touching, kind).toContain(kind);
  });

  it('the hero walks up to one and no further, but leaps past', () => {
    const { e, foes } = meet(['bear']);
    const [bear] = foes;
    const p = { x: bear.x, z: bear.z - 4 };
    const walk = () => {
      for (let i = 0; i < 120; i++) {
        p.z += 7 * DT;
        for (const o of e.bodies(p)) partBodies(p, HERO, o, DT);
      }
    };
    walk();
    expect(bear.z - p.z).toBeCloseTo((bear.radius + HERO) * 0.9, 1);
    const far = meet(['beetle'], 0);
    let near = Infinity;
    for (let i = 0; i < 300; i++) (far.step(), (near = Math.min(near, Math.hypot(far.foes[0].x, far.foes[0].z))));
    expect(near).toBeLessThan(0.8);
  });

  it('a dash stops at a foe straight ahead, slides past one it grazes, and is free to go away from one', () => {
    for (const steps of [1, 4, 12]) {
      const roll = (x: number, z: number, dz: number, bodies = [{ x: 0, z: 0, radius: 0.5 }]) => {
        const p = { x, z };
        for (let i = 0; i < steps; i++) if (!rollAmong(p, HERO, 0, dz / steps, bodies)) break;
        return p;
      };
      expect(roll(0, -2, 5.5).z, 'head on').toBeLessThan(-0.85);
      expect(roll(0.2, -2, 5.5).z, 'nearly head on').toBeLessThan(-0.8);
      expect(roll(0.75, -2, 5.5).z, 'grazing').toBeGreaterThan(2.5);
      expect(roll(0, -0.6, -4).z, 'away').toBeCloseTo(-4.6);
      expect(roll(0, -2, 5.5, [{ x: -0.7, z: 0, radius: 0.5 }, { x: 0.7, z: 0, radius: 0.5 }]).z, 'between two').toBeLessThan(0);
    }
  });

  it('a wolf bites, springs back a step or two facing the hero, and bites again', () => {
    const { foes, step } = meet(['direwolf']);
    const [wolf] = foes;
    const bites: number[] = [];
    let far = 0;
    for (let i = 0; i < 20 / DT; i++) {
      if (step() && (!bites.length || i * DT - bites[bites.length - 1] > 0.5)) bites.push(i * DT);
      if (!bites.length) continue;
      far = Math.max(far, Math.hypot(wolf.x, wolf.z));
      const yaw = wolf.tuple()[4] as number;
      expect(Math.cos(yaw - Math.atan2(-wolf.x, -wolf.z))).toBeGreaterThan(0.7);
    }
    expect(far).toBeLessThan(5);
    expect(bites.length).toBeGreaterThan(6);
    expect(bites.length).toBeLessThan(16);
  });
});
