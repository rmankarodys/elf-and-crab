# Bosses: new look

All eight bosses redrawn toward the concept art. **Looks only**: joints, names of joints, heights, timing, damage and hit areas are unchanged.

## Install
From the project root: `git apply --check art/bosses-new-look/bosses.patch`, then `git apply art/bosses-new-look/bosses.patch`.
No model files: the bosses are sculpted in code, so hero screen and tablet both get them.

| Boss | File | What changed |
|---|---|---|
| Beetle Queen | `woodland.ts` | Own function `beetlequeen()` (was a flag inside the beetle's). One forked horn, crown of spines, pincers, ringed tail end |
| Crystal Bear | `woodland.ts` | Fewer, bigger crystals (still `gems_0..2`), hump, warmer fur, smaller fiercer eyes. The Beast Master's bear is untouched |
| Cave Worm | `underworld.ts` | Indigo as in the art, open maw tilted so it shows from the game camera, crystals; the loose spike behind it is gone |
| Necromancer | `undead.ts` | Scowling skull (`dreadSkull`), collar of bone and cloth (`fan`), torn gown, soul fire on the staff (`bob_0`, `bob_1`, children of `tool`) |
| Orc Chieftain | `orcs.ts` | Fur mantle as on the title picture, wide cloak, bigger hammer, clear crown. Back banners, face paint and earring removed |
| Scrap Boss | `goblins.ts` | Square boiler as in the art (`hull`), furnace window, grate, chimney flames (`bob_0`, `bob_1`), bigger saw |
| Inferno | `elements.ts`, `elementalVisual.ts` | Own function `inferno()` (was `fire(true)`): hunched giant, stone shoulders and fists, horns, heart of fire |
| Ash King | `dragon.ts` | Blood red with orange belly and wings, black horns and spines, heavier chest, neck and jaw |

## Checked on a private copy
- Type check clean; `src/game` tests 408 of 408. Limits kept (8,000 triangles a boss, 16,000 the dragon); no test was edited.
- Every boss looked at standing, walking, winding up, striking, worn out, stunned and dying, and standing in the Woodland at the game camera.

## Not checked
- A real boss fight, each boss in its own level's light, the tablet view, frame rate on a tablet, `npm run build`.
- Several are wider than before (`size` = whole model, arms included): Scrap Boss 3.96 → 4.27 m, Inferno 4.12 → 4.94 m. The hit area is not changed: see that blows still look as if they land.
- `README.md` / `GAME.md` may describe the old looks (banners, `fire(true)`).

Pictures: `preview-old.png`, `preview-new.png`, `preview-in-game.png`. Blender: `Documents/Claude/bosses-blender/bosses.blend` (for looking; the game uses the code).
