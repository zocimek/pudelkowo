# E09-S04 preference handoff

The owner authorized active-profile preferences from #33. PREF-1 uses the committed FAM-2 learner transaction from the integrated PR #65 predecessor. Browser UI and manual QA continue under PREF-2 and PREF-3.

## PREF-1 contract

[Profile preferences v1](../../../contracts/profile-preferences/v1/README.md) defines the typed GET/POST wire shape, context headers, activity marker, storage ownership, and localized UI recovery rules. The additive generation-1 migration leaves existing profiles unset. UI work can follow the frozen contract at `6abe5f8adeb5d508c728fa25c15224429b80c8c9d1f3041a171bd103041d9c4c`. The integration merge kept that commit and moved the unpublished migration to `20261209000300` after family account security.

The preference callback receives the live account and profile under FAM-2 authorization and commits its write with any qualifying activity. PostgreSQL tests proved a stale writer waits behind a switch and fails, a deferred commit failure rolls back the saved language and activity, and a passive retry saves successfully. The upgrade retained existing access and enforced profile ownership. Unit cases exercise valid and rejected input, unset and saved data, database errors, and access middleware short circuits.
