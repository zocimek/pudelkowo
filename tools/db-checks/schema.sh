#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/../../backend"
export GOTOOLCHAIN="go$(awk '$1 == "go" {print $2; exit}' go.mod)"

case "${1:-}" in
  generate)
    sqlc_module=github.com/sqlc-dev/sqlc@v1.31.1
    sqlc_sum=h1:+V+BjBJfFNPX/RFfL8eiZD9jk9lVJUEGGllWvnYNqbc=
    metadata=$(go mod download -json "$sqlc_module")
    if ! grep -Fq "\"Sum\": \"$sqlc_sum\"" <<< "$metadata"; then
      echo "Unexpected source checksum for $sqlc_module" >&2
      exit 1
    fi
    go run github.com/sqlc-dev/sqlc/cmd/sqlc@"${sqlc_module#*@}" generate
    ;;
  validate)
    # The backend's go.mod and go.sum pin and authenticate the same Goose source.
    goose_version=$(go list -m -f '{{.Version}}' github.com/pressly/goose/v3)
    go run -tags 'no_clickhouse no_libsql no_mssql no_mysql no_sqlite3 no_vertica no_ydb' \
      github.com/pressly/goose/v3/cmd/goose@"$goose_version" -dir db/migrations validate
    ;;
  *)
    echo "Usage: bash tools/db-checks/schema.sh {generate|validate}" >&2
    exit 2
    ;;
esac
