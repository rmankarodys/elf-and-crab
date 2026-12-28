# The Elf climbs up to high ground

The user's decision (2026-12-28): **high ground can be climbed by default**, and 3 m (`HIGH`) is the most he can climb.
This changes how the game plays, not only how it looks. Goes on top of `art/jump-and-climb/`, already installed, and your fallen logs.

    git apply --check art/wall-climb/wall-climb.patch
    git apply art/wall-climb/wall-climb.patch

Pictures: `in-the-game.jpg` (Woodland, Cave, Orc Fort, Lava Chamber), `wall-climb.jpg` (3 m, then 2.4 m).

## What happens
He walks straight at a cliff: after 0.12 s he crouches, jumps with a kick off the rock, grabs the edge, hangs, pulls himself up, pushes down until his arms are straight, sets a foot on top and stands. 1.75 s. No button.

- **Natural cliffs** (Woodland, Crystal Cave, Lava Chamber): anywhere. **Fenced ones** (Orc Fort, Flooded Hall): through the gaps, where one jumps down. **The Crypt:** nowhere, its upper floor has walls all round.
- It costs a charge of stamina, like every jump. Without one he stays below, with the usual message.
- He can be hit on the way, but isn't knocked off. No shots, spells or skills meanwhile.
- Not while he's shooting, walking past at an angle, or a bear, a giant or in the robot; nor where something stands in his way on top.
- Familiars and monsters still go round by the stairs.

## Where it is
- `src/world/storey.ts`: `climbsUp` (is there an edge to climb straight ahead?), `FACE` (how far the rocks stand out from the edge)
- `src/player/controls.ts`: `upCliffs` starts it, `scale` runs it, `CLIMB_AFTER`; the camera stays behind him and rises with him (`gliding`)
- `src/player/climb.ts`: `WALL`, `wallAt`, `wallIt`; `src/player/alive.ts`: `hauling`
- `src/net/snapshot.ts`, `src/familiar/FamiliarGame.ts`: smooth on the tablet, too
- `GAME.md`: "Two storeys"

## Checked
Types, build and all tests pass, with new ones for the move and for every level's cliffs. In the running game: climbed in the four levels in the picture, ending on top each time; the tablet shows it; hit as he starts, he loses health and climbs on; shooting, passing by, no stamina and the bear don't start it.

## Not checked
The Flooded Hall's gaps by eye, a real tablet, a real fight on and round a cliff, whether 0.12 s feels right. In tight spots the camera can move in with a small jerk as he goes up (seen once, 0.7 m, in the Lava Chamber).
