# Hollow Cairn

Hollow Cairn is a browser action roguelike with a connected world of single-screen rooms. It uses ES modules, Canvas 2D and synthesized Web Audio.

Run `npm start` and open [localhost:5173](http://localhost:5173). Run `npm test` for the headless test suite. The game runs without a build or installed packages (Node 20 or newer; three.js is vendored). Coding agents: see AGENTS.md.

Start at the Old Cairn and explore Lanternrest and Marmalade Meadows. Walk through the marked openings. Combat screens allow retreat, while ambushes and Mother Gumroot seal their exits until the fight is won.

Beyond Picnic Hollow lies the Drowned Lagoon, with the Sunken Archive under it. Their bosses give a moon shard and a new movement: Tide Dive crosses marked deep water and Blink passes iron grates. Press C at the edge of a lock to cross it with a movement you have learned, even if another is equipped. Grapple and Shadow Swap are rewards from people you meet.

East of Thorn Gate lies Gallowmere, a night city of mourners, with the Bone Cellars burning under it. Its Bell Warden opens a bell-tower lift whose chain is still cut above, and the Last Kiln gives a moon shard, the Kiln Brand (the best weapon infusion) and a black ember that Fennick would forge at a terrible price. Sister Ilse asks for moonwax three times in Chapel Square: feeding her candle keeps her herself and makes Gallowmere a little harder, and letting it go out turns her against you. Two old lands gain caches that wait for a movement found later: Grapple in the Sleeping Screen and Root Leap in Shield Walk. After three crossings Oss may carry you on to Gallowmere's gate for the usual fare while his ferry still runs.

Bosses read you: drinking the flask in front of them, repeating one ability (or basic attacks from one spot) and keeping your distance each get an answer after a short delay. After a big move a boss is stuck for a moment and takes 25% more damage. Mother Gumroot, the Root Surveyor, Vane and the Unbound Catalog also change their floor on each new phase: jam and roots, survey lines and pits, rising water and a floor that gives way under the dial’s hands, moving shelves and spreading ink. None of it needs a new movement ability. Vane still calls a Marsh Diver and the Catalog still hides behind its Folio Anchors, and each remembers something if you have read about it.

| Control | Action |
| --- | --- |
| WASD or arrows | Move |
| Mouse and primary button | Aim and attack |
| Q / E / R / F | Cast equipped abilities |
| Space | Movement: your class dash, or the ability equipped at a Waycairn |
| C | Interact with Waycairns and other landmarks |
| H | Drink a flask charge |
| M | Open the map |
| Esc | Pause or close a menu |

Rest at Waycairns to heal, refill flasks, change your loadout, and start a new encounter cycle. Travel between lit Waycairns from the map. Defeated enemies leave echoes. If you fall, return to the place you died to recover them before dying again. **Continue** loads the journey at its last Waycairn.

[Architecture](docs/ARCHITECTURE.md) · [Lands and enemies design](docs/design/v2-lands-and-enemies.md) · [Enemy overhaul](docs/design/world/17-enemy-overhaul.md)

## Test room

With the server running, open http://localhost:5173/dev.html. See `src/dev/README.md`.
