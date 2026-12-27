# New interface: prototype

The look and rules of `EC_UX.md`, on the game's own icons, items, skills and spells. It is separate from the game: nothing in `src/` uses it,
and nothing you do in it is saved. Its fight is a still picture with a wolf that bites every few seconds.

With `npm run dev` running:

- http://localhost:5173/prototypes/ui/ : the hero's screens (the strip on top jumps between them)
- http://localhost:5173/prototypes/ui/?view=both : hero and familiar side by side, connected. The code is MOSS
- http://localhost:5173/prototypes/ui/?view=tablet : the familiar alone. Add `&bare` to hide the strip

The two screens talk only inside one browser, so a real tablet can show its screen but not join.

`data.ts`: the run it shows · `hero.ts`, `tablet.ts`: the screens · `kit.ts`: shared parts · `ui.css`: the style ·
`art/`: cut from the concept pictures, and photos of the game.
