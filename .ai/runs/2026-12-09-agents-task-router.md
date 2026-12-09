# Agent instruction task router

Goals: Keep root AGENTS.md to rules that apply to every task plus a routing table, move unit-only rules into src/, backend/ and prototypes/ AGENTS.md files, and fail fast when a route breaks.
Specification: None
Status: done

## 2026-12-09

Applied the no-op audit, moved technical documentation routing to [its own file](../technical-documentation.md), and split frontend, Assembly, Go and prototype rules into unit [AGENTS.md](../../src/AGENTS.md) files with `@AGENTS.md` CLAUDE.md imports. Kept the `Application conventions` heading because a spec and CODE_REVIEW.md link to it.
Added [agent-routes.mjs](../scripts/agent-routes.mjs) and `npm run check:agents`: link targets, heading anchors, line budgets (root 150, unit 120) and CLAUDE.md imports. Backticked paths are not checked because some routes are conditional.
Verified: check:agents passes on 4 files and fails on a broken probe; npm run check (100% coverage) and npm run build pass.
Remaining: none

## 2026-12-09 · Independent review

Codex (gpt-6.2-sol) found three silent misses in `check:agents`: titled links `[x](path "title")` were skipped, git-quoted non-ASCII paths dropped unit files, and discovery and exit handling sat outside the coverage gate. Fixed the link parser, switched to `git ls-files -z`, and moved discovery and exit decisions into the covered module; an empty file set now fails.
Verified: Codex's reproductions now fail the check; npm run check (100% coverage) and npm run build pass.
Remaining: none
