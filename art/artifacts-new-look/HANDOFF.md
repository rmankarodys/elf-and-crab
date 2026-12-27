# Artifacts: hero gear that matches its pictures

Apply on `staging`: `git apply art/artifacts-new-look/artifacts.patch`. It doesn't touch any file the bosses' patches change.

**Looks only.** No stats, spells, names, drop chances or saved data change.

## What changes
- **`src/game/gearModels.ts`**: all nine kinds of hero gear, ten looks each (bows, helmets, armour, capes, belts, gloves, boots,
  amulets, rings), reshaped after `public/art/items`. New helper `Kit.cloth`: lined, pleated cloth with any hem.
  Colours in `METALS` are painted as light and dark faces.
- **`src/game/cuirasses.ts`** (new): the armour, used both on the ground and on the hero. Not the same as `src/player/plates.ts` (Stone Skin).
- **`src/player/wornGear.ts`, `archer.ts`**: he wears those same armour shapes.
- **`src/studio/before/`**: keeps its own copy of the old armour table, so the studio's "before" still works.

Weapons other than bows, shields, collars and charms are as they were.

## Checked
Type check, build and all tests pass. All ten sets on the hero, front and back. Three sets worn and on the ground in the running game
(level 1). The tablet's practice room loads without errors, with the hero in his starting clothes.
The hero in a full set is 30,000 to 39,000 triangles, outlines included.

## Not checked
A real tablet, gear picked up during a two-device game, and frame rate against before.

## Known
The ponytail passes through the back of hoods and closed helmets. The worn cape keeps the game's own moving cloth, so its front
details (clasps, cords, the black cape's long panel) show only on the ground.
