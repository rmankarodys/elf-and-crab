import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BOOT_CUTS, CAPE_CUTS, GLOVE_CUTS } from '../game/gearModels';
import type { HeroSlot } from '../game/items';
import { heroWardrobe, type Geared } from './heroGear';
import { HERO_CLASSES } from '../game/heroes';
import { dressHero } from './heroLooks';
import { linen } from './linen';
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

describe.each(['knight', 'barbarian'] satisfies Geared[])('gear on the %s', (hero) => {
  const model = skeleton();
  const outfit = dressHero(model, hero);
  const wardrobe = heroWardrobe(model, hero, outfit);
  const wear = (g: Worn) => (wardrobe.wear(g), shown(model));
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

  it('takes it all off again: he stands in shirt and shorts, and nothing is left behind', () => {
    for (const s of SLOTS) wear(gear(4, [s]));
    expect(wear({})).toHaveLength(own);
    expect(outfit.parts).toHaveLength(0); // (his own clothes, which he had on before)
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

describe('shirt and shorts', () => {
  /** Where cloth has to be, whatever he wears: for how high (m, on a human) there's something other than skin round him. */
  const SKIN = [0xffd6a4, 0xfaca97, 0xffd0a0, 0xf7c393, 0xf4c69c, 0xe3ab80, 0xf3b88a, 0xeaac7d, 0xf8bd84, 0xe6a06a, 0xfbb68c, 0xe99a6e].map((c) => new THREE.Color(c));
  const clothed = (geo: THREE.BufferGeometry | null) => {
    const c = geo?.getAttribute('color');
    for (let i = 0; c && i < c.count; i++) if (SKIN.every((s) => Math.abs(s.r - c.getX(i)) + Math.abs(s.g - c.getY(i)) + Math.abs(s.b - c.getZ(i)) > 0.02)) return true;
    return false;
  };
  it.each(HERO_CLASSES)('%s has them on, chest to thigh, and nothing out of place', (h) => {
    const bones = new Map(linen(h).build().map((b) => [b.name, b]));
    for (const joint of ['chest', 'spine', 'pelvis', 'shL', 'shR', 'hipL', 'hipR']) expect(clothed(bones.get(joint)!.paint), joint).toBe(true);
    const box = new THREE.Box3();
    let triangles = 0;
    for (const b of bones.values()) {
      if (!b.paint) continue;
      const p = b.paint.getAttribute('position') as THREE.BufferAttribute;
      expect(p.array.every(Number.isFinite)).toBe(true);
      triangles += p.count / 3;
      box.union(new THREE.Box3().setFromBufferAttribute(p).translate(b.at));
    }
    expect(Math.abs(box.min.y)).toBeLessThan(0.05);
    expect(triangles).toBeLessThan(11000);
  });

  it.each(['elf', 'knight', 'barbarian'] satisfies Geared[])('the %s takes off only what gear takes the place of', (h) => {
    const on = (slot?: HeroSlot) => new Map(linen(h, { worn: (s) => s === slot }).build().map((b) => [b.name, clothed(b.paint)]));
    for (const slot of SLOTS) {
      const got = on(slot);
      expect([got.get('chest'), got.get('spine')], slot).toEqual(slot === 'armor' ? [false, false] : [true, true]);
      expect([got.get('hipL'), got.get('hipR')], slot).toEqual(slot === 'pants' ? [false, false] : [true, true]);
      // (Under armour: cloth of its colour round the hips. Over trousers: the shirt.)
      expect(got.get('pelvis'), slot).toBe(true);
    }
  });
});
