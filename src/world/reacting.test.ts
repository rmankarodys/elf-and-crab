import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BLAZES, FUSE, REACTING, TENT_BURNS, readStrike, strikeCode, type ReactingKind } from './reacting';
import { Reacting, type Blaze } from './reactVisual';

describe('things that answer a blow', () => {
  it('say which was struck and which way in one number', () => {
    for (const i of [0, 7, 1400])
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        const back = readStrike(strikeCode(i, Math.sin(a), Math.cos(a)));
        expect(back.i).toBe(i);
        expect(back.x).toBeCloseTo(Math.sin(a));
        expect(back.z).toBeCloseTo(Math.cos(a));
      }
  });

  const stage = (kinds: ReactingKind[]) => {
    const cleared: number[] = [];
    const cooled: number[] = [];
    const made: Blaze[] = [];
    const it = new Reacting({
      flame: (x, y, z) => (made.push({ sprite: new THREE.Sprite(), x, y, z }), made[made.length - 1]),
      out: (f) => (f.off = true),
      relight: () => {},
      clear: (i) => cleared.push(i),
      cool: (i) => cooled.push(i),
    });
    kinds.forEach((kind, i) => {
      const obj = new THREE.Group();
      obj.add(new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()));
      it.add(i, kind, obj, []);
    });
    const run = (s: number) => {
      for (let t = 0; t < s; t += 1 / 30) it.update(1 / 30);
    };
    return { it, run, cleared, cooled, made };
  };

  it('come down once, and those that lie flat are out of the way', () => {
    const s = stage([...REACTING]);
    REACTING.forEach((_, i) => {
      s.it.strike(strikeCode(i, 0, 1));
      s.it.strike(strikeCode(i, 1, 0));
    });
    s.run(FUSE + 0.5);
    expect(s.cooled).toEqual([REACTING.indexOf('boiler')]);
    s.run(TENT_BURNS);
    expect(s.cleared.map((i) => REACTING[i]).sort()).toEqual(['rack', 'stalagmite', 'tent']);
  });

  it('never burn more tents at once than there are flames for', () => {
    const s = stage(Array(BLAZES * 3).fill('tent'));
    for (let i = 0; i < BLAZES * 3; i++) {
      s.it.strike(strikeCode(i, 0, 1));
      s.run(0.1);
    }
    expect(s.made.length).toBeLessThanOrEqual((BLAZES + 1) * 3);
    s.run(TENT_BURNS + 1);
    expect(s.made.every((f) => f.off)).toBe(true);
    expect(s.cleared).toHaveLength(BLAZES * 3);
  });

  it('lie there already for a tablet that joins later', () => {
    const s = stage(['rack', 'tent']);
    s.it.show([strikeCode(0, 0, 1), strikeCode(1, 0, 1)]);
    s.it.show([strikeCode(0, 0, 1), strikeCode(1, 0, 1)]);
    expect(s.cleared).toEqual([0, 1]);
    expect(s.made).toHaveLength(0);
  });
});
