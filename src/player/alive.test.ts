import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { AIL, Alive } from './alive';

const still = { speed: 0, moveYaw: 0, facing: 0, aiming: false, dashing: false };
function body() {
  const model = new THREE.Group();
  const add = (name: string, to: THREE.Object3D, y: number) => {
    const o = new THREE.Group();
    o.name = name;
    o.position.y = y;
    to.add(o);
    return o;
  };
  const pelvis = add('pelvis', model, 1);
  const chest = add('chest', add('spine', pelvis, 0.2), 0.3);
  add('head', chest, 0.4);
  for (const s of ['L', 'R']) {
    add('el' + s, add('sh' + s, chest, 0.2), -0.3);
    add('ankle' + s, add('knee' + s, add('hip' + s, pelvis, 0), -0.45), -0.45);
  }
  return { model, pelvis, chest, alive: new Alive(model) };
}
const yaw = (o: THREE.Object3D) => {
  o.updateWorldMatrix(true, false);
  const d = new THREE.Vector3(0, 0, 1).transformDirection(o.matrixWorld);
  return Math.atan2(d.x, d.z);
};
function run(alive: Alive, m: Parameters<Alive['update']>[1], seconds: number): void {
  for (let i = 0; i < seconds * 60; i++) {
    alive.restore();
    alive.update(1 / 60, m, 1, 1);
  }
}

describe('how the Elf carries himself', () => {
  it('sidestepping: the hips go with the feet, the chest stays on the aim', () => {
    const { pelvis, chest, alive } = body();
    run(alive, { ...still, speed: 6, moveYaw: 1, aiming: true }, 1.5);
    expect(yaw(pelvis)).toBeCloseTo(1, 1);
    expect(Math.abs(yaw(chest))).toBeLessThan(0.12);
    run(alive, { ...still, speed: 6, moveYaw: Math.PI, aiming: true }, 0.5);
    expect(alive.back).toBe(true);
  });

  it('shooting on the run: the chest stays where the shot has it, whatever the hips do', () => {
    const { pelvis, chest, alive } = body();
    const aim = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.3, 0));
    for (const sway of [-0.2, 0, 0.25]) {
      alive.restore();
      pelvis.quaternion.setFromEuler(new THREE.Euler(0.14, sway, 0));
      alive.steady(1, aim);
      expect(yaw(chest)).toBeCloseTo(0.3, 5);
    }
  });

  it('puts every joint back as the clips left it, however long it goes on', () => {
    const { model, pelvis, alive } = body();
    for (const ail of [0, AIL.weak, AIL.poisoned | AIL.slowed]) {
      alive.hit(1, -1);
      run(alive, { ...still, speed: 5, moveYaw: 2, ail }, 3);
    }
    alive.restore();
    expect(pelvis.position.y).toBe(1);
    model.traverse((o) => expect(o.quaternion.angleTo(new THREE.Quaternion())).toBeLessThan(1e-6));
  });

  it('is thrown back by a blow from ahead and to the side by one from the side, and recovers', () => {
    const lean = (x: number, z: number, wait: number) => {
      const { chest, alive } = body();
      alive.hit(x, z);
      run(alive, still, wait);
      chest.updateWorldMatrix(true, false);
      return new THREE.Vector3(0, 1, 0).transformDirection(chest.matrixWorld);
    };
    expect(lean(0, -1, 0.1).z).toBeLessThan(-0.15);
    expect(lean(1, 0, 0.1).x).toBeGreaterThan(0.15);
    expect(Math.abs(lean(0, -1, 2).z)).toBeLessThan(0.1);
  });
});
