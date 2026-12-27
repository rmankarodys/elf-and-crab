# New look for the five familiars

Drop-in replacements for the models in `public/models/`: `crab`, `capybara`, `wolf`, `fishbowl` (the goldfish) and `iguana` (`.glb`).
They follow the concept art. No gameplay change is intended.

## To install
1. Copy the five files from `models/` over the ones in `public/models/`.
2. Apply `beasts-magic.patch` (`git apply art/familiars-new-look/beasts-magic.patch`): one file, `src/player/beasts.ts`. It makes the floating
   magic move. Without it the models still work, but the magic hangs still and casts shadows.
   Nothing else needs changing. `Crab` and `Quadruped` find parts by name, and the names they need are kept
   (`leg_±1_±1`, `head…`, `tail…`, `bowl_…`; the crab's `leg_`, `arm_`, `claw_palm_`, `inner_pincer_`, `magic_`).
3. `scripts/models/build-familiars.mjs` and `prepare-iguana.mjs` make the OLD models. Running them again would overwrite these,
   so retire them, and update the README where it names them. The new source is `blender-source/`.

## The magic round each familiar
Looks only: no damage, light or sound. Each has its own shape, place and movement. The crab keeps its three flames, animated by `Crab`.
- **Wolf:** moonlit blue ghost fire in its own coat. The mane and back flicker, stream back at a run and flare on a bite (`charm_…`);
  the tail tip and paws carry theirs with them (`tail_…fire…`, `leg_…fire…`).
- **Capybara:** three acorns juggled in an upright wheel, with trails of light.
- **Goldfish:** two fish of light racing round the bowl on streams of water, on a leaning ring (the patch leans it).
- **Iguana:** a low whirl of leaves round its feet, in short gusts so it doesn't read as the Jade Ward circle.

`charm_<i>_…` parts also move on their own; `trail_…` parts move only with the ring. The patch's `MAGIC` table holds axis, speed and lean.
An attack stirs it all up. The capybara's magic reaches about 2.1 m high: check that it doesn't cover the hero or labels.
`magic.md` rule 9 asks for an energy source, a controller and an end for every magical effect. **Not decided yet: ask the user.**
Suggestion: it is the familiar's own magic, and it goes out while the familiar is knocked out.

## Good to know
- **Cloaks are named `body_cloak`, not `cape`, on purpose.** `Quadruped.update` tilts `cape` with a negative `rotation.x`, which pushes
  its back edge down into the animal as it runs. The old models have this too. The cloaks therefore move with the body and don't flutter.
  To bring flutter back, fix the direction first and test a full wrap-around cloak.
- **The fishbowl is no longer see-through.** It is drawn by its far wall only (inside-out, single-sided shells), so water never tints
  the fish. Keep those materials single-sided.
- The crab's face parts are named `smile_…` so that the crab's no-outline rule covers them.
- Colours are in the vertices, apart from a few plain materials (glass, flames, leaves).

## Numbers, as drawn in the game with outlines
| | Triangles before | after | Meshes before | after |
|---|---|---|---|---|
| Crab | 31,796 | 17,450 | 38 | 32 |
| Capybara | 17,204 | 26,450 | 17 | 22 |
| Wolf | 24,220 | 34,322 | 19 | 29 |
| Goldfish | 28,624 | 20,691 | 32 | 28 |
| Iguana | 20,385 | 33,888 | 18 | 33 |

Sizes are close to the old ones; the wolf is the most different (2.11 m nose to tail, was 1.87, mostly tail).

## Checked
Compressed with `scripts/compress-models.mjs`, loaded through `loadFamiliarBodies`, and posed standing, running, attacking and leaping
(`preview-new.png`, against `preview-old.png`), with the patch applied. The patched source passes the TypeScript check.

## Not checked
A real play session, the tablet view, frame rate on the tablet, portraits or icons that show the old familiars, `npm test`, `npm run build`.

## To rebuild
`blender -b --factory-startup -P blender-source/build.py -- wolf` (or `capybara`, `crab`, `goldfish`, `iguana`). Make a `blender-source/out/` folder first.
