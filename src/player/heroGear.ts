import * as T from 'three';
import { BOOT_CUTS, CAPE_CUTS, GLOVE_CUTS, wornShapes } from '../game/gearModels';
import { CUIRASSES } from '../game/cuirasses';
import { LEGGINGS, kneeOf, thighOf } from '../game/leggings';
import { makeCloak, tailor, type Wardrobe } from './archer';
import { CLOAKS, dressed, hangAll, type Outfit } from './heroLooks';
import { suffix, type Dressed } from './shapes';
import { BUCKLERS, CIRCLETS, HOODS, cloakLayers, cuffs, footwear, hangGear, lookFor, materials, matrix, plateBody, plateShoulder, setOn, shoulderCape, type Mats, type Worn } from './wornGear';

/**
 * The gear the Knight and the Barbarian wear. It's cut for the Elf (wornGear.ts); they stand on the same joints, so each
 * piece only has to be made wider for them. Where gear is worn, their own clothes are left out (`Dressed`).
 */
export type Geared = 'knight' | 'barbarian';
export const isGeared = (h: string | undefined): h is Geared => h === 'knight' || h === 'barbarian';

/** How much bigger than the Elf's a piece is on each joint: across, up, deep; then how far (m) it's moved out ahead. */
type Fit = readonly [number, number, number, number?];
const FITS: Record<Geared, Record<string, Fit>> = {
  knight: { chest: [1.12, 1, 1.1], spine: [1.1, 1, 1.08], pelvis: [1.02, 1, 1.02], skirtF: [1, 1, 1, 0.055], sh: [1.12, 1, 1.12], el: [1.1, 1, 1.1], hip: [1.12, 1, 1.12], knee: [1.12, 1, 1.12], ankle: [1.12, 1, 1.05], cape: [1.14, 1, 1], head: [1.03, 1.03, 1.03] },
  barbarian: { chest: [1.24, 1, 1.18], spine: [1.14, 1, 1.12], pelvis: [1.1, 1, 1.1], skirtF: [1.1, 1, 1.1, 0.02], sh: [1.42, 1.04, 1.42], el: [1.34, 1, 1.34], hip: [1.16, 1, 1.16], knee: [1.18, 1, 1.18], ankle: [1.2, 1, 1.08], cape: [1.24, 1, 1], head: [1.06, 1.04, 1.06] },
};
const OUT: Record<Geared, number> = { knight: 1.3, barbarian: 1.2 };
const SKIN = 0xf3b88a;
const MAIL = 0x3a3d49;

/** `outfit`: his own look, already on him (heroLooks.ts). */
export function heroWardrobe(model: T.Object3D, hero: Geared, outfit: Outfit): Wardrobe {
  const bone = (name: string) => model.getObjectByName(name)!;
  const mats: Mats = { ...materials(), fill: outfit.fill, line: outfit.ink };
  const own = outfit.parts;
  const ownShield = outfit.shield ? [...outfit.shield.children] : [];
  /** What's on him in place of his own, to throw away when he changes. */
  let made: T.Object3D[] = [];
  let cloaks: ((time: number, move: number) => void)[] = [];

  /** Hangs what `make` makes, sized for him. */
  const add = (make: () => void, fitted = true) => {
    const had = new Set<T.Object3D>();
    model.traverse((o) => void had.add(o));
    make();
    const fresh: T.Object3D[] = [];
    model.traverse((o) => {
      if (!had.has(o) && had.has(o.parent!)) fresh.push(o);
      if (!had.has(o) && o instanceof T.Mesh && !o.userData.outline) o.castShadow = true;
    });
    for (const o of fresh) {
      const joint = o.parent!.name;
      const fit = FITS[hero][joint] ?? FITS[hero][joint.replace(/[LR]$/, '')];
      if (!fitted || !fit) continue;
      const size = new T.Vector3(fit[0], fit[1], fit[2]);
      o.scale.multiply(size);
      o.position.multiply(size);
      o.position.z += fit[3] ?? 0;
    }
    made.push(...fresh);
  };
  const ownCloak = () => {
    cloaks = CLOAKS[hero].map((c) => makeCloak(bone('cape'), mats.fill, mats.line, c));
  };
  add(ownCloak, false);

  return {
    sway: (time, move) => cloaks.forEach((sway) => sway(time, move)),
    wear(gear) {
      for (const o of made) {
        o.removeFromParent();
        o.traverse((m) => m instanceof T.Mesh && m.geometry.dispose());
      }
      made = [];
      for (const o of own) o.visible = false;
      const plate = lookFor(gear.armor, CUIRASSES);
      const glove = lookFor(gear.gloves, GLOVE_CUTS);
      const cape = lookFor(gear.cape, CAPE_CUTS);
      const helmet = gear.helmet?.n;
      const d: Dressed = {
        worn: (slot) => !!gear[slot],
        cloth: plate?.cloth,
        sleeves: plate?.sleeves,
        hands: glove ? [glove.main, glove.short ? (hero === 'knight' ? MAIL : SKIN) : (glove.plates ?? glove.main)] : undefined,
        hair: helmet && CIRCLETS.has(helmet) ? 'free' : helmet && HOODS.has(helmet) ? 'hidden' : undefined,
      };
      if (COVERS.some((slot) => gear[slot])) add(() => hangAll(model, dressed(hero, d), mats.fill, mats.line), false);
      else for (const o of own) o.visible = true;

      if (cape) add(() => (cloaks = cloakLayers(cape).map((c) => makeCloak(bone('cape'), mats.fill, mats.ink, c))));
      else add(ownCloak, false);
      const shield = !!gear.offhand && BUCKLERS.has(gear.offhand.n) && !!outfit.shield;
      add(() => cut(bone, mats, gear, hero));
      // (His kilt hangs over the armour's own plates; a pair of trousers leaves them to be seen.)
      add(() => hangGear(bone, mats, shield ? { ...gear, offhand: undefined } : gear, hero === 'knight' || !!gear.pants));
      // (Their own chests stand out further than any armour cut for the Elf: a necklace lies on top.)
      const necklace = gear.armor ? null : made.find((o) => o.name === 'Worn amulet');
      if (necklace) necklace.scale.z *= OUT[hero];
      // Another shield goes where his own is, so that he blocks and bashes with it.
      for (const o of ownShield) o.visible = !shield;
      if (shield) add(() => setOn(outfit.shield!, wornShapes(gear.offhand!, gear.offhand!.rarity), mats, matrix([0, 0, 0.02], 0.56), 'Worn shield'), false);
    },
  };
}

/** The gear that takes the place of something of theirs. */
const COVERS = ['helmet', 'armor', 'cape', 'belt', 'gloves', 'pants', 'boots'] as const;

/** What's cut like clothes, in the Elf's measures. */
function cut(bone: (name: string) => T.Object3D, mats: Mats, gear: Worn, hero: Geared): void {
  const on = (joint: string) => tailor(bone(joint), mats.fill, mats.ink);
  const plate = lookFor(gear.armor, CUIRASSES);
  const glove = lookFor(gear.gloves, GLOVE_CUTS);
  const boot = lookFor(gear.boots, BOOT_CUTS);
  const cape = lookFor(gear.cape, CAPE_CUTS);
  const pants = lookFor(gear.pants, LEGGINGS);
  if (plate || cape) {
    const chest = on('chest');
    if (plate) plateBody(chest, on('spine'), plate);
    if (cape) shoulderCape(chest, cape);
    chest.finish('Worn chest');
  }
  if (pants) {
    const hips = on('pelvis');
    hips.shape(pants.cloth, [[-93, 189, 124], [14, 189, 130], [79, 158, 122]]);
    hips.finish('Worn waist');
  }
  for (const s of [-1, 1]) {
    const side = suffix(s);
    if (plate) {
      const sleeve = on(`sh${side}`);
      plateShoulder(sleeve, plate, s);
      sleeve.finish('Worn shoulder');
    }
    if (glove) {
      const arm = on(`el${side}`);
      cuffs(arm, glove, s < 0 ? -230 : -250, s < 0 ? 160 : 80, s < 0 ? 20 : 10, hero === 'knight' ? MAIL : SKIN);
      arm.finish('Worn cuff');
    }
    if (pants) {
      const leg = on(`hip${side}`);
      thighOf(leg, pants, s);
      leg.finish('Worn thigh');
    }
    if (pants || boot) {
      const shin = on(`knee${side}`);
      if (pants) kneeOf(shin, pants, s);
      if (boot) footwear(shin, null, boot, pants?.cloth ?? (hero === 'knight' ? MAIL : 0x3b2c28), s);
      shin.finish('Worn shin');
    }
    if (boot) {
      const foot = on(`ankle${side}`);
      footwear(null, foot, boot, 0, s);
      foot.finish('Worn boot');
    }
  }
}
