import * as T from 'three';
import { bowTip, wornShapes, type Boot, type Cape, type GearLook, type Glove, type WornShapes } from '../../game/gearModels';
import { CUIRASSES, type Cuirass } from './cuirasses';
import type { HeroSlot, Rarity } from '../../game/items';
import { heroOutline, inkMaterial, paintMaterial } from '../../player/toon';
import { tailor, type CloakLook, type Point, type Section, type Tailor } from './archer';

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

const CHEST: Section[] = [
  [-221, 168, 134],
  [-105, 188, 142],
  [59, 247, 166],
  [152, 262, 146],
  [205, 186, 112],
  [216, 118, 86, -8],
];
const WAIST: Section[] = [
  [-165, 200, 152],
  [-68, 164, 126],
  [61, 171, 134],
  [142, 183, 131],
];

/** A body of plate: one shell, or bands lapping over each other. */
function shell(t: Tailor, rows: Section[], a: Cuirass): void {
  if (!a.bands) return t.shape(a.main, rows);
  const [bottom, top] = [rows[0][0], rows[rows.length - 1][0]];
  const n = Math.round((top - bottom) / (a.bands[1] * 620));
  for (let i = 0; i < n; i++) {
    const [y0, y1] = [bottom + ((top - bottom) * i) / n, bottom + ((top - bottom) * (i + 1)) / n];
    const [, w0, d0, z0 = 0] = at(rows.map((r) => [r[0], r[1], r[2], r[3] ?? 0]), y0);
    const [, w1, d1, z1 = 0] = at(rows.map((r) => [r[0], r[1], r[2], r[3] ?? 0]), y1);
    t.shape(i % 2 ? a.bands[0] : a.main, [[y0, w0 + 9, d0 + 9, z0], [y1, w1, d1, z1]], 3);
  }
}

export function plateBody(chest: Tailor, waist: Tailor, stones: Tailor, a: Cuirass): void {
  shell(chest, CHEST, a);
  shell(waist, WAIST, a);
  if (a.belt) {
    waist.shape(a.belt[0], [[-92, 182, 142], [-42, 176, 138]]);
    waist.panel(a.belt[1], [[-34, -100, 146], [34, -100, 146], [34, -34, 144], [-34, -34, 144]], 14);
  }
  // The neck: a raised collar, or the plate's rim.
  chest.shape(a.collar ?? a.trim, [[198, 146, 106, -6], [a.collar ? 258 : 226, 106, 84, -10]]);
  chest.shape(a.trim, [[-226, 176, 142], [-196, 178, 144]]);
  for (const s of [-1, 1]) {
    if (a.straps) {
      chest.panel(a.straps, [[s * 96, 34, 172], [s * 138, 34, 158], [s * 150, 214, 104], [s * 108, 220, 112]], 14);
      chest.panel(GOLD, [[s * 92, 54, 180], [s * 142, 54, 164], [s * 142, 98, 158], [s * 92, 98, 174]], 10);
    }
    // The edge under the breast.
    if (!a.bands && !a.stripe) chest.seam([[s * 8, 0, 170], [s * 120, -28, 146], [s * 205, 20, 88]], 5, a.trim);
  }
  if (a.stripe) {
    // Following the plate down.
    for (const [part, rows] of [[chest, CHEST.slice(0, 5)], [waist, WAIST]] as const)
      for (let i = 1; i < rows.length; i++) {
        const [[y0, , z0], [y1, , z1]] = [rows[i - 1], rows[i]];
        const wide = (y: number) => (part === chest ? 28 + 18 * Math.max(0, 1 - Math.abs(y - 60) / 160) : 26);
        part.panel(a.stripe, [[-wide(y0), y0, z0 + 9], [wide(y0), y0, z0 + 9], [wide(y1), y1, z1 + 9], [-wide(y1), y1, z1 + 9]], 16, 0);
      }
  }
  waist.finish('Plate waist');
  if (a.gem) {
    chest.panel(GOLD, [[0, 40, 184], [52, 104, 176], [0, 168, 160], [-52, 104, 176]], 14);
    stones.panel(a.gem, [[0, 60, 190], [34, 104, 184], [0, 148, 172], [-34, 104, 184]], 10, 0);
    stones.finish('Breast stone');
  }
}

/** The shoulder and upper arm over the shirt; `s`: -1 right, 1 left. */
export function plateShoulder(sleeve: Tailor, a: Cuirass, s: number): void {
  if (a.sleeves) sleeve.shape(a.sleeves, [[-240, 98, 94, -22, 58 * s], [-102, 94, 95, -12, 31 * s], [40, 98, 92]]);
  const plates = a.pauldrons;
  if (!plates) {
    sleeve.shape(a.cloth, [[-46, 110, 106, 0, 14 * s, 30], [14, 108, 102, 0, 6 * s, 12], [62, 76, 86, 0, -28 * s], [84, 38, 54, 0, -42 * s]], 5);
    return;
  }
  for (let i = plates[0] - 1; i >= 0; i--) {
    const [x, y] = [(8 + i * 20) * s, -i * 52];
    sleeve.shape(i % 2 ? a.trim : plates[1], [[y - 44, 134 - i * 9, 124 - i * 6, 0, x + 12 * s, 26], [y + 24, 122 - i * 9, 114 - i * 6, 0, x], [y + 74, 78, 80, 0, x - 24 * s], [y + 94, 30, 36, 0, x - 34 * s]], 5);
  }
}

/** Plates over the skirt: two in front, one at each hip. */
function tassets(bone: Bones, mats: Mats, a: Cuirass): void {
  const main = a.tassets!;
  const plate = (joint: string, points: Point[], rim: Point[], c: number) => {
    const t = tailor(bone(joint), mats.fill, mats.ink);
    t.panel(c, points, 16, 5);
    t.seam(rim, 5, a.trim);
    t.finish('Tasset');
  };
  for (const s of [-1, 1]) {
    plate('skirtF', [[s * 8, 34, 92], [s * 168, 28, 66], [s * 196, -110, 110], [s * 104, -186, 140], [s * 14, -110, 128]], [[s * 196, -108, 114], [s * 104, -182, 145], [s * 14, -108, 133]], main);
    const t = tailor(bone(s < 0 ? 'skirtR' : 'skirtL'), mats.fill, mats.ink);
    t.shape(shade(main, 0.88), [[-120, 30, 100, -5, 56 * s, 8], [36, 34, 96, 0, 0]], 5, 8);
    t.shape(a.trim, [[-128, 31, 102, -5, 58 * s, 8], [-112, 32, 102, -5, 55 * s, 8]], 3, 8);
    t.finish('Tasset');
  }
}

// ── Gloves ──────────────────────────────────────────────────────────────────────────────────────

/** Over the forearm, whose hand is at (x, y, z) from the elbow. */
export function cuffs(arm: Tailor, g: Glove, y: number, z: number, x: number): void {
  const top = y + 74 + (((g.long ?? 0.3) - 0.16) / 0.18) * 96;
  const flare = ((g.flare ?? 0.03) - 0.03) * 440;
  const off = (h: number) => z * (0.2 + (0.8 * (-48 - h)) / (-48 - y));
  const row = (h: number, more: number): Section => {
    const k = (h - y) / (-48 - y);
    return [h, 46 + 34 * k + more, 54 + 32 * k + more, off(h), x * (1 - k)];
  };
  arm.shape(0xffedcb, [row(y + 30, -8), row(-98, -8)], 3); // the shirt, down to a short cuff
  arm.shape(g.main, [row(y + 4, -3), row((y + top) / 2, 2), row(top, 4 + flare)], 4, 10);
  arm.shape(g.cuff, [row(top - 34, 9 + flare * 0.8), row(top + 8, 12 + flare)], 4, 10);
  if (g.plates) arm.shape(g.plates, [row(y + 26, 6), row(top - 44, 9 + flare * 0.6)], 4, 8);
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
    if (b.cuff) shin.shape(b.cuff, [row(top - 58, 13), row(top + 10, 20)], 5, 10);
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
      shin.panel(b.plates[0], [front(-420, 34, -1), front(-420, 34, 1), front(-200, 62, 1), front(top, 52, 1), front(top + 46, 0, 1), front(top, 52, -1), front(-200, 62, -1)], 18);
      shin.seam([front(-415, 0, 1), front(-200, 0, 1), front(top + 40, 0, 1)].map(([x, y, z]) => [x, y, z + 4] as Point), 8, b.plates[1]);
      shin.shape(b.plates[1], [row(top - 42, 10), row(top - 8, 14)], 4, 10);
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

function setOn(joint: T.Object3D, shapes: WornShapes, mats: Mats, move: T.Matrix4 | ((p: T.Vector3) => void), name: string): void {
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

const matrix = (to: readonly [number, number, number], size: number | readonly [number, number, number], turn: readonly [number, number, number] = [0, 0, 0]) =>
  new T.Matrix4().compose(new T.Vector3(...to), new T.Quaternion().setFromEuler(new T.Euler(...turn)), typeof size === 'number' ? new T.Vector3(size, size, size) : new T.Vector3(...size));

/** How each picture's helmet sits (height of its rim above the neck, and size). */
const HELMETS: readonly (readonly [y: number, size: number])[] = [[0.232, 0.45], [0.118, 0.575], [0.236, 0.46], [0.236, 0.54], [0.262, 0.58], [0.222, 0.46], [0.118, 0.575], [0.175, 0.5], [0.236, 0.4], [0.175, 0.5]];

/** Where a necklace lies: down from the nape, over the shoulder and onto the chest, (y, z) by the way along it. */
const NECKLACE = new T.CatmullRomCurve3([new T.Vector3(0, 0.262, -0.1), new T.Vector3(0, 0.244, 0.02), new T.Vector3(0, 0.17, 0.142), new T.Vector3(0, 0.09, 0.182), new T.Vector3(0, -0.02, 0.184)]);

/** Everything that isn't cut from cloth. */
export function hangGear(bone: Bones, mats: Mats, gear: Worn): void {
  const put = (joint: string, look: WornLook, move: T.Matrix4 | ((p: T.Vector3) => void), name: string) => setOn(bone(joint), wornShapes(look, look.rarity), mats, move, name);
  const plate = lookFor(gear.armor, CUIRASSES);
  if (plate?.tassets) tassets(bone, mats, plate);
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
  if (offhand.n === 3) put('chest', offhand, matrix([-0.02, 0.05, -0.27], 0.55, [0, Math.PI, 0]), 'Worn quiver');
  else if (offhand.n === 4) put('elL', offhand, matrix([0.1, -0.13, 0.02], 0.44, [0, Math.PI / 2, 0]), 'Worn buckler');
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
