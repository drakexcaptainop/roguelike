# Class portraits and legacy region art

The class cards use `drawHero` from `src/art/characters.js`. This folder also keeps the original Canvas 2D art for the retained lands as reference. The live world uses `src/world/scene/`. All dimensions and positions use the current world transform. Colors, transforms, opacity, and compositing are scoped to each call with `save()` and `restore()`. Start a fresh path after drawing if your renderer builds its own paths.

## Actors

Both renderers use `x, y` as the ground contact point. `radius` controls overall scale and defaults to 16. Sort actors by ascending `y`; their bodies extend upward from this pivot. `time` is elapsed seconds and `angle` is a Canvas angle in radians, with zero facing right. `flash` ranges from 0 to 1.

| Function | Options |
| --- | --- |
| `drawHero(ctx, options)` | `id` is `rogue`, `priest`, `warlock`, or `druid`. Use `state: 'idle'`, `'walk'`, or `'attack'`. If omitted, `moving` chooses between idle and walk. Supply `attackProgress` from 0 at the start of the swing to 1 at recovery. |
| `drawEnemy(ctx, options)` | `id` accepts each ID in `rosterArt`, including the four bosses, two champions and Folio Anchor. Use `stage` for the current zero-based boss phase. Alternatively supply `shape` as `mite`, `golem`, or `wisp`. Optional fields include `color`, `moving`, `windup` (0–1), and `phase` (radians) to offset motion for individual enemies. |

Rogue carries beveled twin knives and wears jade. Priest has ivory vestments, a halo, and a dawn scepter. Warlock wears a horned violet hood and holds a floating ember. Druid wears an antlered bark mask and swings a stone maul. Warm accent colors and dark outlines help distinguish monsters from the environment.

## Rooms

Supply `bounds: { left, top, right, bottom }`, the land ID as `biome`, `artSeed` and optional `terrain`. Width and height default to 960×540. `drawFloor`, `drawWalls` and `drawProps` paint the static backing canvas. Draw breakable cover with `drawCover` so its damaged state can change without repainting the room. `drawLighting` draws bounded ambience and accepts `reduced: true`.

| Land ID | Floor and edge treatment |
| --- | --- |
| `marmalade-meadows` | Dirt trails and flowered grass with bush edges |
| `whisperwood` | Canopy shadow, roots, ferns and massive trunks |
| `drowned-lagoon` | Sand banks, shallow shoals and water with ripples |
| `stormspire` | Fractured stone, suspended crossings and clouds below |
| `gallowmere` | Wet cobblestone, iron fences, gas lamps and building fronts |
| `bone-cellars` | Brick floor, ash drifts, scattered bone and ossuary edges (stage 6b) |
| `moon-cathedral` | Black marble, colored reflections and a shattered rose window |

## Effects
