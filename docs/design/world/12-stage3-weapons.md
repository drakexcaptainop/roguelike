# Stage 3: weapons, infusions and combat effects

Player request: "weapons, each with different attack types and damage... buffs to weapons like
fire damage, ice damage; it modifies how the weapon looks, fire adds fire effects and so on;
effects disappear when changing weapons; we can change weapon from enemy drops."

## 1. Weapons
You carry exactly one. Enemies (more often elites and bosses), chests, encounters and NPCs drop them.
Each class starts with its current weapon. Any class can use any weapon.

| Weapon | Attack | Type | Class bonus |
| ------ | ------ | ---- | ----------- |
| Twin knives | very fast, short; extra damage from behind | physical | Rogue |
| Greatsword | wide slow arc; hold to charge a heavier swing | physical | Druid |
| Spear | long thrust that pierces a line | physical | Rogue |
| Maul | slow; breaks guard and poise | physical | Druid |
| Chain flail | hits all around, drags enemies in | physical | Warlock |
| Bow | hold to draw; more draw means more damage and range | physical | Priest |
| Wand | homing bolts, low damage | magical | Warlock |
| Lantern | short cone that leaves a lingering patch | magical | Priest |
| Moon scythe | thrown and returns, hitting twice; rare | pure | none |

- Each must feel different in timing, movement while attacking, reach and best target, and no weapon should be strictly best. Keep the current starter strength as the baseline for damage per second.
- The class bonus is modest and unique per class. Classes keep their identity through passives and abilities.
- Weapons come in three qualities that change damage a little.
- A dropped weapon is never swapped by walking over it: press C to compare side by side (damage, speed, range, type, current infusion and a warning that it will be lost), then take or leave.
- The HUD gets a weapon slot with tooltip; the portrait and stats show the real weapon.

## 2. Infusions
One per weapon. Taking a new one replaces it after confirmation. Swapping weapons destroys it
(the dropped old weapon is plain).

| Infusion | Effect | Look |
| -------- | ------ | ---- |
| Fire | burns over time; lights dark rooms | flames along the blade, embers, orange light |
| Frost | slows; repeated hits freeze briefly | ice crust, pale mist, shards |
| Storm | arcs to a second enemy | crackling arcs, blue flicker |
| Venom | stacking poison | green drip and bubbles |
| Blood | heals a little per hit | red glow, drawn streaks |
| Moonlight | part of the damage becomes pure | silver edge, soft halo |

- The infusion changes the weapon model, swing trail or projectile, hit effect and sound, in the world, portrait and icon.
- Frost and control respect boss immunities. Procs cannot chain into each other.
- They drop from enemies and can be bought or earned: replace the relic placeholders in shrine and encounter rewards where the original plan said infusion, give Corvin's lantern as a real weapon, and let Fennick sell infusions after the bellows quest.
- Infusions interact with the world where it is cheap: fire burns tall grass, frost freezes water to walk on for a few seconds.

## 3. Combat effects
Effects are currently simple and shared. Give each weapon its own swing and impact, each ability a
recognisable effect in its damage-type colour, hit-stop on heavy hits, knock and flash on hurt,
and a light bloom on magic and infusions if it holds 60 fps (with an off switch). Telegraphs must
stay the clearest thing on screen.

## 4. Balance
Measure every class headlessly against the same encounters and both bosses. Warlock has been the
weakest; bring the classes within a reasonable band and report the numbers before and after.

## Done when
`npm test` passes, with tests for each weapon's attack shape and type, charge and draw, each
infusion effect, loss on swap, confirmation flow, drop rates, save round trip including old saves,
and disposal of new effects (no resource growth). No browser testing: the player does that.
