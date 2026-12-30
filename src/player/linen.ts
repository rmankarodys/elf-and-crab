import * as T from 'three';
import type { HeroClass } from '../game/heroes';
import { Sculpt, ball as hewnBall, hew, limb, smooth, type V } from '../game/sculpt';
import { barbarianHead } from './barbarianLook';
import type { Geared } from './heroGear';
import { GNOME, SHOULDERS, rig } from './heroLooks';
import { crop, fringe } from './knightLook';
import { HEADS } from './linenHeads';
import { BARE, arm, drape, fist, mix, on, open, piping, plate, run, suffix, type Dressed, type P2 } from './shapes';

/**
 * What a hero has on where he wears no gear: a loose linen shirt, knee-length shorts in his own colour, bare feet, no hat and no
 * jewellery. There is no bare body under it, and none may show: a hero is never undressed. By slot (`Dressed`): the shirt gives way
 * to armour, the shorts to trousers, shins and feet to boots, the hair on top to a helmet.
 * Metres, feet on y = 0, facing +Z, on the joints of `rig` and `GNOME` (heroLooks.ts).
 */

const ball: typeof hewnBall = (...a) => smooth(() => hewnBall(...a));
const darker = (c: number) => new T.Color(c).multiplyScalar(0.62).getHex();
const LINEN = 0xe4d8bd, SHADE = 0xb9a881;
/** The shorts and the collar, in each one's own colour. */
const CLOTH: Record<HeroClass, number> = { elf: 0x4f7f3a, knight: 0x2f5fa8, mage: 0x6a3fa0, barbarian: 0xa8431f, beastmaster: 0x7a5230, gnomewarrior: 0x9a2f2a, gnomemechanic: 0x2f7f86 };

interface Person {
  /** How far out the shoulders are; the chest's half widths and depths from the waist up; the waist. */
  sx: number; chest: readonly (readonly [number, number])[]; waist: readonly [number, number];
  /** How thick the arms and the legs are, against the Barbarian's; the neck; the hands. */
  arm: number; leg: number; neck: number; hand: number;
  skin: number; tan: number;
}
type Human = Exclude<HeroClass, 'gnomewarrior' | 'gnomemechanic'>;
const PEOPLE: Record<Human, Person> = {
  elf: { sx: 0.25, chest: [[0.146, 0.112], [0.178, 0.134], [0.226, 0.146], [0.214, 0.122], [0.12, 0.09]], waist: [0.142, 0.108], arm: 0.62, leg: 0.82, neck: 0.66, hand: 1, skin: 0xffd6a4, tan: 0xfaca97 },
  knight: { sx: SHOULDERS.knight, chest: [[0.17, 0.13], [0.232, 0.166], [0.3, 0.184], [0.276, 0.152], [0.16, 0.108]], waist: [0.162, 0.124], arm: 0.86, leg: 0.94, neck: 0.84, hand: 1.12, skin: 0xffd0a0, tan: 0xf7c393 },
  mage: { sx: 0.27, chest: [[0.148, 0.116], [0.176, 0.13], [0.202, 0.128], [0.182, 0.106], [0.112, 0.084]], waist: [0.148, 0.12], arm: 0.56, leg: 0.74, neck: 0.6, hand: 0.95, skin: 0xf4c69c, tan: 0xe3ab80 },
  barbarian: { sx: SHOULDERS.barbarian, chest: [[0.184, 0.142], [0.254, 0.18], [0.322, 0.196], [0.29, 0.162], [0.17, 0.115]], waist: [0.178, 0.137], arm: 1, leg: 1, neck: 1, hand: 1.19, skin: 0xf3b88a, tan: 0xeaac7d },
  beastmaster: { sx: 0.31, chest: [[0.148, 0.116], [0.192, 0.142], [0.25, 0.15], [0.232, 0.126], [0.138, 0.096]], waist: [0.144, 0.112], arm: 0.7, leg: 0.86, neck: 0.74, hand: 1.02, skin: 0xf8bd84, tan: 0xe6a06a },
};

/** His skin, where gear leaves it bare. */
export const skinOf = (hero: Human) => PEOPLE[hero].skin;

/** A bare foot: heel, arch, and five toes, the big one on the inside. */
function foot(s: Sculpt, k: number, x: number, size: number, skin: number, tan: number): void {
  const A = `ankle${suffix(k)}`, p = (dx: number, y: number, z: number, ...r: number[]) => [x + k * dx * size, y * size, z * size, ...r.map((v) => v * size)] as unknown as [number, number, number, number, number];
  s.put(A, limb([p(0, 0.13, -0.004, 0.05, 0.054), p(0, 0.07, -0.012, 0.047, 0.056)], { radial: 9, steps: 1, round: 0.2 }), skin);
  s.put(A, limb([p(0, 0.048, -0.07, 0.046, 0.046), p(0.002, 0.056, 0.02, 0.05, 0.056), p(0.008, 0.04, 0.11, 0.063, 0.039), p(0.01, 0.027, 0.172, 0.066, 0.026)], { radial: 9, steps: 1, round: 0.35 }), (_, n) => (n.y < -0.5 ? tan : skin));
  [[-0.041, 0.236, 0.023], [-0.008, 0.236, 0.0165], [0.018, 0.227, 0.0155], [0.042, 0.215, 0.0145], [0.063, 0.2, 0.0135]].forEach(([dx, z, r], i) => s.put(A, limb([p(dx * 0.95 + 0.004, 0.024, 0.165, r, r * 0.95), p(dx + 0.004, 0.02, z, r * 0.94, r * 0.86)], { radial: 6, steps: 1 }), skin, { ink: i === 0 })); // (a line round every toe makes one black blot)
}

/** The shirt's body on the chest, the waist and the hips (worn loose, over the shorts), and its round collar. `neck`: half width, height, how low it's cut. */
function shirt(s: Sculpt, top: T.BufferGeometry, low: T.BufferGeometry, tail: readonly (readonly [y: number, w: number, d: number])[], [nw, ny, cut]: readonly number[], skin: number, cloth: number, wide: number): void {
  s.put('chest', top, LINEN).put('spine', low, LINEN);
  s.put('pelvis', limb(tail.map(([y, w, d]) => [0, y, 0, w, d] as const), { radial: 9, steps: 1, round: 0.05 }), LINEN);
  const [y, w, d] = tail[0];
  s.put('pelvis', limb([[0, y - 0.006, 0, w + 0.007, d + 0.007], [0, y + 0.02, 0, w + 0.005, d + 0.005]], { radial: 9, steps: 1, round: 0.05 }), SHADE, { ink: false });
  const edge = (u: number) => ny - cut * (1 - u * u);
  s.put('chest', drape((u, t) => on(top, u * nw, ny - (ny - edge(u)) * t, 0.005), run(-1, 1, 6), [0, 0.5, 1], 0.012), skin, { ink: false });
  s.put('chest', piping(top, run(-1, 1, 6).map((u) => [u * nw * 1.04, edge(u)] as P2), wide, 0.016), cloth);
}

/** Cloth of the armour's colour round the hips, for its plates to hang over. */
function skirts(s: Sculpt, hips: number, cloth: number): void {
  const cut = (yaw: number, x: number, w: number, z: number, long: number) => drape((u, t) => [(x + u * w * (0.86 + t * 0.22)) * hips, 1.0 - t * long + (t > 0.7 ? Math.abs(u) * 0.05 : 0), (z + t * 0.075 - 0.045 * u * u) * hips], [-1, 0, 1], [0, 0.45, 0.75, 1], 0.018).rotateY(yaw);
  s.both((k) => {
    s.put('skirtF', cut(0, k * 0.115, 0.078, 0.172, 0.225), cloth).put('skirtB', cut(Math.PI, k * 0.09, 0.088, 0.145, 0.22), cloth);
    s.put(`skirt${suffix(k)}`, cut((k * Math.PI) / 2, 0, 0.125, 0.205, 0.24), cloth);
  });
}

function person(s: Sculpt, b: Person, cloth: number, d: Dressed, hands: boolean): void {
  const { sx, skin, tan } = b, Y = [1.215, 1.32, 1.44, 1.52, 1.565], Z = [0, 0.01, 0.012, 0, -0.01], [w0, d0] = b.waist, g = b.leg;
  const hips = Math.max(w0 * 1.14, 0.108 + 0.1 * g), deep = Math.max(d0 * 1.16, 0.12 * g + 0.02);
  s.put('neck', limb([[0, 1.5, -0.01, 0.15 * b.neck, 0.12 * b.neck], [0, 1.6, 0, 0.112 * b.neck, 0.1 * b.neck], [0, 1.69, 0.01, 0.098 * b.neck, 0.092 * b.neck]], { radial: 9, steps: 1 }), skin);
  if (d.worn('armor')) skirts(s, hips / 0.202, d.cloth ?? cloth);
  else {
    const top = limb(b.chest.map(([w, deep], i) => [0, Y[i], Z[i], w + 0.02, deep + 0.02] as const), { radial: 9, steps: 1, round: 0.15 });
    const low = limb([[0, 1.0, 0, w0 + 0.02, d0 + 0.02], [0, 1.15, 0, w0 + 0.024, d0 + 0.024], [0, 1.26, 0, b.chest[0][0] + 0.022, b.chest[0][1] + 0.022]], { radial: 9, steps: 1, round: 0.1 });
    shirt(s, top, low, [[0.955, hips + 0.024, deep + 0.034], [1.01, w0 + 0.036, d0 + 0.04], [1.06, w0 + 0.022, d0 + 0.022]], [b.chest[4][0] * 0.66, 1.572, 0.07], skin, cloth, 0.026);
    if (d.clasp) {
      // The cape's collar, rolled over the shoulders to a clasp in front.
      const [out, front] = [b.chest[3][0] + 0.02, b.chest[3][1] + 0.03];
      s.put('chest', limb([[-out, 1.545, -0.04, 0.034, 0.03], [-out * 0.66, 1.58, front * 0.42, 0.036, 0.03], [0, 1.515, front, 0.032, 0.026], [out * 0.66, 1.58, front * 0.42, 0.036, 0.03], [out, 1.545, -0.04, 0.034, 0.03]], { radial: 7, steps: 1, round: 0.2 }), d.clasp[0]);
      s.put('chest', plate([[0, 1.47, front + 0.03], [0.042, 1.515, front + 0.036], [0, 1.56, front + 0.026], [-0.042, 1.515, front + 0.036]], 0.024, 0.02), d.clasp[1]);
    }
  }
  if (!d.worn('pants')) s.put('pelvis', limb([[0, 0.83, 0, hips * 0.95, deep * 0.95], [0, 0.93, 0, hips, deep], [0, 1.02, 0, w0 * 1.04, d0 * 1.04]], { radial: 9, steps: 1, round: 0.1 }), cloth);
  s.both((k) => {
    const [e, w] = arm(sx, k), a = b.arm, S = `sh${suffix(k)}`, E = `el${suffix(k)}`, at = (t: number): V => mix(e, w, t), x = k * 0.15, r = 0.02;
    s.put(S, limb([[k * (sx + 0.03), 1.4, -0.004, 0.11 * a], [k * (sx + 0.05), 1.3, -0.014, 0.104 * a], [...e, 0.082 * a + 0.004]], { radial: 9, steps: 1 }), d.sleeves ?? skin);
    if (!d.worn('armor')) {
      // Short sleeves, loose, ending above the elbow.
      s.put(S, limb([[k * (sx - 0.05 * sx / 0.385), 1.475, 0, 0.118 * a + r], [k * (sx + 0.022), 1.41, -0.004, 0.122 * a + r], [k * (sx + 0.05), 1.3, -0.014, 0.112 * a + r + 0.006]], { radial: 9, steps: 1, round: 0.05 }), LINEN);
      s.put(S, limb([[k * (sx + 0.046), 1.322, -0.012, 0.113 * a + r + 0.008], [k * (sx + 0.052), 1.292, -0.015, 0.113 * a + r + 0.011]], { radial: 9, steps: 1, round: 0.05 }), SHADE, { ink: false });
    }
    s.put(E, limb([[...at(-0.02), 0.084 * a + 0.004], [...at(0.3), 0.096 * a], [...at(0.75), 0.066 * a + 0.004], [...at(1), 0.05 * a + 0.008]], { radial: 9, steps: 1 }), skin);
    const H = `hip${suffix(k)}`, K = `knee${suffix(k)}`;
    if (!d.worn('pants')) {
      s.put(H, limb([[k * 0.104, 0.925, 0, 0.088 * g], [k * 0.11, 0.86, 0.004, 0.102 * g + 0.006], [k * 0.112, 0.78, 0.008, 0.108 * g + 0.014], [k * 0.13, 0.575, 0.02, 0.1 * g + 0.024]], { radial: 9, steps: 1, round: 0.05 }), cloth);
      s.put(H, limb([[k * 0.128, 0.6, 0.019, 0.1 * g + 0.026], [k * 0.131, 0.568, 0.021, 0.1 * g + 0.03]], { radial: 9, steps: 1, round: 0.05 }), darker(cloth), { ink: false });
      s.put(H, limb([[k * 0.125, 0.66, 0.017, 0.092 * g], [k * 0.139, 0.52, 0.026, 0.078 * g]], { radial: 9, steps: 1 }), skin);
      s.put(K, ball([k * 0.141, 0.51, 0.034], [0.078 * g, 0.074, 0.078 * g], [0, 0, 0], 9), skin);
    }
    // The shin: out of the shorts, down into the boot. (Trousers without boots go down to the foot.)
    if (!d.worn('pants')) s.put(K, limb([[k * 0.142, 0.48, 0.022, 0.072 * g], ...(d.worn('boots') ? [[k * 0.145, 0.39, -0.003, 0.08 * g] as const] : [[k * 0.146, 0.35, -0.012, 0.085 * g], [k * 0.149, 0.21, -0.008, 0.062 * g], [x, 0.1, 0, 0.05 * g + 0.004]] as const)], { radial: 9, steps: 1 }), skin);
    if (!d.worn('boots')) foot(s, k, x, 0.94 + 0.12 * g, skin, tan);
  });
  if (!hands) return;
  const [, wr] = arm(sx, -1), [el, wl] = arm(sx, 1), [palm, fingers] = d.hands ?? [skin, skin];
  fist(s, wr, palm, fingers, b.hand); open(s, el, wl, palm, fingers, b.hand);
}

const GNOMES = 0xfbb68c, ROSY = 0xe99a6e;
function gnome(s: Sculpt, cloth: number): void {
  // Broad and round: a barrel of a chest over a proud belly.
  const top = limb(([[0.64, 0.006, 0.29, 0.244], [0.76, 0.01, 0.318, 0.252], [0.88, 0, 0.33, 0.224], [0.985, -0.01, 0.205, 0.15]] as const).map(([y, z, w, d]) => [0, y, z, w, d] as const), { radial: 9, steps: 1, round: 0.2 });
  const low = limb([[0, 0.5, 0, 0.27, 0.228], [0, 0.6, 0.014, 0.292, 0.254], [0, 0.7, 0.012, 0.302, 0.254]], { radial: 9, steps: 1, round: 0.2 });
  shirt(s, top, low, [[0.485, 0.322, 0.284], [0.53, 0.304, 0.268], [0.57, 0.288, 0.248]], [0.13, 0.985, 0.085], GNOMES, cloth, 0.034);
  s.put('pelvis', limb([[0, 0.375, 0, 0.27, 0.215], [0, 0.45, 0, 0.292, 0.244], [0, 0.54, 0, 0.27, 0.23]], { radial: 9, steps: 1, round: 0.1 }), cloth);
  s.put('neck', limb([[0, 0.93, -0.01, 0.13, 0.11], [0, 1.0, 0, 0.108, 0.1], [0, 1.09, 0.01, 0.1, 0.096]], { radial: 9, steps: 1 }), GNOMES);
  s.both((k) => {
    const [sh, e, w] = [GNOME[`sh${suffix(k)}`], GNOME[`el${suffix(k)}`], GNOME[`wr${suffix(k)}`]], at = (t: number) => mix(e, w, t), E = `el${suffix(k)}`;
    const S = `sh${suffix(k)}`, H = `hip${suffix(k)}`;
    s.put(S, limb([[k * 0.42, 0.82, -0.006, 0.112], [...e, 0.088]], { radial: 9, steps: 1 }), GNOMES);
    s.put(S, limb([[sh[0] - k * 0.06, sh[1], sh[2], 0.138], [sh[0] + k * 0.03, sh[1] - 0.05, 0, 0.146], [k * 0.446, 0.775, -0.012, 0.136]], { radial: 9, steps: 1, round: 0.05 }), LINEN);
    s.put(S, limb([[k * 0.44, 0.795, -0.01, 0.14], [k * 0.45, 0.768, -0.013, 0.143]], { radial: 9, steps: 1, round: 0.05 }), SHADE, { ink: false });
    s.put(E, limb([[...e, 0.09], [...at(0.4), 0.1], [...at(1), 0.06]], { radial: 9, steps: 1 }), GNOMES);
    s.put(H, limb([[k * 0.138, 0.465, 0, 0.118], [k * 0.146, 0.43, 0.002, 0.138], [k * 0.158, 0.38, 0.006, 0.146], [k * 0.171, 0.262, 0.014, 0.142]], { radial: 9, steps: 1, round: 0.05 }), cloth);
    s.put(H, limb([[k * 0.169, 0.282, 0.013, 0.145], [k * 0.172, 0.256, 0.015, 0.148]], { radial: 9, steps: 1, round: 0.05 }), darker(cloth), { ink: false });
    s.put(`knee${suffix(k)}`, limb([[k * 0.171, 0.3, 0.014, 0.102], [k * 0.176, 0.2, -0.002, 0.106], [k * 0.18, 0.1, 0, 0.078]], { radial: 9, steps: 1 }), GNOMES);
    foot(s, k, k * 0.185, 1.36, GNOMES, ROSY);
  });
  fist(s, GNOME.wrR, GNOMES, GNOMES, 1.2); open(s, GNOME.elL, GNOME.wrL, GNOMES, GNOMES, 1.2);
}

const ears = (s: Sculpt, skin: number) => s.both((k) => void s.put('head', plate((k > 0 ? [[1.83, -0.012], [1.8, 0.022], [1.745, 0.016], [1.735, -0.008], [1.79, -0.032]] : [[1.79, -0.032], [1.735, -0.008], [1.745, 0.016], [1.8, 0.022], [1.83, -0.012]]).map(([y, z]): V => [k * 0.15, y, z]), 0.03), skin));

/** A hero in shirt and shorts, by joint, less what gear covers. (The Elf's head and hands are pieces of his own: elfLook.ts.) */
export function linen(hero: Geared, d: Dressed): Sculpt;
/** (The others have no gear cut for them yet.) */
export function linen(hero: HeroClass): Sculpt;
export function linen(hero: HeroClass, d: Dressed = BARE): Sculpt {
  return hew(() => {
    if (hero === 'gnomewarrior' || hero === 'gnomemechanic') {
      const s = new Sculpt();
      for (const [name, at] of Object.entries(GNOME)) s.bone(name, name === 'head' ? [0, 1.64, 0] : at);
      gnome(s, CLOTH[hero]);
      HEADS[hero](s);
      return s;
    }
    const s = rig(PEOPLE[hero].sx);
    person(s, PEOPLE[hero], CLOTH[hero], d, hero !== 'elf');
    const top = !d.worn('helmet') || d.hair === 'free';
    if (hero === 'knight') {
      if (d.hair !== 'hidden') crop(s, top);
      fringe(s);
      if (top) ears(s, PEOPLE.knight.skin);
    } else if (hero === 'barbarian') barbarianHead(s, { mane: top, tail: d.hair !== 'hidden', plain: true });
    else if (hero !== 'elf') HEADS[hero](s);
    return s;
  });
}
