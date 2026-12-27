import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { creatureMaterial, inkMaterial, paintMaterial } from '../../player/toon';
import type { HeroClass } from '../../game/heroes';

/** The heroes' heads: a drawn face that changes expression, and the Elf Archer's sculpted hair, ears and circlet. */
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
export const FACES: Record<HeroClass, Features> = {
  elf: { skin: '#ffdaa9', shade: '#efae7d', brow: ink, heavy: 0, eyes: 1, square: false, nose: 1 },
  knight: { skin: '#ffd2a2', shade: '#e8a474', brow: '#8a5a1e', heavy: 9, eyes: 0.66, square: true, nose: 1.6 },
  mage: { skin: '#f6c9a0', shade: '#d89a70', brow: '#8d90a4', heavy: 12, eyes: 0.72, square: false, nose: 2 },
  barbarian: { skin: '#f7c398', shade: '#d99566', brow: '#8a3012', heavy: 11, eyes: 0.68, square: true, nose: 2 },
  beastmaster: { skin: '#f8bd84', shade: '#d9935c', brow: '#2c1712', heavy: 9, eyes: 0.82, square: true, nose: 1.35 },
  gnomewarrior: { skin: '#fbb68c', shade: '#dd8a60', brow: '#a8391a', heavy: 13, eyes: 0.95, square: true, nose: 1.2 },
  gnomemechanic: { skin: '#fbb68c', shade: '#dd8a60', brow: '#efe9e0', heavy: 12, eyes: 1.05, square: true, nose: 1.2 },
};
const radius = 145;
const span = Math.PI * radius;

// Draw the facial features in the head's unwrapped coordinates. The surface
// curves around the cheeks, so the far eye vanishes naturally in profile.
function expressionMap(who: Features) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const c = canvas.getContext('2d')!;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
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
  let previous = '';
  function paint(mood: string, blink: number, gaze: number) {
    const key = [mood, blink, gaze].join('/');
    if (key === previous) return;
    previous = key;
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
    map.needsUpdate = true;
  }
  return { map, paint };
}

/** Builds hero `hero`'s face on the head joint (and all of the Elf's head). Returns how to change the expression. */
export function buildPortrait(joint: T.Object3D, hero: HeroClass = 'elf') {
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
    hero === 'elf' ? '#ffd199' : who.skin,
    1.2,
    6,
  );
  if (hero === 'elf') elfHead(loft);

  // The parts all follow the head joint. Batch the static colours and ink
  // separately while leaving the expression surface independently updatable.
  const fill: T.BufferGeometry[] = [],
    edges: T.BufferGeometry[] = [];
  // How loose each vertex of the hair is: down the ponytail and the locks.
  const loose: { all: number[]; edge: number[] } = { all: [], edge: [] };
  const slack = (name: string, g: T.BufferGeometry, into: number[]) => {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) into.push(name.startsWith('Ponytail') ? T.MathUtils.clamp((150 - p.getY(i)) / 470, 0, 1) : /lock|bead/.test(name) ? -T.MathUtils.clamp((180 - p.getY(i)) / 400, 0, 1) : 0);
  };
  for (const part of [...root.children] as T.Mesh<T.BufferGeometry, T.MeshToonMaterial>[]) {
    if (part.material.map) {
      // The drawn face is lit as one plane: light bands across it would cut through the features.
      const n = part.geometry.getAttribute('normal');
      for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0.5, 0.866);
      continue;
    }
    fill.push(part.geometry);
    slack(part.name, part.geometry, loose.all);
    for (const edge of part.children) {
      edges.push((edge as T.Mesh).geometry);
      slack(part.name, (edge as T.Mesh).geometry, loose.edge);
    }
    root.remove(part);
    part.material.dispose();
  }
  const hair = new T.Mesh(mergeGeometries(fill), hero === 'elf' ? creatureMaterial() : paintMaterial());
  hair.name = 'Head';
  hair.castShadow = true;
  const strokes = new T.Mesh(mergeGeometries(edges), outline);
  strokes.userData.outline = true;
  root.add(hair, strokes);
  face.paint('Confident', 0, 12);
  return Object.assign(face.paint, hero === 'elf' ? { sway: hangHair([[hair, loose.all], [strokes, loose.edge]]) } : {}) as Portrait;
}

/** Draws the face; `sway` moves loose hair (Alive.drift). */
export type Portrait = ReturnType<typeof expressionMap>['paint'] & { sway?: (drift: T.Vector3) => void };

/** Lets hair hang: positive slack (the ponytail) swings freely, negative (the locks by the face) a little. */
function hangHair(parts: [T.Mesh, number[]][]): (drift: T.Vector3) => void {
  const hung = parts.map(([mesh, slack]) => {
    const p = mesh.geometry.getAttribute('position');
    mesh.frustumCulled = false;
    return { p, moving: slack.flatMap((k, i) => (k ? [{ i, k: k * Math.abs(k), x: p.getX(i), y: p.getY(i), z: p.getZ(i) }] : [])) };
  });
  return (d) => {
    for (const { p, moving } of hung) {
      for (const { i, k, x, y, z } of moving) {
        const swing = k > 0 ? k * 340 : -k * 105;
        p.setXYZ(i, x + d.x * swing, y + d.y * swing * (k > 0 ? 0.75 : 0.3), z + (k > 0 ? d.z : Math.max(-0.75, d.z)) * swing);
      }
      p.needsUpdate = true;
    }
  };
}

type Loft = (name: string, rows: Row[], color: string, weight?: number, n?: number) => unknown;

/** His swept hair and ponytail, long ears and circlet. */
function elfHead(loft: Loft): void {
  const gold = '#ffdb53',
    light = '#ffe87b';
  loft(
    'Swept crown',
    [
      [184, 111, 106, -27],
      [231, 155, 158, -5],
      [280, 161, 161, -8],
      [321, 86, 99, -10, -14],
      [343, 1, 1, -21, -35],
    ],
    gold,
    4,
    12,
  );
  loft(
    'Hair at nape',
    [
      [18, 49, 46, -74],
      [47, 113, 86, -72],
      [179, 153, 128, -47],
      [234, 159, 139, -22],
      [260, 139, 128, -19],
      [288, 92, 84, -27],
    ],
    gold,
    4,
  );
  loft(
    'Ponytail',
    [
      [-339, 1, 1, -228, -105],
      [-243, 61, 45, -250, -65],
      [-110, 89, 52, -208, -39],
      [12, 81, 66, -221, -20],
      [83, 84, 76, -202, -9],
      [157, 69, 68, -179],
      [185, 5, 5, -161],
    ],
    gold,
    4,
    8,
  );
  for (const [y, w, d, z, x] of [[92, 88, 82, -200, -8], [-150, 88, 56, -222, -45]])
    loft(
      'Ponytail tie',
      [
        [y - 15, 1, 1, z, x],
        [y - 13, w, d, z, x],
        [y + 13, w, d, z, x],
        [y + 15, 1, 1, z, x],
      ],
      '#e8b83e',
      3,
      9,
    );
  for (const s of [-1, 1]) {
    const side = (rows: Row[]): Row[] => rows.map(([y, w, d, z, x = 0]) => [y, w, d, z, s * x]);
    loft(
      'Ear',
      side([
        [85, 1, 1, 6, 126],
        [110, 31, 22, 7, 140],
        [151, 49, 18, 3, 170],
        [192, 1, 1, -19, 248],
      ]),
      '#ffcf95',
      4,
      8,
    );
    loft(
      'Ear cuff',
      side([
        [150, 1, 1, 0, 196],
        [153, 32, 15, 0, 199],
        [166, 25, 13, -4, 212],
        [169, 1, 1, -4, 214],
      ]),
      '#e8b83e',
      2.5,
      8,
    );
    // Gold beads where the locks are tied.
    loft(
      'Lock bead',
      side([
        [-172, 1, 1, 181, 124],
        [-168, 27, 20, 181, 122],
        [-146, 29, 21, 181, 112],
        [-142, 1, 1, 181, 110],
      ]),
      '#e8b83e',
      2.5,
      7,
    );
    loft(
      'Inner ear',
      side([
        [114, 2, 2, 31, 148],
        [143, 27, 5, 26, 168],
        [170, 1, 1, 9, 211],
      ]),
      '#d98955',
      1.5,
      6,
    );
    loft(
      'Temple',
      side([
        [51, 7, 9, 39, 134],
        [131, 19, 31, 49, 139],
        [224, 32, 64, 49, 124],
        [273, 18, 29, 54, 113],
      ]),
      gold,
      3,
      7,
    );
    loft(
      'Side lock',
      side([
        [-250, 1, 1, 186, 92],
        [-176, 25, 14, 180, 128],
        [-100, 31, 17, 182, 92],
        [-10, 36, 21, 164, 150],
        [74, 31, 23, 116, 118],
        [146, 28, 20, 98, 141],
        [216, 28, 25, 95, 124],
        [255, 20, 17, 88, 113],
      ]),
      light,
      3.5,
      7,
    );
    loft(
      'Outer lock',
      side([
        [-130, 1, 1, 98, 176],
        [-70, 22, 14, 96, 148],
        [10, 30, 22, 72, 176],
        [96, 28, 30, 44, 146],
        [190, 24, 34, 40, 146],
      ]),
      gold,
      3.5,
      7,
    );
    loft(
      'Parted fringe',
      side([
        [195, 1, 1, 99, 126],
        [233, 28, 21, 114, 107],
        [274, 32, 24, 128, 77],
        [295, 17, 15, 116, 57],
        [303, 2, 2, 105, 42],
      ]),
      light,
      3,
      7,
    );
  }
  loft(
    'Circlet',
    [
      [220, 144, 149, 3],
      [224, 149, 153, 3],
      [248, 148, 153, 3],
      [251, 144, 149, 3],
    ],
    '#e6c293',
    2.7,
    32,
  );
  loft(
    'Silver star',
    [
      [206, 1, 1, 156],
      [236, 17, 11, 160],
      [267, 1, 1, 155],
    ],
    '#d8e4e9',
    3,
    4,
  );
  // Fine edges on the overlapping hair and jewellery need to read from the front too.
  for (const y of [220, 250])
    loft(
      'Band trim',
      [
        [y - 1.6, 150, 154, 3],
        [y + 1.6, 150, 154, 3],
      ],
      ink,
      0,
      32,
    );
}
