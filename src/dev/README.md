# Test room

Run `npm start`, then open http://localhost:5173/dev.html. Nothing here saves over your real journey.

Keys: the normal game keys, plus **T** (spawn your last pick at the cursor) and **G** (same fight again).

## Adding content

Add an entry to the matching list in `workshop.js` and refresh. It shows up in the panel with a ★.
Every list has a working example to copy.

| List | Minimum it needs |
| --- | --- |
| `weapons` | id, name, kind, shape, type, damage, range, cooldown, stride, color (+ speed if ranged) |
| `infusions` | id, name, color, `onWeaponHit` |
| `abilities` | one `rankedAbility(...)` call |
| `classes` | copy one, change id, name, stats, `starting`, `weapon`, hooks |
| `movement` | id, name, description, distance, duration, cooldown, color (+ optional `crosses`) |
| `behaviors` | id and `update({ game, enemy, player, dt })` |
| `enemies` | stats plus `behavior` (yours, or an existing one such as `gumroot`) |
| `bosses` | `bossEncounter(id, phases, options)` plus stats |

Bosses: the Test Warden shows the pieces. `move(title, run, { opening, approach, fallback })` names a move,
`combo(...beats)` chains telegraphed beats, `options.reading` answers healing, spamming and keeping range,
`options.arena(phase)` lists that phase's floor features, and `options.onPhase` / `options.tick` hold a
boss's own story. `sandbox.setBossPhase(n)` jumps live bosses to phase `n` (0 is the first).

`look: '<existing id>'` borrows that art (model for creatures and classes, icon for weapons and abilities).
New shapes of art still need drawing code in `src/world/scene/`.

Arenas are in `arenas.js`, including the Vane and Unbound Catalog rooms, the Bell Warden's court (`bell-court`), the Last Kiln's hall (`last-kiln-hall`) and some Lagoon, Archive, Gallowmere and Bone Cellars layouts. Spawn `weeper`, `hearse-bearer`, `ash-crawler` and `kiln-thrall` in any of them; the kiln vents in Ash Drifts blast on a warned timer. **Movement course** has one station for each kind of lock; pick the ability in
the Movement menu. A workshop movement has no sound, model or icon of its own.

## Moving something into the real game

Cut the entry out of `workshop.js` and paste it into the game's list, with its helpers:
weapons and infusions `src/heroes/weapons.js`, abilities `src/heroes/abilities.js`,
classes `src/heroes/classes.js`, enemies `src/encounters/enemies.js`, bosses `src/encounters/bosses.js`,
behaviors `src/encounters/behaviors.js`. Placing it in the world is `src/world/world.js`.

## Enemies by land

`enemyListing(catalog)` in `sandbox.js` returns `[{ land, name, ids }]`: the seven land rosters of stage 7 in world order,
then "Other" (old ids, dummies, workshop enemies). Every enemy appears once. Each roster enemy has a `role`, at least two
`attacks`, a `weakness` and a `death` effect, so the panel can show them. New land content goes in
`src/encounters/lands/<land>.js`; workshop enemies are still the place for experiments. Elites: the Elite menu lists all nine
affixes (`ironbound`, `inkwarded`, `fleet`, `volatile`, `vengeful`, `shielded`, `summoner`, `mirror`, `hunter`).
