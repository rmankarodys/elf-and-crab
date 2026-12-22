import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { BeastPose } from './beastVisual';
import { dragonModel, DragonVisual } from './dragonVisual';
import { elementalModel, ElementalVisual } from './elementalVisual';
import { MONSTER_MODELS, monsterModel, MonsterVisual } from './monsterVisual';
import type { Bone } from './sculpt';

interface Visual {
  group: THREE.Group;
  apply(p: BeastPose, dt: number, time: number): void;
}
const ELEMENTS = ['fire', 'wind', 'water', 'golem'] as const;
/** Every sculpted monster outside the Woodland (those: woodland.test.ts). */
const ALL: [string, () => Bone[], () => Visual][] = [
  ...(Object.keys(MONSTER_MODELS) as (keyof typeof MONSTER_MODELS)[]).map((k): [string, () => Bone[], () => Visual] => [k, () => monsterModel(k).model, () => new MonsterVisual(k)]),
  ...ELEMENTS.map((k): [string, () => Bone[], () => Visual] => [k, () => elementalModel(k).model, () => new ElementalVisual(k)]),
  ['inferno', () => elementalModel('inferno').model, () => new ElementalVisual('fire', 5, 'inferno')],
  ['ashking', dragonModel, () => new DragonVisual()],
];
const POSE: BeastPose = { x: 0, z: 0, yaw: 0, y: 0, speed: 0, act: 0, mode: 0, flash: 0, stun: 0, death: 0, calm: 0 };

describe('the monsters below the Woodland', () => {
  it.each(ALL)('%s is whole, stands on the ground, and is light enough for a crowd', (kind, model) => {
    const box = new THREE.Box3();
    let triangles = 0;
    for (const b of model()) {
      if (!b.paint) continue;
      const at = b.paint.getAttribute('position') as THREE.BufferAttribute;
      expect(at.array.every(Number.isFinite)).toBe(true);
      triangles += at.count / 3;
      box.union(new THREE.Box3().setFromBufferAttribute(at).translate(b.at));
    }
    expect(box.max.y).toBeGreaterThan(0.5);
    const floats = kind === 'ghost' || kind === 'rotor' || kind === 'wind';
    const sunk = { caveworm: 0.5, ooze: 0.4, water: 0.25 }[kind] ?? 0.15; // (a burrow and puddles go into the floor)
    if (!floats) expect(Math.abs(box.min.y)).toBeLessThan(sunk);
    expect(triangles).toBeLessThan(kind === 'ashking' ? 16000 : 8000);
  });

  it.each(ALL)('%s keeps its shape and its place through every pose', (_, __, make) => {
    const v = make();
    for (const pose of [{ speed: 6 }, { mode: 1, act: 1 }, { mode: 2, act: 1, speed: 9 }, { mode: 3, stun: 1 }, { flash: 1 }, { calm: 1 }])
      for (let i = 0; i < 20; i++) {
        v.apply({ ...POSE, ...pose }, 1 / 30, i / 30);
        v.group.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(v.group.children[0], true);
        expect(box.min.y).toBeGreaterThan(-1);
        expect(box.max.y).toBeGreaterThan(0.4);
        expect(box.max.y).toBeLessThan(14);
      }
  });
});
