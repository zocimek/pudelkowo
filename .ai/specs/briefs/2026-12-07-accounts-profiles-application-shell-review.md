# Accounts, Profiles & Application Shell review

[Specification](../2026-12-07-accounts-profiles-application-shell.md). Author model gpt-6.2-astra and independent reviewer model gpt-6.2-sol were identified from their respective turn metadata. The reviewer received the file path in a fresh context. Evidence concerns the written specification.

| Git blob | Verdict and disposition |
| --- | --- |
| e8b589e123ee42c2ca05422441d1dbd9d16a52f25c5b5be63476edf47f549185 | Revise. Bound manager authority to transient proof, detailed offline logout and denied storage, moved password selection into the mailbox holder's verification ceremony and distinguished learner language settings from account settings. |
| 3cd07eb642a57846c72d2c04c245300984ff7c4f2773efbbf6f584ce7c7f3e8a | Revise. Removed cookie mutation from all logout responses and added the delayed acknowledgement after replacement login case. Clarified scope of manager settings. |
| 893f2ea3bd3664a7cf47ef899bddbff0bd5deaac7da683dc491e9c63ed80a560 | Approve. All material findings resolved. The subsequent owner walkthrough selected trusted learner-only resume and immediate guest access with an incomplete-logout warning. |
| 8e39d448c43cad7f1025ebf79ab06a6565503dd8995f99fc07f73a51bf5e4776 | Approve after owner walkthrough. The reviewer verified trusted learner-only restoration, loss of untrusted access on cold start/full reload, immediate memory cleanup, guest warning, reconnect retry and preservation of the resolved session race. No material findings. |
| 23eee07ae9cf3e9983f5d53b7b857dc56c29ba7905aa7501b980a45d2d974d32 | Fresh reload comparison review requested a direct service check with a valid cookie but missing live-page proof, including session discovery. |
| 049971759664c078f63ff197755c5e3f4f53009bc35fa83bc0738a84e87368aa | Approve after revision. Added service denial and identity non-disclosure, a live authorized tab as positive control and expiry/revocation checks. Author gpt-6.2-astra and reviewer gpt-6.2-sol verified their respective turn metadata. |

## Owner walkthrough (grill-me)

| Handoff scenario | Owner disposition |
| --- | --- |
| Another person opens a trusted browser after the learner leaves | Trust is opt-in. Warn about exposure of the last learner. With a valid session, resume only the selected learner. Require fresh proof for management and sibling access. |
| A shared device goes offline and refuses durable storage during exit | Clear live private state immediately, allow guest learning, keep an incomplete-logout warning visible and retry on reconnect. Explain the limits across tabs and restart. |

The owner subsequently accepted the overall direction and requested a second comparison of untrusted-device reload behavior before final sign-off. The current recommendation preserves the cold-start privacy boundary, including the cost of signing in after a full refresh. Public Q05/Q06 policy and implementation gates remain outstanding. Merge requires explicit authorization for the current PR head.
