import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as T from 'three';
import { PIECES, outlineOf } from './elfLook';

interface Gltf {
  nodes: { name: string; mesh?: number }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  accessors: { count: number }[];
  animations: { name: string; channels: { target: { node: number; path: string } }[] }[];
}
const read = (file: string): Gltf => {
  const b = readFileSync(`public/models/heroes/${file}`);
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as Gltf;
};
const look = read('elf-look.glb');

describe("the Elf's sculpted look", () => {
  it('has every piece, coloured, the face laid out for its drawing, and stays light', () => {
    let triangles = 0;
    for (const name of PIECES) {
      const node = look.nodes.find((n) => n.name === name);
      expect(node?.mesh, name).toBeDefined();
      const [p] = look.meshes[node!.mesh!].primitives;
      expect(p.attributes).toHaveProperty('COLOR_0');
      expect('TEXCOORD_0' in p.attributes).toBe(name === 'face');
      triangles += look.accessors[p.indices].count / 3;
    }
    expect(triangles).toBeLessThan(13000);
  });

  it('runs on the joints of his skeleton, and one of its own: the ponytail', () => {
    const joints = new Set(read('elf.glb').nodes.map((n) => n.name));
    const run = look.animations.find((a) => a.name === 'Run')!;
    const moved = run.channels.map((c) => look.nodes[c.target.node].name);
    expect(moved.filter((n) => !joints.has(n))).toEqual(['ponytail']);
    expect(moved).toEqual(expect.arrayContaining(['pelvis', 'hipR', 'kneeL', 'ankleR', 'cape']));
  });

  it('draws the outline round a piece at an even distance', () => {
    const ball = new T.SphereGeometry(50, 16, 12);
    const p = outlineOf({ paint: ball, hull: ball }, 3).getAttribute('position');
    for (let i = 0; i < p.count; i++) expect(new T.Vector3().fromBufferAttribute(p, i).length()).toBeCloseTo(53, 3);
  });
});
