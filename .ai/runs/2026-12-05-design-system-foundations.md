# Stage 1b design system foundations

Source doc: .ai/specs/2026-12-05-design-system-storybook.md

Goal: expose the accepted foundations in the catalog and prevent new unapproved styling.
Scope: B01–B08, P1/P2, R01/R04/R05/R06, N04 and D02/D03/D06. Preserve the light production shell, static hosting and all Stage 1a checks. Later component batches require owner review.

## Implementation plan

Ship the role hierarchy and licensed fonts, exercise the four specimens, then enforce the authored-source contract against a shrinking baseline. Verify through both browser themes, production locales, nested deployments, negative controls and independent review. The highest risks are legacy allowances hiding additions and font fallback masking delivery errors.

## Progress

PR: #15

### Phase 1: Foundations

- [x] 1.1 Implement shared roles and local fonts
- [ ] 1.2 Complete foundation specimens and browser assertions
- [ ] 1.3 Enforce tokens and revision-relative baseline

### Phase 2: Verification

- [ ] 2.1 Verify builds, negative controls and accessibility
- [ ] 2.2 Review the diff independently and verify browser journeys
