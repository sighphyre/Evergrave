# Game design

Evergrave is a necromancy-themed incremental game inspired by Kittens Game. Aim for progressive discovery, interconnected resource economies, and automation that feels earned.

## Agreed direction

Three arcs: domain economy, undead workforce, and slow lich progression. Corpses yield anatomical components and raw bone. Modular skeletons use blueprint populations rather than individual entities. Eventually automate blueprint production. Buildings are initially abstract. Mana is magical energy; souls, essence, knowledge, wood and metals are candidate resources. Graveyards, hunts, raids and crypts are candidate acquisition routes.

## Prototype 2: The Hollow Domain

- Excavate a corpse, then process it into two bone. Every fifth corpse processed yields equine remains and every eighth yields serpent remains. Both manual and automated processing advance the same counter.
- Animate a Gravehand for six bone and five mana. The first undead receives an excavation assignment; subsequent undead start idle. Two ordinary undead can establish a completely autonomous corpse-to-bone chain.
- Assign workers by blueprint population. Each individual in a population can hold one job; assignment and unassignment are free.
- Build an ossuary to unlock the skeleton forge. Design reusable blueprints from four independent slots (skull, torso, arms, lower body). Record blueprints for free and consume resources per animation.
- Each anatomical choice changes strength, dexterity, mobility, or durability. Excavation uses strength and mobility; dissection uses dexterity and durability; woodcutting uses strength and durability. A specialist sacrifices some capability or materials for other benefits.
- A lumberyard unlocks woodcutting and manual deadwood gathering. Wood pays for reinforced arms, morgues and mana wells. Ossuaries and morgues expand storage; wells increase mana regeneration and capacity.
- Full corpse storage limits excavation; processing is limited by available corpses. Full bone storage caps bones, but processing still recovers anatomy. There is no idle upkeep, decay, finite graveyard or workforce cap yet.

All rates, costs and discovery thresholds are provisional. The current prototype is designed to demonstrate differentiation and bottlenecks, not a complete progression curve.

## Future candidates

- Automation rules for raising skeletons from blueprints and keeping target populations.
- Distinct corpse sources with different anatomical drops (animals, crypts and raids).
- Additional materials (ore, steel) and construction chains.
- Lich progression, magical research, souls, durability consequences and conflict.

Saves are local, migrate version 1 automatically, and do not accrue offline progress yet.

## Prototype 3: A visible domain

The domain is now a 7×7 isometric town with 46 developable plots and three permanent landmarks (graveyard, dissection grounds, and lich sanctum). Select a plot to construct or inspect a building. Every building persists as a kind, coordinate and individual level. The plot view fades structures to expose overlapping tiles for placement; zooming makes small touch targets easier to use.

- Construction retains the previous costs and prerequisites.
- Multiple copies of a repeatable building may occupy different plots. Each building can be independently upgraded, consuming resources without occupying another plot.
- Every ossuary, morgue, mill and mana well level grants the original storage/generation benefit. Each mill upgrade beyond level one also grants +15% additive global woodcutting efficiency. A level-one mill still unlocks woodcutting.
- The unique forge has five levels. Each level beyond the first reduces mana cost per animation by one, to a minimum of one mana. Base animation recipes remain otherwise unchanged.
- Level-up costs grow with the current building level. Mill and forge upgrades also require timber.
- Existing saves are automatically converted to buildings on free plots, preserving their effective capacity and generation. An oversized legacy town consolidates excess copies into upgraded buildings.

Adjacency, travel, demolition, terrain restrictions beyond reserved landmarks, and per-building worker assignment are intentionally out of scope for this slice. Resources and labor still operate at the domain level.

## Prototype 4: Sanctum-first, map-only interaction

- A fresh domain has only the Lich Sanctum, selected by default. Scavenge for corpses has a 20% independent chance of recovering one corpse per free attempt. No mana cost or cooldown. Hack a corpse to recover one bone; animate a Gravehand for the normal animation cost.
- Build a graveyard or dissection grounds on any vacant plot for four bone each. A graveyard provides guaranteed manual excavation, and dissection grounds double the manual bone yield. Both have upgradable production efficiency (+20% base output per additional building level across the domain).
- Without a graveyard, assigned gravediggers scavenge at 20% of their normal anatomical throughput. Without dissection grounds, dissectors work at 50% throughput and yield one bone per corpse. The first dedicated facility of each type restores the previous full worker rate and yield.
- Anatomical discoveries still use the shared processing counter, including crude hacking.
- No duplicate harvest panel: each manual action lives in its selected map object. The forge and workforce retain dedicated management views reachable from the map and navigation. The stockpile is a compact strip above the map.
- Existing played saves automatically receive level-one graveyard and dissection buildings on their previous reserved coordinates, preserving their production capabilities and layout. Completely untouched saves begin with just the Sanctum. The town now has 48 developable plots.


## Prototype 5: The Ashen Marches

A separate World tab shows a regional map beyond Evergrave. Five fictional settlements offer escalating raid opportunities:

| Site | Defense | Corpses | Base round trip |
| --- | ---: | ---: | ---: |
| Mournfield (hamlet) | 1 | 4 | 18s |
| Ashfen (village) | 3 | 9 | 30s |
| Greywatch (outpost) | 6 | 16 | 44s |
| Briarford (town) | 10 | 24 | 60s |
| Crownmere (fortress) | 18 | 40 | 90s |

Select a settlement, assemble a party from unassigned blueprint populations, and dispatch it. Ordinary Gravehands have one power each; stronger and more durable anatomy raises combat power, while fast bodies shorten the round trip. Deployed undead cannot be assigned to jobs. The expedition moves along the road and returns with its reward, freeing its members. Cargo exceeding corpse capacity waits at the gates until the stockpile has room.

The current power threshold is a deterministic placeholder for combat, without casualties, retaliation, settlement depletion, or automatic raiding. The map and party composition establish the foundations for those future systems. Sites are visible from the start; the first raid can be launched with one unassigned Gravehand.
