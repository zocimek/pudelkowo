# Project review criteria

Use these checks alongside the native code or spec review. Record concrete failures with a source location, impact and proposed correction.

- Trace a changed boundary from its typed input to validation, consumer and observable failure. Identify the current callers and requirement that justify a new shared abstraction.
- Check the unit gate and the behavioral assertions in [AGENTS.md](AGENTS.md#application-conventions). For Assembly, look for independent expected traces, both conditional outcomes and execution limits. For grading, verify exact output and fresh state per case.
- Check [protected contracts](BACKWARD_COMPATIBILITY.md) and fixtures from the previous behavior. Review affected learner flows with keyboard access, localized feedback and unavailable browser storage in mind.
- Inspect documentation describing changed behavior even when the diff contains no Markdown. Apply the technical documentation routing in [AGENTS.md](AGENTS.md#technical-documentation). Verify current commands and apply the [engineering standards](.ai/specs/implemented/2026-12-04-engineering-standards.md#dependencies-documentation-and-review) to the lasting value of comments and prose.
- For a changed spec, check the [review evidence and human decisions](SDLC.md#specification-review) against the current blob. The normal pipeline verdict remains authoritative for the PR.

- For changed APIs, dependencies and configuration, check the [deprecation policy](.ai/specs/implemented/2026-12-04-engineering-standards.md#deprecated-apis-dependencies-and-configuration) against upstream guidance and the affected behavior.
- For OpenAPI toolchain changes, review the root and tool-only npm dependency graphs. Verify the updater discovers both manifests and that security audits include development dependencies in both lockfiles. Review generator updates together with regeneration and interoperability evidence.
