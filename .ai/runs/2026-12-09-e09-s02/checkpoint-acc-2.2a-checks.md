# ACC-2.2a synthetic test mail

2026-12-09. Implemented the checkout-local spool and the [QA mailbox instructions](../../../README.md#read-synthetic-account-mail-during-qa). Delivery IDs make retries idempotent while the corresponding files remain in the mailbox. Account handlers can use the package once explicit QA wiring is in place.

`npm run check:go`, ten focused race runs, and the Git ignore check passed. Every spool function reached 100% statement coverage. Go does not report separate branch or line percentages. Focused tests cover short circuits, permission and partial-write failures, concurrent retries, and recovery.

Remaining: none for the spool. ACC-2.2 handler integration and ACC-2.4 browser QA remain in [PLAN](PLAN.md).
