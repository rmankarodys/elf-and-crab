import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SKILL_VALUES } from '../game/skills';
import { SPELL_KEYS, chargeTime } from '../game/spells';
import { FALL_TIME } from '../world/bridge';
import { MOVES, MOVE_DEFS, moveClip } from './moves';

describe('skill animations', () => {
  it('every move has poses in order, filling its length, with no joint turning half a circle between two', () => {
    for (const m of MOVES) {
      const { keys, time, free } = MOVE_DEFS[m];
      expect(keys[0].at, m).toBe(0);
      expect(keys.at(-1)!.at, m).toBeCloseTo(time);
      expect(free, m).toBeLessThanOrEqual(time);
      for (let i = 1; i < keys.length; i++) expect(keys[i].at, m).toBeGreaterThan(keys[i - 1].at);
      const clip = moveClip(m, { x: 0, y: 1, z: 0 });
      expect(clip.validate(), m).toBe(true);
      for (const t of clip.tracks.filter((t) => t.name.endsWith('.quaternion'))) {
        const q = (i: number) => new THREE.Quaternion().fromArray(t.values, i * 4);
        for (let i = 1; i < t.times.length; i++) expect(q(i - 1).angleTo(q(i)), `${m} ${t.name} ${i}`).toBeLessThan(Math.PI * 0.95);
      }
    }
  });

  it('the hips go once round in a roll and in a spin', () => {
    const turned = (m: 'Roll' | 'Spin', axis: 0 | 1) => MOVE_DEFS[m].keys.map((k) => k.pose.pelvis?.[axis]).filter((v) => v !== undefined).at(-1);
    expect(turned('Roll', 0)).toBe(360);
    expect(turned('Spin', 1)).toBe(360);
  });

  it('fits the skills: the axe is down as the leap lands, the charge outlasts the run', () => {
    expect(MOVE_DEFS.Leap.keys.some((k) => Math.abs(k.at - SKILL_VALUES.leap.time) < 0.02)).toBe(true);
    expect(MOVE_DEFS.Plunge.time).toBeGreaterThan(FALL_TIME); // (he falls till it's dark)
    expect(MOVE_DEFS.Gather.time).toBeGreaterThan(Math.max(...SPELL_KEYS.map((k) => chargeTime(k, 1))));
    expect(MOVE_DEFS.Charge.time).toBeGreaterThan(SKILL_VALUES.shieldcharge.time);
  });
});
