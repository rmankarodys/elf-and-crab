# Interface

How every menu and the fight screen should look and behave. The source is the user's guide,
[Interface design](guides/interface-design.md) (its pictures are in the user's `EC_UX_Kit.zip`, not here).
A clickable version of every screen: `prototypes/ui/` (its README says how to open it).

The menus move over one step at a time. Shared parts: `src/ui/frame.ts` and `src/ui/frame.css` (everything under `.ec`).

## Where we differ from the guide

- **Spells at rest:** the fight bar shows only the spells that are **ready**, not all six schools (user, 2026-12-27).
- **Health and mana:** a heart and a blue gem take the place of the body and the brain (user, 2026-12-27).
- **Fonts:** Bree Serif has no Cyrillic letters, so Bitter stands in for them; Nunito Sans for reading.
- **Focus ring:** mint alone is hard to see on parchment and beside amber, so it keeps a dark gap.
- **Little familiar's buttons:** as big as today (up to 150 px), not 88–112 px.
- **Bag:** all the places the game has: belt, cape, off-hand, second ring, collar and charm too.
- **Merchant:** his wares, the hero with what they wear, and the bag are all seen at once; what's picked is on the parchment beside them. No Buy / Sell tabs. Where it's narrow his picture goes first; on a phone held upright they follow one another on one page.
- The merchant is the same goblin everywhere, as in his picture (`public/art/merchant.webp`): red waistcoat, goggles, chin in hand. His tent suits each level.
- **Magic:** the wheel on big windows, school tabs with a list where it doesn't fit (under 1100 wide or 640 high).
- **Artifact spells** (keys 5, 6…) stand after the ready spells with an amber key, **potions** (Q, E) at the end of the bar with their number.

## Rules

- One main (amber) button in a frame. Leaving a run asks first, and staying is the main button.
- Esc closes only what's on top: a key being chosen, then Controls, then the question. The focus goes back to what opened it.
- An open frame has the keyboard: nothing of the game opens behind it, and Tab goes round inside it.
- After Resume nothing goes on by itself: no shot, no step.
- At the end of a run no button has the focus, so a player still tapping Space doesn't start the next one unseen.
- While the hero pauses or the line is down, the tablet rests: nothing can be pressed, and no tap is replayed afterwards.
- On the fight screen nothing lies over anything else, also with a boss, a quest and a prompt at once (checked from 390 to 1920 wide). On phones the quest steps aside while a boss is up.
- Low on health with a potion in the bag: the potion's button pulses.
- **Main menu:** the title over the painting with Play, Play Together, Players and How to Play. Play opens the setup: the hero by the fire, name, difficulty, level to start in.
- Players: Rename and Remove are under Manage; removing names the player and what is lost, and keeping them is the main button.
- Back (and Esc) puts the focus on the button that opened the screen.
- Learning a skill or picking a spell takes two steps: choose the card, then Learn.
- Buying shows the price and what's left after it; when it can't be done, the reason ("Need 35 more gold", or a full bag).
- On narrow windows what you picked takes the place of the grid, with Back.
- Touch screens: skills and spells under the map, potions beside the heart, the thumbs' corners kept free.
- On short windows the decoration goes first (the sleeping crab), never the text or the buttons.
