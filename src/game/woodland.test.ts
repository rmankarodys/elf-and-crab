import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BeastVisual, type BeastPose } from './beastVisual';
import { ElementalVisual } from './elementalVisual';
import { woodlandModel, type Coat, type WoodlandKind } from './woodland';

const KINDS: WoodlandKind[] = ['beetle', 'snake', 'direwolf', 'boar', 'bear', 'vine', 'treant'];
const make = (kind: WoodlandKind) => (kind === 'vine' || kind === 'treant' ? new ElementalVisual(kind) : new BeastVisual(kind));
const POSE: BeastPose = { x: 0, z: 0, yaw: 0, y: 0, speed: 0, act: 0, mode: 0, flash: 0, stun: 0, death: 0, calm: 0 };

describe('the Woodland’s monsters', () => {
  it.each(KINDS)('%s stands on the ground, whole and light enough for a crowd', (kind) => {
    const box = new THREE.Box3();
    let triangles = 0;
    for (const b of woodlandModel(kind)) {
      if (!b.paint) continue;
      for (const v of b.paint.getAttribute('position').array) expect(Number.isFinite(v)).toBe(true);
      triangles += b.paint.getAttribute('position').count / 3;
      box.union(new THREE.Box3().setFromBufferAttribute(b.paint.getAttribute('position') as THREE.BufferAttribute).translate(b.at));
    }
    expect(Math.abs(box.min.y)).toBeLessThan(0.12);
    expect(triangles).toBeLessThan(8000);
  });

  it.each(KINDS)('%s moves through every pose, and never sinks into the ground or goes missing', (kind) => {
    const v = make(kind);
    for (const pose of [{ speed: 6 }, { mode: 1, act: 1 }, { mode: 2, act: 1, speed: 9 }, { mode: 3, stun: 1 }, { flash: 1 }, { calm: 1 }])
      for (let i = 0; i < 30; i++) {
        v.apply({ ...POSE, ...pose }, 1 / 30, i / 30);
        v.group.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(v.group.children[0]);
        expect(box.min.y).toBeGreaterThan(-0.6);
        expect(box.max.y).toBeGreaterThan(0.6);
      }
  });

  it('keeps a small fox small, even as it is hit', () => {
    const height = (size: number, flash: number) => {
      const v = new BeastVisual('direwolf', 'fox', size);
      v.apply({ ...POSE, flash }, 1 / 30, 1);
      return new THREE.Box3().setFromObject(v.group.children[0]).max.y;
    };
    for (const flash of [0, 0.5]) expect(height(0.36, flash)).toBeLessThan(height(1, 0) * 0.5);
  });

  it('gives the foxes, the pet and the spirit wolf coats of their own', () => {
    const coats: Coat[] = ['wild', 'fox', 'pet', 'spirit'];
    const looks = coats.map((c) => woodlandModel('direwolf', c)[0].paint!.getAttribute('color').array.slice(0, 3).join());
    expect(new Set(looks).size).toBe(4);
    expect(woodlandModel('direwolf', 'fox')).toBe(woodlandModel('direwolf', 'fox'));
  });
});
