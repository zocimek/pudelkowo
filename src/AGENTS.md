# Web client (`src/`)

Root rules in [AGENTS.md](../AGENTS.md) also apply. Design contracts: [design index](../.ai/design/README.md) and [contributor guide](../docs/design-system.md#start-here).

## Interface

- Keep static hosting and hash-based deep links working under a subpath.
- Use the approved [Orbita component foundation](../.ai/design/references.md#component-foundation) for shared controls. Add drag and drop only for a demonstrated interaction need.
- Keep learner-facing strings in the typed Polish and English catalogs in `locales/`. Keep screen state local where possible.
- Preserve keyboard focus and accessible names when controls change.
- For interface changes also run `npm run test:e2e`.

## Assembly core

The planned Assembly execution core must be independent of React and shared by Step, Run, and Check through a dedicated worker. See the [Assembly Laboratory spec](../.ai/specs/2026-12-07-assembly-laboratory.md) and the [stack spec](../.ai/specs/2026-12-04-technology-stack.md).

For the Assembly interpreter, cover every opcode, branch, boundary and execution limit with expected state and output traces. For instruction validation, assert acceptance, rejection and the precise diagnostic. For solution grading, cover whitespace-sensitive differences, fresh state per case and failed or interrupted runs. Keep worker and browser integration tests separate from the unit coverage gate.
