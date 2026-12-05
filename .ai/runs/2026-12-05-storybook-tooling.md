# Stage 1a Storybook tooling and integration

Source doc: .ai/specs/2026-12-05-design-system-storybook.md
Refs #12. Base e99ff2b. Owner authorized Stage 1a on 2026-12-05.
Status: in-progress

Deliver a nested-path static catalog with one Focus and motion input specimen, attached MDX and blocking checks of both themes. Use the existing application style entry and preserve the application build boundary.

## Owner decisions carried forward

- Apply the seven-day age, strict peer, runtime and full audit checks to each subsequent dependency, including parser packages and Lucide.
- Verify locked npm ci versus fresh resolution in 1a.
- Stage 1b must define the baseline comparison revision for pushes and local npm run check.
- Stages 3–4 must include Header in the Lab scenario and verify visual and focus order from one explicit Tab starting point.
- Stages 4–5 must include a mobile screen reader and confirm Windows availability for NVDA or record the limitation.

## Risks

Compare the existing and candidate lock audits before adopting dependencies. A new lower-severity advisory requires the owner's decision and tracked follow-up. High or critical findings block rollout.

## Dependency preflight, 2026-12-05

Node 26.13.1 and npm 11.20.0. The base full audit reported zero findings. Storybook 10.6.9 (November 25) is the newest eligible stable patch. 10.6.10 and 11.0.0–11.0.2 were published December 1–3. The five 10.6.9 Storybook pins with browser-playwright 5.1.2 and axe-core 4.14.1 resolved in an isolated strict-peer lock simulation.

The full candidate audit reports two moderately vulnerable packages. react-vite → @joshwooding/vite-plugin-react-docgen-typescript 0.7.0 → glob 13.0.7 → minimatch 10.2.6. Glob reports unbounded ignore-pattern expansion and incorrect absolute ignores with braces in the root. Minimatch reports pattern amplification and incorrect literal escaping. This is a contributor/build dependency path. The intended react-docgen configuration does not select this plugin. The age-compliant npm audit fix retained both findings. A scoped experimental override to glob 14.0.6 exceeded the plugin's declared ^13 range and still reported one low minimatch advisory (GHSA-3924-r96c-gp9w). Neither lock was adopted.

A disposable project locked glob 14.0.7 (published November 29) with the age rule disabled. With min-release-age=7, npm ci installed that exact version, while a fresh resolution of the identical manifest failed with ETARGET. Review publish dates when changing the lock; clean installation alone cannot enforce the age of locked entries.

Owner decision pending on retaining the moderate findings or re-evaluating the newer line after it qualifies. The 11.0.2 framework manifest omits the docgen-typescript plugin dependency. Re-run the full audit, strict resolution and runtime checks before selecting it.

## Progress

### Phase 1: Dependency decision

- [ ] 1.1 Compare eligible releases, strict peers, lock audits and npm ci age behavior.

### Phase 2: Catalog and gates

- [ ] 2.1 Integrate Vite, strict TS7 metadata, MDX and the interactive foundation specimen.
- [ ] 2.2 Verify checkpoint transport and inventory in required light and dark browser passes.
- [ ] 2.3 Enforce fixture isolation, nested hosting, CI and Open Mercato validation.

### Phase 3: Verification and delivery

- [ ] 3.1 Record negative probes, restored full validation and local contributor instructions.
- [ ] 3.2 Complete independent review, browser QA and publish evidence on the implementation PR.
