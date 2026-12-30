# Icons

Every icon the game needs: all 125 are painted and in the game (`art/icons/`).

**To change or add one:** save the PNG under its name below, run `python3 scripts/icons.py <folder>` (needs Pillow; the folder holds `skills/`, `spells/`…), then use it in code as `ico('skills/roll')`.

**"Picture idea"** is only a suggestion. "What it does" is what the icon has to say.

## Rules for every icon

| | |
| --- | --- |
| **Shape** | Square, 512 × 512 px |
| **File** | PNG with a transparent background (I make the small game versions from it) |
| **Name** | Exactly the name in the table, in its folder: `skills/roll.png` |
| **Size on screen** | Small: 26 px in the skill bar, 15–27 px for spells, 32 px in the skill window, 30–38 px on the tablet |
| **Subject** | One bold shape, filling about 85% of the square. No small details: test it at 26 px |
| **Outline** | Dark brown, `#2a1d14`, like the gear pictures already in the game |
| **Background** | None. The game draws the button and its coloured frame |
| **Text** | No letters or numbers. The game writes the key top left and the cost bottom right, so keep those two corners calm |
| **Round buttons** | Always-on skills and the spell wheel are round: nothing important in the corners |
| **Without colour** | Icons turn grey when they can't be used, so the shape alone must be clear |
| **For children** | Friendly and readable from age 4. No blood or gore |

**Pairs that must not look alike:** Dash / Haste · Thick Armour / Stone Skin · Shield Block / Shield power-up · Shell Shield / Bubble Shield ·
Tidal Wave (spell) / Tidal Wave (goldfish) · Meteor / Fireball · Thunderbolt / Electric Enchant · Wolf Pack / Moon Pack · Summon Bear / Werebear.

## Do these first
1. Hero skills (26) and spells (18): on screen all the time
2. Familiar abilities (15): the big tablet buttons
3. Schools, power-ups, potions, gear, signals, cards, counters (31)
4. Hero emblems (7), quests (25) and places (9)

**131 icons in all.**

## 1. Hero skills (26): folder `skills/`

"Kind" is **button** (pressed), **always on** (round frame) or **ultimate** (the strongest; may look grander, with some gold).

### Elf Archer: greens and gold
| Done | File | Name | Kind | What it does | Picture idea |
| --- | --- | --- | --- | --- | --- |
| [x] | `roll` | Dash | button | Rolls out of trouble | Curled-up elf with speed lines |
| [x] | `doubleshot` | Double Shot | button | Several arrows at once | Two arrows side by side |
| [x] | `headshot` | Headshot | always on | An arrow may defeat a monster outright | Arrow in the middle of a target |
| [x] | `bagskytt` | Bågskytt | ultimate | Five arrows in a blink | Drawn bow with five glowing arrows |

### Knight: steel `#8a95a8` and blue `#2f4f8f`
| Done | File | Name | Kind | What it does | Picture idea |
| --- | --- | --- | --- | --- | --- |
| [x] | `sweep` | Sword Sweep | button | One wide swing through all foes in front | Sword with a wide curved trail |
| [x] | `bash` | Shield Bash | button | Slams and stuns one foe | Shield hitting, with stars |
| [x] | `block` | Shield Block | always on | The shield may stop a hit | Upright shield, an arrow bouncing off |
| [x] | `shieldcharge` | Shield Charge | ultimate | Charges 10 m, carrying foes along | Shield with a golden ram's head, speed lines |

### Barbarian: red `#9a2a24` and leather `#6a4a30`
| Done | File | Name | Kind | What it does | Picture idea |
| --- | --- | --- | --- | --- | --- |
| [x] | `leap` | Leaping Chop | button | Jumps in and brings the axe down | Axe coming down, cracked ground |
| [x] | `roar` | Battle Roar | button | Throws foes back and scares them | Roaring bearded face, sound waves |
| [x] | `wildblood` | Wild Blood | always on | Heals faster the weaker you are | Flaming red heart |
| [x] | `rampage` | Rampage | ultimate | 8 s of free leaps | Two crossed axes in red fire |

### Mage: blue `#3b4fb8` and pale purple `#d8c8f0`
| Done | File | Name | Kind | What it does | Picture idea |
| --- | --- | --- | --- | --- | --- |
| [x] | `blink` | Blink | button | Vanishes and appears further on | Hat in a puff of sparks, faded copy behind |
| [x] | `reserve` | Spell in Reserve | button | Keeps a spell ready for later | Glowing spell inside a crystal or bottle |
| [x] | `manablast` | Mana Blast | ultimate | All mana bursts out | Blue orb exploding in a ring |

### Beast Master: brown `#6a5030` and green `#4a7a3a`
| Done | File | Name | Kind | What it does | Picture idea |
| --- | --- | --- | --- | --- | --- |
| [x] | `bear` | Summon Bear | button | A bear fights for you for 20 s | Friendly, strong bear's head |
| [x] | `wildroar` | Wild Roar | button | Your animals attack faster and heal | Hunting horn with green waves |
| [x] | `wolfpack` | Wolf Pack | always on | Wolves hunt beside you | Two wolves' heads side by side |
| [x] | `werebear` | Werebear | ultimate | You turn into a bear for 12 s | Great paw with glowing claws |

### Gnome Warrior: wine red `#6e1f38` and iron `#8a8794`
| Done | File | Name | Kind | What it does | Picture idea |
| --- | --- | --- | --- | --- | --- |
| [x] | `quake` | Ground Slam | button | A crack runs ahead and trips foes | Axe in the ground, a long crack |
| [x] | `thickarmour` | Thick Armour | always on | Each hit makes the next weaker | Heavy iron breastplate in layers |
| [x] | `mountainking` | Mountain King | ultimate | Grows into a giant for 10 s | Crowned gnome as big as a mountain |

### Gnome Mechanic: teal `#1b5565` and brass `#e2a22f`
| Done | File | Name | Kind | What it does | Picture idea |
| --- | --- | --- | --- | --- | --- |
| [x] | `turret` | Turret | button | A small gun that shoots by itself | Little brass gun on three legs |
| [x] | `steamblast` | Steam Blast | button | Hot steam throws back and burns | Brass nozzle with a white cloud |
| [x] | `spareparts` | Spare Parts | always on | Monsters drop useful scrap | Cog, bolt and spring |
| [x] | `steamrobot` | Steam Robot | ultimate | Climbs into a walking machine for 12 s | Round brass robot with big fists |

## 2. Spells (18): folder `spells/`

Use the colour of the element, so a child can tell what belongs together. The letters to type are written under the icon: keep the bottom edge calm.

| Done | File | Name | Element | What it does | Picture idea |
| --- | --- | --- | --- | --- | --- |
| [x] | `fireEnchant` | Fire Enchant | fire `#ff6a2a` | Your weapon sets foes burning | Burning blade |
| [x] | `fireball` | Fireball | fire | Flies straight and bursts | Round fireball flying sideways |
| [x] | `meteor` | Meteor | fire | Crashes down from the sky | Big burning rock falling, ring on the ground |
| [x] | `iceEnchant` | Ice Enchant | water `#8fe0ff` | Your weapon slows foes | Frosted blade with a snowflake |
| [x] | `tidalWave` | Tidal Wave | water | Carries foes away | One great curling wave |
| [x] | `storm` | Storm | water | Rages around you and moves with you | Dark swirling cloud with rain and lightning |
| [x] | `electricEnchant` | Electric Enchant | lightning `#fff06a` | Lightning leaps from foe to foe | Blade with sparks branching off |
| [x] | `overcharge` | Overcharge | lightning | Every hit calls a small bolt | Fist or orb crackling with small bolts |
| [x] | `thunderbolt` | Thunderbolt | lightning | One huge bolt on the strongest foe | Single thick bolt from a cloud |
| [x] | `haste` | Haste | air `#b8f0dc` | Run and attack faster for 8 s | Winged boot in a swirl of wind |
| [x] | `gust` | Gust | air | Wind throws foes back | Three strong lines of wind |
| [x] | `skyDrop` | Sky Drop | air | Lifts foes and slams them down | Whirlwind, arrow up and down |
| [x] | `stoneSkin` | Stone Skin | earth `#d0a060` | Rock takes the damage for you | Arm or chest covered in stone slabs |
| [x] | `rockWall` | Rock Wall | earth | A wall bursts from the ground | Jagged wall of rocks |
| [x] | `petrify` | Petrify | earth | Turns foes to stone | Surprised goblin, half stone |
| [x] | `flash` | Flash | light `#fff4c8` | Blinds everyone around | White burst of rays |
| [x] | `healingCircle` | Healing Circle | light | Heals while you stand in it | Golden circle with a heart or a plus |
| [x] | `secondChance` | Second Chance | light | Brings you back if you die | White dove or golden phoenix rising |

## 3. Schools of magic (6): folder `schools/`

The simplest icons of all: one symbol each, in one colour.

| Done | File | Name | Colour | Picture idea |
| --- | --- | --- | --- | --- |
| [x] | `fire` | Fire | `#ff6a2a` | Flame |
| [x] | `water` | Water | `#8fe0ff` | Drop |
| [x] | `air` | Air | `#b8f0dc` | Swirl |
| [x] | `lightning` | Lightning | `#fff06a` | Bolt |
| [x] | `earth` | Earth | `#d0a060` | Mountain |
| [x] | `light` | Light | `#fff4c8` | Sun |

## 4. Familiar abilities (15): folder `familiar/`

Large buttons on the tablet, often for a child who can't read yet, so these matter most to be clear without words.

| Done | File | Name | Familiar | Kind | What it does | Picture idea |
| --- | --- | --- | --- | --- | --- | --- |
| [x] | `burst` | Magic Burst | Crab `#6fe8d6` | spell | Stuns all foes around | Raised claw, ring of sparks |
| [x] | `shell` | Shell Shield | Crab | spell | The hero's next hit is blocked | Shell shaped like a shield |
| [x] | `king-crab` | King Crab | Crab | ultimate | Grows giant and slams the ground | Huge crab with a crown |
| [x] | `spring` | Soothing Spring | Capybara `#8fe39a` | spell | Warm pool heals the hero, slows foes | Steaming pool with a heart |
| [x] | `calm` | Calm Aura | Capybara | spell | Foes stop chasing and wander off | Pink flower with soft rings |
| [x] | `hot-spring` | Hot Spring Flood | Capybara | ultimate | A huge warm pool | Capybara in a great steaming spring |
| [x] | `pounce` | Pounce | Wolf `#9fd4ff` | spell | Leaps through foes | Wolf in mid-leap |
| [x] | `howl` | War Howl | Wolf | spell | Foes flee, the hero gets faster | Howling wolf's head, sound waves |
| [x] | `moon-pack` | Moon Pack | Wolf | ultimate | Three spirit wolves hunt | Three pale blue wolves under a moon |
| [x] | `bubble` | Bubble Shield | Goldfish `#ffb04d` | spell | Blocks the hero's next 2 hits | Two shining bubbles |
| [x] | `jet` | Water Jet | Goldfish | spell | Knocks foes back and slows them | Strong jet from a fish's mouth |
| [x] | `great-wave` | Tidal Wave | Goldfish | ultimate | A great wave rolls ahead | Goldfish riding a wave |
| [x] | `tongue` | Tongue Lash | Iguana `#4fe39a` | spell | Yanks a foe in and stuns it | Iguana with a long curling tongue |
| [x] | `ward` | Jade Ward | Iguana | spell | A circle that heals and slows foes | Green jade ring with a leaf or heart |
| [x] | `jade-dragon` | Jade Dragon | Iguana | ultimate | A roar roots all foes, and shields the hero | Roaring jade dragon's head |

## 5. Power-ups (6): folder `powerups/`

Picked up from the ground, and shown while they last. Bright, one colour each.

| Done | File | Name | Colour | Lasts | Picture idea |
| --- | --- | --- | --- | --- | --- |
| [x] | `multishot` | Frenzy | `#ff9a3d` | 12 s | Spinning blades or arrows |
| [x] | `rapid` | Haste | `#ffe14d` | 10 s | Bolt with speed lines |
| [x] | `pierce` | Might | `#c77dff` | 12 s | Strong fist |
| [x] | `shield` | Shield | `#5ee0ff` | 20 s, or one hit | See-through round shield |
| [x] | `heart` | Heart | `#ff4d5e` | at once | Shiny heart |
| [x] | `swift` | Swiftness | `#7dffb0` | 12 s | Running shoe with a wing |

## 6. Potions, gear and counters (11): folder `items/`

Gear pictures sit beside the painted ones already in the game (`public/art/items/`, bows, helmets, rings and so on, 10 of each): match their style.

One of each gear kind is enough. Weapons but bows, off-hand things, collars, charms, pants, the Copper Helm and everything one of a kind (`unique` and `UNIQUE_NOUNS` in `src/game/items.ts`) show a photograph of their own 3D model in the bag (`scripts/weapon-pictures.mjs`); the painted `onehand`, `offhand`, `collar` and `charm` mark the empty slots.

| Done | File | Name | Picture idea |
| --- | --- | --- | --- |
| [x] | `potion-health` | Health Potion | Red bottle `#ff2436`, heart on it |
| [x] | `potion-mana` | Mana Potion | Blue bottle `#3a78ff`, star on it |
| [x] | `onehand` | One-handed weapon | Sword (also hand axe, mace, war pick) |
| [x] | `twohand` | Two-handed weapon | Greataxe (also greatsword, warhammer, halberd) |
| [x] | `staff` | Staff | Wooden staff with a crystal |
| [x] | `offhand` | Off-hand | Dagger (also quiver, wooden buckler) |
| [x] | `collar` | Familiar's collar | Leaf collar with a bell |
| [x] | `charm` | Familiar's charm | Four-leaf clover on a string |
| [x] | `gold` | Gold | Gold coin with a leaf |
| [x] | `star` | Hero level and experience | Golden star |
| [x] | `stamina` | Stamina (a skill's cost) | Small yellow spark; seen at 10 px, so very simple |

## 7. Tablet signals (4): folder `signals/`

The familiar's player sends these to the hero.

| Done | File | Means | Colour | Picture idea |
| --- | --- | --- | --- | --- |
| [x] | `look` | "Look here!" | `#8fd8ff` | Two big eyes |
| [x] | `danger` | "Danger!" | `#ff6a5a` | Red warning triangle with a scared face |
| [x] | `loot` | "Loot here!" | `#ffd36b` | Open chest, shining |
| [x] | `hearts` | Just being kind | `#ff8fb0` | Two pink hearts |

## 8. Familiar upgrade cards (4): folder `cards/`

| Done | File | Name | What it does | Picture idea |
| --- | --- | --- | --- | --- |
| [x] | `bite` | Stronger | +15% damage | Paw flexing its muscles |
| [x] | `health` | Tougher | +12% health | Heart with a plaster or armour |
| [x] | `speed` | Faster | +5% speed | Running paw with dust |
| [x] | `ultimate` | Power | The ultimate fills 12% faster | Crown with a bolt |

## 9. Hero emblems (7): folder `heroes/`

| Done | File | Hero | Picture idea |
| --- | --- | --- | --- |
| [x] | `elf` | Elf Archer | Bow with a leaf |
| [x] | `knight` | Knight | Shield and sword |
| [x] | `mage` | Mage | Staff with a glowing crystal |
| [x] | `barbarian` | Barbarian | Two-handed axe |
| [x] | `beastmaster` | Beast Master | Wolf's head and a paw |
| [x] | `gnomewarrior` | Gnome Warrior | Axe before a mountain |
| [x] | `gnomemechanic` | Gnome Mechanic | Wrench across a cog |

## 10. Quests (25): folder `quests/`

Shown in the quest list and on the tracker.

| Done | File | Name | Level | Picture idea |
| --- | --- | --- | --- | --- |
| [x] | `fox` | The Lantern Fox | 1 | Fox kit with a lantern |
| [x] | `chimes` | The Singing Crystals | 2 | Crystals with a note |
| [x] | `minecart` | The Runaway Cart | 2 | Mine cart on rails |
| [x] | `glow` | The Shy Light | 2 | Small glowing ball with shy eyes |
| [x] | `knight` | The Knight Who Would Not Rest | 3 | Ghostly knight's helmet, blue |
| [x] | `cups` | The Gambler | 3 | Skull in a hat, three cups |
| [x] | `flame` | The Last Flame | 3 | Hand holding a small flame |
| [x] | `cages` | Cages of the Orc Fort | 4 | Open cage with a broken lock |
| [x] | `stew` | What's for Dinner | 4 | Bubbling cauldron with a mushroom and a pepper |
| [x] | `catapult` | Their Own Catapult | 4 | Catapult |
| [x] | `race` | The Goblin's Race | 5 | Chequered flag, goblin's ears |
| [x] | `fishing` | Gone Fishing | 5 | Fish on a hook |
| [x] | `pipes` | The Old Waterworks | 5 | Bent pipe with a drop |
| [x] | `golem` | Build a Golem | 6 | Golem made of three kinds of stone |
| [x] | `embers` | Runaway Embers | 6 | Little running flame with a face |
| [x] | `stones` | The Floor Is Lava | 6 | Stepping stone in lava |
| [x] | `stars` | Draw a Star Beast | 7 | Bear drawn in stars |
| [x] | `plates` | The Dwarves' Door | 7 | Stone door with crossed hammers |
| [x] | `watcher` | The Stone Watcher | 7 | One great stone eye |
| [x] | `fawn` | The Fawn | 1 | Fawn's face |
| [x] | `nest` | The Spiders' Nest | 2 | Hanging egg sac, small spider |
| [x] | `lantern` | The Ghost's Lantern | 3 | Lantern with a green flame |
| [x] | `drum` | The Drummer | 4 | Drum and two sticks |
| [x] | `thief` | Stop, Thief! | 5 | Masked goblin with a sack |
| [x] | `bellows` | The Great Bellows | 6 | Bellows blowing fire |

## 11. Places to enter (9): folder `places/`

| Done | File | Name | Level | Picture idea |
| --- | --- | --- | --- | --- |
| [x] | `oak` | Under the Great Oak | 1 | Old oak with a door in its roots |
| [x] | `mill` | The Old Mill | 1 | Water mill |
| [x] | `den` | The Fox Den | 1 | Burrow with a fox's tail |
| [x] | `mine` | The Lost Mine | 2 | Cave mouth with a pickaxe |
| [x] | `catacombs` | The Catacombs | 3 | Pillared stone door with a skull |
| [x] | `kitchen` | The Orc Kitchen | 4 | Log house with a smoking chimney |
| [x] | `pumps` | The Pump House | 5 | Brick house with cogs |
| [x] | `workshop` | The Golem Workshop | 6 | Stone hand on a workbench |
| [x] | `vault` | The Dwarves' Vault | 7 | Vault door with gold behind it |
