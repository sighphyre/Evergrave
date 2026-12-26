# Architecture

- `src/simulation/`: pure deterministic domain logic. No DOM, storage, wall clock, or implicit randomness. Time and future random inputs are supplied by callers.
- `src/main.ts`: browser composition and rendering. The UI must not own game rules.
- Tests live alongside modules and run headlessly with Vitest.

Strict TypeScript; prefer explicit units and immutable state transitions. Test game rules and edge cases. Introduce abstractions only when needed. Save schema versioning and migration will be implemented with persistence.

GitHub Actions validates pull requests and main. Successful main builds deploy static assets to GitHub Pages. Commit the npm lockfile and use `npm ci`.
