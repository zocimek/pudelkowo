# AlgoLab design system v2

Goal: Choose a visual language for independent learning across Academy, Lab and accounts, then migrate the existing catalog in one PR.
Source doc: [Assembly Laboratory](../specs/2026-12-07-assembly-laboratory.md), [Accounts, Profiles & Application Shell](../specs/2026-12-07-accounts-profiles-application-shell.md), [Educational Core](../specs/2026-12-07-educational-core-materials-and-library.md).
Status: in-progress

Compare the existing application, catalog and PR #52 to the three supplied studies in a browser. Use matched scenes and hand-derived data. The owner chooses the palette, typography, direction and target-size changes at Gate A. Existing decisions remain authoritative pending that choice. Private data policy and disputed interpreter semantics retain their existing owners.

Gate A handoff: [comparison and owner decisions](../design/v2/README.md). Local evidence includes 144 baseline observations, 192 proposal layout checks, 12 interactive journeys and eight matched screenshot boards. Continue at 1.2 after the owner responds.

## Progress
PR: #55

### Phase 1: Compare and choose

- [x] 1.1 Audit the three surfaces, inspect the course and visual references, and verify three rendered alternatives — 48fe5c5
- [ ] 1.2 Record the owner's Gate A decision

### Phase 2: Migrate and document

- [ ] 2.1 Update foundations, guards, components and screen compositions in the existing Storybook after approval

### Phase 3: Verify and hand off

- [ ] 3.1 Verify the technical and browser gates, run the fresh-agent experiment and resolve independent review
- [ ] 3.2 Report lesson checklist evidence, migration plan for PR #52 and current HEAD for owner acceptance
