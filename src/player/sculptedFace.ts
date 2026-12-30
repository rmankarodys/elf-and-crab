/**
 * Sculpted faces for the Knight and the Barbarian, made the way the Elf's was (art/elf-new-look): a modelled brow, nose,
 * cheekbones and chin, and a drawing of its own that changes with the mood. Millimetres on the head joint, eyes at y = 150.
 */
import * as T from 'three';
import { paintMaterial, inkMaterial } from './toon';

type Row = readonly [y: number, half: number, front: number, back: number];
interface Who {
  rows: readonly Row[]; nose: [long: number, wide: number, tip: number, hook: number]; brow: number; cheek: number; hollow: number; chin: number;
  skin: string; shade: string; line: string; hair: string; iris: [string, string, string]; eye: number; heavy: number;
  /** War paint on his cheeks, and a scar through a brow. */
  paint?: string;
}
const KNIGHT: Who = {
  rows: [[-16, 44, 126, 60], [-9, 66, 134, 20], [6, 86, 137, -20], [24, 100, 136, -55], [46, 110, 134, -84], [74, 117, 133, -104], [104, 121, 133, -114], [134, 123, 134, -120], [165, 124, 136, -122], [200, 124, 139, -124], [235, 121, 136, -124], [268, 98, 108, -102], [292, 42, 48, -48]],
  nose: [30, 14, 110, 0], brow: 11, cheek: 7, hollow: 4, chin: 11,
  skin: '#ffd0a0', shade: '#efae7c', line: '#c98a5c', hair: '#8f5a1c', iris: ['#17345e', '#3576c4', '#82b9ee'], eye: 0.86, heavy: 4,
};
const BARBARIAN: Who = {
  rows: [[-16, 50, 128, 60], [-9, 74, 136, 20], [6, 94, 139, -20], [24, 107, 138, -55], [46, 115, 135, -84], [74, 120, 133, -104], [104, 123, 133, -114], [134, 124, 134, -120], [165, 125, 137, -122], [200, 124, 139, -124], [235, 121, 135, -124], [268, 98, 108, -102], [292, 42, 48, -48]],
  nose: [33, 20, 112, 6], brow: 17, cheek: 10, hollow: 5, chin: 9,
  skin: '#f3b88a', shade: '#d98f62', line: '#b06a42', hair: '#8f3513', iris: ['#1d4a3a', '#3d9a6c', '#93dcae'], eye: 0.8, heavy: 9, paint: '#2f6fc0',
};
const FACE = { knight: KNIGHT, barbarian: BARBARIAN };

/** Smooth between the rows. */
function row(rows: readonly Row[], y: number): number[] {
  for (let i = 0; i < rows.length - 1; i++) {
    if (y > rows[i + 1][0]) continue;
    const [a, b, c, d] = [rows[Math.max(i - 1, 0)], rows[i], rows[i + 1], rows[Math.min(i + 2, rows.length - 1)]];
    const h = c[0] - b[0], t = (y - b[0]) / h;
    return [1, 2, 3].map((k) => {
      const m0 = ((c[k] - a[k]) / Math.max(c[0] - a[0], 1)) * h, m1 = ((d[k] - b[k]) / Math.max(d[0] - b[0], 1)) * h;
      return (2 * t ** 3 - 3 * t * t + 1) * b[k] + (t ** 3 - 2 * t * t + t) * m0 + (3 * t * t - 2 * t ** 3) * c[k] + (t ** 3 - t * t) * m1;
    });
  }
  return rows[rows.length - 1].slice(1);
}
const bump = (x: number, y: number, cx: number, cy: number, sx: number, sy: number) => Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2);
function relief(w: Who, x: number, y: number): number {
  const a = Math.abs(x);
  let d = w.brow * bump(a, y, 40, 184, 46, 13) - 10 * bump(a, y, 48, 150, 30, 20) + w.cheek * bump(a, y, 76, 108, 28, 22) - w.hollow * bump(a, y, 74, 58, 24, 24);
  d += 6 * bump(x, y, 0, 64, 34, 20) - 4 * bump(x, y, 0, 36, 26, 9) + w.chin * bump(x, y, 0, 8, 36, 17);
  const [long, wide, tip, hook] = w.nose, low = tip - 16;
  if (y > low && y < 184) {
    const up = (184 - y) / (184 - tip);
    let h = y >= tip ? long * up ** 1.15 : long * Math.max(0, (y - low) / 16) ** 0.8;
    h += hook * bump(0, y, 0, 146, 1, 15);
    const half = 10 + wide * Math.max(0, Math.min(1, up));
    d += h * Math.max(0, 1 - (a / half) ** 1.7);
  }
  return d;
}
const YS = [-14, -11, -6, 0, 6, 13, 21, 29, 37, 45, 52, 59, 66, 73, 80, 85, 89, 92, 96, 100, 104, 109, 114, 120, 127, 134, 141, 148, 155, 162, 169, 176, 183, 190, 198, 208, 220, 235, 252, 268, 282, 292];

function headShape(w: Who): T.BufferGeometry {
  const n = 52, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const y of YS) {
    const [half, front, back] = row(w.rows, y), cz = 10;
    for (let j = 0; j < n; j++) {
      const t = (2 * j) / n - 1, th = Math.PI * (0.42 * t + 0.58 * t ** 3), s = Math.sin(th), c = Math.cos(th), p = 2 / 2.35;
      const x = half * Math.sign(s) * Math.abs(s) ** p;
      let z = cz + (c > 0 ? front - cz : cz - back) * Math.sign(c) * Math.abs(c) ** p;
      z += relief(w, x, y) * Math.max(0, Math.min(1, (c - 0.05) / 0.35));
      const low = Math.max(0, 1 - (y + 14) / 85);
      pos.push(x, y + low * 44 * ((1 - c) / 2) ** 0.8, z);
      uv.push(0.5 + (x + Math.sign(x) * Math.max(0, 60 - z) * 0.6) / 600, 0.5 + (y - 150) / 400);
    }
  }
  for (let i = 0; i < YS.length - 1; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; idx.push(i * n + j, i * n + k, (i + 1) * n + k, i * n + j, (i + 1) * n + k, (i + 1) * n + j); }
  const top = (YS.length - 1) * n;
  for (let j = 1; j < n - 1; j++) idx.push(0, j + 1, j, top, top + j, top + j + 1);
  const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pos, 3)).setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** Draws the face: 600 x 400 mm of it, eye level half way down. */
function draw(c: CanvasRenderingContext2D, w: Who, mood: string, blink: number, gaze: number): void {
  const INK = '#24161a', k = c.canvas.width / 600;
  const path = (d: string, fill: string, stroke = '', weight = 2) => { const p = new Path2D(d); if (fill) { c.fillStyle = fill; c.fill(p); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = weight; c.stroke(p); } return p; };
  const oval = (x: number, y: number, a: number, b: number, col: string) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, Math.PI * 2); c.fill(); };
  c.setTransform(k, 0, 0, k, c.canvas.width / 2, c.canvas.height / 2); c.lineJoin = c.lineCap = 'round';
  const focus = mood === 'Focused', strong = mood === 'Determined', wow = mood === 'Surprised', happy = mood === 'Happy', tired = mood === 'Exhausted';
  const look = focus || strong ? 0 : gaze * 0.4;
  c.fillStyle = w.skin; c.fillRect(-300, -200, 600, 400);
  for (const s of [-1, 1]) {
    c.save(); c.scale(s, 1);
    path('M126 40 L90 66 L74 112 L104 98 L134 54Z', w.shade);
    path('M13 -20 Q20 -36 40 -40 L30 -24 L18 -4Z', w.shade);
    if (w.paint) { path('M30 30 L92 22 L104 30 L34 40Z', w.paint); path('M40 48 L96 38 L104 46 L46 57Z', w.paint); }
    const open = w.eye * Math.max(0.03, (1 - blink) * (focus ? 0.76 : strong ? 0.84 : wow ? 1.25 : tired ? 0.56 : happy ? 0.88 : 1));
    c.save(); c.translate(0, 4); c.scale(1, open);
    if (blink < 0.9) {
      const eye = path('M21 6 Q30 -20 54 -24 Q74 -25 85 -11 Q84 8 70 16 Q52 22 36 17 Q25 13 21 6Z', '#fffdf6');
      c.save(); c.clip(eye);
      const x = 53 + s * look, [dark, mid, light] = w.iris;
      oval(x, -3, 15, 20.5, dark); oval(x, -2, 12.8, 18.2, mid); oval(x, 7, 9.5, 8.5, light);
      oval(x, -3, wow ? 5.6 : 7.4, wow ? 8.5 : 11.5, INK); oval(x - s * 5.2, -11, 4.3, 5.2, '#ffffff'); oval(x + s * 5, 6, 2, 2.4, '#ffffff');
      path('M16 -30 H92 V-12 Q60 -22 20 4Z', 'rgba(70,45,60,.22)');
      c.restore();
      path('M36 18.5 Q53 23.5 70 17.5', '', w.line, 1.8);
    }
    c.restore();
    c.save(); c.translate(0, 4);
    if (blink >= 0.9) path('M20 8 Q52 20 88 2 Q56 29 20 8Z', INK);
    else { c.scale(1, open); path('M19 7 L30 -19 Q42 -27 58 -27 Q75 -26 88 -12 L84 -5 Q72 -19 56 -19.5 Q36 -18 23 5Z', INK); }
    c.restore();
    // Brows.
    c.save(); c.translate(0, focus ? 9 : strong ? 7 : wow ? -12 : happy ? -6 : tired ? 3 : s === 1 ? -4 : 1);
    path(wow || happy ? 'M15 -34 L20 -50 Q56 -72 105 -40 Q66 -56 22 -32Z' : tired ? 'M13 -43 L22 -57 L72 -48 L106 -29 L70 -35 L19 -40Z' : focus || strong ? 'M9 -22 L17 -40 L76 -57 L105 -42 L75 -41 L19 -19Z' : 'M11 -28 L18 -46 L72 -60 L105 -40 L73 -46 L19 -26Z', w.hair, w.hair, w.heavy);
    c.restore();
    if (w.paint && s === 1) path('M66 -78 L74 -30 L70 -30 L60 -76Z', w.skin, '#c97a56', 1.6);
    if (tired) path('M30 31 Q50 38 70 29', '', w.line, 2.6);
    if (happy) path('M34 27 Q54 21 76 25', '', w.line, 2.4);
    if (strong || focus) path('M5 -24 L8 -38', '', w.line, 2.4);
    c.restore();
  }
  if (!w.paint) path('M-9 112 Q0 108 9 112', '', w.shade, 3); // a cleft in the chin
  path('M4 -14 L16 34 L12 47 L2 50 L5 30Z', w.shade);
  path('M-10 48 Q-3 53 4 51.5 L13 46', '', INK, 2.6);
  if (focus) path('M-29 86 Q0 81 30 84 Q2 87.5 -29 86Z', INK, INK, 2);
  else if (strong) { path('M-34 80 Q0 73 35 79 L30 93 Q0 89 -30 93Z', '#fffdf6', INK, 3); path('M-30 86.5 Q0 81.5 31 86.5', '', '#b9aeb0', 1.5); }
  else if (wow) { path('M-14 86 Q-13 73 1 73 Q15 73 15 87 Q14 103 0 103 Q-14 102 -14 86Z', '#5a1f24', INK, 2.6); path('M-8 98 Q0 91 9 98 Q0 104 -8 98Z', '#d9706a'); }
  else if (happy) { const o = path('M-40 75 Q0 84 42 73 Q31 107 1 107 Q-30 107 -40 75Z', '#5a1f24', INK, 3); c.save(); c.clip(o); path('M-42 70 H44 V84 Q0 92 -38 85Z', '#fffdf6'); oval(2, 108, 17, 9, '#d9706a'); c.restore(); }
  else if (tired) path('M-26 91 Q0 80 28 89 Q2 86 -26 91Z', INK, INK, 2);
  else { path('M-34 80 Q0 94 38 75 Q8 100 -34 80Z', INK, INK, 1.8); path('M37 71.5 L42 78', '', INK, 2.4); }
}

/** The face on its joint; returns how to change the expression (archerPortrait.ts: `Portrait`). */
export function sculptedFace(joint: T.Object3D, hero: keyof typeof FACE): (mood: string, blink: number, gaze: number) => void {
  const w = FACE[hero], canvas = document.createElement('canvas'); canvas.width = 1536; canvas.height = 1024;
  const ctx = canvas.getContext('2d')!, map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4;
  const root = new T.Group(); root.name = 'Portrait'; root.scale.setScalar(0.001); joint.add(root);
  const shape = headShape(w), skin = paintMaterial(map); skin.vertexColors = false;
  const mesh = new T.Mesh(shape, skin); mesh.name = 'Face'; mesh.castShadow = true; root.add(mesh);
  const hull = shape.clone(), p = hull.getAttribute('position'), n = shape.getAttribute('normal');
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + 4 * n.getX(i), p.getY(i) + 4 * n.getY(i), p.getZ(i) + 4 * n.getZ(i));
  const edge = new T.Mesh(hull, inkMaterial()); edge.userData.outline = true; mesh.add(edge);
  let was = '';
  const paint = (mood: string, blink: number, gaze: number) => { const key = [mood, blink, gaze].join('/'); if (key === was) return; was = key; draw(ctx, w, mood, blink, gaze); map.needsUpdate = true; };
  paint('Confident', 0, 12);
  return paint;
}
