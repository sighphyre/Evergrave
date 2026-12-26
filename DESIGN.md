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
