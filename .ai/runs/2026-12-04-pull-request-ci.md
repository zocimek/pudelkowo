# Pull request verification

Goals: Enforce meaningful unit coverage, verify the integrated browser shell and document local browser checks.
Specification: [Engineering standards](../specs/implemented/2026-12-04-engineering-standards.md)
Status: done

2026-12-04 — Added per-file unit coverage, reports, integration checks and a local agent-browser session to the existing PR workflow and development tools.
Clean install, format, lint, types, 20 unit cases, one integration case, production build and six browser checks passed locally. A temporary untested source file failed the coverage gate as expected.
Verified language switching and navigation with agent-browser. GitHub-hosted execution remains unverified.
Remaining: none.
