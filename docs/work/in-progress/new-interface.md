# New interface

**Goal:** every screen in the new look, on the hero's side and the tablet's.
**Requirement:** [Interface](../../requirements/interface.md)

## Done when
- [x] 1. Shared frame and buttons, Pause (and the end of a run), Controls
- [x] 2. Play Together, and the familiar's tablet (joining, choosing, playing, resting while the game is paused)
- [ ] Step 2 tried on a real tablet, with a child
- [x] 3. The fight screen: heart, gem, bar with the ready spells, artifact spells and potions
- [x] 4. Bag and merchant
- [x] 5. Skills, magic, the altar, pick a spell
- [x] 6. Main menu, players, how to play, quests
- [x] The last old screens (`src/ui/over.css`): big map, pop-up texts, card between levels, highlights, rune seal, "Pick one!", practice monsters, iPad tip; the Cinzel font is gone

## Decisions
- 2026-12-27: only ready spells in the bar; heart and gem stay; build it step by step (user).
- 2026-12-27: the crab naps on the pause card only when the familiar is the crab, or nobody plays one: the others have no sleeping picture yet.

- 2026-12-27: for a little familiar, the button that protects the hero lights up when a foe is close; the four signals are always on screen, for little ones too.
- 2026-12-27: a familiar that reconnects keeps its health, cooldowns and power (it used to come back healed).

- 2026-12-27: only the Elf is played for now; the other heroes are on the shelf, so step 6 needs no hero choice (user).

## Where we stopped
Every screen is in the new look. Left: step 2 on a real tablet, with a child.
Missing art: sleeping capybara, wolf, goldfish and iguana; a main-menu picture with a clear middle; 15 spell paintings.
