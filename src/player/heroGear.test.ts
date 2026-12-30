import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BOOT_CUTS, CAPE_CUTS, GLOVE_CUTS } from '../game/gearModels';
import type { HeroSlot } from '../game/items';
import { heroWardrobe, type Geared } from './heroGear';
import { dressHero } from './heroLooks';
import type { Worn } from './wornGear';

/** The skeleton they share, with nothing on it. */
function skeleton(): THREE.Object3D {
  const file = readFileSync('public/models/heroes/knight.glb');
  const { nodes } = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()) as { nodes: { name: string; translation?: number[]; children?: number[] }[] };
  const made = nodes.map((n) => Object.assign(new THREE.Object3D(), { name: n.name }));
  const root = new THREE.Group();
  root.add(...made);
  nodes.forEach((n, i) => {
    if (n.translation) made[i].position.fromArray(n.translation);
    for (const c of n.children ?? []) made[i].add(made[c]);
  });
  return root;
}
const SLOTS: HeroSlot[] = ['helmet', 'armor', 'cape', 'belt', 'gloves', 'pants', 'boots', 'amulet', 'ring', 'ring2', 'offhand'];
const gear = (n: number, slots = SLOTS): Worn => Object.fromEntries(slots.map((s) => [s, { key: s === 'ring2' ? 'ring' : s, n, rarity: 'epic' }])) as Worn;
function shown(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverseVisible((o) => {
    if (o instanceof THREE.Mesh) out.push(o);
  });
  return out;
}

describe.each<Geared>(['knight', 'barbarian'])('gear on the %s', (hero) => {
  const model = skeleton();
  const outfit = dressHero(model, hero);
  const wardrobe = heroWardrobe(model, hero, outfit);
  const wear = (g: Worn) => (wardrobe.wear(g, () => {}), shown(model));
  const own = wear({}).length;

  it('every number of every piece can be worn, and stays near him', () => {
    for (let n = 1; n <= Math.max(16, BOOT_CUTS.length, CAPE_CUTS.length, GLOVE_CUTS.length); n++) {
      wear(gear(n));
      model.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(model);
      expect(Object.values(box.min).concat(Object.values(box.max)).every(Number.isFinite), `set ${n}`).toBe(true);
      expect(box.min.y, `set ${n}`).toBeGreaterThan(-0.08);
      expect(box.max.y, `set ${n}`).toBeLessThan(2.9);
      expect(Math.max(-box.min.x, box.max.x), `set ${n}`).toBeLessThan(1.1);
    }
  });

  it('takes it all off again: his own clothes are back, and nothing is left behind', () => {
    for (const s of SLOTS) wear(gear(4, [s]));
    expect(wear({})).toHaveLength(own);
    expect(outfit.parts.every((o) => o.visible)).toBe(true);
  });

  it('a worn piece is seen, and only what it covers is put away', () => {
    wear({});
    const count = (joint: string) => shown(model.getObjectByName(joint)!).reduce((n, m) => n + (m.geometry.index?.count ?? m.geometry.getAttribute('position').count), 0);
    const feet = count('ankleL');
    wear(gear(2, ['helmet']));
    expect(shown(model).some((m) => m.parent!.name === 'Helmet')).toBe(true);
    expect(count('ankleL')).toBe(feet);
    wear(gear(2, ['boots']));
    expect(count('ankleL')).not.toBe(feet);
  });

  it('carries another shield where his own was, if he has one', () => {
    wear(gear(7, ['offhand']));
    const board = model.getObjectByName('Worn shield');
    expect(!!board).toBe(hero === 'knight');
    if (board) expect(board.parent).toBe(outfit.shield);
    else expect(model.getObjectByName('Worn buckler')).toBeTruthy();
  });
});
