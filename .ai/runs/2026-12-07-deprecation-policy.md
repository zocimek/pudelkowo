# Deprecation policy and Storybook docgen verification

Goals: Prefer supported APIs, dependencies and configuration and verify the current Storybook exception.
Specification: [Engineering standards](../specs/implemented/2026-12-04-engineering-standards.md#deprecated-apis-dependencies-and-configuration)
Status: done

## 2026-12-07

Added the policy and review reference. The default Storybook build on TS 7.0.2 fell back to builder docgen. An isolated server-docgen probe with a separate TS6 package selected tsc 6.0.3 on clean install.
The documented side-by-side setup passed 94 catalog checks with tsc 7.0.2 but exposed TS 6.0.3 as the workspace API. Kept the locked dependency graph and documented the stable TS 7.1+ migration check in the contributor guide.
Remaining: none.
