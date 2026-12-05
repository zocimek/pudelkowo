# Stage 1a Storybook tooling and integration

Source doc: .ai/specs/2026-12-05-design-system-storybook.md
Refs #12. Base e99ff2b. Owner authorized Stage 1a on 2026-12-05.
Status: complete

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

## Candidate comparison, 2026-12-05

The owner retained the seven-day policy, declined new advisories and out-of-range overrides, and permitted an age exception solely in disposable Storybook 11 experiments. All candidate resolutions started from copies of the base manifest and lock. No experimental lock is a delivery artifact.

| Stable releases | Strict peers and full audit including development dependencies |
| --- | --- |
| Through 10.6.0 | Registry manifests for the complete five-package set rule out the current Vite 8.4.0 or Vitest 5.1.2 peer. Earlier releases lacking the Vitest addon also fail the integration requirement. |
| 10.6.1 | Seven-day strict resolution passed. Full audit reported two critical packages (storybook and addon-vitest) and two moderate (glob and minimatch). |
| 10.6.2 through 10.6.9 | Independently resolved all eight pins with their matching addons, strict peers and the seven-day limit. Each full audit reported two moderate packages, glob and minimatch. No runtime test can clear this gate. |
| 10.6.10 | The five pins reach seven days on December 8 at 10:33:31.390 CET. The framework still declares the same docgen-typescript plugin range. Only registry metadata was checked. |
| 11.0.0 | December 8 at 16:23:53.064 CET. Strict peers, full audit (zero) and the isolated browser proof passed. |
| 11.0.1 | December 9 at 13:05:30.904 CET. Same checks passed. |
| 11.0.2 | December 10 at 14:03:31.590 CET. Same checks passed. Preferred candidate for a fresh policy-compliant resolution. |

Times use the latest npm publish timestamp across storybook, react-vite, addon-docs, addon-a11y and addon-vitest, plus seven days. They are eligibility times for the release set. To model each 11.x cutoff, resolve with npm 11.20.0, strict peers and a registry publication ceiling one millisecond after that set's last publication. Pin the five matching Storybook packages, browser-playwright 5.1.2, axe-core 4.14.1 and react-docgen 8.0.4. Each cutoff lock selects flatted 3.5.1 within its declared range. An unrestricted 11.0.2 probe selected flatted 3.6.1, which qualifies only on December 11 at 20:07:31.532 CET. Re-resolve from main with the actual age gate and repeat the full audit before adopting any set.

For each 11.x cutoff lock, clean strict npm ci, strict TypeScript 7.0.2 and the static build passed on Node 26.13.1 with React 19.3.1 and Vite 8.4.0. The installed framework omits the vulnerable plugin chain. Set features.docgenServer to false and typescript.reactDocgen to react-docgen with the explicit direct parser. Storybook warns that builder docgen is deprecated for removal in 12. The default 11.0.2 server docgen warned about the missing TS7 compiler API.

Chromium opened the static manager under /probe/ and rendered attached MDX. ArgTypes contained label and inherited disabled. Changing the text and boolean Controls updated the accessible name and disabled state in the embedded canvas; Reset restored both defaults. Vitest browser passed one interactive input story per release. The reporter observed initial, invalid and recovered axe checkpoints with zero violations and zero incomplete results, plus the addon's passing final scan. These are dependency probes. The full Stage 1a two-theme gate, negative controls and CI verification remain implementation work.

## Owner authorization and selected dependency graph

The [owner decision recorded on PR #13](https://github.com/zocimek/pudelkowo/pull/13#issuecomment-7439273939) supersedes the earlier wait. The one-time exception covers the exact 11.0.2 cutoff graph. The selected lock is byte-identical to the verified graph with flatted 3.5.1. The repository config sets seven days and strict peers for future resolutions. Clean install, full audit and npm ls --all passed. See the [complete registry timestamp inventory](https://github.com/zocimek/pudelkowo/pull/13#issuecomment-7439284243). Review the docgen migration before a future Storybook 12 upgrade.

## Verification evidence

The resolved Vite build lists one react-babel transform, one Tailwind scan and one Tailwind build generator. Production source discovery stays scoped to src. The catalog uses the shared role definitions and its own fixture stylesheet.

| Isolated negative probe | Observed outcome before restoration |
| --- | --- |
| Remove inherited disabled from ArgTypes | TypeScript 7 exited 1 with TS2741 naming disabled. |
| Remove only the invalid-state scan | Vitest ran the story in each theme. The reporter listed initial and recovered, required invalid, and failed the aggregate. |
| Add an unnamed button to the dark canvas | Light passed. Dark reported button-name with its node selector at initial; the aggregate exited 1. |
| Set story a11y.test to todo | Both themes rejected the local override. |
| Give the reporter an empty built index | Both tests ran, then the inventory assertion failed. |
| Import the fixture via a relative path from src | Oxlint exited 1 and named the offending import. |
| Copy the catalog sentinel into dist | The deployment check failed with the production file path and passed after its removal. |

After restoration, the local configured gate passed: formatting, lint, TS7, 100% unit coverage, integration, production build, six application E2E cases across three engines, both complete theme runs and six nested deployment checks. The dark Polish short-phone journey preserved keyboard focus through recovery. Exact-head independent review, screenshots and hosted CI are tracked on [PR #13](https://github.com/zocimek/pudelkowo/pull/13).

The independent implementation reviewer approved 9ad3734 after a clean install and all three Open Mercato commands. The [browser QA evidence](https://github.com/zocimek/pudelkowo/pull/13#issuecomment-7439383899) includes both screenshots. The owner requested draft delivery and retains the merge decision.

## Claude re-review corrections, 2026-12-05

[Review 6205241829](https://github.com/zocimek/pudelkowo/pull/13#pullrequestreview-6205241829) superseded the previous implementation approval. The owner retained light production surfaces until the shell migration. The dependency graph is unchanged; the scope of the existing age exception remains recorded for the owner's merge decision.

- P1 reproduced on the built app under a dark OS preference in Chromium, Firefox and WebKit. Axe identified the language control and section copy. The production root now selects light explicitly. All six browser/scheme combinations passed the nested deployment contrast scan with zero violations or incomplete findings.
- P2 reproduced by importing the catalog stylesheet into the production entry. The CSS marker check named the leaking production asset and exited 1. Removing the temporary import restored the passing gate. The static catalog must contain the marker in emitted CSS.
- The common checkpoint verifies the rendered canvas against the requested theme at initial, invalid and recovered. Both test passes use the opposite OS preference. Temporarily forcing the dark preview to use light failed at its initial checkpoint.
- After restoration: clean strict install, full audit (zero), peer tree, configured checks, production build, six application E2E cases, both theme passes and 13 deployment checks passed. The final review and CI status are tracked on [PR #13](https://github.com/zocimek/pudelkowo/pull/13).

### Follow-up on the correction diff

Claude [requested two follow-ups](https://github.com/zocimek/pudelkowo/pull/13#pullrequestreview-6205301464). The deployment matrix now includes both the app root and the legacy exercise route with network checks, in both system schemes across all three engines. The browser test config injects a required expected theme independently of the preview globals. Removing that injected value failed both runs at the initial checkpoint. The production light pin lives in the application stylesheet; the preview sets its scheme explicitly. Restored validation includes 19 nested deployment tests.

## Progress

### Phase 1: Dependency decision

- [x] 1.1 Compare eligible releases, strict peers, lock audits and npm ci age behavior.

### Phase 2: Catalog and gates

- [x] 2.1 Integrate Vite, strict TS7 metadata, MDX and the interactive foundation specimen.
- [x] 2.2 Verify checkpoint transport and inventory in required light and dark browser passes.
- [x] 2.3 Enforce fixture isolation, nested hosting, CI and Open Mercato validation.

### Phase 3: Verification and delivery

- [x] 3.1 Record negative probes, restored full validation and local contributor instructions.
- [x] 3.2 Complete independent review, browser QA and publish evidence on the implementation PR.
