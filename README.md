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

Use `npm run format` to apply the shared style. Every pull request runs Prettier, Oxlint, TypeScript, unit coverage, integration tests, the production build and Playwright. To reproduce the workflow locally, run `npm ci`, `npm run check` and `npm run test:e2e`. Install the Playwright browsers before the first E2E run.

| Command | What it verifies |
| --- | --- |
| `npm test` | Fast unit and component tests colocated with the application code |
| `npm run test:coverage` | Unit suite with 100% statements, branches, functions and lines per source file. Open `coverage/index.html` to inspect individual lines. CI uploads HTML and LCOV in the `unit-coverage` artifact. |
| `npm run test:integration` | React shell, hash routing, translations and storage working together in a simulated DOM |
| `npm run test:e2e` | Builds the static site and exercises learner journeys in Chromium, Firefox and WebKit. Playwright starts and stops a production preview on port 4173. Keep that port free. |

The unit gate includes unimported TypeScript and TSX files under `src/`. Exclusions cover tests, type declarations and the DOM mount entry `src/main.tsx`. Keep application decisions in the covered modules. Integration and E2E runs are independent of coverage collection.

The build type-checks the source and writes static assets to `dist/`. Relative assets and hash routes support subdirectory hosting. A URL ending in `#/exercise/mineral-label` opens the exercise-detail shell directly.

```sh
npx playwright install chromium firefox webkit
npm run test:e2e
```

### Explore the app with agent-browser

The project pins the CLI and uses a named local session. Install its Chrome once with `npm run test:browser -- install`. Start the site in one terminal:

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4174 --strictPort
```

In a second terminal, inspect the accessible controls and try the language and navigation flow. The final title should be **Progress · AlgoLab**.

```sh
npm run test:browser -- open http://127.0.0.1:4174
npm run test:browser -- snapshot -i
npm run test:browser -- find role button click --name EN
npm run test:browser -- find role link click --name Progress
npm run test:browser -- get title
npm run test:browser -- close
```

Stop the preview with Ctrl+C.

## Architecture and directory guide

One React application owns the active screen and language. The URL hash is the source of navigation state. Components use typed PL/EN messages, Orbita components based on HTML and Radix, and Tailwind CSS. All runtime work happens in the browser. Local development requires no credentials or environment variables.

| Path | Purpose |
| --- | --- |
| `src/App.tsx`, `src/routes.ts` | Application state, location changes, and route recognition |
| `src/components/`, `src/screens/` | Shared controls and screen views |
| `src/locales/`, `src/localePreference.ts`, `src/styles.css` | Typed interface strings, language preference, and styling |
| `tests/e2e/` | Browser journeys against the production build. Unit tests sit beside their source. |
| `prototypes/`, `docs/` | Reference mockups and [product concept](docs/product-concept.md) |
| `.ai/` | Specifications, task journals, and reusable lessons |

The [stack specification](.ai/specs/2026-12-04-technology-stack.md) describes the planned interpreter worker, exercise catalog, and local progress storage for later milestones.

Contributors using coding agents can restore the pinned public skills and follow the review, QA and merge process in [SDLC.md](SDLC.md).

Contributors can [run the design system catalog and its browser checks](docs/design-system.md).
