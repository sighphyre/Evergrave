# Architecture

- `src/simulation/`: pure deterministic domain logic; no DOM, storage or implicit clock.
- `src/main.ts`: browser composition and rendering.
- Tests use native Node test runner and TypeScript stripping. Production sources are strictly typechecked with tsc; test sources are executed rather than typechecked.
- Native browser ES modules use explicit `.js` import paths; tests import `.ts` sources directly.
- Build emits static files to dist and copies HTML/CSS. No bundler or project dependencies.
- GitHub Actions installs the pinned external compiler, validates and deploys main to Pages.
