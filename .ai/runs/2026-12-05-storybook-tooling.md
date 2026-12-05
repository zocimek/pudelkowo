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
