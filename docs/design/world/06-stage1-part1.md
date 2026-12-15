# Stage 1, part 1 of 3: the world framework, Lanternrest and the Meadows

Full details are in `05-stage1-spec.md`; this file says which of them belong to this part.
The game must be fully playable when this part ends.

## Build
- Section 1 game flow: title with Continue / New journey, erase confirmation, start at the Old Cairn with control prompts. Modes needed now: playing, paused, loot, map, rest, dead.
- Section 2 world model, complete and data-driven, so parts 2 and 3 only add data and features: all exit directions including up and down, one-way and locked exits, ambush and boss sealing, reset on leaving, cleared until rest.
- Section 3: Lanternrest (T1-T3) and Marmalade Meadows (M1-M10), 13 screens. M6 north (to Whisperwood) and M7 south show as closed. M3's gate and M10's gap stay closed for now.
- Section 4: Meadows enemy pool, counts and groups. Mother Gumroot at M9.
- Section 5: Waycairns, rest, travel, death, echoes, flask. Echoes are earned and shown; spending comes in part 3.
- Section 6: satchel and rearranging abilities at a Waycairn. No Root Leap yet.
- Section 7: map screen and HUD.
- Section 8: saving. Include fields that later parts will fill, or version the save so it migrates.
- Section 9: screen transitions, arrival safety, region name, town music.
- Remove the linear 6-floor run and its UI text. Keep the code and content of the other lands.

## Do not build
Whisperwood, Rootways, Root Leap, dialogue, journal, Fennick's forge, NPC quests, encounters, weapons, infusions.

## Done when
`npm test` passes, with tests for: matching exits, all 13 screens reachable, doorways connected in every layout, save round trip, death and echo recovery, rest reshuffle, travel, boss stays dead. A headless run goes from T3 to beating Mother Gumroot with every class. Every module imported from index.html resolves.
