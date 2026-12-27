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

  it('birds fly off from whoever comes near, and are back once you have gone', () => {
    const birds = life.startled[0];
    const b = birds.all[0];
    const near = { x: b.home.x + 3, z: b.home.z };
    for (let t = 0; t < 1; t += 1 / 60) birds.update(near, t, 1 / 60);
    expect(b.y).toBeGreaterThan(1.5);
    expect(Math.hypot(b.x - near.x, b.z - near.z)).toBeGreaterThan(7);
    for (let t = 1; t < 6; t += 1 / 60) birds.update(near, t, 1 / 60);
    expect(b.gone).toBe(true);
    birds.update({ x: near.x + 60, z: near.z }, 7, 1 / 60);
    expect([b.gone, b.x, b.z]).toEqual([false, b.home.x, b.home.z]);
  });

  it('a grasshopper leaps aside and lands on the ground', () => {
    const hoppers = life.startled[1];
    const h = hoppers.all[0];
    const near = { x: h.home.x + 1, z: h.home.z };
    let top = 0;
    for (let t = 0; t < 1.5; t += 1 / 60) {
      hoppers.update(near, t, 1 / 60);
      top = Math.max(top, h.y);
      expect(level.map.floorAt(h.x, h.z)).toBe(true);
    }
    expect(top).toBeGreaterThan(0.3);
    expect(h.y).toBe(0);
  });
});
