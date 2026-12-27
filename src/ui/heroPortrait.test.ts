import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HeroPortrait } from './heroPortrait';

describe('the hero’s picture in the bag', () => {
  it('leaves the hero as they stood, whichever way they faced', () => {
    const renderer = {
      domElement: { width: 1000, height: 1000 },
      shadowMap: { autoUpdate: true },
      getPixelRatio: () => 1,
      getSize: (v: THREE.Vector2) => v.set(1000, 1000),
      setViewport() {}, setScissor() {}, setScissorTest() {}, render() {},
    } as unknown as THREE.WebGLRenderer;
    const canvas = { clientWidth: 100, clientHeight: 200, width: 0, height: 0, getContext: () => ({ drawImage() {} }) } as unknown as HTMLCanvasElement;
    const [portrait, scene, hero] = [new HeroPortrait(), new THREE.Scene(), new THREE.Group()];
    scene.add(hero);
    for (let yaw = 0; yaw < 9; yaw += 0.3) {
      hero.position.set(3, 0, -4);
      hero.rotation.set(0, yaw, 0);
      portrait.draw(renderer, hero, canvas);
      expect(hero.parent).toBe(scene);
      expect(hero.position.toArray()).toEqual([3, 0, -4]);
      // (Not only the same turn: the same angles. Half turns about x and z once left the hero head down in the ground.)
      expect([hero.rotation.x, hero.rotation.y, hero.rotation.z]).toEqual([0, yaw, 0]);
    }
  });
});
