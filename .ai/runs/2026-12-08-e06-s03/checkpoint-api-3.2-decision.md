# API-3.2 dialect decision

Select OpenAPI 3.1.0 for the synthetic fixture. The committed candidate at `3e360f3c30bb97f807afc0925ede98976c3666e5c13a30fb67cbdecc34af184e` passed the complete gate. No reproducible 3.1 interoperability failure triggered a dialect replacement. The 3.0.3 run below exercised the fallback procedure only. The dated execution spec retains reviewed blob `6ee00ab84933d5e75d6d66beafeac1cbbc8cb52163b80170d53c956eee2c15c0`.

## Actual candidate

Run from the root after the [clean-checkout setup](../../../README.md#prepare-a-clean-checkout-for-validation).

```sh
npm run check:api
fixture_metadata=$(mktemp -d)
(cd backend && GOTOOLCHAIN=go1.27.4 go test -c -o "$fixture_metadata/fixture.test" ./internal/contractfixture)
npm run metadata:api -- "$fixture_metadata/fixture.test"
npx playwright --version
```

Local native macOS arm64 runs unset `GOROOT` and reused isolated caches with `GOPATH=/private/tmp/pudelkowo-go`, `GOMODCACHE=/private/tmp/pudelkowo-go-mod` and `GOCACHE=/private/tmp/pudelkowo-go-build`. Metadata recorded Node 26.13.1, npm 11.20.0, Go 1.27.4, oapi-codegen 2.9.0 with kin-openapi 0.153.0 in the generator, oasdiff 1.42.0, openapi-typescript 7.13.0 with TypeScript 5.9.3, root TypeScript 7.0.2, openapi-fetch 0.17.0, Playwright 1.65.1 and Chromium 159.0.8154.6. The fixture binary resolved Echo 5.4.7, echo-v5-middleware 0.3.0, kin-openapi 0.152.0, runtime 1.9.1 and nullable 1.2.0. `GOEXPERIMENT` and `GOFLAGS` were empty. The resolved Go filter selected `req_resp_decoder_jsonv2.go`.

| Gate | Observed result |
| --- | --- |
| Structural lint | Exit 0 at WARN threshold with internal references only. |
| Generated output and TypeScript compilation | Go and TypeScript regenerated identically from two absolute paths. All six stale, obsolete and missing output controls passed. Root compiler accepted the generated types and checked consumer. |
| Compatibility | PR base `8e2d783962a545cf10ed2f4368b52d171c086a32afe66a0a19af476c2b2313ac` predates the fixture. The required-count and nullability removals each independently produced exit 1 and the expected ERR on `count` and `POST /fixture/{probe}`. Added optional property produced INFO in changelog and passed the WARN gate. Removing count produced WARN and exit 1. The unreadable baseline reported exit 102 and the readable identical baseline recovered. |
| Wire and typed HTTP | All 28 raw cases, eight transport cases and the real typed success/error branches passed. Representative outcomes include absent/null/zero/value, duplicate count rejected by jsonv2 before the marker, case-variant key ignored, nested label validation and safe fixed problem replies with expected invocation counts. Known-length and chunked 4096-byte requests passed. Both 4097-byte requests returned 413 before application entry. |
| Decision A | Raw `7.0` and `7e0` each passed validation (one marker call), then generated binding returned safe 400 `invalid_request` with zero application calls. Canonical `7` returned 200 and `value`/7 with one application call. |
| Chromium | The isolated same-origin check observed the synthetic cookie with credentials include and its absence with omit. |

The [Linux PR verification job](https://github.com/zocimek/pudelkowo/actions/runs/48172867792/job/147855127889) completed successfully on the same commit, including the checksum-verified installer and `npm run check:api`. Refresh CI on the final PR head.

## Procedural fallback rehearsal

Create two detached worktrees at `3e360f3` with `git worktree add --detach <path> 3e360f3`. Install the same pins in each or link the ignored `node_modules`, `tools/openapi-typescript/node_modules` and `tools/openapi/.bin` from the prepared source checkout.

1. In the first checkout, append an inert comment to `tests/fixtures/openapi/generated/schema.ts`, commit that one file and run `npm run check:api`. Scratch commit `5e0a895feb846dca22e75187d504583dbb9f5f7c039f1e2dc4be1155c91694e3` exited 1. The TypeScript generation stage found a modified file on both paths. The TypeScript obsolete-file control also detected the extra pre-existing difference. Lint, compatibility, compilation, HTTP and Chromium passed.
2. In the second checkout, change `openapi: 3.1.0` to `openapi: 3.0.3` and replace `type: [integer, 'null']` on count with `type: integer` and `nullable: true`. Run `npm run generate:api:go` and `npm run generate:api:ts`, then stage the fixture and both owned generated directories and commit. The resulting scratch commit `9bafda423d59025eca4c303dffe4eaef092ed5886a070ae7c07f7ad3737a9131` differed only in those schema keywords because both generators produced byte-identical tracked outputs.
3. Run `npm run check:api` in the second checkout. It exited 0 with the same six stages, same-dialect controls and wire case IDs, including both Decision A token rejections. Remove both disposable worktrees when finished.

For the rehearsal, compare recorded fixture blobs `432dad13f8b5393e09e13009c7525be85ee31f6de9515b0ead5b536d2902a5e2` (3.1) and `372858f5c99b24cef2aba127b8cb877d06986371e52db92a96efa6e46655e746` (3.0). Run the following in both directions with `{}` as the config and separate temporary files for the two blobs.

```sh
tools/openapi/.bin/oasdiff --config "$empty_config" changelog "$base" "$revision" --allow-external-refs=false --format json
tools/openapi/.bin/oasdiff --config "$empty_config" breaking "$base" "$revision" --allow-external-refs=false --fail-on WARN --format json
```

Each unfiltered changelog returned exactly one finding on `count`, `POST /fixture/{probe}`, operation ID `probeFixture`, section `paths`.

| Direction | Rule and full finding text | Changelog exit | WARN gate |
| --- | --- | --- | --- |
| 3.1 to 3.0 | INFO `request-property-became-nullable`, “the request property `count` became nullable”, fingerprint `94a5960b868b`, count type at 3.1 lines 68–71 and 3.0 line 70 | 0 | Empty report, exit 0 |
| 3.0 to 3.1 | ERR `request-property-became-not-nullable`, “the request property `count` became not nullable”, fingerprint `dbfa1fec32ca`, inverse source locations | 0 | Same single ERR, exit 1 |

A future actual switch requires review of its specific blobs and raw findings. This rehearsal used no oasdiff exception.

## Limits

Decision A accepts the decimal and exponent spelling deviation for this fixture only. Revisit it when designing the first public API contract. The duplicate-key observation belongs to the pinned decoder build. The fixture exercises one operation on loopback with a disposable cookie. Production identity, CORS and public API compatibility policy remain outside the experiment. The first public-contract specification owns supported-release comparison.
