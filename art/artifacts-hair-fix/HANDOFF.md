# Hair under hoods and helmets, and black chest plates

Goes on top of `art/artifacts-new-look`, already installed: `git apply art/artifacts-hair-fix/hair-fix.patch`. Looks only.

- **Hair** (`hair()` in `src/player/wornGear.ts`): under the two hoods the ponytail and the locks are hidden; with the two closed helmets
  (8, 10) the ponytail comes out below the neck guard. In both, the hair band and ear tips are pressed in. It all returns when they come off.
- **Hood model** (`gearModels.ts`): its sides reach back from the opening to the crown, so there is no gap to see through.
- **Black chest plates** (`sheet` in `src/player/archer.ts`, one sign): curved plates were built inside out, so near the camera their outline
  covered them. The Elf's own shoulder leaves used the same function.

Checked: type check, build, all 613 tests; the four in question standing and running, front, side and back; taking them off again.
Not checked: a real tablet or a two-device game (the tablet uses the same code).
