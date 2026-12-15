# In-game HUD, Dota style

Player feedback: the page does not fit the window, so abilities and cooldowns are off screen.
Wanted: the interface inside the game view, like Dota: a preview of the character with their
damage, ability icons beside it, details in a tooltip on hover.

## 1. Fill the window
- The game view fills the whole browser window. The page never scrolls, at any size from 1024x600 up, and works when resized or fullscreen.
- Remove the header, footer and the panel under the canvas. Everything lives on top of the game view.
- The camera keeps the whole arena and its doorways visible ABOVE the bottom bar and clear of the top corners; the bar must never hide actors, telegraphs or exits. Mouse aim stays exact after resizing.

## 2. Bottom bar (centred, compact, about 18% of height at most)
Left to right:
1. **Character preview:** a live 3D portrait of your hero with idle animation and hurt reaction, class name below.
2. **Stats:** basic attack damage (current value including buffs) with its damage type colour, attack speed, range, armor, magic resist, move speed. Each has a tooltip explaining it.
3. **Health bar** with numbers and shield, spanning above the ability row.
4. **Ability row:** square icons for Q, E, R, F, then movement (Space) and flask (H, with charges). Only the icon, its key and level pips.
   - Cooldown: dark clockwise sweep over the icon, seconds in the middle, a brief flash when ready.
   - Border colour shows damage type; a corner gem shows rarity. Empty slots are clearly empty.
   - Pressing a key that is not ready gives a small shake and sound.
5. **Relics and active effects:** small icons with duration sweep.

## 3. Icons and tooltips
- Every ability, relic, status and movement ability has its own distinct drawn icon (SVG or canvas made in code), not a text character. The same icon is used on cards, satchel and HUD.
- Hover (or keyboard focus) shows a tooltip after about 0.1 s, above the icon and always inside the window: name, key, rarity, level, damage type, damage and healing numbers at the current level, cooldown, description, and what the next level adds.
- Numbers must come from the same data the ability uses, so they cannot drift.
- Hovering or clicking the HUD never attacks or casts.

## 4. Corners
- Top left: region and screen name, echoes, moon shards.
- Top right: small buttons for map, audio and help. The controls list moves into the help popover and the pause menu.
- Prompts ("C: rest") and notices sit just above the bar.
- Boss health bar at top centre.

## 5. Menus
Title, class select, loot cards, rest, travel, map, pause and death fit the window without page scroll; a long list scrolls inside its own panel.

## Done when
`npm test` passes, with tests for cooldown sweep state, tooltip content for every ability at every level, and that no icon is missing. Layout must be built so it holds at 1024x600, 1280x720, 1440x900 and 1920x1080 (explain how you ensured it).
