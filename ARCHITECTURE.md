# Architecture

- `src/simulation/`: pure deterministic domain logic; no DOM, storage or implicit clock.
- `src/simulation/game.ts`: anatomy, job rate calculation, positioned and independently leveled building entities, building recipes, continuous resource flows, blueprint population assignment and save validation/migration.
- `src/main.ts`: browser composition, DOM rendering and localStorage persistence. Existing storage key is retained for versions 1–4 migration to version 5; established towns keep the former landmarks as placed buildings, with empty expedition state on migration. The browser supplies scavenging randomness explicitly to the pure simulation.
- `src/town-view.ts`: deterministic isometric SVG projection, original building scenery, tile and sprite hit targets. Rendering is separated from the simulation; selection and zoom are UI-only state.
- The simulation uses fractional throughput and cumulative processing counters, allowing simultaneous excavation and dissection and conserving corpse stock in arbitrary elapsed time steps. Anatomy drops are awarded at cumulative thresholds, independent of individual tick size.
- Tests use native Node test runner and TypeScript stripping. Production sources are strictly typechecked with tsc; test sources are executed rather than typechecked.
- Native browser ES modules use explicit `.js` import paths. Pure simulation modules use `.ts` imports for native Node tests; the pinned TypeScript compiler rewrites these extensions to `.js` at build time.
- Build emits static files to dist and copies HTML/CSS. No bundler or project dependencies.
- GitHub Actions installs the pinned external compiler, packages a source snapshot for ephemeral developer environments, validates and deploys main to Pages.

## Browser rendering and persistence

- Simulation results preserve state identity for no-op actions and capped/blocked ticks. Only the active tab is reconciled; unchanged DOM properties are left alone. Failed scavenging updates its feedback text directly.
- Town geometry is regenerated only when the placed-building collection changes. Selection modifies the previous and next SVG hit targets and sprites in place, keeping focus and scroll intact.
- Saves are coalesced on a two-second interval, scheduled for browser idle time (with a one-second timeout), and flushed when the document becomes hidden or the page unloads. Storage is still synchronous, but is no longer part of the gameplay click handler. Unexpected process termination can lose progress since the last save.
- Map and button touch targets use native scrolling and suppress browser tap highlighting and text selection; keyboard navigation remains supported.

A mobile-sized Chromium smoke benchmark (390 × 844, 6× CPU throttling, 35 buildings and 24 blueprints) measured median click-handler duration dropping from 87.2 to 6.8 ms for plot selection and 8.3 to 0.9 ms for unsuccessful scavenging. The benchmark is a desktop browser approximation, not a physical phone measurement. Touch regression checks covered both scavenging outcomes, selection, construction, workforce assignment, scrolling, keyboard focus and persistence.

### Touch delivery and device diagnostics

- Manual gathering and map selection handle primary touch/pen pointer release directly, without waiting for the compatibility click. A gesture that moves beyond 12 CSS pixels, is cancelled, or becomes multitouch is ignored. Native mouse/keyboard clicks still work; compatibility clicks cannot repeat the gameplay action.
- The SVG map has a persistent paint/compositing boundary, separate from the changing resources and inspector. Simulation-driven rendering is scheduled at most once per animation frame, rather than executed directly in its interval callback.
- Builds use a versioned asset directory, including the full module graph and CSS, and show the build identifier in the footer.
- Open `?perf=1` for opt-in device timing: event delivery, handler execution, an approximate two-frame rendering opportunity, compatibility-click delivery delay and longest observed main-thread task. `?perf=1&map=off` keeps the same layout and simulation but hides SVG painting for an A/B check. The two-frame measurement is not a hardware presentation timestamp; the timing panel itself adds a small amount of diagnostic work.


## Regional map and expeditions

- `src/simulation/region.ts` defines original fictional sites, balance parameters and static route waypoints. `src/region-view.ts` projects them into a retained SVG; selection, active routes, and the marching marker update in place without geometry reconstruction.
- Version 5 preserves the v4 economy and adds an optional active expedition, pending corpse cargo, and the last returned site. Only idle units may deploy, and the reservation counts against assignment capacity without altering the underlying blueprint populations or job assignments.
- Party combat power is the sum of mean strength/dexterity/durability per member. Average mobility reduces travel duration, with a five-second floor. For the prototype only parties meeting defense can depart; there are no combat losses or random outcomes. One expedition is permitted at a time.
- Raid completion is simulation-time driven and splits a large step at the arrival boundary. Corpses transfer to available stockpile space; excess whole corpses remain queued until space opens, with manual processing freeing room immediately. New raids wait for this cargo to clear. Party members are released as soon as they return.
- The World tab updates only while visible; countdown/progress and SVG route position are derived from persisted expedition time. There is no offline catch-up.
