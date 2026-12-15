# Stage 5: bosses that read you

Build order item 5 (02-world.md section 7, 04-later-systems.md "Boss AI").

Two workers run at the same time in this folder. **Edit only the files your part owns.** Section 4 is
how the parts meet. If it is not enough, ask the coordinator instead of editing the other part's
files. The project is not a git repository; do not init one.

## 1. Scope

- **Full rework:** Mother Gumroot and The Root Surveyor, the two bosses reachable in the game.
- **Shared reading only:** Vane, the Unbound Catalog, the Last Kiln and the Bell-Tower Matriarch get
  the three reactions of section 2 using their existing moves (plus a gap closer where they lack
  one). Their full reworks come with their regions.
- The test room's Test Warden stays a short example of how to write a boss with the new pieces.
- Not now: Bell Warden, Keeper, the shadow boss, new regions.

## 2. Reading the player

One shared, data-driven piece (not copied per boss) that any boss can use and tune.

| habit | noticed when | answer |
| ----- | ------------ | ------ |
| healing | the flask starts being drunk | a fast aimed punish |
| spamming | the same ability, or only basic attacks from one spot, several times in a short window | a counter: sidestep, guard or a move that punishes that position |
| keeping range | staying far for a few seconds | a gap closer |

Fairness, all required:
- A visible reaction delay (at least .35 s before the punish telegraph starts) and a normal
  telegraph after it. No instant or unavoidable hits, no input reading of dodges.
- Each reaction has its own cooldown of several seconds; the boss does not answer every time.
- Every attack and combo can be avoided by walking or by the plain class dash.
- Decoys, submerged players (stage 4) and hidden players still work against bosses.
- Stun and silence immunity, half-duration slows and existing damage numbers stay as they are.

## 3. The two reworks

For each of Gumroot and the Surveyor:
- At least two new moves, and at least two combos with **mixed timing** (a quick hit followed by a
  delayed one, so dodging on the first beat every time does not work). Every beat is telegraphed.
- **One arena change on each new phase** that changes where you stand: for example sticky jam pools
  or closing root walls for Gumroot; collapsing ground, raised root walls or survey lines that
  erupt for the Surveyor. Never under the player's feet without warning, never trapping the player
  or the boss, never cutting the room in two, never needing a stage 4 movement. Changes are
  removed when the fight is lost, won or restarted.
- A **clear opening** after each big attack or combo: the boss is visibly stuck for 1 to 1.8 s and
  takes 25% more damage.
- A **story reaction**, once per fight:
  - Mother Gumroot holds the Meadows' childhood memories. The first time you drop below 25% health
    she hesitates, as a mother would, and leaves you a moment.
  - The Root Surveyor: if the journal has `buried-memories` (the survey plate was read), entering
    the last phase it stops to re-measure the buried names and is open for longer.
- Gumroot keeps the split-and-rejoin idea (improve it if it helps the fight).
- Keep a full fight readable and beatable by a starting character. Do not raise HP to add length.

## 4. Contract between the parts

- While a boss performs a move: `enemy.bossState.move` is its readable name, else `null`.
  `enemy.bossState.phase` is 0-based.
- Opening: `enemy.openUntil` is a `game.time` value; open while `game.time < enemy.openUntil`.
- Events: `game.emit('bossRead', { boss, habit: 'healing'|'spamming'|'range'|'story', label })`
  where `label` is a short line to show over the boss; `game.emit('bossPhase', { boss, phase })`;
  `game.emit('bossOpen', { boss, duration })`.
- Telegraphs keep using `game.telegraph` with the existing shapes (circle with `innerRadius`, line,
  cone). Do not invent new shapes.
- Arena features live in `room.terrain` (so rules apply) with `arena: true`, a unique `id` and a
  `look` string out of `jam`, `root-wall`, `rubble`, `pit`, `spikes`. `room.arenaVersion` is a
  number that increases whenever they change. Before they become solid or harmful they are warned
  with a telegraph.
- Test room: `sandbox.setBossPhase(n)` jumps every live boss to phase `n` (0-based) properly
  (arena change included).

## 5. Part A: rules, AI and tests

Owns: `src/engine/`, `src/heroes/`, `src/encounters/`, `src/world/*.js` (not `src/world/scene/`),
`src/dev/{sandbox,arenas,workshop,fixtures,main}.js`, `src/dev/README.md`, `README.md`, `tests/`.

- Sections 2 to 4. Existing boss tests may be updated where behaviour changes on purpose; say which.
- Tests: each habit triggers its answer and respects its cooldown; reaction delay; openings and the
  damage bonus; each arena change appears, never overlaps the player unwarned, leaves the floor
  connected, and is cleared on death, victory and replay; story reactions once.
- A headless bot fight for both bosses over several seeds: the fight progresses through every phase,
  nothing throws, the boss never gets stuck idle for more than a few seconds.
- Done when `npm test` passes with 0 failures.

## 6. Part B: what the player sees and hears

Owns: `src/world/scene/`, `src/presentation/`, `src/cards/`, `src/audio/`, `src/app.js`,
`src/dev/panel.js`, `src/dev/dev.css`, `dev.html`, `index.html`.

- three.js models for each arena `look`, built and removed as `room.arenaVersion` changes without
  leaking resources. The footprint drawn must match the feature's real shape.
- A readable "the boss noticed" moment on `bossRead` (short line over the boss, a cue, a sound).
- Opening: an unmistakable stuck pose or marker while open.
- Phase change: a beat (flash, shake, sound); phase marks on the boss health bar.
- Better poses or motion for the two bosses so wind-ups are readable.
- Test room panel: buttons to jump to each phase and a small readout of the current move, phase,
  last thing the boss noticed and whether it is open.
- Respect the reduced-motion setting. The code of Part A may not exist yet: code against section 4
  and check optional things defensively. Nobody will look at a browser for you; the user does the
  visual test. Verify with `node --check` and a fake-DOM or fake-scene smoke run.

## 7. Report

End with: files changed, what was verified and how, what was not verified, any deviation.
