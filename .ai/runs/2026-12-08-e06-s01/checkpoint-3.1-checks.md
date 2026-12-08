# Step 3.1 Go verification

Verified on service revision `52266fa` with the Go gate changes applied. The native runner was macOS arm64 with Node 26.13.1, Go 1.27.4 and Echo v5.4.7. The gate selected Go 1.27.4 from the module even when its launcher started with Go 1.26.10 and `GOTOOLCHAIN=local`.

- `npm run check:go` passed check-only gofmt, vet, golangci-lint v2.15.0, unit tests and coverage, native race detection, and govulncheck v1.10.0. The live scan reported zero known vulnerabilities. Pointing HTTPS at an unavailable proxy while exempting the Go module proxy and checksum service let the same command reach govulncheck. It exited 1 and instructed the operator to restore HTTPS access to `vuln.go.dev`.
- `npm run test:go:integration` passed independently with Docker Engine 29.7.2 and Compose 5.4.0. PostgreSQL reported effective version 18.7. The Compose digest resolved to an OCI image index with Linux amd64 and arm64 manifests. The tagged suite exercised initial database unavailability, connection refusal, bounded timeout, same-process recovery, and both shutdown outcomes.
- `npm run check` passed 81 unit tests and 11 integration tests. `npm run build` and actionlint passed. The existing Verify and Storybook CI jobs are unchanged. The new Go checks job publishes `go-unit-coverage` independently of the Go PostgreSQL integration job.

## Unit coverage scope

Go instrumented the module's default `./...` packages with `-coverpkg=./...` and atomic counters, then wrote a fresh `backend/coverage/unit.out`. Its statement denominator sums the number of statements in each instrumented block. A covered block has a positive counter. The Go per-function report shows statement coverage within each function. The native profile and report include the unexecuted one-statement `cmd/service/main.go` entry point, so their unfiltered total is 99.1%. The threshold excludes that specific file because `main` delegates directly to `service.Run` and forwards its exit status.

The pinned go-test-coverage v2.23.1 threshold counted `health.go` 15/15, `run.go` 57/57, and `settings.go` 33/33. It sums each block's `NumStmt` and uses positive execution counts for the numerator. The checker caps incomplete coverage at 99.9% before the threshold comparison, so rounding cannot produce a passing 100%. The gate also checks active module sources against the profile and rejects an omitted source with instrumented code.

Go's native measurements cover statements and describe their enclosing functions and source spans. Separate function-entry, branch-outcome, and line percentages are unavailable. Focused observable assertions cover short-circuit URL and duration validation, safe configuration and adapter failures, readiness cancellation and deadline, outage recovery, and forced shutdown. Native race detection and Docker process results have separate scopes.

## Reproduce the negative control

Run these commands from the root of a disposable checkout with the Go gate installed.

```bash
set -e
bash tools/go-checks/check.sh unit
mv backend/coverage/unit.out backend/coverage/unit.saved
if bash tools/go-checks/check.sh verify-coverage; then exit 1; fi
awk '!/\/settings.go:/' backend/coverage/unit.saved > backend/coverage/unit.out
if bash tools/go-checks/check.sh verify-coverage; then exit 1; fi

cp backend/internal/service/settings_test.go settings_test.saved
awk '!/"pgx rejects options"/' settings_test.saved > backend/internal/service/settings_test.go
if bash tools/go-checks/check.sh unit; then exit 1; fi
awk '$1 ~ /settings.go:/ && $3 == 0 { print; missed++ } END { if (missed != 1) exit 1 }' backend/coverage/unit.out
mv settings_test.saved backend/internal/service/settings_test.go
rm backend/coverage/unit.saved
bash tools/go-checks/check.sh unit
```

The missing profile and omitted `settings.go` controls both exited 1 with distinct diagnostics. Removing the pgx rejection case left exactly one instrumented block uncovered in `settings.go:37.3,38.1` with one statement and zero executions. The checker exited 1 at 32/33 (97.0%). Restoring the case passed at 33/33 for that file and 105/105 across the threshold scope.
