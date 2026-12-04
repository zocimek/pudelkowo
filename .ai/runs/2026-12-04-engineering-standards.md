# Apply engineering standards

Goals: Enforce the accepted standards in the existing application shell and its verification workflow.
Specification: [Engineering standards](../specs/implemented/2026-12-04-engineering-standards.md)
Status: done

2026-12-04 — Added lint, format, stricter indexing and switch checks, and CI. Isolated locale storage, exposed failed saves, and centralized UI tokens.
Oxlint and Prettier are MIT-licensed development tools. TypeScript alone cannot enforce Hooks or formatting; the additions require lockfile maintenance and add no browser runtime dependency.
Clean install, check, production build, six unit cases and six browser checks passed locally. Temporary violations confirmed all four targeted diagnostics.
Remaining: none for the shell. Worker execution, catalog validation and learner-data checks apply when those features ship.
