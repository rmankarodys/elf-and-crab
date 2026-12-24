import * as THREE from 'three';

/** Most plates there are at once (Stone Skin untouched). */
export const PLATES = 6;

/** Stone Skin: slabs of rock drifting round the hero's body, fewer as they break. */
export class Plates {
  private readonly group = new THREE.Group();
  private readonly slabs: { mesh: THREE.Mesh; show: number }[] = [];
  private count = 0;
  private time = 0;

  constructor(parent: THREE.Object3D) {
    const geo = new THREE.DodecahedronGeometry(0.3, 0);
    const p = geo.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 0.95, p.getY(i) * 1.25, p.getZ(i) * 0.42);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0xa58f70, emissive: 0x5a3f1c, emissiveIntensity: 0.35, roughness: 0.95, flatShading: true });
    for (let i = 0; i < PLATES; i++) {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = true;
      this.group.add(mesh);
      this.slabs.push({ mesh, show: 0 });
    }
    this.group.visible = false;
    parent.add(this.group);
  }

  set(count: number): void {
    this.count = count;
    if (count) this.group.visible = true;
  }

  update(dt: number): void {
    if (!this.group.visible) return;
    this.time += dt;
    let any = this.count > 0;
    this.slabs.forEach((s, i) => {
      s.show = Math.max(0, Math.min(1, s.show + (i < this.count ? dt * 5 : -dt * 7)));
      if (s.show > 0) any = true;
      const a = (i / PLATES) * Math.PI * 2 + this.time * 0.9;
      const out = 0.78 + (1 - s.show) * 0.7;
      s.mesh.position.set(Math.sin(a) * out, 1.05 + (i % 2 ? 0.34 : -0.3) + Math.sin(this.time * 2 + i) * 0.05, Math.cos(a) * out);
      s.mesh.rotation.set(0, a, i % 2 ? 0.25 : -0.2);
      s.mesh.scale.setScalar(Math.max(0.001, s.show));
    });
    this.group.visible = any;
  }
}
