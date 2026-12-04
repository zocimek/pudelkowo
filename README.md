# Pudełkowo

Pudełkowo is a Polish-first, translation-ready learning platform in development for children exploring algorithms through lessons, experiments, and original challenges using the educational Assembly language used in InstaLogik. The first release targets InstaLogik practice and original teacher-authored exercises with automatic feedback. The expanded MVP also covers practice contests, family and teacher authoring, an instruction guide, and local learning history. See the [scope and staged release plan](.ai/specs/2026-12-04-expanded-learning-platform.md). This repository contains the application shell and an interactive design prototype.

## Run locally

Use the Node.js version in [.nvmrc](.nvmrc) and its bundled npm. With nvm, run the following from the project root.

```sh
nvm install
npm ci
npm run dev
```

Open the local address printed by Vite. Choose **PL** or **EN** to change the interface language. The shell remembers the selection when browser storage is available. Playground, exercise list, exercise detail, and progress currently display introductory screens. Open [the reference prototype](prototypes/index.html) directly in a browser to explore the original interactive mockups.

## Build and verify

```sh
npm run check
npm run build
npm run preview
```

Use `npm run format` to format maintained source, tests, and tooling. The read-only `check` script runs Oxlint, Prettier, TypeScript, and Vitest. CI also builds the application and runs the browser tests.

The build type-checks the source and writes static assets to `dist/`. Serve that directory over HTTP. Relative asset paths and hash routes support hosting under a subdirectory. A URL ending in `#/exercise/mineral-label` opens the exercise-detail shell directly.

For the browser smoke test, install the Playwright browsers once and run the suite. Playwright starts its own production preview on port 4173. Stop any previous preview on that port first.

```sh
npx playwright install chromium firefox webkit
npm run test:e2e
```

## Architecture and directory guide

One React application owns the active screen and language. The URL hash is the source of navigation state. Components use typed PL/EN messages, native controls, and Tailwind CSS. All runtime work happens in the browser. Local development requires no credentials or environment variables.

| Path | Purpose |
| --- | --- |
| `src/App.tsx`, `src/routes.ts` | Application state, location changes, and route recognition |
| `src/components/`, `src/screens/` | Shared controls and screen views |
| `src/locales/`, `src/localePreference.ts`, `src/styles.css` | Typed interface strings, language preference, and styling |
| `tests/e2e/` | Browser journeys against the production build. Unit tests sit beside their source. |
| `prototypes/`, `docs/` | Reference mockups and [product concept](docs/product-concept.md) |
| `.ai/` | Specifications, task journals, and reusable lessons |

The [stack specification](.ai/specs/2026-12-04-technology-stack.md) describes the planned interpreter worker, exercise catalog, and local progress storage for later milestones.
