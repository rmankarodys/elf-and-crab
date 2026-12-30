# The Knight and the Barbarian, new looks

**Goal:** both look and run as well as the Elf does. Looks only: damage, speed, cooldowns, reach and collision stay.
**Requirement:** none. The assets and notes: `Documents/Claude/artifacts-blender/hero-tools/HANDOFF.md` (nothing in the game depends on that folder).

## Done when
- [x] Both new bodies, faces (six moods, blink) and runs are in; the other five heroes look and move as before
- [x] Seen in the studio, in a real level (run, jump, climb, attacks, own skills) and in the tablet view
- [x] Frame rate as with the old looks, on both screens
- [x] `npm test` and `npm run build` pass
- [ ] Seen on a real tablet
- [ ] Part 2, each if the user wants it: the sets Firguard and Thunderhide; worn gear shown on them; hair, beard and plume that move
- [ ] The user decides whether they can be played (`PLAYED` in `src/game/heroes.ts`)

## Decisions
- 2026-12-30: goes first, as a third active task; the tablet tryouts of the other two come later (user).
- 2026-12-30: the Barbarian's kilt follows his thighs in every clip (`kiltOver`): the skill moves never turned it, so his trousers came through, in the old look too.

## Where we stopped
Part 1 is done. For Part 2: all 15 helmet numbers are used, so the two helms need a solution first; without his helmet the Knight
needs hair on top of his head, and the Barbarian's mohawk has to go under one.
