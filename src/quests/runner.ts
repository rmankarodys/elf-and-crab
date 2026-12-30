import * as THREE from 'three';
import { assemble, type Bone, type Sculpt } from '../game/sculpt';

const made = new Map<() => Sculpt, Bone[]>();

/** A quest's goblin on his feet: the same body and outline as the level's goblins, and he runs. */
export class Runner {
  readonly body = new THREE.Group();
  private readonly joints: Map<string, THREE.Group>;

  constructor(make: () => Sculpt, size: number) {
    let model = made.get(make);
    if (!model) made.set(make, (model = make().build()));
    this.joints = assemble(model, this.body).joints;
    this.body.scale.setScalar(size);
  }

  private turn(name: string, x: number, z = 0): void {
    this.joints.get(name)?.rotation.set(x, 0, z);
  }

  /** `runs`: how fast his feet go (0: he stands); `down`: sitting there, done for. */
  pose(time: number, runs: number, down = false): void {
    for (const k of [-1, 1]) {
      const s = runs ? Math.sin(time * runs + (k > 0 ? Math.PI : 0)) : 0;
      this.turn(`leg_${k}`, down ? -1.3 : -s * 0.95);
      this.turn(`shin_${k}`, down ? 0.5 : runs ? 0.45 + Math.max(0, s) * -0.3 + Math.max(0, -s) * 0.8 : 0);
      this.turn(`arm_${k}`, down ? 0.2 : runs ? s * 0.9 : Math.sin(time * 3 + k) * 0.08, k * (down ? 0.35 : 0.1));
      this.turn(`forearm_${k}`, down ? -0.3 : runs ? -1.0 : -0.15);
    }
    this.turn('head', down ? 0.35 : runs ? -0.1 : Math.sin(time * 1.9) * 0.05);
  }
}
