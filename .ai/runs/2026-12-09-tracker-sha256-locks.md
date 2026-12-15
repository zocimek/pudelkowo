# Accept SHA-256 object IDs in GitHub tracker locks

Goals: The GitHub tracker lock helpers accept exactly the full 40- or 64-digit lowercase hex object IDs, without weakening create-only acquisition, ownership checks or expected-SHA release.
Specification: None
Status: in-progress

2026-12-09: All four SHA checks in [github.md](../trackers/github.md) (`get-lock`, two in `acquire-lock`, `release-lock`) now use one `gh_full_object_id` helper. Its bash `[[ =~ ]]` match covers the whole value. The earlier `grep` and jq anchors matched per line, so they would accept `junk\n<sha>`. [tracker-locks.test.ts](../../tests/integration/tracker-locks.test.ts) runs the descriptor's own helpers against stubbed `gh` and `git` in SHA-1 and SHA-256 repositories. It fails on the previous descriptor (15 of 26) and passes now. Found while driving PR #67, whose repository uses SHA-256. Next: open the PR and run the gate.
