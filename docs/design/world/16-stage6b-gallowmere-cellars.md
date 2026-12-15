# Stage 6b: Gallowmere and the Bone Cellars

Second pair of remaining regions (02-world.md). Adds 20 screens, their people, enemies, rewards and
locks. Read 01-story, 02-world, 03-npcs-quests, 05-stage1-spec, 11-stage2-npcs, 13, 14 and 15. Copy
how stage 6a (`src/world/lagoon-archive.js` and what it touches) did every step.

Two workers run at the same time in this folder. **Edit only the files your part owns.** Section 8 is
how the parts meet. If it is not enough, ask the coordinator instead of editing the other part's
files. The project is not a git repository; do not init one.

## 1. Gallowmere (surface, danger 3)
The memory it soaked up is grief: mourners who would not stop became beasts. A gothic city at night.
Wet cobblestone, gas lamps, iron fences, coffins, leaning tombstones, low fog, ravens, a blood-red
moon on the puddles. Entered from the sealed east exit of Whisperwood (the screen next to Fallen
Giant, `world.js`), which now opens to G1. Grid is a new block east of Whisperwood; pick x,y that do
not collide with any existing screen. Types as in stage 6a.

| id | name | type | exits and notes |
| -- | ---- | ---- | --------------- |
| G1 | Mourners' Gate (W) | Q | W Whisperwood, E G2, S G4 |
| G2 | Lamplit Avenue | C | W G1, E G3, S G5 |
| G3 | Chapel Square | N | W G2, S G6. Sister Ilse's window |
| G4 | Coffin Row | C | N G1, E G5, S G7 |
| G5 | Tolling Crossroads | A | N G2, W G4, E G6, S G8 |
| G6 | Raven Rooftops | C | N G3, W G5, E G9 (broken span, Grapple) |
| G7 | Iron Fence Maze | C | N G4, E G8, down K1 |
| G8 | Hearse Yard (W) | C | N G5, W G7, E G10, S G11 |
| G9 | Widow's Belfry Stair | T | W G6 (Grapple). Rich cache |
| G10 | Fog Market | A | W G8, N G12 (gap, Root Leap) |
| G11 | Bell Warden's Court | B | N G8. The Bell Warden |
| G12 | Quiet Mausoleum | T | S G10 (Root Leap). Rich cache, lore |

After the Bell Warden dies the **bell tower lift** in G11 is unlocked and works as a lock id
`bell-lift` that Stage 6c will use to climb to Stormspire; nothing above exists yet, so the lift
only shows "The lift hums but the chain is cut above" (say nothing that promises the Stormspire is
reachable now).

## 2. Bone Cellars (under, danger 4)
What people tried to bury, burned. Ossuary vaults, kiln mouths, ash drifts, bone arches, ember glow,
heat shimmer. The hardest land so far.

| id | name | type | exits and notes |
| -- | ---- | ---- | --------------- |
| K1 | Cellar Stair (W) | Q | up G7, E K2 |
| K2 | Ossuary Hall | C | W K1, S K3, E K4 |
| K3 | Ash Drifts | C | N K2, E K5, W K8 |
| K4 | Skull Gallery | A | W K2, S K5, E K6 (iron grate, Blink) |
| K5 | Cold Hearth (W) | Q | N K4, W K3, S K7. Lore: why the kiln was lit |
| K6 | Bone Vault | T | W K4 (Blink). Rich cache |
| K7 | The Last Kiln | B | N K5. The Last Kiln |
| K8 | Cinder Chute | C | E K3, up G11 (lever gate, shortcut back to Bell Warden's Court) |

Every screen gets its own hand-made layout, two or three enemy groups and reachable doorways. Arena
`hazard` terrain (kiln vents that blast on a timer, telegraphed) is welcome in the Cellars.

## 3. Enemies and rewards
- Gallowmere pool: grave-hound, lantern-duelist, candle-acolyte, bog-witch plus new **weeper**
  (hovering mourner; its wail is a telegraphed ring that pushes you outward and slows you) and
  **hearse-bearer** (slow, armoured, carries a coffin it slams in a cone, then opens it to release
  two small hounds).
- Cellars pool: grave-hound, binder, candle-acolyte plus new **ash-crawler** (fast, low, leaves
  burning ash trails that hurt for a few seconds) and **kiln-thrall** (medium, burning aura that
  ticks nearby players; a telegraphed throw of a hot brick). The Cellars may also hold elite
  versions. At most one elite per screen. Danger 4 means the numbers go clearly up and a careless
  fight can kill a well-equipped character.
- **Bell Warden** (a huge tolling figure in a cage of bells): moon shard is NOT its reward (it has
  none); it opens the lift. A relic, a large echo sum. **The Last Kiln**: moon shard and a large echo
  sum, a relic, plus the **kiln-brand**, the best weapon infusion (stronger than every existing
  one; fits the existing infusion and forge flow). Both can be fought now with simple generic move
  sets; their real move sets are a later task, so keep them working but do not redesign them.
  Sandbox must be able to start both fights.
- The Last Kiln drops one **black ember** as a quest item (see Fennick).

## 4. Movement as keys
- Root Leap, Blink, Grapple and Tide Dive each have at least one use here. Gale Glide is not
  earnable yet; do not add locks that need it.
- Old lands get one more reason to return: a Grapple cache in M5 and a Root Leap cache in W7 (pick
  existing screens that have room), seen from the start, opened later, never blocking a path.
- The main path to both bosses needs none of the movements.
- Grapple posts now exist in G6 and K4 for the optional caches above.

## 5. People
- **Sister Ilse of the Last Candle** (G3). Per 03-npcs-quests: asks for moonwax three times (a
  consumable the player can find; each time she is a little more wrong; visible warning before the
  point of no return). Choice: keep feeding the candle (she stays herself, others suffer: the
  Gallowmere enemies get a small buff) or let it go out (she turns into a fightable elite, no
  buff). Reward: better healing flask, or her candle weapon. Record flags for the Release ending.
- **Fennick** now takes the black ember from the Last Kiln: give it and he forges something that
  consumes him (unique weapon, no more smith) or he refuses and you keep it for the ending; either
  way record flags. Without the ember he still offers his current service.
- **Pim and Mara** gain one line each reacting to the new places; Bram and Bramble wander the new
  regions; random encounters roll there.
- **Oss** can carry you to Gallowmere's G1 from the Lagoon if his ferry stands; he gives that
  shortcut as an extra reward (`ferry-to-gallowmere`), only when the ferry is still running.
- **Bell Warden hesitates at Ilse's candle**: if the player fed the candle, the Bell Warden starts
  its fight with one of its first attacks skipped; the Last Kiln burns weaker if the black ember was
  given away. Boss specifics belong to the boss worker; Part A only exposes the flags.
- Journal notes for new story beats; three or four lore objects (reuse models `tablet`, `plate`,
  `tags`, `terminal`, or draw new ones through Part B).

## 6. Test room
Add the two boss rooms and at least two new layouts as arenas; the five new enemies are spawnable.

## 7. Part A: world, rules and tests
Owns: `src/engine/`, `src/heroes/`, `src/encounters/` **except `src/encounters/boss/`**,
`src/world/*.js` (not `src/world/scene/`), `src/dev/{sandbox,arenas,workshop,fixtures,main}.js`,
`src/dev/README.md`, `README.md`, `tests/`. New world file: `src/world/gallowmere-cellars.js`.

Done when `npm test` passes with 0 failures, with tests for: every exit has a matching return; every
screen reachable from the start with the right movements and the main path to both bosses needing
none; doorways connected in every layout; each lock; save round trip including an old save; every
Ilse and Fennick outcome; Oss's new shortcut; a headless run to both new bosses for every class
without exceptions. Existing tests that count screens or content may change only for that reason.

## 8. Contract between the parts
- Region ids `gallowmere` (exists, biomes.js) and `bone-cellars` (new, layer `under`). Screen ids as
  above.
- New enemy ids `weeper`, `hearse-bearer`, `ash-crawler`, `kiln-thrall`. New boss ids `bell-warden`
  and `last-kiln`, arena names `bell-court` and `last-kiln-hall`.
- New `prop` names Part B must draw: `coffin`, `gravestone`, `gas-lamp`, `iron-fence`, `bell`,
  `crypt-door`, `bone-arch`, `kiln-mouth`, `ash-heap`, `ossuary-shelf`, `vent`. Existing props keep
  their meaning. Locks reuse `needs:` values and `room.anchors` as in stage 4. A new lock id
  `bell-lift` is a story gate, not a movement.
- New story features / NPC ids: `ilse` (model `ilse`), `candle-window`, `black-ember` (item icon),
  `moonwax` (item icon), `kiln-brand` (infusion icon). Part A may add more lore objects reusing the
  existing models. Anything new the UI must show goes through existing dialogue and loot mechanisms;
  if a new mode or payload is needed, message the coordinator with its shape.
- Arena features may gain the looks `kiln-vent` and `bell-ring`; Part B draws them (a separate
  boss worker later hooks them to attacks).

## 9. Part B: what the player sees and hears
Owns: `src/world/scene/`, `src/presentation/`, `src/cards/`, `src/art/`, `src/audio/`,
`src/app.js`, `src/dev/panel.js`, `src/dev/dev.css`, `dev.html`, `index.html`.

- three.js scenery for both regions, clearly different from every existing one: Gallowmere a gothic
  city at night, red-moon light, fog, ravens, gas lamps with warm pools of light; the Cellars a
  low-ceiling bone and brick underworld lit by embers, with heat shimmer. Play stays readable:
  buildings and walls never hide the player or a telegraph; embers and fog never hide a warning.
- Models for the props, the four enemies, Ilse, the candle window, the two boss poses (Bell Warden,
  Last Kiln), the arena looks and item icons. Portrait for Ilse.
- Map: the two regions on the right tabs with lock types; region names on entry; two new music
  scores (Gallowmere: slow bell and choir; Cellars: low drone and crackle) and ambience; the old
  Gallowmere score if one exists is rewired.
- Nobody will look at a browser for you; the user does the visual test. Verify with `node --check`
  and fake-scene/fake-DOM smoke runs that build every new screen once Part A's data exists (and
  with stubbed data before that). No resource leaks between screens.

## 10. Report
End with: files changed, what was verified and how, what was not verified, any deviation.
