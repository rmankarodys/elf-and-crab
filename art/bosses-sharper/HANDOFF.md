# Bosses: sharper shapes and their own attacks

Apply on `staging`, on top of the first new boss look (already installed): `git apply art/bosses-sharper/bosses-final.patch`

**Looks only.** Damage, speed, reach, cooldowns and warning times are untouched. Two simulated minutes per boss, with the same
random numbers, gave the same positions, blows and shots as before.

## What changes
- **Shapes** (`sculpt.ts` and the boss makers): `hew()` makes everything inside it hard-edged. Only bosses use it; the pet bear stays as it was.
- **Signature attacks** (`monsterVisual.ts`, `beastVisual.ts`, `elementalVisual.ts`, `dragonVisual.ts`): one per boss.
  The Scrap Boss's saw is its own joint now, and his fists slide on rods.
- **Six moves that must be told apart:** Chieftain's charge and axe throw, Ash King's swoop and wing slam, Bear's charge, Necromancer's vanish.
- **`BeastPose.move`** (`MOVE` in `beastVisual.ts`): which kind of attack is coming. The simulation sets it, and it is a 15th, optional
  number in the enemy tuple (`enemies.ts`, `snapshot.ts`, `FamiliarGame.ts`), so the tablet shows the same move. Only add new ones at the end.
- **Fix:** the Bear and the Beetle Queen went straight from wind-up to "recover", so their bite, swipe and pound never showed a strike.
  `struck` in `beasts.ts` keeps pose mode 2 until they have recovered.

## Checked
Type check, build and all tests pass (some slow ones need to run without other heavy work beside them). Real fights on the hero's
screen (`fights-1.jpg`, `fights-2.jpg`) and in the practice room's tablet view.

## Not checked
A real tablet, two devices over the network, a whole boss level from start to end, and frame rate against before.

## Seen on the way, not changed
`interpolate` in `snapshot.ts` blends the pose's `mode` between two snapshots, so on the tablet a strike can start one snapshot late.
