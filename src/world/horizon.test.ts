import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Horizon, type View } from './horizon';

const LAND = { x0: -80, x1: 80, z0: -300, z1: 20 };

const VIEWS: View[] = ['forest', 'chapel', 'fort', 'dock', 'watch'];

describe('the horizon', () => {
  it.each(VIEWS)('is three things to draw, and light: %s', (view) => {
    const h = new Horizon(LAND, view, false);
    const triangles = h.parts.reduce((n, m) => n + m.geometry.getAttribute('position').count / 3, 0);
    expect(h.parts).toHaveLength(3);
    expect(triangles).toBeLessThan(12000);
    for (const m of h.parts) for (const v of m.geometry.getAttribute('position').array) expect(Number.isFinite(v)).toBe(true);
  });

  it('leaves the clouds out on a tablet', () => {
    const h = new Horizon(LAND, 'forest', true);
    expect(h.clouds).toBeNull();
    expect(h.parts).toHaveLength(2);
  });

  it('isn’t drawn at all where there’s no sky', () => {
    const h = new Horizon(LAND, 'chapel', false);
    h.update(1, 0, new THREE.Color());
    expect(h.parts.some((p) => p.visible)).toBe(false);
    h.update(1, 0.5, new THREE.Color());
    expect(h.parts.every((p) => p.visible)).toBe(true);
  });

  it.each(VIEWS)('stands clear of the land, and can be seen from it whichever way you look: %s', (view) => {
    const at = new Horizon(LAND, view, true).parts[1].geometry.getAttribute('position');
    const seen = [0, 0, 0, 0]; // (north, east, south, west: faces turned to whoever stands in the middle)
    const eye = [0, 5, -140];
    for (let i = 0; i < at.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => [at.getX(i + k), at.getY(i + k), at.getZ(i + k)]);
      for (const [x, , z] of [a, b, c]) expect(x > LAND.x0 && x < LAND.x1 && z > LAND.z0 && z < LAND.z1).toBe(false);
      const [u, v] = [b.map((q, k) => q - a[k]), c.map((q, k) => q - a[k])];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (n.reduce((s, q, k) => s + q * (eye[k] - a[k]), 0) <= 0) continue;
      const [dx, dz] = [a[0] - eye[0], a[2] - eye[2]];
      seen[Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz < 0 ? 0 : 2]++;
    }
    for (const n of seen) expect(n).toBeGreaterThan(120);
  });
});
