import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Globs } from './globs';
import { Enemies } from './enemies';
import type { EnemyKind } from './enemies';

describe('blind foes (Flash)', () => {
  for (const kind of ['beetle', 'direwolf', 'golem', 'skeleton', 'necromancer'] as EnemyKind[])
    it(`${kind}: harmless to touch, its blows and shots marked wild, then itself again`, () => {
      const enemies = new Enemies();
      const s = enemies.showcase(kind, 0, 0);
      enemies.blind(s, 2);
      const hero = new THREE.Vector3(1.5, 0, 0);
      for (let t = 0; t < 1.9; t += 1 / 60) {
        expect(s.blind && s.harmless).toBe(true);
        const { spits, strikes } = enemies.update(1 / 60, hero, []);
        expect([...spits, ...strikes].every((a) => a.wild)).toBe(true);
      }
      for (let t = 0; t < 0.3; t += 1 / 60) enemies.update(1 / 60, hero, []);
      expect(s.blind).toBe(false);
    });

  it('their shots fly past the hero', () => {
    const hits = (wild: boolean) => {
      const globs = new Globs();
      globs.fire({ x: 0, z: 0, dirX: 1, dirZ: 0, kind: 'acid', wild });
      let hit = false;
      for (let i = 0; i < 60; i++) hit ||= globs.update(1 / 60, 0, { x: 3, z: 0, radius: 0.5 }, []).some((h) => h.hitPlayer);
      return hit;
    };
    expect([hits(false), hits(true)]).toEqual([true, false]);
  });
});
