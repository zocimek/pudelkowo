# Backward compatibility

| Surface | Protected behavior | Evidence for a change |
| --- | --- | --- |
| Existing [hash routes](src/routes.ts) | Root, section and exercise deep links resolve when opened directly or restored under a deployment subpath. | Exercise an old URL in a production build. Preserve an alias or document the migration and obtain approval for a break. |
| Existing [language preference](src/localePreference.ts) | A saved PL or EN preference survives reload. Missing, invalid or inaccessible storage permits continued use. | Test an older stored value and denied storage. Migrate a renamed key without clearing other origin data. |
| Assembly, from interpreter release | Documented opcode effects, box semantics, control flow, input consumption, whitespace and consistent Step/Run/Check results. | Identify the reference edition and affected programs. Freeze independent expected traces and exact outputs. Explain any compatibility correction and its effect on saved solutions. |
| Materials, programs and progress, from first persisted or distributed format | Stable material IDs and the meaning of versioned exports, shared examples and local learning records. | Read a prior-version fixture and verify migration, round trip and safe rejection of unknown versions. Preserve the original on failure. |

For a deliberate breaking change, name affected users, alternatives, migration or recovery, tests and human approval in the spec or PR. The prototype supplies UX examples. Language behavior is grounded in the documented Assembly edition and compatibility fixtures.
