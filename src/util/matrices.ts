import * as THREE from 'three';

/**
 * three.js walks the whole scene every frame to work out where each part is, hidden and unmoving
 * parts included (matrixWorldAutoUpdate only skips the sums, not the walk). These two skip the walk.
 */

const walk = THREE.Object3D.prototype.updateMatrixWorld;
const stay = () => {};

/** `o` and all in it never move again: worked out now, then left alone. */
export function freeze(o: THREE.Object3D): void {
  o.updateWorldMatrix(true, false);
  walk.call(o, true);
  o.updateMatrixWorld = stay;
}

/** Something inside a frozen object was moved: works it out again. */
export function refreeze(o: THREE.Object3D): void {
  walk.call(o, true);
}

/** `o`'s parts are only worked out while it's visible. */
export function sleepHidden(o: THREE.Object3D): void {
  o.updateMatrixWorld = function (this: THREE.Object3D, force?: boolean) {
    if (this.visible) walk.call(this, force);
  };
}
