@AGENTS.md

# Claude Code notes
- Start with `npm test` to confirm a clean baseline, then make changes, then run it again.
- Run the game with `npm start` (port 5173) only if nothing is listening there already.
- Stage specs in `docs/design/world/` describe the intended behavior; follow the newest one that
  covers your area and keep its contracts (ids, prop names, lock kinds) exactly.
- Keep replies short and in plain language; report what changed, what was verified and how, and
  what was not verified.
