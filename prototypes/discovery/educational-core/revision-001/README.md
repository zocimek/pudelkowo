# Explore a scenario · revision 001

Open index.html directly. A Polish-speaking guest can enter the library, a scenario or an individual question. Use the review disclosure to switch inventory or reset all responses. This offline flow uses fictitious data in memory.

The Product Owner approved the [screen map](../../../educational-core/screen-map.md) and this simulation boundary on 2026-12-07. The [brief](../../../../.ai/specs/product-brief.md) owns active R01/R05/R06 (free guest access, optional content and order, Polish-first use), D02/D03/D06 (build alongside research, original shared scenarios, delivery batches) and N02/N04 (creator and advanced surfaces excluded). Changes require the owner's superseding decision. The revision covers the reasoning portion of the flow. Programming and persistence have separate delivery stories.

[ASSUMPTION] A1. Trays of three counters and a three-digit lock provide enough context to exercise forward, inverse and exact questions. Observe a learner using the design-system prototype to check whether the wording works. No synthetic panel was supplied. The English UI and themes belong to the subsequent prototype.

## Browser observations

Static inspection found local fragment links, prevented form submission, no external assets, storage or network calls. agent-browser 0.45.0 opened the local file in isolated Chrome at 320 × 568. The following actions produced the expected outcomes. The session was closed.

| Action | Observed outcome |
| --- | --- |
| Tab from the library heading and press Enter | Visible focus on the scenario link, then focus on the scenario heading. [Library](evidence/library.png) |
| Open inverse, check empty input, an expression, and 8 | Entry, integer-format and retry messages. [Format](evidence/format.png) |
| Open context, check padded signed seven, switch to total, check 12 and reopen inverse from library | Worked example visible, success retained across entry points. [Checked](evidence/success.png) |
| Use browser Back/Forward, then reload | Correct destinations, checked response restored before reload and cleared after reload. |
| Check lock with 7, 008 and 007 | Width guidance, retry and success respectively. |
| Switch to empty library, minimal scenario and missing fragment; recover and reset | Empty message, omitted example, library recovery and fresh lock attempt. [Recovery](evidence/recovery.png) |

These checks verify the interaction. The child observation is pending.
