# Backlog

Ideas we've decided to do, one line each. The top line is next.
Small enough to finish in a session or two; split bigger ones. The familiar has [a list of its own](familiar-backlog.md).

Format: `- [ ] **Name:** what the player gets (link to a requirement, if there is one)`

## Next
- [ ] **The road remembers:** the first line under Story

## Story
One thread through what's already there, in this order. The words are written first, for the user to correct. Read the [quest guide](../requirements/guides/quest-and-campaign-design.md) before each.
- [ ] **The road remembers:** people at the outposts speak of what you did (the fox, Sir Aldric, Pip, the stew), from the deeds already kept (`src/game/deeds.ts`)
- [ ] **Friends at the last battle:** those you saved come to the Last Watch, and each helps once against the Ash King
- [ ] **The land shows him waking:** redder skies and more frightened animals the further north (the ash is done, in the outposts)
- [ ] **The familiar has a voice:** short bubbles with pictures, for children who can't read yet

## Later
- [ ] **Open the wiki to players:** maybe, after a first full run (`loadProgress().wins`); until then it's internal ([README](../../README.md#the-wiki)). To decide with the user: all at once, or only what they've met
- [ ] **Fewer, better things:** less gear dropped, and more of it worth stopping for: one-of-a-kind pieces that change how you play, not only the numbers. Begun: seven have a rule of their own (`GEAR_RULES` in `src/game/uniques.ts`); dropping less is still open (to design with the user first; the idea of a Hunter's set bonus was dropped for this)
- [ ] **More that answers arrows:** ropes that hold up bridges and gates, targets that open doors, frozen water; after lamps, nets, bells and fires have been tried
- [ ] **The shadow creature, a villain:** for a future story (user, 2026-12-30). Now it's only glimpsed, once in every level, as a hooded figure after the guardian has fallen; it isn't what woke the Ash King, nor the visitor in the opening ([side quests, "Magic"](../requirements/side-quests.md))
- [ ] **Magic that mixes:** wet and ice freeze, fire and water make steam, fire sets off poison clouds. Waits: the user has more to come about the magic system ([magic rules](../requirements/magic.md))
- [ ] **A basic set for every hero** (the user is working on it): Firguard for the Knight, Thunderhide for the Barbarian, and one for each of the others: ten pieces each (the first two are drawn: `artifacts-blender/hero-tools/set`). To decide: how players come by them
- [ ] **Heroes off the shelf:** the Mage, Wildkeeper and the two Gnomes can be chosen again (`PLAYED` in `src/game/heroes.ts`; everything of theirs is kept). First they need gear cut to fit them, as the other three have: until then they'd keep their own clothes on in a level. Their shirts and shorts are drawn (see the studio)
- [ ] **Item icons match the items:** weapons, off-hand, collars, charms and pants are done; next compare the painted gear with its 3D view and fix what doesn't match (`docs/requirements/icons.md`)
- [ ] **Two heroes and a familiar** (low priority: user, 2026-12-31): real multiplayer, the second hero on a computer of their own. First a try-out: they join, move, shoot, get hurt and are helped up, with ready-made gear and no saves; then their own bag, skills and saves, quests for three, and new balance

## Unfinished art
The user paints these; until then something else stands in. What each story picture should show is in [the story](../requirements/story.md).
- [ ] **The ending, 10** (now scenes of the levels and the world map):
  - [ ] the Ash King flying away
  - [ ] rain over Udech
  - [ ] the little fox
  - [ ] the fawn
  - [ ] the shy light
  - [ ] Sir Aldric at rest
  - [ ] the caravan folk
  - [ ] the golem
  - [ ] the five little fires
  - [ ] home again
- [ ] **Spells, 15 of 18** (now their icon on a plain colour; files: `public/art/spells/<key>.webp`):
  - [ ] fire: Fire Enchant, Fireball, Meteor
  - [ ] water: Ice Enchant, Tidal Wave, Storm
  - [ ] air: Sky Drop
  - [ ] earth: Stone Skin, Rock Wall, Petrify
  - [ ] lightning: Electric Enchant, Overcharge, Thunderbolt
  - [ ] light: Flash, Healing Circle
- [ ] **Asleep, for the pause card, 4 of 5:** capybara, wolf, goldfish, iguana (now the one picture, `sleep.webp`, for all)
- [ ] **Main menu:** a picture with a clear middle (now the buttons cover some of the figures)
