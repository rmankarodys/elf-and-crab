import * as T from 'three';
import { sculptedFace } from './sculptedFace';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { creatureMaterial, inkMaterial, paintMaterial } from './toon';
import { RUN_DRIFT } from './alive';
import { outlineOf, type ElfLook } from './elfLook';
import type { HeroClass } from '../game/heroes';

/** The heroes' heads: a drawn face that changes expression. The Elf Archer's is sculpted (elfLook.ts) and has a drawing of its own. */
export const moods = ['Confident', 'Focused', 'Determined', 'Surprised', 'Happy', 'Exhausted'] as const;
export type Mood = (typeof moods)[number];
type Row = [number, number, number, number, number?]; // height, half-width, depth, centre Z, centre X
const ink = '#221619';

/** What makes a face someone's. */
export interface Features {
  skin: string;
  /** Under the jaw and the hairline, and the brow line's shade. */
  shade: string;
  brow: string;
  /** Extra thickness of the brows. */
  heavy: number;
  /** How open the eyes are, against the Elf's. */
  eyes: number;
  /** Jaw: a square one is wider at the chin. */
  square: boolean;
  /** Against the Elf's nose. */
  nose: number;
}
export const FACES: Record<Exclude<HeroClass, 'elf' | 'knight' | 'barbarian'>, Features> = {
  mage: { skin: '#f6c9a0', shade: '#d89a70', brow: '#8d90a4', heavy: 12, eyes: 0.72, square: false, nose: 2 },
  beastmaster: { skin: '#f8bd84', shade: '#d9935c', brow: '#2c1712', heavy: 9, eyes: 0.82, square: true, nose: 1.35 },
  gnomewarrior: { skin: '#fbb68c', shade: '#dd8a60', brow: '#a8391a', heavy: 13, eyes: 0.95, square: true, nose: 1.2 },
  gnomemechanic: { skin: '#fbb68c', shade: '#dd8a60', brow: '#efe9e0', heavy: 12, eyes: 1.05, square: true, nose: 1.2 },
};
const radius = 145;
const span = Math.PI * radius;

/** A face drawn on a canvas, redrawn only when it changes. */
function drawnFace(width: number, height: number, draw: (brush: ReturnType<typeof brushFor>, mood: string, blink: number, gaze: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const brush = brushFor(canvas.getContext('2d')!);
  let previous = '';
  function paint(mood: string, blink: number, gaze: number) {
    const key = [mood, blink, gaze].join('/');
    if (key === previous) return;
    previous = key;
    draw(brush, mood, blink, gaze);
    map.needsUpdate = true;
  }
  return { map, paint };
}

function brushFor(c: CanvasRenderingContext2D) {
  const path = (d: string, fill: string, stroke = '', weight = 2) => {
    const p = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = weight;
      c.stroke(p);
    }
    return p;
  };
  const oval = (x: number, y: number, w: number, h: number, col: string) => {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    c.fill();
  };
  return { c, path, oval };
}

// Draw the facial features in the head's unwrapped coordinates. The surface
// curves around the cheeks, so the far eye vanishes naturally in profile.
function expressionMap(who: Features) {
  return drawnFace(1024, 512, ({ c, path, oval }, mood, blink, gaze) => {
    const happy = mood === 'Happy',
      focus = mood === 'Focused',
      strong = mood === 'Determined',
      tired = mood === 'Exhausted',
      surprised = mood === 'Surprised';
    c.setTransform(512 / span, 0, 0, 512 / span, 512, 256);
    c.lineJoin = c.lineCap = 'round';
    c.fillStyle = who.shade;
    c.fillRect(-460, -230, 920, 460);
    // y = 0 at eye level, positive downward.
    c.fillStyle = who.skin;
    c.fillRect(-450, -100, 900, 300);
    path(
      'M-460 -100H460V400H-460Z M-125 -60 L-113 18 L-79 62 L-24 120 L31 124 L95 73 L132 16 L125 -58 L42 -92 L-41 -92 Z',
      who.heavy ? '' : who.shade,
    );
    path('M-145 -95 H145 L112 -59 L33 -72 L0 -55 L-31 -71 L-115 -60Z', who.heavy ? '' : who.shade);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      oval(83, 34, 16, 2.6, '#f9be8e');
      c.save();
      c.translate(0, s === 1 && !strong && !focus && !tired && !surprised ? -6 : 0);
      const brow = surprised
        ? 'M17 -55 Q55 -98 104 -56 Q61 -84 22 -47Z'
        : tired
          ? 'M16 -57 Q49 -35 105 -39 Q53 -23 21 -45Z'
          : strong || focus
            ? 'M10 -21 L73 -56 Q92 -60 108 -46 Q85 -53 76 -47 L17 -10Z'
            : 'M16 -36 Q52 -77 75 -63 L107 -41 Q77 -57 65 -56 Q49 -55 21 -27Z';
      path(brow, who.brow, who.heavy ? who.brow : '', who.heavy);
      c.restore();
      c.save();
      c.translate(0, focus || strong ? 6 : 0);
      c.scale(1, who.eyes * Math.max(0.02, (1 - blink) * (tired ? 0.52 : focus ? 0.63 : strong ? 0.78 : surprised ? 1.17 : 1)));
      const eye =
        focus || strong
          ? 'M14 -11 L91 -33 Q98 27 54 28 Q19 29 14 -11Z'
          : 'M14 0 Q39 -46 94 -15 Q93 29 54 29 Q14 30 14 0Z';
      if (blink < 0.95) {
        const shape = path(eye, '#fffdf6', ink, 2.5);
        c.save();
        c.clip(shape);
        path('M9 -36 H100 V-10 Q55 -32 8 -5Z', '#e1dfdd');
        const px = (surprised ? 54 : 53) + s * gaze;
        oval(px, 2, surprised ? 12 : 15, surprised ? 22 : 30, ink);
        oval(px - s * 5, -12, 4.1, 5, 'white');
        c.restore();
      }
      c.restore();
      if (blink > 0.9) path('M13 3 Q53 24 96 -3 Q60 33 13 3Z', ink);
      else {
        c.save();
        c.translate(0, focus || strong ? 6 : 0);
        c.scale(1, who.eyes * (1 - blink) * (tired ? 0.52 : focus ? 0.63 : strong ? 0.78 : surprised ? 1.17 : 1));
        path(focus || strong ? 'M11 -15 L105 -41 L91 -28 L15 -6Z' : 'M13 2 Q33 -51 102 -18 L94 -9 Q43 -42 13 2Z', ink);
        c.restore();
      }
      c.restore();
    }
    if (happy) {
      path('M-55 56 Q-2 75 57 51 Q9 124 -55 56Z', ink, ink, 3);
      path('M-46 61 Q0 76 49 57 L38 69 Q0 83 -34 70Z', '#fffdf6');
      path('M-10 83 Q3 76 21 80 Q7 88 -10 83Z', '#e57564');
    } else if (surprised) oval(0, 73, 15, 18, ink);
    else if (tired) path('M-32 78 Q-10 57 30 70 Q4 69 -32 78Z', ink, ink);
    else if (strong) path('M-42 73 Q-12 54 37 70 L31 80 Q-5 70 -42 77Z', '#fffdf6', ink, 4);
    else if (focus) path('M-28 72 Q-10 65 32 70 L31 74 Q-7 70 -28 75Z', ink);
    else path('M-50 54 Q-7 79 43 62 Q4 87 -50 54Z M-53 60 Q-54 52 -44 51 L-49 55Z', ink, ink, 1.6);
  });
}

/** The Elf's face: 600 x 400 mm of it, eye level half way down, made in art/elf-new-look/draw-face.mjs for the sculpted head's own surface. */
function elfExpressions() {
  const [INK, SKIN, SHADE, BROW] = ['#24161a', '#ffd6a4', '#f3b985', '#3b2417'];
  const face = drawnFace(1536, 1024, ({ c, path, oval }, mood, blink, gaze) => {
    const k = 1536 / 600; // the sheet is 600 x 400 mm, eye level half way down
    c.setTransform(k, 0, 0, k, 768, 512);
    c.lineJoin = c.lineCap = 'round';
    const focus = mood === 'Focused', strong = mood === 'Determined', wow = mood === 'Surprised', happy = mood === 'Happy', tired = mood === 'Exhausted';
    // (Straight ahead when it matters; `gaze` is the other heroes' measure, whose eyes are wider.)
    const look = focus || strong ? 0 : gaze * 0.4;
    c.fillStyle = SKIN;
    c.fillRect(-300, -200, 600, 400);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      // Planes: the hollow under the cheekbone, the eye socket, the side of the forehead.
      path('M122 34 L84 62 L66 104 L92 92 L130 50Z', SHADE);
      path('M13 -20 Q20 -36 40 -40 L30 -24 L18 -4Z', SHADE);
      const open = Math.max(0.03, (1 - blink) * (focus ? 0.74 : strong ? 0.84 : wow ? 1.2 : tired ? 0.56 : happy ? 0.9 : 1));
      c.save();
      c.translate(0, 4);
      c.scale(1, open);
      if (blink < 0.9) {
        const eye = path('M21 6 Q30 -20 54 -24 Q74 -25 85 -13 Q84 8 70 16 Q52 22 36 17 Q25 13 21 6Z', '#fffdf6');
        c.save();
        c.clip(eye);
        const x = 53 + s * look;
        oval(x, -3, 15.5, 20.5, '#1d3f2c');
        oval(x, -2, 13.2, 18.2, '#3f8f58');
        oval(x, 7, 9.5, 8.5, '#7cc276');
        oval(x, -3, wow ? 5.6 : 7.6, wow ? 8.5 : 11.5, INK);
        oval(x - s * 5.2, -11, 4.3, 5.2, '#ffffff');
        oval(x + s * 5, 6, 2, 2.4, '#ffffff');
        path('M16 -30 H92 V-12 Q60 -22 20 4Z', 'rgba(70,45,60,.22)'); // the lid's shadow
        c.restore();
        path('M36 18.5 Q53 23.5 70 17.5', '', '#b9774f', 1.6);
      }
      c.restore();
      c.save();
      c.translate(0, 4);
      if (blink >= 0.9) path('M20 8 Q52 20 88 2 Q56 29 20 8Z', INK);
      else {
        c.scale(1, open);
        path('M19 7 L30 -19 Q42 -27 58 -27 Q76 -26 89 -14 L85 -7 Q72 -19 56 -19.5 Q36 -18 23 5Z', INK); // the upper lid, winged
      }
      c.restore();
      // Brows: strong and straight, thick inside, tapering past the arch.
      c.save();
      c.translate(0, focus ? 8 : strong ? 6 : wow ? -13 : happy ? -7 : tired ? 2 : s === 1 ? -5 : 0);
      path(wow || happy ? 'M17 -36 L22 -50 Q56 -72 103 -40 Q66 -58 23 -34Z' : tired ? 'M15 -45 L23 -57 L72 -48 L104 -29 L70 -37 L20 -42Z' : focus || strong ? 'M11 -24 L19 -40 L76 -57 L103 -42 L75 -43 L20 -21Z' : 'M13 -30 L20 -46 L72 -62 L103 -42 L73 -48 L20 -28Z', BROW, BROW, 2);
      c.restore();
      if (tired) path('M30 31 Q50 38 70 29', '', '#d99a6c', 2.6); // bags under the eyes
      if (happy) path('M34 27 Q54 21 76 25', '', '#d99a6c', 2.4); // cheeks pushed up
      if (strong) path('M5 -24 L8 -38', '', '#c98a5c', 2.4); // a frown between the brows
      c.restore();
    }
    // Nose: one shaded side and the line under the tip (its shape is modelled).
    path('M4 -14 L15 34 L11 46 L2 49 L5 30Z', SHADE);
    path('M-9 47 Q-3 52 3 50.5 L12 45', '', INK, 2.6);
    // Mouth: a crooked half smile, with the lower lip's shadow.
    if (focus) path('M-27 86 Q0 81 28 84 Q2 87.5 -27 86Z', INK, INK, 2);
    else if (strong) {
      path('M-32 80 Q0 73 33 79 L28 93 Q0 89 -28 93Z', '#fffdf6', INK, 3); // teeth set
      path('M-28 86.5 Q0 81.5 29 86.5', '', '#b9aeb0', 1.5);
    } else if (wow) {
      path('M-13 86 Q-12 73 1 73 Q14 73 14 87 Q13 102 0 102 Q-13 101 -13 86Z', '#5a1f24', INK, 2.6);
      path('M-8 97 Q0 90 9 97 Q0 103 -8 97Z', '#d9706a');
    } else if (happy) {
      const open = path('M-38 75 Q0 84 40 73 Q30 106 1 106 Q-28 106 -38 75Z', '#5a1f24', INK, 3);
      c.save();
      c.clip(open);
      path('M-40 70 H42 V84 Q0 92 -36 85Z', '#fffdf6');
      oval(2, 107, 17, 9, '#d9706a');
      c.restore();
    } else if (tired) {
      path('M-24 91 Q0 80 26 89 Q2 86 -24 91Z', INK, INK, 2);
    } else {
      path('M-31 80 Q0 95 37 74 Q8 101 -31 80Z', INK, INK, 1.8);
      path('M36 70.5 L41 77', '', INK, 2.4);
    }
    if (!happy && !wow) path('M-13 103 Q2 107 16 101', '', SHADE, 3.4);
  });
  face.map.flipY = false; // (as glTF's surfaces are laid out)
  return face;
}

/** Builds hero `hero`'s face on the head joint. Returns how to change the expression. */
export function buildPortrait(joint: T.Object3D, hero: Exclude<HeroClass, 'elf'>): Portrait {
  if (hero === 'knight' || hero === 'barbarian') return sculptedFace(joint, hero);
  const who = FACES[hero];
  const root = new T.Group();
  root.name = 'Portrait';
  root.scale.setScalar(0.001);
  joint.add(root);
  const face = expressionMap(who);
  const outline = inkMaterial();

  // Loft closed elliptical sections. A second, expanded shell draws the silhouette.
  function loft(name: string, rows: Row[], color: string, weight = 3, n = 12, texture?: T.Texture) {
    const positions: number[] = [],
      uv: number[] = [],
      tri: number[] = [],
      colors: number[] = [];
    for (const [i, [y, w, d, z, x = 0]] of rows.entries()) {
      for (let j = 0; j <= n; j++) {
        const angle = (j / n - 0.5) * 2 * Math.PI;
        const a = Math.sin(angle),
          b = Math.cos(angle);
        positions.push(x + w * a, y, z + d * b);
        uv.push(j / n, 0.5 + (y - 150) / span);
        const shade = texture ? 1 : b < -0.25 ? 0.82 : a < -0.55 ? 0.9 : b > 0.72 && i > rows.length * 0.55 ? 1.08 : 1;
        const col = new T.Color(color).multiplyScalar(shade);
        colors.push(col.r, col.g, col.b);
        if (i && j) {
          const k = i * (n + 1) + j;
          tri.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
        }
      }
    }
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geom.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geom.setIndex(tri);
    geom.computeVertexNormals();
    const mesh = new T.Mesh(
      geom,
      paintMaterial(texture),
    );
    mesh.name = name;
    mesh.castShadow = true;
    root.add(mesh);
    if (weight) {
      const hull = geom.clone(),
        pos = hull.getAttribute('position'),
        norm = geom.getAttribute('normal');
      for (let k = 0; k < pos.count; k++) {
        const delta = new T.Vector3().fromBufferAttribute(norm, k);
        if (k % (n + 1) === 0 || k % (n + 1) === n) delta.set(0, 0, -1);
        pos.setXYZ(k, pos.getX(k) + weight * delta.x, pos.getY(k) + weight * delta.y, pos.getZ(k) + weight * delta.z);
      }
      const edge = new T.Mesh(hull, outline);
      edge.userData.outline = true;
      mesh.add(edge);
    }
    return mesh;
  }
  loft(
    'Jaw and cheeks',
    [
      [11, 2, 2, 83],
      [19, who.square ? 92 : 47, who.square ? 74 : 46, who.square ? 46 : 61],
      [49, who.square ? 125 : 98, who.square ? 106 : 91, who.square ? 26 : 30],
      [105, who.square ? 137 : 132, 124, 12],
      [164, 137, 133, 8],
      [221, 135, 133, 6],
      [275, 101, 103, 3],
      [294, 4, 4, 3],
    ],
    '#ffffff',
    4,
    48,
    face.map,
  );
  loft(
    'Nose',
    [
      [110, 1, 1, 135],
      [116, 12 * who.nose, 11 * who.nose, 141],
      [122, 6 * who.nose, 12 * who.nose, 144],
      [150, 1, 1, 140],
    ],
    who.skin,
    1.2,
    6,
  );

  // The parts all follow the head joint. Batch the static colours and ink
  // separately while leaving the expression surface independently updatable.
  const fill: T.BufferGeometry[] = [],
    edges: T.BufferGeometry[] = [];
  for (const part of [...root.children] as T.Mesh<T.BufferGeometry, T.MeshToonMaterial>[]) {
    if (part.material.map) {
      // The drawn face is lit as one plane: light bands across it would cut through the features.
      const n = part.geometry.getAttribute('normal');
      for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.5, 0.866);
      continue;
    }
    fill.push(part.geometry);
    for (const edge of part.children) edges.push((edge as T.Mesh).geometry);
    root.remove(part);
    part.material.dispose();
  }
  const nose = new T.Mesh(mergeGeometries(fill), paintMaterial());
  nose.name = 'Head';
  nose.castShadow = true;
  const strokes = new T.Mesh(mergeGeometries(edges), outline);
  strokes.userData.outline = true;
  root.add(nose, strokes);
  face.paint('Confident', 0, 12);
  return face.paint;
}

/** Draws the face; `sway` moves the Elf's loose hair (Alive.drift), `run` 0..1: how much of his run is playing. */
export type Portrait = ReturnType<typeof drawnFace>['paint'] & { sway?: (drift: T.Vector3, run: number) => void };

/** Where the ponytail is tied, from the head joint (m). Its joint is turned by the run clip only: elsewhere it rests at zero. */
export const TIE = [0, 0.11, -0.17] as const;
/** How far (mm) loose hair swings at its ends: the locks by the face, and the ponytail. */
const SWING = { locks: 105, tail: 420 };

/** The Elf's sculpted head on its joint: face, ears, circlet, locks, and the ponytail on a joint of its own. */
export function buildElfHead(joint: T.Object3D, { pieces }: ElfLook): Portrait {
  const [fill, ink] = [creatureMaterial(), inkMaterial()];
  const face = elfExpressions();
  const root = new T.Group();
  root.name = 'Portrait';
  root.scale.setScalar(0.001);
  joint.add(root);
  const tie = new T.Group();
  tie.name = 'ponytail';
  tie.position.set(...TIE);
  joint.add(tie);

  const add = (to: T.Object3D, name: string, paint: T.BufferGeometry, line: T.BufferGeometry, material: T.Material) => {
    const mesh = new T.Mesh(paint, material);
    mesh.name = name;
    mesh.castShadow = true;
    const edge = new T.Mesh(line, ink);
    edge.userData.outline = true;
    mesh.add(edge);
    to.add(mesh);
    return [mesh, edge];
  };
  const skin = paintMaterial(face.map);
  skin.vertexColors = false; // (the drawing has all its colours)
  add(root, 'Face', pieces.face.paint, outlineOf(pieces.face, 4), skin);
  add(root, 'Head', pieces.head.paint, outlineOf(pieces.head, 3), fill);
  const locks = add(root, 'Hair locks', pieces.locks.paint.clone(), outlineOf(pieces.locks, 3.5), fill);
  const tail = add(tie, 'Ponytail', pieces.tail.paint.clone(), outlineOf(pieces.tail, 4), fill);
  for (const o of tail) if (!o.userData.outline) o.scale.setScalar(0.001);

  // Loose toward the tips: the roots stay where they grow.
  const hang = (meshes: T.Mesh[], top: number, length: number, size: number) =>
    meshes.map((mesh) => {
      mesh.frustumCulled = false; // it moves
      const p = mesh.geometry.getAttribute('position');
      const loose = Array.from({ length: p.count }, (_, i) => ({ i, k: T.MathUtils.clamp((top - p.getY(i)) / length, 0, 1) ** 2 * size, x: p.getX(i), y: p.getY(i), z: p.getZ(i) })).filter((v) => v.k);
      return (dx: number, dy: number, dz: number) => {
        for (const { i, k, x, y, z } of loose) p.setXYZ(i, x + dx * k, y + dy * k, z + dz * k);
        p.needsUpdate = true;
      };
    });
  const [front, back] = [hang(locks, 180, 400, SWING.locks), hang(tail, 0, 880, SWING.tail)];
  face.paint('Confident', 0, 12);
  return Object.assign(face.paint, {
    sway(d: T.Vector3, run: number) {
      for (const move of front) move(d.x, d.y * 0.3, Math.max(-0.75, d.z));
      // (The run's clip lifts the ponytail by itself: only what comes on top of that.)
      const z = d.z + RUN_DRIFT * run;
      for (const move of back) move(d.x, Math.min(1, Math.hypot(d.x, z)) ** 2 * 0.75, z);
    },
  });
}

/** Takes the silver circlet and its cords off the Elf's own head piece, and its outline with it. */
export function plainElf(head: T.Object3D): void {
  head.traverse((m) => {
    if (!(m instanceof T.Mesh) || m.name !== 'Head' || m.userData.plain) return;
    m.userData.plain = true;
    const g = (m.geometry as T.BufferGeometry).clone(), c = g.getAttribute('color'), p = g.getAttribute('position'), col = new T.Color(), gone: T.Vector3[] = [];
    const silver = (i: number) => { const h = col.setRGB(c.getX(i), c.getY(i), c.getZ(i)).getHex(); return ((h & 255) > 0xb0 && (h & 255) >= h >> 16) || h >> 16 < 0x30; }; // (and the two dark cords along it)
    for (let i = 0; i < p.count; i++) if (silver(i)) gone.push(new T.Vector3().fromBufferAttribute(p, i));
    const keep = (geo: T.BufferGeometry, off: (i: number) => boolean) => { const ix = geo.index ? [...geo.index.array] : [...Array(geo.getAttribute('position').count).keys()], out: number[] = []; for (let i = 0; i < ix.length; i += 3) if (![0, 1, 2].every((k) => off(ix[i + k]))) out.push(ix[i], ix[i + 1], ix[i + 2]); geo.setIndex(out); };
    keep(g, silver); m.geometry = g;
    for (const e of m.children) if (e instanceof T.Mesh && e.userData.outline) { const h = (e.geometry as T.BufferGeometry).clone(), q = h.getAttribute('position'), v = new T.Vector3(); keep(h, (i) => { v.fromBufferAttribute(q, i); return gone.some((o) => o.distanceTo(v) < 3.3); }); e.geometry = h; }
  });
}
