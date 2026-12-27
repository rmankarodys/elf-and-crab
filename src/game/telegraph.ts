import { patchGeometry } from '../world/hills';
import * as THREE from 'three';

/** [x, z, radius, progress 0→1] — where an attack is about to land; with [yaw, length] after it, the way a charge will come. */
export type TelegraphTuple = [number, number, number, number, number?, number?];

/**
 * Red warning rings on the floor that fill in as attacks approach impact (boss slams, the bear's
 * pound, a boar about to charge). Driven by a list of tuples (hero sim and familiar view alike).
 */
export class TelegraphRings {
  readonly group = new THREE.Group();
  private readonly rings: { root: THREE.Group; rim: THREE.Mesh; fill: THREE.Mesh; lane: THREE.Group; run: THREE.Mesh; sides: THREE.Mesh[] }[] = [];
  private readonly rimGeo = new THREE.RingGeometry(0.94, 1, 64).rotateX(-Math.PI / 2);
  private readonly fillGeo = patchGeometry(1);
  /** A strip 1 wide and 1 long, ahead of its start (in pieces, to lie on the hills). */
  private readonly stripGeo = new THREE.PlaneGeometry(1, 1, 2, 24).rotateX(-Math.PI / 2).translate(0, 0, 0.5);

  sync(list: readonly TelegraphTuple[], time: number): void {
    while (this.rings.length < list.length) {
      const mat = (opacity: number) =>
        new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
      const root = new THREE.Group();
      const rim = new THREE.Mesh(this.rimGeo, mat(0.9));
      const fill = new THREE.Mesh(this.fillGeo, mat(0.25));
      rim.position.y = 0.07;
      fill.position.y = 0.06;
      const lane = new THREE.Group();
      const [floor, run] = [new THREE.Mesh(this.stripGeo, mat(0.1)), new THREE.Mesh(this.stripGeo, mat(0.25))];
      const sides = [0, 1].map(() => new THREE.Mesh(this.stripGeo, rim.material));
      floor.name = 'floor';
      for (const m of [floor, run]) m.position.y = 0.06;
      lane.add(floor, run, ...sides);
      root.add(rim, fill, lane);
      this.group.add(root);
      this.rings.push({ root, rim, fill, lane, run, sides });
    }
    this.rings.forEach((r, i) => {
      const t = list[i];
      r.root.visible = !!t;
      if (!t) return;
      const [x, z, radius, p, yaw = 0, length = 0] = t;
      r.root.position.set(x, 0, z);
      r.rim.scale.setScalar(radius);
      r.fill.scale.setScalar(Math.max(0.01, radius * p));
      r.rim.visible = r.fill.visible = !length;
      r.lane.visible = !!length;
      r.root.rotation.y = length ? yaw : 0;
      if (length) {
        r.lane.getObjectByName('floor')!.scale.set(radius * 2, 1, length);
        r.run.scale.set(radius * 2, 1, Math.max(0.01, length * p));
        r.sides.forEach((s, k) => {
          s.position.set((k ? 1 : -1) * radius, 0.07, 0);
          s.scale.set(0.12, 1, length);
        });
      }
      (r.rim.material as THREE.MeshBasicMaterial).opacity = 0.6 + Math.sin(time * 20 + i) * 0.3;
    });
  }
}
