# Spells in things, and the jeweller

**Goal:** what a thing is made of and how big it is decide which spell it can hold; typed spells and spells in things have places of their own; a jeweller engraves rings and amulets.
**Requirement:** [magic rules](../../requirements/magic.md#artifacts-and-scrolls)

## Done when
- [x] Hard things hold spells, by size; cloth and leather only with gold thread
- [x] Each hero's two kinds of places
- [x] The jeweller stands in the last four outposts, and on the map
- [x] Seen in the tablet view
- [x] Seen in the game: the jeweller, his bench, his panel
- [x] `npm test` and `npm run build` pass
- [x] Every piece of gear has a material, and the materials decide what holds a spell
- [x] The Orc Shaman's amulet can be seen
- [x] The wiki: items, materials, monsters
- [ ] Tried by the user, a four-letter spell on one key above all

## Decisions
- 2026-12-30: materials, sizes and numbers for each hero (user, in the magic rules).
- 2026-12-30: the jeweller is a new character, made from the forge's smith (user).
- 2026-12-30: the wiki is internal: nothing in the game links to it, and the build leaves it out. Maybe open to players after a full run (user; in the backlog).

## Where we stopped
Built, tested and seen in the game. Next: the user's own try: http://localhost:5173/?camp=3&artifacts
The wiki: http://localhost:5173/wiki.html
