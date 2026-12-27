/**
 * The Elf's sculpted pieces and his run, from the Blender package (art/elf-new-look) into one file the game loads
 * beside his skeleton:
 *
 *   node scripts/models/prepare-elf-look.mjs   → public/models/heroes/elf-look.glb
 *
 * Only what the game doesn't cut in code itself (src/player/archer.ts) goes in. Shapes stay in millimetres in their
 * joint's rest space, before ELF_BUILD, like everything cut there. The hands are split into palm and fingers, which
 * gloves colour apart.
 */
import { Document, NodeIO } from '@gltf-transform/core';
import fs from 'node:fs';

const FROM = 'art/elf-new-look';
const OUT = 'public/models/heroes/elf-look.glb';
const source = await new NodeIO().read(`${FROM}/elf-look.glb`);
// (RunShoot isn't used: the game plays its own shot over the legs of Run, and holds the chest steady: Alive.steady.)
const clips = JSON.parse(fs.readFileSync(`${FROM}/run-clips.json`, 'utf8')).filter((c) => c.name === 'Run');

const out = new Document();
const buffer = out.createBuffer();
const scene = out.createScene();
const accessor = (type, array) => out.createAccessor().setType(type).setArray(array).setBuffer(buffer);

/** The mesh called `name` under the joint `joint` (however deep). */
function find(joint, name) {
  const hits = source.getRoot().listNodes().filter((n) => n.getMesh() && n.getName().replace(/\.\d+$/, '') === name && above(n).includes(joint));
  if (hits.length !== 1) throw Error(`${hits.length} meshes "${name}" on ${joint}`);
  return hits[0].getMesh().listPrimitives()[0];
}
function above(node) {
  const names = [];
  for (let n = node.getParentNode(); n; n = n.getParentNode()) names.push(n.getName());
  return names.slice(0, 2); // (the head's parts hang on a group of their own)
}

/** Writes a piece, or only its triangles that pass `keep` (by their first vertex). */
function put(name, prim, keep = () => true) {
  const index = prim.getIndices().getArray();
  const used = new Map();
  const tri = [];
  for (let i = 0; i < index.length; i += 3) {
    if (!keep(index[i])) continue;
    for (const v of index.slice(i, i + 3)) {
      if (!used.has(v)) used.set(v, used.size);
      tri.push(used.get(v));
    }
  }
  const p = out.createPrimitive().setIndices(accessor('SCALAR', new Uint16Array(tri)));
  for (const [semantic, type, size] of [['POSITION', 'VEC3', 3], ['NORMAL', 'VEC3', 3], ['COLOR_0', 'VEC3', 3], ['TEXCOORD_0', 'VEC2', 2]]) {
    const from = prim.getAttribute(semantic);
    if (!from || (semantic === 'TEXCOORD_0' && name !== 'face')) continue;
    const a = new Float32Array(used.size * size);
    for (const [v, i] of used) a.set(from.getElement(v, []).slice(0, size), i * size);
    p.setAttribute(semantic, accessor(type, a));
  }
  scene.addChild(out.createNode(name).setMesh(out.createMesh(name).addPrimitive(p)));
  console.log(name.padEnd(10), String(tri.length / 3).padStart(5), 'triangles');
}

/** Which of a mesh's separate pieces each vertex belongs to, and how high each piece reaches. */
function pieces(prim) {
  const position = prim.getAttribute('POSITION');
  const index = prim.getIndices().getArray();
  const parent = [];
  const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  const seen = new Map();
  for (let i = 0; i < position.getCount(); i++) {
    const key = position.getElement(i, []).map((v) => Math.round(v * 10)).join();
    if (!seen.has(key)) seen.set(key, i);
    parent[i] = seen.get(key);
  }
  for (let i = 0; i < index.length; i += 3) for (const k of [1, 2]) parent[root(index[i])] = root(index[i + k]);
  const count = new Map();
  for (let i = 0; i < position.getCount(); i++) count.set(root(i), (count.get(root(i)) ?? 0) + 1);
  return { of: root, count };
}

put('face', find('head', 'Jaw and cheeks'));
put('head', find('head', 'Head'));
put('locks', find('head', 'Hair locks'));
put('tail', find('ponytail', 'Ponytail'));
put('strap', find('chest', 'Chest strap'));
for (const side of ['R', 'L']) {
  put(`bracer${side}`, find(`el${side}`, 'Leather bracer'));
  const hand = find(`wr${side}`, 'Hand');
  const { of, count } = pieces(hand);
  // The palm (and the stump the forearm meets) has fewer corners than any finger.
  const palm = (v) => count.get(of(v)) < 120;
  put(`palm${side}`, hand, palm);
  put(`fingers${side}`, hand, (v) => !palm(v));
}

const joints = new Map();
for (const clip of clips) {
  const animation = out.createAnimation(clip.name);
  for (const { name, times, values } of clip.tracks) {
    const [joint, property] = name.split('.');
    if (!joints.has(joint)) {
      joints.set(joint, out.createNode(joint));
      scene.addChild(joints.get(joint));
    }
    const sampler = out.createAnimationSampler().setInput(accessor('SCALAR', new Float32Array(times))).setOutput(accessor(property === 'position' ? 'VEC3' : 'VEC4', new Float32Array(values)));
    animation.addSampler(sampler).addChannel(out.createAnimationChannel().setTargetNode(joints.get(joint)).setTargetPath(property === 'position' ? 'translation' : 'rotation').setSampler(sampler));
  }
  console.log(clip.name.padEnd(10), clip.duration, 's,', clip.tracks.length, 'tracks');
}
await new NodeIO().write(OUT, out);
console.log(OUT, (fs.statSync(OUT).size / 1024).toFixed(0), 'KB');
