# E09-S04 preference handoff

The owner authorized only active-profile preferences from #33. Start from the family context contract in PR #65 and revalidate the updated predecessor. Verify each commit and test before updating this record. Manual QA awaits a stable integrated head.

## PREF-1 contract

[Profile preferences v1](../../../contracts/profile-preferences/v1/README.md) defines the typed GET/POST wire shape, context headers, activity marker, storage ownership, and localized UI recovery rules. The additive generation-1 migration leaves existing profiles unset. UI work can follow the frozen contract. Service wiring and PostgreSQL verification depend on the committed FAM-2 learner transaction.
