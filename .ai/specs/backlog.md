# Backlogs

## .ai/specs/product-brief.md

Backlog source: .ai/specs/product-brief.md
Last filed: 2026-12-04

### Engineering Foundations

| ID | Issue | Title | Parent | Depends on | Adopted |
| --- | --- | --- | --- | --- | --- |
| E06 | [#1](https://github.com/zocimek/pudelkowo/issues/1) | Engineering Foundations | — | — | No |
| E06-S01 | [#2](https://github.com/zocimek/pudelkowo/issues/2) | A contributor can start and verify the full-stack baseline | #1 | — | No |
| E06-S02 | [#3](https://github.com/zocimek/pudelkowo/issues/3) | A maintainer can verify a database upgrade and recover the previous application | #1 | #2 | No |
| E06-S03 | [#4](https://github.com/zocimek/pudelkowo/issues/4) | An API consumer can use one verified contract from Go and TypeScript | #1 | #2 | No |
| E06-S04 | [#5](https://github.com/zocimek/pudelkowo/issues/5) | A runtime maintainer can decide whether one Go core serves native and browser execution | #1 | #6 | No |
| E06-S04-T01 | [#6](https://github.com/zocimek/pudelkowo/issues/6) | Establish independent traces and browser performance budgets for the runtime decision | #5 | — | No |

D06 authorizes planning this batch. Before implementation, close all [independent review findings](briefs/2026-12-04-full-stack-foundations-review.md), obtain independent review of the corrected revision and Product Owner approval, and satisfy the applicable [execution specification gate](../../SDLC.md). The runtime experiment can proceed independently of the service and database after its reference traces and performance budgets are agreed.
