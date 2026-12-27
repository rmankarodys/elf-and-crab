# Places to go into, levels 2–7

**Goal:** every level has a cave or building to walk into, like the Woodland's, and going in changes something you can feel.
**Requirement:** [`side-quests.md`](../../requirements/side-quests.md), [`magic.md`](../../requirements/magic.md)
**Status:** plan approved 2026-12-27. All six built. Left: try them on a real tablet, with children.

## Plan

One place per level. No extra quests: each level has three already, so one of them moves inside and is reworked to fit.

| Level | Place | Quest that moves in | What's new in it | Why it's there | Reward |
| --- | --- | --- | --- | --- | --- |
| 2 Crystal Cave | ⛏️ The Lost Mine | 🛒 Runaway Cart | The mine is walked in, ridden out: find the cart at the bottom, and the ride is the way back | Dug by the people of the Miners' Post | The gems caught, and a miner's chest |
| 3 Crypt | 🕯️ The Catacombs | 🕯️ Last Flame | Pitch dark: the flame is all you see by. Lit lamps stay as safe islands | Older graves under the Crypt | As now (a cape) |
| 4 Throne Room | 🍲 The Orc Kitchen | 🍲 What's for Dinner | The herbs hang in the larder and a cook is about. Make a noise elsewhere (hit a pot; the familiar can too) and he goes to look | Feeds the camp | As now: what you cook decides |
| 5 Flooded Hall | 🔧 The Pump House | 🔧 Old Waterworks | Turning the pipes drains the rooms one after another, and each opens the next | The goblins run their machines off it | As now (gold, a belt) |
| 6 Lava Chamber | 🗿 The Golem Workshop | 🗿 Build a Golem | Pieces lie on the benches; the golem's first deed is to break the way out open, then it comes with you | A dwarf workshop. Its power is the shadow creature's: still unexplained | The golem |
| 7 Ash King's Lair | ⚒️ The Dwarves' Vault | ⚒️ Dwarves' Door | The door opens onto a real vault. Three treasures: take one and the others lock | Last hoard of the dwarves of the Forge | One of three, Dragonfire Mail among them |

The other quests stay as they are.

**Order:** 2 first, which means making the Woodland's places work for any level; then 3 to 7, one at a time.

## Done when
- [x] Each place can be entered and left, and the level outside is as it was
- [ ] Each quest can be finished alone, and with a familiar (little and grown): played by script with a crab connected (grown: levels 3–7; little: Catacombs, Kitchen, Pump House); not yet by people
- [x] Hero and tablet show the same; the map, tracker and quest log follow you inside
- [x] The same seed gives the same places; every place can be reached (tests, 30 seeds each)
- [x] Two neighbouring quests never play alike (repetition check in `side-quests.md` updated)
- [x] The frame rate holds up in every new place (61 fps on the Mac)
- [x] `npm test` and `npm run build` pass; `GAME.md`, `README.md` and `side-quests.md` match

## Decisions
- 2026-12-27: the user picked this task, with quests updated where needed.

- 2026-12-27: the familiar hangs on behind the cart, so whoever plays it isn't left waiting during the ride.

## Where we stopped
**All six are built** (`src/world/annexes.ts`; scenery in `lostMine.ts` and `deepPlaces.ts`; the quests in `src/quests/`). Not committed.
Fixed on the way: chests inside places vanished as you walked in; the catapult's targets could lie out of its range (now 39 m at most);
the quest arrow now points to the step you're at; a little familiar trotting after the hero by itself no longer turns pipes, rings crystals or picks cups.

**Next step:** the user tries them (`/?mine`, `/?catacombs`, `/?kitchen`, `/?pumps`, `/?workshop`, `/?vault`), then on a real tablet with a child.
To add a place: a kind, name and icon in `annexes.ts`; a `with…` layout, picked by the level's `feature`; its look in `ANNEX_LOOKS` and
scenery in `annexWorks`; `annexes: true` in `rooms.ts`; its line in `placeLine`; and its quest out of `WANTS` in `plots.ts` and into `Annex.quest`.
Props filtered away at the doors shift the places of `Level.ambushes`: the Crypt has those, so remap them there.
