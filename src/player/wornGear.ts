import * as T from 'three';
import { bowTip, wornShapes, type Boot, type Cape, type GearLook, type Glove, type WornShapes } from '../game/gearModels';
import { CUIRASSES, capSleeve, type Cuirass } from '../game/cuirasses';
import type { HeroSlot, Rarity } from '../game/items';
import { heroOutline, inkMaterial, paintMaterial } from './toon';
import { tailor, type CloakLook, type Point, type Section, type Tailor } from './archer';
import { TIE } from './archerPortrait';

/**
 * The gear he wears, on the Elf. What's cut like clothes (armour, gloves, boots, capes) is tailored to
 * him from the same table as the model on the ground; the rest (helmets, belts, jewellery, what's
 * carried) is that model itself, sized and set on its joint. Tailored shapes are in millimetres, in
 * their joint's rest space (see archer.ts).
 */
export type WornLook = GearLook & { rarity: Rarity };
export type Worn = Partial<Record<HeroSlot, WornLook>>;

export interface Mats {
  fill: T.Material;
  /** Round shapes that carry a thickness of their own (tailored ones), and round the rest. */
  ink: T.Material;
  line: T.Material;
  /** What shines by itself. */
  shine: T.Material;
}
export const materials = (): Mats => ({ fill: paintMaterial(), ink: inkMaterial(), line: heroOutline(), shine: new T.MeshBasicMaterial({ vertexColors: true }) });

export const lookFor = <C>(worn: WornLook | undefined, cuts: readonly C[]): C | null => (worn ? (cuts[worn.n - 1] ?? cuts[0]) : null);

const GOLD = 0xf2b83c;
const color = new T.Color();
const shade = (c: number, k: number) => color.set(c).multiplyScalar(k).getHex();

/** Between two rows of a table [y, …values], ordered upwards. */
function at(rows: readonly (readonly number[])[], y: number): number[] {
  const i = Math.max(1, rows.findIndex((r, k) => k > 0 && r[0] >= y));
  const [a, b] = [rows[i - 1], rows[i]];
  const k = T.MathUtils.clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  return a.map((v, j) => (j ? v + (b[j] - v) * k : y));
}

// ── Armour ──────────────────────────────────────────────────────────────────────────────────────

/** The shoulder and upper arm over the shirt; `s`: -1 right, 1 left. */
export function plateShoulder(sleeve: Tailor, a: Cuirass, s: number): void {
  if (a.sleeves) sleeve.shape(a.sleeves, [[-240, 98, 94, -22, 58 * s], [-102, 94, 95, -12, 31 * s], [40, 98, 92]]);
  if (a.shoulder) a.shoulder(sleeve, s);
  else capSleeve(sleeve, s, a.cloth);
}

/** Its breast, back and belly. */
export function plateBody(chest: Tailor, waist: Tailor, a: Cuirass): void {
  a.body(chest, waist);
  waist.finish('Plate waist');
}

/** Plates over the skirt. */
function tassets(bone: Bones, mats: Mats, a: Cuirass): void {
  for (const s of [-1, 1]) {
    const [front, side] = [tailor(bone('skirtF'), mats.fill, mats.ink), tailor(bone(s < 0 ? 'skirtR' : 'skirtL'), mats.fill, mats.ink)];
    a.hips!(front, side, s);
    front.finish('Tasset');
    side.finish('Tasset');
  }
}

// ── Gloves ──────────────────────────────────────────────────────────────────────────────────────

/** Over the forearm, whose hand is at (x, y, z) from the elbow; `under`: the shirt's colour, or his skin's. */
export function cuffs(arm: Tailor, g: Glove, y: number, z: number, x: number, under = 0xffedcb): void {
  const top = y + 74 + (((g.long ?? 0.3) - 0.16) / 0.18) * 96;
  const flare = ((g.flare ?? 0.03) - 0.03) * 440;
  const off = (h: number) => z * (0.2 + (0.8 * (-48 - h)) / (-48 - y));
  const row = (h: number, more: number): Section => {
    const k = (h - y) / (-48 - y);
    return [h, 46 + 34 * k + more, 54 + 32 * k + more, off(h), x * (1 - k)];
  };
  arm.shape(under, [row(y + 30, -8), row(-98, -8)], 3); // the shirt, down to a short cuff
  arm.shape(g.main, [row(y + 4, -3), row((y + top) / 2, 2), row(top, 4 + flare)], 4, 10);
  arm.shape(g.cuff, [row(top - 34, 9 + flare * 0.8), row(top + 8, 12 + flare)], 4, 10);
  if (g.plates) {
    // Bands lapping up the arm, or one long plate; each edged.
    const [from, to, n] = [y + 14, top + 2, g.bands || 1];
    for (let i = 0; i < n; i++) {
      const [a, b] = [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n];
      const wide = (h: number) => 9 + (flare * (h - from)) / (to - from);
      arm.shape(g.plates, [row(a, wide(a)), row(b - 10, wide(b) + 6)], 4, 8);
      arm.shape(g.edge ?? g.plates, [row(b - 14, wide(b) + 7), row(b + 2, wide(b) + 9)], 3, 8);
    }
  }
  if (g.straps)
    for (const h of [top - 74, top - 118].slice(0, (g.long ?? 0.3) > 0.25 ? 2 : 1)) arm.shape(g.straps[0], [row(h, 12), row(h + 20, 12)], 3, 10);
  if (g.wraps) for (let i = 0; i < 3; i++) arm.shape(i % 2 ? shade(g.wraps, 0.86) : g.wraps, [row(y + 16 + i * 30, 9), row(y + 40 + i * 30, 9)], 3, 10);
}

// ── Boots ───────────────────────────────────────────────────────────────────────────────────────

/** Half-width, depth and place of the lower leg at each height. */
const SHIN = [
  [-440, 54, 55, -31, 10],
  [-360, 51, 57, -31, 9],
  [-190, 78, 79, -21, 7],
  [-97, 76, 76, -10, 3],
  [0, 76, 78, 0, 0],
] as const;

/** The boot's leg (on the shin) and its foot (on the ankle); `s`: -1 right, 1 left. */
export function footwear(shin: Tailor | null, foot: Tailor | null, b: Boot, hose: number, s: number): void {
  const row = (h: number, more: number): Section => {
    const [, w, d, z, x] = at(SHIN, h);
    return [h, w + more, d + more, z, x * s];
  };
  if (shin) {
    const top = -262 + (((b.tall ?? 0.45) - 0.32) / 0.36) * 180;
    shin.shape(hose, [row(-430, -8), row(-190, -10), row(-90, -9)], 3);
    shin.shape(b.main, [row(-436, 2), row(-360, 2), row(Math.max(-340, (top - 360) / 2), 2), row(top, 5)], 5, 10);
    if (b.cuff) shin.shape(b.cuff, [row(top - (b.points ? 66 : 58), b.points ? 26 : 15), row(top + 10, 18)].map((r): Section => (b.points && r[0] < top ? [r[0], r[1], r[2], r[3], r[4], 34] : r)), 5, 10);
    for (let i = 0; i < (b.straps?.[0] ?? 0); i++) {
      const h = -396 + i * 62;
      shin.shape(b.straps![1], [row(h, 11), row(h + 26, 11)], 3, 10);
      const [, , d, z, x] = at(SHIN, h);
      shin.panel(b.straps![2], [[x * s - 20, h - 6, z + d + 16], [x * s + 20, h - 6, z + d + 16], [x * s + 20, h + 32, z + d + 16], [x * s - 20, h + 32, z + d + 16]], 10);
    }
    if (b.wraps) for (let i = 0; i < 3; i++) shin.shape(i % 2 ? shade(b.wraps, 0.86) : b.wraps, [row(-420 + i * 44, 9), row(-388 + i * 44, 10)], 3, 10);
    if (b.laces)
      for (let h = -400; h < top - 70; h += 36)
        for (const k of [-1, 1]) {
          const [, , d, z, x] = at(SHIN, h + 15);
          shin.seam([[x * s - 26 * k, h, z + d + 3], [x * s + 26 * k, h + 30, z + d + 3]], 5, b.laces);
        }
    if (b.plates) {
      const front = (h: number, w: number, side: number): Point => {
        const [, , d, z, x] = at(SHIN, h);
        return [x * s + w * side, h, z + d + 18 - w * 0.35];
      };
      const [metal, rim] = b.plates;
      const inner = ([x, y, z]: Point): Point => [x, y, z + 7];
      if (b.bands) {
        for (let i = 0; i < 3; i++) {
          const [a, c] = [-424 + ((top + 424) * i) / 3, -424 + ((top + 424) * (i + 1)) / 3];
          shin.shape(metal, [row(a, 10), row(c - 8, 15)], 4, 10);
          shin.shape(rim, [row(c - 14, 16), row(c + 2, 18)], 3, 10);
        }
      } else {
        const outline = (k: number, end: number): Point[] => [front(-420 + end, 40 * k, -1), front(-420 + end, 40 * k, 1), front(-200, 66 * k, 1), front(top, 58 * k, 1), front(top + 56 - end * 1.6, 0, 1), front(top, 58 * k, -1), front(-200, 66 * k, -1)];
        shin.panel(rim, outline(1, 0), 20);
        shin.panel(metal, outline(0.72, 14).map(inner), 8, 0);
      }
      shin.shape(rim, [row(top - 14, 9), row(top + 6, 12)], 4, 10);
    }
  }
  if (foot) {
    foot.shape(b.main, [[-92, 74, 151, 82, 20 * s], [-59, 77, 113, 50, 11 * s], [-3, 56, 72, 4], [51, 54, 52]], 5, 10);
    foot.shape(b.sole, [[-100, 76, 154, 82, 20 * s], [-85, 78, 157, 82, 20 * s]], 3, 10);
    if (b.toe) foot.shape(b.toe, [[-90, 70, 74, 168, 24 * s], [-60, 62, 58, 150, 21 * s], [-42, 28, 30, 130, 18 * s]], 4, 9);
    if (b.curl) foot.shape(b.main, [[-88, 30, 40, 214, 24 * s], [-48, 20, 26, 250, 26 * s], [-6, 13, 14, 262, 27 * s], [22, 3, 4, 238, 26 * s]], 4, 8);
    if (b.plates) for (const [i, z] of [168, 122, 78].entries()) foot.shape(i % 2 ? b.plates[1] : b.plates[0], [[-86, 78 - i, 68, z, (22 - i * 4) * s], [-56 + i * 14, 66, 56, z - 12, (19 - i * 4) * s], [-34 + i * 18, 26, 28, z - 24, (16 - i * 4) * s]], 4, 9);
  }
}

// ── Capes ───────────────────────────────────────────────────────────────────────────────────────

/** Its layers, for makeCloak. */
export function cloakLayers(c: Cape): CloakLook[] {
  const hem = (jag: number, slant = 0) => Array.from({ length: 9 }, (_, i) => (i % 2 ? -1 : 1) * jag * 520 + slant * (i / 4 - 1) * 520);
  const length = (c.length ?? 1.05) / 1.05;
  const width = 1.16 * ((c.wide ?? 0.5) / 0.5) ** 0.5;
  const layers: CloakLook[] = [{ outside: c.cloth, fold: shade(c.cloth, 0.78), lining: c.lining, border: c.trim ?? shade(c.cloth, 1.18), hem: hem(c.jag ?? 0.02, c.slant), width, length }];
  if (c.mantle) layers.push({ outside: c.mantle[0], fold: shade(c.mantle[0], 0.8), lining: shade(c.mantle[0], 0.6), border: c.trim ?? shade(c.mantle[0], 1.12), hem: hem(c.mantle[2]), width: width * 1.05, length: c.mantle[1], lift: 30 });
  return layers;
}

/** What of a cape is on the chest: its collar with the clasp, and a hood lying on the back. */
export function shoulderCape(chest: Tailor, c: Cape): void {
  const cloth = c.mantle?.[0] ?? c.cloth;
  chest.shape(cloth, [[168, 252, 142, -14], [208, 192, 124, -14], [250, 116, 98, -18]], 5, 14);
  if (c.trim) chest.shape(c.trim, [[240, 128, 102, -18], [258, 114, 96, -18]], 3, 14);
  const at = 124;
  chest.panel(c.clasp ?? GOLD, [[0, 172, at], [30, 200, at - 4], [0, 230, at - 14], [-30, 200, at - 4]], 18);
  if (c.hood) chest.shape(shade(c.cloth, 0.92), [[96, 60, 40, -150], [170, 150, 78, -142], [250, 158, 84, -138], [292, 118, 56, -146]], 5);
}

// ── Set on a joint ──────────────────────────────────────────────────────────────────────────────

type Bones = (name: string) => T.Object3D;

export function setOn(joint: T.Object3D, shapes: WornShapes, mats: Mats, move: T.Matrix4 | ((p: T.Vector3) => void), name: string): void {
  const v = new T.Vector3();
  const place = (g: T.BufferGeometry) => {
    if (move instanceof T.Matrix4) return g.applyMatrix4(move);
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      move(v.fromBufferAttribute(p, i));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  };
  const group = new T.Group();
  group.name = name;
  for (const [geo, mat] of [[shapes.paint, mats.fill], [shapes.glow, mats.shine], [shapes.ink, mats.line]] as const) {
    if (!geo) continue;
    const mesh = new T.Mesh(place(geo), mat);
    if (mat === mats.line) mesh.userData.outline = true;
    else mesh.castShadow = true;
    group.add(mesh);
  }
  joint.add(group);
}

export const matrix = (to: readonly [number, number, number], size: number | readonly [number, number, number], turn: readonly [number, number, number] = [0, 0, 0]) =>
  new T.Matrix4().compose(new T.Vector3(...to), new T.Quaternion().setFromEuler(new T.Euler(...turn)), typeof size === 'number' ? new T.Vector3(size, size, size) : new T.Vector3(...size));

/** How each picture's helmet sits (height of its rim above the neck, and size). */
const HELMETS: readonly (readonly [y: number, size: number])[] = [[0.232, 0.45], [0.118, 0.575], [0.272, 0.47], [0.246, 0.54], [0.276, 0.56], [0.222, 0.46], [0.118, 0.575], [0.2, 0.5], [0.236, 0.4], [0.2, 0.5], [0.2, 0.5], [0.2, 0.5], [0.2, 0.5], [0.2, 0.5], [0.2, 0.5], [0.236, 0.42]];

/** Off-hand things that are quivers: worn on the back, in place of his own. */
export const QUIVERS = new Set([3, 8, 9]);

/** Under a hood all his hair is tucked away; out of a closed helmet the ponytail comes below the neck guard. */
export const HOODS = new Set([2, 7]);
/** Circlets: all his hair is seen. */
export const CIRCLETS = new Set([9, 16]);
/** Off-hand things that are shields, held on the left arm. */
export const BUCKLERS = new Set([4, 7]);
const CLOSED = new Set([8, 10, 11, 12, 13, 14, 15]);
/** How far (mm) his head reaches under either: the hair's band and the tips of his ears are pressed in. */
const UNDER = { side: 148, back: -165 };
const pressed = new WeakMap<T.BufferGeometry, T.BufferGeometry>();
function press(own: T.BufferGeometry): T.BufferGeometry {
  let g = pressed.get(own);
  if (g) return g;
  g = own.clone();
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setXYZ(i, T.MathUtils.clamp(p.getX(i), -UNDER.side, UNDER.side), p.getY(i), Math.max(UNDER.back, p.getZ(i)));
  pressed.set(own, g);
  return g;
}

function hair(head: T.Object3D, helmet: number): void {
  const [tail, locks, skull] = ['ponytail', 'Hair locks', 'Head'].map((name) => head.getObjectByName(name));
  const [hood, closed] = [HOODS.has(helmet), CLOSED.has(helmet)];
  if (locks) locks.visible = !hood;
  if (tail) {
    tail.visible = !hood;
    tail.position.set(...TIE);
    if (closed) tail.position.y = -0.05;
  }
  // (The head and its outline; its own shape is kept for when the helmet comes off.)
  skull?.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const own: T.BufferGeometry = (o.userData.own ??= o.geometry);
    o.geometry = hood || closed ? press(own) : own;
  });
}

/** Where a necklace lies: down from the nape, over the shoulder and onto the chest, (y, z) by the way along it. */
const NECKLACE = new T.CatmullRomCurve3([new T.Vector3(0, 0.262, -0.1), new T.Vector3(0, 0.244, 0.02), new T.Vector3(0, 0.17, 0.142), new T.Vector3(0, 0.09, 0.182), new T.Vector3(0, -0.02, 0.184)]);

/** Everything that isn't cut from cloth. `hips`: with the armour's plates over the skirt. */
export function hangGear(bone: Bones, mats: Mats, gear: Worn, hips = true): void {
  const put = (joint: string, look: WornLook, move: T.Matrix4 | ((p: T.Vector3) => void), name: string) => setOn(bone(joint), wornShapes(look, look.rarity), mats, move, name);
  const plate = lookFor(gear.armor, CUIRASSES);
  if (hips && plate?.hips) tassets(bone, mats, plate);
  hair(bone('head'), gear.helmet?.n ?? 0);
  if (gear.helmet) {
    const [y, size] = HELMETS[gear.helmet.n - 1] ?? HELMETS[0];
    put('head', gear.helmet, matrix([0, y, -0.004], size), 'Helmet');
  }
  if (gear.belt) put('pelvis', gear.belt, matrix([0, 0.066, 0.004], [0.445, 0.475, 0.49]), 'Worn belt');
  if (gear.amulet) {
    const out = gear.armor ? 0.022 : 0.006;
    put('chest', gear.amulet, (p) => {
      const along = T.MathUtils.clamp((0.38 - p.y) / 1.1, 0, 1);
      const c = NECKLACE.getPoint(along);
      const t = NECKLACE.getTangent(along);
      p.set(p.x * 0.36, c.y - t.z * -0.36 * p.z, c.z + out * Math.min(1, along * 3) - t.y * 0.36 * p.z);
    }, 'Worn amulet');
  }
  const { ring, ring2, offhand } = gear;
  if (ring) put('wrR', ring, matrix([0.0, -0.022, 0.044], 0.1, [0.5, 0, Math.PI / 2]), 'Worn ring');
  if (ring2) put('wrL', ring2, matrix([0.008, -0.06, 0.012], 0.1, [-Math.PI / 2, 0, 0]), 'Worn ring');
  if (!offhand) return;
  if (QUIVERS.has(offhand.n)) put('chest', offhand, matrix([-0.02, 0.05, -0.27], 0.55, [0, Math.PI, 0]), 'Worn quiver');
  else if (BUCKLERS.has(offhand.n)) put('elL', offhand, matrix([0.1, -0.13, 0.02], 0.44, [0, Math.PI / 2, 0]), 'Worn buckler');
  // A knife hangs at the hip, point down.
  else put('pelvis', offhand, matrix([0.212, 0.03, 0.03], 0.6, [0.35, Math.PI / 2, Math.PI]), 'Worn knife');
}

// ── In the hand ─────────────────────────────────────────────────────────────────────────────────

/** The string's place and half its length, in the old rig's units (the shot is made for it). */
const STRING = { x: -0.13, half: 1.97 };
/** Size (m per unit) of the other weapons. */
const HELD = { onehand: 0.82, twohand: 0.78, staff: 0.82 } as const;

let held: Mats | null = null;

/** His own weapon as it looks, grip at the origin, pointing up; `unit`: metres in one of the group's units. */
export function heldWeapon(look: WornLook, unit: number): T.Group {
  const mats = (held ??= materials());
  const holder = new T.Group();
  if (look.key !== 'bow') {
    setOn(holder, wornShapes(look, look.rarity), mats, matrix([0, 0, 0], HELD[look.key as keyof typeof HELD] / unit), 'weapon');
    return holder;
  }
  const { x, y } = bowTip(look.n);
  setOn(holder, wornShapes(look, look.rarity), mats, matrix([STRING.x - x * 0.85, 0, 0], [0.85, STRING.half / y, 1.45]), 'weapon');
  const string = new T.CylinderGeometry(0.01, 0.01, STRING.half * 2, 4, 2, true).translate(STRING.x, 0, 0);
  string.setAttribute('color', new T.Float32BufferAttribute(new Array(string.getAttribute('position').count * 3).fill(0.85), 3));
  const mesh = new T.Mesh(string, mats.fill);
  mesh.name = 'worn_bowstring';
  holder.add(mesh);
  return holder;
}
