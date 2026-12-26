# Architecture

- `src/simulation/`: pure deterministic domain logic; no DOM, storage or implicit clock.
- `src/simulation/game.ts`: anatomy, job rate calculation, positioned and independently leveled building entities, building recipes, continuous resource flows, blueprint population assignment and save validation/migration.
- `src/main.ts`: browser composition, DOM rendering and localStorage persistence. Existing storage key is retained for versions 1–3 migration to version 4; established towns keep the former landmarks as placed buildings. The browser supplies scavenging randomness explicitly to the pure simulation.
- `src/town-view.ts`: deterministic isometric SVG projection, original building scenery, tile and sprite hit targets. Rendering is separated from the simulation; selection and zoom are UI-only state.
- The simulation uses fractional throughput and cumulative processing counters, allowing simultaneous excavation and dissection and conserving corpse stock in arbitrary elapsed time steps. Anatomy drops are awarded at cumulative thresholds, independent of individual tick size.
- Tests use native Node test runner and TypeScript stripping. Production sources are strictly typechecked with tsc; test sources are executed rather than typechecked.
- Native browser ES modules use explicit `.js` import paths; tests import `.ts` sources directly.
- Build emits static files to dist and copies HTML/CSS. No bundler or project dependencies.
- GitHub Actions installs the pinned external compiler, packages a source snapshot for ephemeral developer environments, validates and deploys main to Pages.

## Browser rendering and persistence

- Simulation results preserve state identity for no-op actions and capped/blocked ticks. Only the active tab is reconciled; unchanged DOM properties are left alone. Failed scavenging updates its feedback text directly.
- Town geometry is regenerated only when the placed-building collection changes. Selection modifies the previous and next SVG hit targets and sprites in place, keeping focus and scroll intact.
- Saves are coalesced on a two-second interval, scheduled for browser idle time (with a one-second timeout), and flushed when the document becomes hidden or the page unloads. Storage is still synchronous, but is no longer part of the gameplay click handler. Unexpected process termination can lose progress since the last save.
- Map and button touch targets use native scrolling and suppress browser tap highlighting and text selection; keyboard navigation remains supported.

A mobile-sized Chromium smoke benchmark (390 × 844, 6× CPU throttling, 35 buildings and 24 blueprints) measured median click-handler duration dropping from 87.2 to 6.8 ms for plot selection and 8.3 to 0.9 ms for unsuccessful scavenging. The benchmark is a desktop browser approximation, not a physical phone measurement. Touch regression checks covered both scavenging outcomes, selection, construction, workforce assignment, scrolling, keyboard focus and persistence.
