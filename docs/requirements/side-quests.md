# Elf & Crab: side quests

Written to the side-quest guide (what players *do* comes first; no two neighbours alike). Rules, pictures and rewards:
`src/quests/`; where they lie: `src/world/plots.ts`, or `src/world/annexes.ts` for those inside a place. The three story quests are in [`quests.md`](quests.md); the
Woodland's places in `src/game/places.ts`. Names and lines are placeholders for the story to come.
The fights with a goal have [a list of their own](fights-with-a-goal.md).

All are optional, short, can be tried again as often as you like, and give the same reward every run. All can be
finished alone; the last column is what a second player adds.

## All of them

| Level | Quest | What you do | Feeling | What it changes | With a familiar |
| --- | --- | --- | --- | --- | --- |
| 1 | 🦊 Lantern Fox | Lead a lost kit home | tender | Opens the Fox Den | Leads the kit |
| 1 | 🌳 Under the Great Oak | Tread on eggs, then a boss fight | brave | Fewer eggs, fewer beetles | Treads on eggs while the hero fights |
| 1 | 🐺 Old Mill *(redesigned)* | Start the millstones: the din clears the house | mischief | The top window shows the whole map | Can start the stones |
| 1 | 🦊 Fox Den | Tiptoe past sleeping snakes | hush | A way to the guardian | Scouts |
| 2 | ✨ Shy Light | Stand still until it trusts you | calm | It leans towards unopened chests | Keeps still too |
| 2 | 🎵 Singing Crystals | Play a tune back, longer each time | wonder | The cave's monsters calm for a while | Can play notes |
| 2 | 🛒 Runaway Cart *(in the Lost Mine)* | Walk down into the mine, ride out leaning for gems | thrill | Lets you out further north; bowls foes over | Hangs on behind |
| 3 | 💀 Gambler | Follow the coin, then catch him cheating | laughter | A lucky coin | A second pair of eyes |
| 3 | 🕯️ Last Flame *(in the Catacombs)* | Carry a dying flame from lamp to lamp; it's all you see by | tension | Lit lamps are safe islands; then the dead lie down, below and round the door above | Carries a flame of its own |
| 3 | 🗡️ Sir Aldric | Free him, or rob him | doubt | Ally or cursed blade | Answers the riddles |
| 4 | 🍲 What's for Dinner *(in the Orc Kitchen)* | Lure the cook away with a clanging pan, and choose what goes into the stew | mischief | Camp asleep, chieftain ill, or everyone runs | Gathers, and rings the pans; the cook doesn't mind it |
| 4 | 🎯 Their Own Catapult | Aim, hold, let go | power | Guardian weaker; the catapult stays usable | Lures orcs under it |
| 4 | 🔓 Cages | Free captives without an alarm | care | They come to the camp | Opens cages |
| 5 | 🎣 Gone Fishing | Wait, strike, reel and give line | rest | Supper money | Company |
| 5 | 🏁 Goblin's Race | Run the gates, cut the corners | rivalry | Lucky shoes | Clears the way |
| 5 | 🔧 Old Waterworks *(in the Pump House)* | Step on plates to turn pipes, in three rooms | puzzling | Each room drains the next; the great wheel turns; a way out further north | Turns plates too |
| 6 | 🗿 Build a Golem *(in the Golem Workshop)* | Pick three pieces of six | pride | It breaks open a way out further north, then fights beside you, as you built it | Guards the carrier |
| 6 | 🔥 Runaway Embers | Herd five little fires home | play | A warm hearth, a ring | Closes the other side |
| 6 | 🌋 Floor Is Lava | Remember the safe stones | nerve | Lavawalker Boots | **Only the tablet always shows the way** |
| 7 | 🌟 Star Beast | Draw one of three beasts by walking | awe | Bear hurts the guardian, Turtle adds health, Eagle adds speed | Guide |
| 7 | ⚒️ Dwarves' Door *(in the Dwarves' Vault)* | Roll boulders onto plates, stand on the last; then choose | craft | One of three treasures | Stands on a plate |
| 7 | 👁️ Stone Watcher | Move only while the eye is shut | dread | The Ash King starts weaker | Draws the eye away |

## Repetition check

- **Redesigned:** the Old Mill. It and the Great Oak were both "beat what's inside → open the chest". Beating the
  wolves still works, as a shortcut for those who'd rather.
- **Closest pairs, and what's new in the second:** Fox Den / Stone Watcher (both creeping): one is about *where* you
  walk, the other about *when*. Singing Crystals / Floor Is Lava (both memory): a tune in time, against a path in
  space, with a slip that burns. Golem / Stew (both gathering): a friend for keeps, against a trick on others.
- **The places, level by level:** seeing by a flame; fooling a cook; draining rooms; building a helper; choosing a treasure.
  The Kitchen is the third with creeping in it, after the Fox Den and before the Stone Watcher. New here: you decide where he looks.
- **After something loud, something quiet:** the Shy Light, the pool and the embers sit beside the harder ones.

## Magic: how each effect works

Decided by the user, 2026-12-26.

1. **Singing Crystals:** a mysterious shadow creature is behind it. It's a villain for a later story (user, 2026-12-30); who or what it is stays open. (Since 1.7.0 it's glimpsed once in every level, as a hooded figure in dark violet, after the guardian has fallen: `src/game/shade.ts`.)
2. **Golem:** the same shadow creature. Nothing in the game explains it yet; something dark is seen slipping into the stone.
3. **Star beasts:** just a spell, built into the floor. The steps are its letters; it has the energy for one use.
4. **Stone Watcher:** the Ash King keeps part of his own fire in it. Take that fire and he is weaker.
5. **Last Flame:** each lamp is a magical artifact with a circle on it and a little mana left. Lit, it lays the dead to
   rest until that mana is gone (40 s; round the Catacombs' door above, 90 s).
6. **Dreamcaps and fire peppers:** ordinary plants, no magic.
