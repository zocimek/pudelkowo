# Assembly reference traces and browser budgets

2026-12-05 · E06-S04-T01 · Owner accepted the reference and evaluation criteria · No measurements.

For the Product Owner and runtime reviewer. R04 requires documented behaviour. D06 permits this decision before service or database work. The selected reference covers the operations below. The wider Q02 and the implementation gates remain open. [Product brief](../product-brief.md) · [Research index](README.md) · [Foundations](../2026-12-04-full-stack-foundations.md#assembly-decision-and-poc) · [Backlog](../backlog.md) · [Issue 6](https://github.com/zocimek/pudelkowo/issues/6) · [Dependent issue 5](https://github.com/zocimek/pudelkowo/issues/5)

## Reference for this experiment

Use the archived seventh edition (2025/26). Its rules distinguish input bounds from safe box values, and its own courses explain the instructions through worked programs. This lets a reviewer reconstruct each row from a single edition.

| Evidence | Rule used |
|---|---|
| [Stage 2 and 3 rules, item 3](https://instalogik.pl/?content=zasady_7_edycja&page=custom) | Default task inputs are integers from 1 through 1000. Boxes safely hold integers from −999999 through 999999. The default task step budget is 10000. These are three distinct constraints. |
| [Finalist course, programs 1.1, 2.2 and 3.1, and task 3 introduction](https://instalogik.pl/?content=zadania_7_edycja_kurs_przyszlego_finalisty_omowienie_zadan&page=custom) | All four boxes start at zero. Reading puts the supplied value in the named box. Increasing by a constant adds it to the current contents. Printing a box writes its current numeric value. |
| [Finalist course, programs 2.1, 2.3 and 2.4](https://instalogik.pl/?content=zadania_7_edycja_kurs_przyszlego_finalisty_omowienie_zadan&page=custom) | In 2.3 the space after the prefix is explicit. In 2.4 a box, the multiplication symbol and the box print consecutively. Together these support concatenation in B[1], whose two box prints give exactly `11`. |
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

### Independent instruction-limit cases

Use both repeated Step and batched Run from fresh state, on native and browser adapters. In the silent loop each comparison is true and sends control back to line 1. Thus after any positive number n of completed instructions the executed and next lines are both 1, all four boxes and the input cursor are zero, the branch is true and the output is `""`. Only the count changes. With the full 256-instruction batch size the expected partitions are:

| Ceiling | Run partition | Exact count | Status |
|---:|---|---:|---|
| 32 | 32 | 32 | Limit |
| 256 | 256 | 256 | Limit |
| 257 | 256 + 1 | 257 | Limit |
| 600 | 256 + 256 + 88 | 600 | Limit |

For program A with input [7,1000], both boundary cases have consumed two inputs, A=1001, B=C=D=0 and absent branch. With cap 3 the third transition returns Limit, executed=3, next=4, count=3, output=`""`. With cap 4 the fourth transition returns Completed, executed=4, next=END, count=4, output=`"1001"`. END takes precedence. Assert status on the last allowed Step and in the final batch reply without an extra command or instruction.

## Browser protocol for the future evaluation

Use one physical Lenovo IdeaPad 1 14IGL7 type 82V6005HUK (Celeron N4020, two cores, 4 GB RAM). It is a reproducible low-resource proxy. The family research supplies no device inventory. Use Ubuntu 24.04 LTS x86-64 and headed Chromium, Firefox and WebKit from one locked Playwright release. This exercises the repository's three engines on the same hardware. Results apply to those builds. A device substitution needs owner agreement before sampling. [Lenovo configuration](https://psref.lenovo.com/Detail/IdeaPad_1_14IGL7?M=82V6005HUK) · [Repository browser matrix](../../../playwright.config.ts) · [Playwright browser builds](https://playwright.dev/docs/browsers)

Serve the production static shell, version-matched Go loader, worker and WASM from one local loopback origin. Keep Echo and PostgreSQL stopped. Use gzip level 9 for runtime assets, immutable versioned URLs and no service worker. Use loopback without shaping to isolate device costs. Transfer size separately bounds download cost. Record revision, Go version/flags, asset hashes, OS/kernel, browser revisions, panel refresh rate (60 Hz), CPU/power mode, and cache settings. Use AC power, one visible tab, no extensions or DevTools, idle desktop. Keep the runner outside the browser memory group. [Go WebAssembly loader](https://go.dev/wiki/WebAssembly) · [Foundation experiment](../2026-12-04-full-stack-foundations.md#assembly-decision-and-poc)

For each engine run 30 cold/warm pairs sequentially. Start cold with a new browser process and empty profile including HTTP and compiled-code caches. Start warm by reloading the same shell in the same profile after a completed cold run, with a fresh worker and fresh machine. Record cache hits, body sizes, session type, compositor/version, actual native Wayland/X11/XWayland path per engine, viewport, display scaling and refresh, kernel build, governor/power profile and browser launch arguments. The shell must be ready and runtime assets unfetched before the cold click. On first Step, initialize lazily and queue line 1 of program A. Record click event timestamp, receipt of worker-ready, and first rendering opportunity after the expected row is committed (second consecutive requestAnimationFrame after DOM update). Use page-clock timestamps throughout. This last mark is a conservative presentation proxy. Check the displayed row and corroborate frame order once per engine by a separate screen recording.

| Metric | Owner-selected pass threshold per engine | Measurement and rationale |
|---|---:|---|
| Compressed runtime transfer | ≤ 1 MiB (1048576 bytes) | Use loopback server response logs keyed by trial and asset. Count actual completed cold gzip body bytes for WASM, matching loader, worker entry and runtime-only imports, each once. Retain per-asset counts. Exclude HTTP headers and shared shell. At 10 Mbit/s the cap costs about 0.84 s of payload transfer. |
| Cold / warm startup | p95 ≤ 1000 / 250 ms | First Step event to ready message after instantiation and handler registration. Allow a second for first activation and a quarter-second for return visits. |
| First visible step | p95 ≤ 1100 ms cold, ≤ 350 ms warm | Same event to displayed line-1 result (A=7, next=2). Allows 100 ms beyond the corresponding initialization target for the round trip and presentation. |
| Subsequent visible steps | p95 ≤ 100 ms | After readiness, step lines 2–4 one at a time, waiting for presentation each time. Use the same event-to-visible proxy and verify each row. This is the RAIL immediate-response target. |
| Stop during active Run | p95 ≤ 100 ms | Stop event to visible stopped state after cooperative acknowledgement. Start the 500 ms watch at page receipt of Stopped. Compare its entire final Go snapshot and output with a read-only repeat Stop on the same machine after the watch, then restart A from step 0. Record pre-acknowledgement progress in sequence. A stale update or failed fresh restart fails the run. Same response target as Step. |
| Main-thread responsiveness | p95 frame interval ≤ 33.4 ms and maximum ≤ 100 ms | On a visible 60 Hz page, continuously timestamp animation frames during a 2 s active run. Two refresh intervals allow occasional dropped frames. The maximum bounds individual stalls which p95 could hide. |
| Peak incremental browser memory | max ≤ 128 MiB | Put the isolated browser and all its children in one fresh Linux cgroup v2 per pair. Immediately before initialization read memory.current and reset memory.peak on one open descriptor. Read the peak on that descriptor after startup, stepping, batch, stop and restart. Subtract the baseline, report raw baseline and peak as well. This allows roughly 3% of 4 GiB for incremental browser/runtime use, including worker allocations. It is a group footprint, not a Go heap measurement. |

The latency anchors come from the RAIL response and frame budgets. The owner accepted these numerical allocations for the experiment. Memory accounting requires a kernel with the per-descriptor peak reset facility and delegated access. Verify that facility before sampling. [RAIL](https://web.dev/articles/rail) · [Linux cgroup v2 memory controller](https://docs.kernel.org/admin-guide/cgroup-v2.html#memory-interface-files)

### Load, ordering and interpretation

Run the one-line silent loop without a ceiling only for the timed trial. Each worker-local MessageChannel delivery executes up to 256 instructions. Immediately post the next token after the callback returns, with at most one continuation outstanding. Port tasks yield to the worker event loop without a deliberate sleep. Nested timers introduce a clamp, and queue selection gives no Stop latency guarantee. Record the observed latency. [HTML channel messaging](https://html.spec.whatwg.org/multipage/web-messaging.html#message-ports) · [HTML timers](https://html.spec.whatwg.org/multipage/timers-and-user-prompts.html#timers)

On the page, begin the two-second observation at FirstBatch receipt and send Stop at its end. On the worker, mark W0 immediately after completing the first batch and before sending FirstBatch, and W1 at entry to the Stop handler. Save worker-local monotonic start/end marks and actual count delta for each subsequent batch j in [W0,W1]. The first batch is warm-up for this load calculation only. Wall time T=W1−W0 includes scheduling, gaps and Stop delivery. Compute callback elapsed times end[j]−start[j], gaps start[j]−end[j−1], and retain both edge intervals. For the first gap use W0. For the trailing interval use W1−lastEnd. Report instructions/s as 1000 × sum(delta)/T in ms and duty cycle as sum(callback elapsed)/T. Cross-check sum(delta) against the difference in Go counts at W1 and W0. Missing batches, zero interval or inadequate clock resolution cannot establish measured load. Retain clock resolution and telemetry overhead/method. This is elapsed callback occupancy, not CPU utilization. State the achieved load for each engine and leg alongside the Stop/frame verdict. There is no minimum duty threshold. Keep the 5 s watchdog outside the page and worker, starting at Run activation.

### Physical memory preflight

1. Keep the D07 IdeaPad and Ubuntu 24.04 LTS. Use the supported Noble generic HWE track (`linux-generic-hwe-24.04`, 6.14 generation or later), freeze the exact booted kernel across the matrix and probe the interfaces below. Upstream GA 6.8 exposes a read-only memory peak. Kernel version alone cannot establish delegation or enabled features. [Ubuntu HWE](https://ubuntu.com/kernel/docs/reference/hwe-kernels/) · [Noble 6.14 HWE](https://ubuntu.com/security/notices/USN-7856-1) · [Linux 6.8](https://docs.kernel.org/6.8/admin-guide/cgroup-v2.html) · [Resettable peak interfaces](https://docs.kernel.org/6.12/admin-guide/cgroup-v2.html)
2. Use a delegated cgroup v2 subtree with the memory controller enabled in its parent. Prove create/join rights including write access to the destination and common ancestor cgroup.procs, read rights for stat/events/membership and read-write access to both peak files. For each pair, start the browser via a minimal executablePath wrapper in Playwright launchPersistentContext. The wrapper joins the fresh empty measurement leaf **before exec** of the exact bundled headed executable with original arguments, environment and inherited pipe descriptors. Keep Playwright, the observer and server outside. Forked processes inherit membership. Moving a launched browser cannot repair previously charged memory or move existing children. [Playwright launch contract](https://playwright.dev/docs/api/class-browsertype#browser-type-launch-persistent-context) · [Linux cgroup v2 delegation and memory ownership](https://docs.kernel.org/6.12/admin-guide/cgroup-v2.html)
3. Before each baseline and again during the running worker and at leg end, reconcile the browser PID tree and process roles with leaf cgroup.procs and /proc/PID/cgroup. Include content/renderer (hosting the worker), GPU, network and helper processes when present, check newly spawned and reparented helpers and record IDs/membership. Require an exclusive group. An escaped process, unexplained process or unverifiable membership invalidates the pair. Freeze the swap policy on the dedicated rig: require no active swap devices (including zram) and disabled kernel zswap. Verify and record /proc/swaps and zswap enabled state, or documented absence of the feature, before and after each pair. A system change requires rig operator approval outside the trial.
4. For each leg save memory.current, memory.stat (at least anon/file/kernel), memory.swap.current and memory.events at baseline and end. Open memory.peak and memory.swap.peak separately read-write, reset each with a nonempty write at baseline and read each through its original descriptor after restart, seeking to offset zero. Verify reset/read semantics in a disposable group during preflight. Record per-leg peaks, event deltas and swap configuration. Nonzero swap peak or active swap invalidates the pair. Compute the existing RAM gate from peak minus baseline memory.current. File cache and kernel charges belong to the footprint. The stat snapshots explain composition at their sampling times only. Preserve OOM evidence and classify a candidate crash on a valid rig as functional failure.

### Reduction and invalidation

Collect 30 valid cold/warm pairs per engine. Retain every raw attempt, both legs, cause, evidence and replacement ID. A broken cold or warm setup invalidates the pair once. Allow at most three invalidated pairs per engine. On the fourth, stop replacement and report the measurement campaign **inconclusive**. Disclose any established functional failures even in an incomplete campaign. Predeclare invalid setup as wrong rig/configuration or binary, bad cache or encoding, compromised process/memory accounting, swap, background/incorrect display conditions or a demonstrably broken instrument. A slow sample alone cannot justify invalidation.

Any functional failure in a valid leg independently vetoes Go, including a wrong row, stale progress, changed stopped state, failed restart, watchdog or crash. Preserve failed trials in the denominator of applicable latency gates as over-threshold failures (order as +infinity, retain observed timestamps separately). Never substitute a later pass for a valid failure. For completed cells use nearest-rank p95 separately by engine and cache state, rank 29 of 30 for per-leg metrics. Pool repeated-step and frame observations only within their own cell. Report maxima where specified. Missing unattempted phases are incomplete evidence. No cross-engine averaging. [Issue 5 acceptance criteria](https://github.com/zocimek/pudelkowo/issues/5)

## Owner decisions

On 2026-12-05 the Product Owner selected edition VII for these fixtures, accepted the exclusions, chose the specified device and browser matrix, and accepted the methodology and budgets before measurement. Wider Q02 stays open. [D07](decisions/D07-runtime-experiment-reference.md)

Independent documentation review recalculated all 14 trace rows. The revision identifies the terminal-print and overwrite examples and requires evidence that a silent worker actually stopped.
