#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../../backend"
export GOTOOLCHAIN="go$(awk '$1 == "go" {print $2; exit}' go.mod)"

verify_module_checksum() {
  local module="$1" expected_sum="$2" metadata
  metadata=$(go mod download -json "$module")
  if [[ "$expected_sum" != h1:* ]] || ! grep -Fq "\"Sum\": \"$expected_sum\"" <<< "$metadata"; then
    echo "Missing or unexpected source checksum for $module" >&2
    exit 1
  fi
}

case "${1:-}" in
  generate)
    sqlc_module=github.com/sqlc-dev/sqlc@v1.31.1
    sqlc_sum=h1:+V+BjBJfFNPX/RFfL8eiZD9jk9lVJUEGGllWvnYNqbc=
    verify_module_checksum "$sqlc_module" "$sqlc_sum"
    go run github.com/sqlc-dev/sqlc/cmd/sqlc@"${sqlc_module#*@}" generate
    ;;
  validate)
    # go run with @version ignores the main module's go.sum, so check the CLI source first.
    goose_module=github.com/pressly/goose/v3
    goose_version=$(go list -m -f '{{.Version}}' "$goose_module")
    goose_sum=$(awk -v module="$goose_module" -v version="$goose_version" \
      '$1 == module && $2 == version { print $3 }' go.sum)
    verify_module_checksum "$goose_module@$goose_version" "$goose_sum"
    go run -tags 'no_clickhouse no_libsql no_mssql no_mysql no_sqlite3 no_vertica no_ydb' \
      "$goose_module/cmd/goose@$goose_version" -dir db/migrations validate
    ;;
  *)
    echo "Usage: bash tools/db-checks/schema.sh {generate|validate}" >&2
    exit 2
    ;;
esac
