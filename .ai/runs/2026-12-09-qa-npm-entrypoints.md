# QA npm entry points and shared Claude Code whitelist

Goals: Route local QA through stable npm scripts that a committed `.claude/settings.json` whitelists once.
Specification: None
Status: in-progress

## 2026-12-09

Added `qa:env`, `qa:env:up`, `qa:env:down` and a Playwright-only `test:playwright`, plus `.claude/settings.json` with matching sandbox exclusions and permissions for those scripts, `test:browser`, `test:e2e` and `test:storybook`. `test:browser` stays the agent-browser wrapper, because the README and the stacked branches document it. The owner chose a committed whitelist and npm entry points on main so that stacked branches inherit them.

Verified with `npm run format`, `npm run check`, `npm run build`, JSON parsing and `--` argument forwarding. No browser or QA environment was started.

Pitfall: `PUDELKOWO_QA_URL` is still passed as an environment prefix, which a whitelist cannot match. Agents use dedicated `-c` configs in the meantime.

Remaining: commit, open the PR, wait for CI, run the Codex review.

Codex (`gpt-6.2-sol`) reviewed `d4fa345` and requested changes. P1: shared exclusions with auto-approval allow an agent to escape the sandbox through an edited script. The owner accepted that risk as maintainer, and SDLC now records the decision. P2: SDLC states that the `PUDELKOWO_QA_URL` form needs explicit approval and what happens without it. P3: the README describes single commands as a convention, not a sandbox guarantee.
Remaining: Codex re-review, CI, owner merge decision.

The Codex re-review of `671cac5` resolved P2 and P3, and confirmed P1 as an owner-accepted risk. It asked for two documentation corrections. The security-review scope now includes the code the entry points execute, and the README limits the prefix claim to `PUDELKOWO_QA_URL` and links the matcher rules.
Remaining: Codex re-review, CI, owner merge decision.
