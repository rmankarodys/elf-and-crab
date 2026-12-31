# Elf & Crab: the game and its mechanics

**Play it:** https://elf-and-crab.onrender.com

This file describes how the game plays. [README.md](README.md) covers the same ground in more technical depth, with how it's built.

- [What it is](#what-it-is)
- [A run, start to finish](#a-run-start-to-finish)
- [Controls](#controls)
- [Heroes](#heroes)
- [Fighting](#fighting)
- [Levels and skills](#levels-and-skills)
- [Magic](#magic)
- [Gear, gold and potions](#gear-gold-and-potions)
- [The familiar](#the-familiar)
- [The seven levels and their monsters](#the-seven-levels-and-their-monsters)
- [Outposts](#outposts)
- [Quests](#quests)
- [Difficulty and progress](#difficulty-and-progress)

## What it is

A third-person fantasy action game that runs in the browser. A hero fights through seven levels, from a forest to a
dragon's lair. Play alone, or together with a child:

- **The hero** plays on a computer, or a phone or tablet: fighting, skills, magic and gear.
- **The familiar** plays on a tablet: a small magical animal that stuns, heals and shields. It has simple controls, made for ages 4 to 7.

Every level is generated afresh each run, so no two runs have the same map.

## A run, start to finish

1. Pick a hero and type your name. A new player first sees the story: five pictures with a few lines each, told aloud in Ukrainian (any key or tap goes on, Esc or Skip ends it).
   It's shown once; **The story** on the main screen shows it again.
2. You arrive in the south of a level. **Packs** of monsters sleep around it and wake when you come into view.
3. Kills give **experience**, and now and then a **part of the monster** to sell (orcs and goblins carry some **gold** too), gear or a potion.
4. The level's **guardian**, a boss, waits in the far north. You can leave other packs behind.
5. When the guardian falls, the **merchant** and the **god of magic** appear and the way on opens. With a familiar along,
   runes seal the exit first: the familiar breaks the seal by solving 3 riddles.
6. Walk on to the next level. After the last guardian, the Ash King, step through the golden gate to win.

The last picture shows what became of those you helped: the more you helped, the longer the ending.

If the hero's health runs out, the run is over, but you can go on from one of your last three saves. The little fox (if you brought him home) or the merchant has a tip about whoever beat you. In a new run, hero level, skills, spells and gear start fresh. You set out in simple clothes (armour, pants, belt, boots, and gloves for the Elf and the Knight): 2% and 1% less damage, 3 health, 1% damage, 1% speed. Anything you find is better, and the merchant gives 1 gold apiece.

**Saves:** the game saves by itself at the start of every level after the run's first, and whenever the hero goes into a building or cave or comes out of one. On the road it saves about once a minute as well, when no monster is after him, until the guardian falls; each of these takes the place of the last. The last three are kept for each player; **Continue** on the main screen lists them. A save has everything: the hero, his gear, skills and spells, the familiar's cards, and the same level with its beaten monsters, opened chests, finished quests, loot on the ground and explored map. Quests you hadn't finished start over. Saves stay in that browser: another computer or tablet has its own.

## Controls

| Key | What it does |
| --- | --- |
| W A S D | Move |
| Mouse | Look and aim (the wheel zooms) |
| Left click | Attack (hold it down) |
| 1–4 | Skills (Space is always the first one) |
| Z X C V B N | Type a spell's letters |
| Right click or left Shift | Cast the typed spell |
| 5, 6, … | Cast the spell in an artifact you wear |
| Q / E | Drink a health / mana potion |
| F | Talk, trade, open |
| I / T / R / J | Bag / skills / spells / quests |
| Shift + 1–4 | Raise that skill after a level-up |
| M | Big map (orange dots are your quests). Where you haven't been is blank; what you've only seen from a tower is black and white; where you've been is in colour |
| U | Silence everything, and back |
| Esc | Pause |

**Settings** (on the title screen, on the pause card, and behind the gear on the tablet): music and sound, each on or off and with
its own volume, and on the hero's screen whether the camera shakes at big blows, and full screen (also a button on the title screen).
They are kept on that device, but for full screen, which browsers only start at a click. In Chrome and Edge, Esc still pauses in
full screen, and holding it leaves; in other browsers Esc leaves full screen as well.

On touch screens, the left thumb moves, the right thumb looks around, and buttons do the rest.

## Heroes

**For now the Elf Archer, the Knight and the Barbarian can be played.** The others are on the shelf until they have their new looks.

| Hero | Race | Health | Armour | Best weapon | Style |
| --- | --- | --- | --- | --- | --- |
| 🏹 Elf Archer | Elf | 100 | – | Bow | Quick, deadly from afar |
| 🛡️ Knight | Human | 150 | 25% | One-handed | The toughest; stuns and blocks |
| 🔮 Mage | Human | 85 | – | Staff | Fragile; lives by spells, double mana refill |
| 🪓 Barbarian | Human | 125 | 10% | Two-handed | Leaps in; heals when close to death |
| 🐺 Wildkeeper | Elf | 105 | 5% | Two-handed | Wolves and a bear fight along |
| ⛰️ Gnome Warrior | Gnome | 140 | 20% | Two-handed | Gets tougher with every hit taken |
| 🔧 Gnome Mechanic | Gnome | 110 | 5% | One-handed | Builds turrets and a walking robot |

### Adrenaline
Use a skill that carries the hero away (Dash, Leaping Chop, Blink or Shield Charge) just as a foe strikes, or as a shot goes by: "Close one!"
One stamina comes back, and for 3 seconds the next blow or shot is 75% stronger. Heroes without such a skill (the Wildkeeper and the gnomes) don't get it.

### Learning by playing
A new player is taught one thing at a time, in one line over the game: walking, shooting, the first skill, the first spell, and adrenaline. Each line goes away
once it's done, or after 40 seconds (then it comes back in the next level). The first skill is offered between walking and shooting. Each profile keeps what it knows;
whoever has been past level 1 is only told about adrenaline.

### Gamepad
Plug it in and press any button; its buttons then show in place of the keys, until a key or the mouse is used. Unplugged in the middle of the game, it pauses. Aiming is helped as much as on a touch screen.

| Button | In the game | In a menu |
|---|---|---|
| Left / right stick | Walk / look | Choose / scroll |
| RT | Attack (hold) | |
| B, X, Y, RB | The four skills | B: back |
| LB held, with A B X Y ◀ ▶ | The spell letters Z X C V B N | |
| LT | Cast | |
| A | Talk, open, start | Press the button chosen |
| ◀ ▶ | Health / mana potion | Choose |
| ▲ ▼, left / right stick pressed | Bag, skills, quests, magic | Choose |
| View, Menu | Map, pause | Menu: back to the game |

**Races:** humans have 1 extra stamina, elves dodge 1 hit in 10, gnomes find 15% more gold but can't climb cliffs.

## Fighting

**Four things to watch:**

| | |
| --- | --- |
| **Health** | Comes back slowly (6 a second) after 4 seconds out of a fight |
| **Stamina** | Pays for skills: 4 charges (5 for humans), one back every 4 seconds, and one for a [close dodge](#adrenaline) |
| **Mana** | Pays for spells: 100 points, 1 back a second (2 for the Mage), five times as fast beside the god of magic's statue |
| **Experience** | Fills towards the next level |

**The weapon in hand decides how you attack.** Any hero can use any weapon, but does 15% more damage with its best type.

| Weapon | Attack | Damage | Every |
| --- | --- | --- | --- |
| 🗡️ One-handed | Quick cut at everyone in front, 3 m | 18 | 0.45 s |
| 🪓 Two-handed | Heavy, wider swing, 3.4 m | 26 | 0.62 s |
| 🏹 Bow | Arrows | 10 | 0.36 s |
| 🔮 Staff | Magic bolts that fly through foes | 12 | 0.42 s |
| ✊ None | Punches, 2.2 m | 6 | 0.45 s |

Skills and most attack spells do a share of a normal hit (150%, 200% and so on), so they grow with your weapon.

**Resistance:** each kind of monster shrugs off part of one or two types of damage, 80% at most. Fire elementals barely feel
fire; ghosts take half from weapons. A 🛡 beside a damage number means much of it was resisted.

**Bosses** warn before many of their big attacks with a ring on the ground. At half health they roar and enter a second,
faster phase with new moves.

## Levels and skills

The hero and the familiar share one level, **1 to 12**. Each level gives a **skill point**, the first included.

- You start with no skills: the first point picks one.
- Most skills have 4 levels. The same skill can't be raised twice in a row while another can take the point.
- The **ultimate** (in bold below) opens at level 8.
- The merchant takes all points back for gold (40 × your level), to spend again.

Numbers below run from skill level 1 to 4. "Passive" skills always work and cost nothing.

**🏹 Elf Archer**

| Skill | Stamina | Cooldown | What it does |
| --- | --- | --- | --- |
| Dash | 1 | 5 / 4 / 3 / 2 s | Roll 4 m (5.5 m from level 2); nothing hits you on the way, but you can't roll through a foe |
| Double Shot | 1 | 10 / 9 / 8 / 7 s | The next 3 shots loose 2 arrows, 3 from level 3 (he holds the bow level for them) |
| Headshot | passive | | 3 / 6 / 9 / 13% chance an arrow kills outright; bosses take double damage |
| **Bågskytt** | 3 | 30 s | Five arrows in a blink, with double the headshot chance |

**🛡️ Knight**

| Skill | Stamina | Cooldown | What it does |
| --- | --- | --- | --- |
| Sword Sweep | 2 | 10 / 9 / 8 / 7 s | 150 / 175 / 200 / 225% to everyone in a half circle, a full circle at level 4 |
| Shield Bash | 1 | 8 / 7 / 6 / 5 s | Stuns one foe for 1 / 1.5 / 2 / 2.5 s |
| Shield Block | passive | | 30 / 40 / 50 / 65% chance to stop a hit from the front |
| **Shield Charge** | 3 | 35 s | Carries foes 10 m along: 200%, a 2 s stun, then you hit 30% harder for 6 s |

**🔮 Mage** (only two skills, as spells are its main thing; its ultimate has 4 levels instead)

| Skill | Stamina | Cooldown | What it does |
| --- | --- | --- | --- |
| Blink | 1 | 8 / 7 / 6 / 5 s | Vanish and appear 5 / 6 / 7 / 8 m further on |
| Spell in Reserve | 1 | 12 / 10 / 8 / 6 s | Pay for a spell now, cast it later; up to 30% cheaper, and two spells at level 4 |
| **Mana Blast** | 3 | 35 s | All your mana at once: 1 / 1.5 / 2 / 2.5 damage a point to everyone near; nothing resists it |

**🪓 Barbarian**

| Skill | Stamina | Cooldown | What it does |
| --- | --- | --- | --- |
| Leaping Chop | 1 | 9 / 8 / 7 / 6 s | Leap 5 m (7 m from level 3) for 150 / 175 / 200 / 225% around the landing |
| Battle Roar | 2 | 14 / 13 / 12 / 10 s | Scares off everyone within 4 / 5 / 6 / 7 m; bosses hit 30% weaker |
| Wild Blood | passive | | Heals up to 1 / 2 / 3 / 5% a second, more the lower your health |
| **Rampage** | 3 | 40 s | 8 s of free leaps; every kill readies the next |

**🐺 Wildkeeper**

| Skill | Stamina | Cooldown | What it does |
| --- | --- | --- | --- |
| Summon Bear | 2 | 40 / 36 / 32 / 28 s | A bear with 150 / 200 / 250 / 300 health fights for 20 s and draws monsters to it |
| Wild Roar | 1 | 20 / 18 / 16 / 14 s | Your animals attack 20 / 30 / 40 / 50% faster for 6 s and heal by the same share |
| Wolf Pack | passive | | 1 / 2 / 3 / 4 wolves with 40 / 50 / 60 / 70 health; a fallen one is back after 15 s |
| **Werebear** | 3 | 45 s | 12 s as a bear: 200% claws, 40% less damage taken, no spells |

**⛰️ Gnome Warrior** (two skills, and an ultimate with 4 levels)

| Skill | Stamina | Cooldown | What it does |
| --- | --- | --- | --- |
| Ground Slam | 2 | 10 / 9 / 8 / 7 s | A crack runs 6 / 7 / 8 / 10 m ahead: 125 / 150 / 175 / 200%, and trips everyone on it |
| Thick Armour | passive | | Each hit taken cuts the next by 4 / 5 / 6 / 7%, up to 5 times over |
| **Mountain King** | 3 | 45 s | A giant for 10 s: 150 / 175 / 200 / 225% swings, 30% less damage taken |

**🔧 Gnome Mechanic**

| Skill | Stamina | Cooldown | What it does |
| --- | --- | --- | --- |
| Turret | 2 | 14 / 12 / 10 / 8 s | A gun that shoots by itself for 20 s; two at once at level 4 |
| Steam Blast | 1 | 9 / 8 / 7 / 6 s | 100 / 125 / 150 / 175% ahead, throws foes back and burns them |
| Spare Parts | passive | | 20 / 25 / 30 / 40% of kills drop scrap: 1 stamina back, and it mends machines |
| **Steam Robot** | 3 | 45 s | 12 s in a robot with its own 250 health and 200% punches, no spells |

## Magic

**Casting:** type the spell's letters, then right click or press left Shift. You can cast while moving. Letters that make no
spell fizzle.

**Charging:** spells of one or two letters go off at once. The big, four-letter ones charge first: a magic circle fills up around the
hero while the mana flows in. You can walk, dash and blink meanwhile, but not attack or cast another spell. Ordinary hits don't
break a charge. A heavy blow (a charging boar, a golem's punch, most guardians' attacks) or running out of mana does, and
the mana already spent is gone. If there's no monster left to cast it on, the mana comes back.

| Spell | Charges, spell level 1 to 5 |
| --- | --- |
| 🌋 Meteor | 1 / 0.9 / 0.8 / 0.7 / 0.6 s |
| 🌪️ Sky Drop, 🗿 Petrify | 1.2 / 1.1 / 1 / 0.9 / 0.8 s |
| ⛈️ Storm | 1.5 s at every level |
| 🌩️ Thunderbolt | 1.6 / 1.45 / 1.3 / 1.15 / 1 s |
| 🕊️ Second Chance | 2 / 1.8 / 1.6 / 1.4 / 1.2 s |

| Letter | School |
| --- | --- |
| Z | 🔥 Fire |
| X | 💧 Water |
| C | 🌪️ Air |
| V | ⛰️ Earth |
| B | ⚡ Lightning |
| N | ☀️ Light |

**Learning:** spells come from **scrolls** (one spell) and **magic books** (pick one of three). Magic Book 1 holds
one-letter spells, Book 2 two-letter spells and Book 3 four-letter spells. A book you find always has one of your speciality spells to
raise, if you know one of that length.

Each level holds two spells; ordinary monsters and other chests have none:

| Level | In the first chest you open | From the guardian |
| --- | --- | --- |
| 1 | one-letter scroll | one-letter scroll |
| 2 | one-letter scroll | Magic Book 1 |
| 3 | one-letter scroll | two-letter scroll |
| 4 | two-letter scroll | Magic Book 2 |
| 5 | two-letter scroll | four-letter scroll |
| 6 | four-letter scroll | Magic Book 3 |
| 7 | none | none |

The merchant sells one-letter spells after levels 1 and 2, up to two letters after 3 and 4, and all of them after 5 and 6.

Every hero can learn every spell, but raises only its own schools above level 1, up to level 5. Only scrolls and books found on
the way raise a spell. The god of magic sells nothing: at his statue you choose your spells and put them into artifacts, for free.

| Hero | Schools it can raise | Spells ready to type | Spells awake in things |
| --- | --- | --- | --- |
| Mage | Fire, water, air, lightning, earth | 4 (starts with Fireball) | 3 |
| Wildkeeper | Earth, water | 3 | 1 |
| Elf Archer | Air, lightning, water | 2 | 1 |
| Knight | Light, earth | 1 | 2 |
| Gnome Warrior | Earth, fire | 2 | 1 |
| Gnome Mechanic | Fire, lightning | 1 | 2 |
| Barbarian | Fire, air, lightning | 1 | 1 |

**Choosing spells:** the top of Magic (R) shows how many spells you can have ready, which ones are, and your hero's specialities (★): the schools whose spells you can raise. Click a spell on the wheel to
read what it does now, at the next level and at the last one. At the god of magic's statue, *Make ready* and *Put away* change your choice
(a double click does the same); when there's no room, pick the ready spell it should replace.

**Spells in artifacts:** at the god of magic's statue you can copy a spell you know into something you own: open Magic (R), and under
the wheel press *Put a spell into an artifact*, pick the spell and the thing, and press *Put it in*. For rings and amulets go to the **jeweller**, a dwarf
with a silver beard at his bench in every outpost from the Old Chapel on: he engraves them for 40 gold, and 20 more for each level behind you (100 after level 3, 160 after level 6).

- One thing holds one spell. A magic circle needs a hard surface, and a longer spell a bigger one:
  - a staff, a two-handed weapon or hard armour: up to four letters
  - a one-handed weapon, a bow, a shield or knife, a hard helmet, a metal belt: up to two
  - metal gloves and boots, rings and amulets: one
  - cloth and leather: none, but from gear level 9 gold thread holds up to two (gloves and boots one)
- It's for good: a filled slot can't be changed or emptied. The spell keeps the level it had when it was copied, and you keep it in your spellbook too.
- You have to touch it, so only what you wear counts. It gets its own icon on the bar, with a small picture of the thing; one key (5, 6, …) or a tap casts it, with no letters. Mana, aiming and charging stay the same.
- A spell from a scroll or book always needs its letters.
- Spells in things have places of their own (the table above). Wear more than that, and you choose in Magic (R) which are awake. A spell you also have ready to type takes no place.

**The spells** (ranges run from spell level 1 to 5)

| Spell | Letters | Mana | What it does |
| --- | --- | --- | --- |
| 🔥 Fire Enchant | Z | blocks 10–50% | Hits set foes burning for 1–5 s |
| ☄️ Fireball | ZZ | 20 | Flies like an arrow: 150–250%, half to foes beside |
| 🌋 Meteor | ZZZZ | 40 | Aim a circle, then it falls: 200–400% in 3–5 m |
| ❄️ Ice Enchant | X | blocks 10–50% | Hits slow foes by 10–50% and add ice damage |
| 🌊 Tidal Wave | XX | 25 | Rolls 10 m ahead: 100–160%, carries foes away; freezes from level 4 |
| ⛈️ Storm | XXXX | 50–70 | Rages around you for 5 s: 50–90% a second in 9–13 m; freezes from level 4 |
| 🌬️ Gust | C | 15 | Throws foes 4–8 m back; much more damage if they hit a wall |
| 💨 Haste | CC | 25 | Run and attack 15–35% faster for 8 s |
| 🌪️ Sky Drop | CCCC | 50 | Lifts everyone near and slams them down: 180–340% |
| 🪨 Stone Skin | V | 20 | Soaks up 20–60 damage |
| 🧱 Rock Wall | VV | 25 | A wall 4–8 m wide hurts foes beside it and stops them and their shots, not yours |
| 🗿 Petrify | VVVV | 50 | Turns everyone near to stone; your next hit does 200–400% more |
| ⚡ Electric Enchant | B | blocks 10–50% | Hits leap to 1–3 more foes |
| 🔋 Overcharge | BB | 25 | For 8 s every hit also calls a bolt: 30–50% of the hit |
| 🌩️ Thunderbolt | BBBB | 50 | One bolt on the strongest foe in sight: 500–900% |
| 🔆 Flash | N | 15 | Blinds everyone near for 2–4 s: their attacks miss |
| 💛 Healing Circle | NN | 30 | Heals 3–7% of your health a second for 8 s while you stand in it |
| 🕊️ Second Chance | NNNN | 50 | If you'd die within 20 s, you come back with 30–70% health |

- **Enchantments** are switched on or off. While on, each blocks part of your mana. Several can be on together.
- **Wet:** water spells leave foes wet for 5 s. They take 30% more from lightning and 30% less from fire.

## Gear, gold and potions

Monsters, chests and guardians drop gear in three rarities: **common**, **rare** and **epic**, and in ten levels, which make three groups:

| Group | Gear levels | Found on levels | Bonuses (common / rare / epic) |
| --- | --- | --- | --- |
| A | 1–3 | 1–2 | 1 / 2 / 2 |
| B | 4–6 | 3–4 | 2 / 2 / 3 |
| C | 7–10 | 5–7 | 2 / 3 / 3 |

A common piece of group C beats an epic one of group A. A piece's picture shows its level, from plain to gilded. About one weapon or worn piece in seven is one of a kind instead (a Stag Helm, a Reaper’s Scythe, a Serpent Ring): its look says nothing of its level, but it always has the same bonuses, each as good as its rarity and level allow. A Reaper’s Scythe is always for critical hits, then damage, then mana; a Lion Shield for armor, then health, then damage. A common one from the first levels has only the first of its three. Seven have a **rule** of their own besides (★ in the bag), whatever their rarity: the table below. Among them is the **Hunter’s set**, ten pieces from circlet to quiver, made for an archer. The merchant sells
the gear of the level you've just cleared; what a quest gives is one level better, up to 10. A run started from a later level
begins with plain gear from the level before. Chests far off the path hold more. What they look like goes by the level, and there are always two kinds: one people made (a forester's chest, a miner's tub, a stone coffer, an orc war chest, a sea chest, a smith's strongbox) and one nobody did (a hollow stump, a geode, a spiders' cocoon, a beast's skull, a giant clam, a bubble of hardened lava). They open alike and hold the same. Guardians always drop a rare or epic piece, and each but the last [a scroll or a magic book](#magic).

| One of a kind | Its rule |
| --- | --- |
| Potion Belt | Potions give half as much again |
| Snow Boots | Nothing slows you: no web, no ice, no acid |
| Genie Slippers | Jumping and climbing cost no stamina |
| Magma Gauntlets | Burning ground doesn't hurt you |
| Dragon-Tooth Necklace | After a close dodge, two strong blows instead of one |
| Little Gold Key | Twice the gold in every chest |
| Reaper's Scythe | Every foe you beat gives back 5 mana |

- **The hero wears** a weapon, off-hand, helmet, armour, cape, belt, gloves, pants, boots, amulet and two rings.
- **The familiar wears** a collar and a charm.
- **Bonuses:** damage, attack speed, critical hits, health, armour, speed, mana, stamina, and the familiar's strength.
- **The Broken Amulet** from the story lies beside the gold in the bag, from the start. It takes no square, and it can't be worn, sold or thrown away: only looked at.
- **The bag** holds 16 things and is shared by both players. It shows the hero in what they wear; click a place on them and the things that fit it light up.
- **Weapons** have a list of their own in the bag: the one in hand first, then the strongest, with damage a second and the change from the one you hold. *Use* takes one in hand.
- **Monsters' parts:** about 4 kills in 10 leave one: a wolf's fang, a beetle's horn, a goblin's cog. Every guardian but the Ash King leaves a
  trophy. They fly to you like coins and go into a pouch, the *Parts* half of the bag, ten to a square; it never fills up. They're only for selling:
  the merchant buys them one by one or all at once. Both players can sell them. The sign at his stall says how many you have, and
  they lie on the parchment in the middle as the trade opens.
- **Gold** comes from chests, quests, selling, and orcs and goblins (half of them have some). Other monsters carry none; the Ash King guards a hoard.
- **Potions:** health gives back 40, or a third of the hero's health if that's more, and cures poison; mana gives 50. Drunk in a fight, either gives a charge of stamina as well. Up to 10 of a kind share one square of the bag.

| Level | Parts, and what the merchant pays for each |
| --- | --- |
| 1 | Beetle Horn 7 · Vine Thorn 7 · Snake Fang 9 · Wolf Fang 10 · Boar Tusk 13 · Heartwood 14 · Queen's Horn 55 · Bear's Crystal 55 |
| 2 | Slime Jelly 8 · Spider Silk 10 · Spore Cap 11 · Mold Clump 14 · Worm's Tooth 75 |
| 3 | Old Bone 12 · Ghost Dust 15 · Zombie Tooth 18 · Fallen Crest 40 · Soul Gem 95 |
| 4 | Orc Tusk 8 · Shaman's Amulet 14 · Broken Shield 25 · Chieftain's Tusk 60 |
| 5 | Brass Cog 10 · Rivets 10 · Rotor Blade 11 · Water Pearl 20 · Golden Cog 70 |
| 6 | Wind Feather 18 · Living Ember 22 · Golem Stone 60 · Inferno's Heart 155 |

**What the hero wears is seen on him**, on both screens: helmet, armour, cape, belt, gloves, pants, boots, amulet, rings, off-hand and weapon each look like their picture. There is a pair of pants for each armour. Weapons (but bows), off-hand things, collars and charms have a shape of their own for each rarity: plain, then a knight's, then one out of a tale. Under it he has a plain shirt and shorts, and bare feet: that is how a new run starts, with only his weapon, and each thing he finds covers a little more. He is never without them. (The full outfits are for choosing a hero, at the camp.) The Knight keeps his shield unless he wears another, and the Elf his quiver; under a helmet the Barbarian's mane is tucked away.

**The Elf shows how he is doing**, on both screens: a blow throws him the way it came from; below 30% health he bends over with a hand to his ribs; poison turns him green and unsteady; slowed, he labours. Left alone, he tries his bowstring, counts his arrows or reads the ground.

**The merchant** appears after each guardian but the last. He shows twelve things: one weapon of each type, four pieces of gear, a spell book and a scroll (only spells that are new to the hero; more gear once there are none), and ten of each potion. He buys anything for 30% of its worth, and resets skills. The last 12 things sold to him can be bought back for what he paid, until you leave the level.

## The familiar

The second player opens the game on a tablet with a QR code or room code and picks a creature. It bites monsters it
touches, casts two spells and fetches loot. If the tablet loses the connection, the same code brings the familiar back just as it was.

| Creature | Spells | Ultimate |
| --- | --- | --- |
| 🦀 Crab | Magic Burst (stuns everyone near), Shell Shield (blocks a hit on the hero) | 👑 King Crab: giant slams for 6 s |
| 🦫 Capybara | Soothing Spring (a healing, slowing pool), Calm Aura (foes stop chasing) | 🌊 Hot Spring Flood: a huge warm pool |
| 🐺 Wolf | Pounce (leaps through foes), War Howl (foes flee, the hero gets faster) | 🌕 Moon Pack: three spirit wolves |
| 🐠 Goldfish | Bubble Shield (blocks 2 hits), Water Jet (knocks back and slows) | 🌊 Tidal Wave: a great rolling wave |
| 🦎 Iguana | Tongue Lash (yanks and stuns a foe), Jade Ward (heals the hero, slows foes) | 🐉 Jade Dragon: roots everyone near, shields the hero |

**Two ways to play:**

| | 🐣 Little (4–5 years) | 🐾 Grown (6–7 years) |
| --- | --- | --- |
| Moving | Steer, or let go and it follows the hero | Steer |
| Spells | Aim themselves | Aimed by where it faces |
| Growing | By itself | Picks one of two cards each level |
| Health (a little more or less by creature) | 400 | 250 |
| Out of health | Dizzy for 4 s, then fine | Knocked out until the hero stands by it for 2 s, or 15 s alone |
| Riddles | Find the same picture | Counting, what comes next, small sums |

**Playing together:**

- **Power meter:** fills as the familiar helps. When it's full, the ultimate is ready.
- **Combos:** if the hero hits a foe the familiar has just stunned, slowed or thrown, the hit does 30% more. Five in a row drop gold.
- **Pings:** the familiar can mark *Look here!*, *Danger!*, *Loot here!* or send hearts.
- **Rune seals:** the familiar's riddles open the exit and give the hero 20 health.

## The seven levels and their monsters

| | Level | Who lives there | Guardian |
| --- | --- | --- | --- |
| 1 | [The Woodland](#1-the-woodland) | Forest beasts and living plants | 🐻 The Crystal Bear |
| 2 | [The Crystal Cave](#2-the-crystal-cave) | Creatures of the deep | 🪱 The Giant Cave Worm |
| 3 | [The Crypt](#3-the-crypt) | The undead | 💀 The Necromancer |
| 4 | [The Orc Fort](#4-the-orc-fort) | Orcs | 🪓 The Orc Chieftain |
| 5 | [The Flooded Hall](#5-the-flooded-hall) | Goblins and water elementals | ⚙️ The Scrap Boss |
| 6 | [The Lava Chamber](#6-the-lava-chamber) | Fire, wind and stone elementals | 🔥 The Inferno |
| 7 | [The Ash King's Lair](#7-the-ash-kings-lair) | The dragon, alone | 🐉 The Ash King |

You always arrive in the south, and the guardian holds the far north. The first six levels have three named landmarks to find your way by,
and chests with loot.

**In the monster tables:** health and damage are what monsters start from: the [difficulty and the level](#difficulty-and-progress) multiply them (a hero has 85–150 health). *Damage* is for the
monster's main attack. *Resists* is the share of that type of damage it ignores. Every number, including speed and
range, is in [docs/enemies.csv](docs/enemies.csv).

### Boss areas

Every guardian lives in its own hall and never leaves it; the Beetle Queen keeps to her chamber under the Great Oak. Walk out for more than a second and a half and the boss
gives up, goes back to its place and heals a fifth of its health a second. Fully healed, it's calm again, but it won't call its helpers a second time. It takes no notice of shots
from outside. Its guards may still follow you out.

### Two storeys

Levels 1–6 each lie on two floors, 3 m apart. The upper floor is part of the place: whole halls, stretches of forest and corridors lie up there, cliffs run between, and
stairs or ramps lead up. Between about an eighth and a third of a level is upstairs. It's different every run: sometimes a few wide terraces, sometimes many small ones.

- **From above** your arrows fly 30% further. Monsters that fight hand to hand can't reach you until they've come round by a stair (beetles and spiders climb); those that shoot still can.
- **To get up fast,** climb: walk straight at a cliff and he jumps, grabs its edge and pulls himself up, for a charge of stamina. He can be hit on the way, but isn't knocked off. Pull back to let go and jump down again, for free.
  Where there are fences, go up through their gaps. He won't climb while shooting, or as a giant, a bear or a robot. Your familiar and most monsters still need the stairs, and so do the gnomes: they are too short for a cliff, but climb ladders and ropes like anyone.
- **Beetles and spiders climb after you.** They crawl straight up a cliff, unless a ramp is near: slowly, 2 to 2.6 seconds, one at a time on each bit of wall. Shoot them on the way; a push or a stun
  knocks them off, and they need 2 seconds before they try again. They don't climb down. Ghosts float up the Crypt's ledges in 1.8 seconds.
- **To get down fast,** jump: it costs 1 stamina, and nothing can hurt you until you land. Without stamina you stop at the edge; the stairs are always free. In the Woodland, the Cave and the Lava Chamber you can run off any cliff with room to land below, and off the sides of the ramps on your way up. Elsewhere there are
  fences, and you jump through the gaps between two tall posts with banners. Your familiar can do the same.
- **Up there** some of the level's monsters keep watch, and there are up to two more chests than there would be otherwise.

| Level | The upper floor |
| --- | --- |
| The Woodland | Grassy rises with steep banks of earth, roots and ferns |
| The Crystal Cave | Rock terraces and shelves, joined by passages through the rock |
| The Crypt | Whole rooms a floor up; stone stairs fill the corridors between, from wall to wall. A few fenced ledges along the walls, with ghosts near them |
| The Orc Fort | Log-walled ramparts in the courtyards, with boarded ramps |
| The Flooded Hall | Dry stone galleries over the water |
| The Lava Chamber | Terraces on basalt columns |

The guardian's hall, the way in and out and the quests are always on the ground, and there are always two ways to the guardian. The Ash King's Lair has one floor.

### Fallen trees

Three to five fallen trees lie across the Woodland's paths. Walk at one and the hero jumps it by himself, for 1 stamina; nothing can hurt him in the air. With no stamina
left he climbs over slowly, for free, and can be hit. There's always room to walk round. Small monsters go round them, boars and guardians smash them to splinters, shots fly
over, and your familiar scrambles across.

### Boulders and tombs

The Woodland's boulders and the Crypt's tombs are about half the hero's height. Run straight at one and he vaults it on one hand, for 1 stamina; nothing can hurt him on the
way. A tomb can be vaulted from its long sides only. With no stamina left, or with something in the way behind it, he stays on his side and can walk round. His arrows fly
over them, but they still stop the shots of monsters. (A tomb with somebody in it stops his shots too, and opens.)

### Lamps, nets and bells

In every level but the last, things hang near the monsters: in the Woodland only hunters' nets of stones, on long ropes from the great old trees; elsewhere all three, from posts by the walls. A shot (or a blow) sets them off; the aim helps a little.

- **Lamp:** falls and bursts. Everyone within 2.8 m takes twice a plain shot in fire and burns for 4 s. The ground burns too, for the hero as well. Webs go up in flames.
- **Net of stones:** falls on everyone within 2.5 m, for four times a plain shot, and dazes them for 1.6 s.
- **Bell:** wakes monsters within 26 m (not bosses, nor those in the guardian's hall), and they come to see who rang, for 7 s. It always hangs beside a lamp or a net. It rings at every hit, but they only fall for it once in 9 s.

**Burning ground and poison:** low flames and sparks on scorched earth, and bubbles and small puffs on a green puddle. The bright rim shows exactly where it hurts.

**Fires light arrows:** a plain arrow or spear shot over a campfire, a brazier, candles, a lava pit or burning ground catches fire, and sets its mark burning. Arrows with a spell on them already don't.

### What stands about, and what a shot or a blow does to it

The same on both screens. What is struck down stays down until the level starts over. "Times a plain shot" is the hero's own arrow or blow, without extras.

| Thing | Where | What happens |
| --- | --- | --- |
| Brazier | Crypt, a few in the Orc Fort | Shots fly through the flames and burn (monsters' shots fly through too). A blow with a weapon tips it over: 1.5 times a plain shot in fire within 2.2 m of where the coals land, then burning for 3 s. Where they lie, the ground burns |
| Candles | Crypt | A shot through them burns |
| Tomb | Crypt | If somebody lies in it, a shot wakes the two skeletons early, from as far as you like. Shots fly over the others |
| Boiler | Flooded Hall | Any hit: it hisses for 0.9 s, then bursts. Within 3.6 m: three times a plain shot, and thrown back 3 m. It hurts the hero too (14) |
| Crystal | Crystal Cave | A shot leaps off it at the nearest monster in sight within 14 m, once |
| Stalagmite | Crystal Cave | The third hit brings it down: 2.5 times a plain shot within 2.4 m, and dazed for 1 s. The way is clear afterwards |
| Tent | Orc Fort | Fire sets it alight for 5 s (a burning arrow, a fireball, a falling lamp). Monsters within 10 m wake; those within 3.4 m burn. Then the way is clear. It never lights the next tent |
| Spear rack | Orc Fort | It falls the way it was pushed: twice a plain shot to those in front of it |

### In the outposts

He jumps the logs round every great fire (not the one somebody sits on), for 1 stamina like a fallen tree. He vaults what's about waist-high, if there's room behind it: the hunters' table and
woodpile; the miners' table, stacked beams and low walls by the gate; the loose stones at the Old Chapel; the fish tubs at the River Dock; the table and the water trough at the
Dwarf Forge; the sandbags at the Last Watch. Everything taller, spiked, hot or sacred he walks round. (`vault` in `src/world/outpostKit.ts`.)

### How groups behave

Monsters live with their own kind, and each group has its own way of fighting:

- **Beetles** (5 to 7), **spiders** (4 to 6) and **ghosts** (2 to 3) spread out and come from all sides.
- **Wolves** (3 to 4) howl and circle you while one or two go in. The last one left shies away for a moment, then fights on.
- **Snakes** (1 to 2) lie still until you're close, and don't chase you far.
- **Boars** (1 to 2) leave you alone until you come close or hurt one.
- **A treant with 2 or 3 vines** guards its spot; so do **a mushroom and its spore crawlers**.
- **Skeletons** keep in line and arrive together, with their archers behind; some squads are led by an Undead Knight.
- **Orc scouts** (3 to 4) circle you, throwing bolas, while one or two go in. The last one left runs to wake the nearest camp.
- **Orc patrols:** 2 or 3 warriors side by side, with archers behind.
- **An orc command post:** a shield guard who walks between you and the shaman he guards, with a warrior and an archer.
- **Brawlers** (4 to 5), **rotor scouts** (2 to 3) and **wind** (3 to 4) spread out and come from all sides.
- **Goblin gun crews:** 2 or 3 rivet shooters with a bomb lobber. **A tinkerer** has two brawlers and a lobber round him: blow one up and the rest go with it.
- **Water elementals** come in pairs, **fire** in 2s to 4s, sometimes with wind or led by a golem.

### 1. The Woodland

The biggest level (280 m wide, 520 m long): an open forest by day, to cross any way you like: oaks, pines and birches, a few giant ancient trees, sunny glades, two
footpaths, a shallow brook, thickets and mossy boulders. A broad river, flowing south from the mountains, is its east edge: you can wade in a few steps (slower the deeper
you go), then it's too deep. Arrows fly on over it. The brook runs into it, and the trees stand back there and in a few other places for a view. Far off stand blue mountains and the Ash King's smoking
peak to the north, wooded hills all round, and the village of Udech to the south (`src/world/horizon.ts`; a view only: the Old Chapel, the Orc Fort, the River Dock and the Last Watch have theirs, too). Sunbeams, flowers, reeds and lilies. Gusts of wind run through the wood and bow
the trees, ferns and grass one after another. Butterflies, bees at the flowers, dragonflies over the brook, beetles and ladybirds; little birds fly
up, grasshoppers leap aside and deer bolt when you come near. (Elsewhere: moths round the lamps, dragonflies over the Flooded Hall.)

The glowing trail from the story, blue and violet, winds along the footpath for the first 15 metres and ends. It only shows the way: it does nothing else.

*Landmarks:* from south to north, the Ember Oak (red), the Hollow Oak (gold), the Great Oak (white). *Quests:* the Lantern Fox, and one in each of its three places.

**Places to go into** (optional; open the door with F and everyone comes along, and the forest stays as you left it. Nothing can hurt the hero while he opens it, but he can't start with a monster awake right beside him. As a giant, a bear or a robot he just goes through. Every place in the other levels has a door too):

- 🌳 **Under the Great Oak:** burrows eaten into the roots by beetles, with their queen at the end.
- 🐺 **The Old Mill:** a mill on the brook, taken over by wolves.
- 🦊 **The Fox Den:** dark burrows full of sleeping snakes. Opens once the fox kit is home; the far end comes out by the Old Mill, looking at it.

| Monster | Health | Damage | How it fights | Resists |
| --- | --- | --- | --- | --- |
| Armored Beetle | 10 | 8 | Comes in swarms. A strong push turns it on its back for 3 s: no armour there, and double damage | Weapons 40% |
| Venomous Snake | 30 | 12, then 2 a second for 4 s | Coils up, then strikes; its bite is poisonous | Earth 30% |
| Thorn Vine | 22 | 10 | Lashes up close; from up to 7.5 m it grabs you and drags you in (5 damage; a ring warns you) | Water 50%, earth 50% |
| Dire Wolf | 50 | 15 | Very fast: gets right down, leaps to bite (a ring shows where it will land), springs back a step or two, prowls there facing you, comes again. In a pack it howls, and they all run a third faster for 4.5 s | Water 40% |
| Thorn Boar | 90 | 30 | Paws the ground (a red lane shows the way it will come), then charges. Hitting it up close pricks you (4). If it hits a tree or a wall it's dazed and its thorns break | Earth 40% |
| Treant | 90 | 16 | Roots burst up where you stand and slow you; a ring on the ground warns you. Below half health it takes root and heals, twice at most; fire stops it | Water 50%, earth 60% |

**🐻 The Crystal Bear** · 450 health · resists weapons 50%, earth 50% while its crystals hold  
The crystals on its back are its armour: they crack and fall off as you hit it, and once they're gone it takes full damage.  
Swipes, pounds the ground so crystal shards fly out all around, and charges from afar. Get a tree between you and it: hitting one
dazes it. *At half health* it calls 6 beetles, gets faster, sends out a second wave of shards and charges twice in a row.

**👑 The Beetle Queen** · 260 health · resists earth 40% · under the Great Oak  
Bites up close and charges with her horns. While she fights, a clutch of her eggs hatches every 9 seconds, unless you tread on
the eggs first. *At half health* she shrieks and gets faster.

### 2. The Crystal Cave

Winding caverns of rough purple rock, lit only by glowing crystals. Stalagmites narrow the way.

*Landmarks:* the Violet Geode, the Singing Crystal, the Moon Geode. *Quests:* the Shy Light, the Singing Crystals, the Runaway Cart.

**A place to go into** (optional, as in the Woodland):

- ⛏️ **The Lost Mine:** a timbered mouth in the rock. Spiders have moved into its galleries. At the bottom, where the miners
  stopped, wait their chest (120 experience, 80 gold and a health potion) and the Runaway Cart. Ride it out, familiar and all, to a second mouth further north.

| Monster | Health | Damage | How it fights | Resists |
| --- | --- | --- | --- | --- |
| Cave Spider | 22 | 12 | Fast; leaps at you, and spins webs on the ground that slow you (fire burns them away) | Earth 30% |
| Cave Slime | 28 | 9 | Spits acid that slows you; splits into two small ones when it dies, unless it's frozen or stunned | Weapons 40%, water 60% |
| Spore Crawler | 25 | 8 | Throws spore bombs that leave poison clouds, and bursts into one when it dies: kill it from afar | Earth 40% |
| Mushroom Monster | 55 | 14 | Bursts poison all round itself; shot at from afar it hides under its cap (hit it from behind) | Water 40%, earth 40% |
| Living Mold | 80 | 18 | Slow, hard punches; grows back when you stop hitting it, but not once burnt | Water 50%, earth 50% |

**🪱 The Giant Cave Worm** · 420 health · resists weapons 40%, earth 70%  
Each time it has burst up it is stuck for a moment, belly up: no armour, and double damage.  
Burrows, where nothing can hit it, and bursts up under you after a warning ring, spraying acid. Also spits fans of acid aimed
where you're heading. *At half health* it calls 3 spiders, burrows twice in a row and spins out rings of acid.

### 3. The Crypt

A grid of pale stone halls lined with burial niches, with chapels and candles. Some of the stone coffins burst open as you walk past, and
two skeletons climb out.

*Landmarks:* the Grave Obelisk, the Weeping Obelisk, the Bone Obelisk. *Quests:* the Knight Who Would Not Rest, the Gambler, the Last Flame.

**A place to go into** (optional): 🕯️ **The Catacombs**, older graves under the Crypt, behind a pillared front with a skull over the
door. It is pitch dark down there: the flame you carry from the brazier (the Last Flame) is all you see by, and the dead sleep in the
side chambers. A lamp once lit stays lit, and the dead shy away from its light.

| Monster | Health | Damage | How it fights | Resists |
| --- | --- | --- | --- | --- |
| Skeleton Warrior | 35 | 14 | Slashes with a sword. Killed, it falls into a heap of bones and gets up again after 4.5 s, once: break the heap, or use fire or light | Water 40% |
| Skeleton Archer | 30 | 13 | Stays behind the warriors and shoots arrows; springs back when you come close | Water 40% |
| Ghost | 30 | 12 | Floats straight through pillars. Half faded until it's near you: weapons do hardly anything then. Its touch chills and slows you | Weapons and skills 50% (80% while faded) |
| Zombie Brute | 105 | 25 | Slow, with a heavy fist slam; below half health it goes wild and nearly doubles its speed | Water 30% |
| Undead Knight | 150 | 22 | Its shield halves damage from the front: hit it from the side. Fallen skeletons near it get up twice as fast | Water 40% |

**💀 The Necromancer** · 575 health · resists water 40%  
While a skeleton stands near him, he takes only half of any damage: knock them down first.  
Fires volleys of souls and blasts the spot where you stand. Come close, and he blinks away in a burst of souls. Raises 2
skeletons every 10 seconds, up to 6. *At half health* he gets faster and adds rings of souls and more blasts in a row.

### 4. The Orc Fort

A great main gate leads into seven huge muddy yards behind palisades, close together, with short gates between them: one, then two side by side, then the
muster ground, two more, and the last before the keep. Each holds several camps (a fire with tents round it) and some 20 orcs. Watchtowers stand at the
corners. A pack that wakes raises the alarm and wakes sleeping packs nearby, so draw them out one camp at a time. In every yard one orc is bigger than the rest: he
hits 30% harder and has three times the health, and is otherwise an ordinary orc. Arrows fly through campfires.
The chieftain waits before his throne in the keep, whose horned tower shows over the walls. Like every guardian he never leaves his hall.

**High ground.** Log ramparts stand in the courtyards, reached by boarded ramps. Orc warriors and archers hold them.

*Landmarks:* the War Banner, the Chieftain's Standard, the Blood Banner. *Quests:* Cages of the Orc Fort, What's for Dinner, Their Own Catapult.

**A place to go into** (optional): 🍲 **The Orc Kitchen**, a log house with a smoking chimney. Dreamcaps and fire peppers grow in the larder
behind the pot, and the cook goes to and fro between them. If he sees you he throws you out and takes back what you picked; what is in
the pot stays in. Run into a hanging pan and he goes to see who's there; each side room has a back way into the larder.

| Monster | Health | Damage | How it fights | Resists |
| --- | --- | --- | --- | --- |
| Orc Scout | 40 | 12 | Fast: stabs, then backs off; throws a bola round your legs that slows you for 1.6 s (a ring warns you) | Air 20% |
| Orc Archer | 50 | 13 | Keeps its distance and shoots arrows, now and then three at once | Air 20% |
| Orc Warrior | 70 | 20 | Swings an axe; when another falls near it, it's furious for 5 s and half as fast again | Weapons 20%, fire 30% |
| Orc Shaman | 55 | 12 | Throws magic and heals the orcs around it. Hit it, and it can't heal for 2.5 s. The bone amulet on its chest keeps heat and lightning off | Fire 40%, lightning 40% |
| Orc Shield Guard | 170 | 22 | Its shield stops 85% of damage from the front, and it bashes with it. A strong push knocks the shield aside for 3 s | Weapons 30%, fire 30% |

**🪓 The Orc Chieftain** · 745 health · resists weapons 30%, fire 40%  
Swings a hammer, slams the ground, charges and throws axes. *At half health* he calls 3 warriors, gets faster and charges three
times in a row; then he's worn out. If he charges into a wall he's dazed. Both times: no armour, and half as much damage again.

### 5. The Flooded Hall

Wide caverns under ankle-deep water, with waterfalls, old pillars and floating wreckage. Goblins have set up boilers and
machines among the ruins.

*Landmarks:* the Drowned Beacon, the Old Lamp Tower, the Tide Beacon. *Quests:* Gone Fishing, the Goblin's Race, the Old Waterworks.

**A place to go into** (optional): 🔧 **The Pump House**, brick, with cogs over the door. Turn the pipes in one room and the next runs dry and its
sluice goes up: three rooms, each with more pipes. Behind the great wheel a second door lets you out further north.

| Monster | Health | Damage | How it fights | Resists |
| --- | --- | --- | --- | --- |
| Scrap Brawler | 45 | 18 | Quick punches with a mechanical fist, which also fires and drags him at you | Fire 30% |
| Rotor Scout | 40 | 20 | Flies, and dives at you; shot down, it crashes and burns where it falls | Air 50% |
| Rivet Shooter | 50 | 14 | Keeps its distance and fires three rivets in a row, then reloads | Fire 30% |
| Bomb Lobber | 55 | 26 | Throws bombs where you stand; a ring warns you. When he dies his bombs go off, and hurt his friends too | Fire 50% |
| Boiler Tinkerer | 130 | 24 | Bursts steam all round itself; when it dies the boiler blows up, a second later, friends and all | Weapons 30%, fire 60% |
| Water Elemental | 65 | 12 | Shoots water that slows you for 2 s; come close and it melts away, and comes up further off. Lightning hurts it half as much again | Water 80% |

*Lightning shorts out the goblins' machines:* they stand still for a moment (once every 5 s).

**⚙️ The Scrap Boss** · 950 health · resists weapons 30%, fire 60%  
After a string of bombs or rings of rivets the machine is worn out for 2.5 s: no armour, and half as much damage again. Lightning shorts it out the same way.  
A goblin in a walking machine: stomps, punches, bursts of rivets and strings of bombs. Drops in 4 brawlers at two thirds and at one
third of its health. *At half health* it gets faster and fires rings of rivets.

### 6. The Lava Chamber

Dark stone halls with glowing pits of lava. You walk round the pits, but arrows fly over them.

*Landmarks:* the Great Forge Stack, the Ember Chimney, the Smelter Stack. *Quests:* Build a Golem, Runaway Embers, the Floor Is Lava.

**A place to go into** (optional): 🗿 **The Golem Workshop**, a cave with runes over its mouth and half-made golems about. The pieces lie on
the benches. The golem you build first breaks open the buried way out, further north, then comes with you.

| Monster | Health | Damage | How it fights | Resists |
| --- | --- | --- | --- | --- |
| Wind Elemental | 65 | 8 | Its gusts hurt little but throw you far. Now and then it whirls itself up: weapons slide off, until earth magic brings it down | Air 80%, lightning 40% |
| Fire Elemental | 105 | 15 | Its fireballs leave the ground burning, and it flares up where it dies. Cold puts it out for 2 s, and hurts it half as much again | Fire 80% |
| Rock Golem | 255 | 30 | Slow; one heavy punch sends you flying, and its stomp slows you. At half health its shell falls off: no armour, but much quicker | Earth 80%, weapons and skills 30% |

**🔥 The Inferno** · 1380 health · resists fire 80%, earth 30%  
After its three meteors or its rings of fire it's burnt out for 2.6 s: no armour, and half as much damage again. Cold does the same.  
Sends out a ring of flame, double fans of fireballs and three meteors in a row, most of which leave the ground burning. Calls 2 fire
elementals at two thirds and at one third of its health. *At half health* it gets faster and adds rings of fire.

### 7. The Ash King's Lair

*Quests, in the quiet halls on the way:* Draw a Star Beast, the Dwarves' Door, the Stone Watcher.

**A place to go into** (optional): ⚒️ **The Dwarves' Vault**, behind two gold-banded pillars. The Dwarves' Door is inside, and behind it stand three
treasures. Take one, and cages drop over the others: Forge-King's Gauntlets (damage and critical shots), Dragonfire Mail (armour and
health) or the Emberstone Crown (mana, and more of it a second).

A long approach to one vast round hall, with black glass spires, pools and falls of lava, and a circle of runes. No other
monsters wait here.

**🐉 The Ash King** · 2600 health · resists fire 80%, earth 40%  
A volcanic dragon, and the end of the run. Beaten, he isn't killed: he flies away over the mountains, and the ash stops. He slams his wings, swoops across the hall, breathes wide fans of fire, bites, and
brings down four meteors in a row that leave the ground burning. Calls 3 fire elementals at two thirds and at one third of his health. *At half health*
he gets faster, swoops three times in a row and adds rings of fire. After those swoops, or when he hits a wall, he lies worn out for 3 s:
no armour, and half as much damage again.

## Outposts

Safe places on the road between levels, reached on foot without a loading screen. In each, a great fire heals whoever
stands near it, the merchant and the god of magic wait, and soldiers guard both gates. The next level shows
through the way out. The gate closes behind you, so there's no going back. The nearer the Ash King, the more ash: a few flakes at the
Hunters' Camp, drifts and thick flakes at the Last Watch. (In the two outposts under rock it only lies.)

Once in every level a dark, hooded figure stands some way off, looks at you, and sinks into the ground. Nobody knows who it is.

- 🏕️ **The Hunters' Camp**, between the Woodland and the Crystal Cave: log cabins and hide tents in a forest clearing, at the
  mouth of the cave. A painted map of the whole land stands by the road in: F to look at it closely.
- ⛏️ **The Miners' Post**, between the Crystal Cave and the Crypt: lodgings, a shaft and rails in a great cavern. Its miners dug
  for crystals and broke through into the Crypt's old wall.
- ⛪ **The Old Chapel**, between the Crypt and the Orc Fort: the Crypt's stairs come out under a night sky. Monks keep the
  graves and the last candles, and people driven from their homes sleep in tents. The way on is the **Great Bridge**, the old
  dwarves' viaduct over a misty ravine: a quiet walk with no foes. Its low walls have a few gaps. Step off, and you
  (only you) are back by the chapel's fire, unhurt. Wolves, the bear and a familiar trotting along by itself never fall.
  Near its far end the bridge is **broken**, too wide to jump. A little way back, by a lantern, a **rope** hangs over the side:
  press F beside it (or tap the prompt). Your familiar jumps on your back, you climb down into the mist together, let go at the
  rope's end, and land in the Orc Fort's first yard.
- ⚓ **The River Dock**, between the Orc Fort and the Flooded Hall (you see it across the gap from the broken bridge; the way up is a secret passage: when the chieftain falls no gate opens, so search the throne room for loose stones and push them: a narrow stair winds up through the rock behind them. With a familiar along, runes seal the passage then): boathouses, a barge at the quay, and the old
  sluice the river comes out of. South of the quay the **Fallen King**, a dwarf king's great stone head, lies in the river. (His hammer lies in the Woodland's river, where the brook comes in.)
- ⚒️ **The Dwarf Forge**, between the Flooded Hall and the Lava Chamber: a dry hall of the old dwarves, with a great furnace, a
  trip hammer, and two stone kings before the deep door.
- 🏰 **The Last Watch**, between the Lava Chamber and the Ash King's Lair: a battered tower with its beacon still burning, in
  falling ash. A captain and the last soldiers hold it. The way on is a dragon's jaws.

## Quests

Optional stories inside a level. The nearest one is followed at the top left, with an arrow and how far it is. The quest log (J) lists this
level's quests and their rewards, and lets you pick another to follow.

- 🦊 **The Lantern Fox** (level 1): soon after the start something whimpers in the wood. Follow the arrow to a golden light and lead a lost fox kit home to its den. It hides whenever a monster is awake nearby. Reward:
  300 experience, and the foxes' den opens.
- 🦊 **The Fox Den** (level 1): tiptoe past the sleeping snakes to the foxes' nest. Reward: 100 experience, a charm that makes the
  familiar 10% faster, and a shortcut to the guardian.
- 🌳 **Under the Great Oak** (level 1): beat the Beetle Queen. Reward: 250 experience and the epic Heartroot Amulet
  (+25 health, +20 mana, +0.6 mana a second).
- 🐺 **The Old Mill** (level 1): start the millstones and the wolves run from the din (or fight them). Reward: 200 experience and 120 gold from the miller's chest. Then climb the ladder in
  its tower (F) and look out of the window, any way you like (F again to climb down): 200 more, and the whole forest on your map.
- **The orcs' watchtower** (level 4): it stands in the great muster ground, with nobody on it. Climb the ladder (F) when no orc awake is near, and look
  round from its deck: 240 experience, and the whole fort on your map (but not what lies behind the throne).
- 🔵 **The Knight Who Would Not Rest** (level 3): choose one.
  - *Free Sir Aldric:* 250 experience, and he fights beside you against the Necromancer.
  - *Take his sword:* 100 experience and an epic sword, but the Necromancer raises him against you.
- 🔓 **Cages of the Orc Fort** (level 4): free three captives before the guards take them away. Reward: 150 experience each
  (50 if freed after the battle), and the next merchant thanks you, with up to a quarter off.

**Fights with a goal** (one on each level but the last; optional, can be tried again at once, and can't end the run by being lost). They start when you
come near, and are won by doing something; the health and numbers are in `src/quests/fights.ts`.
- 🦌 **The Fawn** (level 1): wolves are after a fawn, not you. Keep them off for 32 seconds, or beat all six, and its herd comes for it. Bitten too long, it bolts and is
  back 14 seconds later. A familiar standing by it takes four fifths of the fright away. Reward: 150 experience, 30 gold.
- 🕸️ **The Spiders' Nest** (level 2): three egg sacs hang from the roof and let a spider down every 6 seconds (at most 4 about, 10 in all). Shoot the sacs down, or
  beat all ten. A familiar under a sac holds it shut. Reward: 180 experience, 40 gold.
- 🏮 **The Ghost's Lantern** (level 3): skeletons that fall within 9 m of the ghost's green lantern get up again. Beat the ghost and pick up its lantern: for 45 seconds
  the monsters within 5.5 m of whoever carries it lie stunned. The hero or the familiar can carry it. Reward: 210 experience, 50 gold.
- 🥁 **The Drummer** (level 4): while he drums, every orc awake within 34 m is 40% faster. Shoot him or his drum, or let the familiar stand behind him for 2 seconds and take
  his sticks; then all of them stand stunned for 2.5 seconds. Reward: 240 experience, 60 gold.
- 👺 **Stop, Thief!** (level 5): a goblin runs off with a sack, dropping coins. A hit trips him up, and so does a familiar in his way; touch him to catch him. If he gets to
  the end he flies off, and is back 18 seconds later, a little slower. Reward: 230 experience, 120 gold.
- 💨 **The Great Bellows** (level 6): they blow a fire elemental to life every 9 seconds (at most 2 about, 6 in all). Turn the wheel for 20 seconds in all to shut them: hold F,
  or let the familiar stand at it; together it takes 13. Reward: 290 experience, 70 gold.

**Side quests** (levels 2–7, three to a level counting the two above; all optional, none can be lost for good). What each asks
of you and what it changes: [`docs/requirements/side-quests.md`](docs/requirements/side-quests.md). Rewards are the same every run: 140–400 experience,
and for most an item of its own, gold, a friend for the rest of the level (the Shy Light, your golem), or a weaker guardian.

## Difficulty and progress

Monsters grow with every level. From the first level to the last:

| | Health | Damage | Armour and resistance | Attack again sooner | Speed | Score |
| --- | --- | --- | --- | --- | --- | --- |
| 🌱 Easy | 75% → 95% | 65% → 85% | 0 → +6% | 0 → +10% | 0 → +5% | × 0.5 |
| ⚔️ Normal | 135% → 224% | 130% → 231% | 0 → +15% | 0 → +24% | 0 → +12% | × 1 |
| 🔥 Hard | 170% → 327% | 160% → 335% | 0 → +21% | 0 → +34% | 0 → +17% | × 1.5 |

(Percentages of the monster tables. The warning before a blow never gets shorter, only the pause after it.)

They also get cleverer with every level, sooner on Hard, and not at all on Easy:

- **All of them are solid:** nobody walks through a foe, and they don't walk into you. A dash stops at one straight ahead and slides past one it only brushes; a jump, a leap or a Blink still gets past them.
- **Quick ones** (wolves, spiders, scouts, archers, rivet shooters, rotors, wind elementals) jump aside from arrows.
- **Archers** aim where you're going to be, not where you are.
- **Runners** cut you off instead of following you.
- **Skeletons and orc warriors** (Crypt and later) send the two at the ends of their line round your sides.
- **A group under attack** wakes the next one nearby (Orc Fort and later).

Up to 6 players can have their own profile in one browser. Each remembers its hero, difficulty, best score, last three saves and the furthest level
reached, and a new run can start from any level up to that one.
