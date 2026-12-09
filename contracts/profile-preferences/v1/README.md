# Active profile preferences v1

The shell uses the [OpenAPI contract](openapi.yaml) and [generated TypeScript types](../../../src/api/profile-preferences/generated/schema.ts) for the learner selected in the live access session. Requests go to the same-origin `/api/v1/access/profile/preferences` endpoint with the access cookie and `X-Session-Instance`, `X-Context-Version` and `X-CSRF-Token` from the current individual or family access result. The request has no account or profile target. A hash route can open settings, but only the service's active learner context determines their owner.

| Operation | Input | Successful result |
| --- | --- | --- |
| GET | Context headers | `200 {}` when unset, otherwise `200 {"locale":"en"}` or `200 {"locale":"pl"}` |
| POST | Context headers, same-origin Origin, and JSON `{"locale":"en"}` or `{"locale":"pl"}` | `200` with the committed locale |

- Read with `Learner-Activity: interactive` when the learner opens their settings. Send it on the first save of a new language choice. Omit the header on boot, tab revalidation, automatic requests and all retries. A successful current-context interactive operation can renew idle time.
- Fall back to the current guest locale when the authorized preference is unset. Keep guest language under `pudelkowo-language`. Private saves never update that key. Restore the guest locale on leaving private access.
- Keep pending, saved and failed states in the current document. Snapshot the session instance and context version for each request, retire pending requests on context handoff, and discard late results and superseded save acknowledgements. Retry only an edit still current for that learner, with the activity header omitted.
- Hide private preference state on `401 session_required` or `403 csrf_rejected`. A missing active learner uses the same `401` response as an expired or revoked session. On `409 context_changed`, rediscover before rendering or sending another request. A transient failure leaves the last confirmed locale and allows a passive retry. Codes in problem responses can expand. Use generic localized error feedback for unknown codes.

Successful and failed responses are private and non-cacheable. The [additive migration](../../../backend/db/migrations/20261209000300_profile_preferences.sql) starts every existing profile unset and keeps generation 1. Roll back the service while retaining the table and saved preferences. The [native plan](../../../.ai/runs/2026-12-09-e09-s04-preferences/PLAN.md) tracks service and browser verification.
