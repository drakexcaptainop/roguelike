# Stage 6a: Drowned Lagoon and Sunken Archive

First pair of remaining regions (02-world.md). Adds 18 screens, their people, enemies, rewards and
locks. Read 01-story, 02-world, 03-npcs-quests, 05-stage1-spec, 11-stage2-npcs and 13/14.

Two workers run at the same time in this folder. **Edit only the files your part owns.** Section 8 is
how the parts meet. If it is not enough, ask the coordinator instead of editing the other part's
files. The project is not a git repository; do not init one.

## 1. Drowned Lagoon (surface, danger 2)
The memory it soaked up is loss: the city sank under it. Turquoise water, plank bridges, roofs and
statue heads breaking the surface. Grid north is y-1. Types as in stage 1: C combat, A ambush,
Q quiet, T treasure, N NPC, B boss, (W) Waycairn.

| id | name | x,y | type | exits and notes |
| -- | ---- | --- | ---- | --------------- |
| L1 | Reed Gate (W) | 4,2 | Q | N M7, S L2, W L3. M7's sealed south exit now opens here |
| L2 | Plank Market | 4,3 | C | N L1, E L4, S L5, W L6 |
| L3 | Ferry Landing | 3,2 | N | E L1, S L6. Oss |
| L4 | Statue Shallows | 5,3 | C | W L2, S L7 |
| L5 | Double Ferry | 4,4 | A | N L2, E L7, W L8 |
| L6 | Bell Roofs | 3,3 | C | N L3, E L2, W L10 (deep water, Tide Dive), down D1 |
| L7 | Idol Inlet (W) | 5,4 | C | N L4, W L5, S L9 |
| L8 | Stilt Houses | 3,4 | C | E L5, down D8 (opens from below) |
| L9 | The Drowned Dial | 5,5 | B | N L7. Vane |
| L10 | Undertow Grotto | 2,3 | T | E L6 (Tide Dive). Rich cache |

## 2. Sunken Archive (under, danger 3)
What people tried to bury, filed away. Endless wet shelves, card cabinets, iron grates, green lamps.

| id | name | x,y | type | exits and notes |
| -- | ---- | --- | ---- | --------------- |
| D1 | Reading Stair (W) | 3,3 | Q | up L6, E D2 |
| D2 | Card Hall | 4,3 | C | W D1, S D3, E D4 |
| D3 | Flooded Stacks | 4,4 | C | N D2, E D5, W D8. Water terrain |
| D4 | Index Gallery | 5,3 | A | W D2, S D5, E D6 (iron grate, Blink) |
| D5 | Quiet Desk (W) | 5,4 | Q | N D4, W D3, S D7. The passenger ledger (Oss clue) |
| D6 | Sealed Wing | 6,3 | T | W D4 (Blink). Rich cache |
| D7 | Catalog Rotunda | 5,5 | B | N D5. The Unbound Catalog |
| D8 | Return Chute | 3,4 | C | E D3, up L8 (lever gate, shortcut) |

Every screen gets its own hand-made layout (reuse the authored lagoon rooms where they fit), two or
three enemy groups, and reachable doorways.

## 3. Enemies and rewards
- Lagoon pool: marsh-diver, gumroot, bog-witch, rust-tinker and new **tide-mourner** (a drowned
  figure that drags you toward it with a telegraphed line, then strikes).
- Archive pool: rust-tinker, candle-acolyte, bog-witch and new **page-moth** (fast, flying, fragile,
  swoops in pairs) and **binder** (slow, armoured, roots you with a telegraphed seal).
- Danger 3 needs sensible HP and damage scaling and at most one elite per screen. A character
  arriving after the first two bosses should find it harder but fair.
- Vane: moon shard and **Tide Dive**. The Unbound Catalog: moon shard and **Blink**. A relic and a
  large echo sum each. Both can be fought now with their existing move sets; their reworks are a
  later task, so keep them working but do not redesign them.

## 4. Movement as keys
- Tide Dive and Blink are now earnable, saved, and equipped at a Waycairn like Root Leap. As with
  Root Leap, pressing C at a lock crosses it with a learned movement even when not equipped.
- Old lands get a reason to return: one deep-water cache in M7 and one in W1 (Tide Dive), one
  grated cache in M3 and one in R5 (Blink). Seen from the start, opened later. They must not block
  any existing path.
- **Grapple** becomes Mara's reward for keeping all of her meetings including the two below, with a
  few anchor posts in the two new regions leading to small extras. **Shadow Swap** is a reward
  from Oss. Neither is required to reach anything on the main path.

## 5. People
- **Oss, the Ferryman** (L3). Never looks up. Carries you between L3 and L7 for the price of one
  ability you choose (never your last one). He wants to remember who he waits for; the clue is the
  passenger ledger in D5. Outcomes: tell him the truth and he leaves with his passenger (the ferry
  stops; you choose a legendary relic or Shadow Swap); or keep it from him (the ferry stays and gets
  cheaper once, and he gives Shadow Swap after your third crossing). A visible warning comes before
  anything is lost. Record ending flags for later stages.
- **Mara** gets two more meetings (one in L4, one in D3), following her existing rules. Saves made
  before this stage keep her current progress or loss.
- **Moth Widow** may appear in the Archive if not yet turned or gone; **Bram and Bramble** wander
  the new regions; random encounters roll there.
- **Fennick** reacts to the new shards. With three shards he says the way to the Cathedral will open
  (the Cathedral itself is not built yet; say nothing that promises it is reachable now).
- Journal notes for the new story beats; a few lore objects to examine.

## 6. Test room
Add the new boss rooms and at least two new layouts as arenas; the new enemies are spawnable.

## 7. Part A: world, rules and tests
Owns: `src/engine/`, `src/heroes/`, `src/encounters/` **except `src/encounters/boss/`** (leave that
folder alone unless a new room cannot work without a one-line change, and report it),
`src/world/*.js` (not `src/world/scene/`), `src/dev/{sandbox,arenas,workshop,fixtures,main}.js`,
`src/dev/README.md`, `README.md`, `tests/`.

Done when `npm test` passes with 0 failures, with tests for: every exit has a matching return; every
screen reachable from the start with the right movements and the main path to both bosses needing
none of them; doorways connected in every layout; each lock; save round trip including an old save;
every Oss and Mara outcome; a headless run to both new bosses for every class without exceptions.

## 8. Contract between the parts
- Region ids `drowned-lagoon` (exists) and `sunken-archive` (new, add to `src/world/biomes.js`;
  layer `under`). Screen ids as above.
- Terrain uses the existing `kind` values. New `prop` names that Part B must draw: `boat`,
  `stilt-house`, `sunk-roof`, `statue-head`, `shelf`, `card-cabinet`, `reading-desk`, `lamp`.
  Existing props (`pool`, `shallows`, `ledge`, `idol`, ...) keep their meaning. Locks use `needs:
  'tide-dive'`, `kind: 'grate'` and `room.anchors` exactly as in stage 4.
- New enemy ids `tide-mourner`, `page-moth`, `binder`. Story feature / NPC ids `oss` (model `oss`)
  and `passenger-ledger` (model `ledger`); any further lore objects reuse the existing models
  `tablet`, `plate`, `tags`, `terminal`.
- Anything new the UI must show (ferry offer, choosing an ability to pay, reward choice) goes
  through the existing dialogue and loot mechanisms where possible. If a new mode or a new payload
  is needed, message the coordinator with its shape.
- Arena features (stage 5) may gain the looks `flood`, `shelf-wall` and `ink` in the later boss
  rework; Part B should draw them.

## 9. Part B: what the player sees and hears
Owns: `src/world/scene/`, `src/presentation/`, `src/cards/`, `src/art/`, `src/audio/`,
`src/app.js`, `src/dev/panel.js`, `src/dev/dev.css`, `dev.html`, `index.html`.

- three.js scenery for both regions, clearly different from every existing one: the Lagoon bright
  water with depth, bridges, roofs and statue heads; the Archive dark, tall shelves at the edges,
  green lamp light, reflections on wet floor. Play stays readable: shelves and walls never hide the
  player or a telegraph.
- Models for the props, the three enemies, Oss, the ledger, the two boss poses (Vane, Catalog) and
  the arena looks. Portrait for Oss.
- Map: the two regions on the right tabs with lock types; region names on entry; a new Archive
  music score and ambience; the Lagoon's existing score wired up.
- Nobody will look at a browser for you; the user does the visual test. Verify with `node --check`
  and fake-scene/fake-DOM smoke runs that build every new screen once Part A's data exists (and with
  stubbed data before that). No resource leaks between screens.

## 10. Report
End with: files changed, what was verified and how, what was not verified, any deviation.
