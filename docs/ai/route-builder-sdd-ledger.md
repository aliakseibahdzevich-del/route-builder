# SDD ledger — plan: docs/superpowers/plans/2026-10-21-route-builder.md

Baseline: c822055. Feature branch: codex/route-builder. Workspace: /Users/user/route-builder/.worktrees/route-builder
User approved plan and subagent execution with per-task review. Approved baseline snapshotted before worktree creation; no source changes discarded.

## Preflight consistency scan

| Task | Tests/files/interfaces inspected | Finding |
|---|---|---|
| 1 | API signature, fixtures, tests before transport | Consistent; fields includes validation data |
| 2 | Draft actions, safe quantities, Unicode truncation | Consistent; UI confirmations precede dispatch |
| 3 | Catalog, root provider, initial Instructions scaffold | Consistent; same client later passed to draft provider |
| 4 | Selection/quantity UI uses Task 2 reducer | Consistent; Cancel never dispatches destructive action |
| 5 | Card ref and validator; placeholder ready action until Task 6 | Consistent; final submit replaces local readiness |
| 6 | API POST, stable context, lock and completed latch | Consistent; atomic startNewRoute avoids reset ordering race |
| 7 | Router integration, actual device evidence and docs | Consistent; no falsely claimed device/video validation |

| Task pair | Producer / consumer or shared surface | Finding |
|---|---|---|
| 1/2 | Stop/RouteStop/RouteDraft exports | Exact shared types |
| 1/3 | ApiClient.loadStops and API_BASE_URL | Client instantiated once at root |
| 1/4 | Stop.packagesMax | Normalized number|null |
| 1/5 | RouteStop and 200 limit | Matches server UTF-16 ceiling |
| 1/6 | ApiClient.createRoute, ApiError fields/status/retryAt | Single attempt, outcome uncertainty handled in UI |
| 1/7 | Base URL, fixtures, unchanged mock | Exact original mock preserved |
| 2/3 | useRouteDraft and root provider | Provider persists across routes |
| 2/4 | DraftAction, quantities and selection | UI confirms first then dispatches |
| 2/5 | validateDraft, limitInstructions and item snapshots | No draft writes from catalog reload |
| 2/6 | Provider interface extends with submission state | Existing tests/call sites must be adapted without regressions |
| 2/7 | Session-only draft persistence | No cold-start persistence promised |
| 3/4 | StopsScreen and StopRow edits | Sequential tasks, common draft source |
| 3/5 | Instructions route scaffold | Replaced by real feature screen |
| 3/6 | Root client, RouteHeader, StopsScreen locks | Shared client and submission guard |
| 3/7 | Real root routes renderRouter test | Navigation not mocked |
| 4/5 | Selected stops and editable quantities | Insertion order retained |
| 4/6 | Selection controls while submitting/success | Provider prevents draft mutations |
| 4/7 | Full selection flow and modal cancellation | Covered in integration/manual checks |
| 5/6 | Finish replaces readiness with POST | Validation before submission |
| 5/7 | Focus, keyboard, empty-route guard | UI checks plus real iOS evidence |
| 6/7 | Result state and duplicate prevention | Real flow asserts one POST |

No unresolved conflicts found.

## Tasks

- [x] Task 1: complete
- [x] Task 2: complete
- [x] Task 3: complete
- [x] Task 4: complete
- [x] Task 5: complete
- [x] Task 6: complete
- [x] Task 7: complete

## Execution

Task 1: base c822055; preparing dispatch.

Baseline verification: npm run typecheck and npm run lint -- --no-cache both exit 0.
Task 1: implementer /root/task1_api dispatched, base c822055.

Environment: Xcode available. Escalated read-only simctl found booted iPhone 17 Pro Max, iOS 26.4, UDID 6C4ED80F-1A73-4D62-8625-7AD036952E22. Ordinary sandbox cannot access CoreSimulator; use require_escalated for simctl. Node v25.9.0 currently installed; no supported Node 24 detected in Homebrew/nvm.

Task 1: implementation 9ca79ba; 62 tests + lint/typecheck pass. Review /root/review1_api dispatched against c822055..9ca79ba. Report records added test tooling audit total 56 (26 moderate, 30 high), prior dependency versions unchanged.

Task 1: complete (commits c822055..9ca79ba, review clean). Spec compliance and quality approved; reviewer uncertainty about double-tap/draft integration is assigned explicitly to Tasks 2/6/7, not an API gap.
Task 2: base 9ca79ba; preparing dispatch.

Task 2: review /root/review2_draft found Important: plain-object errors dictionary loses __proto__ key, allowing blank instructions. Fix round 1/5 dispatched to /root/task2_draft, base 9d04118. Cross-task UI confirmation/screen wiring uncertainty is allocated to Tasks 3–6.

Task 2: fix round 1/5 (1 addressed, 0 open — prototype-like ID validation; commits 9d04118..8dbbae1).
Task 2: complete (commits 9ca79ba..8dbbae1, review clean).
Task 3: base 8dbbae1.

Task 3: complete (commits 8dbbae1..13a7a0f, review clean). Task7 owns iOS visual/keyboard/VoiceOver verification.
Task 4: base 13a7a0f.
Runtime: mock API session32177 on localhost4000; Metro session34910 on8082, downloading/installing official Expo Go on booted simulator. Controller owns these sessions.

Controller preliminary native check (Task3): official Expo Go installed by Expo CLI; iPhone17 Pro Max/iOS26.4 loaded Stops from mock4000 via Metro8082 with no runtime error. CUA AX+screenshot showed 24/7 Pharmacy; setValue search sOvA rendered Sova Studio Gallery; selecting it changed summary to 1 package|1 stop and enabled Continue. Native text injection via typeText used host keyboard layout; setValue gives exact input and is preferred for further tests. No product defect observed. Final Task7 checks still pending.

Controller preliminary native check (Task4): opened Sova N× modal; increased1→6; plus disabled at known max6; Save updated header6packages and chip6×. Found AX quantity lacked numeric value; implementer added dynamic accessibility label with RED/GREEN evidence; native recheck exposes Package quantity:6. Added 24/7 Pharmacy as second stop; header7packages|2stops. One stop opened confirmation; Cancel retained both selected stops and Sova6×. No product source changed by controller.

Task 4: complete (commits 13a7a0f..9dff35a, review clean). No critical/important/minor findings. Small-screen/keyboard/broad VoiceOver checks remain Task7.
Task 5: base 9dff35a.

Controller native Task5: after HMR Expo Go temporarily reported missing ExpoAsset/Constants; full Reload restored normal runtime, no dependency/code change. Four selected cards: actual input+counter updates19/200,14/200,20/200; software keyboard shown through Simulator I/O→Keyboard→Toggle Software Keyboard. Finish successively scrolled/focused empty second, third and LAST fourth card while prior fields valid; error, input, and footer visible above keyboard. Empty UIKit multiline AX initially Group/nonsettable; after one software-key press it becomes settable, allowing exact value edits. This is automation behavior, not an app defect. Screenshot native/instructions-error.png. >10 unmeasured native target not yet exercised.

Task 5: complete (commits 9dff35a..5cc01c1, review clean). >10 unmeasured native recovery and small-screen layout remain Task7; no implementation gaps confirmed.
Task 6: base 5cc01c1.

Resume: user requested continuation after Task6 worker hit workspace-owner spend cap before changes. Checkout clean at5cc01c1; Tasks1–5 not repeated. Resumed /root/task6_submit at Task6.

Task 6: complete (commits 5cc01c1..6298913, review clean). Spec and quality approved; 150 tests plus lint/typecheck passed. Native POST, network failure and gesture QA are unverified due cgWindowNotFound and remain Task7 evidence gaps.
Task 7: base 6298913; preparing dispatch.

Controller final native QA (2026-10-21 ~12:36–12:41 UTC): after user confirmed Simulator open, CUA app binding recovered. Phone search 0100 found long Roma Pizza; name wrapped fully with address/phone visible. Selected Roma, Sova via sOvA, and Pharmacy via0808. Pharmacy qty1→2 Save; header4packages|3stops. Entered Use north elevator. (19), Ring reception. (15), Use side entrance. (18); validation focused empty later cards above keyboard. Back to Stops then Continue retained all3 texts and Pharmacy2; removed Roma, header3packages|2stops. Temporarily terminated owned mock PID56361 before POST; Finish showed exact unknown-outcome duplicate warning + Retry anyway, both texts/quantities retained. Saved native/submission-error.png. Restarted unchanged repo mock/server.js (new session12438); health requests1. Native Retry anyway with clickCount2 created rt_2000; next health requests3: exactly one POST between probes. Saved native/route-created.png. Success tabs disabled; Start new route returned Stops0packages|0stops, Continue disabled, selection cleared. Attempted edge drag could not execute: CUA noWindowsAvailable; rebound app for successful AX reset. Gesture QA remains unverified. This tested API unavailable before POST, NOT Wi-Fi drop mid-flight. No product source changed. Native small screen/>10/VoiceOver/null-cap/fullHTML comparison and video still outstanding.

Task7 initial review6298913..264fc1a: quality approved, implementation compliant; acceptance pending because mandatory manual Step6 incomplete. Controller continued QA rather than claiming completion.
Task7 controller QA on iPhone17e/iOS26.4 (UDID50644307-0237-41BE-B2C9-3A527726BEB4): official cached ExpoGo58.0.5 installed with simctl; first boot migration completed. Roma full name wrapped with address/phone. Bluebell has null packages_max: increase1→11, plus still enabled, Save summary12packages|2stops, Instructions11packages. Removing Roma then last Bluebell returned Stops0|0 and disabledContinue. Found actual small-screen defect: longcard header consumed viewport, focused input partly visible but inline error below footer with keyboard. Before screenshot native/small-keyboard.png. Task7 worker diagnosed card-top alignment, added measured input offset and viewport-layout re-alignment plus regression RED10pass/1fail→GREEN11; full154. Native firstFinish recheck after fresh Back/Continue with softwarekeyboard enabled: FULLinput+inlineerror+counter/clear/remove and footer above keyboard. Screenshot native/small-keyboard-fixed.png. Fix commits264fc1a..f258aff; scoped review pending.
Controller GET chaos native: original mock global seq verified500 every9 and503 every14 (health never endpoint fault). Health8→one iPhone17e Reload→catalog→health11 proves GET9=500,retry10. Health27→oneReload→Loading→catalog→health30 proves GET28=503 with RetryAfter2,retry29. Timing precision not measured natively (unit tests cover it). One ordinary Reload at seq13 was success and is NOT counted as503. Rate burst at2026-10-21T12:53:16.228450Z: lasthealth60,next429RetryAfter60. NativeReload/foreground showed Loading through rate window; by12:54:34 catalog loaded; nexthealth65, matching GET62=429,GET63=500,GET64=200. No precise native interval assertion; no server modification.
Controller pending POST transport interruption on iPhone17e: selected Pharmacy, instruction Deliver to reception.21/200. Paused owned mock PID71315 with SIGSTOP; Finish produced Creating route spinner with tabs,input,Clear,Remove,Finish,Back disabled. Sent pending SIGTERM then SIGCONT to end paused server: native duplicate-warning/Retryanyway appeared, text and qty1 retained. Screenshot native/post-interrupted.png. Restart unchanged repo mock session9903; firsthealthrequests1 confirms no automaticPOST on restore. ManualRetryanyway createdrt_2000;Startnewroute→0|0. This is connection interruption during pendingPOST, not a physical WiFi toggle. Current Metro68881+mock9903 running; both native simulators booted. Gesture/VoiceOver/>10native/fullvisualHTML/physicalphone/video remain unverified.

Task7 scoped review of264fc1a..7e0ca47 found Important focus lifecycle regression: successful validation target remained active, so user drag to dismiss keyboard before editing could trigger viewport-driven scroll/refocus. Worker verified RED with real Router/FlatList native-event boundary: queued and settled cases both reproduced unwanted scroll (11pass/2fail). Added onScrollBeginDrag cancelFocus to clear target and queued timer before on-drag keyboard layout; first keyboard-open measured-input alignment unchanged. GREEN13/13; full156/156; lint/typecheck/diff0. Native drag not newly exercised; scope review pending. Core Step6 evidence accepted by reviewer; broader manual limits remain partial.
Task 7: complete (commits 6298913..38ca06f, review clean after one scoped fix round). Re-review confirmed drag cancellation and no new breakage. Core Step6 evidence accepted; gesture, distant unmeasured focus, VoiceOver, physical device and video remain documented native QA limits. Final whole-branch review pending.

Final review fix wave (base 38ca06f): addressed Important unexpected POST 2xx classified as confirmed rejection, and Minor duplicated root base URL. Added API/provider/real-Router UI regressions for 200/202/204 and final 302; RED 12 failed/75 passed because invalid-response/unknown outcome/duplicate warning were absent. Minimal transport fix classifies unexpected non-error status as invalid-response with status retained, leaving actual HTTP errors intact; root imports shared API_BASE_URL. GREEN focused 87/87; full 8 suites/167 tests, typecheck, lint --no-cache, git diff --check all exit0. RED used system Node25.9.0; GREEN/final checks Node24.3.0. Tests preserve draft and one POST through60sec, then only manual Retry anyway sends second exact payload and valid201 confirms ID. Existing422/429 checks pass. Verification doc updated; no new native QA, dependency, routing API, or server changes. Scoped review pending; archived docs/ai ledger left to controller sync.
Final fix wave committed as 4d71646. Ordinary git add/commit could not create parent .git/worktrees/route-builder/index.lock under sandbox; authorized escalation succeeded. Final tracked worktree clean; committed diff check exit0.
Final whole-branch review: one Important (unexpected POST 2xx/302 lost duplicate warning) and one Minor (duplicated API base URL). Both fixed in 4d71646 and approved by one scoped re-review 38ca06f..4d71646; no new breakage. Reviewer approved implementation with documented native QA limits; no deferred minor or parked findings remain. Controller's pre-fix fresh suite 156/156, lint/typecheck exit0; final HEAD checks pending. Keep branch/worktree; no push/merge per user's accepted handoff.
Controller final HEAD verification on Node24.3.0: npm test -- --runInBand: 8 suites,167/167 pass; npm run lint -- --no-cache exit0; npm run typecheck exit0. Docs status updated; no further product code change. SDD ledger archived in docs/ai before scratch cleanup. No decision rulings were recorded.
