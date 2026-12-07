# Capability: design-system-catalog

Contributors can inspect shared learner UI and exercise its interaction states.

## Requirement: Inspect shared learner UI in context

The catalog SHALL expose the documented components and patterns with executable locale, theme and accessibility examples.

### Scenario: Inspect a presentation state

- WHEN a contributor opens a synthetic Learning or Lab example and selects a locale and theme
- THEN the example renders the shared production components with corresponding labels and roles and preserves keyboard access through its advertised action.

### Scenario: Explain a step on a short phone

- WHEN the contributor activates Step on the synthetic first-step or branch fixture at 320 × 568
- THEN the default view identifies the executed instruction, change or chosen destination and next instruction together, with the next row programmatically marked.

Source: .ai/specs/2026-12-05-design-system-storybook.md
