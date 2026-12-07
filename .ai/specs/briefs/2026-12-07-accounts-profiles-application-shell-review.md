# Accounts, Profiles & Application Shell review

[Specification](../2026-12-07-accounts-profiles-application-shell.md). Author model gpt-6.2-astra and independent reviewer model gpt-6.2-sol were identified from their respective turn metadata. The reviewer received the file path in a fresh context. Evidence concerns the written specification.

| Git blob | Verdict and disposition |
| --- | --- |
| e8b589e123ee42c2ca05422441d1dbd9d16a52f25c5b5be63476edf47f549185 | Revise. Bound manager authority to transient proof, detailed offline logout and denied storage, moved password selection into the mailbox holder's verification ceremony and distinguished learner language settings from account settings. |
| 3cd07eb642a57846c72d2c04c245300984ff7c4f2773efbbf6f584ce7c7f3e8a | Revise. Removed cookie mutation from all logout responses and added the delayed acknowledgement after replacement login case. Clarified scope of manager settings. |
| 893f2ea3bd3664a7cf47ef899bddbff0bd5deaac7da683dc491e9c63ed80a560 | Approve. All material findings resolved. The subsequent owner walkthrough selected trusted learner-only resume and immediate guest access with an incomplete-logout warning. |
| 8e39d448c43cad7f1025ebf79ab06a6565503dd8995f99fc07f73a51bf5e4776 | Approve after owner walkthrough. The reviewer verified trusted learner-only restoration, loss of untrusted access on cold start/full reload, immediate memory cleanup, guest warning, reconnect retry and preservation of the resolved session race. No material findings. |

The owner selected the two walkthrough behaviors. The entire specification remains proposed pending owner disposition. Public Q05/Q06 policy is outstanding.
