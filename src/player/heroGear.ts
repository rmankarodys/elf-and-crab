import * as T from 'three';
import type { HeroClass } from '../game/heroes';
import { BOOT_CUTS, CAPE_CUTS, GLOVE_CUTS, wornShapes } from '../game/gearModels';
import { CUIRASSES } from '../game/cuirasses';
import { LEGGINGS, hemOf, kneeOf, thighOf } from '../game/leggings';
import { hands, makeCloak, quiver, tailor } from './archer';
import { plainElf } from './archerPortrait';
import type { ElfLook } from './elfLook';
import { elfinPart, hangAll, type Outfit } from './heroLooks';
import { linen, skinOf } from './linen';
import { suffix, type Dressed } from './shapes';
import { BUCKLERS, CIRCLETS, GOLD, HOODS, QUIVERS, cloakLayers, cuffs, footwear, hangGear, lookFor, materials, matrix, plateBody, plateShoulder, setOn, shoulderCape, type Mats, type Worn } from './wornGear';

/**
 * What a hero has on: the gear he wears, and in every slot left empty his linen (linen.ts). Gear is cut for the Elf (wornGear.ts);
 * the Knight and the Barbarian stand on the same joints, so each piece only has to be made wider for them.
 */
export type Geared = 'elf' | 'knight' | 'barbarian';
export const isGeared = (h: string | undefined): h is Geared => h === 'elf' || h === 'knight' || h === 'barbarian';

/** How much bigger than the Elf's a piece is on each joint: across, up, deep; then how far (m) it's moved out ahead. */
type Fit = readonly [number, number, number, number?];
const FITS: Record<Exclude<Geared, 'elf'>, Record<string, Fit>> = {
  knight: { chest: [1.12, 1, 1.1], spine: [1.1, 1, 1.08], pelvis: [1.02, 1, 1.02], skirtF: [1, 1, 1, 0.055], sh: [1.12, 1, 1.12], el: [1.1, 1, 1.1], hip: [1.12, 1, 1.12], knee: [1.12, 1, 1.12], ankle: [1.12, 1, 1.05], cape: [1.14, 1, 1], head: [1.03, 1.03, 1.03] },
  barbarian: { chest: [1.24, 1, 1.18], spine: [1.14, 1, 1.12], pelvis: [1.1, 1, 1.1], skirtF: [1.1, 1, 1.1, 0.02], sh: [1.42, 1.04, 1.42], el: [1.34, 1, 1.34], hip: [1.16, 1, 1.16], knee: [1.18, 1, 1.18], ankle: [1.2, 1, 1.08], cape: [1.24, 1, 1], head: [1.06, 1.04, 1.06] },
};
/** Over the loose shirt some pieces are wider than over armour: a cape's collar, the cloak (moved back, in m), a belt, a hood, and a necklace by hero. */
const OVER_SHIRT: Record<string, Fit> = { 'Worn chest': [1.1, 1, 1.16], Cloak: [1.06, 1, 1, -0.045], 'Worn belt': [1.08, 1, 1.12] };
const NECKLACE: Record<Geared, number> = { elf: 1, knight: 1.3, barbarian: 1.2 };

export interface Wardrobe {
  /** The cloak's movement, to call every frame. */
  sway(time: number, move: number): void;
  /** Dresses him in his gear, over his linen. */
  wear(gear: Worn): void;
}

/** `outfit`: his own clothes, already on him; they come off for good with the first `wear`. `look`: the Elf's own pieces. */
export function heroWardrobe(model: T.Object3D, hero: Geared, outfit: Outfit, look?: ElfLook): Wardrobe {
  const bone = (name: string) => model.getObjectByName(name)!;
  const mats: Mats = { ...materials(), fill: outfit.fill, line: outfit.ink };
  const ownShield = outfit.shield ? [...outfit.shield.children] : [];
  /** What's on him, to throw away when he changes. */
  let made: T.Object3D[] = [];
  let cloaks: ((time: number, move: number) => void)[] = [];

  /** Hangs what `make` makes. `cutForElf`: to be sized for the others. */
  const add = (make: () => void, cutForElf = true) => {
    const had = new Set<T.Object3D>();
    model.traverse((o) => void had.add(o));
    make();
    const fresh: T.Object3D[] = [];
    model.traverse((o) => {
      if (!had.has(o) && had.has(o.parent!)) fresh.push(o);
      if (!had.has(o) && o instanceof T.Mesh && !o.userData.outline) o.castShadow = true;
    });
    for (const o of fresh) {
      if (hero === 'elf') {
        elfinPart(o.parent!, o);
        continue;
      }
      const joint = o.parent!.name;
      const fit = FITS[hero][joint] ?? FITS[hero][joint.replace(/[LR]$/, '')];
      if (!cutForElf || !fit) continue;
      const size = new T.Vector3(fit[0], fit[1], fit[2]);
      o.scale.multiply(size);
      o.position.multiply(size);
      o.position.z += fit[3] ?? 0;
    }
    made.push(...fresh);
  };

  return {
    sway: (time, move) => cloaks.forEach((sway) => sway(time, move)),
    wear(gear) {
      for (const o of outfit.parts.splice(0)) o.removeFromParent();
      if (hero === 'elf') plainElf(bone('head'));
      for (const o of made) {
        o.removeFromParent();
        o.traverse((m) => m instanceof T.Mesh && m.geometry.dispose());
      }
      made = [];
      const plate = lookFor(gear.armor, CUIRASSES);
      const glove = lookFor(gear.gloves, GLOVE_CUTS);
      const cape = lookFor(gear.cape, CAPE_CUTS);
      const helmet = gear.helmet?.n;
      const skin = skinOf(hero);
      const d: Dressed = {
        worn: (slot) => !!gear[slot],
        cloth: plate?.cloth,
        sleeves: plate?.sleeves,
        hands: glove ? [glove.main, glove.short ? skin : (glove.plates ?? glove.main)] : undefined,
        clasp: cape ? [cape.mantle?.[0] ?? cape.cloth, cape.clasp ?? GOLD] : undefined,
        hair: helmet && CIRCLETS.has(helmet) ? 'free' : helmet && HOODS.has(helmet) ? 'hidden' : undefined,
      };
      add(() => {
        hangAll(model, linen(hero, d).build(), mats.fill, mats.line);
        if (look) for (const s of [-1, 1]) hands(bone, mats.fill, mats.ink, s, look.pieces, d.hands);
        // (His skills shoot arrows, whatever he has on.)
        if (hero === 'elf' && !(gear.offhand && QUIVERS.has(gear.offhand.n))) quiver(bone('chest'), mats.fill, mats.ink);
      }, false);
      cloaks = [];
      if (cape) add(() => (cloaks = cloakLayers(cape).map((c) => makeCloak(bone('cape'), mats.fill, mats.ink, c))));
      const shield = !!gear.offhand && BUCKLERS.has(gear.offhand.n) && !!outfit.shield;
      add(() => cut(bone, mats, gear, skin));
      add(() => hangGear(bone, mats, shield ? { ...gear, offhand: undefined } : gear));
      if (!plate)
        for (const o of made) {
          const [x, y, z, back = 0] = OVER_SHIRT[o.name] ?? [1, 1, o.name === 'Worn amulet' ? NECKLACE[hero] : 1];
          o.scale.multiply(new T.Vector3(x, y, z));
          o.position.z += back;
        }
      // Another shield goes where his own is, so that he blocks and bashes with it. (His own he never lays down.)
      for (const o of ownShield) o.visible = !shield;
      if (shield) add(() => setOn(outfit.shield!, wornShapes(gear.offhand!, gear.offhand!.rarity), mats, matrix([0, 0, 0.02], 0.56), 'Worn shield'), false);
    },
  };
}

/** Shirt and shorts in place of his own clothes, for a hero with no gear cut for him yet. */
export function hangLinen(model: T.Object3D, hero: HeroClass, outfit: Outfit): void {
  for (const o of outfit.parts.splice(0)) o.removeFromParent();
  for (const o of hangAll(model, linen(hero).build(), outfit.fill, outfit.ink)) if (hero === 'beastmaster') elfinPart(o.parent!, o);
}

/** What's cut like clothes, in the Elf's measures; `skin`: seen where the gear next to it ends. */
function cut(bone: (name: string) => T.Object3D, mats: Mats, gear: Worn, skin: number): void {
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
      cuffs(arm, glove, s < 0 ? -230 : -250, s < 0 ? 160 : 80, s < 0 ? 20 : 10, skin);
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
      if (pants && !boot) hemOf(shin, pants, s);
      if (boot) footwear(shin, null, boot, pants?.cloth ?? skin, s);
      shin.finish('Worn shin');
    }
    if (boot) {
      const foot = on(`ankle${side}`);
      footwear(null, foot, boot, 0, s);
      foot.finish('Worn boot');
    }
  }
}
