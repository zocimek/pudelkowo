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

## 2026-12-09 · Second independent review

Codex (gpt-6.2-sol) on 049c350 confirmed the earlier fixes and found five more: live routes were not in `npm run check`, reference-style links were unchecked while inline-code examples failed, a `~~~` line closed a backtick fence, underlined headings had no anchors, and `%20` paths failed. Added `check:agents` to `npm run check`, checked reference definitions, stripped inline code spans, matched closing fences by character and length, collected setext headings, and decoded paths and anchors (malformed escapes are reported).
Verified: CLI probes for the broken cases fail; npm run check (now including check:agents, 100% coverage) and npm run build pass.
Remaining: none
