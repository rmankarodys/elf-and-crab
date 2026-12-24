import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { setWalkMap } from './combat';
import { Enemies } from './enemies';
import { WalkMap } from './walkmap';

describe('a monster and the trees', () => {
  it('goes round two trees too close together for it, and never stays stuck on them', () => {
    setWalkMap(WalkMap.fromShape('square', 40));
    for (const kind of ['bear', 'treant', 'boar', 'direwolf', 'beetle'] as const) {
      const e = new Enemies();
      const trees = [-1.6, 1.6].map((x) => ({ x, z: 0, radius: 0.7 }));
      const [s] = e.spawnAwake([kind], -1.6, -6, trees);
      s.setPosition(0, -6);
      const hero = new THREE.Vector3(0, 0, 16);
      let least = Infinity;
      for (let i = 0; i < 60 * 20 && least > 12; i++) {
        e.update(1 / 60, hero, trees);
        least = Math.min(least, Math.hypot(s.x - hero.x, s.z - hero.z));
      }
      expect(least, kind).toBeLessThanOrEqual(12); // well past the trees
    }
  });
});
