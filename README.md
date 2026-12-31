# Elf & Crab

How the game plays, with all its mechanics: [GAME.md](GAME.md).

A third-person WebGL dungeon crawler built with [Three.js](https://threejs.org), Vite and TypeScript.
An elf archer fights through a forest and five dungeon levels of cave dwellers, undead, orcs, goblins and elementals — solo, or with a friend
playing his crab familiar on a tablet.

**Play:** https://elf-and-crab.onrender.com

## Controls

| Input | Action |
| --- | --- |
| W A S D | Move |
| Mouse | Orbit camera / aim |
| Click (hold) | Shoot |
| Space | Dash (invulnerable while dashing) |
| Scroll | Zoom |
| M | The big map: everything explored so far (in colour where the party has been, black and white where it's only been seen from a tower), over the game (touch: tap the small map) |
| U | Silence everything, and back |
| Esc (held) | Leave full screen, in Chrome and Edge |
| Esc | Pause |

On phones and tablets (touch-first devices) the game shows on-screen controls instead:
left thumb moves (floating joystick), right thumb drags the camera, hold 🏹 to shoot, tap the round button for the hero's first skill.
Aim assist is wider on touch.

## Difficulty, progress and options

- **Difficulty:** 🌱 Easy, ⚔️ Normal, 🔥 Hard: monsters' health and damage, how much they gain with every level (`GROWTH`:
  health, damage, armour, resistance, haste, speed) and how clever they get (`wits`; what they do with it: `CLEVER` in `habits.ts`),
  all in `src/game/difficulty.ts` — picked on the title screen and remembered.
- **Saves:** the run is saved at the start of each level (but the run's first) and at the door of every place to go into, both ways, and about once a minute on the road (`ROAD_SAVE`, `saveOnTheRoad` in `Game.ts`: only with nobody hunting and the guardian alive; it replaces the last one of its kind); the last three are kept per
  profile (`src/game/saves.ts`: their shape and the store; `src/game/parts/saving.ts`: writing a run down and taking it up again). The level is built again from its seed, and only what
  changed in it is saved. If an update lays a level out differently (`levelMark`), the run goes on at that level's start. **Continue** on the main screen and on a finished run's card lists them.
  Changed the shape of a save? Raise `SAVE_SHAPE`: older ones are then ignored.
- **Version:** in the corner of the main screen, with What's New behind it (`src/changelog.ts`, the same number as in `package.json`); the tablet shows it on its joining card.
- **Start in:** the furthest level you've reached is remembered; the title screen then lets you **start in** any level up
  to it. Beating the Ash King on a difficulty earns a trophy shown on the title screen.
- **Music:** every level can have four songs: normal, fight, boss and quest. Drop them into `src/music/` as
  `<level>-<zone>.mp3` (`1-normal.mp3`, `1-fight.mp3`…; the Woodland, the Crystal Cave and the Crypt have three each: no fight song in the Woodland, no quest song in the other two), and `menu.mp3` for the title screen; silence at the ends is skipped, they loop, and all play equally
  loud. Without a fight or quest song the normal one plays on; without a boss song, or any, the level keeps its theme
  composed in code. **U** silences everything.
- **Settings:** music and sound on or off, and the volume of each, on both screens, and camera shake and full screen on the hero's (`src/game/settings.ts`, `src/ui/settings.ts`, `src/ui/fullscreen.ts`);
  kept in the browser, for the device rather than the profile.
- **Feedback:** damage numbers over every hit, camera shake on heavy hits and slams, a brief freeze on big blows.
- **Tablet speed:** `AutoQuality` (`src/ui/quality.ts`) lowers the sharpness, then goes to a steady 30 frames a second, then drops the shadows; a tablet
  remembers what it came to (one step better is tried after a week). Tablets also get plain trees beyond 44 m and plain tree shadows (`src/world/forest.ts`),
  no shadows from low things (`fewerShadows`, `src/world/dungeon.ts`), and monsters' shadows from their three biggest parts (`plainShadows`, `src/game/sculpt.ts`).
  The ground is drawn in squares on both screens. A level is built in pieces between frames (`Ahead`, `Dungeon.buildOn`). Settings → Speed shows a meter (`src/ui/speed.ts`).
- **Performance:** models are compressed at build time and level art loads one level ahead (first load ~5 MB). If a
  device can't keep it smooth (under ~54 fps for a few seconds) the game lowers its resolution a step at a time; if it still
  stays below ~40 fps, it turns shadows off.

## The familiar: two ways to play

Whoever holds the tablet picks how to play along with the creature (changeable between runs or while paused; `src/game/famlife.ts`):

| | 🐣 Little (4–5 years) | 🐾 Grown (6–7 years) |
|---|---|---|
| Moving | steer; let go and it follows the hero by itself | steer |
| Spells | two big buttons that aim themselves | aimed by where it faces |
| Growing | by itself: +4% damage and 2% shorter waits a level | picks one of two cards for each level (each up to 3 times) |
| Health | 400 | 250 |
| Heals by itself | 12% a second after 3 s unhurt | 5% a second after 5 s |
| Out of health | dizzy for 4 s, then full health | knocked out: the hero stands by it for 2 s (or 15 s alone), then half health |
| Riddles | find the same picture or colour | counting, what comes next, small sums |

Both get +5% health a level; the crab and the capybara are a little tougher, the wolf a little less. Monsters mostly go for the
hero: one the familiar has just hit turns on it for 1.5 s, then not again for 4 s. Bosses never do, but their big blows hurt whoever stands in them.

## Rune Seals (the familiar's puzzles)

When a level's guardian falls with a familiar connected, runes seal the exit door: the familiar solves **3 rune riddles** on
the tablet — little: find the same picture; grown: how many, what comes next, or a small sum like `7 + 8` or `9 − 4` (answers up to 15) — by tapping the right
rune stone (a wrong stone swaps in a new riddle). Breaking the seal opens the door and heals the elf +20 HP. Solo
play and the final level have no seal. In the practice room, the 🔮 button starts one any time.

## Heroes

The Elf, the Knight and the Barbarian can be played for now: the others are on the shelf (`PLAYED` in `src/game/heroes.ts` says who can be chosen).
*Play* leads to the campfire, where you type your name (up to 6 players, each with their own hero, difficulty, levels and best score). Each fights differently; skills sit in slots 1–4
(stamina), spells are cast with letters (mana). Each hero has its own animated model, delivered to the
spec below with idle, walk, run, an attack per weapon type, skill, hit, death, victory and jump clips (older
built-in-code versions, `scripts/models/build-heroes.mjs`, are the fallback).

| Hero | Preferred weapon | Skills | |
| --- | --- | --- | --- |
| 🏹 Elf Archer | 🏹 bow | Dash, Double Shot, Headshot, Bågskytt | 100 health |
| 🛡️ Knight | 🗡️ one-handed | Sword Sweep, Shield Bash, Shield Block, Shield Charge | 150 health, 25% armour |
| 🔮 Mage | 🔮 staff | Blink, Spell in Reserve, Mana Blast | 85 health, +1 mana/s |
| 🪓 Barbarian | 🪓 two-handed | Leaping Chop, Battle Roar, Wild Blood, Rampage | 125 health, 10% armour |
| 🐺 Wildkeeper | 🪓 two-handed, and animals that fight beside you | Summon Bear, Wild Roar, Wolf Pack (passive), Werebear (ultimate) | 105 health |
| ⛰️ Gnome Warrior | 🪓 two-handed, in one hand, with a shield | Ground Slam, Thick Armour (passive), Mountain King (ultimate) | 140 health, 20% armour |
| 🔧 Gnome Mechanic | 🗡️ one-handed (a wrench) | Turret, Steam Blast, Spare Parts (passive), Steam Robot (ultimate) | 110 health, 5% armour |

Each hero belongs to a **race**: humans (Knight, Mage, Barbarian) have 1 more stamina, elves (Archer, Wildkeeper)
dodge 1 hit in 10, and gnomes (Warrior, Mechanic) find 15% more gold but can't climb cliffs.

### Weapons and attack types

**The weapon in hand decides how a hero attacks**, whoever the hero is. Each run starts with a common weapon of
the hero's preferred type, which also deals **+15% damage** in that hero's hands. Any hero can wear any weapon
found later (in the **Weapon** slot); with none, it's fists. An enchantment (fire, ice, electric) works with any weapon.

A run from the Woodland also starts with the hero's **starting clothes** on (`src/game/starters.ts`): armor and pants 16 to 22 in the gear tables, one pair for each of the
seven heroes, never found as loot (the numbers are in saved games: never renumber). Only the three heroes who can be played get theirs.

| Type | Attack | Damage | Every |
| --- | --- | --- | --- |
| 🗡️ One-handed (swords, axes, maces) | melee cut hitting everything in a 3 m arc in front | 18 | 0.45 s |
| 🪓 Two-handed (greataxes, greatswords, hammers) | heavy melee chop, wider 3.4 m arc | 26 | 0.62 s |
| 🏹 Bow | arrows | 10 | 0.36 s |
| 🔮 Staff | magic bolts that pierce | 12 | 0.42 s |
| ✊ None | punches, 2.2 m | 6 | 0.45 s |

Weapons aren't part of the hero models any more: they're separate items held in the right hand
(`src/player/elf.ts`, `buildWeapons`). For now the sword, greataxe and staff are simple placeholder models
(their icons are painted), until their art arrives.

### Delivered hero models

A hero can also come as an animated model (rigid parts on named bones, no weapon, clips Idle / Walk / Run
and an attack clip per weapon type — Attack1H / Attack2H / AttackBow / AttackStaff — optionally Skill / Hit /
Death / Victory): see [`docs/requirements/hero-model-spec.md`](docs/requirements/hero-model-spec.md).
`node scripts/models/prepare-hero.mjs model.glb <hero>` checks it and slims it down into
`public/models/heroes/<hero>.glb`, which then replaces that hero's built model. All heroes now use one (the gnomes stand on the Knight's skeleton, made shorter: `BUILDS` in `src/player/heroLooks.ts`)
(the built models remain as a fallback if a delivered one fails to load).

The Elf has more: his face, hair, hands, chest strap, bracers and run were made in Blender (`art/elf-new-look/`, with its
`HANDOFF.md`). `node scripts/models/prepare-elf-look.mjs` packs them into `public/models/heroes/elf-look.glb`; `src/player/elfLook.ts`
loads it, `archerPortrait.ts` draws his expressions, and `archer.ts` cuts the rest of his clothes.

The Knight and the Barbarian are sculpted in code on their own skeletons: `src/player/knightLook.ts` and `barbarianLook.ts` (shapes
they share: `shapes.ts`), faces in `sculptedFace.ts`, and a run each in `src/player/runs/`, which `animatedHero.ts` puts in place of
the one in their model. The gnomes keep the Knight's old run. `heroGear.ts` puts gear on them and the Elf: the cuts
from `wornGear.ts`, made wider for these two (`FITS`), over a shirt and shorts (`linen.ts`, with `linenHeads.ts` for the other four heroes),
which leave out what gear covers (`Dressed`). Their own outfits are for the camp; the first `wear` takes them off for good. In the studio, "Clothes" shows either. A new helmet needs a line in `HOODS` or `CIRCLETS` if it hides, or shows, all the hair.

To add a place to walk into: a kind, name and icon in `src/world/annexes.ts`; a `with…` layout, picked by the level's `feature`; its look
in `ANNEX_LOOKS` and scenery in `annexWorks`; `annexes: true` in `rooms.ts`; its line in `placeLine`; and its quest out of `WANTS` in
`plots.ts` and into `Annex.quest`. Props filtered away at the doors shift the places of `Level.ambushes`: remap them there.
Its doors come by themselves, one on each side of every doorway: say what they hang in in `LOOKS` in `src/world/annexDoors.ts` (`doorModels.ts` makes them, `src/game/doorSite.ts`
shows and swings them on both screens). The hero opens them in `src/game/parts/doorway.ts`; how he moves is `src/player/doors.ts`, posed by `Alive`.

Burning ground and poison are drawn by `src/game/patches.ts` (two draw calls each, moved by the vertex shader) from `SpringPools` in `src/game/zones.ts`, which uses
finished patches again. A hazard of a new size belongs in `USUAL` there, so that its shape is made while the level loads.

## Skills and spells

A hero has **stamina** (4 charges, 5 for humans; one back every 4 s) for skills and **mana** (a 100-point pool, refilling 1
per second; gear can add to both) for spells. Health is the heart in the bottom left corner, mana the blue gem in the bottom right; one bar between them holds the skills, the spells that are ready, and the potions (**Q** health, **E** mana) with how many are left. Skills sit on keys
**1–4** (rebind them under **Controls** in How to play or on the pause screen; saved in your browser), or tap them. **Space** always
uses slot 1. Next to them are the active spells with their letters: they have to be typed.
Those in the artifacts you wear have icons of their own beside them, each with a small picture of the thing it's in and a gold key (**5**, **6**, …):
the key or a tap casts them, without letters. A grey one marked *zz* is asleep: there's no place left for it.
The skills (**T**), magic (**R**) and bag (**I**) buttons are beside the gem.

### Levels and skills

Every kill gives the party **experience** (the foe's score) — shared by the hero and the familiar, so they're always
the same level. Levels go from **1 to 12** and start over each run (a run continued from a later level starts with
about the experience it would have by then); clearing about half of each level's foes reaches ~4 after the Woodland
and 12 by the Ash King. The level and the way to the next show in the top left corner (on the tablet too).

Every level, the first included, gives a **skill point**. A hero starts knowing no skill: the first point picks one
(a small strip over the skill bar: press the skill's key, or tap it; the game goes on meanwhile),
later points learn the others or raise them (4 levels each). The same skill can't be raised twice in a row, and the
**ultimate** opens at level 8. Spend points in the skills panel (**T**), with the **+** over a skill, or with **Shift**
and its key. At the **merchant's tent** they can be reset for gold (40 × level).

| Archer | Stamina | Cooldown | |
| --- | --- | --- | --- |
| 💨 Dash | 1 | 5 / 4 / 3 / 2 s | roll 4 m, then 5.5 m, untouchable; at 4 the next shot comes at once |
| 🏹 Double Shot | 1 | 10 / 9 / 8 / 7 s | the next 3 shots loose 2 arrows / 2 stronger / 3 / 3 fanned out |
| 🎯 Headshot | passive | | 3 / 6 / 9 / 13% per arrow to kill outright (bosses: double damage) |
| 🌠 Bågskytt | 3 | 30 s | five arrows in a blink at one foe, then the next; twice the headshot chance; Double Shot multiplies them |

| Knight | Stamina | Cooldown | |
| --- | --- | --- | --- |
| ⚔️ Sword Sweep | 2 | 10 / 9 / 8 / 7 s | half circle, 150 / 175 / 200%; at 4 a full circle, 225% |
| 💥 Shield Bash | 1 | 8 / 7 / 6 / 5 s | stuns one foe 1 / 1.5 / 2 / 2.5 s; at 4 knocks it back |
| 🛡️ Shield Block | passive | | 30 / 40 / 50 / 65% to stop a hit from the front |
| 🐏 Shield Charge | 3 | 35 s | 10 m, carrying foes along: 200% and a 2 s stun, then +30% damage for 6 s (bosses stay put, half the stun) |

| Barbarian | Stamina | Cooldown | |
| --- | --- | --- | --- |
| 🪓 Leaping Chop | 1 | 9 / 8 / 7 / 6 s | leap 5 m (7 m from 3), 150 / 175 / 200 / 225% round the landing; at 4 they stagger |
| 😤 Battle Roar | 2 | 14 / 13 / 12 / 10 s | pushes back and scares off foes within 4 / 5 / 6 / 7 m; bosses hit 30% weaker |
| 🩸 Wild Blood | passive | | heals up to 1 / 2 / 3 / 5% of max health a second, more the lower the health |
| 😡 Rampage | 3 | 40 s | 8 s of free leaps, readied again by every kill (every 2 s against a boss) |

| Mage | Stamina | Cooldown | |
| --- | --- | --- | --- |
| ✨ Blink | 1 | 8 / 7 / 6 / 5 s | 5 / 6 / 7 / 8 m the way you walk (or aim), past monsters and Rock Walls, not the level's walls; at 4 nothing hurts you for 0.5 s |
| 💠 Spell in Reserve | 1 | 12 / 10 / 8 / 6 s | with letters typed: pays for that spell now (15% less mana at 2, 30% from 3) and keeps it; with none: casts it, free. At 4 it keeps two. Not for enchantments; what's kept is lost at the end of the level |
| 🔮 Mana Blast | 3 | 35 s | all the mana at once, 25 at least: 1 / 1.5 / 2 / 2.5 damage a point to everyone in sight within 4 m + 1 m for every 25 mana (10 m at most), thrown back 3 m (not bosses); nothing resists it; kept spells stay |

| Wildkeeper | Stamina | Cooldown | |
| --- | --- | --- | --- |
| 🐻 Summon Bear | 2 | 40 / 36 / 32 / 28 s | a bear for 20 s: 150 / 200 / 250 / 300 health, paw 100 / 125 / 150 / 175%; from level 3 it slashes everyone in front, at 4 a half circle. Monsters within 9 m go for it, bosses don't |
| 📣 Wild Roar | 1 | 20 / 18 / 16 / 14 s | your animals (and you, as a werebear) attack 20 / 30 / 40 / 50% faster for 6 s and get that share of their health back |
| 🐺 Wolf Pack | – | always on | 1 / 2 / 3 / 4 wolves with 40 / 50 / 60 / 70 health; a bite is 25% of a normal hit; a fallen wolf is back after 15 s |
| 🐾 Werebear | 3 | 45 s | 12 s as a bear: claws 200% at everyone in front, 40% less damage taken, no spells |

The Mage has only two skills, spells being its main thing; its ultimate has 4 levels instead. The Wildkeeper's animals are in `src/game/pack.ts`. The rules are in
`src/game/skills.ts` and `src/game/progression.ts` (unit tested), the animations in `src/player/moves.ts`, the panel in
`src/ui/skillpanel.ts`.

### Magic

Type a spell's letters (**Z** fire, **X** water, **C** air, **V** earth, **B** lightning, **N** light), then **right click** or press **left Shift**. A fifth
letter starts over. A spell for an area (Meteor) takes two clicks: the first brings up its circle, the second
sends it there. Left click always attacks, also with letters typed. You can cast on the move, if your
fingers manage. Letters that make no spell fizzle. On touch screens there are buttons for them. Every spell has 5 levels.

**Artifacts** carry spells too: at the god of magic's statue a known spell can be copied into a piece of gear, for good, at the
level it has (`spellLetters` in `src/game/items.ts`: whether its material (`src/game/materials.ts`) is hard, and it's big enough, and for how long a spell; rings and
amulets are the jeweller's work, `jeweller` in `src/world/outpostKit.ts`, for `engravePrice`). What's worn is cast from with one key, no letters (`touchArtifact` in `src/game/parts/magic.ts`), in the
places of their own beside the typed ones (`touch` in `HERO_MAGIC`, `Spellbook.setWorn`). In development `/?camp&artifacts` starts with every spell known
and a bag of empty artifacts; `/?camp=3&artifacts` leads to the first jeweller.

The four-letter spells **charge** first (0.6–2 s; `chargeTime` in `src/game/spells.ts`): a circle fills up around the hero while the
mana flows in. Walking, Dash and Blink are fine meanwhile; attacks, other skills and other spells wait. A blow of `HEAVY_BLOW` or
more, or no mana left, breaks it, and what went in is lost. The Mage's spells in reserve are paid already, so they go off at once.

| Spell | School | Letters | Mana | Levels 1–5 |
| --- | --- | --- | --- | --- |
| 🔥 Fire Enchant | fire | Z | blocks 10–50% | hits (and fire spells) burn for 1–5 s, 30% of the hit a second; doesn't add up |
| ❄️ Ice Enchant | water | X | blocks 10–50% | slows 10–50% for 2 s, and 15 / 15 / 20 / 20 / 25% extra ice damage |
| 🔋 Overcharge | lightning | BB | 25 | for 8 s every weapon hit and skill also calls a bolt on that foe: 30 / 35 / 40 / 45 / 50% of the hit |
| 🌩️ Thunderbolt | lightning | BBBB | 50 | one bolt on the strongest foe in sight within 18 m (a boss first): 500–900% |
| 💨 Haste | air | CC | 25 | run and attack 15 / 20 / 25 / 30 / 35% faster for 8 s |
| 🌬️ Gust | air | C | 15 | a blast 5 / 5.5 / 6 / 6.5 / 7 m ahead: 40–80%, throws foes 4–8 m back; into a wall, tree or rock 80–160% more. Bosses aren't thrown |
| 🌪️ Sky Drop | air | CCCC | 50 | lifts everyone in sight within 6–10 m, helpless, for 1.5 / 1.75 / 2 / 2.25 / 2.5 s, then slams them down: 180–340%. Bosses stay put and take half; costs nothing if nobody is near |
| 🪨 Stone Skin | earth | V | 20 | soaks up 20 / 30 / 40 / 50 / 60 damage, for 30 s at most; cast again to renew it |
| 🧱 Rock Wall | earth | VV | 25 | bursts up 3 m ahead, 4–8 m wide, for 4–8 s: 80–160% to foes within 2 m of it. Stops foes and their shots (not the hero's; ghosts float through); a boss smashes it after 0.8 s of pushing |
| 🗿 Petrify | earth | VVVV | 50 | everyone in sight within 6–10 m turns to stone for 2–4 s; the hero's next hit on each shatters it for 200–400% more. Bosses half of both; costs nothing if nobody is near |
| 🔆 Flash | light | N | 15 | blinds everyone in sight within 5 / 5.5 / 6 / 6.5 / 7 m for 2 / 2.5 / 3 / 3.5 / 4 s: they stumble about, and every attack of theirs misses. Bosses half as long; costs nothing if nobody is near |
| 💛 Healing Circle | light | NN | 30 | a circle of 3–5 m where the hero stands, for 8 s: 3 / 4 / 5 / 6 / 7% of full health a second in it (several don't add up); the familiar's spells recharge 50% faster in it |
| 🕊️ Second Chance | light | NNNN | 50 | for 20 s: instead of dying, the hero comes back once with 30 / 40 / 50 / 60 / 70% health, 150–350% to foes within 6 m, and nothing can hurt it for 2 s |
| ⚡ Electric Enchant | lightning | B | blocks 10–50% | leaps to 1 / 2 / 2 / 3 / 3 foes nearby for 40 / 40 / 50 / 50 / 60% |
| ☄️ Fireball | fire | ZZ | 20 | flies like an arrow, 150–250%; half to foes within 2 m |
| 🌋 Meteor | fire | ZZZZ | 40 | aim the circle; falls for 1.5 s (you can walk off meanwhile): 200–400% in 3–5 m |
| 🌊 Tidal Wave | water | XX | 25 | rolls 10 m ahead: 100–160%, pushes 4–8 m and knocks down for 0.8 s (against a wall 1.6 s); slows 20% at level 2 and 30% from level 3, for 3 s; freezes 1 s at level 4, 2 s at 5 |
| ⛈️ Storm | water | XXXX | 50–70 | a huge storm around the hero for 5 s, moving with it: 50–90% a second to everyone in sight within 9–13 m; slows 20% at level 2, 30% from level 3; freezes each foe once, 1 s at level 4, 2 s at 5 |

Water magic leaves foes **wet** for 5 s: they take 30% more from lightning and 30% less from fire (the goldfish's water
does it too).

An **enchantment** is on or off, and several can be on together; each blocks its share of the mana, up to the whole pool
(10 levels in all). Weapon hits and skills deal
**physical** damage, magic that of its element, shown as a number of its own in the element's colour.

**Resists** (`src/game/resists.ts`): each kind of foe shrugs off a share of at most two types of damage, 80% at most: fire
elementals fire, golems earth, ghosts weapons, the undead cold (and dark, later). A number with a 🛡 was largely resisted;
a boss's resists stand beside its name. Resisting water also weakens the Ice Enchant's slow.

Every hero can learn **every** spell, but raises only those of its **specialities** above level 1: Mage fire, water,
air, lightning and earth; Wildkeeper earth and water; Archer air, lightning and water; Knight light and earth; Barbarian fire, air and lightning. How many can be **active** at
once differs too: Mage 5 (starts with Fireball), Wildkeeper 3, Archer 2, Knight 2, Barbarian 1. The rules are in `src/game/spells.ts`.

### The god of magic

When a guardian falls, a statue of the **god of magic** rises on the other side of the exit door (a violet dot on the map).
Walk up and press **F** for the **spell wheel**: click a spell, then *Make ready* or *Put away*, or copy
one into an artifact. He sells nothing: new spells come from what's found on the way and from the merchant, and only
the scrolls and books found on the way raise those you know. How many are found, and of how many letters, is fixed for each level
(`SPELL_FINDS` in `src/game/loot.ts`), as is what the merchant sells after it (`soldUpTo` in `src/game/inventory.ts`). **R** shows the same wheel anywhere, to look at.

### Outposts

Beyond the Woodland's exit gate lies the **Hunters' Camp**, a safe place in the same map: no loading screen. The gate shuts
behind the party (nothing follows, and there's no going back), the great **fire heals** whoever stands by it, soldiers
guard both ends, a glimpse of the next level shows through the way on, and the
**merchant** and the **god of magic** wait there. The next level is built meanwhile, so walking into the cave takes a moment.
How much ash falls and lies in each is the `ASH` table in `src/world/outposts.ts`.
The others are made the same way: the **Miners' Post** (Cave → Crypt), the **Old Chapel** (→ Orc Fort), the **River Dock**
(→ Flooded Hall), the **Dwarf Forge** (→ Lava Chamber) and the **Last Watch** (→ the Ash King).
(`src/world/outposts.ts`: the ground plan; `huntersCamp.ts`, `minersPost.ts`, `oldChapel.ts`, `riverDock.ts`, `dwarfForge.ts`,
`lastWatch.ts`: what stands there, made with `outpostKit.ts` (the map on its stand in the Hunters' Camp is `public/art/world-map.webp`; F opens it whole, `src/ui/mapview.ts`); `outpostGates.ts`: the later ways on;
`bridge.ts` and `greatBridge.ts`: the broken Great Bridge after the Old Chapel, its ground plan and its stones; `rope.ts`: the climb down from it; `OUTPOST_LAND` in
`dungeon.ts`: their own ground, walls and air; `src/player/folk.ts`: its people;
`ahead.ts`: the next level made ready. For trying it out in development: `/?camp` starts at the open gate, `/?camp=2` … `/?camp=6` at the later levels'. `/?hung` (`/?hung=5`: level 5)
starts before the first lamp, net or bell; **0** leads to the next one, then to the open fires; nothing is saved.)

### Gear, the bag and the merchant

Monsters, guardians and chests also drop **gear**, lying there as a 3D model of its own (`src/game/gearModels.ts`) — common (white), rare (blue) or epic (purple), with more and
bigger bonuses the rarer it is and the later the level — and **potions**. Everything goes into the party's
**16-slot bag** (**I**, or its button beside the gem; on the tablet too). Tap an item to see it (compared with what's
worn), then equip it, drink it or drop it — or drag it: onto a slot on the paper doll to wear it, back into the
bag, onto the merchant to sell, onto the bin to drop. **Q** / **E** drink a health / mana potion.
What a few one-of-a-kind things do besides their bonuses: `GEAR_RULES` in `src/game/uniques.ts`; `Gear.rules` has those worn.

| Slot | Can roll |
| --- | --- |
| ⚔️ Weapon · 🗡️ Off-hand · 🪖 Helmet · 🦺 Armor · 🧣 Cape · 🪢 Belt · 🧤 Gloves · 👖 Pants · 👢 Boots · 📿 Amulet · 💍 two Rings (the elf) | damage, attack speed, critical hits, max health, armor, move speed, mana and stamina regen |
| 🎀 Collar · 🍀 Charm (the familiar) | familiar damage, shorter familiar cooldowns, familiar speed |

Bows, armor, helmets, capes, belts, gloves, boots, rings and amulets have painted icons (`public/art/items/`, cut from the art sheets by
`python3 scripts/make-item-icons.py`); from the plainest to the gilded, a kind's ten pictures are the ten levels of gear (`GEAR_LEVELS`, `src/game/items.ts`). The Copper Helm is an eleventh, photographed one; the Golden Circlet is now only a quest's crown. Each kind of worn gear also has five `unique` pieces, photographed too, and the bows four; the other weapons have four and the off-hand five in `UNIQUE_NOUNS`, one look for all rarities. 15 % of finds (`UNIQUE_ODDS`) are one of these. Each has three stats of its own (`src/game/uniques.ts`), used in that order and always at the top of the roll; how many and how strong goes by rarity and level.
The other weapons, off-hand things, collars and charms have a model of their own for each rarity (`byRarity` in `src/game/gearModels.ts`), and the pants one for each armour (`src/game/leggings.ts`). Their icons are photographs of those models: with the game running, `node scripts/weapon-pictures.mjs` takes them again (do so when a model changes).
Skills, spells, familiar abilities, power-ups, quests, places, signals and counters have painted icons too (`art/icons/`, packed into one
picture by `python3 scripts/icons.py`; the list is in `docs/requirements/icons.md`).

The **merchant** waits in every outpost (a golden dot on the map; a goblin in a red waistcoat; his tent suits each level). Walk up and press
**F** (or tap the prompt) to trade, as often as you like before you leave: twelve things for sale (weapons, gear, a spell book, a scroll, potions), with
shelves to pick from, *Buy & Equip*, and *Buyback* for what you sold. **Monsters' parts** (fangs, horns, cogs: 4 kills in 10 leave one) have a pouch of their own in
the bag, ten to a square, and are only for selling, all at once if you like; only orcs, goblins, chests and quests give gold (`src/game/spoils.ts`, `loot.ts`; pictures: `scripts/part-pictures.mjs`). Anything in the bag sells for 30% of its worth. Both players can buy from the shared purse. The bag pauses a solo game; with a familiar along, the game keeps going.

## Team play: the familiar's power meter, combos and pings

Rules in `src/game/teamplay.ts` (unit tested); visuals in `src/game/teamfx.ts`.

**The power meter** is a glowing ring round the familiar's **ultimate button** on the tablet (and round its badge on
the hero's screen). It fills as the familiar helps and never drains; it carries over between levels.

| The familiar… | Fills |
| --- | --- |
| lands a spell that reaches someone (stun, slow, calm, yank, shield, heal) | +8, +2 per extra foe (up to +16) |
| bites | +1 per 10 damage |
| **saves the elf** (its shield blocks a hit, or its heal / ward lands while the elf is below 30%) | +15, and **"Saved by the …!"** on both screens |
| sets up a combo | +10 |
| picks up loot | +1 |

When it's full the button glows. Tap it for the creature's **ultimate**. An ultimate's own hits don't refill the
meter.

| Creature | Ultimate |
| --- | --- |
| 🦀 Crab | 👑 **King Crab**: grows giant for 6 s; a claw slam every second stuns and hits (25) every foe within 6 m |
| 🦫 Capybara | 🌊 **Hot Spring Flood**: a 10 m warm pool for 8 s; foes in it are slowed and calmed, the elf heals 4 HP/s in it |
| 🐺 Wolf | 🌕 **Moon Pack**: three spirit wolves hunt nearby foes for 8 s (12 a bite), and the elf gets Rapid fire |
| 🐠 Goldfish | 🌊 **Tidal Wave**: a wave rolls 20 m ahead, 8 m wide: 30 damage, a big shove, slowed for 3 s |
| 🦎 Iguana | 🐉 **Jade Dragon**: roots every foe within 9 m for 3 s, and the elf gets a 3-hit jade shield |

**Combos:** when the hero hits a foe within 2.5 s of the familiar's spell reaching it (stunned, slowed, yanked,
knocked back, calmed, or standing in its pool or ward), it's a **Combo!** The hit does +30% damage, with a pop on
both screens. Combos within 4 s chain (×2, ×3…), and the fifth is a **Super combo** that drops gold.

**Pings:** the tablet's four round buttons send 👀 *Look here!*, ⚠️ *Danger!* (on the nearest awake foes), 🎁 *Loot here!* or
❤️ hearts. Each shows as a big marker in the world and on the minimap for 4 s, at most one every 1.5 s.

**Highlights:** at the merchant's tent, or the exit door for those who don't stop (and at the end of a run), both screens show the familiar's card:
- foes stunned, calmed or slowed;
- saves;
- combos;
- gold picked up;
- ultimates.

It also gets a title for its best work: Shield Hero, Combo Master, Stun Star, Treasure Hunter, Big Moment or Best
Buddy.

## Quests

Optional stories inside a level, designed in [`docs/requirements/quests.md`](docs/requirements/quests.md), are shown by a tracker under the
level label on both screens. They're placed from the level's seed, so the tablet sees the same.

- 🦊 **The Lantern Fox** (the Woodland): a lost fox kit waits a little way north of the start. Five seconds in, everyone hears it whimper: from then on
  it's a quest, with an arrow, a mark on the map and a golden light over the kit. Walk up to it and it
  follows the familiar (the hero, playing solo) home to its den under the Hollow Oak. Glowing paw prints show the
  way. It hides whenever a monster is awake within 10 m and comes out once it's been clear for 2 s, so the hero
  clears the way, lures the monsters off, or takes the quiet route. Home safe: +300 XP, and the foxes' den opens.
  If the guardian falls first, the kit finds its own way home (no reward).
- 🎲 **Side quests** (`src/quests/`, designed in [`docs/requirements/side-quests.md`](docs/requirements/side-quests.md)): sixteen small games, two or
  three in every level after the first. Each is one class: its rules (`step`, on the hero's browser), what the tablet needs
  (`tuple`/`read`) and how it looks (`draw`, the same on both). `src/world/plots.ts` keeps level, empty ground for each;
  `index.ts` lists what is said and what each gives. In development `/?quest=<kind>` starts beside one: `chimes`,
  `minecart`, `glow`, `flame`, `cups`, `stew`, `catapult`, `race`, `fishing`, `pipes`, `golem`, `embers`, `stones`, `stars`,
  `plates`, `watcher`.
- 🏹 **Shots over hills** (`src/game/flight.ts`): arrows, bolts, rivets and enemy shots fly straight for their mark, up
  or down, whatever the ground does below; over a rise in a shallow arc; with nobody to aim at, into the hillside.
- 🔔 **A world that answers arrows** (`src/world/hangings.ts`: where; `hangingVisual.ts`: how it looks; `HUNG` in `src/game/parts/hung.ts`: what it does): lamps, nets of
  stones and bells near the packs of levels 1–6, for a shot or a blow. In the woods only nets, from the old trees; elsewhere from posts by the walls: nothing stands in the middle of nowhere. Arrows also catch fire over open fires (`Dungeon.openFires`, burning ground).
- 🛢️ **Things that answer a blow** (`src/world/reacting.ts`: which; `reactVisual.ts`: how they come down, on both screens; `REACTS` in
  `src/game/parts/reacts.ts`: what they do): braziers, candles, tombs, boilers, crystals, stalagmites, tents, spear racks. Cheap on purpose: no
  new lights, `BLAZES` tents at once, no fire that spreads. `/?tour` (test level) has one of each by the start.
- 🕯️ **Deeds** (`src/game/deeds.ts`): the few big things done for others, kept with the run. They choose the closing pictures (`endPages`, shown by `src/ui/tale.ts`) and who has a word after a loss (`comfort`).
- 🌑 **The hooded stranger** (`src/game/shade.ts`; was the shadow creature): a dark violet robe, no face. One glimpse in each level, a few seconds after its guardian has fallen (in the lair: once the Ash King has gone).
- 👑 **Boss areas** (`Enemies.hold`, or a pack's own `area`; numbers in `AWAY`, `src/game/enemies.ts`): a boss stays in its hall. With the hero out of it, it walks back and heals (`recover`), and doesn't wake.
- 🪜 **Two storeys** (`src/world/storey.ts`: the rules, no three.js; `storeyPlan.ts`: where; `storeyWork.ts`: how it looks): 12–31% of levels 1–6 lies 3 m up.
  The planner raises whole regions of a finished level, then adds shelves and passages through the rock. It puts stairs where there's room, lowers whatever
  would be cut off or leave only one way to the guardian, and keeps the start, the exit, the guardian's hall, quests, water and paths on the ground. `STYLES` has the amounts for each layout.
  Its edges can't be walked over (`WalkMap.storey`), so foes and familiars come round by the stairs (beetles, spiders and ghosts go straight up: `src/game/climbers.ts` says who, where and how, `WalkMap.climbField` finds their way, `Enemies.climbOn` moves them); sight and shots pass, blows and touches don't. Hero and familiar jump down by
  walking off, over the sides of ramps too where there are no fences (nothing hits the hero meanwhile; it costs him 1 stamina: `Player.payJump`). The Crypt is laid out by whole rooms (`Planner.rooms`): stairs from wall to wall; its only edges are a few ledges carved into the walls (`shelves`), where ghosts trade places with whoever is near. The Woodland's edges are drawn as grassy banks (`banks.ts`). It's raised land, not a floor over a floor: nobody can walk underneath. `hills.ts` adds the height on both screens; chunks that hide the hero fade.
- 🪵 **Fallen trees** (`src/world/logs.ts`: the rules; `logPlan.ts`: where; `logShapes.ts`: how they look): 3–5 in the Woodland, from the level's seed. The hero hurdles one he walks at (`HURDLE`, 1 stamina)
  or steps over it if he has none (`Player.step`); `steerMove` takes the small round its nearer end, and whatever is 1 m wide or more breaks it (`Enemies.onBreak`; the tablet hears by `lb` in the snapshot).
- 🧱 **Solid foes** (`partBodies` in `src/game/combat.ts`): the hero stops at a foe (`Arena.bodies`) and a foe at the hero (`Enemies.heroRadius`), a little nearer than a touch reaches; not in a leap or a charge, and not one underground. A dash stops at one straight ahead and slides past one it grazes (`rollAmong`).
- 🪨 **Vaulting** (`src/world/vaults.ts`: what and when; `Player.overRocks`): an obstacle with a `vault` (its height; for a tomb, the way it lies) is vaulted, 1 stamina. Set in `Dungeon.buildProp`.
- 🌳🐺🦊 **The Woodland's places** (`src/world/annexes.ts` lays them out, `annexWorks.ts` builds them, `src/game/places.ts`
  has the quests' rules): caves and buildings on the level's own map, south of the forest, so nothing is loaded when
  you step through a door. **Under the Great Oak** (the Beetle Queen; tread on her eggs before they hatch; epic
  Heartroot Amulet, +250 XP), **the Old Mill** (start the stones and the wolves run; 120 gold, +200 XP; the ladder in its tower leads to a window over the real forest, `src/game/parts/tower.ts`, which is then all on the
  map, +200 XP) and **the Fox Den** (tiptoe past sleeping snakes; the **Lantern Charm**, familiar +10% speed, +100 XP;
  the far end comes out by the Old Mill). In development, `/?oak`, `/?mill` and `/?den` start at their doors.

- 🔵 **The Knight Who Would Not Rest** (the Crypt): Sir Aldric's glowing tomb stands by the Weeping Obelisk, with
  three rune stones round it. Choose one:
  - **Free him:** the familiar stands at each stone and solves its riddle (the Rune Seal panel) while the hero
    holds off the skeletons each broken stone raises. Playing solo, the hero breaks the stones in order. Freed
    (+250 XP), he fights beside you against the Necromancer, who can raise fewer skeletons with him there.
  - **Take his blade:** hold **F** (or the prompt over the action bar) at the lid for 1.5 s. You get **Aldric's
    Oath**, an epic sword, and +100 XP, but at 75% health the Necromancer raises Aldric against you.

  Breaking a rune locks out the blade, and opening the lid ends the freeing.
- 🔓 **Cages of the Orc Fort** (the orc fort): the merchant before the fort asks you to free his brother Pip and
  the caravan folk, caged by a sleeping guard pack near the Chieftain's Standard. Stand at a cage to unlatch it
  (familiar 2 s, hero 3 s). Packs only wake for the hero, so the familiar is the one to sneak in. If the camp is
  raised near the cages, or near a **war horn** still standing, the guards take whoever's still caged to the keep
  in 20 s (35 s with a horn broken). They're freed when the Chieftain falls. Break all three horns (60 HP each)
  and the camp can't be raised at all. XP: +150 per captive freed straight away, +50 per one freed after the
  battle. The next merchant thanks you:
  - **all three freed:** a quarter off everything and an extra rare item;
  - **some freed:** 10% off;
  - **only freed after the battle:** a free health potion.

**F** is the interact key (holding the on-screen prompt works on touch). Finished quests show on the tracker for
10 s.

## The run

Seven **levels**, each **generated afresh every run** (`src/world/levelgen.ts`, seeded — your familiar's tablet
builds the same level from the seed): a rectangle of 240 × 472 m (the Woodland 280 × 520 m, the last level 200 × 400 m) — you arrive at the bottom (south) and the
guardian holds the very top (north). Dungeon levels are **halls
joined by corridors** (square, round and eight-sided halls, loops, dead-end side rooms); the Woodland and the
Flooded Hall are **open ground** — glades and flooded caverns joined by wide trails.

You arrive in the south. **Packs** of 3–6 monsters wait asleep around the level and wake when you come into view
(or hit one); awake, they hunt you round the walls along the shortest way. The level's **guardian** (a mini-boss and
its escort) holds the big hall in the north; beat it and the **exit door** behind it opens — walk through to the next
level (your familiar comes along, and you're healed to full). Other packs can be left behind. Out of a fight for a
few seconds, the elf's health comes back. A **map** in the top right, centred on the elf, fills in as you explore. Walls and trees between
the camera and the elf turn see-through, but keep a solid foot, so you can always see where you can't walk.

The run waits in the Woodland until you're ready — press **Enter** (or tap **Start**) and the monsters stir; handy
while a friend joins as your familiar. Every level opens with an intro card — its foes' illustration
(`public/art/`), name and guardian — and a random one shows while the game loads. The last level ends with **the
Ash King**, a volcanic dragon; beat him, he flies away, and a golden gate rises in his hall: walk through it to win.

| Level | Who lives there | Guardian |
| --- | --- | --- |
| 1 · The Woodland — one open wood to cross any way you like: tall oaks, pines, birches and ancient giants, glades, two footpaths from landmark to landmark, a shallow brook, small thickets, mossy boulders, ferns | forest beasts, thorn vines, a treant | 🐻 The Crystal Bear |
| 2 · The Crystal Cave — winding natural caverns of rough rock, lit only by glowing crystals | underworld dwellers | 🪱 The Giant Cave Worm |
| 3 · The Crypt — a grid of pale stone halls lined with burial niches, cross-shaped chapels, candles; some sarcophagi burst open with skeletons as you pass | the undead | 💀 The Necromancer |
| 4 · The Orc Fort — seven huge muddy yards behind palisades, some 20 orcs in each and one bigger, tougher one (`CAPTAIN` in `monsters.ts`), a main gate, gatehouses and watchtowers, the throne in a tall keep its chieftain never leaves; a woken pack raises the alarm for its neighbours | orcs | 🪓 The Orc Chieftain |
| 5 · The Flooded Hall — open flooded caverns: ankle-deep water, ripples, waterfalls, floating debris | goblins, water elementals | ⚙️ The Scrap Boss |
| 6 · The Lava Chamber — halls with lava pits (arrows fly over them) | fire and wind elementals, rock golems | 🔥 The Inferno |
| 7 · The Ash King's Lair — a long approach to a vast round hall: obsidian spires, lava pools, lavafalls, a rune circle | — (the dragon alone) | 🐉 **The Ash King** (final boss) |

## Enemies

Full tables with every number: [`docs/enemies.csv`](docs/enemies.csv) and [`docs/levels.csv`](docs/levels.csv),
generated from the code with `npm run stats`. The elf has **100 HP**; arrows do 10. Each level's group is tougher than
the last.

**Bosses** move fast, their shots fly faster than other monsters' (and many aim where you're running, so change
direction), and their attacks come in chains. At **half health** each roars — a shockwave that throws you back,
with a banner — and enters a **second phase**: faster, quicker to attack again, with new moves (spirals and rings of
projectiles, double and triple charges).

**Woodland — forest beasts and living plants** (all melee)

| | Tier | HP | Damage | Special |
| --- | --- | --- | --- | --- |
| Armored Beetle | weak | 10 | 8 | swarms |
| Venomous Snake | normal | 30 | 10 | coils, then lunges (18) |
| Dire Wolf | tough | 50 | 15 | very fast; bites, springs back a step or two, comes again |
| Thorn Boar | elite | 90 | 15 | paws the ground, then charges (30); dazed if it hits a tree or wall |
| Thorn Vine | normal | 22 | 10 | lashes from 3 m |
| Treant | elite | 90 | 16 | roots erupt where you stand, after a warning ring, and slow |
| **Crystal Bear** | boss | 450 | 22 | fast; swipe (28), ground pound with warning ring (25) that flings 12 fast crystal shards, a charge from afar (26; dazed if it hits a tree); at half health roars in 6 beetles and enrages: faster, a second wave of shards after each pound, and charges twice in a row |

**Crystal Cave — underworld dwellers** (critters of the deep: poison and acid)

| | Tier | HP | Damage | Special |
| --- | --- | --- | --- | --- |
| Cave Spider | normal | 22 | 12 | leaps at you |
| Cave Slime | normal | 28 | 9 | acid spit that slows you |
| Spore Crawler | normal | 25 | 8 | spore bombs leave poison clouds (6 HP/s) |
| Mushroom Monster | tough | 55 | 14 | poison spore burst around itself |
| Living Mold | elite | 80 | 18 | slow, hard punch; regrows when you stop hitting it |
| **Giant Cave Worm** | boss | 420 | 18 | burrows (can't be hit), bursts up under you after a warning ring, spraying acid all round; fast 5-shot acid fans aimed where you're heading; calls spiders. **Phase 2:** burrows twice in a row, spinning acid rings |

**Crypt — the undead**

| | Tier | HP | Damage | Special |
| --- | --- | --- | --- | --- |
| Skeleton Warrior | normal | 35 | 14 | sword slash |
| Skeleton Archer | normal | 30 | 13 | arrows from afar |
| Ghost | normal | 30 | 12 | floats straight through pillars |
| Zombie Brute | tough | 105 | 25 | slow; fist slam |
| Undead Knight | elite | 150 | 22 | its shield halves arrows to the front — hit it from the side |
| **Necromancer** | boss | 575 | 14 / 20 | two quick 5-bolt soul volleys aimed where you're heading, soul blasts at your spot; get close and he blinks away in a burst of souls; raises skeletons every 10 s. **Phase 2:** a spiral of souls, curses three in a row |

**Orc Fort — orcs**

| | Tier | HP | Damage | Special |
| --- | --- | --- | --- | --- |
| Orc Scout | normal | 40 | 12 | fast; stabs, then backs off |
| Orc Archer | normal | 50 | 13 | arrows from afar |
| Orc Warrior | tough | 70 | 20 | axe swing |
| Orc Shaman | tough | 55 | 12 | magic bolts; heals nearby orcs (green ring) — kill it first |
| Orc Shield Guard | elite | 170 | 22 | its shield blocks almost every arrow to the front |
| **Orc Chieftain** | boss | 745 | 28 / 30 | hammer swings, ground slam with warning ring, fast charges, throwing axes; war-cry brings 3 warriors. **Phase 2:** three charges in a row, axe volleys |

**Flooded Hall — goblins and water elementals** (quick, well-armed tinkerers with nasty gadgets)

| | Tier | HP | Damage | Special |
| --- | --- | --- | --- | --- |
| Scrap Brawler | normal | 45 | 18 | mechanical-fist punch |
| Rotor Scout | normal | 40 | 20 | flies; dives at you |
| Rivet Shooter | normal | 50 | 14 | keeps its distance, fires rivets |
| Bomb Lobber | tough | 55 | 26 | bombs land where you stand, after a warning ring |
| Boiler Tinkerer | elite | 130 | 24 | steam burst around itself |
| Water Elemental | normal | 65 | 12 | water bolts that slow you for 2 s |
| **Scrap Boss** | boss | 950 | 32 | stomp shockwave, mech punches, rivet-gun bursts, strings of bombs that follow you; drops 4 brawlers at 2/3 and 1/3 health. **Phase 2:** rings of rivets |

**Lava Chamber — fire, wind and stone elementals**

| | Tier | HP | Damage | Special |
| --- | --- | --- | --- | --- |
| Wind Elemental | normal | 65 | 8 | gust bolts with a big shove |
| Fire Elemental | tough | 105 | 15 | fireballs that leave burning ground (10 HP/s) |
| Rock Golem | elite | 255 | 30 | slow; heavy punch with huge knockback |
| **The Inferno** | final boss | 1380 | 30 / 15 / 22 | flame ring around itself, double 5-fireball fans, three meteors in a row (all leave fire); calls fire elementals. **Phase 2:** a spiral of fire |

**The Ash King's Lair — the final boss**, alone in his hall (he calls in fire elementals himself)

| | Tier | HP | Damage | Special |
| --- | --- | --- | --- | --- |
| **🐉 The Ash King** | final boss | 2600 | 24–34 | a volcanic dragon: wing slam around himself (warning ring, leaves fire), swoops across the lair from 9 m+, double 9-fireball breath fans, four meteors of falling ash that follow you (burning ground), bites; calls 3 fire elementals at 2/3 and 1/3 health. **Phase 2:** three swoops in a row, rings of fire |

The models (`public/models/`) are static, part-named meshes; `src/game/monsterVisual.ts`, `beastVisual.ts` and
`elementalVisual.ts` rig them in code. Health and damage live in `src/game/balance.ts` and the `BEASTS`
(`beasts.ts`), `ELEMENTALS` (`elementals.ts`) and `MONSTERS` (`monsters.ts`) tables; each level's monster mix, pack size and guardian in
`src/world/rooms.ts`.

## Playing together (asymmetric co-op)

Two roles:

- **Hero (the elf)** plays as usual on a computer (or phone). **Play together** on the title screen shows a room code, a QR code and who has joined.
- **Familiar** scans the QR code or opens the link (`…/?join=CODE`) on a tablet, or types the code there under
  **Play together → Join**, then **picks a creature** and taps **Ready** (the last choice is remembered). The view is third person, following your creature and always facing north;
  arrows at the screen edge point to the elf and the boss when they're off screen, and trees and pillars in the way
  fade out, as does the bottom (south) wall — to half see-through — when the creature is near it. Touch anywhere and drag to steer — a virtual joystick appears under
  your finger (drag further to run faster, let go to stop); it bites any enemy it touches. It can fetch loot too — it goes
  straight to the hero. It has health of its own
  (see above), though monsters mostly go for the hero.
  Spell buttons have their own cooldowns. While the hero pauses, or the line is down, the screen rests and nothing can be pressed.
  If the tablet drops out, the hero sees the code to come back with; the familiar returns with the health, cooldowns and power it had.
  The corners button in the top bar puts the browser in **full screen** (tap again
  to leave); it's hidden where the browser can't do it — iPhone Safari, or when opened from the home screen, which is already full screen.
- **Full screen:** the ⛶ button in the tablet's top bar. On iPad / iPhone (every browser there runs on Safari's
  engine, whose full screen folds away when you drag down) it explains how to add the game to the Home Screen
  instead — opened from there it runs full screen as an app.
- **Practice room:** **Play together → Practise being a familiar** (or open `…/?join=TEST`) to practise as the familiar on your own:
  no server, no other player, no monsters. The elf stands in the Woodland (a little hurt, so heals show),
  and the creature can be swapped any time. The **👾 Monsters**
  button brings in any monster or boss from the game, behaving just as in its room — but here the elf can't die. The hero's game runs hidden in
  the same browser (`src/net/local.ts`).
 The creature can be changed between runs or while the elf is paused.

| Familiar | Speed | Spells |
| --- | --- | --- |
| 🦀 Crab | medium | ✨ **Magic Burst** — stun every enemy within 5.5 m for 2.5 s (2.8 s) · 🐚 **Shell Shield** — the elf gets a bubble that blocks the next hit (4.4 s) |
| 🦫 Capybara | slow | ♨️ **Soothing Spring** — a 6 m pool for 6 s: enemies in it are 60% slower, the elf heals 1 heart in it (4 s) · 🌸 **Calm Aura** — enemies within 7 m stop chasing and wander off, harmless, for 5 s (3.2 s) |
| 🐺 Wolf | fast | 🐾 **Pounce** — leap up to 10 m the way it's heading, 25 damage to every enemy on the way (2 s) · 🌕 **War Howl** — enemies within 8 m panic and flee for 3 s (bosses only flinch), and the hero gets Haste for 5 s (5.6 s) |
| 🐠 Goldfish | medium | 🫧 **Bubble Shield** — the elf gets a bubble that blocks the next 2 hits (5.6 s) · 💦 **Water Jet** — a 7 m blast of water ahead: 6 damage, knocks enemies ~5 m back and slows them by half for 3 s (3.2 s) |
| 🦎 Iguana | medium | 👅 **Tongue Lash** — yanks the nearest enemy within 9 m over to the iguana and stuns it 1.5 s (bosses just flinch) (3.6 s) · 💚 **Jade Ward** — a jade circle around the elf for 5 s: heals 6 HP/s and slows enemies in it by 40% (5.6 s) |

Solo is just the elf; the familiar only appears while a second player is connected.

The capybara and wolf use placeholder low-poly bodies built in code. Drop `capybara.glb` / `wolf.glb` into
`public/models/` and they're used automatically (scaled to fit and animated as a whole). Card art lives in
`public/art/`.

How it works: the hero's browser runs the game and streams snapshots (20/s) to the familiar, who sends back taps.
When both devices are on the same network, the two browsers then talk directly (a WebRTC data channel,
`src/net/direct.ts`), which takes a few milliseconds instead of a trip to the server and back; if that can't be had, or
drops, everything goes through the server.

The small Node server in `server/` only manages rooms and relays messages over WebSockets (`/ws`), and also serves
the built game, so one URL does everything.

## Power-ups (switched off)

Off until they're rebalanced against skills and spells: `POWER_UPS_ON` in `src/game/Game.ts`. When on:

They appear at random on the floor every 10-18 s (max two at a time, gone after 14 s) and are sometimes
dropped by defeated enemies (tougher ones more often). Walk over one to collect it; timed ones stack and extend.

| | Power-up | Effect |
| --- | --- | --- |
| 🌀 | Frenzy | ranged: 3 shots in a spread · melee: swings hit everything around you, with more reach (12 s) |
| ⚡ | Haste | attack twice as fast (10 s) |
| 💥 | Might | +50% damage; shots also fly through foes (12 s) |
| 👟 | Swiftness | move 35% faster (12 s) |
| 🛡️ | Shield | Absorbs the next hit (up to 20 s) |
| ❤️ | Heart | +1 heart (only appears when you're hurt) |

## Development

```bash
npm install
npm run dev      # game on http://localhost:5173 + multiplayer server on :8787 (proxied at /ws)
npm test         # unit tests (Vitest), all of them; by group: npm run test:quick, test:world, test:quests, test:game
npm run build    # production build: dist/ (game) + server/dist/ (server)
npm start        # run the built server: serves the game and /ws on $PORT (default 8787)
npm run deploy   # build and publish to GitHub Pages (gh-pages branch)
npm run stats    # regenerate docs/enemies.csv and docs/levels.csv from the code
npm run balance  # difficulty simulator: bots play headlessly (needs `npm run dev` + Chrome)
```

### The wiki

http://localhost:5173/wiki.html while the game runs from the source: every piece of gear, every material and every monster.
For ourselves only: nothing in the game links to it, and the build leaves it out. The numbers, pictures and names come from
the game's own lists; only the words are written by hand (`src/game/materials.ts`, `src/wiki/monsterNotes.ts`). A new piece of
gear needs its material in `MADE_OF`, and a new monster a note: the tests say so when one is missing.

## Hosting

`render.yaml` is a [Render](https://render.com) Blueprint for a free web service (game + WebSocket server on one
URL; free instances sleep when idle and take ~30-60 s to wake). The GitHub Pages copy is built with
`VITE_SERVER_URL` pointing at it (read from `.server-url` by `npm run deploy`).

## How it's put together

- `src/game/Game.ts` — the hero's game: its loop, fights, the familiar and the run. Its larger topics are parts beside it, in
  `src/game/parts/`: `quests.ts`, `magic.ts`, `skills.ts` and `gear.ts` (the bag and the merchant). Each reaches the game as `this.g`.
- `src/world/fort.ts` — the Orc Fort's main gate, gatehouses, watchtowers and keep towers: planned from the finished level, all behind
  the walls or overhead, so they take no floor; the same on both screens
- `src/world/annexes.ts` — places to go into, laid out south of the level in its own map: the Woodland's three, and one in every later level
  (scenery: `annexWorks.ts`, `lostMine.ts` for level 2, `deepPlaces.ts` for levels 3 to 7). One with a side quest inside carries its plot (`Annex.quest`). In development `/?oak`, `/?mill`, `/?den`, `/?mine`,
  `/?catacombs`, `/?kitchen`, `/?pumps`, `/?workshop` and `/?vault` start at their doors.
- `src/quests/` — the side quests. `weld()` in `kit.ts` joins pieces that never move into one mesh: use it for new ones.
- `src/world/rooms.ts` — the six rooms and the run's progression; `src/world/dungeon.ts` builds a room: instanced floor
  tiles and wall bricks, gates and doors, pillars, its centrepiece, torches.
- `src/player/elf.ts`, `src/player/crab.ts`, `src/player/beasts.ts` — the hero and the familiars (`public/models/`; the
  familiars are made in Blender: source and how to rebuild them in `art/familiars-new-look/`; the magic round each goes out while
  it's knocked out, `src/player/familiarMagic.ts`). They're static, unrigged
  meshes, so `src/player/rig.ts` groups their named parts under pivots and the classes animate them in code. The elf
  is built by `scripts/models/build-elf.mjs` (`node scripts/models/build-elf.mjs`; shapes and the GLB writer in
  `scripts/models/kit.mjs`), and drawn in a cartoon style — toon shading and outlines (`src/player/toon.ts`), like the familiars.
- `server/` — room manager (`rooms.ts`, unit tested) and the HTTP + WebSocket server (`index.ts`).
- `src/net/` — wire protocol, reconnecting client sessions, and snapshots with interpolation (unit tested).
- `src/familiar/` — the familiar's tablet view: creature picker, top-down camera, tap-to-move, spell buttons, HUD.
- `src/game/familiars.ts` — the creature roster and spells (data + pure math); `src/player/beasts.ts` — their bodies.
- `src/player/controls.ts` — third-person camera and movement (mouse or touch input); `src/ui/touch.ts` — on-screen touch controls.
- `src/game/` — the game loop; enemies: forest beasts (`beasts.ts`), nature elementals (`elementals.ts`), and the
  data-driven monsters and bosses (`monsters.ts`: stats plus shared attacks — melee, shoot, area, lunge, burrow),
  spawned by `enemies.ts`; arrows and enemy bolts (`globs.ts`), ground zones (`zones.ts`), crab companion AI,
  particles, power-ups (`powerups.ts` rules, `pickups.ts` visuals), sound (WebAudio, no files: effects plus
  positional fire ambience), high score, and pure combat helpers in `combat.ts` (unit tested).
