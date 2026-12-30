# The ending, the fox's word, the shadow, the ash, and a world that answers arrows

**Goal:** the run ends with what you did for others; a loss teaches something; the land shows where the ash comes from; shots do more than hurt.
**Requirement:** [the story](../../requirements/story.md), [design principles](../../requirements/principles.md) 2 and 17

## Done when
- [x] The Ash King flies away, the ash stops, closing pictures of those you helped
- [x] After a loss, the fox (or the merchant) has a word
- [x] A glimpse of the shadow creature in every level
- [x] Ash in the outposts, more of it the nearer the dragon
- [x] Lamps, nets of stones and bells answer a shot; fires light arrows; on the tablet too
- [x] Braziers, candles, tombs, boilers, crystals, stalagmites, tents and spear racks answer a shot or a blow, on the tablet too
- [ ] The words corrected by the user, and the pictures painted
- [ ] Tried by the user: is there too much or too little that hangs, and does it hit hard enough?

## Decisions
- 2026-12-30: the fox saved in the Woodland has the word after a loss (user). If he wasn't saved, the merchant.
- 2026-12-30: ash in the outposts, more visible the closer to the dragon (user). In the two under rock it only lies.
- 2026-12-30: the shadow creature is a villain for the future; the visitor in the opening is the familiar (user).
- 2026-12-30: the first shadow creature was too creepy: now a hooded figure in dark violet, no face, seen after the level's guardian has fallen (user).
- 2026-12-30: the user paints the pictures later; stand-ins until then.
- 2026-12-30: everything of that kind that already stands in the maps answers, with the effects kept cheap; nothing new is added to the maps (user). Boulders and trees stay as they are.
- Cheap means: no new lights, at most 6 tents burning at once (`BLAZES`), no fire that spreads, one leap for each shot. Numbers: `REACTS` in `src/game/parts/reacts.ts`, first guesses.
- What hangs is new in this version, so its numbers (`HUNG` in `src/game/parts/hung.ts`) are first guesses.

## Where we stopped
Tablet speed (2026-12-31, version 1.7.1): lighter Woodland, steady 30, quality remembered, speed meter. Next: the user's own try on the iPad (10th generation) with the meter on.

Built, tested and seen on both screens. Next: the user's own try, and the drafts in the opening's last page (what each hero does to get ready). The opening is complete: five pictures. Its glowing trail runs the first 15 m of the Woodland's footpath (`src/world/magicTrail.ts`). Later (user): how the dragon is introduced, and the trail's colours on the familiar.
