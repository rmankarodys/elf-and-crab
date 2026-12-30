import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { HERO_CLASSES } from '../game/heroes';
import { kiltOver, liftKilt } from './barbarianLook';
import { MOVES, moveClip } from './moves';
import barbarianRun from './runs/barbarian.json';
import knightRun from './runs/knight.json';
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
    // (The Knight and the Barbarian are cut finer; the cloak and the face come on top.)
    expect(triangles).toBeLessThan(h === 'knight' || h === 'barbarian' ? 20000 : 13000);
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

  it.each([['knight', knightRun], ['barbarian', barbarianRun]] as const)('%s runs in a loop of his own, on joints he has', (h, json) => {
    const names = new Set(skeleton(h).nodes.map((n) => n.name));
    for (const t of json.tracks) {
      expect(names).toContain(t.name.split('.')[0]);
      const size = t.type === 'vector' ? 3 : 4;
      t.values.slice(0, size).forEach((v, i) => expect(Math.abs(v - t.values[t.values.length - size + i])).toBeLessThan(0.01));
    }
  });

  it('the Barbarian’s kilt goes along with the thigh that lifts it, and moves of the arms alone leave it be', () => {
    const lift = (clip: THREE.AnimationClip, joint: string) => {
      const t = clip.tracks.find((k) => k.name === `${joint}.quaternion`);
      let most = 0;
      if (t) for (let i = 0; i < t.values.length; i += 4) most = Math.max(most, -2 * Math.atan2(t.values[i], t.values[i + 3]));
      return most;
    };
    for (const m of MOVES) {
      const plain = moveClip(m, { x: 0, y: 0.96, z: 0 });
      const clip = kiltOver(plain);
      expect(clip.duration).toBe(plain.duration);
      for (const t of clip.tracks) expect(t.values.every(Number.isFinite), `${m} ${t.name}`).toBe(true);
      const thigh = Math.max(lift(plain, 'hipL'), lift(plain, 'hipR'));
      if (!thigh) expect(lift(clip, 'skirtF')).toBeLessThan(0.05);
      // (It flares, so the thigh has about 0.3 of a radian to itself before it meets the cloth.)
      else expect(lift(clip, 'skirtF'), m).toBeGreaterThan(Math.min(thigh, 1.6) - 0.35);
    }
  });

  it('the Barbarian’s kilt goes along when he climbs, too, and only on the side that lifts', () => {
    const joints = new Map(['hipL', 'hipR', 'skirtF', 'skirtB', 'skirtL', 'skirtR'].map((n) => [n, new THREE.Quaternion()]));
    joints.get('hipL')!.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -1.2);
    liftKilt((n) => joints.get(n) ?? null, (n, q) => joints.get(n)!.copy(q));
    const turned = (n: string) => joints.get(n)!.angleTo(new THREE.Quaternion());
    expect(turned('skirtF')).toBeGreaterThan(0.85);
    expect(turned('skirtB')).toBeLessThan(0.1);
    expect(turned('hipR')).toBe(0);
  });
});
