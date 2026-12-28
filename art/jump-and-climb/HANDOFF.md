# Jump, walk over, vault, ladder and rope: the Elf's new moves

Looks only: no speeds, distances, timings or collisions change. Made against the working tree of 2026-12-28 (commit d930c87).

    git apply --check art/jump-and-climb/moves.patch
    git apply art/jump-and-climb/moves.patch

Pictures: `moves.jpg` (jump over, walk over, jump down, ladder, rope) and `vault.jpg`. Blender: `Documents/Claude/moves-blender/moves.blend`.

## In the game as soon as it's applied
- **Jump down from a ledge:** `Drop`, a new move in `moves.ts`. `controls.ts` sets `jumped`; `Game.ts` plays it on both screens. Fits `JUMP.time` (0.55 s): change them together.
- **The Great Bridge rope:** his hands and feet now stay where they grip. `Climb.reach` in `rope.ts` is now metres up the rope, not radians (so is `cl[1]` in the snapshot). The way down and its timing are the same; only the pull per hand went from 0.62 to 0.5 m.
- **On a rope or ladder his weapon hangs on his back**, and returns to his hand after.

## Ready, but nothing in the game uses them yet
- **Jump over something on the run:** `skills.act('Hurdle')` with `player.launch(x, z, 3.6, 0.5, 0.75)`. Clears about 0.6 m.
- **Walk over a log or low wall, vault a table, up a ladder, down a ladder:** give `player.rope` a `Climb`, as `climbDown` in `Game.ts` does for the bridge. It already reaches the tablet.

| | `on` | `reach` | `high` | Path (`src/player/climb.ts`) |
|---|---|---|---|---|
| Walk over | `'over'` | 0 … 1 along | its height, up to 0.65 m | `overAt(k, high)`, `OVER.time` 1.15 s, `OVER.far` 1.9 m, starting 0.95 m before its middle; no deeper than 0.7 m |
| Vault a table: flat in the air on one straight arm, both legs kicked out to his right and ahead | `'vault'` | 0 … 1 along | its height, 0.7 to 1 m | `vaultAt(k, high)`, `VAULT.time` 0.95 s, `VAULT.far` 3.4 m, starting 1.7 m before its middle, on the run; no deeper than 1 m, and nothing in the way 1.2 m to his right and 0.6 m to his left, up to 1.2 m above the table |
| Ladder | `'ladder'` | metres up | the platform's height | `upLadder(high, t)`, `downLadder(high, t)`; he always faces the ladder |

  `hold` for the ladder comes with its path. For walking over and vaulting, ease it 0 → 1 over the first tenth and back over the last.
  `over: true` swings the camera round as at the bridge: leave it false for a log or a table.
  While `player.rope` is set the hero is shown as going 2 m/s or standing still (`hang` in `controls.ts`): pass on the real speed for a vault (about 3.6 m/s), so hair and legs blend well into the run.
- **A ladder must be built to `LADDER`:** rungs 0.28 m apart, rails 0.6 m apart and 1.3 m above the platform, standing 0.44 m ahead of him, upright. The Orc Fort watchtower's ladder is not (rungs 0.55 m apart, leaning), so rebuild it if he should climb it.

**Where these obstacles and ladders go, and which button, is the user's decision: ask first.** Also open: what the familiar does meanwhile (at the rope it rides on his back).

## Checked
- Types, build and all tests pass.
- Hands and feet that have hold move 0 cm on ladder and rope, up and down, and under 2 cm on a log or at the take-off of a vault. In the vault the palm stays put within about 5 cm.
- The vault: only in close-up renders and Blender, with a 0.85 m table and a 1 m one.
- In the running game with a tablet joined: the bridge rope seen on both screens, crab on his back; the ledge jump plays its move on the hero's screen.

## Not checked
A real tablet; the ledge jump seen on the tablet; frame rate; other heroes (these climbing poses are the Elf's only).
