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

The owner subsequently accepted the overall direction and requested a second comparison of untrusted-device reload behavior before final sign-off. That review recommended the cold-start boundary. The owner subsequently chose cookie-only learner access in D08. Public Q05/Q06 policy and implementation gates remain outstanding. Merge requires explicit authorization for the current PR head.

## Claude Opus review dispositions

Claude Opus 5.5 requested changes on [the original spec](https://github.com/zocimek/pudelkowo/pull/53#pullrequestreview-6219998087) at c3cdb1c, blob 8e39d448, and [the reload comparison](https://github.com/zocimek/pudelkowo/pull/53#pullrequestreview-6220236930) at 01fdefc, blob 04997175. Both GitHub reviews were attached to 01fdefc. The second review accepted the disclosure of the reload cost and retained the findings below.

| Finding (inline discussion ID) | Disposition in this revision |
| --- | --- |
| Major, learner proof and two-tab switch (4824516025, 4824516034), owner decision (4824516043) | Adopted the cookie-only learner contract in D08 and the spec. Both tabs share the authorized active context. Fixed 30-minute idle and eight-hour absolute deadlines, excluded polling, and specified before/at-boundary checks. |
| Manager elevation alternative | Declined a session-wide timestamp alone because another tab or restored browser with that cookie could immediately manage siblings. Kept one scoped tab-memory bearer with server expiry, replacement, context-version binding and atomic invalidation. Sensitive changes verify the password at execution. |
| Minor 1, offline exit (4824516051) | Probe durable storage before offering trust. Cover storage loss after login, both restore windows, immediate guest use, durable suppression when available and retries without replacing a newer cookie. |
| Minor 2, Delta (4824516062) | Added archiveable WHEN/THEN cases for restored sessions, expiry, lost manager proof, BFCache, offline and incomplete exit, and delayed acknowledgement. Retained the original isolation and recovery scenarios. |
| Minor 3, abuse controls (4824516077) | Bound email sends per address and client, test backoff and cooldown for password attempts, and preserve the learner's current work after failed confirmation. |
| Minor 4, tracker drift (4824516085) | Marked the four existing issue updates pending final owner approval in the backlog. #31/#32/#33/#36 need D08, #32 needs authorized-manager terminology and #33/#36 need slice-specific dependencies. The tracker changes are explicitly gated. |
| Minor 5, trust lifecycle (4824516096) | Only the credential holder can opt in at authentication. Added password-confirmed revocation of other sessions and a direct denial test for learner trust elevation. |
| Minor 6, BFCache (4824516106) | Conceal private DOM and discard elevation at pagehide. On persisted pageshow recheck pending exit, session and context before any private rendering. Preserve public learning on failure. |
| Nit, audience provenance (4824516114) | Linked D08 alongside D02 in the brief's audience statement. |

Independent delta review of blob `c955b250b183ae8128ea1b69584efa518c445a97344adc3b0690c545e19bff27` against 01fdefc: **approve**, no material findings. Author `gpt-6.2-astra` and fresh reviewer `gpt-6.2-sol` verified their own turn metadata. The reviewer checked the two Opus reviews, the use of a management proof instead of a session-wide timestamp, the session and privacy cases in the Delta, D08 and pending tracker alignment. Local repository checks passed, including 12 E2E and 94 Storybook cases. These checks cover the existing application; this proposal adds no implementation.

## Local learning activity and autosave

[Opus incremental review](https://github.com/zocimek/pudelkowo/pull/53#pullrequestreview-6220528897) of 8729805 / c955b250 accepted all earlier dispositions. The changes below address the new review only.

| Discussion | Disposition |
| --- | --- |
| [HIGH: local learner activity](https://github.com/zocimek/pudelkowo/pull/53#discussion_r4824752417) | Option A. Direct private reads and writes count. A visible input-driven, throttled signal covers local learning. Background work stays passive. Future saves are scoped to the owning account and profile. |
| [Expiry scenario](https://github.com/zocimek/pudelkowo/pull/53#discussion_r4824752433) | Shell Delta covers 29:59/30:00, active study beyond 30 minutes, private reads, polling, two-tab throttle, expired/revoked signals, absolute and management deadlines and offline return. Persistence tests belong to future consumers. |
| [LOW: cookie prefix](https://github.com/zocimek/pudelkowo/pull/53#discussion_r4824752444) | Required __Host-session in both modes. Secure, root path and host scope follow the prefix. HttpOnly and SameSite remain explicit controls. |
| [D08 owner confirmation](https://github.com/zocimek/pudelkowo/pull/53#discussion_r4824752450) | Verified the published [Owner confirmation of D08](https://github.com/zocimek/pudelkowo/pull/53#discussion_r4825170476) and linked it from D08. |

The initial independent review requested clarification of replay after reauthentication and of the volatile buffer at logout. The revised contract checks the original account/profile, rebinds eligible passive replay to the new authorized session/version, and checks its original base revision. Cancelling exit preserves volatile work; confirmed exit clears it after warning. Q06 governs durable private copies.

Author: gpt-6.2-astra. Fresh reviewer: gpt-6.2-sol (own turn metadata). Initial blob f9c0c3a4fde2e81d053283d43caafdc27e4a61d5b6dc6a4a4fb70c3b4a361c32: request changes on those two points. Revised blob 0ebef2d2c16fe80890fd4fa3e1608d0daf58e6a9ecef037e3848604cce2d234b: **approve**, no remaining findings in the reviewed change. The author subsequently verified the published [Owner confirmation of D08](https://github.com/zocimek/pudelkowo/pull/53#discussion_r4825170476) and [Owner decision on local-first autosave](https://github.com/zocimek/pudelkowo/pull/53#issuecomment-7481733534) directly on PR #53. Adding those sources left the reviewed specification blob unchanged. Claude Opus subsequently approved this blob with the three comments below. Local check, 12 E2E and 94 Storybook tests passed.

## Opus review of the activity and autosave contract

[Claude Opus 5.5 approved](https://github.com/zocimek/pudelkowo/pull/53#pullrequestreview-6221347803) the specification at HEAD `6a528d4`, blob `0ebef2d2c16fe80890fd4fa3e1608d0daf58e6a9ecef037e3848604cce2d234b`, with two minor findings and one nit.

| Discussion | Disposition |
| --- | --- |
| [Minor: private request marker](https://github.com/zocimek/pudelkowo/pull/53#discussion_r4825408367) | Named the optional OpenAPI header `Learner-Activity: interactive`. Retries, reauthentication replay and background sync omit it. The contract test compares an unmarked successful private read against the marked read and checks server last activity. |
| [Minor: untrusted buffer on reauthentication](https://github.com/zocimek/pudelkowo/pull/53#discussion_r4825408376) | Required same-document reauthentication for passive replay to the same account/profile. A successful mismatched sign-in discards the buffer without prompting before rendering the new context. The A-to-B test checks removal. |
| [Nit: trusted-device protection](https://github.com/zocimek/pudelkowo/pull/53#discussion_r4825408386) | Named Q06 as the approval gate for the protection and lifecycle of private local checkpoints on trusted devices. Q05 and Q06 remain open. |

Independent incremental verdict for spec blob `8983d011109cd777e628200c96c134eff3628531c791a40cfd08f1f4df45c72d`: **approve**. Author `gpt-6.2-astra` and reviewer `gpt-6.2-sol` verified their own turn metadata. All three dispositions verified with no new findings in the revised scope.
