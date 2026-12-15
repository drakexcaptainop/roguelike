# Boss attacks and relics

The live land, bestiary, encounter and reward design is in [Six lands, fewer and smarter enemies](v2-lands-and-enemies.md). The four existing boss rotations below use world pixels, seconds and raw damage before floor multipliers.

## Boss encounters

Use a walkable arena at least 620×400 with an unobstructed interior and a clear approach near each boss. The table gives final encounter stats, already tuned for those floors. Direct melee and ranged attacks can damage every boss during every phase. Bosses take slow for half its listed duration and are immune to stun and silence so their sequence stays readable.

Advance phases when HP first falls to or below each threshold. Death takes priority. On any phase change, cancel the boss's unfinished action and clear its lingering hazards and projectiles. Set the phase to the deepest threshold crossed and pause action selection for 0.8 s. Existing adds remain unless the phase says otherwise. Start each phase's rotation with its first listed action. After an action ends, recover for the phase's stated time. When an action needs a range, move into range before starting. Use a fallback if the rule names one. A newly spawned add has a 0.85 s activation tell, counts toward the live cap immediately, uses its current floor's normal scaling, and yields no loot. Snap add and object placements to walkable space within 64 px of the requested point, skipping a placement if no safe point exists or it would be within 70 px of the player. On boss death, clear remaining adds, objects, hazards, and projectiles before dropping rewards.

| Floor | Boss and ID | HP | Armor | Resist | Speed | Phase 2 / 3 thresholds |
|---:|---|---:|---:|---:|---:|---|
| 2 | The Root Surveyor · `root-surveyor` | 525 | 23 | 12 | 95 | 65% / 30% |
| 3 | Vane of the Drowned Dial · `drowned-vane` | 680 | 31 | 20 | 103 | 70% / 35% |
| 5 | The Unbound Catalog · `unbound-catalog` | 920 | 19 | 37 | 108 | 65% / 30% |
| 6 | The Last Kiln · `last-kiln` | 1,135 | 36 | 33 | 115 | 70% / 32% |

### Floor 2 · The Root Surveyor

A walking root mass traces the edges of old planting beds. Branch silhouettes show the plane of its swipe, and long grooves show where roots will rise.

- **Shear** requires range 95. Mark a 120° cone with 108 reach for 0.60 s, then hit for 18 physical. Boss stays planted.
- **Furrow** locks aim and marks a lane 285 long and 54 wide for 0.85 s, then hits for 19 physical.
- **Planting** marks the player's position plus and minus 85 px along the axis perpendicular to the boss-to-player bearing. Each radius-39 circle hits for 14 magical after 0.75 s.
- **Uproot** marks a radius-105 disk centered on the boss. After 0.95 s, hit for 23 magical. Ends with the boss stationary for the full recovery.
- **Phase 1** rotates Shear → Furrow with 0.85 s recovery. **Phase 2** rotates Planting → Shear → Furrow with 0.75 s recovery, with two Bramble Stalkers on phase entry at ±120 px horizontally from the boss. **Phase 3** rotates Uproot → Furrow → Shear with 0.65 s recovery. Max two live stalkers.

### Floor 3 · Vane of the Drowned Dial

A counterweight assembly traverses the exposed sand between the lagoon's banks. Its windups show exactly where the counterweight can travel.

- **Counterweight** requires range 285. Show a 300-long, 55-wide lane for 0.77 s, then rush along it at 510 px/s for 24 physical.
- **Cross Valve** locks the player's location and marks a horizontal and vertical lane intersecting there. Each lane measures 245 long and 36 wide. Hit for 20 magical after 0.88 s.
- **Sump Ring** marks an annulus from radius 77 to 163 centered on the boss for 0.8 s, then hits for 21 magical. The center is open.
- **Backlash** requires range 90. Mark a 155° cone with 102 reach for 0.52 s, then hit for 17 physical. If the player is outside range when its turn starts, use Cross Valve in that slot.
- **Phase 1** rotates Counterweight → Cross Valve with 0.80 s recovery. **Phase 2** rotates Sump Ring → Counterweight → Cross Valve with 0.68 s recovery. Spawn one Marsh Diver 140 px vertically above the boss on entry. **Phase 3** rotates Cross Valve → Counterweight → Backlash → Sump Ring with 0.60 s recovery. Spawn one Marsh Diver 140 px vertically below the boss on entry if no diver remains. Max one live diver.

### Floor 5 · The Unbound Catalog

Slate pages turn around a central clasp. Page-shaped tells lock their orientation when drawn.

- **Citation** marks three player-aimed projectile rays for 0.64 s. Fire along aim and ±0.21 rad at 365 px/s up to 430 range for 17 magical.
- **Redact** marks a locked lane 345 long and 62 wide for 0.85 s, then hits for 20 pure.
- **Rebind** marks two radius-35 disks arranged ±90 px horizontally from the locked player location. After 0.70 s, they last 3 s and tick for 5 magical every 0.5 s. Show outlines for their full duration.
- **Index Collapse** marks a radius-130 disk around the boss for 0.95 s. Hit for 24 magical outside an inner radius of 56. The inner circle stays safe.
- **Phase 1** rotates Citation → Redact with 0.82 s recovery. **Phase 2** rotates Rebind → Citation → Redact with 0.72 s recovery. Spawn two breakable Folio Anchors on entry 135 px horizontally to either side of the boss. Each has 45 HP, 0 armor, 0 resist. Each living anchor grants the boss +12 armor and +12 resist. **Phase 3** removes anchors and rotates Index Collapse → Redact → Rebind → Citation with 0.60 s recovery.

### Floor 6 · The Last Kiln

A black ceramic body opens its furnace vents before salvos. The central nave leaves room to dodge.

- **Slag Lanes** locks the player position and marks three parallel lanes along the boss-to-player axis after rotating that axis by 0.35 rad. Center the middle lane on the player and place adjacent lanes ±110 px from its centerline. Each is 520 long and 43 wide. Hit for 23 magical after 0.85 s.
- **Crucible Ram** requires range 270. Show a 290-long, 58-wide lane for 0.72 s, then rush along it at 500 px/s for 26 physical.
- **Vent Burst** tells six equally spaced projectile rays for 0.70 s with the first ray aimed at the player. Fire at 335 px/s, range 390, for 19 magical. The player can move between rays.
- **White Seam** marks a 370-long, 42-wide lane at the player bearing for 0.95 s, then hits for 24 pure.
- **Cooling Fault** marks a radius-115 disk centered on the boss for 0.85 s. Hit for 24 physical and 1.0 s slow. Boss stays planted for its recovery.
- **Phase 1** rotates Slag Lanes → Crucible Ram → Vent Burst with 0.80 s recovery. **Phase 2** rotates Cooling Fault → Slag Lanes → Crucible Ram → White Seam with 0.68 s recovery, spawning two Grave Hounds ±140 px horizontally from the boss on entry. **Phase 3** rotates White Seam → Vent Burst → Crucible Ram → Slag Lanes → Cooling Fault with 0.55 s recovery. Spawn one Grave Hound 140 px vertically above the boss on entry if fewer than two remain. Max two live hounds.

### Relics

Relics are unique and passive for the run. Boss relics come from their named encounters. For an ordinary or elite relic result, draw uniformly from the floor-eligible random entries that are neither owned nor reserved by another active pickup. Release the reservation when its floor is left. Show the relic's effect before pickup.

| Relic and ID | Source | Effect |
|---|---|---|
| Seed Compass · `seed-compass` | Root Surveyor | +12 max HP, immediately heal 12. |
| Counterweight Pin · `counterweight-pin` | Drowned Vane | +12 armor. |
| Open Index · `open-index` | Unbound Catalog | Reduce base ability cooldowns by 10%, including already learned abilities. Applies to casts begun after pickup. |
| Raincoil · `raincoil` | Random, floor 3+ | +8% hero movement speed. |
| Salt Glass · `salt-glass` | Random, floor 3+ | +14 resist. |
| Red Bead · `red-bead` | Random, floor 4+ | +10% weapon damage before mitigation. |
| Empty Ladle · `empty-ladle` | Random, floor 4+ | First time per regular or boss room that a hit leaves the hero alive below 35% max HP, restore 15% max HP. Resets with the next encounter. |
| Monogram Stone · `monogram-stone` | Random, floor 5+ | The first damaging ability used in each room gains +18% raw damage for that cast, including its projectiles and persistent effects. Consume the bonus at cast, even on a miss. |
| Kiln Pearl · `kiln-pearl` | Random, floor 6+ | On entering a boss encounter apply the standard `shield` status with 30 HP for 12 s. |

