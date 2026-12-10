# ACC-2.4b checkout-owned account QA

2026-12-09. Base `a13789850cfce0d583fdad75354f104714d70a200e869b819bcf50c1b804cb42`. The QA service composes identity, sessions and checkout mail with pre-binder Origin, required headers, and a 16 KiB body limit. The [README recipe](../../../README.md#run-synthetic-account-qa) uses the descriptor's browser command and per-run certificate pin after independent documentation review.

Chromium 159.0.8154.6 verified the deployed UI on run `6c14a8c5250c9ce3d559db7866e9fe7d`. The preview, Go and PostgreSQL loopback ports were 51089, 51091 and 55408. PostgreSQL held one verified account, one profile, one credential, two consumed challenges and three revoked sessions after activation, trusted resume, revocation, recovery and logout. Teardown removed the owned database resources and TLS files.

Frontend checks, build, 42 standalone E2E cases, 18 shared-preview cases, 257 Storybook cases, Go checks and integration, the DB gate, and both environment lifecycle suites passed. Go measured 100% statements per covered file. Vitest measured 100% statements, branches, functions and lines. Origin, header, binder, streamed-body and startup failure outcomes were asserted separately.

Remaining: the clean-commit OpenAPI gate and the combined review in [PLAN](PLAN.md).
