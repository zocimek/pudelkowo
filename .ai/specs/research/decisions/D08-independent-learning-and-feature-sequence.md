# D08 — Independent learning and the next two feature specifications

Date: 2026-12-07. Owner: Product Owner. Status: active. Refines D02, D04 and D06.

Use AlgoLab in product design. A formal repository, domain or public identifier change requires a separate decision. Design primarily for independent mathematics, logic, algorithms and programming. Start with primary-school material, and allow future secondary-school collections. Keep the visual language clear across ages. The owner wants light, private recognition of learning.

Guests can start immediately. A parent can help informally. An eligible older learner can use an individual account. Optional family accounts provide separate profiles and shared access management. Q05 and Q06 remain open with their current owners.

Write Accounts, Profiles & Application Shell first and Assembly Laboratory second. Use both to inform the design-system revision. Keep D06's engineering dependencies and per-story readiness gates. Academy, synchronization, training and recognition retain their prior scope and await detailed specification. This direction records owner intent. The interview evidence and untested assumptions in the brief retain their prior status.

The owner selected verified email and password, short-lived one-use email recovery and an optional persistent session on a trusted device. Family profiles have no required email. A family learner can study within the active profile and leave for guest use. Returning to the picker or entering management requires server-enforced password confirmation within the same family session. Individual accounts have no family lock. Sensitive operations require fresh authentication and authorization. Keep account identity independent of credential type for future OIDC or passkeys.

At the post-review walkthrough the owner approved resuming the last learner on an explicitly trusted device with a valid session and a shared-device warning at opt-in. Manager powers still require fresh proof. Untrusted access ends with the browser session. Offline exit immediately clears private memory and admits the guest. Keep an incomplete-logout warning and retry automatically on reconnect while the app runs. Denied storage leaves no guarantee across restart or other tabs.
