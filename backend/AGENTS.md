# Go development service (`backend/`)

Root rules in [AGENTS.md](../AGENTS.md) also apply. Detailed rules: [Go development service standards](../.ai/specs/implemented/2026-12-04-engineering-standards.md#go-development-service).

- Keep all Go code in this module. Maintain explicit constructor wiring and validate settings at startup.
- For backend changes run `npm run check:go`. The root 100% per-file target covers statements, branches, functions and lines, but the Go gate measures statements only. Assert error outcomes, short circuits, boundaries and recovery independently and record metrics the tool does not measure.
- For service lifecycle changes run the separate Docker checks listed under [validation](../SDLC.md#validation).
- For schema and migration work follow [schema releases](../README.md#apply-a-reviewed-schema-release) and [migration checks](../README.md#check-migration-history-and-generated-queries).
