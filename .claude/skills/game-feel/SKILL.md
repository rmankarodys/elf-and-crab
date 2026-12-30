---
name: game-feel
description: Rules and a checklist for Elf & Crab's animation, 3D character and creature design, and game feel — poses, gaits, attacks and their warnings, hits, flinches and deaths, hit stop, camera shake and follow, how controls respond, and models sculpted in code (src/player, src/game/*Visual.ts, src/game/sculpt.ts). Use when adding or changing how a hero, familiar, monster or character looks, moves, attacks or reacts, when something feels sluggish, floaty, stiff or unclear, or when asked to review animation or game feel. Not for levels and props (world-building) or menus.
---

# Animation, 3D design and game feel — Elf & Crab

The user's guide is `docs/requirements/guides/animation-and-game-feel.md`. This is how it applies to this code. Read
its section before working on that part: §2 character signatures and rig rules, §3 movement, §4 attack timing, §5 impacts,
§6 co-op and camera, §8 sign-off.

**The test for everything:** with the sound off and no particles, from the game's own camera, can a child say who
is acting, what they are about to do, and what it did?

## Ground rules

1. **Looks only, unless asked.** Damage, speed, cooldowns, reach, collision and what cancels what stay as they are.
   Acceleration, input buffering, aim help and smaller hit areas change play: propose them, one at a time.
2. **The simulation decides, the picture follows.** Pose from the action's own clock (its elapsed time or progress), never
   from a second timer that can drift. A hit, a release or a block happens once, in the simulation.
3. **Both screens.** The tablet draws the same creatures from snapshots (`src/net/snapshot.ts`, `src/familiar/FamiliarGame.ts`).
   A new state needs a field or an event there, or it is only seen by the hero.
4. **Start from what exists.** Use the shared pieces below before writing a new spring, flinch or warning.
5. **Numbers in the guide are starting points.** Name the timing values in one place so they can be tuned.
6. **Never show what didn't happen.** A broken wind-up, a skid or a block pose only for a real interrupt or block; a
   contact burst only on contact. A miss still finishes its motion.

## Where things are

| What | Where |
|---|---|
| Input → velocity (hero) | `src/player/controls.ts` (`WALK_SPEED`, exponential blend, `thrust` for dashes, `knock`) |
| Input → velocity (familiar) | `src/game/companion.ts` (`walk`, `steer`, heading; `gait: 'sideways'` for the crab) |
| Hero clips and layers | `src/player/animatedHero.ts`: idle, walk, run, attack; upper body splits from the legs on the move |
| On top of the clips | `src/player/alive.ts` (`Alive`): hips against chest, lean, brace, blows, breath, glances, loose hair. It restores the joints before the mixer runs: keep that order |
| Skill moves, fidgets, fall, cheer | `src/player/moves.ts`: key poses. `MOVES` order is the wire code: only add at the end |
| Elf's look and bow shot | `src/player/archer.ts`, `archerPortrait.ts` (face, moods) |
| Knight and Barbarian: looks, faces, runs | `src/player/knightLook.ts`, `barbarianLook.ts` (his kilt lies over his thighs in every clip: `kiltOver`), shared shapes in `shapes.ts`, `sculptedFace.ts`, `runs/*.json`; gear on them: `heroGear.ts` |
| Elf's sculpted pieces and run (from Blender) | `src/player/elfLook.ts`, `public/models/heroes/elf-look.glb`; source and rules in `art/elf-new-look/` |
| Walk maths, `Spring`, `damp` | `src/player/gait.ts` (tested, no three.js) |
| Familiars' bodies | `src/player/crab.ts`, `beasts.ts` |
| Monsters | `src/game/monsterVisual.ts`, `beastVisual.ts`, `elementalVisual.ts`, `dragonVisual.ts`, `totemVisual.ts` |
| Weight, flinch, deaths | `src/game/reactions.ts` (`Heft`, `applyReaction`, `DeathStyle`) |
| Attack warnings on the ground | `src/game/telegraph.ts`: a ring, or the lane of a charge (`Telegraph.path`) |
| Sparks, numbers, team effects | `src/game/effects.ts`, `numbers.ts`, `teamfx.ts` |
| Pose hold, camera push | `HEAVY_HOLD` in `reactions.ts`, `cameraPush.ts`; each screen has its own camera |
| Beasts' feet on the ground | `src/game/legs.ts` (stride and leg reach; tested, no three.js) |
| Models made in code | `src/game/sculpt.ts` (limb, ball, spike, bone), `figures.ts` (legs, arms, weapons), looks in `woodland.ts`, `orcs.ts`, `goblins.ts`, `undead.ts`, `underworld.ts` |
| Cartoon shading and outline | `src/player/toon.ts` |
| A delivered hero model | `docs/requirements/hero-model-spec.md` |

Search for the names: line numbers move.

## Where the game differs from the guide today

Know these; don't change them in passing. Each is a decision for the user.

- **Camera push** (`src/game/cameraPush.ts`): one small push (4.5 cm, 0.1 s) for big blows, on unless the player turns it off in
  the pause card or their device asks for less motion. The guide would have it off by default. Feed it through `Game.shake`.
- **The wolf's leap warns for 0.4 s**, not the guide's 0.75 s: longer would make it easier (user's call).
- Nothing freezes the whole game any more. A heavy blow holds the hero's pose (`HEAVY_HOLD`), a guardian stands a beat
  before it falls (`deathShare`). Add no global freezes.
- **There is no shared camera:** hero and familiar each have a screen. The framing rules of §6 don't apply; the fade of
  what's in the way does (`fadeBetween`).

## Design of a character or creature

- **Silhouette first.** Big simple masses, clear space between the acting limb and the body, one feature that says who it is
  (ears, claw, hat). It must read about 60 px tall from the game's camera, and in grey.
- **Match the art.** Compare side by side with the picture the user gave: proportions, the three main colours, the expression.
- **Colours go pale in lamplight and sun:** choose them darker and fuller than the picture, then check in the real scene.
- **Face:** a few large shapes. Anything round near the eyes (goggles, studs) reads as eyes, so keep it clear of them.
- **Rigid stays rigid:** shell, armour, glass, wood, a clump of leaves. Move and turn them whole about a believable joint;
  a wave through the vertices looks like jelly. Only soft bodies squash (5–8 %, volume kept).
- **Friend and foe of one kind** (wolves) differ in stance: open and tail up, or head low and tail stiff.
- Feet on y = 0, facing +Z, bones at the joints that must move. Few meshes: one per bone, shared once made.

## Motion

- **Signature:** each one moves in its own way (table in §2). If two creatures could swap walks, one needs work.
- **First frame:** an accepted input shows at once. The wind-up fits inside time the action already has.
- **Order:** head or leading limb, then hips, then feet plant, then cloth, ears and tail 40–90 ms later. One overshoot, settled
  within about 180 ms.
- **Feet:** stride matches the ground covered; no skating, no running on the spot against a wall.
- **Idle:** offset per creature, now and then a blink or a glance, never like a warning, gone at once on input.
- **Attack:** warning → commit → contact → recovery, each a clear pose. The ground mark matches the real reach, follows while the
  attacker still tracks, and goes at once if the attack is cancelled.
- **Hits in steps:** miss, block, light, heavy and interrupt each look and sound different. One swing through many foes is one accent.
- **Helping is visible where it happens:** claw closes → warning breaks → foe stumbles → the hero's chance.
- Elapsed seconds only (`damp`, `Spring`); clear offsets on respawn, teleport and death. No two systems write one joint.

## How to work

1. Find what drives the motion now (table above) and say what is wrong in one sentence: input, velocity, pose or feedback?
   Change one of them at a time.
2. Take the "before": same place, same camera distance, same input.
3. Build in the guide's order: movement, combat, feedback, co-op, then other creatures. Start with one encounter.
4. Look at it:
   - `http://localhost:5173/studio.html`: any hero or creature alone, its clips, weapons, close-ups (`src/studio/actors.ts`).
   - In the game with a short Playwright script: a row of frames through the action (every 40–60 ms), from the game's camera
     and once from the side. One still picture can't judge a movement.
   - `/?join=TEST`: the familiar's side.
5. Show the user before and after, and give a link to try it. Whether it *feels* right is theirs to judge: say what you
   measured and what you only looked at.

## Before calling it done

- [ ] Ten short taps: each shows; nothing keeps running after release
- [ ] Three strides from the side: planted feet stay, rigid parts stay rigid
- [ ] One miss, one hit, and one interrupt if the attack can be interrupted: each clear without sound or particles
- [ ] The same number of hits, arrows and events as before; damage, cooldowns and distances unchanged (`npm test`)
- [ ] Seen on the hero's screen and on the tablet; with a partner moving, nobody freezes who didn't before
- [ ] Frame rate as before with several foes hit at once
- [ ] What was not tried (a real tablet, 30 or 120 fps, a child playing) is said plainly
