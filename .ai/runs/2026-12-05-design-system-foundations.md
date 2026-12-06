# Stage 1b design system foundations

Source doc: .ai/specs/2026-12-05-design-system-storybook.md

Goal: expose the accepted foundations in the catalog and prevent new unapproved styling.
Scope: B01–B08, P1/P2, R01/R04/R05/R06, N04 and D02/D03/D06. Preserve the light production shell, static hosting and all Stage 1a checks. Later component batches require owner review.

## Implementation plan

Ship the role hierarchy and licensed fonts, exercise the four specimens, then enforce the authored-source contract against a shrinking baseline. Verify through both browser themes, production locales, nested deployments, negative controls and independent review. The highest risks are legacy allowances hiding additions and font fallback masking delivery errors.

## Verification record

Stage 1a merge fe30a65 is the bootstrap ceiling. Four Fontsource 5.3.0 subsets total 81,580 bytes. Parser aliases retain the approved Stage 1a dependency tree while selecting age-eligible direct tools. Registry publication dates verified for all 113 additional lockfile tarballs, newest 2026-11-27. Strict clean install and full dev audit passed with zero advisories.

Full local gate passed (20 unit tests, 100% in all four coverage metrics, one integration test, six E2E cases, four stories per theme and 59 nested deployment cases). The guard rejected a seeded CSS literal, a matching baseline addition, a changed baseline over unchanged source, a stale allowance and a missing comparison revision. Review probes cover shadowed bindings, mutated maps, embedded styles and undocumented spacing. The grant for Stage 1a packages was not extended.

The independent reviewer reproduced escaped class maps, an MDX style-element omission and a missing Tailwind utility in story-only source. Focused regression tests now cover each. Layout uses the preview-only utility on a visible label. A build check compares the emitted selector in the catalog and app. Browser negative controls rejected a forced light canvas in the dark pass, an omitted invalid scan and a dark-only contrast violation (light passed, dark and aggregate failed).

Independent re-review approved implementation head 3e6bbc9 after a clean install, 17 guard probes, 100% unit coverage, integration, six E2E cases, both four-story theme passes and 60 deployment checks. All nine contributor-guide links resolved. When production adopts the secondary-text utility used by Layout, update the build isolation probe to use another catalog-only selector. Agent-browser verified a nested exercise in English, dark Polish typography at 320 × 568, keyboard correction in English and the Polish layout in the catalog manager. Screenshot evidence and exact-head CI are tracked on the PR.

## Claude review remediation, 6 December

Implementation author: `gpt-6.2-astra` (verified from the author session). The first isolated implementation reviewer also ran `gpt-6.2-astra`. Distinct-model review: [`claude-opus-5-5` on 13f58bb](https://github.com/zocimek/pudelkowo/pull/15#pullrequestreview-6209165960). The owner accepted both P2 findings, all three P3 findings and a rendered icon stroke of 2 CSS px.

The original guard accepted literal Lucide props, DOM writes, inverted role utilities, an invented token and new legacy class consumers. The revised guard checks each channel, validates the stylesheet against a separate contract fixture and counts legacy consumers by path. A two-commit negative control with a matching added baseline row fails on the second feature push, PR and local comparison; default-branch pushes select the previous tip. The production token stylesheet is unchanged.

Clean install, strict peers and full audit passed. Local verification passed 61 guard probes, 20 unit tests (100% on all four metrics), one integration test, six E2E cases, four stories per theme and 63 deployment cases. The new browser case verifies a 20 px glyph and a non-scaling 2 px stroke on every drawn path in all three engines. Exact-head re-review, CI and screenshot links are kept on the PR.

## Progress

PR: #15

### Phase 1: Foundations

- [x] 1.1 Implement shared roles and local fonts
- [x] 1.2 Complete foundation specimens and browser assertions
- [x] 1.3 Enforce tokens and revision-relative baseline

### Phase 2: Verification

- [x] 2.1 Verify builds, negative controls and accessibility
- [x] 2.2 Review the diff independently and verify browser journeys

### Phase 3: Accepted review findings

- [x] 3.1 Close presentation, semantic-role, inventory and baseline gaps and verify the rendered icon stroke
- [x] 3.2 Reproduce the reported failures, run focused regression probes and validate the full Stage 1b scope
