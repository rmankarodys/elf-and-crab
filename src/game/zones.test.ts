import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { ELEMENTAL_ATTACKS } from './balance';
import { FLARE } from './elementals';
import { MONSTERS } from './monsters';
import { HUNG } from './parts/hung';
import { REACTS } from './parts/reacts';
import { shapesOf } from './patches';
import { SpringPools, USUAL, ZONE_FIRE, ZONE_POISON, type ZoneTuple } from './zones';

vi.mock('../util/glow', () => ({ glowTexture: () => null }));

const patchesOf = (pools: SpringPools) => pools.group.children.filter((g) => g.visible);

describe('burning ground and poison', () => {
  it('its rim is exactly where it hurts, whatever its size', () => {
    for (const r of [1.615, 1.7, 1.76, 2.125, 2.38, 2.55, 2.72, 4.675, 5.525]) {
      const pools = new SpringPools();
      pools.sync([[7, 3, -4, r, 2, ZONE_FIRE]], 0.5, 1);
      const [group] = patchesOf(pools);
      group.updateMatrixWorld(true);
      const [ground] = group.children as THREE.Mesh[];
      const at = ground.geometry.getAttribute('position');
      const far = Array.from({ length: at.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(ground.matrixWorld).sub(new THREE.Vector3(3, 0.05, -4)).length());
      expect(Math.max(...far)).toBeCloseTo(r * 1.05, 3);
      expect(far.some((d) => Math.abs(d - r) < 1e-3)).toBe(true);
    }
  });

  it('patches that are out are used again, and never two of one at a time', () => {
    const pools = new SpringPools();
    pools.prepare();
    for (let i = 0; i < 30; i++) pools.sync([], 0.02, i);
    expect(pools.group.children).toHaveLength(0);
    const used = new Set<THREE.Object3D>();
    for (let i = 0; i < 40; i++) {
      const list: ZoneTuple[] = [[i, 0, 0, 2, 1, ZONE_FIRE], [i + 1, 5, 0, 2, 1, ZONE_FIRE], [1000 + i, 9, 0, 2, 1, ZONE_POISON]];
      pools.sync(list, 0.02, i);
      expect(pools.group.children).toHaveLength(3);
      for (const g of pools.group.children) used.add(g);
    }
    expect(used.size).toBeLessThanOrEqual(5);
  });

  it('every size that monsters, lanterns, braziers and tents leave is made before the fight', () => {
    const near = (r: number) => Math.round(r * 10) / 10;
    const sizes = { fire: new Set([near(ELEMENTAL_ATTACKS.fire.burnRadius), near(FLARE.radius * 0.85), ...[HUNG.lamp.r, REACTS.brazier.r, REACTS.tent.r].map((r) => near(r * 0.8))]), poison: new Set<number>() };
    for (const m of Object.values(MONSTERS)) {
      for (const a of [...(m.attacks ?? []), ...(m.burst ? [m.burst] : [])] as { zone?: string; radius?: number }[])
        if (a.zone === 'fire' || a.zone === 'poison') sizes[a.zone].add(near(a.radius! * 0.85));
    }
    for (const kind of ['fire', 'poison'] as const) expect(USUAL[kind], kind).toEqual(expect.arrayContaining([...sizes[kind]]));
    expect(shapesOf('fire', 1.84).ground).toBe(shapesOf('fire', 1.8).ground);
  });
});
