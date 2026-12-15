# Stage 1, part 3 of 3: town life and story

Full details are in `05-stage1-spec.md`, with story in `01-story.md`. Builds on part 2. Start only after the player has tested part 2.

## Build
- Dialogue box (up to 3 replies) and the journal on J (section 7).
- Fennick's forge: spend echoes on health, flask charges and ability levels, with lines that change after each boss.
- Story delivery: opening lines, quiet screens with lore to examine, item descriptions.
- Rest chime and any polish from section 9 still missing.
- Fixes from the player's feedback on parts 1 and 2.

## Done when
`npm test` passes, including purchases saved and restored, dialogue pausing the game, and journal entries surviving a reload.
