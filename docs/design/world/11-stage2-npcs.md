# Stage 2: NPC stories and random encounters

Builds on 03-npcs-quests.md, limited to the regions that exist: Lanternrest, Meadows,
Whisperwood, Rootways. Sister Ilse and Oss wait for their regions.

## Rules
- Each NPC is a data-driven story: stages, the screen for each stage, conditions, replies and outcomes. Stages advance on rest, boss death or entering a region, never on a real-time clock.
- Quests are optional and can fail. Before someone is lost, a visible warning (changed lines, a dropped item, a mark in the room) comes first.
- The journal records hints, not a checklist, and notes losses. No quest markers on the map; met NPCs show where last seen.
- All state is saved. Existing saves continue, with every story at its start.
- Each NPC has their own three.js model, idle animation and drawn portrait.

## Stories in this stage
| NPC | Path | Choices and outcomes | Reward |
| --- | ---- | -------------------- | ------ |
| Fennick, smith (T2) | Asks for bellows; they are in R5 | Return them, or give them to the Moth Widow and Fennick's prices rise for good | Returned: cheaper upgrades and a new forge option (relic reforge) |
| Mara, mapmaker | M5, then W6, then R3, each asking about a place nearby | Skip two meetings in a row and she goes on alone; her satchel appears later | Reveals hidden screens on the map |
| Pim, mushroom squire | Meets at M2, then ambushes at M4, W3 and R4 | Ask Pim to come or to stay home. Pim fights beside you and can be knocked out; left down at the end of the third ambush, Pim dies. Sent home: safe, story ends | Pim helps at one boss; a keepsake relic |
| Corvin, lantern hunter | W6 talk, W9 duel, then help against the Root Surveyor or an invasion, depending on your replies | At the duel's end spare or kill. Killed: their lantern, no more story. Spared: ally later | A relic (their weapon arrives with stage 3) |
| Moth Widow | R5 after the Surveyor, or R3 | Sells strong cursed relics with a stated price; asks you to deliver a sealed jar to Fennick. Delivering it harms the forge; refusing three times makes her an optional hidden boss | Cursed relics, or her boss reward |
| Bram and Bramble, merchant and goat | Wander: any quiet or cleared screen | A goat rescue encounter; fail it and only Bram returns, much quieter | Shop with rotating abilities, relics and healing for echoes |

Ending flags from these stories are recorded for later stages.

Pim and Corvin as allies must pathfind around terrain, never block doorways or the player, obey terrain, and never make a fight trivial.

## Random encounters
- After a rest, at most two eligible screens per region roll an encounter. Seeded. Never on boss screens, Waycairns or a screen holding a story stage.
- It disappears if ignored or left, and each kind happens at most once per cycle.
- All eight from 03-npcs-quests.md. Weapon and infusion rewards become relics, abilities or echoes until stage 3.
- Each has its own visible set piece, an announcement line, and a clear way to decline.

## Done when
`npm test` passes, with tests that walk every story to every outcome including failure, survive save and reload at each stage, check warnings precede losses, and check each encounter starts, resolves, expires and does not repeat within a cycle. No browser testing: the player does that.
