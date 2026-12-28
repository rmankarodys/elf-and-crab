import type * as THREE from 'three';

/**
 * Call after a level is cleared off the graphics card, before the next is drawn. three.js sends each shape
 * once per frame, and counts what the last frame's shadows drew as sent for the next one, too. A shape both
 * levels share (the merchant's body), just cleared away, was then taken for sent, and never drawn again:
 * only his outline was left, black. A new frame number makes it look again.
 */
export function sendAgain(renderer: Pick<THREE.WebGLRenderer, 'info'>): void {
  renderer.info.render.frame++;
}
