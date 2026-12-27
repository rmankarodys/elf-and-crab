import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Companion } from '../game/companion';
import { FAMILIAR_KINDS, type FamiliarKind } from '../game/familiars';
import { HELP } from '../game/famlife';
import type { FamiliarBody } from './beasts';
import { magicLeft, magicSize } from './familiarMagic';

const body = (): FamiliarBody => ({ group: new THREE.Group(), update: () => {}, pinch: () => {}, knockedOut: false });

describe('the magic round a familiar', () => {
  it('goes out within half a second, and is all back within a second', () => {
    let left = 1;
    for (let t = 0; t < 0.5; t += 1 / 60) left = magicLeft(left, true, 1 / 60);
    expect(magicSize(left)).toBe(0);
    for (let t = 0; t < 1; t += 1 / 60) left = magicLeft(left, false, 1 / 60);
    expect(magicSize(left)).toBe(1);
  });

  it.each(FAMILIAR_KINDS)('is out while the %s is knocked out, and back when it is helped up', (kind) => {
    const bodies = Object.fromEntries(FAMILIAR_KINDS.map((k) => [k, body()])) as Record<FamiliarKind, FamiliarBody>;
    const c = new Companion(bodies);
    c.appear(kind, 0, 0);
    c.life.setMax(kind, 1, 0);
    c.life.restore();
    c.update(0.05, [], []);
    expect(bodies[kind].knockedOut).toBe(false);
    expect(c.life.hurt(1e4)).toBe('down');
    c.update(0.05, [], []);
    expect(bodies[kind].knockedOut).toBe(true);
    for (let t = 0; t <= HELP.seconds + 0.1; t += 0.05) c.life.update(0.05, true);
    c.update(0.05, [], []);
    expect(bodies[kind].knockedOut).toBe(false);
  });
});
