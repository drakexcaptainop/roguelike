# Move the game's rendering to three.js

The player asked for three.js. This replaces the earlier "no dependencies, Canvas 2D" rule for the game world only.

## Rules
- Rendering changes; the game does not. The simulation stays 2D, deterministic and in `src/engine/`. Game x,y map to the 3D ground plane (x,z); height is visual only.
- No build step, no CDN. Add three.js as a pinned dependency and serve the needed module files from the project (copy into `vendor/` with its license, plus an import map in `index.html`). `npm start` must keep working offline after install.
- HUD, cards, menus, map and audio stay HTML/CSS/WebAudio.
- All models, textures and effects are made in code. No downloaded assets.

## Look
- Camera: fixed, tilted top-down (about 50 to 60 degrees from the ground), the whole screen's arena always visible, nothing important hidden behind tall props (lower or fade occluders in front of actors).
- Stylized low-poly with soft shading, real shadows, fog, coloured lights per region, and a little bloom on magic only if it stays fast.
- Each region keeps a distinct identity: Lanternrest (warm dusk village, lantern light), Meadows (bright, giant mushrooms, old-world junk), Whisperwood (huge trunks, canopy light shafts, fireflies), Rootways (underground, giant roots, glowing water and fungus, darkness at the edges).
- Terrain reads instantly in 3D: walls and trunks are tall, water sits below ground, tall grass sways and hides, gaps are visibly deep, doorways and locked exits are obvious.
- Actors: each class, enemy, boss and NPC has its own model with a clear silhouette and animated idle, move, windup, strike, recover, hurt and death. State cues (alert, guard, parry, stagger, enraged, hidden, submerged) stay readable.
- Telegraphs, zones, projectiles and pickups lie flat or float so their real hit area matches what is drawn. Gameplay readability wins over decoration.

## Controls and interface
- Mouse aim uses a ray onto the ground plane, so aim and attacks match the cursor exactly at any window size.
- Health bars, floating words and prompts stay crisp (HTML overlay or sprites) and follow actors.

## Performance and safety
- Aim for 60 fps on a laptop: share geometries and materials, instance grass and scatter, cap lights, particles and shadow casters, cap pixel ratio at 2.
- Dispose geometry, materials and textures when leaving a screen; a test or counter must show they do not grow across many screen changes.
- If WebGL is unavailable or the context is lost, show a clear message instead of a blank page.
- Remove the old Canvas 2D world renderer and art once nothing uses it. Icons or portraits used by the interface may stay.

## Done when
`npm test` passes; the game logic tests are unchanged in meaning; scene building for every screen, actor and effect runs headlessly without errors; every module reachable from `index.html` resolves.
