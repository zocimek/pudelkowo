# Check out SHA-256 commits in Actions

Goals: Restore hosted verification on the published repository.
Specification: None
Status: done

2026-12-04 — Job 145347590049 failed fetching its 64-digit event commit during checkout. Updated checkout to v6, which gained SHA-256 initialization in v6.0.3.
Remaining: verify the replacement run through E2E on GitHub.

2026-12-04 — [Hosted verification](https://github.com/zocimek/pudelkowo/actions/runs/47421266809) passed checkout, the full validation gate, coverage upload, production build and E2E.
Remaining: none.
