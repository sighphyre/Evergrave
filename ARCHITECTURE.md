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
