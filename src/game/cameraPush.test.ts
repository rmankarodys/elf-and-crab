import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CameraPush } from './cameraPush';

describe('the push of the camera', () => {
  it('is small, one of a kind, and over in a tenth of a second', () => {
    const c = new CameraPush();
    const v = new THREE.Vector3();
    expect(c.step(0.016, v).length()).toBeCloseTo(0);
    c.push(5);
    let most = 0;
    for (let i = 0; i < 6; i++) {
      c.push(1); // the same blow, told again
      most = Math.max(most, c.step(0.016, v).length());
    }
    expect(most).toBeGreaterThan(0.02);
    expect(most).toBeLessThan(0.06);
    expect(c.step(0.016, v).length()).toBeCloseTo(0);
  });
});
