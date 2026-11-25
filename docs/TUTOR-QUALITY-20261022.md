# Kiro learner-experience quality review — 22 October 2026

Follow-up: [the second explanation-quality pass](TUTOR-EXPLANATION-QUALITY-PASS2-20261022.md) records additional reproduced flaws, fixes, and the repeated live-provider failure. The counts below describe this first pass.

This is the first improvement pass for the owner's request to assess Tutango across knowledge levels and subjects. The review uses learner-perspective desk assessment and synthetic scenarios. No real student participated, no new voice listening assessment was performed, and no claim of superiority to videos or human tutoring is established.

The implementation improves lesson continuity, control over questions, support escalation and the Kiro persona. **Fresh teaching-output acceptance is blocked:** the configured gateway has no active credentials for its Antigravity provider. Neither the baseline nor revised live batch delivered teaching. Software checks therefore establish the mechanisms, not improved comprehension, factual reliability or natural speech.

## Evidence and what it can support

| Evidence | What was inspected | Limits |
|---|---|---|
| [Older actual responses](../outputs/live-integration/teacher-output.json) | Six responses recorded 5 October: fraction equivalence, sharing, a physics misconception, a correct answer, a bare wrong answer and an idk | Mainly Class 6 maths plus one Class 10 physics example; single-turn fragments. The numerical example was refreshed separately. These are not a new comparable baseline or a learner study. |
| [Fresh baseline](../outputs/tutor-quality-20261022-baseline/results.json) | Three first-turn attempts with legacy defaults | Zero delivered words; provider failure. Later turns and nine other scenarios were skipped. The original metrics include an empty-turn schema warning; that is not evidence of poor teaching. The runner now separates these failures. |
| [Fresh revised run](../outputs/tutor-quality-20261022-revised/results.json) | Same configured route/model, teaching improvements enabled | Three first-turn attempts, zero delivered words; no before/after teaching comparison is possible. |
| [Review worksheet](../outputs/tutor-quality-20261022-revised/review-worksheet.json) | Per-scenario status and fields for reasoned review | Ratings remain blank; unavailable output receives no invented score. |
| Unit/API and browser tests | State, preferences, saved coverage, server question handling and the real host/renderer continuation flow | Provider replies are substituted. Scripted success is not evidence that a student learned. |

The raw third revised response states `No active credentials for provider: antigravity`, with `model_not_found`. Gateway model discovery succeeds, so an advertised model list does not establish working inference. Same-provider availability controls for two other advertised models returned cooldown errors. No provider was substituted and no credentials were edited.

## Reading the older responses as learners

These observations are about the supplied fragments. A missing explanation in one segment is not by itself a missing lesson.

| Fragment | A novice's likely experience | A more prepared learner's likely experience | Supported conclusion |
|---|---|---|---|
| Fraction equivalence | Keeping the same rectangle and cutting it again makes unchanged shading visible. The two written numbers still need explanation later. | The counting question is brief; a changed case or justification would reveal more. | Preserve one evolving example; track the later connection to notation and the general relationship. Do not call this fragment a complete fractions lesson. |
| Fair sharing | The leftover counters provide a concrete reason to continue sharing. | Repeating elementary sharing would become slow if the learner already explains the constraints. | Keep the concrete reason and compress familiar work according to the student's response. |
| Steady circuit | “Items” and “amount” leave the physical thing being counted vague. Naming a resistor does not resolve that gap. | The balance equation already supplies the relationship needed for the numerical question. | State what flows, preserve the steady-state condition, and distinguish applying a supplied relationship from independently explaining its cause. |
| Correct answer with reason | Brief acknowledgement avoids a praise routine. | Increasing the total changes the case instead of asking for the same explanation again. | This is a useful adaptation example. It does not establish sustained challenge adjustment over a lesson. |
| Bare wrong answer | Asking how five was chosen can locate the problem. | Repeating that question would be unnecessary if working or a reason had already been supplied. | A method question is conditional, not a universal wrong-answer policy. |
| Idk | A small shown starting move gives a foothold. | An entire sequence of renamed micro-questions could become frustrating. | One supported turn is promising; recovery after repeated confusion must be tested across a trajectory. |

Across these examples, the useful recurring pattern is concrete work, a short reason and a meaningful learner contribution. The evidence is too narrow to generalize quality across subjects. The code also imposed avoidable constraints: question rules overrode demonstration requests, coverage could be disconnected from continuation, and most newer adaptation mechanisms were disabled by default.

## Changes implemented

- **Kiro's voice:** retain the owner's warm, patient, precise older-sibling persona. Favor specific attention, plain language and complete causal thoughts. Avoid stock praise, baby talk, invented memories and fake human experience. A sound explanation containing “I think” no longer requires a repeated reason check.
- **Purposeful questions:** transient session intent distinguishes guided work, explanation, challenge and stopping recap. Demonstration and deferred-question requests persist across continuation inputs until practice is requested. A topic change clears that transient intent. After teaching, an unsolicited provider quiz is omitted when the learner explicitly deferred questions; metadata still reaches coverage storage. A partial provider failure remains a reported failure and does not add a compulsory fallback quiz in this mode.
- **Recovery:** recognize ordinary English and Hindi still-stuck statements, not just an exact idk. Coverage-beat changes no longer erase the repeated-confusion count. Instructions call for a changed representation or shown step with its reason instead of an endless hint loop. An explicit request to show takes priority over discovery questioning.
- **Pacing:** slowing down reduces the conceptual step size as well as speech speed. “Okay” is not automatically treated as confusion. A current request for challenge can override a previously small step preference without being recorded as mastery.
- **Depth:** optional steps inside the existing 3–7 broad coverage beats retain missing connections. A beat cannot be marked done while its steps are unfinished. Updates cannot silently drop unfinished beats or steps; deliberate skips remain possible. The policy asks for meaning, mechanism/reason, example and relevant conditions, with subject-specific treatment and independent use when welcomed. These remain semantic review requirements, not facts certified by a schema.
- **Continuation:** the previously hidden Continue learning control is now available beside the live captions. It selects the current unfinished step before offering another example. It works with voice muted and fits the mobile viewport.
- **Activation:** teaching feature defaults are now on when unset; explicit environment `0` and programmatic overrides remain available for rollback. Audit remains off and sharing scope remains unchanged. The actual provider/model configuration is unchanged.

The short streaming and audio limits remain. A lesson develops over connected segments, with a learner-controlled continuation. This pass does not create an exhaustive reviewed curriculum or guarantee that a model-generated plan covers every syllabus requirement. Supplied curriculum material is required to assess that claim.

## Spectrum and repeatable review

The [new suite](../tests/fixtures/kiro/learner-spectrum.json) contains **12 scenarios and 33 authored learner turns**:

| Scenario | Knowledge / need | Subject |
|---|---|---|
| Q01 | No fraction vocabulary; asks for meaning and why | Maths |
| Q02 | Confident misconception with visible reasoning; changed representation | Maths |
| Q03 | Repeated confusion, demonstration, then independent practice | Maths |
| Q04 | Prepared learner, cautious but sound explanation, boundary case | Maths |
| Q05 | Biology novice; matter/energy misconception; full explanation request | Biology |
| Q06 | Prepared learner; conditions and physical mechanism | Physics |
| Q07 | Little background; interacting causes and sustained explanation | History |
| Q08 | Limited English with sound scientific reasoning; learner grade differs from topic grade | Science |
| Q09 | Hindi beginner, slower explanation, shown example, own attempt | Maths |
| Q10 | Student challenges a supplied tutor error, then requests a stopping recap | Maths |
| Q11 | Distinguishes warranted inference from invented motives using supplied text | English |
| Q12 | Programming novice; assignment, sequence and transfer to a changed trace | Computer science |

Run `npm run kiro:quality -- --out outputs/NEW-QUALITY-RUN` after repairing the configured provider. Each run uses a new directory and retains inputs, raw provider responses, delivered actions, timings, skip reasons and a review worksheet. After three consecutive delivery failures the runner stops sending further scenarios; its exit code is nonzero. It also exits nonzero for provider-stopped/failed turns. Successful delivery still requires semantic review.

Review the whole trajectory, then compare patterns within and across knowledge levels and subjects. Record observations for clarity, depth, adaptation, persona, continuity and learner agency, using a 0–4 rubric: blocked, substantially deficient, usable with gaps, sound, and particularly effective for the stated learner/task. Every rating needs a delivered excerpt and explanation. Check factual accuracy separately against appropriate primary subject sources. An average must not hide a factual error, ignored correction or repeated unhelpful questioning.

Authored learner replies cannot measure understanding. A further real-student pass should inspect independent changed problems, reasoning after support is removed and later recall. Listening review must separately assess pronunciation, cadence, interruptions and board/speech timing. Only comparative learner outcomes can support claims about beating other study methods.

## Verification

- Type checks passed for core, web and API.
- All **237 unit/API tests** passed across 21 files, including 28 new quality regressions.
- Production build passed.
- The new browser continuation test passed, using the real host bridge and renderer with authored transport responses. It verifies saved steps, the next request, a visible continuation control and a 390 × 844 mobile layout; the screenshot was visually inspected.
- All **9 browser regressions passed**, including encryption/recovery, saved plan restoration, pen/zoom, concurrent-tab conflicts and mobile/dark/reduced-motion checks.
- The aggregate `npm run check` stopped at the existing path-leak check: three private-path references in `docs/CLOUD-MIGRATION-PLAN.md`. The later type, unit and build checks were run separately and passed. That unrelated planning document was preserved.
- Both fresh live batches failed at delivery. No improved-output, voice-quality, comprehension, retention or industry-ranking claim is made.

Existing uncommitted application work was preserved. No publication or deployment was performed. The next live assessment depends on reconnecting credentials for the configured provider or the owner selecting another working route.
