import * as THREE from 'three';

/** A part in one colour; `tint`: how far it takes the colour of its copy instead. */
export const painted = (geo: THREE.BufferGeometry, color: number, tint = 0): THREE.BufferGeometry => {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const n = g.getAttribute('position').count;
  const c = new THREE.Color(color);
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n }, () => c.toArray()).flat(), 3));
  g.setAttribute('aTint', new THREE.Float32BufferAttribute(Array<number>(n).fill(tint), 1));
  return g;
};

export interface Copy {
  x: number;
  y?: number;
  z: number;
  size: number;
  turn: number;
  color: THREE.Color;
}

/** Many copies of one shape, in squares of 24 m that are only drawn when near. */
export function scatter(geo: THREE.BufferGeometry, mat: THREE.Material, copies: Copy[]): THREE.InstancedMesh[] {
  const squares = new Map<string, Copy[]>();
  for (const c of copies) {
    const k = `${Math.floor(c.x / 24)}:${Math.floor(c.z / 24)}`;
    const list = squares.get(k);
    if (list) list.push(c);
    else squares.set(k, [c]);
  }
  const [m, q, up, v, s] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Vector3()];
  return [...squares.values()].map((list) => {
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((c, i) => {
      mesh.setMatrixAt(i, m.compose(v.set(c.x, c.y ?? 0, c.z), q.setFromAxisAngle(up, c.turn), s.setScalar(c.size)));
      mesh.setColorAt(i, c.color);
    });
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    const { center } = mesh.boundingSphere!;
    mesh.userData.centre = { x: center.x, z: center.z };
    return mesh;
  });
}
