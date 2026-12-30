# The Knight and the Barbarian, new looks

**Goal:** both look and run as well as the Elf does. Looks only: damage, speed, cooldowns, reach and collision stay.
**Requirement:** none. The assets and notes: `Documents/Claude/artifacts-blender/hero-tools/HANDOFF.md` (nothing in the game depends on that folder).

## Done when
- [x] Both new bodies, faces (six moods, blink) and runs are in; the other five heroes look and move as before
- [x] Seen in the studio, in a real level (run, jump, climb, attacks, own skills) and in the tablet view
- [x] Frame rate as with the old looks, on both screens
- [x] `npm test` and `npm run build` pass
- [ ] Seen on a real tablet
- [x] Both can be played (`PLAYED` in `src/game/heroes.ts`), and the opening, the lessons and the tablet's pointer fit them
- [x] Worn gear is seen on them, on both screens
- The sets Firguard and Thunderhide: moved to the backlog ("A basic set for every hero")
- [x] With no gear, all seven stand in shirt and shorts, and gear goes on over it; the gnomes have smaller heads
- [ ] Hair, beard and plume that move

## Decisions
- 2026-12-30: goes first, as a third active task; the tablet tryouts of the other two come later (user).
- 2026-12-30: the Barbarian's kilt follows his thighs in every clip (`kiltOver`): the skill moves never turned it, so his trousers came through, in the old look too.

- 2026-12-30: both are playable, and Part 2 starts with worn gear (user).
- 2026-12-30: their opening leaves out the Elf's page: "So the Knight took up his sword, and went north to stop it." (words for the user to correct).
- 2026-12-30: empty slots show shirt and shorts, and a new run starts in them, with only a weapon (user). The camp keeps the full outfits.
- 2026-12-30: gnomes can't climb cliffs, but can climb ladders (user).

## Where we stopped
Part 1 and worn gear are done. Next: the two sets. All helmet numbers up to 16 are used, and a look's number has to fit 5 bits on the
wire (`gearCode`), so there is room up to 31.
