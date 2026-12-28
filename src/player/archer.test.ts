import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { flatAt, gripAt, reachAt, rollHand } from './archer';

describe('the bow shot', () => {
  it('lets go of the string at once, takes it again at rest, and draws it back', () => {
    expect(gripAt(0)).toBe(1);
    expect(gripAt(0.05)).toBe(0);
    expect(reachAt(0.119)).toBeCloseTo(1, 2); // fingers at the string as they take it
    expect(gripAt(0.12)).toBe(1);
    expect(reachAt(0.3)).toBe(0); // full draw again before the next shot (0.36 s)
    expect(gripAt(0.3)).toBe(1);
  });
  it('is level for several arrows, and upright again before the bow is down', () => {
    expect(flatAt(0)).toBe(1);
    expect(flatAt(0.45)).toBe(1);
    expect(flatAt(0.72)).toBe(0);
  });
  it('rolls the hand over without moving it, or what lies on the arrow’s line', () => {
    const [shoulder, elbow, wrist, bow] = [0, 1, 2, 3].map(() => new THREE.Object3D());
    shoulder.add(elbow.add(wrist.add(bow)));
    shoulder.rotation.set(0.3, 1.1, -0.4);
    elbow.position.set(0, -0.3, 0);
    elbow.rotation.set(-0.5, 0.2, 0);
    wrist.position.set(0, -0.25, 0.02);
    wrist.rotation.set(1.2, 0, 0.3);
    shoulder.updateWorldMatrix(true, true);
    const at = wrist.getWorldPosition(new THREE.Vector3());
    const line = new THREE.Vector3(0.4, -0.1, 0.9).normalize();
    const held = wrist.worldToLocal(at.clone().addScaledVector(line, -0.4));
    const tip = wrist.worldToLocal(at.clone().add(new THREE.Vector3(0, 1, 0).cross(line).normalize()));
    rollHand(elbow, wrist, line, Math.PI / 2);
    expect(wrist.getWorldPosition(new THREE.Vector3()).distanceTo(at)).toBeLessThan(1e-6);
    expect(wrist.localToWorld(held).distanceTo(at.clone().addScaledVector(line, -0.4))).toBeLessThan(1e-6);
    // (What stuck out to the side now stands up, or hangs down.)
    expect(Math.abs(wrist.localToWorld(tip).y - at.y)).toBeGreaterThan(0.95);
  });
  it('ends with the string straight', () => {
    expect(gripAt(0.75)).toBe(0);
  });
});
