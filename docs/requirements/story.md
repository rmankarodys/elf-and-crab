# The story

What's decided, and the words themselves, in one place. Short lines, to be read aloud to a child of 4 to 7.

## Decided by the user (2026-12-30)
- **The Elf** isn't from Udech: he has only been staying there for the last few years. Where he was born isn't said.
- **The Ash King** slept, and something woke him. What it was stays a mystery for now. It wasn't the shadow creature.
- **Ash** falls on the land because he's awake. Udech's fields are in danger, not lost; nobody dies in the opening.
- **The hero is always Triphonus,** whichever hero is played: Elf, Knight, Wildkeeper and so on are what he is. (The Beast Master is now called the Wildkeeper; `beastmaster` stays his key in the code and in saves.)
- **The midnight visitor** in the opening is the familiar.
- **The shadow creature** is someone else: a villain, kept for a later story. It looks like a hooded figure in dark violet, its face never visible, mysterious but not creepy (user, 2026-12-30). Until then it's only glimpsed, after a level's guardian has fallen, and nothing explains it.
- **The goal** is to stop him, not to kill him. At the end the dragon can get away.

## The opening
Words and pictures by the user (2026-12-30), five in all (`src/game/tale.ts` has the words, `src/ui/tale.ts` and `menu.css` the pictures, `public/art/tale-*.webp`). Plays once for
each new player; any key or tap goes on to the next picture, Esc or Skip ends it; "The story" on the main screen shows it again.

1. **The village.** "Nestled between the mountains and the ancient forests lay the little village of Udech. / Life here was peaceful, predictable, and, according to some, terribly boring."
2. **Our hero.** "Among its villagers was a young {hero type} named Triphonus." Then what he's like:

| Hero | |
| --- | --- |
| Elf | A rather good archer, a terrible fisherman, and far too curious for his own good. |
| Knight | Brave, honourable, and still waiting for something worth fighting. |
| Mage | A talented student of magic with a remarkable ability to set things on fire accidentally. |
| Barbarian | Exceptionally strong, surprisingly gentle, and always hungry. |
| Wildkeeper | More comfortable talking to animals than to most villagers. |
| Gnome Mechanic | A brilliant inventor whose inventions occasionally worked as intended. |
| Gnome Warrior | *(none given yet)* |

3. **The Midnight Visitor** (the familiar)**.** "That night, while Triphonus slept, a strange little creature appeared beside his bed. Wrapped in magical flames, it stood there silently. / Then, somewhere deep within his
   dreams, Triphonus heard a sound…"
4. **More Than a Dream.** "When Triphonus awoke, the creature was gone. / He would have dismissed it all as a dream, if not for the broken amulet lying on his windowsill. / A faint trail of magic led from it, deep into the forest."
5. **The Adventure Begins.** "Triphonus {preparation}, packed some provisions, and followed the glowing trail into the woods. / He had no idea how far this journey would take him. / Or how much depended on it."

What he does to get ready (`ready` in `src/game/tale.ts`; **first drafts, for the user to correct**):

| Hero | {preparation} |
| --- | --- |
| Elf | strung his bow |
| Knight | polished his shield |
| Mage | put out a small fire |
| Barbarian | ate a second breakfast |
| Wildkeeper | said goodbye to the chickens |
| Gnome Warrior | sharpened his axe |
| Gnome Mechanic | tightened a few loose screws |

**The voice** (recordings by the user, 2026-12-31, in Ukrainian; the words on the screen are English): `src/voice/tale-<look>.mp3` for every hero, `tale-<look>-<hero>.mp3` for one alone.
For now every hero has the same five, though 2 and 5 speak of the Elf (user, 2026-12-31). A picture stays until its voice has finished, and it's as loud as Sound in the settings. The music drops to a quarter meanwhile (`UNDER_VOICE` in `src/game/audio.ts`).

The familiar's portrait isn't shown here any more: he hasn't met it yet, and its eyes look out of the woods in the last picture. The opening no longer names the Ash King.

**The broken amulet** is always in the bag, beside the gold (user, 2026-12-31): it can't be worn, sold or dropped. Its few words (`KEEPSAKE` in `src/ui/inventory.ts`) are a **first draft, for the user to correct**; the picture is cut from the painting (`public/art/items/keepsake-amulet.webp`).

**In the game:** the same glowing trail, in the picture's blue and violet, runs along the Woodland's footpath from the hero's feet for 15 m, and ends (`src/world/magicTrail.ts`; both screens). It's only to look at. The dragon's introduction comes later, and so do these colours on the familiar (user, 2026-12-30).

## The ending
Built in 1.7.0 (`src/game/deeds.ts` has the words). Shown when he walks through the golden gate. **The words are first drafts, for the user to correct;** the pictures are stand-ins until
the user paints them (what each should show is in italics). At most four friends are shown, only those who were helped.

1. *The Ash King flying away over the mountains, seen from behind, the sky clearing.*
   "The Ash King was tired. He looked at Triphonus for a long time. Then he spread his wings and flew away, over the mountains."
2. *Rain over Udech; the wheat and the apple trees green again.*
   "And the ash stopped falling. In Udech the rain washed the wheat clean, and the apple trees were green again."
- **The little fox.** *The kit on a forest path at dusk, his tail glowing, a lost traveller behind him.* "In the Woodland, the little fox has a lantern tail as bright as his mother’s. He shows lost travellers the way."
- **The fawn.** *The fawn leaping among the herd in a sunny glade.* "The fawn runs with the herd now. No wolf can catch her."
- **The shy light.** *A small round light at the mouth of the cave, under the stars.* "The shy light isn’t so shy any more. On quiet nights it comes to the mouth of the cave, to look at the stars."
- **Sir Aldric.** *Sir Aldric at rest on his tomb, sword on his chest, one candle.* "Sir Aldric kept his word. Now the old knight sleeps, and nobody will wake him again."
- **The caravan folk.** *The caravan folk at a village fire, telling their children.* "The caravan folk are home. They tell their children who opened the cages."
- **The golem.** *The golem at a workshop door, a birds’ nest on his shoulder.* "The golem stands at the workshop door. The birds have built a nest on his shoulder, so he keeps very still."
- **The five little fires.** *Five small fire creatures in a hearth, one of them peeping over the edge.* "Five little fires sit in their hearth, warm and well behaved. Nearly always."

Last. *The hero walking home to Udech, an open door with light in it.* (With a familiar, both.)
"And Triphonus went back to Udech. He wasn’t born there. But it was home." With a familiar: "Not alone, of course."

## After a loss
The little fox, if he was brought home in the Woodland (user, 2026-12-30), else the merchant: "You brought me home, so I looked for you." or "There you are! I’ve seen worse.", and then one
tip about whoever beat him, for each monster its own (`TIPS` in `src/game/deeds.ts`; first drafts as well). A tip that needs magic he doesn't know has another in its place (`WITHOUT`). Fire he lit himself has its own.
