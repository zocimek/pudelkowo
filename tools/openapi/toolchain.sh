#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."
root=$PWD
bin="$root/tools/openapi/.bin"
fixture=contracts/fixtures/interop
access=contracts/individual-access/v1
family=contracts/family-access/v1
preferences=contracts/profile-preferences/v1
go_version=go1.27.4
generator_version=v2.9.0
oasdiff_version=1.42.0

case "${1:-}" in
  install)
    case "$(uname -s)/$(uname -m)" in
      Darwin/*)
        platform=darwin_all
        checksum=3c07a587a766a391bbf13cae77458ae41d139280f226ea9df02ec49138e644f8
        ;;
      Linux/x86_64)
        platform=linux_amd64
        checksum=38e86350eac8a1cb6e0dfe2e87b0fee04ebb44f552e2db693ce7284cbaed9462
        ;;
      Linux/aarch64|Linux/arm64)
        platform=linux_arm64
        checksum=6a61b7ae41de86fd9b2dcf3ef082ac8394fc1a34e26e6ad9f047578f944d0987
        ;;
      *)
        echo "No pinned oasdiff archive for $(uname -s)/$(uname -m)" >&2
        exit 1
        ;;
    esac
    scratch=$(mktemp -d)
    trap 'rm -rf "$scratch"' EXIT
    archive="oasdiff_${oasdiff_version}_${platform}.tar.gz"
    curl --fail --silent --show-error --location \
      "https://github.com/oasdiff/oasdiff/releases/download/v${oasdiff_version}/$archive" \
      --output "$scratch/$archive"
    (
      cd "$scratch"
      printf '%s  %s\n' "$checksum" "$archive" | shasum -a 256 --check
      tar -xzf "$archive" oasdiff
    )
    mkdir -p "$bin"
    GOTOOLCHAIN="$go_version" GOBIN="$scratch" go install "github.com/oapi-codegen/oapi-codegen/v2/cmd/oapi-codegen@$generator_version"
    mv "$scratch/oasdiff" "$scratch/oapi-codegen" "$bin/"
    npm ci --include=dev --ignore-scripts --prefix tools/openapi-typescript
    ;;
  lint)
    scratch=$(mktemp -d)
    trap 'rm -rf "$scratch"' EXIT
    echo '{}' > "$scratch/empty.yaml"
    for contract in "$fixture" "$access" "$family" "$preferences"; do
      "$bin/oasdiff" --config "$scratch/empty.yaml" validate "$contract/openapi.yaml" --allow-external-refs=false --fail-on WARN
    done
    ;;
  generate-go)
    cd "${2:-$root}"
    mkdir -p backend/internal/contractfixture/generated backend/internal/individualaccess/generated \
      backend/internal/familyaccess/generated backend/internal/profilepreferences/generated
    for contract in "$fixture" "$access" "$family" "$preferences"; do
      "$bin/oapi-codegen" --config "$contract/oapi-codegen.yaml" "$contract/openapi.yaml"
    done
    ;;
  generate-ts)
    cd "${2:-$root}"
    for contract in "$fixture" "$access" "$family" "$preferences"; do
      node "$root/tools/openapi-typescript/node_modules/openapi-typescript/bin/cli.js" --redocly "$contract/redocly.yaml"
    done
    ;;
  audit)
    status=0
    npm audit --include=dev --package-lock-only || status=1
    npm audit --include=dev --package-lock-only --prefix tools/openapi-typescript || status=1
    exit "$status"
    ;;
  test-http|test-browser)
    if [[ "$1" == test-browser ]]; then
      node tools/browser-preflight.mjs
    fi
    scratch=$(mktemp -d)
    trap 'rm -rf "$scratch"' EXIT
    fixture_binary="$scratch/contractfixture.test"
    (
      cd backend
      export GOTOOLCHAIN="$go_version"
      go test -c -o "$fixture_binary" ./internal/contractfixture
      go version
      go env -json GOEXPERIMENT GOFLAGS
      go version -m "$fixture_binary"
      if [[ "$1" == test-browser ]]; then
        exit
      fi
      decoder=$(go list -f '{{range .GoFiles}}{{println .}}{{end}}' github.com/getkin/kin-openapi/openapi3filter |
        grep -E '^req_resp_decoder_jsonv[12]\.go$')
      PUDELKOWO_FIXTURE_JSON_DECODER="$decoder" PUDELKOWO_FIXTURE_SPEC="$root/$fixture/openapi.yaml" \
        go tool test2json "$fixture_binary" -test.v=test2json -test.timeout=30s \
          -test.run='^Test(RawWireMatrix|FixtureTransport)$' | node "$root/tools/openapi/wire-report.mjs"
    )
    export PUDELKOWO_FIXTURE_BINARY="$fixture_binary"
    if [[ "$1" == test-http ]]; then
      GOTOOLCHAIN="$go_version" go -C backend test ./internal/individualaccess ./internal/familyaccess ./internal/profilepreferences
      node --test tests/fixtures/openapi/success.test.mjs
    else
      export PUDELKOWO_FIXTURE_STATIC="$scratch/browser"
      export PUDELKOWO_FIXTURE_SPEC="$root/$fixture/openapi.yaml"
      node_modules/.bin/vite build tests/fixtures/openapi/browser --base ./ --outDir "$PUDELKOWO_FIXTURE_STATIC" --emptyOutDir
      # Ask the kernel for a run-specific port. Go still requires an exclusive bind.
      port=$(node --input-type=module -e '
        import { createServer } from "node:net"
        const listener = createServer().listen(0, "127.0.0.1", () => {
          process.stdout.write(String(listener.address().port))
          listener.close()
        })
      ')
      export PUDELKOWO_FIXTURE_ADDR="127.0.0.1:$port"
      mkdir -p test-results/openapi
      PUDELKOWO_FIXTURE_RESULTS=$(mktemp -d "$root/test-results/openapi/run.XXXXXXXX")
      export PUDELKOWO_FIXTURE_RESULTS
      if node_modules/.bin/playwright test --config playwright.openapi.config.ts --project chromium; then
        rm -rf "$PUDELKOWO_FIXTURE_RESULTS"
      else
        status=$?
        echo "OpenAPI Playwright artifacts: $PUDELKOWO_FIXTURE_RESULTS" >&2
        exit "$status"
      fi
    fi
    ;;
  metadata)
    echo "oapi-codegen"
    "$bin/oapi-codegen" --version
    echo "oasdiff"
    "$bin/oasdiff" --version
    echo "openapi-typescript"
    node tools/openapi-typescript/node_modules/openapi-typescript/bin/cli.js --version
    echo "TypeScript (generator tool)"
    node tools/openapi-typescript/node_modules/typescript/bin/tsc --version
    echo "TypeScript (web application)"
    node node_modules/typescript/bin/tsc --version
    npm ls --depth=0 openapi-fetch
    cd backend
    export GOTOOLCHAIN="$go_version"
    go version
    go env -json GOEXPERIMENT GOFLAGS
    go list -m all
    go version -m "$bin/oapi-codegen"
    if [[ -n "${2:-}" ]]; then
      go list -f '{{range .GoFiles}}{{println .}}{{end}}' github.com/getkin/kin-openapi/openapi3filter
      go version -m "$2"
    fi
    ;;
  *)
    echo "Usage: $0 {install|lint|generate-go|generate-ts|audit|test-http|test-browser|metadata [absolute-fixture-binary]}" >&2
    exit 2
    ;;
esac
