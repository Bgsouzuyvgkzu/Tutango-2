# Shared tutor and whiteboard fixes — 22 October 2026

The changes apply to the shared teaching, review, delivery and drawing paths. They do not select a chapter name or substitute canned explanations for the tested questions. The original mistakes remain regression examples; the current teaching instructions and review rubric are subject independent.

**Engineering changes are implemented. Full pedagogical acceptance remains open.** Model review still makes mistakes, adds a substantial wait, and the final live sweep was interrupted by the configured service's quota. These changes do not establish perfect explanations, complete syllabus coverage or superiority to a human tutor.

## What changed for the learner

| Previous problem | Shared correction |
|---|---|
| Useful explanations stopped at an arbitrary short word count. | Separate preferred pacing from safety ceilings. The usual target is about 70 or 140 teaching words, depending on requested step size; a coherent explanation can finish its reasoning. The bounded ceiling is 320 teaching words, 360 total words and eight teaching actions. It is not a target length. |
| Natural wording, multiple necessary terms, longer comparison notes or imperfect timing tags caused rejection. | Treat those as teaching and presentation decisions. Keep hard checks for valid geometry, source excerpts, language, actual delivery limits and the learner-response barrier. Invalid optional timing tags can use the renderer's pacing fallback. |
| The same model approved its own misleading explanation. | Buffer a segment before playback and run a separate meaning review. The local setup uses Sonnet for teaching and Opus for review on the existing gateway. A review must state concrete claims and what was checked; a bare pass is invalid. |
| Review repairs introduced another invalid format or an unwanted quiz. | Revalidate revised actions, permit one bounded correction attempt, separate teaching from an attached question without deleting sentences, and keep the final learner move last. Explicit requests to defer questions override habitual appended quizzes. |
| The tutor supplied encouragement instead of an independent problem, or repeated a learner's correct reasoning. | The shared rubric checks for an actual answerable task when requested, advancement after sound reasoning, a demonstrated missing link after failed hints, and a brief stopping recap when requested. These are review requirements, not proof that every model follows them. |
| A partial response was presented as finished and could advance coverage. | Keep unfinished work pending, with a visible Resume action. Interrupted playback cannot replace the remaining plan with a completed plan or invent a quiz when its final event is missing. A semantic rewrite retains previous coverage or resets the initial roadmap conservatively. Missing initial coverage gets a pending general teaching plan rather than an implied completed topic. |
| An unavailable service could leave the next-step button disabled. | Keep an enabled Retry button, preserve the exact failed request, retain the board and avoid duplicate learner records. Quota failures have a plain message and a cooldown; repeated attempts do not repeatedly hit the provider. |
| A separate reviewer could be unavailable. | A bounded fallback uses the tutor model on the same gateway and must still provide concrete checks and pass final validation. The actual review model and fallback use are recorded. No unchecked draft is released. This fallback is covered by transport tests; it did not overcome the service-wide quota in the live run. |
| Maths symbols could be deleted or rejected as another language. | Preserve arithmetic operators in speech cleanup and pronounce supported isolated Greek maths symbols. Foreign-language sentences remain subject to the English/Hindi contract. |

The current rubric checks quantities and their referents, operations versus resulting objects, assumptions, diagram correspondence, evidence versus inference and the learner's actual request. It asks for causal and logical links across subjects, without a fixed one-new-term quota. Help counters and learner records are used silently. Coverage is never recorded as mastery.

## Whiteboard space

The renderer now allocates **80% of the visible board width**, including after a screen-size or zoom change. Compact notes share available rows instead of every thought starting below all earlier work. Text wraps to the available width. Related diagrams can share a row on a wide board and stack on a narrow one.

Diagram sizing uses the **actual ink and labels**, rather than the model's padded coordinate box. Without this second correction, a nominal 80% frame still produced a chemistry drawing occupying only about 65% of the screen width. The recorded chemistry replay now spans approximately **79.8% on desktop and 80.0% on mobile**. Shapes scale uniformly; tall figures also respect a height limit. Small labels and short equations are not stretched just to fill space.

Wrapped diagram labels are placed after outlines are measured. They can shift vertically to clear outlines and other labels; the occupied bounds grow with them. Diagram additions also consider their existing parent strokes. Existing saved ink is not resized or reflowed when the viewport changes. These are bounded layout heuristics, not a guarantee for every possible dense diagram.

These are earlier recorded model boards rendered through the new layout, **not fresh model outputs or semantic approvals**:

![Desktop board replay](../outputs/tutor-universal-20261022-chemistry-desktop.png)

[Mobile replay](../outputs/tutor-universal-20261022-chemistry-mobile.png), [layout measurements](../outputs/tutor-universal-20261022-recorded-replay/layout-review.json).

## What was verified

- **287 unit/API tests across 24 files.** Coverage includes review before exposure, mandatory concrete checks, safe failure, a checked reviewer fallback, coherent request handling, preserving coverage, and repairing mixed explanation/question actions.
- **17 browser tests.** These include approximately 80% width on desktop/mobile, preservation of existing ink, padded model diagrams, wrapped captions clear of outlines, row packing, Resume after interruption and Retry after service failure. Missing final events do not invent quizzes, and partial playback cannot commit a completed lesson plan. Browser responses are controlled test inputs.
- TypeScript checks, production build and whitespace checks pass. The aggregate `npm run check` still encounters an existing private-path finding in `docs/CLOUD-MIGRATION-PLAN.md`; that unrelated document was not changed.
- Four previously generated additional-subject explanations—probability, chemistry, historical evidence and grammar—now pass the current structural replay checks. Those same recordings had been blocked by the earlier format/density rules. [Replay evidence](../outputs/tutor-universal-20261022-recorded-replay/results.json). This is not a new model-quality pass.

## Live evidence and its limits

Raw provider recordings remain unchanged. The [machine-readable summary](../outputs/tutor-universal-20261022-review/summary.json) distinguishes delivery, review revisions, quota failures and untested trajectories.

| Stage | Result | Interpretation |
|---|---|---|
| Broad shared-pipeline run, before the stronger reviewer | [32 attempts; 28 delivered with normal endings](../outputs/tutor-universal-20261022-acceptance/results.json) | The earlier truncation problem was substantially reduced in these samples. One Hindi demonstration was rejected after the reviewer kept adding quizzes; the current intent filter addresses that failure. Three later attempts hit the service quota. Delivery did not establish factual correctness. |
| Stronger-review control | [Three flawed explanations flagged](../outputs/tutor-universal-20261022-opus-control/response.json) | Caught count confusion, an overbroad comparison rule and an unsupported inference. A small control set, not general accuracy certification. |
| Stronger-review fractions trajectory | [Three segments delivered; next profile stopped upstream](../outputs/tutor-universal-20261022-peer-trajectories/results.json) | The actual second explanation was revised to count equal pieces rather than cutting operations. The broader post-change sweep was not completed. |
| Stronger-review spectrum | [One delivered segment, then timeout/quota failures](../outputs/tutor-universal-20261022-peer-spectrum/results.json) | Insufficient evidence for a spectrum-wide pedagogical verdict. |
| Final additional-subject retry | [Quota failures; no teaching](../outputs/tutor-universal-20261022-peer-final-recheck/results.json) | The gateway reported exhausted accounts. After the first failed request, the cooldown suppressed further upstream calls. These are connection failures, not zero teaching scores. |

Earlier draft/checker runs are also retained in the output folders; they exposed the issues corrected during implementation. Their success counts must not be pooled into a model accuracy score.

The broad run still contained misleading wording and overstatements despite its delivery success. That motivated literal claim checks and the stronger review route. The latest configuration has **not** passed all 16 synthetic learner profiles after those changes. No real student participated, no new listening assessment was conducted, and comprehension, retention and transfer were not measured.

## Remaining issues

**Responsiveness remains a material limitation.** The broad run's first delivered action took about 10.0–52.5 seconds, median 22.7 seconds. The stronger-review fractions samples took about 32.2–64.3 seconds. These were development runs, sometimes concurrent, not controlled speed comparisons. Reviewing before playback is slower; those waits do not meet a natural live-conversation standard.

The configured service continued returning quota errors on the renewed check after its suggested reset interval. The local app is configured for the routes that actually responded, but code cannot restore exhausted provider capacity. Alternative automatic routes did not respond within their bounded availability probes. The checked fallback and Retry behavior preserve the lesson; they do not create additional service capacity.

A model reviewer can share or introduce factual errors. Supplied sources, explicit assumptions and a separate review reduce risk but cannot certify arbitrary unsourced lessons. Full pedagogical acceptance needs completed trajectories on the final configuration, subject review, listening checks and real-student assessment. In particular, the additional four subjects remain semantically unapproved under the latest review configuration.

The default current-context mode uses the review gate. The explicit legacy prompt rollback retains the older transport. Minimal-context mode retains its board/current-message-only boundary and skips the secondary review rather than silently sending a draft or history as extra context.
