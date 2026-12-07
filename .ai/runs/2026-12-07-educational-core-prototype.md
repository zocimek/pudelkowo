# Educational Core prototype

Goals: Verify the guest exercise journey, observe a learner and return approved decisions to the spec in one PR.
Specification: [Educational Core](../specs/2026-12-07-educational-core-materials-and-library.md)
Status: in-progress

## 2026-12-07 · Screen map
Verified merged #49 and current main d8315e4. The owner approved four screens, eleven states and the simulation fixtures.
Checked issue criteria and design contracts. The engine requires local preparation. Chrome launch passed agent-browser doctor.
Next: build and verify the neutral discovery revision.

## 2026-12-07 · Neutral revision
Used the configured prototypes/discovery/educational-core/revision-001 path confirmed by the owner. Updated the screen map.
Passed static review and isolated Chrome journey, recovery, keyboard, history, reset and narrow layout. Evidence and hashes are in the revision.
Next: build the React prototype and verify the review controls and simulation.

## 2026-12-07 · Design-system prototype and technical QA
Built the four approved screens and connected the ignored local review engine. The Vite preview uses the existing root dependencies.
Verified the browser matrix, review operations and fixture coverage. Independent review solved all keys and identified the author field in exports; the observer instructions now cover it.
Next: collect the real observation and anonymous feedback, then present proposed changes for owner approval in the same PR.
