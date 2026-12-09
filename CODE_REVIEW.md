# Project review criteria

Use these checks alongside the native code or spec review. Record concrete failures with a source location, impact and proposed correction.

## Review findings and re-review

Use this policy for code and specification reviews, including inherited findings, autofix and merge preparation. The reviewer records the disposition in the PR and the author implements accepted changes.

- **Blocker or major.** Resolve every supported finding before merge. Verify the fix or record evidence that the finding does not apply. Deferral, issue creation and risk acceptance leave a confirmed blocker or major unresolved. Request changes while one remains.
- **Minor or nitpick.** Fix a justified, in-scope finding in the current PR when the change is inexpensive and low risk. Severity alone never triggers issue creation. If an in-scope fix would be costly or risky, record the trade-off for a maintainer decision.
- **Follow-up.** File one only for justified work outside the PR's scope. Explain the impact and link existing tracking when it already covers the work.
- **Decline.** A reviewer or author may decline an unsupported suggestion, premature abstraction or stylistic preference. Give a brief reason grounded in the requirement, callers or project convention.
- **Re-review.** Compare the previously reviewed head with the current head. Verify the dispositions and trace changed fragments to affected callers, contracts and tests. Widen inspection where that impact warrants it. Run the applicable [SDLC gates](SDLC.md#pr-qa-and-merge), including [current-blob specification review](SDLC.md#specification-review).

## Review checks

- Trace a changed boundary from its typed input to validation, consumer and observable failure. Identify the current callers and requirement that justify a new shared abstraction.
- Check the unit gate and the behavioral assertions in [AGENTS.md](AGENTS.md#application-conventions) and [src/AGENTS.md](src/AGENTS.md#assembly-core). For Assembly, look for independent expected traces, both conditional outcomes and execution limits. For grading, verify exact output and fresh state per case.
- Check [protected contracts](BACKWARD_COMPATIBILITY.md) and fixtures from the previous behavior. Review affected learner flows with keyboard access, localized feedback and unavailable browser storage in mind.
- Inspect documentation describing changed behavior even when the diff contains no Markdown. Apply the technical documentation routing in [.ai/technical-documentation.md](.ai/technical-documentation.md). Verify current commands and apply the [engineering standards](.ai/specs/implemented/2026-12-04-engineering-standards.md#dependencies-documentation-and-review) to the lasting value of comments and prose.
- For a changed spec, check the [review evidence and human decisions](SDLC.md#specification-review) against the current blob. The normal pipeline verdict remains authoritative for the PR.

- For changed APIs, dependencies and configuration, check the [deprecation policy](.ai/specs/implemented/2026-12-04-engineering-standards.md#deprecated-apis-dependencies-and-configuration) against upstream guidance and the affected behavior.
- For OpenAPI toolchain changes, review the root and tool-only npm dependency graphs. Verify the updater discovers both manifests and that security audits include development dependencies in both lockfiles. Review generator updates together with regeneration and interoperability evidence.
