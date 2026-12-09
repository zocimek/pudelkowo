# Lesson 7 · Orbita prototype map

The target for PR #52 has **20 addressable views, 93 named primary states and 14 acceptance walks**. The inventory counts each state once under its owning flow. The exit row identifies outcomes rendered at the destination. Tab, material, locale, theme, moderator layout and input combinations do not multiply that count. The previous 15/68/9 inventory describes the pre-Orbita build. Existing s01–s15 anchors retain their material and review identities. Direct entries use `?material=<path>#sNN` or the screen hash. The immutable gray revision-001 remains the separate synthetic research specimen.

### Authority and scope

- **Owner decisions.** [D04](../../.ai/specs/research/decisions/D04-optional-accounts-and-sync.md) governs optional identity, isolation, selective transfer after acknowledgement and competing drafts. [D08](../../.ai/specs/research/decisions/D08-independent-learning-and-feature-sequence.md) separates guest, individual and family access. Verified email/password, optional trusted-device access, manager confirmation and guest exit are distinct choices. [D09](../../.ai/specs/research/decisions/D09-local-first-autosave.md) separates volatile edits, permitted local checkpoints and server acknowledgement.
- **Proposed delivery contracts.** [Accounts and shell](../../.ai/specs/2026-12-07-accounts-profiles-application-shell.md), its future-consumer contract, [Assembly Laboratory](../../.ai/specs/2026-12-07-assembly-laboratory.md) and [Educational Core](../../.ai/specs/2026-12-07-educational-core-materials-and-library.md) describe production verification, expiry, context isolation, immutable material revisions and storage recovery. No production service is introduced by this map. Q05 retains eligibility, consent and recovery authority. Q06 retains private durable storage, retention and erasure. Q02 limits executable semantics.
- **Accepted composition and fixture evidence.** The [Orbita screen map](../../docs/design-system.md#screen-map) supplies shell, home, Academy, library, workspace and account compositions. Story aliases, case arrays, verdicts, mailbox links and clocks are prepared examples. #52 computes checks and replays from the learner's current draft. Its account, trust, transfer, offline exit and second-device outcomes use fictional records in the current page. Reload starts a new rehearsal. Do not collect credentials, send mail or infer authorization from a displayed alias.

## Screen inventory and transitions

| View and audience | Primary states | Actions and destinations | Orbita reference and observation |
| --- | --- | --- | --- |
| s01 · Choose an exercise, guest or profile | Populated, empty (2) | #29. “Zadanie” opens s03 or s05; “Jedna historia, kilka pytań” opens s02. An empty list explains why there is nothing to open. | Headings, links, focus tokens. Child opens a single question and points to a group of questions. |
| s02 · Understand the trays, learner and co-learning parent | Full example, minimal (2) | #22. In Full example, EX01 shows “Policz żetony taca po tacy: 4 + 4 + 4 = 12” and “A + A + A = 12”, then a typed question “Jaka liczba kryje się pod A?” (answer 4, with feedback). The closed hint states the meaning of A. Members s03/s07/s05 stay freely selectable. Minimal omits optional help. Direct s05 remains available. | Disclosure, native links, data typography. Child types the number under A and explains it. Record the first point the parent helps. |
| s03 · Answer one question, learner | Fresh, edited, checked empty, format error, wrong value, correct (6) | #21/#22. Edit clears old feedback. Return via s02 or s01 and see the same current attempt. A practice entry returns to s14 under EX08 scoring. | Learning, TextField, Button, Feedback. Child uses the correction to make and check another attempt. |
| s04 · Recover an unavailable exercise, learner | Missing material (1) | #29. Invalid or missing fixture → “Wybierz inne zadanie” → s01. | Heading, native link. Child finds another exercise without adult navigation. |
| s05 · Solve an assigned program task | Build, preparing, unavailable, empty, stepping, playing, stopped, finished, invalid target, execution fault, limit, unchecked results, checked pass, checked fail, stale results, case replay (16) | Direct program and scenario member share the draft. Expand/collapse material in each tab. Check fresh runs, replay the case input, repair, recheck, or return to manual input. | Laboratory Build, Execution and Results. Point out actual printed output and the next line. |
| s06 · Start or resume, visitor or returning learner | First visit, resumable, profile active (3) | #28/#31/#42. First visit shows A=2 and “Zwiększ A o 1”. “Wykonaj krok” updates the same box to 3 and explains the change. The workshop link is available immediately. Library, academy, practice, progress and optional adult account are secondary. Resume → saved activity fixture. | Header/navigation composition, Button, links. Child begins a task without prompting or registration. |
| s07 · Learn a method, learner and co-learning parent | Lesson entry, prediction, gap, hint, explanation, retry, completed (7) | #23/#25. EX05 prediction → hint → revision → gap → s05. Help alone leaves the lesson started. s08 returns to the current step. | Learning, Disclosure, Select, Feedback. Child predicts a value and requests a clue when needed. Parent records which clue first lets the child continue. |
| s08 · Consult instruction guide, learner | Index, worked entry (2) | #27. EX06 shows an official name, operands and resulting line or box value. Return → originating s05/s07 with draft intact. | Disclosure, semantic list, MemoryBox. Child points to the operand or destination used in the example. |
| s09 · Resume work or inspect sending, guest/active profile | Empty, started, completed, storage unavailable, damaged record, save failed, local result, pending check, confirmed score, check failed (10) | #28/#33/#37/#40. “Moje zadania” separates drafts/completions and resumes s03/s05/s07/s14. “Czy odpowiedź została wysłana?” uses the four R08 labels below, including work still on this device. Retry a save or explicit submission; imported work starts local. Guest transfer → s10/s12; device choice → s13. | Lists, Button, Feedback, Disclosure. Child resumes unfinished work, then explains whether a separate result still needs checking. |
| s10 · Sign in or request an account | Sign-in, private entry, address validation, failed credentials, own-device options, trust unavailable, registration request (7) | Home and guest progress open the same sign-in form. The learning link returns to the originating public material or guest progress. A cold private link offers guest home. Sign-in resolves the example email to personal s09 or the family's s11. The separate `?material=access/register#s10` entry requests an activation link. | Account / Access. Both forms accept a typed address in the reserved example.test domain. Optional sample buttons fill the form. Invalid addresses and failed sign-ins focus the relevant field. Registration binds the link to the submitted address. |
| s11 · Manage family profiles | Empty family, alias entry, picker (3) | An empty family opens the first alias form. A returning parent answers “Who is learning now?” by picking a name. Select a learner and hand off to their s09. Selection consumes manager access. A direct return from learning goes through s18. | Account / Profiles. Parent identifies which learner will use the device. |
| s12 · Transfer chosen work, authorized profile holder | Select, partial, acknowledged (3) | #34. P12 selection → partial receipt → retry remaining item → receipt → s09. Cancel → own s09 without moving additional items. Unselected work stays listed for the guest. The selected practice run keeps its clock, submissions and score, and the Academy lesson keeps its current step and answer. Both links to the inverse question identify one answer. | Native checkboxes, Select, Feedback. Parent shows which record moved and which remains. |
| s13 · Pick a saved version, authorized learner/parent | Saved, second device, conflict, chosen (4) | #35. EX07 shows two labeled versions → choose → s05 with the selected draft or s09. | Disclosure, native choice, Button. Child distinguishes the two drafts by content; parent explains the choice. |
| s14 · Complete a timed set, learner | Rules, active, manual finish, expired, summary (5) | #39/#40. One fixture set. Start → switch tasks via s03 → submit or edit → finish manually or at expiry → frozen score → s09 history. | Learning, timer text, Button, results list. Child distinguishes entering an answer from submitting it and finds the score. |
| s15 · Leave or keep using this device | Settings, exit confirmation (including unsent work), cancelled (previous view), signed out (s06), offline exit pending (s06) (5 exit-flow states) | Cancel returns to the originating work or to s11 for a manager. Confirm online exit to s06. Offline confirmation clears private content immediately and opens guest use with an incomplete-exit warning until a simulated reconnect. | Account / Session. The learner identifies whose work remains available. |
| s16 · Recover access via a one-use link | Request, sent, reset, expired, reset complete (5) | Public recovery entry, including a simulated link from the mailbox. Retry a request or explicitly return to sign-in. | Account / Access recovery. The prototype simulates delivery and uses rehearsal passwords in memory. An unknown example address receives the same request acknowledgement. |
| s17 · Verify a registration | Awaiting link, link opened, expired, verified (4) | Explicitly complete activation using a fictional credential. Opening the link alone grants no session. Choose the learning intent and set the example password after opening the link. Then sign in explicitly. | Account / Access verification. |
| s18 · Return to family management | Confirmation, denied (2) | A locked family learner or manager at the device can request the picker. Type the family rehearsal password again. Incorrect proof focuses the field. Cancel returns to the same learner. | Account / Profiles confirmation. No sibling details before success. |
| s19 · Experiment in the standalone Lab | Editable example, empty draft, edited, stepping, finished (5) | Public Lab navigation opens a separate scratch draft at step zero. Step and Run consume the current input. Return to assigned work from s09 or its material link. | Laboratory / standalone. No task disclosure or case check. |
| s20 · Choose an Academy lesson | Path (1) | Public Academy navigation opens the path. Choose the tray activity to enter s07. The existing lesson link still enters the lesson directly. | Learning / Academy path. |

## Screen acceptance criteria

These are observable slices of the production specifications rehearsed by the prototype. The [expanded platform specification](../../.ai/specs/2026-12-04-expanded-learning-platform.md#summary) assigns its screen journeys and success criteria to the product concept. The Academy and guide rows below identify the individual journey in that table.

| View | Specification and criterion | Observable behavior |
| --- | --- | --- |
| s01 | [Educational Core · Choose another starting point](../../.ai/specs/2026-12-07-educational-core-materials-and-library.md#scenario-choose-another-starting-point) | Open the tray scenario from the populated library, then return and open the standalone lock. |
| s02 | [Educational Core · Minimal scenario](../../.ai/specs/2026-12-07-educational-core-materials-and-library.md#scenario-minimal-scenario) | The minimal tray scenario offers its questions without the optional worked example. |
| s03 | [Educational Core · Signed answer and retry](../../.ai/specs/2026-12-07-educational-core-materials-and-library.md#scenario-signed-answer-and-retry) | On the inverse question, an expression gets format guidance. Replace it with 7 and check again to see success. |
| s04 | [Educational Core · Empty or unavailable](../../.ai/specs/2026-12-07-educational-core-materials-and-library.md#scenario-empty-or-unavailable) | The missing material offers a link that opens the exercise library. |
| s05 | [Assembly Laboratory · Trace the tray example](../../.ai/specs/2026-12-07-assembly-laboratory.md#scenario-trace-the-tray-example) | Replay the failed case with input 2. Step reads 2 into A and finishing prints 4. |
| s06 | [Accounts and shell · Enter learning as a guest](../../.ai/specs/2026-12-07-accounts-profiles-application-shell.md#added-requirement-enter-learning-as-a-guest) | A first-time visitor can open the tray activity from Home and start learning as a guest. After the first step, Home offers “Zacznij pierwszą lekcję” (s07) as the primary link and the Lab as secondary. |
| s07 | [Academy → chapter → lesson, Interaction and feedback](../../docs/product-concept.md#screen-map-and-end-to-end-journeys) | During prediction, request the first hint. A second request reveals the more specific instruction to add four. |
| s08 | [Assembly guide → instruction → example, Interaction and feedback](../../docs/product-concept.md#screen-map-and-end-to-end-journeys) | Open Zwiększ. The example names A and B and shows B changing from 8 to 12 when A is 4. |
| s09 | [Accounts and shell · Feedback](../../.ai/specs/2026-12-07-accounts-profiles-application-shell.md#contract-for-future-consumers) | After a failed save, progress displays the failure and offers a retry. Retry clears the warning. |
| s10 | [Accounts and shell · Register, verify, sign in](../../.ai/specs/2026-12-07-accounts-profiles-application-shell.md#api-and-uiux) | Submitting a fictional address with a wrong password keeps sign-in editable and displays an inline correction. |
| s11 | [Accounts and shell · Choose or add family profile](../../.ai/specs/2026-12-07-accounts-profiles-application-shell.md#api-and-uiux) | A new family can create its first alias, then choose that alias in the picker. |
| s12 | [Foundations · Selective guest transfer — move guest work](../../.ai/specs/2026-12-04-full-stack-foundations.md#private-learning-contracts-and-acceptance-ownership) | After a partial transfer and retry, the receipt lists both selected records and the unselected lock still belongs to the guest. |
| s13 | [Accounts and shell · Activity and concurrency / Feedback](../../.ai/specs/2026-12-07-accounts-profiles-application-shell.md#contract-for-future-consumers) | Open the conflict and inspect both labeled drafts before choosing which program to open. |
| s14 | [Expanded platform · Browser-visible test cases](../../.ai/specs/2026-12-04-expanded-learning-platform.md#proposed-design) | Finish manually or expire the practice set. Reopen its summary from progress and see the same frozen score. |
| s15 | [Accounts and shell · Cancel or finish logout](../../.ai/specs/2026-12-07-accounts-profiles-application-shell.md#scenario-cancel-or-finish-logout) | Cancel the unsent-work warning to resume the same profile. Confirm it to open the guest home. |
| s16 | [Accounts and shell · Recover access](../../.ai/specs/2026-12-07-accounts-profiles-application-shell.md#api-and-uiux) | An expired recovery link offers a new request. Completing a reset offers an explicit return to sign-in. |
| s17 | [Accounts and shell · Competing registrations](../../.ai/specs/2026-12-07-accounts-profiles-application-shell.md#scenario-competing-registrations) | Open a fresh verification link. Opening it alone leaves the visitor signed out. After activation, the visitor explicitly signs in with the chosen credential. |
| s18 | [Accounts and shell · Shared device after family handoff](../../.ai/specs/2026-12-07-accounts-profiles-application-shell.md#scenario-shared-device-after-family-handoff) | A learner requesting management sees a password prompt. Wrong proof preserves the learner context and withholds sibling choices. |
| s19 | [Assembly Laboratory · First standalone visit and return to an empty draft](../../.ai/specs/2026-12-07-assembly-laboratory.md#scenario-first-standalone-visit-and-return-to-an-empty-draft) | Open the standalone Lab. Step the editable example once and observe A change from 0 to 4. |
| s20 | [Academy → chapter → lesson, Entry and goal](../../docs/product-concept.md#screen-map-and-end-to-end-journeys) | Choose the tray lesson on the Academy path to enter its first learning activity. |

## State coverage

Both browser passes began at guest Home on port 4297 in a fresh Chromium context. All 93 states were reachable on `b124bc2`. The table records the UI actions, the observed result and the text identifying the simulation on the learner screen. Inspect the result with **Prototype review** closed. Open that disclosure to use **Simulation** or **Screen map**. A starting state named in another row includes that row’s setup. “Fresh s06” means reopening the root of the isolated preview. The rehearsal passwords and addresses below belong to the prototype.

The baseline and revised passes used the same routes. The [PR #52 browser receipts](https://github.com/zocimek/pudelkowo/pull/52#issuecomment-7521288050) also cover repair and transfer. Its [account walkthrough](https://github.com/zocimek/pudelkowo/pull/52#issuecomment-7520769169) covers typed addresses and explicit activation. The checklist below counts states from the merged map once, including the three s15 outcomes observed at their destinations.

| Caption key | Text visible in the Polish UI |
| --- | --- |
| Materials | Symulacja lekcji · materiały przykładowe |
| Device session | Symulacja sesji na tym urządzeniu |
| Account | Symulacja konta · fikcyjne dane |
| Clock | Symulacja zegara · czas zmienia moderator |
| Records | Przykład z fikcyjnymi danymi. Używaj danych przykładowych. |
| Lab | Symulacja przykładu |
| Address | W prototypie użyj adresu z końcówką @example.test. |

In the last column a single key means the same caption was visible in both passes. An arrow shows the wording before and after the change. A dash means the baseline displayed the activity or outcome without a simulation caption. The address hint and inline example wording are recorded separately where visible. The revised clock caption identifies who advances the clock.

| State | Start | Action or moderator preset | Visible result | Caption (base → revised) |
| --- | --- | --- | --- | --- |
| s01 Empty | s01 Populated | Simulation → Empty library | Biblioteka jest teraz pusta | — → Materials |
| s01 Populated | Fresh s06 | Simulation → Populated library | Kod kłódki | — → Materials |
| s02 Full example | s01 Empty | Simulation → Full scenario | 3+3+3+3 = 12 | — → Materials |
| s02 Minimal | s02 Full example | Simulation → Minimal scenario | Wybierz pytanie, without the worked example | — → Materials |
| s03 Checked empty | s03 Fresh | Sprawdź | Wpisz odpowiedź i sprawdź ją | — → Materials |
| s03 Correct | s03 Wrong value | Enter 7 → Sprawdź | Dobrze | — → Materials |
| s03 Edited | s03 Checked empty | Enter 1+2 | 1+2 in answer field | — → Materials |
| s03 Format error | s03 Edited | Sprawdź | Wpisz wynik jako liczbę całkowitą | — → Materials |
| s03 Fresh | s02 Minimal | Simulation → Direct inverse | Empty answer | — → Materials |
| s03 Wrong value | s03 Format error | Enter 8 → Sprawdź | Spróbuj jeszcze raz | — → Materials |
| s04 Missing material | s03 Correct | Simulation → Missing link | Materiał jest niedostępny | — → Materials |
| s05 Build | s05 Unavailable | Spróbuj ponownie | Twój program | Lab |
| s05 Case replay | s05 Checked fail | Odtwórz ten przypadek · 2 | Aktywne wejście testowe · 2, first line next | Lab |
| s05 Checked fail | s05 Unchecked results | Sprawdź wszystkie przypadki | Wyniki sprawdzania · 1/3 | Lab |
| s05 Checked pass | s05 Stale results | Simulation → F2 → Sprawdź | Wyniki sprawdzania · 3/3 | Lab |
| s05 Empty | s05 Build | Simulation → F1 → select and remove lines 4, 3, 2, 1 | Program jest pusty | Lab |
| s05 Execution fault | s05 Invalid target | Simulation → F1 → Palette → Wczytaj do → Wykonanie → Uruchom | Brakuje kolejnej liczby do wczytania | Lab |
| s05 Finished | s05 Stopped | Uruchom | 8 printed | Lab |
| s05 Invalid target | s05 Finished | Simulation → F5 | Wybierz istniejącą linię | Lab |
| s05 Limit | s05 Execution fault | Simulation → F6 → Wykonanie → Uruchom | Zatrzymano powtarzające się kroki | Lab |
| s05 Playing | s05 Stepping | Odtwarzaj | Pauza | Lab |
| s05 Preparing | Fresh s06 | Simulation → P06 · Preparing | Przygotowujemy przykład | — → Lab |
| s05 Stale results | s05 Case replay | Budowanie → Palette → Zwiększ → Wyniki | Program się zmienił | Lab |
| s05 Stepping | s05 Empty | Simulation → F1 → Krok | A = 4 | Lab |
| s05 Stopped | s05 Playing | Zatrzymaj | Zatrzymano po ostatniej ukończonej instrukcji | Lab |
| s05 Unavailable | s05 Preparing | Simulation → P06 · Unavailable | Nie można teraz uruchomić przykładu | — → Lab |
| s05 Unchecked results | s05 Limit | Simulation → F1 → Wyniki | Sprawdź program, aby zobaczyć wynik | Lab |
| s06 First visit | s04 Missing material | Simulation → P01 · First visit | Wykonaj krok | — → Device session |
| s06 Profile active | s06 Resumable | Simulation → Trusted learner return → Więcej | Koło (profile in shell) | — → Device session |
| s06 Resumable | s06 First visit | Simulation → P09 · Return visit | Program do liczenia · Kontynuuj zadanie | — → Device session |
| s07 Completed | s07 Gap | Wybierz instrukcję → Zwiększ B o A → Sprawdź | B = 12 | — → Materials |
| s07 Explanation | s07 Retry | Enter 8 → Sprawdź | Cztery żetony i jeszcze cztery to osiem | — → Materials |
| s07 Gap | s07 Explanation | Dalej | Która instrukcja doda | — → Materials |
| s07 Hint | s07 Prediction | Podpowiedź | Każda taca to jeden ruch | — → Materials |
| s07 Lesson entry | s20 Path | Open tray lesson | B = 0 | — → Materials |
| s07 Prediction | s07 Lesson entry | Opróżnij pierwszą tacę do pudełka B | W pudełku B są 4 żetony | — → Materials |
| s07 Retry | s07 Hint | Enter 7 → Sprawdź | Na razie zebrano 4 żetony. Dolicz jeszcze jedną tacę. (B stays 4, 7 stays in the field) | — → Materials |
| s08 Index | s07 Completed | Pomoc do instrukcji | Jeżeli | — → Materials |
| s08 Worked entry | s08 Index | Zwiększ | po dodaniu w B będzie 12 | — → Materials |
| s09 Check failed | s09 Pending check | Pokaż wynik sprawdzenia | Nie udało się sprawdzić | Records |
| s09 Completed | s09 Empty | Simulation → P09 · Return visit → Screen map → s09 | Ile żetonów? · Gotowe | Records |
| s09 Confirmed score | s09 Check failed | Spróbuj ponownie → Pokaż wynik sprawdzenia | Wynik potwierdzony | Records |
| s09 Damaged record | s09 Storage unavailable | Simulation → P09 · Damaged record | Tego zapisu nie można odczytać | Records |
| s09 Empty | Fresh s06 | Screen map → s09 | Tutaj pojawią się Twoje zadania | Records |
| s09 Local result | s09 Save failed | Simulation → P10 · Check fails | Wynik na tym urządzeniu · Twój wynik: 0/1 | Records |
| s09 Pending check | s09 Local result | Wyślij do sprawdzenia | Czeka na sprawdzenie | Records |
| s09 Save failed | s09 Damaged record | Simulation → P10 · Save failed | Nie udało się zapisać pracy | Records |
| s09 Started | s09 Empty | Simulation → P09 · Return visit → Screen map → s09 | Program do liczenia · Rozpoczęte | Records |
| s09 Storage unavailable | s09 Completed | Simulation → P09 · Storage unavailable | Zapis jest niedostępny | Records |
| s10 Address validation | s10 Private entry | Enter wrong → Zaloguj się | Wpisz przykładowy adres | Address → Account |
| s10 Failed credentials | s10 Address validation | Enter ola@example.test → Enter wrong → Zaloguj się | Sprawdź adres i hasło | Address → Account |
| s10 Own-device options | s10 Failed credentials | Check trusted device | Checked trust option beside the last-learner warning | Address → Account |
| s10 Private entry | s10 Sign-in | Simulation → P11 · Private link | Zaloguj się, aby otworzyć zapisaną pracę | Address → Account |
| s10 Registration request | s10 Trust unavailable | Załóż konto | Potwierdź adres e-mail | Address → Account |
| s10 Sign-in | Fresh s06 | Konto dla dorosłego | Zaloguj się | Address → Account |
| s10 Trust unavailable | s10 Own-device options | Simulation → Trust unavailable | Przeglądarka nie pozwala | Address → Account |
| s11 Alias entry | s11 Empty family | Enter Gwiazda | Gwiazda in name field | — → Account |
| s11 Empty family | s17 Verified | Zaloguj się → Enter Orbita7 → Zaloguj się | Utwórz pierwszy profil | — → Account |
| s11 Picker | s11 Alias entry | Utwórz profil | Kto teraz się uczy | — → Account |
| s12 Acknowledged | s12 Partial | Spróbuj ponownie | Przeniesiono: Ile żetonów?, Program do liczenia · Pozostało u gościa: Kod kłódki | Records |
| s12 Partial | s12 Select | Przenieś wybrane zadania | Część prac czeka | Records |
| s12 Select | s09 Confirmed score | Simulation → P12 · Transfer | Wybierz zadania gościa | Records |
| s13 Chosen | s13 Conflict | Tablet · trzy dodawania | Tablet · trzy dodawania and Otwórz | Records |
| s13 Conflict | s13 Second device | Wybierz zapis programu | Obie wersje są dostępne | Records |
| s13 Saved | s12 Acknowledged | Moje zadania → Otwórz na drugim urządzeniu | Zapisano odpowiedź | Records |
| s13 Second device | s13 Saved | Otwórz na drugim urządzeniu | Tablet · trzy dodawania | Records |
| s14 Active | s14 Rules | Zacznij | Pozostało sekund: 60 | Records → Clock |
| s14 Expired | s14 Summary | Nowy trening → Zacznij → Simulation → P14 · Expiry | Czas minął | Records → Clock |
| s14 Manual finish | s14 Active | Zakończ trening | Gotowe | Records → Clock |
| s14 Rules | Fresh s06 | Screen map → s14 | Masz 60 sekund | Records → Clock |
| s14 Summary | s14 Manual finish | Pokaż podsumowanie | Twój wynik: 0/2 | Records → Clock |
| s15 Cancelled | s15 Exit confirmation | Zostań | s09 · Nie udało się zapisać pracy | Records |
| s15 Exit confirmation | s15 Settings | Wyjdź | Masz niewysłaną pracę | — → Device session |
| s15 Offline exit pending | s15 Signed out | Simulation → Offline exit → Wyjdź → Wyjdź | s06 · Dane prywatne są ukryte | — → Device session |
| s15 Settings | Fresh s06 | Simulation → P10 · Save failed → Zakończ na tym urządzeniu | Dostęp na tę sesję | — → Device session |
| s15 Signed out | s15 Cancelled | Zakończ na tym urządzeniu → Wyjdź → Wyjdź | s06 · Jesteś teraz gościem | — → Device session |
| s16 Expired | s16 Reset complete | Simulation → Expired recovery link | Ten link wygasł | — → Account |
| s16 Request | Fresh s06 | Konto dla dorosłego → Odzyskaj dostęp | Wpisz adres, którego używasz | Address → Account |
| s16 Reset | s16 Sent | Otwórz link do zmiany hasła | Ustaw nowe hasło | “Hasło do tego przykładu” → Account |
| s16 Reset complete | s16 Reset | Enter Orbita8 → Ustaw nowe hasło | Hasło zostało zmienione | “przykładowym adresem” → Account |
| s16 Sent | s16 Request | Enter ola@example.test → Wyślij link do zmiany hasła | Jeśli konto istnieje | “przykładowej wiadomości” → Account |
| s17 Awaiting link | s10 Registration request | Enter test.rodzina@example.test → Wyślij link aktywacyjny | Link do aktywacji czeka | “przykładowej wiadomości” → Account |
| s17 Expired | Fresh s06 | Simulation → Expired activation link | Ten link wygasł | — → Account |
| s17 Link opened | s17 Awaiting link | Otwórz link aktywacyjny | Jak chcesz korzystać z konta | “Hasło do tego przykładu” → Account |
| s17 Verified | s17 Link opened | Chcę utworzyć profile dla dzieci → Enter Orbita7 → Aktywuj konto | Konto jest gotowe | “przykładowym adresem” → Account |
| s18 Confirmation | s11 Picker | Gwiazda → Zarządzaj profilami | Potwierdź dostęp opiekuna | — → Account |
| s18 Denied | s18 Confirmation | Enter wrong → Otwórz profile | Sprawdź hasło opiekuna | — → Account |
| s19 Editable example | s05 Checked pass | Screen map → s19 | Four editable instructions, starting with Wczytaj do A | Lab |
| s19 Edited | s19 Empty draft | Palette → Zwiększ | Program został zmieniony | Lab |
| s19 Empty draft | s19 Finished | Budowanie → Zacznij od pustego programu → Confirm Zacznij od pustego programu | Program jest pusty | Lab |
| s19 Finished | s19 Stepping | Uruchom | 8 printed | Lab |
| s19 Stepping | s19 Editable example | Krok | A = 4 | Lab |
| s20 Path | s06 Profile active | Close Więcej → Screen map → s20 | Żetony z trzech tac | — → Materials |

## Acceptance walks

The nine brief flows remain covered. Individual entry, empty family setup, learner handoff, manager return and credential recovery need their own walks because their actors, success destinations and recovery differ.

| Walk · actor and entry | Action and successful destination | Error, cancellation or return |
| --- | --- | --- |
| 1 · Parent and learner, shared s02 link | Count the same counters, type the number under A, open s05 without a prerequisite. | Leave hint closed or reveal it, then return to the scenario. |
| 2 · First guest at s06 | Take the one-step example, open an exercise via s01 or the tray program in s05. Answer and check without signing in. | Correct a rejected answer in place. s04 returns an unavailable link to s01. |
| 3 · Learner exploring s02 | Pick s03 or s05 in any order. Return to shared context, then reopen the same attempt. | A wrong answer retains its raw value. A missing member opens s04. |
| 4 · Guest learning Assembly from s20 | Open s07, predict and collect, consult s08, return to lesson, then take the assigned Lab to s09 progress. Open s19 separately for free editing. | Retry a prediction with a hint. Guide return preserves the lesson or draft. |
| 5 · Learner at s06 or s14 | Read rules, start, submit both s03 answers, finish or reach the fixture deadline. Inspect frozen score at s09. | An unsent edit cannot replace the last submitted answer. Return to the active set before expiry. |
| 6 · Returning authorized learner, s09 → s13 | Inspect both conflicting versions, choose the second-device program, open it in s05. | Both candidates survive until choice. Failed saves offer retry. A wrong profile cannot resume another learner’s draft. |
| 7 · Guest with local work at s09 | Enter s10. An individual returns to their own progress; a family selects a recipient. Open s12, explicitly select items and confirm. Inspect received work at s09. | Cancel to the active record. A partial receipt removes only acknowledged originals. Retry the remainder. Imported scores require explicit revalidation. |
| 8 · Guest debugging at s06 → s05 | Build → Execution → Results. F1, input 2, yields 4 instead of 6. Replay at step zero, step, return to Build, add a third increase before Print, then recheck for 3/3. Private s09 can explicitly submit the local result. | Edits rewind and mark prior results stale. Keep case input until restored manually. Distinguish pending, refused and confirmed receipts. |
| 9 · Learner leaving a shared device at s15 | Confirm exit, clear private view, open guest s06. Old private links return to s10. | Cancel to the same draft/profile. Offline exit opens guest learning immediately with a pending-exit warning and a simulated reconnect. |
| 10 · Eligible individual from s10 or private deep link | Enter the individual rehearsal address and password, or fill both from the optional sample details. Enter personal s09 directly. Open own work, s12 transfer or s05. | Guest exit stays available. A new registration must complete s17 and explicitly sign in. No family picker. At login, exercise trusted-device opt-in and its shared-device warning, and the denied-storage preset. A simulated return restores only learner rights. |
| 11 · Credential holder starting an empty family at s10 | Register a fictional family, activate at s17, sign in, see empty s11, create the first alias there. | Expired verification can be requested again. Blank alias stays on the form. Leave via sign-out and confirm guest use. Adding a profile to an existing family also offers cancel to its picker. |
| 12 · Family manager handing over from s11 | Select an authorized learner. Device opens their s09, then s05 or s07. Manager access ends at selection. | Leaving selection before handoff keeps the picker. A learner opening the picker later reaches s18. |
| 13 · Manager returning on the learner’s device from s15 or s11 link | Confirm at s18 within the family session. Reopen s11, choose a different learner, inspect only their record. | Denial and cancel leave the original work intact. An individual can use personal settings directly. |
| 14 · Credential holder at s10 or recovery link | Open s16, request a one-use link, open it and explicitly complete reset. Return to sign-in and the account’s normal destination. | Expired/used link offers a fresh request. Cancel to s10 or public learning. Real mail, proof, old-session revocation and timing remain service responsibilities. |

## Fixture cards and expected outcomes

All IDs below denote fictional review fixtures. The lesson has one guest space, individual and family account fixtures, an empty new family and two existing shape aliases and one manual practice clock. The Learning routes share revision-1 questions. PL and EN UI copy are required; the inverse exercise retains its visibly labeled Polish body in EN.

| ID | Display or interaction | Independently expected result |
| --- | --- | --- |
| EX01 · demo-trays | s02 Full example shows three trays of four counters (żetony), captioned “3 tace po 4 żetony”. It shows “Policz żetony taca po tacy: 4 + 4 + 4 = 12” and “A + A + A = 12”, then the typed question “Jaka liczba kryje się pod A?”. Empty or non-integer input gives a validation message. A wrong integer gives “Spójrz na jedną tacę. Ile leży na niej żetonów?” and keeps the field. 4 gives “Tak! A to 4 — tyle żetonów leży na jednej tacy. W programie ta liczba trafia do pudełka A.” The collapsed hint states “A to liczba żetonów na jednej tacy”. The s05 link is available immediately, with no prerequisite. | Three trays of four counters make 12. A stands for the 4 on one tray. The learner may answer, ask for help, or continue to a member. |
| EX02 · demo-total | s03 forward, 3 trays of 4 counters | 4, 8, 12. Numeric key 12. |
| EX03 · demo-trays-needed | Shared inverse, 21 counters, three per full tray | Exactly seven full trays. Six leave three counters. Blank, expression, 8 and padded signed seven give entry, format, value and success feedback. |
| EX04 · demo-lock | Three-digit lock, two initial zeros, last digit one less than eight | Exact key `007`. Input `7` needs width guidance, `008` needs value guidance, trailing space differs. |
| EX05 · demo-layer-lesson | s07 starts directly with three trays of four counters and empty B. Empty the first tray into B, then type the predicted total after the next tray. Only the correct integer performs the second move; a wrong integer keeps the state, illustration and typed value and shows a specific hint. The gap asks which instruction adds the next tray. | Trays empty one at a time while B changes 0→4→8→12. Prediction `8`; completion `Zwiększ B o A` gives 12. Blank or non-integer input shows a validation message. Wrong choice retains attempt. |
| EX06 · demo-guide | s08 worked entries “Zwiększ B o A” and “Jeżeli A = 0”. Use F2 and F3/F4 below. | With A=4 and B=8 the addition yields B=12. Zero selects line 6, four selects line 3. |
| EX07 · demo-family | Guest records Total (done), Program (draft), Lock (started); preset adult with Circle and Triangle. Circle starts with Lesson, Triangle with Lock. Desktop holds F1; Tablet holds F2. | Switching shapes changes the visible sample. Transfer Total and Program to Circle: partial receipt lists Total received, Program retryable, Lock unselected. Final receipt lists each selected record once. Choosing Tablet opens F2. |
| EX08 · demo-minute | s14 one 60-second set, Total then Lock, one point each. During play show “Zapisano odpowiedź”; reveal correctness on finish. Unlimited revisions before the deadline; last **submitted** answer per task counts. Freeze at manual finish or at 0:00. | At 0:50 remaining submit 11, at 0:35 submit 12 for Total; at 0:20 submit 008 for Lock. Type 007 but leave unsent. At expiry show Total 1, Lock 0, sum 1/2. Submitting 007 before manual finish gives 2/2. Late edits leave the score frozen. |

### s05 editable simulation and observation baseline

Display “Symulacja przykładu” / “Example simulation” beside the controls. All fixtures start at line 1 with A=B=C=D=0, input unread and output empty. Reading consumes exactly one input. C and D stay zero in the six examples. Edited programs may use all four boxes. Each Step advances one listed transition and names its effect, executed line and next line. Run plays that trace; Stop freezes the current frame. Reset rewinds a supported draft with its original input. The reviewer restores F1 separately between observation trials. A check shows expected and actual literal output for fresh input 0, 2 and 4.

| ID | Program and input | Hand-derived trace / learner-visible result |
| --- | --- | --- |
| F1 starter | 1 read A; 2 add A to B; 3 add A to B; 4 print B. Input 4. | Lines 1→2→3→4→end. A=4; B=4 then 8; output `8`. Check actual 0/4/8 against expected 0/6/12: pass/fail/fail. |
| F2 repair | Insert a third “Zwiększ B o A” between read and print in F1. All three insertion positions produce the same ordered instructions and operands. | Lines 1→2→3→4→5→end. A=4; B=4,8,12; print `12`. Three sums of input give actual 0/6/12, all pass. Deleting the inserted row restores F1. |
| F3 zero branch | 1 read A; 2 if A=0 go to 6 else 3; 3–5 add A to B; 6 print B. Input 0. | 1→2→6→end. Read zero, test true, B stays zero, output `0`. |
| F4 other branch | Same conditional program, input 4. | 1→2→3→4→5→6→end. Test false, B=4,8,12; output `12`. For input 2 the same path yields B=2,4,6 and output `6`. |
| F5 invalid target | F3 with true target changed to 7, input 0. | After reading A=0, line 2 selects absent line 7. Mark the missing target and stop with empty output. This zero-input case fails; the other two cases follow the valid branch. Restore target 6 to recover F3. |
| F6 short loop | 1 read A; 2 jump to 2. Input 4. | After line 1, A=4. Each jump marks line 2 both executed and next, with B=C=D=0 and empty output. Stop after the first jump freezes this frame; bounded playback ends after three jumps with a limit notice. Neither outcome passes. |

All three layouts use one draft and cursor. Select a line number for row actions or select an editable fragment to edit it. Set, increase and decrease accept a signed whole number or a box. A condition compares a box with either source using <, ≤, =, ≠, > or ≥. Jump and both branches can target a line or the end. Moving lines by drag, arrow buttons or Alt+Up/Down preserves the destination instruction. Deleting it marks the target missing until replaced. End always skips subsequent rows. Steps use safe integers and one input. Three consecutive self-jumps or 1,000 executed instructions with more work pending stop the simulation. Orbita rewinds execution on every program edit. The historical block study preserves its original hot-edit comparison. Orbita Reset preserves the draft, including zero rows. The facilitator can restore F1 independently. The local execution rules follow the [prototype reference](../app.ts) and [documented Assembly scope](../../docs/product-concept.md#assembly-compatibility). Q02 remains open. Account, transfer, confirmation, synchronization and logout likewise show prepared before/after cards. Real authorization, timing, races, retries across processes, durable acknowledgements and cache guarantees belong to the production stories.

### Compare three layouts

One task in all layouts: “For input 4 the program prints 8. Make it print the number of counters on all three trays, then show what your change does.” Start with F1, input 4, no hints, empty output, zero boxes and cursor on line 1. Sentence shows inline operands; Blocks uses uniform blocks and marked editable fields. On desktop the instruction palette sits to the right of the program. On mobile, **＋ Dodaj instrukcję** opens it. In Orbita, click an instruction to append it, or drag it to a gap. The grip moves an existing block. The selection ring identifies the selected row. The play marker identifies the next step. Replacing an opcode preserves compatible operands and incoming jumps. Listing uses numbered monospaced lines. Each layout opens only the selected fragment. Orbita uses official Polish instructions in PL and complete localized instructions in EN. Under #24, tab through operands and branch targets in sentence order with visible focus and meaningful accessible names. At 320 px and enlarged text, complete values wrap in reading order. After deletion, focus the adjacent row or Add instruction in an empty draft. Switch layout only from the moderator toolbar. Switching among Sentence, Blocks and Listing preserves the program, cursor, results, boxes, input and output. Crossing between those study layouts and Orbita keeps the program and manual input and starts a fresh execution and results view.

For every trial record whether the child identifies source A and destination B, inserts the correct third addition before print, independently uses Step to explain a change, and the number and wording of prompts. Use the same initial instruction and wait for an attempt before helping. Between trials restore F1 independently of the layout selector. Rotate sentence/blocks/listing, blocks/listing/sentence, listing/sentence/blocks across sessions. Record trial position; compare first exposures separately because rotation cannot erase learning. The owner requested the palette after reviewing 78a38f6. After all three comparable trials, use the separate replacement and movement task in the observation guide. Record missing opportunities separately from cues. Observe first use before deciding on a default layout.

### Facilitator presets

Each preset has a visible endpoint. Normal navigation reaches the remaining states. A preset selects a fixture card; it does not depend on network timing.

| ID | Starting condition → action → expected endpoint |
| --- | --- |
| P01 | s06 first visit → step from A=2 to A=3 → s05. The secondary tray entry opens s02 Full example: three trays of four counters, the sums, then the typed question about A; hint closed. Open s05 directly without answering. |
| P02 | s01 empty inventory → empty message. Return to the normal inventory to see EX01/03/04 and the direct program. |
| P03 | s02 Minimal → setting and member links without optional example; Full shows EX01. |
| P04 | Direct shared EX03 → check → reopen from s02 → same input/result. Switch PL/EN → UI changes, Polish body remains labeled. |
| P05 | Invalid membership → s04 → recovery link → s01. Back/Forward restores the visited destination. |
| P06 | s05 Preparing → Ready, or Unavailable → Retry → Ready with editable F1 (#24). |
| P07 | s05 choose F1–F6 → listed frames; edit arithmetic → Step/Run on the new values; delete a target → missing → choose a replacement. |
| P08 | s07 EX05 → wrong prediction → two hints → retry → completed; s08 EX06 → return to same lesson or draft. |
| P09 | s06 simulated return → s09 started and completed records → resume started draft. A failed EX03 attempt remains started; only a correct check earns completion. Storage unavailable says work can continue for this visit; damaged record offers fresh attempt. Both preserve language and activity link (#28). |
| P10 | s09 Save failed → “Spróbuj zapisać ponownie” → reopen Circle → see the saved draft and its solution history for material revision 1. Triangle shows only its own card (#33). Local result → explicit submit → pending → confirmed or check failed → retry. Confirmation can accompany a wrong answer (#37). |
| P11 | Guest opens private deep link → s10 safe choice. Individual sign-in → personal s09. Family sign-in → s11 → authorized alias → its s09. Registration uses s17 before sign-in. |
| P12 | s12 EX07 → partial receipt → retry outstanding selection → final receipt; unselected Lock remains in guest list. |
| P13 | s13 Desktop and Tablet conflict → both contents visible → pick Tablet → s05 F2. |
| P14 | s14 EX08 → manual finish or facilitator advances to expiry → frozen summary → s09 history. Simulated return during play restores the same remaining-time card (#39). |
| P15 | From child's active navigation → s15 unsent warning → cancel keeps draft/profile; confirmed exit → s06 guest → private link opens s10. Former profile records never appear on guest card (#36). |

In s09 the child reads work history as “Rozpoczęte” / “Gotowe”. Sending is a separate section. Approved prototype R08 copy: local “Wynik na tym urządzeniu”, pending “Czeka na sprawdzenie”, confirmed “Wynik potwierdzony”, execution error “Nie udało się sprawdzić. Spróbuj ponownie”. English equivalents: “Result on this device”, “Waiting to be checked”, “Score confirmed”, “Couldn’t check it. Try again”. Keep correctness in the score itself.

## Owner decisions for this prototype

| ID | Approved decision | Consequence |
| --- | --- | --- |
| D1 | Show EX01 in the approved order with its optional hint initially closed. Observe the first parent cue on s02/s05/s07. | The family can distinguish misunderstanding A from difficulty editing a line; direct entry remains free. |
| D2 | Use one F1 repair, uniform block shapes and moderator-only rotated layouts. | Layout is the intended variable; learner preference and a permanent switch stay undecided. |
| D3 | Execute edits within the seven supported instructions; keep family services simulated. | Children can trace their own operands and jumps. F1–F6 remain regression examples. |
| D4 | Start the first visit with one executable instruction. Promote the named unfinished activity on return. | Children can see A change before choosing the workshop or another learning area. |
| D5 | Use EX08 feedback, retries and expiry rule during the observation. | A saved answer can improve before finish; an unsent correction earns no credit. |
| D6 | Separate s09 work history and sending using the child-facing R08 labels. | Children can resume work and identify the submission stage independently. |

Production questions Q05/Q06 remain with their decision owners outside this approval. DS gaps for the prototype: (1) library/home link composition, (2) compact inline instruction controls, blocks and numbered listing, (3) selection and receipt for multiple guest records, (4) timer with frozen score summary. Use native controls and existing semantic tokens locally. These were gaps in the pre-Orbita build. The current inventory and acceptance walks above govern the migration.

## Delivery and research sequence after approval

Migrate s06 and the s05 repair walk first, then the remaining learning, progress and family compositions. Verify all IDs and named flows in the existing React preview, with PL/EN, both themes, keyboard focus, 320/768/1440 widths, enlarged text, review comments and Markdown export. Preserve production build isolation and publish new exact-head technical evidence in PR #52.

**Completed native invocation.** The owner selected validate, four perspectives and two independent panels. The [gray walkthrough report](../../.ai/specs/research/walkthroughs/2026-12-08-explore-a-scenario-session-001/report.md) records the repeated synthetic hypotheses, proposed real-user checks and parity limitation.

```text
om-synthetic-users prototypes/discovery/educational-core/revision-001/index.html --flow "Explore a scenario" --stance validate --panel 4 --runs 2
```

All four perspectives walk the same existing gray revision: choose a trays question, attempt, correct and return. Learner contexts are grades 2–3, 4–5 and 7–8; the parent perspective learns alongside the child. Cost: one invocation × four fresh persona contexts × two runs = **8 persona executions**. Child personas are assumption personas; the single real family account cannot independently represent the three learner groups. Before persona work confirm composition, mapping and stance per the skill. The operator alone drives isolated agent-browser sessions on the static HTML. Store native transcripts, screenshots and report under the reserved research session. Label recurring hypotheses [SYNTHETIC], retain single-run suggestions separately and pair each recurring hypothesis with a real observation prompt. The single source interview leaves no independent parity sample. Record that limitation without a calibration score.

This static revision covers s01–s04 only. It excludes the new EX01 regrouping, home, editor layouts, academy, practice, accounts and sync. Separately review the **running design-system prototype** across the acceptance walks above, especially s05 comprehension and missing-target recovery. Use the same behavior-based repair task in each layout. A technical defect can be reproduced and fixed; hypotheses go to the owner together. The subsequent [family observation](README.md#planned-family-observation) supplies real observations. The synthetic report and the family observation have separate evidence records.
