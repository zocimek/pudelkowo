# OpenAPI interoperability specification review

Reviewed file: [Verify OpenAPI interoperability before publishing the first API contract](../2026-12-05-openapi-toolchain-interoperability.md)

Author: Codex, GPT-6 family. The exact author model ID is unavailable. The owner confirmed the single HTTP fixture scope at the skeleton gate. The evidence below covers design and upstream source inspection. The toolchain experiment and dialect decision belong to implementation after issue #2.

| Git blob (repository SHA-256) | Fresh-context reviewer selected by runner | Verdict and disposition |
|---|---|---|
| ecf6d1382823f5511673a3b37a0ede8ccaf5687db0e6cf904b56b581ea12c466 | gpt-6.2-astra | Request changes. In-place regeneration could erase the deliberately stale Go/TS outputs. A 3.0.3 fallback compared with committed 3.1 outputs could fail despite reproducible generation. |
| ddcd62e4781cceb7d519a08268d8ce15855467cdbc0e51d4080837c321b69cc1 | gpt-6.1-sol | Approve on content. The revised gates preserve immutable candidate inventories, regenerate separately, and test 3.0.3 against its own snapshot. No material findings on scope, wire outcomes or the four issue criteria. |

Formal distinct-model evidence is pending under [SDLC](../../../SDLC.md#specification-review). The PR is ready for independent review and owner consideration. Neither dialect has runtime acceptance evidence yet.
