/**
 * The Knight and his shield: plate edged in gold, a white fir on blue. Metres, feet on y = 0, facing +Z; his face is in sculptedFace.ts.
 */
import * as T from 'three';
import { Sculpt, ball, block, drum, hew, limb, type V } from '../game/sculpt';
import { OWN, along, arm, drape, fist, lock, mix, on, open, piping, plate, run, shell, suffix, type Dressed, type P2, type Pen } from './shapes';

/** The fir of the Knight's house: its outline, bottom at (0, 0), one high. */
const FIR: P2[][] = [[[-0.045, 0], [0.045, 0], [0.045, 0.2], [-0.045, 0.2]], [[-0.34, 0.16], [0, 0.23], [0.34, 0.16], [0, 0.56]], [[-0.27, 0.4], [0, 0.46], [0.27, 0.4], [0, 0.78]], [[-0.19, 0.63], [0, 0.68], [0.19, 0.63], [0, 1]]];
const fir = (x: number, y: number, size: number): P2[][] => FIR.map((part) => part.map(([p, q]) => [x + p * size, y + q * size]));

const C = { steel: 0xa9b4ca, pale: 0xdde4f2, dark: 0x6f7a94, mail: 0x3a3d49, blue: 0x2a5cc8, deep: 0x1b3f92, gold: 0xe0a63a, brass: 0xa9742a, white: 0xf1f3fb, leather: 0x6b4128, hide: 0x3f2719, skin: 0xffd0a0, hair: 0xe0ae48, hair2: 0xb9842c, slit: 0x211a20 };
/** His cloak's colours and hem, for `makeCloak`. */
export const KNIGHT_CLOAK = [{ outside: 0x2a5cc8, fold: 0x1f479c, lining: 0x16305f, border: 0x2a5cc8, band: { deep: 34, color: 0xe0a63a }, hem: [70, 0, 90, 10, 100, 10, 90, 0, 70], width: 1.34 }];

/** On the joints of `rig` (heroLooks.ts); what gear covers is left out. */
export const knight = (s: Sculpt, d: Dressed = OWN): Sculpt => hew(() => {
  const [armor, belt, pants, boots, gloves] = (['armor', 'belt', 'pants', 'boots', 'gloves'] as const).map((slot) => !d.worn(slot));
  const sx = 0.375;
  s.put('neck', limb([[0, 1.53, 0, 0.088], [0, 1.68, 0.012, 0.074]], { radial: 9, steps: 1 }), C.skin);
  s.put('neck', limb([[0, 1.53, -0.004, 0.135, 0.118], [0, 1.6, 0, 0.1, 0.096]], { radial: 9, steps: 1, round: 0.05 }), C.mail);
  if (armor) {
  // The breastplate, drawn up to a keel, over the back.
  const breast = limb([[0, 1.215, 0, 0.168, 0.13], [0, 1.31, 0.01, 0.232, 0.176], [0, 1.44, 0.012, 0.292, 0.196], [0, 1.515, 0, 0.27, 0.165], [0, 1.56, -0.01, 0.17, 0.115]], { radial: 9, steps: 1, round: 0.1 });
  s.put('chest', breast, C.steel);
  const keel = (x: number, y: number, up: number): V => { const p = on(breast, x, y, 0.014 + up); return [p[0], p[1], p[2] + 0.034 * (1 - Math.abs(x) / 0.24)]; };
  const KEEL: readonly (readonly number[])[] = [[1.53, 0.12], [1.46, 0.215], [1.36, 0.215], [1.27, 0.15], [1.205, 0.06]];
  s.put('chest', drape((u, t) => { const [y, w] = along(KEEL, t); return keel(u * w, y - (t > 0.9 ? 0 : 0.012 * (1 - Math.abs(u))), 0); }, [-1, -0.5, 0, 0.5, 1], run(0, 1, 4), 0.03), (q) => (q.x > 0 ? C.steel : C.pale));
  for (const k of [-1, 1]) s.put('chest', drape((u, t) => { const [y, w] = along(KEEL, t); return keel(k * (w - 0.007 + u * 0.011 * k), y, 0.008); }, [-1, 1], run(0, 1, 4), 0.02), C.gold);
  // His colours down the middle, with the fir.
  const colours = (w: number, up: number) => drape((u, t) => { const y = 1.515 - t * 0.29; return keel(u * w * (1 - t * 0.35), y, up); }, [-1, 0, 1], run(0, 1, 5), 0.012);
  s.put('chest', colours(0.092, 0.01), C.gold).put('chest', colours(0.08, 0.016), (q) => (q.x > 0 ? C.deep : C.blue));
  for (const part of fir(0, 1.315, 0.165)) s.put('chest', plate(part.map(([x, y]) => keel(x, y, 0.024)), 0.012, 0.006), C.white, { ink: false });
  // The gorget, and the clasp that holds the cloak.
  s.put('chest', shell([[1.622, 0.118, 0.112, 0], [1.585, 0.128, 0.122, 0], [1.545, 0.205, 0.17, 0.004]], -Math.PI, Math.PI, 10, 0.016), C.steel);
  s.put('chest', shell([[1.632, 0.121, 0.115, 0], [1.612, 0.125, 0.119, 0]], -Math.PI, Math.PI, 10, 0.014), C.gold);
  }
  if (!d.worn('cape')) {
  s.put('chest', limb([[-0.27, 1.55, -0.03, 0.03, 0.026], [-0.17, 1.578, 0.068, 0.032, 0.026], [0, 1.545, 0.172, 0.03, 0.024], [0.17, 1.578, 0.068, 0.032, 0.026], [0.27, 1.55, -0.03, 0.03, 0.026]], { radial: 7, steps: 1, round: 0.2 }), C.blue);
  s.put('chest', plate([[0, 1.503, 0.19], [0.042, 1.548, 0.2], [0, 1.593, 0.196], [-0.042, 1.548, 0.2]], 0.024, 0.02), C.gold);
  }
  // Belly: three lames, one over the other.
  if (armor) [1.245, 1.18, 1.115].forEach((y, i) => s.put('spine', limb([[0, y - 0.06, 0, 0.166 - i * 0.002, 0.128], [0, y + 0.012, 0, 0.158 - i * 0.002, 0.121]], { radial: 9, steps: 1, round: 0.05 }), i === 1 ? C.pale : C.steel));
  s.put('pelvis', limb([[0, 0.86, 0, 0.14, 0.108], [0, 1.02, 0, 0.165, 0.126]], { radial: 9, steps: 1 }), C.mail);
  if (belt) {
  s.put('pelvis', shell([[1.06, 0.184, 0.148, 0], [0.985, 0.19, 0.154, 0]], -Math.PI, Math.PI, 12, 0.02), C.leather);
  for (const y of [1.057, 0.992]) s.put('pelvis', shell([[y + 0.006, 0.19, 0.154, 0], [y - 0.006, 0.19, 0.154, 0]], -Math.PI, Math.PI, 12, 0.014), C.gold, { ink: false });
  s.put('pelvis', plate([[-0.062, 0.97, 0.166], [0.062, 0.97, 0.166], [0.062, 1.076, 0.166], [-0.062, 1.076, 0.166]], 0.03), C.gold).put('pelvis', plate([[-0.036, 0.994, 0.172], [0.036, 0.994, 0.172], [0.036, 1.052, 0.172], [-0.036, 1.052, 0.172]], 0.01), C.hide, { ink: false }).put('pelvis', block([0.008, 1.023, 0.172], [0.07, 0.016, 0.014]), C.gold, { ink: false });
  }
  // Tassets: pointed plates in two rows, gold at their edges, and the tabard between.
  const tasset = (yaw: number, x: number, w: number, z: number, long: number) => (inset: number, up: number) => drape((u, t) => { const y = 1.0 - t * long + (t > 0.7 ? Math.abs(u) * 0.05 : 0) + (t > 0.9 ? inset : 0); return [x + u * (w * (0.86 + t * 0.22) - inset), y, z + up + t * 0.075 - 0.045 * u * u]; }, [-1, 0, 1], [0, 0.45, 0.75, 1], 0.018).rotateY(yaw);
  const skirts: [string, ReturnType<typeof tasset>][] = [];
  s.both((k) => { skirts.push(['skirtF', tasset(0, k * 0.115, 0.078, 0.172, 0.225)], ['skirtB', tasset(Math.PI, k * 0.09, 0.088, 0.145, 0.22)], [`skirt${suffix(k)}`, tasset((k * Math.PI) / 2, 0, 0.125, 0.205, 0.24)]); });
  // (Under other armour: cloth of its colour, cut the same.)
  if (!armor) for (const [bone, cut] of skirts) s.put(bone, cut(0, 0), d.cloth ?? C.mail);
  else {
  for (const [bone, cut] of skirts) s.put(bone, cut(0, 0), C.gold).put(bone, cut(0.013, 0.008), C.steel, { ink: false });
  const tabard = (w: number, long: number, up: number) => drape((u, t) => [u * w * (1 + t * 0.16), 1.0 - t * long + (t > 0.9 ? Math.abs(u) * 0.055 : 0), 0.198 + up + t * 0.095 - 0.012 * Math.abs(u)], [-1, 0, 1], run(0, 1, 4), 0.012);
  s.put('skirtF', tabard(0.082, 0.43, 0), C.gold).put('skirtF', tabard(0.069, 0.41, 0.007), (q) => (q.x > 0 ? C.deep : C.blue), { ink: false });
  for (const part of fir(0, 0.665, 0.17)) s.put('skirtF', plate(part.map(([x, y]) => [x, y, 0.213 + ((1.0 - y) / 0.43) * 0.095]), 0.01, 0.005), C.white, { ink: false });
  }
  if (belt) {
  // The empty scabbard at his left hip.
  s.put('pelvis', limb([[0.2, 1.02, 0.03, 0.022, 0.036], [0.262, 0.8, -0.13, 0.02, 0.033], [0.312, 0.56, -0.3, 0.008, 0.014]], { radial: 7, steps: 1, round: 0.2 }), C.deep);
  for (const t of [0.02, 0.36]) { const a = mix([0.2, 1.02, 0.03], [0.262, 0.8, -0.13], t * 2), b = mix([0.2, 1.02, 0.03], [0.262, 0.8, -0.13], t * 2 + 0.13); s.put('pelvis', limb([[...a, 0.027, 0.043], [...b, 0.027, 0.042]], { radial: 7, steps: 1, round: 0.1 }), C.gold); }
  }

  s.both((k) => {
    const [e, w] = arm(sx, k), S = `sh${suffix(k)}`, E = `el${suffix(k)}`;
    s.put(S, limb([[k * (sx - 0.02), 1.47, 0, 0.092], [...e, 0.07]], { radial: 9, steps: 1 }), d.sleeves ?? C.mail);
    if (armor) {
    s.put(S, limb([[k * (sx + 0.025), 1.395, -0.01, 0.1], [k * (sx + 0.056), 1.27, -0.022, 0.084]], { radial: 9, steps: 1, round: 0.1 }), C.steel);
    // Shoulder: a cap with a standing ridge, and two plates under it, each edged with gold.
    const lame = (y: number, out: number, r: number, drop: number, color: number) => {
      const ring = (dy: number, dr: number) => drape((u, t) => { const a = u * 1.95; return [k * (sx + out + Math.cos(a) * (r + t * 0.03 + dr) - 0.075), y + dy - t * drop - 0.028 * Math.cos(a) * t + 0.01, Math.sin(a) * (r + 0.03 + t * 0.02 + dr) * k]; }, run(-1, 1, 6), [0, 1], 0.018);
      s.put(S, ring(0, 0), color).put(S, drape((u, t) => { const a = u * 1.95, d = 0.8 + t * 0.26; return [k * (sx + out + Math.cos(a) * (r + d * 0.03 + 0.006) - 0.075), y - d * drop - 0.028 * Math.cos(a) * d + 0.01, Math.sin(a) * (r + 0.03 + d * 0.02 + 0.006) * k]; }, run(-1, 1, 6), [0, 1], 0.014), C.gold, { ink: false });
    };
    lame(1.425, 0.068, 0.142, 0.072, C.steel);
    lame(1.48, 0.052, 0.15, 0.075, C.pale);
    const cap = [[0, 0.02, 0.05], [0.4, 0.105, 0.125], [0.8, 0.158, 0.182], [1, 0.166, 0.19]];
    s.put(S, drape((u, t) => { const [, rx, rz] = along(cap, t), a = u * Math.PI; return [k * (sx - 0.022 + Math.cos(a) * rx * (Math.cos(a) < 0 ? 0.92 : 1) + 0.012), 1.622 - [0, 0.028, 0.092, 0.142][Math.round(t * 3)] - Math.cos(a) * 0.03, Math.sin(a) * rz * k]; }, run(-1, 1, 10), run(0, 1, 3), 0.02), C.steel);
    s.put(S, drape((u, t) => { const a = u * Math.PI, r = 0.004 + t * 0.002; return [k * (sx - 0.01 + Math.cos(a) * (0.166 + r) * (Math.cos(a) < 0 ? 0.92 : 1)), 1.492 - t * 0.02 - Math.cos(a) * 0.03, Math.sin(a) * (0.19 + r) * k]; }, run(-1, 1, 10), [0, 1], 0.014), C.gold);
    s.put(S, plate(([[0.02, 1.592], [0.135, 1.53], [0.148, 1.566], [0.075, 1.652], [0.01, 1.664]] as P2[]).map(([x, y]): V => [k * (sx + x), y, 0.011 * k]), 0.022), C.gold);
    // Elbow: a cup and its fan.
    s.put(E, ball([e[0], e[1], e[2] - 0.004], [0.086, 0.085, 0.09], [0, 0, 0], 9), C.pale);
    const fan = ([[-0.07, -0.02], [0.0, -0.05], [0.06, 0], [0.0, 0.05], [-0.07, 0.02]] as const).map(([z, y]): V => [e[0] + k * 0.09, e[1] + y, e[2] - z]);
    s.put(E, plate(k > 0 ? fan : fan.reverse(), 0.02, 0.012), C.steel);
    }
    // The gauntlet: a long flared cuff, ridged, with gold at both ends.
    const at = (t: number): V => mix(e, w, t);
    if (!gloves || !armor) s.put(E, limb([[...e, 0.074], [...at(0.9), 0.056]], { radial: 9, steps: 1 }), C.mail);
    if (gloves) {
    s.put(E, limb([[...at(0.2), 0.092], [...at(0.8), 0.062]], { radial: 9, steps: 1, round: 0.05 }), C.steel);
    s.put(E, limb([[...at(0.34), 0.108], [...at(0.86), 0.07]], { radial: 9, steps: 1, round: 0.05 }), C.pale);
    s.put(E, limb([[...at(0.3), 0.114], [...at(0.38), 0.11]], { radial: 9, steps: 1, round: 0.05 }), C.gold);
    s.put(E, limb([[...at(0.83), 0.077], [...at(0.92), 0.075]], { radial: 9, steps: 1, round: 0.05 }), C.gold);
    }
    // Thigh, knee and shin, each with a ridge down the front.
    const H = `hip${suffix(k)}`, K = `knee${suffix(k)}`, A = `ankle${suffix(k)}`, x = k * 0.15;
    if (pants) {
    s.put(H, limb([[k * 0.112, 0.9, 0, 0.088], [k * 0.132, 0.6, 0.02, 0.08]], { radial: 9, steps: 1 }), C.mail);
    const cuisse = limb([[k * 0.122, 0.83, 0.01, 0.114], [k * 0.136, 0.575, 0.026, 0.094]], { radial: 9, steps: 1, round: 0.08 });
    s.put(H, cuisse, C.steel).put(H, piping(cuisse, [[k * 0.122, 0.84], [k * 0.129, 0.7], [k * 0.134, 0.6]], 0.052, 0.018), C.pale);
    s.put(H, limb([[k * 0.121, 0.85, 0.009, 0.121], [k * 0.1225, 0.826, 0.01, 0.12]], { radial: 9, steps: 1, round: 0.05 }), C.gold);
    s.put(K, ball([k * 0.142, 0.512, 0.04], [0.096, 0.082, 0.094], [0, 0, 0], 9), C.pale);
    s.put(K, plate([[k * 0.142 - 0.046, 0.515, 0.138], [k * 0.142, 0.452, 0.142], [k * 0.142 + 0.046, 0.515, 0.138], [k * 0.142, 0.586, 0.13]], 0.024, 0.022), C.gold);
    s.put(K, plate((k > 0 ? [[-0.05, 0.47], [0.05, 0.455], [0.075, 0.51], [0.05, 0.57], [-0.05, 0.555]] : [[-0.05, 0.555], [0.05, 0.57], [0.075, 0.51], [0.05, 0.455], [-0.05, 0.47]]).map(([z, y]): V => [k * 0.248, y, 0.035 - z * 1]), 0.02), C.steel);
    }
    if (boots) {
    const greave = limb([[k * 0.143, 0.46, 0.022, 0.084], [k * 0.146, 0.34, 0.0, 0.1], [x, 0.13, 0, 0.074]], { radial: 9, steps: 1, round: 0.08 });
    s.put(K, greave, C.steel).put(K, piping(greave, [[k * 0.143, 0.44], [k * 0.146, 0.33], [x, 0.15]], 0.046, 0.018), C.pale);
    s.put(K, limb([[x, 0.17, 0, 0.09], [x, 0.135, 0, 0.092]], { radial: 9, steps: 1, round: 0.05 }), C.gold);
    // Sabatons: four plates to a blunt point.
    s.put(A, limb([[x, 0.07, -0.058, 0.076, 0.07], [x, 0.072, 0.05, 0.088, 0.07]], { radial: 9, steps: 1, round: 0.3 }), C.steel);
    for (const [z, r, h] of [[0.03, 0.093, 0.075], [0.095, 0.086, 0.062], [0.155, 0.074, 0.049]]) s.put(A, limb([[x + k * z * 0.1, h * 0.86, z, r, h], [x + k * z * 0.1, h * 0.74, z + 0.075, r * 0.88, h * 0.78]], { radial: 9, steps: 1, round: 0.08 }), z === 0.095 ? C.pale : C.steel);
    s.put(A, limb([[x + k * 0.022, 0.032, 0.21, 0.056, 0.032], [x + k * 0.03, 0.022, 0.285, 0.018, 0.018]], { radial: 9, steps: 1, round: 0.1 }), C.gold);
    }
  });
  const [, wr] = arm(sx, -1), [el, wl] = arm(sx, 1);
  const [palm, fingers] = d.hands ?? [C.steel, C.mail];
  fist(s, wr, palm, fingers, 1.12);
  open(s, el, wl, palm, fingers, 1.12);

  if (!d.worn('helmet')) knightHelm(s);
  else if (d.hair !== 'hidden') crop(s, d.hair === 'free');
  // Hair: a swept fringe, and a little by the ears.
  for (const [x0, x1, x2, y, c, w] of [[0.115, 0.13, 0.105, 1.79, C.hair2, 0.02], [-0.115, -0.132, -0.108, 1.775, C.hair2, 0.02], [0.05, 0.1, 0.118, 1.83, C.hair, 0.027], [-0.02, 0.03, 0.072, 1.836, C.hair2, 0.028], [-0.07, -0.05, -0.012, 1.836, C.hair, 0.03], [-0.1, -0.108, -0.09, 1.822, C.hair, 0.024]] as const)
    s.put('head', lock([[x0, 1.905, 0.142 - Math.abs(x0) * 0.42, w, 0.012], [x1, 1.868, 0.158 - Math.abs(x1) * 0.52, w, 0.014], [x2, y, 0.152 - Math.abs(x2) * 0.5, 0.003, 0.003]], [x1 * 4, 0.1, 1]), c);
  return s;
});

/** His hair without his helmet: cut short round the sides, and (`top`) brushed forward over the crown. */
function crop(s: Pen, top: boolean): void {
  s.put('head', shell([[1.91, 0.129, 0.138, 0.002], [1.84, 0.133, 0.142, -0.004], [1.75, 0.126, 0.134, -0.012], [1.69, 0.104, 0.118, -0.02]], 1.3, 2 * Math.PI - 1.3, 9, 0.016), C.hair2);
  if (!top) return;
  s.put('head', shell([[1.975, 0.004, 0.004, -0.01], [1.965, 0.066, 0.076, -0.006], [1.94, 0.112, 0.122, 0], [1.9, 0.134, 0.143, 0.002]], -Math.PI, Math.PI, 12, 0.02), C.hair);
  for (const [i, z] of [-0.07, 0, 0.065].entries())
    for (const x of [-0.072, 0.072, -0.026, 0.03]) s.put('head', lock([[x, 1.945 - Math.abs(x) * 0.25, z - 0.06, 0.03, 0.016], [x * 1.2, 1.985 - Math.abs(x) * 0.4, z, 0.038, 0.022], [x * 1.4 + 0.012, 1.95 - Math.abs(x) * 0.5, z + 0.075, 0.003, 0.003]], [x * 5, 1, 0]), (i + (x > 0 ? 1 : 0)) % 2 ? C.hair2 : C.hair);
}

/** His shield: a white fir on blue in two tones, rimmed in gold and steel. Centred on its grip, facing +Z. */
export const shield = (): Sculpt => hew(() => { const s = new Sculpt(); shieldOn(s); return s; });
/** The same, onto anything. */
export function shieldOn(s: Pen): void {
  const ROWS = [[0.3, 0.2], [0.24, 0.235], [0.02, 0.232], [-0.2, 0.15], [-0.42, 0.006]];
  const board = (k: number, z: number, thick: number) => drape((u, t) => { const [y, w] = along(ROWS, t); return [u * w * k, y * k + (t === 0 ? 0.05 * k * (1 - Math.abs(u)) : 0), z + 0.055 * (1 - (Math.abs(u) * w * k) / 0.235)]; }, [-1, -0.5, 0, 0.5, 1], run(0, 1, 4), thick);
  s.put('body', board(1, 0.0, 0.03), C.steel).put('body', board(0.93, 0.018, 0.024), C.gold, { ink: false }).put('body', board(0.85, 0.034, 0.03), (q) => (q.x > 0 ? C.deep : C.blue), { ink: false });
  for (const part of fir(0, -0.2, 0.42)) for (const k of [-1, 1]) { const half = part.filter(([x]) => x * k >= 0).map(([x, y]): V => [x, y, 0.052 + 0.055 * (1 - Math.abs(x) / 0.235)]); if (part.every(([x]) => x)) half.push([0, part[0][1], 0.107], [0, part[2][1], 0.107]); const c = half.reduce((a, b) => [a[0] + b[0] / half.length, a[1] + b[1] / half.length], [0, 0]); half.sort((a, b) => Math.atan2(a[1] - c[1], a[0] - c[0]) - Math.atan2(b[1] - c[1], b[0] - c[0])); s.put('body', plate(half, 0.012), k > 0 ? 0xd3d9ea : C.white, { ink: false }); }
  for (const [x, y] of [[-0.19, 0.27], [0.19, 0.27], [-0.215, 0.03], [0.215, 0.03], [0, -0.36]]) s.put('body', ball([x, y, 0.02 + 0.055 * (1 - Math.abs(x) / 0.235)], [0.02, 0.02, 0.014], [0, 0, 0], 6), C.pale);
}

/** The helmet, its visor up. */
export function knightHelm(s: Pen): void {
  // ── His head: the skull of the helmet over the back and sides, the visor up, hair under it.
  const skull = shell([[1.9, 0.158, 0.168, -0.012], [1.95, 0.156, 0.166, -0.014], [2.0, 0.126, 0.138, -0.018], [2.032, 0.07, 0.084, -0.022], [2.044, 0.004, 0.004, -0.024]].reverse() as [number, number, number, number][], -Math.PI, Math.PI, 12, 0.012);
  s.put('head', skull, C.steel);
  s.put('head', shell([[1.905, 0.157, 0.167, -0.012], [1.78, 0.155, 0.162, -0.02], [1.68, 0.142, 0.15, -0.026], [1.622, 0.166, 0.176, -0.034]], 1.42, 2 * Math.PI - 1.42, 9, 0.014), C.steel);
  s.put('head', shell([[1.918, 0.163, 0.173, -0.012], [1.886, 0.163, 0.173, -0.012]], -Math.PI, Math.PI, 12, 0.012), C.gold);
  s.both((k) => {
    // Cheek plates to a point at the jaw, edged in gold; the visor's hinge.
    const cheek = ([[1.89, 0.0, 0.155], [1.89, 0.07, 0.149], [1.8, 0.05, 0.15], [1.705, 0.082, 0.132], [1.648, 0.05, 0.128], [1.67, -0.03, 0.146]] as const).map(([y, z, x]): V => [k * x, y, z]);
    s.put('head', plate(k > 0 ? [...cheek].reverse() : cheek, 0.016, 0.006), C.pale);
    s.put('head', limb([[k * 0.152, 1.885, 0.073, 0.009], [k * 0.153, 1.8, 0.053, 0.009], [k * 0.135, 1.703, 0.085, 0.009], [k * 0.131, 1.645, 0.052, 0.009]], { radial: 5, steps: 1 }), C.gold);
    s.put('head', drum([k * 0.15, 1.872, 0.005], [k * 0.19, 1.872, 0.005], 0.04, 0.032, 8), C.gold);
  });
  // The visor, made shut and swung up.
  const swing = (g: T.BufferGeometry) => { const q = g.userData.quads; g.translate(0, -1.872, 0).rotateX(-1.02).translate(0, 1.872, 0); g.userData.quads = q; return g; };
  const snout = (u: number, y: number, up: number): V => { const a = u * 1.35, p = 1 - Math.abs(u); return [Math.sin(a) * (0.174 + up), y - p * 0.018, 0.0 + Math.cos(a) * (0.18 + up) + p * 0.035]; };
  s.put('head', swing(drape((u, t) => snout(u, 1.93 - t * 0.155, t > 0.5 ? 0.006 : 0), [-1, -0.62, -0.28, 0, 0.28, 0.62, 1], [0, 0.35, 0.7, 1], 0.014)), C.steel);
  s.put('head', swing(drape((u, t) => snout(u, 1.94 - t * 0.024, 0.006), [-1, -0.62, -0.28, 0, 0.28, 0.62, 1], [0, 1], 0.014)), C.gold);
  for (const k of [-1, 1]) {
    s.put('head', swing(drape((u, t) => snout(k * (0.1 + (k > 0 ? u : 1 - u) * 0.56), 1.897 - t * 0.024, 0.008), run(0, 1, 2), [0, 1], 0.012)), C.slit, { ink: false });
    for (const i of [0, 1, 2]) s.put('head', swing(drape((u, t) => snout(k * (0.16 + i * 0.15) + (u - 0.5) * 0.055, 1.85 - t * 0.05, 0.012), [0, 1], [0, 1], 0.012)), C.slit, { ink: false });
  }
  // A plume in his colours, swept back from the crown.
  s.put('head', drum([0, 2.03, -0.03], [0, 2.075, -0.045], 0.032, 0.026, 8), C.gold);
  for (const [x, w, c, up, back] of [[0, 0.05, C.blue, 0.06, 0], [-0.03, 0.042, C.deep, 0.03, 0.02], [0.03, 0.042, C.deep, 0.03, 0.02], [0, 0.036, C.white, 0.085, -0.06]] as const)
    s.put('head', lock([[x * 0.3, 2.06, -0.04, 0.012, 0.012], [x, 2.13 + up, -0.09, w, 0.026], [x * 1.5, 2.13 + up * 0.8, -0.22 + back, w * 1.1, 0.03], [x * 1.9, 2.0 + up * 0.3, -0.34 + back, w * 0.9, 0.024], [x * 2, 1.83, -0.38 + back, w * 0.55, 0.014], [x * 1.4, 1.73, -0.35 + back, 0.003, 0.003]], [0, 1, -0.6]), c);
}
