#!/bin/sh
# om-prepare-test-env: generated entrypoint (contract v2)
# regenerate with: om-prepare-test-env --regenerate
# history:
#   2026-12-08 generated the checkout-owned full-stack QA recipe.
set -eu
exec node "$(dirname "$0")/test-env.mjs" up "$@"
