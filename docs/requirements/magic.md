# Magic rules

How magic must work in this world. The full source is [`guides/spell-execution.md`](guides/spell-execution.md), written for
an RTS; this file says what of it applies here. Where they differ, **this file wins**. Decided by the user, 2026-12-26.
The spells and their numbers are in [`GAME.md`](../../GAME.md#magic).

## Rules we use

1. **Three needs:** intent, a magic circle and mana. Intent is typing the letters, or touching an object with a circle copied onto it.
2. **Charging:** big spells take time while their mana flows in, and go off exactly once, when fully paid. How long depends
   on the spell and its level. Today the four-letter spells charge; shorter ones are instant.
3. **What breaks a charge:** losing one of its needs. Here that's no mana left, or a heavy blow. Walking and light hits don't.
4. **Lost mana:** each spell decides what happens to mana already spent.
5. **After release** a paid spell lives on its own.
6. **Mana** is the hero's plus the artifacts'. It's one of an artifact's characteristics. Heroes never share it.
7. **Cost** follows energy, complexity, distance, duration, precision and size, also as a spell grows.
8. **Resists** need a physical reason. Each monster's is in `src/wiki/monsterNotes.ts`. The Orc Shaman's is an amulet you can see:
   a disc of bone, which heat and lightning hardly pass through (user, 2026-12-30).
9. **Every magical effect in the world**, quests included, needs an energy source, someone or something in control, and a reason
   it ends. Ask the user when one is unclear. Answers so far: [`side-quests.md`](side-quests.md#magic-how-each-effect-works).
   The magic round each familiar is its own: it goes out while the familiar is knocked out, and comes back when it wakes (user, 2026-12-27).

## Artifacts and scrolls

- **Artifact:** cast by touch, with one key and no letters. **Scroll:** needs the letters.
- One thing holds one spell, a pair of gloves or boots too, and the wearer must touch it.
- **A circle needs a surface that keeps its shape, and a bigger spell a bigger circle** (user, 2026-12-30):

  | Thing | Longest spell |
  | --- | --- |
  | Staff, two-handed weapon, hard armour (metal, wood, bone, scales) | four letters |
  | One-handed weapon, bow, off-hand (not a quiver), hard helmet, metal belt | two letters |
  | Hard gloves and boots; rings and amulets | one letter |
  | Cloth and leather | none: they bend |
  | Cloth and leather of gear levels 9–10, stitched with gold thread | two letters (gloves and boots one) |

- What each thing is made of, and why that holds a circle or doesn't, is in `src/game/materials.ts`, and to read in the [wiki](../../README.md#the-wiki).
- A spell is copied in only at an outpost, once, for good. The god of magic does it for free. Rings and amulets are too small
  for him: only the **jeweller** can engrave them, for gold. He's a new character, in every outpost after level 3 on (user, 2026-12-30).
- **A hero has places of two kinds** (user, 2026-12-30): spells ready to type, and spells awake in the things worn. One doesn't take the other's place.

  | Hero | Typed | In things | Why |
  | --- | --- | --- | --- |
  | Mage | 4 | 3 | lives by spells |
  | Wildkeeper | 3 | 1 | knows nature magic by heart |
  | Elf Archer, Gnome Warrior | 2 | 1 | fighters with some magic |
  | Knight | 1 | 2 | trusts his armour more than his memory |
  | Gnome Mechanic | 1 | 2 | puts magic into things |
  | Barbarian | 1 | 1 | weapons first |

## Learning and raising

- The god of magic sells **nothing**: no scrolls, books or upgrades (user, 2026-12-28). At his statue spells are chosen and put into artifacts, for free.
- **Magic books** come in three levels: 1 holds one-letter spells, 2 two-letter, 3 four-letter (user, 2026-12-27).
- Each level holds exactly two finds, one in the first chest opened and one from the guardian; nothing else drops spells (user, 2026-12-27).
  1: two one-letter scrolls. 2: one-letter scroll, Book 1. 3: one-letter and two-letter scroll. 4: two-letter scroll, Book 2.
  5: two-letter and four-letter scroll. 6: four-letter scroll, Book 3. 7: none.
- The merchant sells one letter after levels 1–2, up to two after 3–4, all after 5–6 (user, 2026-12-27).
- A book that's found always holds one speciality spell the hero knows and can raise, if there is one of its length (user, 2026-12-27).
- Only scrolls and books found on the way raise a spell, up to the hero's top level for its school.

## Different from the guide

- Enchantments block part of the mana instead of draining it.
- Drawing mana from an object needs no learned skill.

## Later, or not now

- **Later:** throughput (mana per second) of each hero's own.
- **Not now:** original circles that cost less than copies; overload and its injuries.
