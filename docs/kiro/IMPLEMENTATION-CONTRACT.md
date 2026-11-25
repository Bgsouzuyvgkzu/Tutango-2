# Kiro implementation contract

**Current shared-path update, 22 October:** modern teaching uses `kiro-coherent-policy.ts`, pacing targets separate from safety ceilings, optional presentation metadata and a buffered meaning review with concrete checks. The local setup uses Sonnet for teaching and Opus for review on the same gateway, with a checked fallback. A rewrite does not silently advance coverage. Explicit deferred questions override appended quizzes. Interrupted work remains pending, and service failures retain an enabled Retry with the exact request. Board layout uses 80% of visible width, fits actual drawing bounds, packs short notes and clears wrapped labels from outlines. Minimal scope skips secondary review to retain its existing context boundary. See [the shared-fixes review](../TUTOR-UNIVERSAL-FIXES-20261022.md) for actual results and limits. Older fixed sentence/vocabulary/62-word descriptions below describe the earlier strict path, not current modern defaults.

**Live quality follow-up, 22 October:** a Claude evaluation override now delivers actual teaching on the existing service; the saved Gemini route still fails. The single-action repair contract, conservative definition-tag normalization, request vocabulary, Hindi punctuation, allowed teaching-only endings and observed factual-error guards have regression coverage. Plans accept 1–7 meaningful beats. Live explanation quality remains below acceptance, and the final broad spectrum has not passed after all fixes. See [the live review](../TUTOR-LIVE-QUALITY-20261022.md). Earlier provider-blockage statements below describe their historical passes.

**Second quality pass, 22 October:** the modern prompt now uses a wire-only action format, removing the old compulsory wrong-answer interview wording. Broad lesson beats can span multiple segments. Explicit vocabulary familiarity is kept as a revisable transient self-report, never mastery evidence; minimal context omits it. Exact student-supplied passages can be used as source excerpts. The shared validator rejects long verbatim duplicate teaching sentences while permitting intentional recaps. See [the follow-up review](../TUTOR-EXPLANATION-QUALITY-PASS2-20261022.md).

**22 October 2026 update:** The quality improvement pass supersedes the original opt-in defaults below. Teaching switches default on when unset; explicit 0 remains a rollback. Audit stays off and context scope stays current. Explicit demonstration, deferred-question and stopping requests are honored without a compulsory quiz. Plans now accept optional steps inside beats, reject premature completion and silently dropped unfinished work, and drive the Continue learning button. Coverage-beat changes no longer reset confusion counts. The earlier implementation report remains historical. Live pedagogical acceptance is blocked by missing credentials for the configured provider. See [the current quality review](../TUTOR-QUALITY-20261022.md).

The explicit owner instruction to block Latin words in Hindi until verification remains enforced in the speech adapter. The following table describes current effective defaults; explicit environment values and programmatic overrides take precedence.

| Switch | Default | Mechanism |
| --- | --- | --- |
| KIRO_PROMPT | 1 | Natural Kiro policy and cross-subject depth requirements; retain action and vector contracts |
| KIRO_ALLOW_CONTINUE | 1 | Server-authorized teaching-only yield; explicit requests can defer quizzes; client waits for learner input |
| KIRO_LESSON_PLAN | 1 | Validated coverage plan and optional within-beat steps in the existing encrypted board/vault record |
| KIRO_RESPONSE_ADAPTATION | 1 | Visible-working and transient idk counters |
| KIRO_ADAPTIVE_SILENCE | 1 | Task-aware one-shot local offer |
| KIRO_PRESENTATION | 1 | Existing calm/playful preference reaches the teaching brief |
| KIRO_LANGUAGE_GUARD | 1 | English/Hindi instruction and script checks; no Latin words in Hindi speech |
| KIRO_CONTEXT_AUDIT | 0 | Category/count-only records at inference dispatch |
| KIRO_CONTEXT_SCOPE | current | Optional minimal inference context: board and current message only |

Questions are purposeful rather than compulsory. Explicit demonstration, deferred-check and stopping requests are honored. Sharing authorization and Latin terms in Hindi audio remain outside this quality change. This implementation does not create a consent policy.

## Output and continuation

The model still returns an action document with a tutorPerformance.actions array (the existing framer also accepts actions). The server emits SSE action events followed by a terminal yield. Continue documents use yield:{reason:"continue",handoff:"continue"}; they contain no ask or checkIn. Existing caps remain. A continue yield requires one of the specified server conditions and a new learner-input identity since the previous continue. There is no automatic next request.

One-idea teaching is a prompt requirement and a human review criterion. Declared newIdeaCount values other than one are rejected on continue turns, but the authored fixture has no declaration and is accepted structurally. The validator cannot certify semantic idea count. Do not report this as a semantic guarantee.

The original fixed counting-reminder and spoken-term phrase checks remain. Fixture failures are retained rather than weakening those checks.

## Plans and evidence

Plans contain 1–7 uniquely identified beats, optionally 1–8 steps within each beat, at most one current beat, statuses done/current/todo/skipped, topic identity, created turn and server revision. The server supplies omitted topic identity and bookkeeping; provider beat/step identifiers are integers. A done beat cannot contain unfinished steps. Updates cannot silently drop unfinished beats or steps; explicit skips are permitted. A roadmap is optional and at most 15 words. Plan updates are accepted from the completed model envelope; client storage follows delivered playback. Cancelled playback does not advance the saved plan. Switching topics resets the active plan; each topic retains its own saved coverage record for restoration. Continue learning selects the current unfinished step before new examples.

Plans use the existing learner vault and board revision/merge mechanisms. They are not copied to the evidence journal. Deleting the vault deletes its plans. No new storage, cloud sync or notebook subsystem is introduced.

Transient counters live in the scoped server grant and expire with it. English/Hindi idk and explicit still-stuck messages are counted once per learner-input identity. Topic changes and explicit new-task requests reset the count; coverage-beat changes do not. Checked original answers can reset it deterministically. Optional validated taskUpdate metadata (boundary same/new; answer correct/not_checked) lets the live model reset a general-topic task counter after a substantive reply or a genuinely new question. Acknowledgements and idk cannot be classified as correct replies by this mechanism. This is transient task interpretation, not an evidence record or an independently checked grader; real-provider correctness and task-boundary quality remain unverified.

## Silence and presentation

The adaptive offer uses clamp(6000 + 1500 × expectedSteps, 9000, 30000) milliseconds. Defaults are predict=1, explain_back=2, next_step=3. These are engineering defaults. Pen/speech activity restarts the wait; active writing and the last three seconds after pen activity suppress offers. The offer is delivered once. Silence is not written as learner evidence.

Presentation affects vocabulary and tone only. It does not alter caps, content, difficulty, correctness or question eligibility.

## Language

Supported modes remain en and hi. Hindi speech is Devanagari; board exam terms remain English. Unsupported-language handling is instructed, not a certified language detector. The language flag checks model output scripts. Independently, the speech adapter blocks Latin words before Hindi phonemization until owner review. A real provider run and Hindi-speaker review are still required to verify teaching and pronunciation behavior. A generated waveform is not a naturalness rating.

## Sharing: two unresolved readings

Reading A: learner-level authorization given once permits relevant unlocked records on later requests. This would require an owner-approved learner authorization record, category disclosure, withdrawal handling and rules for subsequent sessions.

Reading B: each session requires its own explicit selection/authorization. This would require session-scoped category selection, expiry, withdrawal and filtering before brief construction.

The build ledger's phrase "explicitly shared session context" and automatic host selection of relevant unlocked records are not declared consistent. The owner must choose the policy. current preserves host selection; minimal sends only board/current message, suppresses reflection and excludes repair candidates/history/brief/plan. Audit records contain fixed category names and counts, never the contents. Storage remains false and gateway no-cache/no-memory headers remain in place.

## Evaluation

Run a fresh immutable scenario batch with npm run kiro:scenarios -- --out outputs/NEW-RUN. Add --latency for the prescribed alternating A/B protocol. The runner uses only the configured OmniRoute gateway; --model is an explicit evaluation override, never an application configuration edit. Inputs are authored synthetic scenarios. Semantic teaching criteria remain a human checklist.

Run authored fixtures with npm run kiro:fixtures -- --out outputs/NEW-FIXTURE-RUN. These are not model outputs. Check the detailed implementation report for failures, actual commands and remaining verification.
