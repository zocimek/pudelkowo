# Assembly reference traces and browser budgets

2026-12-05 · E06-S04-T01 · Owner accepted the reference and evaluation criteria · No measurements.

For the Product Owner and runtime reviewer. R04 requires documented behaviour. D06 permits this decision before service or database work. The selected reference covers the operations below. The wider Q02 and the implementation gates remain open. [Product brief](../product-brief.md) · [Research index](README.md) · [Foundations](../2026-12-04-full-stack-foundations.md#assembly-decision-and-poc) · [Backlog](../backlog.md) · [Issue 6](https://github.com/zocimek/pudelkowo/issues/6) · [Dependent issue 5](https://github.com/zocimek/pudelkowo/issues/5)

## Reference for this experiment

Use the archived seventh edition (2025/26). Its rules distinguish input bounds from safe box values, and its own courses explain the instructions through worked programs. This lets a reviewer reconstruct each row from a single edition.

| Evidence | Rule used |
|---|---|
| [Stage 2 and 3 rules, item 3](https://instalogik.pl/?content=zasady_7_edycja&page=custom) | Default task inputs are integers from 1 through 1000. Boxes safely hold integers from −999999 through 999999. The default task step budget is 10000. These are three distinct constraints. |
| [Finalist course, programs 1.1, 2.2 and 3.1, and task 3 introduction](https://instalogik.pl/?content=zadania_7_edycja_kurs_przyszlego_finalisty_omowienie_zadan&page=custom) | All four boxes start at zero. Reading puts the supplied value in the named box. Increasing by a constant adds it to the current contents. Printing a box writes its current numeric value. |
| [Laureate course, part 1, smallest and largest number, solutions 1 and 3](https://instalogik.pl/?content=zadania_7_edycja_kurs_przyszlego_laureata_omowienie_zadan_1&page=custom) | A conditional evaluates its comparison and selects the first or second destination. The examples distinguish the next instruction, a numbered line and the end. Consecutive prints form a number, with a separate instruction to break the line. |
| [Winter Challenge, task 5b, solution and commentary](https://instalogik.pl/?content=zimowe_wyzwanie_2025_26_omowienie_zad_5b&page=custom) | Repeated reads into the same box take successive inputs. The published program uses a separate newline after printing a box and a final equality test with an explicit end destination. |

**Fixture conventions accepted by the owner.** Inputs are ordered integer lists. Each row describes the state after one completed instruction. Line numbers start at 1. END means there is no next instruction. The input cursor counts consumed values. Output is the accumulated learner-visible string in JSON notation, compared exactly as UTF-8 bytes. No trimming, implicit separator or final newline. This serialization is our fixture contract. The sources describe visible printing and line breaks, without specifying a transport encoding or a contest judge's whitespace normalization.

**Excluded from this decision.** Parsing text input, missing input, out-of-range values and overflow, invalid targets, execution after termination, text encoding beyond ASCII digits and contest grader normalization remain outside the fixtures. The prototype's JavaScript safe-integer checks, 1000-step pause, and 16384-character output cap demonstrate local design choices. None supplies an expected result below. [Prototype, fresh/advance/execute](../../../prototypes/app.ts) · [Compatibility context](../../../docs/product-concept.md#assembly-compatibility)

## Hand-derived programs

Both programs are original. Start each case fresh. B, C and D equal zero in every row, including END. A is the only destination. The branch column records the outcome of that instruction only. The step-0 row is the initial state.

**A. Replace a value at the default upper input boundary.** Input [7, 1000]. The second read replaces 7. Adding one to 1000 yields 1001, which remains inside the safe box range. The last line prints four digits and execution falls off the program.

```text
1. Wczytaj do A
2. Wczytaj do A
3. Zwiększ A o 1
4. Wypisz pudełko A
```

| Step | Executed | Next | A | Consumed | Branch | Output |
|---:|---:|---|---:|---:|---|---|
| 0 | — | 1 | 0 | 0 | — | `""` |
| 1 | 1 | 2 | 7 | 1 | — | `""` |
| 2 | 2 | 3 | 1000 | 2 | — | `""` |
| 3 | 3 | 4 | 1001 | 2 | — | `""` |
| 4 | 4 | END | 1001 | 2 | — | `"1001"` |

**B. Print the input and repeat it only at the lower input boundary.** Input [1] takes the next line because 1 equals 1. Input [2] takes the explicit end destination because 2 differs from 1. An accidental separator, extra step or reversed branch changes a row even if the run otherwise finishes.

```text
1. Wczytaj do A
2. Wypisz pudełko A
3. Jeżeli A = 1 skocz do następnej inaczej skocz do końca
4. Wypisz pudełko A
```

| Input | Step | Executed | Next | A | Consumed | Branch | Output |
|---|---:|---:|---|---:|---:|---|---|
| [1] | 0 | — | 1 | 0 | 0 | — | `""` |
| [1] | 1 | 1 | 2 | 1 | 1 | — | `""` |
| [1] | 2 | 2 | 3 | 1 | 1 | — | `"1"` |
| [1] | 3 | 3 | 4 | 1 | 1 | true | `"1"` |
| [1] | 4 | 4 | END | 1 | 1 | — | `"11"` |
| [2] | 0 | — | 1 | 0 | 0 | — | `""` |
| [2] | 1 | 1 | 2 | 2 | 1 | — | `""` |
| [2] | 2 | 2 | 3 | 2 | 1 | — | `"2"` |
| [2] | 3 | 3 | END | 2 | 1 | false | `"2"` |

## Browser protocol for the future evaluation

Use one physical Lenovo IdeaPad 1 14IGL7 type 82V6005HUK (Celeron N4020, two cores, 4 GB RAM). It is a reproducible low-resource proxy. The family research supplies no device inventory. Use Ubuntu 24.04 LTS x86-64 and headed Chromium, Firefox and WebKit from one locked Playwright release. This exercises the repository's three engines on the same hardware. Results apply to those builds. A device substitution needs owner agreement before sampling. [Lenovo configuration](https://psref.lenovo.com/Detail/IdeaPad_1_14IGL7?M=82V6005HUK) · [Repository browser matrix](../../../playwright.config.ts) · [Playwright browser builds](https://playwright.dev/docs/browsers)

Serve the production static shell, version-matched Go loader, worker and WASM from one local loopback origin. Keep Echo and PostgreSQL stopped. Use gzip level 9 for runtime assets, immutable versioned URLs and no service worker. Use loopback without shaping to isolate device costs. Transfer size separately bounds download cost. Record revision, Go version/flags, asset hashes, OS/kernel, browser revisions, panel refresh rate (60 Hz), CPU/power mode, and cache settings. Use AC power, one visible tab, no extensions or DevTools, idle desktop. Keep the runner outside the browser memory group. [Go WebAssembly loader](https://go.dev/wiki/WebAssembly) · [Foundation experiment](../2026-12-04-full-stack-foundations.md#assembly-decision-and-poc)

For each engine run 30 cold/warm pairs sequentially. Start cold with a new browser process and empty profile including HTTP and compiled-code caches. Start warm by reloading the same shell in the same profile after a completed cold run, with a fresh worker and fresh machine. Record cache hits and body sizes. The shell must be ready and runtime assets unfetched before the cold click. On first Step, initialize lazily and queue line 1 of program A. Record click event timestamp, receipt of worker-ready, and first rendering opportunity after the expected row is committed (second consecutive requestAnimationFrame after DOM update). Use page-clock timestamps throughout. This last mark is a conservative presentation proxy. Check the displayed row and corroborate frame order once per engine by a separate screen recording.

| Metric | Owner-selected pass threshold per engine | Measurement and rationale |
|---|---:|---|
| Compressed runtime transfer | ≤ 1 MiB (1048576 bytes) | Sum actual cold gzip response body bytes for WASM, matching loader, worker entry and runtime-only imports, each once. Retain per-asset counts. Exclude HTTP headers and shared shell. At 10 Mbit/s the cap costs about 0.84 s of payload transfer. |
| Cold / warm startup | p95 ≤ 1000 / 250 ms | First Step event to ready message after instantiation and handler registration. Allow a second for first activation and a quarter-second for return visits. |
| First visible step | p95 ≤ 1100 ms cold, ≤ 350 ms warm | Same event to displayed line-1 result (A=7, next=2). Allows 100 ms beyond the corresponding initialization target for the round trip and presentation. |
| Subsequent visible steps | p95 ≤ 100 ms | After readiness, step lines 2–4 one at a time, waiting for presentation each time. Use the same event-to-visible proxy and verify each row. This is the RAIL immediate-response target. |
| Stop during active Run | p95 ≤ 100 ms | Stop event to visible stopped state after worker quiescence or termination. Require termination or a run-ID acknowledgement emitted after the batch exits with its final instruction count. Check that the count stays fixed and that no progress for that run arrives for 500 ms and restart program A from step 0. A stale update or failed fresh restart fails the run. Same response target as Step. |
| Main-thread responsiveness | p95 frame interval ≤ 33.4 ms and maximum ≤ 100 ms | On a visible 60 Hz page, continuously timestamp animation frames during a 2 s active run. Two refresh intervals allow occasional dropped frames. The maximum bounds individual stalls which p95 could hide. |
| Peak incremental browser memory | max ≤ 128 MiB | Put the isolated browser and all its children in one fresh Linux cgroup v2 per pair. Immediately before initialization read memory.current and reset memory.peak on one open descriptor. Read the peak on that descriptor after startup, stepping, batch, stop and restart. Subtract the baseline, report raw baseline and peak as well. This allows roughly 3% of 4 GiB for incremental browser/runtime use, including worker allocations. It is a group footprint, not a Go heap measurement. |

The latency anchors come from the RAIL response and frame budgets. The owner accepted these numerical allocations for the experiment. Memory accounting requires a kernel with the per-descriptor peak reset facility and delegated access. Verify that facility before sampling. [RAIL](https://web.dev/articles/rail) · [Linux cgroup v2 memory controller](https://docs.kernel.org/admin-guide/cgroup-v2.html#memory-interface-files)

For batch and stop only, use the single-line workload `Jeżeli A = 0 skocz do 1 inaczej skocz do końca` with fresh zero boxes and no input or output. Keep the experiment's instruction ceiling disabled for this timed workload only. Start the 2 s interval on confirmation of the first batch, send Stop at its end, and require a positive executed-instruction count. Observe frames over that interval and Stop latency separately. Use a 5 s watchdog outside the page and worker from Run activation to flag hangs. In a separate untimed run set the cap to 32 and require exactly 32 completed instructions, next line 1, unchanged boxes and empty output. This distinguishes wall-clock interruption from deterministic limits without introducing another opcode.

Keep raw samples with engine, pair, cache state, metric, units and failure reason. Calculate nearest-rank p95 separately by engine and cache state (rank 29 of 30 for startup). Pool repeated step or frame samples only within the same engine and cache state. Use maxima where specified. Disclose invalid setups and repeat them with reasons. A timeout, mismatch or crash is a failure. Missing instrumentation leaves the decision unverified. In issue 5 the candidate would need every trace row on both native and browser adapters, interruption/restart and every browser budget to pass. No averaging across engines and no inferred production approval. [Issue 5 acceptance criteria](https://github.com/zocimek/pudelkowo/issues/5)

## Owner decisions

On 2026-12-05 the Product Owner selected edition VII for these fixtures, accepted the exclusions, chose the specified device and browser matrix, and accepted the methodology and budgets before measurement. Wider Q02 stays open. [D07](decisions/D07-runtime-experiment-reference.md)

Independent documentation review recalculated all 14 trace rows. The revision identifies the terminal-print and overwrite examples and requires evidence that a silent worker actually stopped.
