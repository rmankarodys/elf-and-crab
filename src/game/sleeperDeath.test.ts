import { expect, it } from 'vitest';
import * as THREE from 'three';
import { Enemies } from './enemies';

it.each(['beetle', 'snake', 'skeleton', 'fire'] as const)('a sleeping %s killed in one blow falls and is gone', (kind) => {
  const enemies = new Enemies();
  const [a, mate] = enemies.spawnPacks([{ x: 0, z: 0, kinds: [kind, kind], boss: false }], []);
  const far = new THREE.Vector3(0, 0, 200);
  enemies.update(1 / 60, far, []);
  (a as { lastType?: string }).lastType = 'pure';
  a.hurt(99999, 0, 1);
  expect(a.alive).toBe(false);
  for (let t = 0; t < 3; t += 1 / 60) enemies.update(1 / 60, far, []);
  expect(enemies.all).not.toContain(a);
  expect(enemies.all).toContain(mate);
});
