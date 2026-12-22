import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { freeze, refreeze, sleepHidden } from './matrices';

const nest = () => {
  const [scene, group, part] = [new THREE.Scene(), new THREE.Group(), new THREE.Object3D()];
  scene.add(group);
  group.add(part);
  group.position.x = 5;
  return { scene, group, part, x: () => part.matrixWorld.elements[12] };
};

describe('skipping the walk through the scene', () => {
  it('a frozen object stays put, until told that something in it moved', () => {
    const { scene, group, part, x } = nest();
    freeze(group);
    expect(x()).toBe(5);
    part.position.x = 2;
    scene.updateMatrixWorld();
    expect(x()).toBe(5);
    refreeze(group);
    expect(x()).toBe(7);
  });

  it('a hidden object catches up when it shows again', () => {
    const { scene, group, x } = nest();
    sleepHidden(group);
    group.visible = false;
    scene.updateMatrixWorld();
    expect(x()).toBe(0);
    group.visible = true;
    scene.updateMatrixWorld();
    expect(x()).toBe(5);
  });
});
