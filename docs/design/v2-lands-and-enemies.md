# Hollow Cairn v2: six lands, fewer and smarter enemies

This replaces the biome, room-layout, bestiary and encounter parts of the older design docs.
Classes, abilities, damage types, relics, cards and boss attack patterns stay.

## Player feedback this answers

1. "The level design is not good. The settings are too repetitive." Wants forest, water, dark
   skies, Bloodborne-like gothic places, and the imaginative mood of Adventure Time.
2. "Enemies are generic, repetitive, barely have moments. They just approach and attack.
   I want them more reactive. Quality over quantity, better AI, fewer per place."

Everything must be original: take only the MOOD from those references (bright surreal
storybook wilderness with leftovers of a lost world; grim moonlit gothic). No names,
characters, places or designs copied from any show or game.

## 1. Structure

A run is 6 floors, one land each, in this order. No land repeats. Each floor is 3 rooms:
2 encounter rooms and 1 finale room. Victory after floor 6.

| # | id | Land | Mood and palette | Finale |
| - | -- | ---- | ---------------- | ------ |
| 1 | marmalade-meadows | Marmalade Meadows | Bright daytime. Peach sky tint, rolling grass, dirt paths, giant spotted mushrooms, big flowers, half-buried old-world junk (a bus, a screen, a fridge) | Champion duel (see 4.3) |
| 2 | whisperwood | Whisperwood | Deep green-blue forest. Huge trunks seen from above with roots, canopy shadow dapples, ferns, fallen logs, fireflies, drifting leaves | Root Surveyor |
| 3 | drowned-lagoon | Drowned Lagoon | Turquoise water, sand islands, plank bridges, lily pads, sunken statue heads, ripples and caustics | Vane of the Drowned Dial |
| 4 | stormspire | Stormspire Isles | Night storm. Floating rock islands over open sky, layered moving clouds far below, chain bridges, rain streaks, lightning flashes | Champion duel |
| 5 | gallowmere | Gallowmere | Gothic city night. Wet cobblestone, blood-red moon reflection, gas lamps, iron fences, coffins, leaning tombstones, low fog, ravens | The Unbound Catalog |
| 6 | moon-cathedral | Hollow Moon Cathedral | Nightmare cathedral. Black marble, stained-glass light pools, broken arches, candles, a huge pale moon through a shattered rose window, pale embers rising | The Last Kiln |

## 2. Level design

### 2.1 Lands must look different at a glance
Each land has its OWN floor painter and its OWN edge/wall treatment. Do not reuse one brick
floor with a palette swap. Meadows and forest have organic edges (bushes, trunks), lagoon is
surrounded by water, stormspire by open sky (no walls), gallowmere by building fronts and
fences, cathedral by columns and windows. Draw with layers: background beyond the arena,
ground with large irregular features, decals, obstacles with a drop shadow and some height,
then animated ambience (particles/weather/light) every frame. Static layers are painted once
per room onto the backing canvas. Keep ambience cheap (bounded counts, respect
prefers-reduced-motion) and keep it dimmer than actors, telegraphs and projectiles.

### 2.2 Room layouts
Replace the random-spawn single rectangle with hand-authored layouts in
`src/world/layouts.js` (or a `src/world/rooms/` folder). At least 4 encounter layouts and 1
finale layout per land, each with: terrain, obstacles, named spawn points with tags
(`ground`, `water`, `grass`, `perch`, `far`), entry and exit. The two encounter rooms of a
floor never use the same layout; choice is seeded. Layouts must have distinct SHAPES: e.g.
a ring around a central lake, two islands joined by two bridges, an S-path between trunks,
a plus-shaped square with a fountain, a long nave with column rows, a broken bridge with a
side route. Screen stays one 960x540 view; keep existing BOUNDS.

### 2.3 Terrain mechanics (must matter in play)
`room.terrain` is a list of rect or circle features. Engine support:

| kind | walking | shots / sight | effect |
| ---- | ------- | ------------- | ------ |
| wall (trunk, column, tomb, rock) | blocked | blocked | cover |
| deep water / void | blocked | pass over | flyers cross it; dash can cross a narrow gap if it lands on ground |
| shallow water | open | pass | everyone 25% slower except water creatures |
| tall grass | open | pass | an actor inside and not attacking is hidden from enemies/drawn faint; ambushers use it |
| breakable (barrel, mushroom, crate, coffin) | blocked until broken | blocked | takes a few hits; mushroom releases a slowing spore puff, barrel explodes (hurts both sides), others may drop a Heart Seed |
| hazard | open | pass | telegraphed and periodic: lightning strikes (stormspire), fog that hides distant enemies or iron spike grates (gallowmere), stained-glass light beams (cathedral). Hurts enemies too, so it can be used against them |

Every layout must be connected: a test must verify entry can reach exit and every ground spawn.
Nothing may spawn inside blocked terrain. Knockback and pull must never push an actor into
blocked terrain or leave it stuck. Ability and boss code that moves actors must respect it.
Pickups must always land on reachable ground.

## 3. Enemy AI: shared rules

Put these in a small reusable layer (perception, movement, combat states) rather than copying
per enemy. Keep it deterministic (seeded random only, simulation time only).

- **Awareness.** Enemies start doing something visible (patrol, sleep, lurk in water or grass).
  They notice the player by sight, proximity or being hit: a "!" pops, short alert pose, and
  nearby packmates wake. No attacks in the first 0.8 s of a room.
- **Reactions.** Enemies respond to what the player does: incoming projectiles, melee swing in
  range, ability cast, dash spent, low HP, standing still. Each reaction has a human-like delay
  (0.15 to 0.3 s), a cooldown and a chance, so it is beatable and can be baited.
- **Aiming.** Ranged enemies lead the player's velocity, but lock aim when the telegraph starts.
- **Spacing and teamwork.** At most one melee attacker commits at a time on floors 1-2, two
  later. The others circle, flank to the player's back or reposition. Never everyone walking
  straight at the player.
- **Poise and stagger.** Each enemy has poise. Enough damage in a short window interrupts its
  windup and staggers it (stars, 1 s, takes 25% more damage). A countered or whiffed big
  attack also staggers. This is the main reward for skilled play.
- **Readability.** Every attack has a telegraph and a visible body pose (crouch before leap,
  glow before parry). Each state (alert, guarding, parrying, enraged, staggered, hidden)
  reads at a glance. Draw enemies roughly 25 to 40% bigger than now, with idle, move,
  windup, strike, recover and hurt animation, and a short death moment.
- **Moments.** When the last enemy of a room dies: brief slow motion and a flash. Staggers and
  counters get a floating word and screen shake.

## 4. Bestiary (replaces the 20 old ones)

Ten enemies, each plays completely differently. HP below is at floor 1 scale; scale by floor.
Retune so a normal enemy takes roughly 6 to 10 basic hits and is dangerous on its own.

| # | id / name | HP | Signature behavior |
| - | --------- | -- | ------------------ |
| 1 | bramble-stalker / Bramble Stalker (lean thorn wolf) | 130 | Lurks in grass, circles at mid range, pounces when the player's back is turned or right after a dash; hops back after being hit; in pairs they flank from opposite sides |
| 2 | gumroot / Gumroot (big jelly blob) | 170 | Slow slam with splash; splits into 2 small blobs at 50%; they try to merge again (heals) unless one is killed first; leaves slowing goo |
| 3 | rust-tinker / Rust Tinker (scavenger with a junk pack) | 120 | Lobs bombs with landing markers, keeps range, drops a mine when chased. Player attacks can knock a bomb back and it stuns the Tinker |
| 4 | marsh-diver / Marsh Diver (eel-frog) | 130 | Dives (untargetable), a ripple tracks the player, erupts under them; then spits from the water; stranded and vulnerable if it surfaces on land |
| 5 | shellback / Shellback Bulwark (guard) | 220 | Shield blocks physical and magical damage from the front (PURE passes), turns slowly so flank it; shield charge that stuns itself if it hits a wall |
| 6 | storm-harpy / Storm Harpy | 110 | Flies over water and void, strafes, dive-bombs along a marked line, is grounded and vulnerable for 1.2 s after; drops a lightning feather |
| 7 | lantern-duelist / Lantern Duelist (masked hunter) | 190 | Three-hit combo with delayed third hit, side-steps shots, raises a parry stance (glowing lantern): attacking into it triggers a counter lunge, waiting it out leaves it open |
| 8 | grave-hound / Grave Hound (gaunt beast) | 150 | Stalks, lunges and drags; howls to speed up packmates; goes into frenzy below 35% or when a packmate dies, faster but takes more damage |
| 9 | bog-witch / Bog Witch | 120 | Leads shots, places curse circles that cut off escape, blinks away when approached, channels a big hex that any stagger or stun interrupts |
| 10 | candle-acolyte / Candle Acolyte | 100 | Tethers a shield or heal to the strongest ally (visible beam), hides behind cover and allies, panics and flees when alone; priority target |

All must obey class abilities and statuses (stun, root, slow, silence, knockback, pull).
Keep a sensible armor/resist spread so all three damage types matter.

### 4.1 Encounters
2 enemies on floor 1 rooms, 2-3 on floors 2-4, 3 (rarely 4) on floors 5-6. Summons and split
blobs do not count. Hand-pick enemy combinations per land that create a problem to solve
(e.g. Bulwark + Tinker, Acolyte + Duelist), seeded choice, the two rooms differ.
Introduce one new enemy alone or lightly paired the first time it appears.

| Land | Enemy pool |
| ---- | ---------- |
| Meadows | gumroot, rust-tinker, bramble-stalker |
| Whisperwood | bramble-stalker, shellback, bog-witch, candle-acolyte |
| Lagoon | marsh-diver, gumroot, bog-witch, rust-tinker |
| Stormspire | storm-harpy, shellback, rust-tinker, lantern-duelist |
| Gallowmere | grave-hound, lantern-duelist, candle-acolyte, bog-witch |
| Cathedral | lantern-duelist, grave-hound, shellback, candle-acolyte, storm-harpy |

### 4.2 Elites
Keep a few affixes, at most one elite per room, from floor 3, with a clear aura and name.

### 4.3 Champion duels
Meadows: "Mother Gumroot", a giant Gumroot with repeated splits and a jump slam.
Stormspire: "The Bell-Tower Matriarch", a giant Storm Harpy with dive chains, called lightning
and a grounded phase. Two or three phases, boss health bar, boss loot.

### 4.4 Existing bosses
Keep the four bosses and their patterns. Rescale HP and damage for their new floor. Their
arenas may have a few pillars or water at the edges but leave a clear fighting middle; make
sure their attacks, movement and summons work with terrain. Summoned adds use new enemy ids.

## 5. Drops and balance
There are far fewer kills now, so raise drop chances: the player should still see about 3 new
ability cards per floor. First kill of the run still guarantees one, and clearing an encounter
room with no ability drop on the floor yet should drop one. Player should be able to reach the
finale of floor 6 with skill; floor 1 is gentle and teaches telegraphs. Heal 15% of max HP on
entering each new floor. Give warlock a modest survivability buff (it was clearly the weakest
class in bot runs, dying on floors 3-4).

## 6. Everything else that must follow
- Floor count, land names, HUD, title text ("eight floors"), unlock text and conditions, run
  records, README/ARCHITECTURE updated to 6 floors and the new ids.
- Music: one distinct synthesized score per land (6), boss and champion variants work.
- Card UI, controls, classes and abilities keep working.
- Remove old bestiary, old biome art and dead code instead of leaving both versions.
- Update or replace tests that assert the old roster, floor count or layouts. Add tests for:
  layout connectivity and spawn validity for all layouts, terrain blocking rules, encounter
  size limits and land pools, each enemy's signature reaction (dive untargetable, shield front
  block, parry counter, bomb deflect, stagger), and a headless run of all 6 floors per class
  without exceptions or NaN.

## 7. Acceptance
`npm test` passes, every module imported from index.html resolves, a headless invincible run
reaches victory with each class, no console-breaking errors. Do not open a browser or take
screenshots: the player tests visuals. Priority if you must trade off: (1) enemy behavior and
feel, (2) distinct lands and layouts, (3) terrain mechanics, (4) audio and polish.
