# Technical documentation

Use the named skill from the current host's installed catalog when available. Keep product briefs, specs, run state, PR reports, release notes and QA evidence in the owning workflow's format.

| Reader needs | Local skill |
| --- | --- |
| An accurate README, setup guide, user guide or reference | `documentation` |
| An overview of the implemented runtime or its boundaries | `architecture-docs` |
| Review of a consequential, unresolved choice with real alternatives | `rfc` if a separate proposal adds value beyond the spec |
| A durable record of a human decision and its stated rationale | `adr` |
| A repeatable operational procedure with verification and recovery | `runbook` |
| An account of an actual incident supported by records | `postmortem` |
| Independent verification of technical documentation affected by a diff | `documentation-review` |

If a selected skill or its reviewer is unavailable, state that briefly and complete the same work with public repository evidence. Identify the reader, update the existing source of truth, distinguish observed from proposed behavior, and verify material claims against code, tests or a confirmed human decision. For operational instructions check commands, expected outcomes and recovery. Have a separate reviewer check the affected document against those sources and record material findings or a clear pass. The spec review and CI gates apply on both paths. Local helper installation details belong outside shared reports.
