import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * The Elf's pieces made in Blender (public/models/heroes/elf-look.glb, written by scripts/models/prepare-elf-look.mjs):
 * his head, hair, hands, chest strap and bracers, and his run. Shapes are in millimetres in their joint's rest space,
 * like the clothes cut in archer.ts, so they take his build (`elfin`) the same way.
 */
export const PIECES = ['face', 'head', 'locks', 'tail', 'strap', 'bracerR', 'bracerL', 'palmR', 'palmL', 'fingersR', 'fingersL'] as const;
export type PieceName = (typeof PIECES)[number];

export interface Piece {
  paint: T.BufferGeometry;
  /** The same surface in one skin with smooth normals, to draw the outline round. */
  hull: T.BufferGeometry;
}
export interface ElfLook {
  pieces: Record<PieceName, Piece>;
  /** His run (its hips' height is final: no `shortLegs`). */
  run: T.AnimationClip;
}

/** The outline round a piece: its surface moved out by `line` mm. */
export function outlineOf(piece: Piece, line: number): T.BufferGeometry {
  const g = piece.hull.clone();
  const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + line * n.getX(i), p.getY(i) + line * n.getY(i), p.getZ(i) + line * n.getZ(i));
  return g;
}

/** Plain numbers from what may be packed (the build compresses models), placed as its node says. */
function unpack(mesh: T.Mesh): Piece {
  const from = mesh.geometry;
  const paint = new T.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2]] as const) {
    const a = from.getAttribute(name);
    if (!a) continue;
    const values = new Float32Array(a.count * size);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) values[i * size + k] = a.getComponent(i, k);
    paint.setAttribute(name, new T.BufferAttribute(values, size));
  }
  paint.setIndex([...from.index!.array]);
  mesh.updateWorldMatrix(true, false);
  paint.applyMatrix4(mesh.matrixWorld);
  const skin = new T.BufferGeometry();
  skin.setAttribute('position', paint.getAttribute('position'));
  skin.setIndex(paint.index);
  const hull = mergeVertices(skin, 1e-2);
  hull.computeVertexNormals();
  return { paint, hull };
}

const loaded = new Map<string, Promise<ElfLook>>();

export function loadElfLook(url: string): Promise<ElfLook> {
  let look = loaded.get(url);
  if (!look) {
    look = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url).then((gltf) => {
      const pieces = {} as ElfLook['pieces'];
      for (const name of PIECES) pieces[name] = unpack(gltf.scene.getObjectByName(name) as T.Mesh);
      return { pieces, run: gltf.animations.find((c) => c.name === 'Run')! };
    });
    loaded.set(url, look);
    look.catch(() => loaded.delete(url)); // (try again next time)
  }
  return look;
}
