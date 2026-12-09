# QA npm entry points and shared Claude Code whitelist

Goals: Route local QA through stable npm scripts that a committed `.claude/settings.json` whitelists once.
Specification: None
Status: in-progress

## 2026-12-09

Added `qa:env`, `qa:env:up`, `qa:env:down` and a Playwright-only `test:playwright`, plus `.claude/settings.json` with matching sandbox exclusions and permissions for those scripts, `test:browser`, `test:e2e` and `test:storybook`. `test:browser` stays the agent-browser wrapper, because the README and the stacked branches document it. The owner chose a committed whitelist and npm entry points on main so that stacked branches inherit them.

Verified with `npm run format`, `npm run check`, `npm run build`, JSON parsing and `--` argument forwarding. No browser or QA environment was started.

Pitfall: `PUDELKOWO_QA_URL` is still passed as an environment prefix, which a whitelist cannot match. Agents use dedicated `-c` configs in the meantime.

Remaining: commit, open the PR, wait for CI, run the Codex review.
