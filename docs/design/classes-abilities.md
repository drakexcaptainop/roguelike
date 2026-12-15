# Hollow Cairn combat kits and ability drops

Hollow Cairn uses real-time combat. The Rogue opens gaps and darts through them, the Priest outlasts armored foes, the Warlock trades safety for sustained spell damage, and the Druid draws packs into close range. Any class can build around physical, magical, or pure damage through enemy drops.

## Combat rules

- Distances are world pixels (px), speeds are px/s, times are gameplay seconds, and angles are radians. Values separated by `/` are for ranks 1/2/3. A single value applies at all three ranks. Cast cooldowns start on successful activation and run while gameplay advances. Weapons, movement skills, and spells have independent timers. Abilities use cooldowns as their resource except where an HP cost is listed.
- For physical damage use armor as `p`, and for magical damage use resist. Final damage before wards is `raw × (1 − p / (100 + abs(p)))`. Pure bypasses both protections and absorbs no ward capacity. Example with armor 25 and resist −20: a 60-point physical, magical, or pure hit deals 48, 70, or 60 HP respectively before any non-pure ward absorption. Keep fractional HP internally.
- On a valid impact, evaluate conditional bonuses and consume any required setup present before the hit. Resolve damage and ward absorption. Resolve damage hooks and deaths, then apply on-hit statuses to surviving targets when the impact removes HP. Explicit zone effects apply on their own schedules. Health recovery clamps at max HP. Healing based on damage uses actual HP removed, capped by the target's remaining HP. HP costs are direct deductions. A nonlethal cost requires sufficient HP to leave at least 1 HP. A failed cast spends neither HP nor cooldown.
- A direct hit is damage from a basic weapon or a discrete impact from a cast, including a separately listed delayed impact. Periodic ticks, retaliation, and hook damage are secondary. Riders and passives that say **hit** require a direct hit that removes HP unless the card specifies otherwise. Secondary damage can kill and trigger on-kill effects. Hook damage can neither trigger another hit hook nor feed its own effect. Blood Pact explicitly counts periodic spell damage.
- Player-centered areas use the caster position at activation. Cursor-targeted areas clamp the target to their listed placement range and stop at intervening solid terrain. Direct areas require line of sight from their origin. Lines, cones, arcs, and projectiles start from the caster unless a different origin is given. Spread is the maximum angular offset to either side of aim. Lines give full width. Use a projectile radius of 5 px where omitted. Projectiles stop at walls and the first target unless piercing. A piercing projectile hits each enemy once. Each projectile in a volley can deal its own hit unless the row specifies a cast-wide cap. Resolve equal-distance candidates by stable entity ID. A marked location stays fixed. Persistent objects and delayed impacts expire at room exit. Player HP, statuses and cooldowns persist across room changes, and enemy statuses expire with their targets.
- Dash along normalized movement input or the aim direction when stationary. Dash distance stops at solids, crosses enemies, and grants immunity to incoming damage for the listed dash duration. A dash starting against an impassable boundary still starts its timer. Each class perk below triggers once per activation. Forced moves stop at solids and preserve valid positions. Movement effects that do not explicitly grant dash immunity have no invulnerability.

### Statuses

Effects of the same status ID take the longer of their remaining and incoming durations and the higher of their current and incoming magnitudes unless specified below. Keep the stronger effect's source, using the newer source on a tie. Different status IDs can coexist. Area effects affect enemies unless their descriptions say they affect the caster. A periodic schedule starts one interval after application, ticks if due exactly at expiry, and retains its next tick when refreshed. Continuous area refreshes happen on the specified pulse, or while inside for an aura without pulses. A target leaving an aura retains the most recent application for its normal duration.

| Status | Behavior |
| --- | --- |
| Slow | Movement ×0.53. Combine movement penalties by using the strongest single multiplier. |
| Stun | Cancels a pending attack or cast and prevents movement, attacks and casts for its duration. Canceled actions produce no impact. |
| Root | Stops voluntary movement. Attacks and casting remain available, as does external displacement. |
| Silence | Cancels pending special casts and prevents special abilities. Weapon attacks remain available. |
| Burn | Listed magical damage per 0.5s. One effect per target. |
| Bleed | Listed physical damage per 0.75s per stack. Each application adds a stack for its own listed duration. At three stacks, replace the oldest stack and its tick schedule. Consume oldest first unless an effect consumes all. |
| Sunder / Dull | Sunder subtracts the listed armor points and Dull subtracts the listed resist points. They coexist. Base protections can become negative. |
| Mark | Binary status consumed only by the named effects that explicitly consume it. Applications refresh its expiry. |
| Ward (`shield`) | Holds its listed capacity in HP and absorbs physical and magical damage after mitigation. Reapplication sets capacity to the greater of remaining capacity and incoming capacity and takes the longer duration. Remove at zero. |
| Haste | Add the listed percentage of base speed for the duration. Apply the strongest movement penalty after Haste. |
| Lifesteal | Heal the listed fraction of actual HP removed by damage the effect allows. For Blood Pact, evaluate each direct or periodic spell hit and each weapon hit. |

Bosses receive half listed duration from Slow, Stun, Root, and Silence. Bosses ignore displacement. Start a 3s Stun/Root immunity window when a boss first receives either. Other statuses retain their normal timing.

## Class kits

The class passives and movement perks are fixed at the values below. Both starting spells begin at rank 1. Their duplicate cards can raise them to rank 3. Weapons retain their base values through the run.

| Class | HP | Speed | Armor | Resist | Basic weapon |
| --- | ---: | ---: | ---: | ---: | --- |
| Rogue (`rogue`) | 91 | 257 | 12 | 6 | **Twin Knives**. Melee physical arc, 21 damage, 80 reach, 0.82 spread, 0.28s cooldown. |
| Priest (`priest`) | 107 | 193 | 6 | 23 | **Dawn Scepter**. Ranged pure bolt, 14 damage, 430 range, 740 speed, 0.40s cooldown. |
| Warlock (`warlock`) | 81 | 216 | 3 | 17 | **Hush Ember**. Ranged magical bolt, 24 damage, 390 range, 550 speed, 0.43s cooldown. |
| Druid (`druid`) | 128 | 177 | 25 | 10 | **Ironbark Maul**. Melee physical arc, 33 damage, 103 reach, 1.05 spread, 0.52s cooldown. |

| Class | Movement skill | Passive |
| --- | --- | --- |
| Rogue | **Slipstep**. Dash 144 over 0.15s, 2.30s cooldown. Apply Mark for 3s once to each enemy whose collision circle touches the swept Rogue body. | **Open Seam**. The next basic weapon impact against each Marked target consumes its Mark and adds 9 physical damage to that hit. Applies before mitigation and works on multiple separately Marked targets in an arc. |
| Priest | **Mercy Step**. Dash 100 over 0.20s, 3.10s cooldown. At the endpoint gain 8 Ward for 2s. | **Quiet Offering**. Every fourth basic weapon hit that removes HP heals 4 HP. Hit counter persists between rooms, counts even at full HP and resets after triggering. |
| Warlock | **Veil Drift**. Dash 124 over 0.23s, 2.65s cooldown. On activation leave a radius-54 ember at the origin for 1.5s. Each enemy entering or overlapping it receives one application of Burn per dash for 1.5s at 4 per tick. | **Ash Dividend**. Killing an enemy that had Burn immediately before the lethal hit heals 4 HP. Shared cooldown 1s. |
| Druid | **Bramble Bound**. Dash 117 over 0.18s, 3.30s cooldown. On arrival deal 12 physical in radius 72 and apply Slow for 1.2s. Counts as a direct cast impact. | **Heartwood**. Each basic weapon swing that hits at least one Slowed or Rooted enemy and removes HP from that enemy grants 6 Ward for 2s. Shared cooldown 1.5s. |

| Class | Starting spell | Rarity | Type | Cooldown | Rank 1/2/3 effect |
| --- | --- | --- | --- | ---: | --- |
| Rogue | Crescent Cut (`crescent-cut`) | Common | Physical | 3.4s | Arc of reach 146 and spread 1.25 deals 41/55/69 per enemy. |
| Rogue | Needle Rush (`needle-rush`) | Rare | Physical | 5.8s | Three needles at aim −0.16, aim, and aim +0.16. Each travels 410 at 800 speed and deals 19/26/33 plus Slow 2s. All three can hit the same close enemy. |
| Priest | Sun Lance (`sun-lance`) | Rare | Pure | 5.4s | Piercing projectile travels 520 at 690 speed, radius 12, dealing 35/48/61 to each enemy crossed. |
| Priest | Vigil (`vigil`) | Common | Utility | 10s | Heal 23/32/41 and gain Ward 12/17/22 for 3s. |
| Warlock | Cinder Bloom (`cinder-bloom`) | Common | Magical | 5.1s | Aim within 300. A radius-100 burst deals 25/34/43 and inflicts Burn 6/7/8 per tick for 2s. |
| Warlock | Blood Pact (`blood-pact`) | Rare | Utility | 9s | Lifesteal of 36%/48%/60% for 5s. |
| Druid | Root Ring (`root-ring`) | Common | Magical | 5.0s | Burst around self, radius 142, deals 28/38/48 and applies Slow for 3s. |
| Druid | Briar Hide (`briar-hide`) | Rare | Utility | 9.5s | Gain Ward 28/38/48 for 4s. |

## Enemy drops and ability ranks

Each class starts with its two spells equipped in a four-slot loadout (`Q`, `E`, `R`, `F`). After clearing the room, approach a card to choose a slot or skip it. A new card fills that slot at rank 1 and is ready to use. An occupied slot gives up its former spell and rank. A copy of an equipped card upgrades that slot by one rank, up to rank 3, preserving its remaining cooldown. Ongoing effects keep the rank they had on creation. The loadout and cooldowns reset on a new run.

Roll on each kill using the run RNG and the enemy's loot table. The first kill of a run guarantees an ability card. Pick rarity by weight, then choose uniformly among its eligible cards. Every class uses the same pool of 40 cards below plus the 8 starting spells. Exclude equipped rank-3 cards. If a tier is empty, renormalize across nonempty tiers. If none are eligible, skip the card spawn. Cards appear at the defeated enemy and stay through room clear until collected, skipped, or left behind.

| Loot table | Ability chance | Common | Rare | Epic | Legendary |
| --- | ---: | ---: | ---: | ---: | ---: |
| Scavenger (`scavenger`) | 36% | 60% | 28% | 10% | 2% |
| Warden (`warden`) | 100% | 16% | 47% | 28% | 9% |

## Drop pool

The tables give an ID, damage type, cooldown, geometry, rank values and the main interaction for each card. **Utility** means no intrinsic damage. Every card follows the rank and status stacking rules above unless its effect specifies a different cap.

### Common (12)

| Ability | Type | Cooldown | Effect at rank 1/2/3 | Combo |
| --- | --- | ---: | --- | --- |
| Suture Shot (`suture-shot`) | Physical | 3.6s | Single shot travels 570 at speed 940, dealing 32/44/56. | Shoot a Sundered elite while backing away from Chalk Fan range. |
| Rivet Arc (`rivet-arc`) | Physical | 4.2s | Arc reach 120, spread 1.7, deals 27/36/45 and applies one Bleed for 3s at 4/5/6 per tick. | Wax Orchard consumes the Bleed for immediate damage. |
| Chalk Fan (`chalk-fan`) | Physical | 4.5s | Cone reach 235, spread 1.1, deals 12/18/24 and Sunders 12/18/24 armor for 4s. | Sets up Crescent Cut or Thresh Line against plated packs. |
| Wick Dart (`wick-dart`) | Magical | 3.8s | Shot travels 430 at 770 speed, deals 19/26/33 and applies Burn 4/5/6 per tick for 2s. | Kiln Pinch cashes out the early Burn. |
| Rime Seed (`rime-seed`) | Magical | 4.7s | Aim within 290. Burst radius 78 deals 18/24/30 and Slows for 2/2.5/3s. | Lets the Druid trigger Heartwood on any affected target. |
| Salt Stamp (`salt-stamp`) | Pure | 5.8s | Burst around self in radius 81 for 19/25/31. Apply Mark for 3s. | Take a step inward, then spend the Marks with a Rogue swing. |
| Kite Cord (`kite-cord`) | Physical | 5.2s | Shot travels 375 at 670, deals 14/20/26, applies Slow for 1.6/2/2.4s, and pulls the first target 50 toward caster, stopping at body contact. | Tug a stray enemy into Ironbark Maul range. |
| Field Dressing (`field-dressing`) | Utility | 12s | Heal 7/10/13 every 1s for 3s. Recasting replaces the prior schedule. | Use behind Gatehouse to buy time for the later ticks. |
| Rowan Plate (`rowan-plate`) | Utility | 8.5s | Gain Ward 18/25/32 for 3s. | A surviving Ward charges Shelter Kiln. |
| Gutter Vane (`gutter-vane`) | Utility | 7s | Gain Haste 25%/32%/40% for 2.5s. | Escape after Salt Stamp while Slipstep recovers. |
| Clean Chime (`clean-chime`) | Utility | 9s | Remove Burn, all Bleed, and Slow from self. Gain Ward 9/14/19 for 2s. | Clears damage-over-time before Blood Pact recovery. |
| Bumper Coil (`bumper-coil`) | Physical | 5.7s | Burst radius 105 around self for 15/21/27. Push enemies 65/80/95 radially outward. Use aim direction for an enemy centered on the player. | Knock melee enemies into a Spore Lamp. |

### Rare (12)

| Ability | Type | Cooldown | Effect at rank 1/2/3 | Combo |
| --- | --- | ---: | --- | --- |
| Hush Bolt (`hush-bolt`) | Magical | 5s | Bolt travels 460 at speed 680, radius 9, deals 31/41/51 and Silences for 3s. | Interrupt a caster long enough to line up Sun Lance. |
| Buckle Shear (`buckle-shear`) | Physical | 5.8s | Arc reach 134, spread 1.05, deals 28/38/48. If the target is already Sundered, add 15/19/23 and apply Bleed for 3s at 4/5/6 per tick. | Chalk Fan or Thresh Line turns a basic arc into a finisher. |
| Glass Nettle (`glass-nettle`) | Magical | 5.4s | Shot travels 420 at 700, hits for 18/26/34 and Dulls 18/24/30 resist for 4s. | Prepares a high-resist foe for Cinder Bloom. |
| Spore Lamp (`spore-lamp`) | Magical | 7.8s | Place within 290. Radius 91, pulses at 0.75, 1.5, 2.25 and 3s. Each pulse deals 7/10/13 and Slows for 0.9s. Each pulse is periodic spell damage. | Flood Hook holds a scattered pack inside its pulses. |
| Velvet Snag (`velvet-snag`) | Magical | 6.8s | Shot travels 380 at 640, deals 24/32/40 and Roots for 1.3/1.6/1.9s. | Pins a charger under a Glassbound Seam. |
| Splitting Pebble (`splitting-pebble`) | Physical | 5.6s | Shot travels 390 at 710, hits for 27/36/45. At first impact, launch two more 200-range shots at impact angle ±0.48, speed 710, each dealing 15/21/27. These ignore the initial target and can hit each secondary target only once per cast. | Aim at the front foe to reach two nearby casters. |
| Flood Hook (`flood-hook`) | Physical | 7.6s | Aim within 310. Radius 116 burst deals 16/23/30 and pulls targets up to 82 toward the center, stopping 18 px from it or at collision. | Pile targets into Cinder Bloom or Starfall. |
| Brass Meter (`brass-meter`) | Magical | 7.0s | For 4s the next 2/3/4 successful basic weapon hits each add 11 magical secondary damage to the impacted target. A weapon arc spends at most one charge on its nearest qualifying hit. | Rogue can spend the charges during one Slipstep cycle. |
| Tally Seal (`tally-seal`) | Pure | 6.6s | Aim within 315. Radius 90 burst deals 15/21/27 and applies Mark for 5s. | Place Marks for Moth Parliament from beyond melee range. |
| Kiln Pinch (`kiln-pinch`) | Magical | 6.8s | Aim within 305. Radius 86, deal 22/30/38. Consume prior Burn on each target to add 20/26/32 to that hit, then apply Dull 14 for 3s to survivors whose Burn was consumed. | Dull sets up Ashen Wheel to replenish Burn. |
| Fencer’s Receipt (`fencers-receipt`) | Pure | 5.6s | Shot travels 390 at 830, deals 16/22/28. Consume an existing Mark on impact for 14/19/24 extra damage. | Turn Slipstep’s Marks into ranged finishers. |
| Piton Relay (`piton-relay`) | Utility | 8.8s | Gain Ward 12/17/22 for 2.5s. Subtract 0.9/1.2/1.5s from the remaining class movement cooldown, to a minimum of zero. This grants no stored reduction when movement is ready. | Use after Mercy Step to ready another reposition sooner. |

### Epic (10)

| Ability | Type | Cooldown | Effect at rank 1/2/3 | Combo |
| --- | --- | ---: | --- | --- |
| Bellbreak (`bellbreak`) | Physical | 7s | Aim within 310. Burst radius 91 deals 42/55/68 and Stuns for 1.05s. | Stop a compact pack before casting Wax Orchard. |
| Ashen Wheel (`ashen-wheel`) | Magical | 7.2s | Fire eight rays at aim plus multiples of π/4. Each travels 360 at 420, radius 8, deals 23/30/37 and applies Burn 5 per tick for 2s. | At close range the Druid can burn the pack held by Root Ring. |
| Gatehouse (`gatehouse`) | Utility | 10s | Place within 220. A fixed circle of radius 91 lasts 3s. While the player is inside, add 18/24/30 armor and resist. Enemies inside receive Slow with 0.25s linger. One circle per caster. | Stay in the circle to keep enemies Slowed for Heartwood swings. |
| Wax Orchard (`wax-orchard`) | Physical | 8.2s | Aim within 285. Burst radius 108 for 25/34/43. Consume all prior Bleeds to add 9/12/15 per stack to that hit. | Rivet Arc and Buckle Shear prime the three-stack payoff. |
| Thresh Line (`thresh-line`) | Physical | 8.0s | After 0.4s, strike a line from cast origin in the fixed aim direction, length 390 and width 72, for 55/72/89. Apply Sunder 20 for 4s. | Flood Hook piles targets into the line. |
| Hourglass Graft (`hourglass-graft`) | Utility | 14s | Heal 12/17/22 immediately. For 5s, the next other equipped ability successfully cast reduces its own newly started cooldown by 30%/40%/50%, then consumes the buff. Recasting replaces the buff. | Shortens Blood Pact’s downtime if cast immediately before it. |
| Due Harvest (`due-harvest`) | Magical | 8.7s | Aim within 320. Burst radius 106 deals 30/40/50. Heal 5/7/9 per enemy killed directly by the burst, cap 3 kills per cast. | Follow Cinder Bloom once its Burn brings multiple foes close to death. |
| Thorn Circuit (`thorn-circuit`) | Physical | 9.3s | For 4s after casting, the first 3 instances of incoming damage fully or partly absorbed by Ward each release a radius-99 burst around the player dealing 15/21/27 secondary physical damage and applying one Bleed at 4 per tick for 3s. Recasting replaces the charge count. | Briar Hide supplies capacity and Wax Orchard uses the Bleeds. |
| Shelter Kiln (`shelter-kiln`) | Magical | 9.9s | Gain Ward 20/27/34 for 2.5s. Exactly 2.5s after casting, burst around self in radius 108 for 14/19/24 plus the current Ward capacity, capped at 20/27/34 bonus damage. Execute before Ward expiry on the same timestamp. The burst spends no Ward capacity. | Refill with Rowan Plate just before the bell to boost the burst. |
| Glassbound Seam (`glassbound-seam`) | Pure | 8.8s | Aim within 340. After a 0.65s delay, radius 96 burst deals 38/50/62. Targets already Rooted at impact take 12/16/20 more. | Velvet Snag or Quiet Avalanche gives the burst a setup window. |

### Legendary (6)

| Ability | Type | Cooldown | Effect at rank 1/2/3 | Combo |
| --- | --- | ---: | --- | --- |
| Starfall (`starfall`) | Pure | 8s | Aim within 380. Immediate radius-125 burst deals 54/72/90. | Flood Hook compresses a broad wave into a single impact. |
| Hollow Noon (`hollow-noon`) | Pure | 14s | Set a radius-122 seal within 310. After 0.8s it deals 30/40/50. Targets with any two distinct statuses among Burn, Bleed, Slow, Sunder, Dull, and Mark are hit for 30/40/50 extra. Multiple Bleed stacks count as one status. | Cinder Bloom and Rime Seed give the same pack both qualifying statuses. |
| Debt Orchard (`debt-orchard`) | Magical | 13s | Pay 12 HP, nonlethal. Aim within 300. Radius 116 deals 34/46/58 and applies Burn 7/9/11 per tick for 2.5s. Heal 6 HP per enemy killed by the impact or this cast’s Burn, cap 4 kills per cast. Track cast ownership of the Burn using the stronger-source refresh rule. | With Blood Pact active, the burst can repay the cost before Burn finishes the pack. |
| Quiet Avalanche (`quiet-avalanche`) | Physical | 12s | After 0.45s, a cone from cast origin, reach 230 and spread 1.8, hits for 51/68/85 and Roots for 1.8/2.1/2.4s. | Keep enemies packed in place for Glassbound Seam. |
| Moth Parliament (`moth-parliament`) | Magical | 11s | Select up to 3/4/5 Marked enemies within 460 and in line of sight of the caster. Choose nearest to cursor first. Consume their Marks and hit each for 39/51/63. Each struck target then emits a radius-65 burst for 11/15/19 secondary damage. All selected initial targets are immune to the secondary bursts and each other target can take one such burst per cast. A cast with zero valid targets fails. | Tally Seal marks an entire pack in one cast. |
| Afterlight Engine (`afterlight-engine`) | Magical | 15s | For 6s, the first two class dash activations create an impact at their respective endpoints. Each radius-110 blast on dash arrival deals 32/44/56 and applies Burn at 5/6/7 per tick for 2s. Consume a charge when the dash starts. The armed dash keeps its blast if the buff expires before arrival. | Piton Relay makes the second blast available sooner. |

## Timing a build

| Build | Sequence | Payoff |
| --- | --- | --- |
| Rogue, Slipstep finisher | Dash through two enemies, sweep them with Twin Knives to spend both Marks, then apply Bleed with Rivet Arc and finish with Wax Orchard. | The dash makes room for a swing while Bleed sets up a second burst window. |
| Priest, spell denial | Hush Bolt the caster, Flood Hook the melee line into its path, then fire Sun Lance through the group. Use Vigil when retaliatory damage lands. | Silence buys aim time and the lined-up lance bypasses mixed defenses. |
| Warlock, ember draw | Cast Blood Pact, then Debt Orchard and Cinder Bloom across separate groups. Retreat with Veil Drift while Burn ticks. | Lifesteal from the ongoing damage and Ash Dividend on burning kills help repay the health cost. |
| Druid, hold the doorway | Cast Root Ring, sweep the slowed pack to trigger Heartwood, cast Briar Hide to refill the Ward and activate Thorn Circuit as the pack closes. | The Ward absorbs incoming blows and retaliation builds Bleed for a later Wax Orchard. |

## Implementation and balance checks

- Use stable IDs for data, cooldowns, assignments and drops. The existing starter stats, primary attack values, starting spells, and five shared spell definitions are the baseline here. The remaining cards, passive hooks, dash perks and expanded status interactions are design targets.
- A 60-HP enemy with 25 armor and 15 resist takes 16.8 per Rogue weapon swing, 14 per Priest bolt, about 20.87 per Warlock bolt and 26.4 per Druid swing. That is four, five, three and three landed hits, respectively, before spell setup. The Rogue pays for speed with reach and health, while the Druid commits to fewer, wider swings.
- Confirm a rank-1 Cinder Bloom delivers 25 direct and exactly four Burn ticks of 6 on a target that stays alive. If Blood Pact is active and the target has zero resist and sufficient HP, that yields 17.64 total healing at rank 1. If the last tick would overkill, use the actual remaining HP for lifesteal.
- Confirm a fully charged Ward loses zero capacity when struck by pure damage. A 25-capacity Ward hit by 30 pure leaves the full Ward and removes 30 HP. A subsequent 40 physical hit on an actor with 25 armor consumes 25 Ward and removes 7 HP.
- Confirm three Bleeds applied to the same target can all tick and Wax Orchard consumes all three once. At rank 1 the corresponding impact is 52 raw physical damage before armor. Confirm marks on two enemies both trigger a single Rogue swing and have no second payoff until reapplied.
- Confirm a duplicate upgrades its existing slot and preserves its remaining cooldown. An equipped rank-3 card cannot roll again. Replacing a card drops its former rank. A completely exhausted candidate pool produces no card.
