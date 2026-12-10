# Design handoff · Accounts, Profiles & Application Shell

For the implementer of #31, #32, #33 (preferences) and #36 (session exit). The behaviour contract is the [spec](../../specs/2026-12-07-accounts-profiles-application-shell.md). This file adds only the UI decisions an implementer would otherwise have to guess. It follows the [design index](../README.md) and the [2026-12-09 audit](../2026-12-09-ux-audit.md).

## State of work

| Item                                         | State                                                                                                                    | Rule for this increment                                                                                                                                                                                                |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| #65 family profiles, #67 profile preferences | Merged to `main` on 2026-12-10 (with #64)                                                                                | The header change below is now unblocked and ships as its own follow-up PR on top of `main`.                                                                                                                           |
| Production shell                             | `LearnerShell` with `publicNavigation` on `main`. It still uses the Pracownia/Zadania/Postępy labels and has no Academy. | The shell switches to Orbita navigation (Akademia, Laboratorium, Biblioteka, Więcej) when Academy and Library routes exist. Until then, keep the existing links ([compatibility](../../../BACKWARD_COMPATIBILITY.md)). |

## Screens and references

| Journey                                                 | Storybook                                              | Prototype (simulated)               | Spec                  |
| ------------------------------------------------------- | ------------------------------------------------------ | ----------------------------------- | --------------------- |
| Sign in, register, verify, recover                      | `screens-account--access`                              | s10, s16, s17                       | #31                   |
| Choose or create a family profile, return to management | `screens-account--profiles`                            | s11, s18                            | #32                   |
| Leave the device, incomplete offline exit               | `screens-account--session`                             | s15 (presets "P15", "Offline exit") | #36                   |
| Shell, language, theme, More menu                       | `product-header--playground`, `screens-learning--home` | Every screen                        | Shell row of the spec |
| Settings: profile language versus account security      | No full-screen story                                   | s15                                 | #33                   |

## Decision to implement after #67 · active profile in the header (audit finding 2)

| State                 | Desktop                                                                                                                                                                                                        | 320 px                                                                                               |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Guest                 | Button "Zaloguj się" / "Sign in" at the right of the header, before PL/EN                                                                                                                                      | Short form next to the menu button                                                                   |
| Family learner        | Button with the profile alias and a caret. Its menu: "Zmień profil" / "Switch profile", "Ustawienia" / "Settings", "Zakończ na tym urządzeniu" / "Finish on this device"                                       | The alias is truncated with an ellipsis after about 10 characters and stays visible outside the menu |
| Individual learner    | Same button and menu without "Zmień profil". The individual session has no alias (it carries only a profile ID), so the trigger shows the localized account label "Konto" / "Account", as the shell does today | Same as family                                                                                       |
| Manager in the picker | Alias button hidden, because the picker is the context                                                                                                                                                         | Same                                                                                                 |

- **Dependency:** showing a personal name for an individual learner needs a display-name decision and a field in the individual session contract (`contracts/individual-access/v1/openapi.yaml`). Until both exist, the individual trigger keeps the account label.
- **Components:** use the shadcn/ui DropdownMenu composition already used by "Więcej" (`src/components/Header.tsx`). The trigger exposes the full alias as its accessible name. Escape returns focus to the trigger.
- **Placement:** remove the alias from the "Więcej" menu so it is not duplicated.
- **Exit:** "Zakończ na tym urządzeniu" opens the existing exit flow (s15). Its confirmation keeps Cancel as the initial focus.
- **Tests:** after a profile switch the header shows the new alias before any private content renders (R07). Check PL and EN, both themes, 320 × 568 at 200% text, and keyboard order (alias before PL/EN).

## Required states

Use the states in the spec's Delta. The UI-specific additions:

- **Exit confirmation on an untrusted device:** the [spec lifecycle row](../../specs/2026-12-07-accounts-profiles-application-shell.md#q05q06-decision-boundaries) already settles this case. Cancel keeps the unsent work in memory; a confirmed exit clears it. Wording: PL "Masz zmiany, których nie wysłano. Jeśli wyjdziesz teraz, znikną z tego urządzenia." EN "You have changes that were not sent. If you leave now, they will be removed from this device." Buttons "Zostań" / "Stay" (initial focus) and "Wyjdź" / "Leave". Trusted-device copies and retention remain with Q06 (audit finding 18).
- **Transfer with nothing to move:** explain why the list is empty instead of showing only a disabled button (finding 11).
- **Home secondary link:** "Konto dla dorosłego" ("Account for an adult") becomes the same "Zaloguj się" ("Sign in") entry as the header (finding 15).

## Production versus simulation

The prototype's sign-in, mailbox, family password and trust choice are simulations. "Dane do wypróbowania" ("Sample data") and the `@example.test` hint must not ship. Production uses `src/api/individual-access/client.ts` and `src/api/family-access/client.ts` (#65), and `src/api/profile-preferences/client.ts` (#67, preferences).

## Gaps and blockers

Q05 blocks registration and recovery for minors. Q06 blocks export, deletion and the trusted-device exit wording. Settings has no full-screen story yet: compose it from LearnerShell, TextField, Select and Feedback, and capture it in the PR.
