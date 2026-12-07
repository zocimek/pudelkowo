# D09 — Local-first autosave

Date: 2026-12-07. Owner: Product Owner. Status: active. Review when persistence, shared-device protection or Q06 policy changes. Changes require an owner-approved superseding entry.

Learners can leave and return without remembering a Save action. Automatically checkpoint changed Assembly programs, answers, started activities, results, completions and preferences within a few seconds wherever local persistence is permitted and available. Guests save locally. Signed-in learners also synchronize to their authorized profile. Keep offline learning available and distinguish a local commit from server acknowledgement. Do not sync execution steps, box values, full traces or unchanged records.

Until Q06 is resolved, unsent private changes on untrusted devices live solely in page memory and can be lost when the page closes or refreshes. Trusted local storage requires appropriate shared-device protection. Show the actual recovery boundary. Failed saves, reauthentication and conflicts requiring action must remain discoverable. Q06 governs retention and erasure of private copies.

The [account and shell contract](../../2026-12-07-accounts-profiles-application-shell.md#contract-for-future-consumers) defines the security boundary. Existing stories #28, #33 and #35 own persistence and sync. The future Assembly Laboratory specification owns draft behavior. This decision describes intended product behavior.

[Owner decision on local-first autosave](https://github.com/zocimek/pudelkowo/pull/53#issuecomment-7481733534) · [Owner clarification of the untrusted-device boundary](https://github.com/zocimek/pudelkowo/pull/53#discussion_r4825170476)
