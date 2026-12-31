import * as THREE from 'three';
import { DOOR_TIMES, doorSwing, latch, type DoorKind } from '../player/doors';
import { doorModel } from '../world/doorModels';
import { doorPlans, type DoorPlan } from '../world/annexDoors';
import type { Annex } from '../world/annexes';
import { whole } from '../world/hills';
import { assemble, type Bone } from './sculpt';

/** Drawn this near the hero or the camera (m): on the tablet the familiar may be far from him. */
const SEEN = 45;
const models = new Map<string, Bone[]>();

/**
 * The doors of the level's caves and buildings. They stand shut; the one the hero is opening swings by how
 * far along he is, so his hand stays on it. The same on the hero's browser and the tablet.
 */
export class DoorSite {
  /** (Not one solid thing: each door on its own ground.) */
  readonly group = new THREE.Group();
  readonly plans: DoorPlan[];
  private readonly doors: { plan: DoorPlan; root: THREE.Group; leaf: THREE.Object3D; latch: THREE.Object3D; material: THREE.Material }[];
  private was = 0;

  constructor(annexes: readonly Annex[] | undefined) {
    this.plans = doorPlans(annexes);
    this.doors = this.plans.map((plan) => {
      const key = `${plan.frame}:${plan.wide}`;
      const model = models.get(key) ?? doorModel(plan.frame, plan.wide).build();
      models.set(key, model);
      const root = whole(new THREE.Group());
      const { joints, material } = assemble(model, root);
      root.position.set(plan.x, 0, plan.z);
      root.rotation.y = plan.yaw;
      this.group.add(root);
      return { plan, root, leaf: joints.get('leaf')!, latch: joints.get('latch')!, material };
    });
  }

  /** `eye`: the camera: from behind the wall it looks in through it, and an inside door would only hide him. `opening`: which kind of door the hero is opening and how far along he is (0 … 1). Returns what's to be heard now. */
  update(hero: { x: number; z: number }, opening: { kind: DoorKind; k: number } | null, eye: { x: number; z: number }): 'moves' | 'thud' | null {
    const far = (p: DoorPlan) => Math.hypot(p.x - hero.x, p.z - hero.z);
    const his = opening && this.doors.filter((d) => d.plan.kind === opening.kind).sort((a, b) => far(a.plan) - far(b.plan))[0];
    for (const d of this.doors) {
      const { x, z, yaw, inside } = d.plan;
      d.root.visible = Math.min(far(d.plan), Math.hypot(x - eye.x, z - eye.z)) < SEEN && !(inside && (eye.x - x) * Math.sin(yaw) + (eye.z - z) * Math.cos(yaw) > -0.2);
      const k = d === his ? opening!.k : 0;
      d.leaf.rotation.y = doorSwing(d.plan.kind, 'open', k);
      d.latch.rotation.z = 0.6 * latch(d.plan.kind, 'open', k);
    }
    const [was, now] = [this.was, opening?.k ?? 0];
    this.was = now;
    if (!opening) return null;
    const { starts, thud } = DOOR_TIMES[opening.kind].open;
    return was < starts && now >= starts ? 'moves' : was < thud && now >= thud ? 'thud' : null;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const d of this.doors) d.material.dispose(); // (the shapes are shared, and kept)
  }
}
