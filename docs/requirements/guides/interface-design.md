# Elf & Crab
## 01 / Start with one playable flow

Build **Play Together → connect a familiar → enter the Woodland → fight → pause → resume** first. This tests both screens, input ownership and the return to combat before you invest in every menu.

The hero makes tactical choices with a mouse and keyboard. A younger player on a phone or tablet should be able to help by recognising a picture, tapping once and seeing the result on both screens. Keep the same ability in the same position throughout a run.

**Scope.** These are proposed interface rules based on the supplied screens and six concepts. Keep existing mechanics, save data, bindings and multiplayer authority. Verify the actual state and input APIs before wiring components. Examples of prices, levels and effects are illustrative. The running game owns these values.

| When deciding | Use this source |
|---|---|
| What can happen now? | Live game state and action validation |
| What key does it use? | The player's current binding map |
| How should it behave and fit? | This guide, starting at 1440 × 900 CSS pixels |
| What should it look like? | The illustrations below. Use the existing icon library. |

**First implementation task.** Mount one HTML interface above the Three.js canvas. Create a shared button, framed panel, confirmation view and focus manager. Wire Pause to real game state, then reuse those parts in the lobby. Keep the scene mounted when menus change. Never use a screenshot as a clickable surface.

## 02 / Visual language

Use the shapes of the elf's equipment and the crab's shell as cues. Cut the corners of large frames, give buttons a short lower edge, and use a ribbon only for the screen title. Reserve character illustrations for decisions, story beats and rewards. In combat, keep the center open.

| Role | Starting value | Rule |
|---|---|---|
| Ink | #2A1D14 | Outlines, dark text on amber and paper |
| Deep teal | #0C2834 | Opaque reading surface |
| Raised teal | #164351 | Slots and grouped controls |
| Ribbon | #086C69 | Titles and co-op entry |
| Amber | #FFBF36 | Primary action, selected edge |
| Slate | #285470 | Secondary actions |
| Cream | #FFF4D6 | Body text on dark panels |
| Parchment | #FFE6B5 | Item details and spell cards |
| Mint | #87F0BE | Improvement, connection and focus |
| Red | #A32E32 | Confirmed destructive actions |

Use a bold, friendly slab serif for titles and short actions. Start with **Bree Serif** and **Nunito Sans** if available. The starter CSS falls back to local system fonts. Set titles at 30–40 px, section headings at 20–24, actions at 18–22, body at 16–18 with 1.4 line height. Reserve 12–14 px for short HUD hints. Keep long descriptions in sentence case without outlines. Support Ukrainian glyphs before shipping localised text.

Use a 4 px spacing unit. Start with 8 px between related controls, 16 px between groups, 24 px panel padding and 32 px between major sections. A desktop primary button is 52 px tall or taller. Use at least 44 × 44 px for standalone controls. Keep compact key legends separate from hit areas. Small HUD indicators that only display state do not need button styling.

**Hierarchy.** One filled amber action per decision. In a group of equal rewards, give the selected card a bright edge and check mark. Keep the other cards quiet. Gold trim can decorate a frame, but a thick glowing border always means selected. A mint outer ring means keyboard focus. Preserve both when they coincide.

## 03 / Main menu and profiles

![Main menu concept](references/main.png)

**Keep the center clear.** Place the title and a 280–340 px wide button column in the space between the parties. Anchor the scenery and foreground characters separately if the art allows. Crop scenery first on narrower screens. The logo should shrink before any action disappears.

- **Play** opens the existing solo setup or continuation flow. Show a saved run only if one exists. Never overwrite a run silently.
- **Play Together** opens the co-op lobby. Keep it visible without scrolling and use the teal treatment.
- **Players** shows portraits, names and progress. Selecting a profile gets a check and an explicit active label. Put Rename and Remove under Manage. Confirm removal with the player's name and the exact progress at risk.
- **How to Play** opens Basics, Hero, Familiar and Controls. Lead with a playable instruction such as “Move with WASD. Hold click to shoot.” Show advanced combinations when requested. Remap keys in this view, with immediate conflict feedback and a reset action.
- Keep sound and settings in the same safe corner. Give both accessible names and a visible state. Return focus to the triggering button on Back.

**Hero and familiar setup.** Show a large character preview, a short role statement and three or four ability summaries. Highlight the chosen character with a named selection. If either player can choose the familiar, show the current owner of that choice. A reconnect should restore the choice.

## 04 / Co-op and the child’s screen

Show **Host** and **Join** as distinct choices. On the host screen show a scannable high-contrast QR code with a clear margin, the short code and one sentence explaining where to scan it. Use a reachable join address. Never show a development host, test shortcut or internal identifier. Accept pasted codes, ignore spaces and preserve input after errors.

| Connection state | Hero screen | Familiar screen |
|---|---|---|
| Waiting | Code and “Waiting for a friend” | Scan or enter code |
| Connected | Familiar portrait and name | Large chosen familiar and Ready |
| Playing | Familiar portrait and concise action feedback | Two abilities and one ultimate |
| Interrupted | “Crab disconnected” and rejoin access | “Reconnecting” with controls temporarily inactive |
| Restored | One brief confirmation | Restore hero, familiar, cooldowns and charge from authoritative state |

**Tablet layout.** In landscape, place the hero's condition and the familiar portrait at the top. Keep the three ability buttons across the lower half in a fixed order. Put Look, Danger, Loot and Hearts in a separate row. In portrait, put two abilities side by side, the ultimate centered below, then the four signals. Use safe-area insets and leave room for thumbs.

- Start with 88–112 px ability targets, 56 px signals, 12 px gaps and the existing 30–38 px ability art. On a small phone reduce ability targets toward 72 px. Enlarge the touch surface independently of the art.
- Teach one action at a time. For Crab, show a threatening wolf approaching, highlight Shell Shield and demonstrate the shell forming around the hero. Let the child retry without penalty.
- A tap depresses the button locally. Show a successful effect on both devices after acceptance. An unavailable skill shows a filling ring or a clear target cue. Never spend twice on double tap or replay a queued tap after reconnect.
- Use a distinct ready pose when the ultimate fills. Avoid continuous pulsing. Keep explanations available to the adult without requiring the child to read or hover.
- If the world pauses, show the resting familiar and disable combat controls on the tablet. If the world stays live, leave the child's abilities active and label the adult's panel “Game continues”.

## 05 / Combat HUD

![Woodland combat concept](references/hud.png)

**Binding correction.** The illustration mislabels the bow and skill slots. The bow uses primary mouse hold. Slots use 1–4 by default, with Space as the slot 1 shortcut. Read remapped values at runtime. Never advertise a passive as a castable skill.

| Anchor | Contents | During combat |
|---|---|---|
| Upper left | Level, XP, one tracked quest | Show next action and distance. Collapse extra text first. |
| Upper right | Minimap and gold | Match quest direction to map orientation. Move gold into Bag if space runs out. |
| Lower left | Red health gem, stamina pips, familiar | Show numeric health. Dim spent pips and show link state. |
| Lower center | Weapon, four skill positions, six schools | Keep slot positions stable as skills unlock. |
| Lower right | Mana gem and shortcuts | Show numeric mana. Group journal, skills, spells and bag. |
| Center | Character, threats and aim | Keep the middle 60% width × 55% height free from persistent panels. |

**Spell entry.** Show the six school symbols at rest. Keep the actual keyboard ordering Z X C V B N for fire, water, air, earth, lightning and light. On first input, expand only the matching combinations above the bar. For C, show Gust, CC Haste and CCCC Sky Drop when available. Highlight the current match, mana cost and cast input. Distinguish a valid prefix from an invalid combination. Use the game's existing cancel and timeout behavior. Right-click or Left Shift casts according to the game's current controls. Suppress the browser context menu only on the active game surface.

**Feedback priority.** Immediate danger wins over a quest update, which wins over loot. Show pickup totals together. Replace repeated announcements rather than stacking them. Keep the current objective in the tracker after the temporary banner disappears. Never cover the aiming point with loot or menu hints.

**Status cues.** Show a circular cooldown wipe and remaining time, a lock for unavailable skills, a passive round frame and a separate charge indicator for ultimates. Keep key labels top left and costs bottom right, outside the illustrated subject. Maintain 26 px skill art, 15–27 px spell art and 32 px skill-window art at the reference scale.

## 06 / Pause, input and feedback

![Pause concept](references/pause.png)

Use a compact centered frame, about 440–520 px wide. Let the current familiar rest on its top edge. Put **Resume** first, followed by Controls and Main Menu. Keep the playful line if it fits. On short screens remove decoration before reducing readable text.

**Input ownership**

1. With the world focused, route gameplay inputs to the existing controller. When a blocking panel opens, clear held movement, pointer capture and attack state. Do not pass the opening key or click into the new view.
2. The top view owns focus. Tab cycles within a blocking view. Arrow keys move through grids. Enter or Space activates a focused button. Escape goes back one level. While typing or rebinding, suppress game shortcuts.
3. Show Controls in the same frame. Preserve the previous selection and scroll position. Back returns to Pause. Escape during key capture cancels capture first.
4. Main Menu opens a separate confirmation state. Explain precisely what progress would be lost. Default to **Keep playing**. Require a new deliberate **Leave run** action. Escape cancels. Never turn the button under the pointer into an immediate destructive action.
5. On resume, restore the previous focus and require fresh input before shooting. Ignore key repeat for toggles. On window blur clear held inputs. Keep local overlay state separate from simulation pause and co-op network state.

| Control state | Visible response |
|---|---|
| Rest | Defined edge and readable verb |
| Hover | Lift 2 px in 100 ms on pointer devices |
| Keyboard focus | Mint outer ring with dark gap, independent of selection |
| Pressed | Lower 2 px and reduce bottom edge immediately |
| Pending | Preserve label and width, block repeat submission |
| Disabled | Muted fill and explicit reason beside the action |
| Accepted | Update the affected object and show a brief confirmation |
| Failed | Keep selection, explain the fix and allow retry |

Keep panel transitions around 150–200 ms. Under reduced motion remove travel, shake and pulsing. Sound can reinforce selection, purchase and failure. Always provide visible feedback with sound off.

## 07 / Inventory and merchant

![Inventory concept](references/inventory.png)

**Use a shared item inspector.** At desktop width start with 32% character, 38% bag and 30% detail, allowing for gaps. Arrange the 16 bag slots as four columns where space allows. Show capacity and currency separately. The concept simplifies equipment. Keep every actual slot, including both rings, familiar collar and charm, and all existing weapon actions.

Choose an item once to inspect. Highlight valid destinations. Show the item's name, type, current comparison and a clear **Equip**, **Use** or **Unequip** action. If two rings fit, let the player choose which to replace. Keep comparison deltas signed and labelled. A drag or double-click may accelerate an action but must have a single-click equivalent. Keep Drop separate and confirm irreversible loss.

![Merchant concept](references/merchant.png)

**Trade.** The merchant replaces the portrait, stock replaces the bag in Buy, and Sell restores owned items. Keep the inspector in place. When changing mode clear any previous purchase confirmation. Show the item, price and resulting balance. For example, buying a 210-gold circlet with 500 leaves 290. If funds are low, say “Need 35 more gold”. A full bag should explain how to make space. Validate stock, capacity and balance on commit. On failure keep the item selected and refresh its availability.

At narrow widths, remove the decorative merchant first. Keep Buy and Sell visible. Let the inspector replace the grid on small screens and return to the same item on Back. Leave the transaction button visible while long descriptions scroll.

## 08 / Skills and magic

**Skills.** Show the four class positions with icon, name, current rank and next benefit. Put the available points beside the title. Select a skill to read its complete progression. Explain why an upgrade is locked, including alternating-rank rules when applicable. If the hero is at maximum level, never promise another point at the next level.

**Spell management.** Use one six-school constellation with three spell nodes per school and a separate details area. Mark prepared spells on the nodes. Avoid displaying a second complete list above the wheel. If the wheel cannot fit with readable targets, switch to school tabs and a three-row list. Keep the same selection through resize.

- During a run, show the spell's effect, combination, cost, duration and current rank. Explain where changes are allowed.
- At the altar, expose only supported actions such as Prepare, Put Away, Bind to Artifact or Upgrade. Let the player preview the affected slot and any replacement before committing.
- Derive counts and limits from the same state snapshot. If capacity is inconsistent, refresh it and disable edits until valid. Never silently remove spells or display conflicting rank information.

![Spell reward concept](references/spells.png)

**Reward choice.** Place the three illustrations, names, short effects, key sequences and mana costs on matching baselines. Keep the action row aligned even when names wrap. Select a card to see duration, restrictions and higher ranks. Give the focused card a clear border. Confirm once with **Learn**. Do not let the click that opened the reward spend it. If a choice is mandatory, remove the decorative close button shown in the concept and preserve the pending choice across reconnection.

## 09 / Quests and results

**Journal.** Lead with the current objective. A quest entry shows its title, next action, location, rewards and Track or Untrack. The HUD follows the tracked ID. Show undiscovered quests as a count and one hint. After completion move the entry to Completed and clear its obsolete marker.

**Level end.** Show a short familiar highlight before opening the next merchant or altar. Use a genuine accomplishment such as “You protected the elf twice!” Skip zero rows. If nothing was recorded, show the pair arriving at camp together. Never invent a contribution.

**Victory** gets a celebratory scene, time, score and a real record if earned. **Defeat** gets a supportive familiar and the actual restart options. Keep Play Again or Try Again primary. Put Main Menu second. Prevent the last combat click from activating either action. Keep detailed statistics optional.

## 10 / Responsive layout and implementation

| Test viewport | Expected adaptation |
|---|---|
| 1440 × 900 and 1920 × 1080 | Full layout with capped panel width. Extra space reveals scenery. |
| 1280 × 720 | Shorter header and less decorative art. Footer actions remain visible. |
| 1024 × 768 | Collapse character art or use tabs. Switch the wheel to a list if needed. |
| 844 × 390 and 390 × 844 | Familiar landscape and portrait layouts. Respect device cutouts. |
| 320 × 568 | Small familiar fallback. Reduce gaps and decorations first. Keep essential controls reachable. |

Use CSS pixels for the overlay independently of canvas resolution. Respect safe areas and dynamic viewport height. Start with a 1120 px maximum panel width and 16–32 px outer margins. Use a three-row panel with a fixed header, scrollable body and fixed action row. Test longest names and 30% longer translated strings. Do not rely on shrinking the entire interface.

**Suggested structure.** A HUD layer displays live values. A screen host displays the current menu and its back history. A top confirmation state temporarily replaces the current body. A feedback layer reports accepted actions without taking focus. Reuse item inspection, price, keycap, slot, cooldown, status and primary-action components. Keep display state such as highlighted item separate from authoritative state such as equipped item.

**Integration limits.** Use existing assets and case-sensitive IDs. Keep the original shortcuts I, T, R, J and M available for Bag, Skills, Spells, Quests and Map where active. Do not attach full-screen pointer listeners to decorative art. Update changed counters on events and animate cooldowns separately. Avoid rebuilding the whole interface on each Three.js frame.

## 11 / Build order and release checks

| Pass | Deliverable | Test before moving on |
|---|---|---|
| 1 | Panel, buttons, Pause and Controls | Hold attack, pause, change a binding, return and resume. No stray shot or stuck movement. |
| 2 | Lobby and familiar controls | Pair a real phone. Disconnect mid-cooldown. Rejoin without losing or repeating a cast. |
| 3 | HUD and spell entry | Use remapped skills and cast C, CC and CCCC. Check a passive, low mana and an invalid sequence. |
| 4 | Bag and trade | Test both rings, full bag, insufficient gold and rapid double purchase. Verify the balance changes once. |
| 5 | Skills, altar and rewards | Test maximum rank, a full loadout, an artifact replacement and a required reward at 720 px height. |
| 6 | Journal and results | Finish a tracked quest. Test defeat, victory and zero familiar actions. Never show two blocking views together. |

**Family playtest.** Mute audio. Without reading labels aloud, ask the younger player to protect the hero, signal danger and show when the ultimate is ready. Observe the first tap and any hesitation. If two actions are confused, change their placement or feedback before adding more text. Ask the adult to find the next objective and compare two items while the familiar stays connected.

**Ready to ship when** keyboard-only navigation works, visible focus survives Back, all important states remain understandable in grayscale, no required action clips at the test widths, the game respects reduced motion, and real co-op play survives interruption. These are acceptance tests to run during development.
