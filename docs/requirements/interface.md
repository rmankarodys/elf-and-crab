# Interface

How every menu and the fight screen should look and behave. The source is the user's guide,
[Interface design](guides/interface-design.md) (its pictures are in the user's `EC_UX_Kit.zip`, not here).
A clickable version of every screen: `prototypes/ui/` (its README says how to open it).

The menus move over one step at a time. Shared parts: `src/ui/frame.ts` and `src/ui/frame.css` (everything under `.ec`);
what comes up over the game (messages, level card, big map, rune seal…) is in `src/ui/over.css`.

## Where we differ from the guide

- **Spells at rest:** the fight bar shows only the spells that are **ready**, not all six schools (user, 2026-12-27).
- **Health and mana:** a heart and a blue gem take the place of the body and the brain (user, 2026-12-27).
- **Fonts:** Bree Serif has no Cyrillic letters, so Bitter stands in for them; Nunito Sans for reading.
- **Focus ring:** mint alone is hard to see on parchment and beside amber, so it keeps a dark gap.
- **Little familiar's buttons:** as big as today (up to 150 px), not 88–112 px.
- **Bag:** all the places the game has: belt, cape, off-hand, second ring, collar and charm too.
- **Trade:** three parts side by side. Left: the merchant, his shelves (All, Books, Potions, Weapons, Gear) and at least 10 wares. Middle: what's picked against what's worn, stat by stat, with Buy & Equip and Buy Only. Right: the hero with what they wear, the gold, the bag.
- Buyback shows what was sold to him in this level (the last 12), for what he paid.
- **Monsters' parts** (user, 2026-12-28): only for selling, ten to a square like potions, in a *Parts* half of the bag so they never crowd out gear. With nothing picked, the merchant's parchment offers to buy them all.
- Potions: 10 of a kind to a square, for everyone. The merchant has 10 of each; the price is for one (ten for the price of one could be sold back at a profit).
- Books and scrolls at the merchant's teach only new spells; only the hero can buy them.
- On a phone held upright the parts follow one another, and what's picked covers them.
- The merchant is the same goblin everywhere, as in his picture (`public/art/merchant.webp`): red waistcoat, goggles, earrings, sly eyes, chin in hand. His tent suits each level.
- **Magic:** the wheel on big windows, school tabs with a list where it doesn't fit (under 1100 wide or 640 high).
- **Above the wheel:** how many spells can be ready (with a place for each) and where to change them, and the hero's specialities: only their spells can be raised above level 1. The wheel, the list and a book's cards mark them with ★ (user, 2026-12-27).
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
- **Main menu:** the title over the painting with Play, Play Together, Players, How to Play and Settings, and the version in the corner (What's New). With a save there is, Continue comes first (the last three saves) and Play is called New Game. Play opens the setup: the hero by the fire, name, difficulty, level to start in.
- Players: Rename and Remove are under Manage; removing names the player and what is lost, and keeping them is the main button.
- **Settings** holds every setting (user, 2026-12-27): for now music and sound, each with a switch and a volume, camera shake (hero's screen only: the tablet's camera never shakes) and full screen (user, 2026-12-28; hero's screen, with a button on the title too: the tablet's is in its top bar). Opened from the title, the pause card, or the gear on the tablet; the tablet has its own.
- **Big map:** its frame is a window: the game shows through, and goes on. It stays clear of the small map and the bar on big windows.
- Big messages stay 3 to 6 seconds by their length, the card before a level 6 (user, 2026-12-29).
- Back (and Esc) puts the focus on the button that opened the screen.
- Learning a skill or picking a spell takes two steps: choose the card, then Learn.
- Buying shows the price and what's left after it; when it can't be done, the reason ("Need 35 more gold", or a full bag).
- On narrow windows what you picked takes the place of the grid, with Back.
- Touch screens: skills and spells under the map, potions beside the heart, the thumbs' corners kept free.
- On short windows the decoration goes first (the sleeping crab), never the text or the buttons.
