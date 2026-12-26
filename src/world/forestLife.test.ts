import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { ForestLife } from './forestLife';
import { generateLevel } from './levelgen';
import { ROOMS } from './rooms';
import { surfaceUniforms } from './surface';

describe('the life in the woods', () => {
  const level = generateLevel(ROOMS[0], 77);
  const life = new ForestLife(level, false, surfaceUniforms(level.map, level.trails, level.brook));

  it('has flowers, reeds and beams, all out in the forest and not in the caves', () => {
    const cave = level.annexes![0].box.z0;
    expect(life.near.length).toBeGreaterThan(20);
    const m = new THREE.Matrix4();
    for (const [o] of life.near) {
      const mesh = o as THREE.InstancedMesh;
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m);
        expect(m.elements[14]).toBeLessThan(cave);
      }
    }
  });

  it('deer run from whoever comes near, and stay where they can walk', () => {
    const deer = life.animals;
    expect(deer.length).toBeGreaterThan(4);
    const d = deer[0].position;
    const [x, z] = [d.x + 4, d.z + 4];
    for (let t = 0; t < 4; t += 1 / 60) {
      life.update({ x, z }, t, 1 / 60);
      expect(level.map.floorAt(d.x, d.z)).toBe(true);
    }
    expect(Math.hypot(d.x - x, d.z - z)).toBeGreaterThan(10);
  });
});
