# The Elf's new look: how to put it into the game

Made in Blender with the user on 2026-12-27, who approved the runs and the face. **Not in the game yet**: nothing in
`src/` was changed for this. The Elf is a man: he / him.

## What's here

| File | What it is |
|---|---|
| `elf-look.glb` | His whole new look in the rest pose, on the game's own joints (same names). Colours are in the vertices, about 21,700 triangles without outlines. No weapon, no clips |
| `run-clips.json` | Two clips, `Run` and `RunShoot`, as a list for `THREE.AnimationClip.parse` |
| `draw-face.mjs` | The new face as canvas code. `paint(mood, blink, gaze)` is the part the game needs; run the file to redraw `faces/` |
| `faces/` | The six moods and a blink, as pictures (for reference) |
| `blender-source/` | The Python that built it all; shapes are in the game's units (mm on the joint, Y up, +Z front) |
| `preview-*.png` | The clips with `paintMaterial` and `heroOutline`; the expressions, in Blender |

Loaded in the game's three.js with `paintMaterial` and `heroOutline`, both clips play and every track finds its joint.
Not tried: inside `AnimatedHero`, with gear on, on the tablet, or the frame rate.

## What changed on him

1. **Face** (`Jaw_and_cheeks`): sculpted (nose, brow, cheekbones, chin), narrower and longer, with a new drawing.
2. **Hair**: `Hair_locks` (flat, sharp locks and a parted fringe) and `Ponytail` (to the hip) are new. In `Head`: the old
   locks, ponytail, beads and nose are gone, it is 7% narrower, the crown runs down over the back, the circlet is thin and silver.
3. **Hands**: the right is a fist round the bow's handle (42 mm ahead of `wrR`, about 60 mm thick); the left is open,
   with its fingertips near `FINGERS`.
4. **Chest strap**: its own mesh, all the way round the body. The old strap and buckle are gone from the vest.
5. **Small fits**: vest and waist meet without a step, thicker neck with the jaw's shadow on it, bracers shortened at the wrist,
   lacing closer to the leather.
6. **Run**: feet planted at 7 m/s, both feet off the ground between steps, arms against the legs.
7. **RunShoot**: the same legs with the game's own bow shot on top; the chest keeps its aim while the hips move.

## Where it goes

- `src/player/archerPortrait.ts`: the head, hair and face. `src/player/archer.ts`: hands, strap, vest, waist, neck, bracers.
- `src/player/animatedHero.ts`: the clips.
- Suggested: load the changed pieces from the GLB instead of retyping them. Move the file to `public/models/heroes/`, under a new
  name: `heroes/elf.glb` is still needed for the skeleton and the other clips.

## Watch out for

- **Gear.** `clothe()` rebuilds his clothes from what he wears. The new hands, strap and bracers are the look with *no* gear;
  gloves still have to recolour the hands (`glove.main`, `glove.short`, `glove.plates`) and armour still replaces the vest (and strap).
- **Sizes are final.** Joints and parts already include `ELF_BUILD`; don't run `elfin` / `elfinPart` on them again. The GLB
  also has a scale of about 1.05 on its root.
- **Pelvis height** in the clips is final too. The loader multiplies `pelvis.position` by `ELF_BUILD.tall` (`shortLegs`):
  skip that for these clips, or divide by 1.12 first.
- **New joint `ponytail`**, child of `head`, at (0, 0.11, -0.17) m. The clips turn it. Without it the ponytail goes through the lifted
  cloak when he runs. `hangHair` / `Alive.drift` must not also move the ponytail's root. Other clips don't have this track: it should
  ease back to zero.
- **The cloak** lifts less in the new `Run` than in the old one. Its ripple in Blender isn't exported: the game bends it in `makeCloak`.
- **The lean** is in the clip (about 20° in all). `Alive` leans him too: check that it isn't doubled.
- **Running and shooting:** the game already plays legs and upper body separately (`Run:legs` with `AttackBow:upper`). Try that with the
  new `Run` first. Its hips turn about twice as far as in `RunShoot`, so if the aim sways, hold the chest steady as `RunShoot` does.
- **The face sheet has a new size:** 600 × 400 mm, eye level half way down, 1536 × 1024 px. It fits only the new face's UVs. The other
  heroes share `expressionMap` and must keep the old drawing.
- **Face normals:** the game flattens them so that toon bands don't cut through the features. The new face has a modelled nose
  and brow, so try its own normals first.
- **Outlines:** small parts (fingers, lacing, circlet) may need `inkMaterial` instead of `heroOutline`.

## Done when

- [ ] In `/studio.html`: every clip and all six moods, with the bow, sword, greataxe, staff and empty hands
- [ ] Every glove, armour, cape and boot look still fits
- [ ] Bow shot: the string meets the left fingers, the fist holds the handle
- [ ] Running: no foot sliding, ponytail over the cloak; start, stop and shoot on the move blend without a jump
- [ ] The tablet shows the same elf; frame rate as before
- [ ] `npm test` and `npm run build` pass
- [ ] The user has seen it in the game
