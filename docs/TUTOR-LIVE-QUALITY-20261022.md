# Live explanation-quality review — 22 October 2026

Later follow-up: [shared tutor and whiteboard fixes](TUTOR-UNIVERSAL-FIXES-20261022.md) records the current pipeline, model configuration, responsive board layout and remaining validation limits. The configuration and counts below describe this earlier review.

**Verdict: further improvement required.** The existing service can generate live teaching through `antigravity/claude-sonnet-4-6`. This review found readable, conversational passages alongside factual errors, incomplete explanations and repeated delivery failures. The tutor does not yet pass the requested standard for dependable teaching across subjects and levels.

The application's saved Gemini route still failed in the [connection recheck](../outputs/tutor-quality-20261022-connection-recheck-1). Claude was an explicit evaluation override; the saved model and credentials were not changed. These findings therefore describe the tested Claude route, not a repaired Gemini connection.

In the final spectrum run, all **12 profiles** received teaching: **22 attempted segments, 13 accepted question/continue endings, and 9 partial stops**. Eleven of the planned 33 segments were not attempted after a profile's delivery failure. Biology, simple-English science and programming reached all their scripted turns with accepted endings; that does not mean their explanations passed semantic review. A science misconception and a lost spoken arithmetic operator were caught in that same run and received narrow fixes afterward.

## Method and evidence

Actual provider responses were generated for authored learner messages. Across the batches, all 12 profiles were attempted: beginner and advanced mathematics, persistent confusion, biology, advanced physics, history, simple-English science, Hindi mathematics, learner correction and fatigue, reading inference, and beginner programming. Several profiles failed before teaching, and several trajectories ended early. This is not 12 successful lessons or a study with real students.

Raw inputs, provider streams, delivered events and failures remain in separate run folders. The [review summary](../outputs/tutor-quality-20261022-live-review/summary.json) distinguishes an accepted question/continue ending from a partial stop, cap or missing ending. None of those mechanical counts is a teaching-quality score.

| Run | Purpose | Evidence |
|---|---|---|
| Claude 1 | Initial live spectrum; exposed repair-envelope and plan-format failures | [Results](../outputs/tutor-quality-20261022-live-claude-1/results.json) |
| Claude 2 | Repair and learner-adaptation follow-up | [Results](../outputs/tutor-quality-20261022-live-claude-2/results.json) |
| Claude 3 | Seven previously weak or untested profiles; no delivered teaching | [Results](../outputs/tutor-quality-20261022-live-claude-3/results.json) |
| Claude 4 | Format, vocabulary and Hindi corrections; some teaching restored | [Results](../outputs/tutor-quality-20261022-live-claude-4/results.json) |
| Final spot checks | Four fraction/science segments delivered with accepted plans; semantic issues remained | [Results](../outputs/tutor-quality-20261022-live-claude-final-spotchecks/results.json) |
| Last check | Two first segments rejected for definition metadata | [Results](../outputs/tutor-quality-20261022-live-claude-last-check/results.json) |
| Repair confirmation | Science delivered after metadata repair; fractions still rejected for rhetorical questions | [Results](../outputs/tutor-quality-20261022-live-claude-repair-confirmation/results.json) |
| Final spectrum | All 12 profiles reached; 22 segments delivered, 9 partial stops, 13 accepted plans | [Results](../outputs/tutor-quality-20261022-live-claude-final-spectrum/results.json) |

Earlier batch-wide fail-fast behavior incorrectly treated validation failures like an unavailable connection. It now stops globally only for connection failures; a failed learner profile does not prevent trying the next profile. Selective reruns retain their selection in metadata. Earlier run-4 `capViolations` can falsely flag vocabulary the student explicitly supplied because the evaluator lacked the server's effective vocabulary and request context. That evaluator mismatch is corrected for later batches; the original recordings have not been rewritten. A `provider-stop` can also mean a later validation or repair failed after some speech was accepted. It is not necessarily a network outage. The raw table's `Error: no` means no uncaught exception; it does not make a partial stop a successful segment.

## Findings across learners

These qualitative conclusions are also saved in the [assessed findings](../outputs/tutor-quality-20261022-live-review/assessed-findings.json), separately from the untouched provider recordings and unfilled human-review worksheets.

| Profile | What the learner would experience | Assessment |
|---|---|---|
| Q01: fractions beginner | Usually accessible explanations of the two numbers, but also “The bottom number counts the cuts,” and later “Bottom counts the cut.” Several attempts produced nothing. | Accuracy and reliability fail. Counting equal parts differs from counting cutting operations. The later shorthand exposed a gap in the first guard, now covered by a regression. |
| Q02: visible misconception | Directly addressed the supplied bigger-number reasoning, changed from bars to sharing a pizza when requested, and qualified comparisons when whole sizes differ. | Promising adaptation in text. The last response stopped early; diagrams and independent transfer still need review. |
| Q03: repeated confusion | Demonstrated subtracting from both sides, but an earlier run added “What does this last mark tell us?” The final run explained dividing to undo multiplication, then stopped. | Some changed support, but the second confused reply still received another why-question. No demonstrated complete recovery or independent attempt. |
| Q04: advanced mathematics | Used the requested quadratic formula and linked a negative discriminant to the real-number square-root restriction. | Appropriate starting level, but an incomplete turn and loose “gives two roots” wording. Repeated roots and number-system conditions need precision; complex-number follow-up untested. |
| Q05: beginner biology | Early attempts overstated nearly all tree material as formerly gas. The final three segments distinguished light's energy role, carbon from air, and hydrogen from water. | Better matter-versus-energy explanation. “Tree's mass” still needs dry-material scope; the full requested process and checked understanding were not demonstrated. |
| Q06: advanced physics | Early attempts delivered nothing. The final run distinguished charge from energy, then stopped before developing the steady-circuit mechanism. | Partial improvement; the steady-state condition, fields and response to the transient follow-up remain unverified. |
| Q07: beginner history | Earlier roadmap narration and debt fragments did not complete the causal account; an exact budget statistic lacked verified support. The final run named three pressures, then stopped. | Depth and completeness fail; neither a plan nor a list of pressures is a connected explanation. The earlier statistic remains unverified. |
| Q08: simple-English science | Earlier replies incorrectly made all molecules fast enough when boiling. The final run contrasted surface escape with interior bubbles, but also said molecules at the top have more energy than the rest. | Accessible wording with another false simplification. Advancement improved in the final second segment. A new narrow surface-energy guard was added after this run; it has not received a live-spectrum retest. |
| Q09: Hindi beginner | The final run gave a roti example, then demonstrated thirds and explained both numbers. When asked for an independent problem, it only said to begin, then stopped. | Better demonstration and continuity through two turns; agency fails at the independent attempt. Pronunciation and natural voice remain unassessed. |
| Q10: learner correction/fatigue | The final response plainly admitted the mistake and corrected subtracting a negative, then stopped. | Correction acknowledgment improved. The explanation was incomplete and the subsequent stopping request was not reached. |
| Q11: reading inference | Earlier attempts delivered nothing. The final run explained the contrast signaled by “but,” then stopped. | Useful foothold; distinguishing plausible motive from proof and responding to the scared-Maya follow-up remain unverified. |
| Q12: beginner programming | The final run explained assignment and correctly traced y retaining 3 while x becomes 5. A new practice question lost `*` during speech cleanup, becoming “x equals x 3.” | Correct trace and helpful progression, but the spoken practice question was defective. The vocabulary collision and arithmetic cleanup now have regression tests. The operator fix was made after the final live run. |

Subject references used to check these distinctions: [OpenStax fractions](https://openstax.org/books/prealgebra-2e/pages/4-1-visualize-fractions), [photosynthesis](https://openstax.org/books/biology-2e/pages/8-1-overview-of-photosynthesis), [phase transitions](https://openstax.org/books/chemistry-atoms-first-2e/pages/10-3-phase-transitions), [quadratic roots](https://openstax.org/books/algebra-and-trigonometry-2e/pages/2-5-quadratic-equations), and the [Python assignment reference](https://docs.python.org/3.10/reference/simple_stmts.html). These references do not certify every generated claim or diagram.

## Changes made from the live evidence

- Separate single-action repair instructions from the full lesson contract. Accept a wrapped repair only when it contains exactly one action; never choose arbitrarily from several.
- Preserve an allowed teaching-only continuation instead of adding the same generic quiz after a complete thought. A provider stop stays identified as a partial failure.
- Allow 1–7 meaningful plan beats, with integer identities and server-owned bookkeeping. Short topics no longer require padding. Unfinished coverage protections remain.
- Ground definition tags in unchanged spoken words for clear naming clauses, accept the observed `plainMeaning` alias, and remove declarations for words absent from speech and ink. An unspoken definition still fails.
- Permit natural name-first definitions when the student explicitly asks about that term. Use task vocabulary without recording understanding or mastery; explicit unknowns remain protected.
- Recognise Hindi sentence punctuation and permit a grounded explanation of notation.
- Repair an over-budget later thought rather than immediately discarding the next causal link. Question reminders still require one smaller learner move.
- Add narrow factual guards for the observed parts-versus-cuts error and the all-molecules boiling error. Strengthen the cross-subject policy on matter versus energy, causal explanations and unsupported precise statistics. These are specific protections, not general fact checking.
- Stop interpreting ordinary “current value/step/lesson” phrases as electric current. Explicit technical declarations still require definitions.
- After the final spectrum exposed them, preserve multiplication and exponent operators during speech cleanup, and reject the specific claim that surface position makes all molecules more energetic. Paired prose emphasis is still removed. These last two fixes are verified in software tests, not a subsequent full live run.

The new regression tests include captured provider mistakes and controls that reject genuinely missing definitions. Correcting format tags does not prove that their associated explanation is scientifically true.

## Persona, effectiveness and remaining acceptance work

The better passages are direct and conversational: “More people sharing means less for each person” communicates the relevant relationship plainly. Kiro sometimes sounds like an attentive tutor. The repeated generic checks, roadmap narration, redundant affirmation and unfinished causal chains still break the intended warm older-sibling teaching experience. A lack of stock AI phrases alone is insufficient evidence of that persona.

In the four-segment spot check, the first delivered action took approximately **7.5–19.9 seconds**. In the final 22-segment spectrum, it took **3.8–9.8 seconds**, with a median of **5.2 seconds**. These are non-comparable samples with different repair and drawing work, not a controlled latency improvement. They still impose noticeable pauses in a live conversation. No new audio listening review was conducted.

The current segment limits can support short steps, but short steps must accumulate into a complete explanation. No broad topic in this review demonstrated the full requested scope with independently checked understanding and transfer. The next acceptance run must complete all learner trajectories on the final implementation, verify diagrams against speech, check corrections and stopping requests, and confirm that a correct learner explanation leads to useful advancement. It must then be followed by listening review and real-student comprehension, retention and transfer testing. This review cannot establish superiority to videos or human tutoring.

## Software verification

Final results: **273 unit/API tests across 23 files**, **9 browser tests**, TypeScript checks and production build pass. The browser tests exercise app mechanisms with substituted responses; they do not rate the live model. The aggregate `npm run check` remains blocked by an existing private-path finding in `docs/CLOUD-MIGRATION-PLAN.md`; its separate type, test and build stages pass. No unrelated migration document was edited.

The final spectrum failed, and it has not been rerun after the last two narrow fixes. Nine profiles had partial stops; three completed their scripted trajectories without establishing semantic acceptance. This review therefore remains **not approved for learner-quality acceptance**, despite passing software checks.
