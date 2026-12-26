import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HERO_CLASSES } from '../game/heroes';
import { SKELETON, dressHero, forge, heroModel, weaponShape, type SculptedHero } from './heroLooks';

const HEROES = HERO_CLASSES.filter((h): h is SculptedHero => h !== 'elf');

interface Gltf {
  nodes: { name?: string }[];
  animations: { name: string }[];
}
/** The delivered model a hero's joints and clips come from. */
function skeleton(h: SculptedHero): Gltf {
  const file = readFileSync(`public/models/heroes/${SKELETON[h] ?? h}.glb`);
  return JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()) as Gltf;
}

describe('the sculpted heroes', () => {
  it.each(HEROES)('%s hangs on joints its skeleton has, with a clip for every move', (h) => {
    const g = skeleton(h);
    const names = new Set(g.nodes.map((n) => n.name));
    for (const b of heroModel(h)) if (b.paint) expect(names).toContain(b.name);
    const clips = g.animations.map((a) => a.name);
    for (const c of ['Idle', 'Walk', 'Run', 'Attack1H', 'Attack2H', 'AttackBow', 'AttackStaff', 'Skill', 'Hit', 'Death', 'Victory', 'Jump']) expect(clips).toContain(c);
  });

  it.each(HEROES)('%s is whole, stands on the ground and stays light', (h) => {
    const box = new THREE.Box3();
    let triangles = 0;
    for (const b of heroModel(h)) {
      if (!b.paint) continue;
      const p = b.paint.getAttribute('position') as THREE.BufferAttribute;
      expect(p.array.every(Number.isFinite)).toBe(true);
      triangles += p.count / 3;
      box.union(new THREE.Box3().setFromBufferAttribute(p).translate(b.at));
    }
    expect(Math.abs(box.min.y)).toBeLessThan(0.05);
    expect(box.max.y).toBeGreaterThan(1.9);
    expect(triangles).toBeLessThan(13000);
  });

  it('gives only the Knight and the Gnome Warrior a shield', () => {
    for (const h of HEROES) {
      const root = new THREE.Group();
      for (const b of heroModel(h)) root.add(Object.assign(new THREE.Group(), { name: b.name }));
      expect(!!dressHero(root, h).shield).toBe(h === 'knight' || h === 'gnomewarrior');
    }
  });

  it('forges a weapon for each type, held by a grip at the origin', () => {
    expect(weaponShape('twohand', 'barbarian')).toBe('axe');
    expect(weaponShape('twohand', 'beastmaster')).toBe('quarterstaff');
    expect(weaponShape('twohand', 'gnomewarrior')).toBe('gnomeaxe');
    expect(weaponShape('onehand', 'gnomemechanic')).toBe('wrench');
    for (const type of ['onehand', 'twohand', 'staff'] as const) {
      const box = new THREE.Box3().setFromObject(forge(weaponShape(type, 'knight')));
      expect(box.min.y).toBeLessThan(-0.05);
      expect(box.max.y).toBeGreaterThan(0.9);
      expect(box.max.x).toBeLessThan(0.3);
    }
  });
});
