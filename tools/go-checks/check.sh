#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../../backend"

# Use the version the module pins even when the host Go is newer.
export GOTOOLCHAIN="go$(awk '$1 == "go" {print $2; exit}' go.mod)"

# ./... includes every package in the backend module under its default build
# constraints. Tagged Docker integration tests have a separate npm command.
unit_scope=./...
profile=coverage/unit.out
coverage_tool=github.com/vladopajic/go-test-coverage/v2@v2.23.1
lint_tool=github.com/golangci/golangci-lint/v2/cmd/golangci-lint@v2.15.0
vuln_tool=golang.org/x/vuln/cmd/govulncheck@v1.10.0

verify_coverage() {
  if [[ ! -s "$profile" ]]; then
    echo "Missing Go unit coverage profile: $profile" >&2
    return 1
  fi

  # go-test-coverage checks thresholds for files present in the profile.
  # Check the active module inventory too so missing files cannot pass silently.
  local inventory covered_files import_path file instrumentation source
  inventory=$(go list -f '{{range .GoFiles}}{{$.ImportPath}} {{$.Dir}}/{{.}}{{"\n"}}{{end}}{{range .CgoFiles}}{{$.ImportPath}} {{$.Dir}}/{{.}}{{"\n"}}{{end}}' "$unit_scope")
  covered_files=$(awk -F: 'NR > 1 {print $1}' "$profile" | sort -u)
  while IFS=' ' read -r import_path file; do
    [[ -n "$file" ]] || continue
    source="$import_path/${file##*/}"
    if grep -Fq 'coverage-ignore' "$file"; then
      echo "Go coverage annotations are disabled: $source" >&2
      return 1
    fi
    if ! grep -Fxq "$source" <<< "$covered_files"; then
      # Go omits files that only declare types or variables with no instrumented
      # blocks. Ask its instrumenter before treating a missing row as an error.
      instrumentation=$(go tool cover -mode=set "$file")
      if ! grep -Eq '^[[:space:]]*NumStmt[[:space:]]+\[0\]uint16$' <<< "$instrumentation"; then
        echo "Go unit coverage profile omitted $source" >&2
        return 1
      fi
    fi
  done <<< "$inventory"

  go tool cover -func="$profile" | tee coverage/unit-functions.txt
  go run "$coverage_tool" --config=.testcoverage.yml | tee coverage/unit-thresholds.txt
}

unit_coverage() {
  mkdir -p coverage
  rm -f "$profile" coverage/unit-functions.txt coverage/unit-thresholds.txt
  go test -count=1 -covermode=atomic -coverpkg="$unit_scope" -coverprofile="$profile" "$unit_scope"
  verify_coverage
}

case "${1:-check}" in
  check)
    go version
    go list -m github.com/labstack/echo/v5
    goroot=$(go env GOROOT)
    unformatted=$(find . -type f -name '*.go' -print0 | xargs -0 "$goroot/bin/gofmt" -l)
    if [[ -n "$unformatted" ]]; then
      printf 'Run gofmt on these files:\n%s\n' "$unformatted" >&2
      exit 1
    fi
    go vet "$unit_scope"
    go run "$lint_tool" run --no-config "$unit_scope"
    go vet -tags=dev_migration_down ./cmd/dev-migrate-down
    go run "$lint_tool" run --no-config --build-tags=dev_migration_down ./cmd/dev-migrate-down
    go vet -tags=integration ./integration
    go run "$lint_tool" run --no-config --build-tags=integration ./integration
    unit_coverage
    if [[ $(go env CGO_ENABLED) != 1 ]]; then
      echo "Go race tests require CGO_ENABLED=1 and a native C compiler." >&2
      exit 1
    fi
    go test -race -count=1 "$unit_scope"
    if ! go run "$vuln_tool" -db https://vuln.go.dev -tags dev_migration_down "$unit_scope"; then
      echo "Go vulnerability scan failed. Review the output above. If the database was unreachable, restore HTTPS access to https://vuln.go.dev and rerun npm run check:go." >&2
      exit 1
    fi
    ;;
  integration) go test -tags=integration -count=1 -v ./integration ;;
  unit) unit_coverage ;;
  verify-coverage) verify_coverage ;;
  *)
    echo "Usage: bash tools/go-checks/check.sh [check|integration|unit|verify-coverage]" >&2
    exit 2
    ;;
esac
