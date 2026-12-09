#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../../backend"
backend=$PWD
tools="$backend/../tools/db-checks"
export GOTOOLCHAIN="go$(awk '$1 == "go" {print $2; exit}' "$tools/go.mod")"
export GOWORK=off GOFLAGS=

case "${1:-}" in
  generate|vet)
    go -C "$tools" run -mod=readonly github.com/sqlc-dev/sqlc/cmd/sqlc "$1" -f "${2:-$backend/sqlc.yaml}"
    ;;
  validate)
    goose_module=github.com/pressly/goose/v3
    runtime_version=$(go list -mod=readonly -m -f '{{.Version}}' "$goose_module")
    tool_version=$(go -C "$tools" list -mod=readonly -m -f '{{.Version}}' "$goose_module")
    if [[ "$runtime_version" != "$tool_version" ]]; then
      echo "Goose operator ($runtime_version) and validation tool ($tool_version) must use the same version." >&2
      exit 1
    fi
    go -C "$tools" run -mod=readonly -tags 'no_clickhouse no_libsql no_mssql no_mysql no_sqlite3 no_vertica no_ydb' \
      "$goose_module/cmd/goose" -dir "$backend/db/migrations" validate
    ;;
  *)
    echo "Usage: bash tools/db-checks/schema.sh {generate|validate|vet}" >&2
    exit 2
    ;;
esac
