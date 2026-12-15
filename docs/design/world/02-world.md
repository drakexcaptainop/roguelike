# World structure (draft for approval)

The straight 6-floor run becomes one connected world with three heights, forks, shortcuts and secrets.

## 1. Map

```
 SKY                         [Hollow Moon Cathedral] (5)
                                        ^  needs 3 moon shards
                               [Stormspire Isles] (3)
                                        ^  bell tower lift
 SURFACE              [Whisperwood] (2) ------- [Gallowmere] (3)
                        /      |                  /    |
 [Lanternrest] -- [Marmalade Meadows] (1)        /     |
   safe town            \                       /      |
                      [Drowned Lagoon] (2) ----'       |
                               |      ferry (quest)    |
 UNDER                [Rootways] (2)  <- under Whisperwood
                               \                       |
                        [Sunken Archive] (3)    [Bone Cellars] (4)
                        <- under the Lagoon     <- under Gallowmere

 HIDDEN               [The Unremembered] (?)  reached only through two NPC stories
```
The number is the danger level. Levels are fixed: you may walk into a hard land early and get punished.

## 2. Regions

| Region | Height | Screens | Boss | Reward |
| ------ | ------ | ------- | ---- | ------ |
| Lanternrest | surface | 3 | none | NPC home, smith, travel |
| Marmalade Meadows | surface | 10 | Mother Gumroot | first weapon choice |
| Whisperwood | surface | 10 | none (Corvin duel, optional) | way down to the Rootways |
| Rootways | under | 8 | Root Surveyor, shard | **Root Leap** (cross broken ground, climb ledges) |
| Drowned Lagoon | surface | 10 | Vane, shard | **Tide Dive** (go under deep water) |
| Sunken Archive | under | 8 | Unbound Catalog, shard | **Blink** (pass through iron grates) |
| Gallowmere | surface | 12 | Bell Warden (new) | lift to Stormspire |
| Bone Cellars | under | 8 | Last Kiln, shard | best weapon infusions |
| Stormspire Isles | sky | 10 | Bell-Tower Matriarch, shard | **Gale Glide** (long gaps) |
| Hollow Moon Cathedral | sky | 8 | The Keeper (new, final) | ending |
| The Unremembered | hidden | 4 | your own shadow (new) | third ending |

About 90 screens. The game has 30 authored rooms today, so this is built in stages (section 7).

## 3. Why it is not linear
- After the Meadows you choose Whisperwood or the Lagoon. Either works.
- Any 3 of the 5 shards open the Cathedral, so two bosses are optional.
- Movement rewards are keys. New movement opens places you walked past earlier.
- Every region has at least two exits, one shortcut back to a Waycairn, and two secrets.

## 4. Rooms
- Screens connect north, south, east, west, up and down. You can go back.
- Room types: combat, ambush, puzzle or traversal, quiet (lore, no enemies), NPC, treasure, Waycairn, boss.
- About 1 screen in 4 has no fight, so fights stand out.
- Bigger set pieces may scroll with a camera that follows you (2x1 or 2x2 screens).

## 5. Waycairns: rest and travel
- One at each region entrance, one before each boss, a few hidden.
- Touch to light it. Resting heals you, saves, and lets you rearrange abilities.
- Resting also brings normal enemies back, reshuffled, and lets NPC stories move forward.
- From any lit Waycairn you can travel to any other from the map screen.
- Map (M key): discovered screens, locked paths with the movement that opens them, NPCs you have met, your own pins.

## 6. Death and what stays random
- You return to the last Waycairn. You keep weapon, abilities and movement.
- You drop your **echoes** (money from kills) where you died. Recover them or lose them.
- The world map, lit Waycairns, shortcuts, bosses and NPC progress stay.
- Random on every rest: which enemies are in a room, elites, drops, random encounters, merchant stock. This keeps the roguelike feel inside a fixed world.

## 7. Build order
1. **Framework:** connected rooms, map, Waycairns, travel, saving, interact key, dialogue box. Lanternrest, Meadows, Whisperwood, Rootways.
2. **People:** first NPC stories and random encounters in those regions.
3. **Weapons and infusions.**
4. **Movement abilities** and the locks that use them.
5. **Boss AI** rework.
6. **Remaining regions,** two at a time, with their NPCs.

Each stage is playable, so you can test and correct before the next.
