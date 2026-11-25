# Explanation-quality review — second pass, 22 October 2026

Later follow-up: [the live explanation review](TUTOR-LIVE-QUALITY-20261022.md) found a working Claude evaluation route and records actual generated teaching, fixes and remaining failures. The provider blockage and counts below describe this earlier pass.

The live tutor was rerun before and after this pass. Both batches failed before delivering an explanation. The configured Antigravity route still returns an upstream 404; the recorded final response says `No active credentials for provider: antigravity`. Two same-provider availability controls returned cooldown errors. No provider or credentials were changed.

Fresh generated explanations therefore remain **unrated** for naturalness, correctness and teaching effectiveness. This pass did reproduce and fix eight further problems in the instructions, request handling and explanation validation using authored examples. Those checks establish specific software behavior, not real-student learning or the quality of an unavailable model's prose.

## Reproduced flaws and repairs

The [before probes](../outputs/tutor-quality-20261022-pass2-probes-before/results.json) passed 1 of 9 checks. The [final probes](../outputs/tutor-quality-20261022-pass2-probes-final/results.json) pass all 9. The ninth check is a beginner-protection control that passed throughout.

| Reproduced problem | Why it matters to a learner | Repair |
|---|---|---|
| “I'm tired of these questions. Just explain it.” selected a stopping recap. | A complaint about the teaching method ended the lesson instead of improving the explanation. | Distinguish tired-of wording from a stopping request; honor the subsequent explicit instruction. |
| “No questions. Actually, quiz me now.” retained the earlier no-question mode. | The student could not change their mind naturally. | Interpret explicit requests in conversational order. |
| “I don't already know this.” selected challenge mode. | A learner saying they lack knowledge could be given harder work. | Account for negation before positive expertise/challenge wording. |
| “Don't stop here. Keep going.” selected a stopping recap. | The response contradicted the student's stated intention. | A negated stopping request no longer triggers the stopping mode. |
| Two identical teaching sentences with different action IDs passed validation. | Repeating an explanation can sound fluent while adding no missing connection. | Reject long verbatim duplicate teaching sentences within a segment; permit deliberate recap. A causal extension still passes. |
| The modern prompt still included a legacy demand to ask for the method after every wrong answer. | That rule contradicted the current policy for visible work, supplied reasoning and demonstration requests. | Use a separate wire-only action format for modern Kiro. The explicit legacy rollback retains its old format. |
| An advanced answer using charge, current and resistor was rejected even after the student explicitly said those words were familiar. | The one-new-term guard could force an elementary restart instead of answering the student's question. | Carry explicit vocabulary familiarity as a revisable session self-report. It does not change mastery evidence. Unknown-vocabulary reports can retract it, and changing topic clears it. |
| An exact sentence supplied by the student was rejected as a source excerpt in a reading lesson. | Kiro could not put the actual worked text on the board. | Allow exact excerpts from the current student request alongside supplied curriculum text. Invented replacements remain rejected; the student text is not promoted to an independently verified external source. |

These are narrow rules with regression coverage. They do not constitute a universal language interpreter, paraphrase detector or semantic explanation grader. Ambiguous, sarcastic or unfamiliar wording still needs live assessment.

## Further instruction cleanup

The runtime policy previously said “one beat per turn” even though beats may contain several important steps. It now asks for one connected step of the current beat, allowing a broad idea to develop across segments. The plan must keep missing connections unfinished.

The policy also required the reason to appear in the second action. It now keeps a claim and its reason together wherever they form a complete thought. This removes a fixed cadence that could fragment an explanation.

A student asking how to read existing notation can receive a plain spoken reading and its meaning. The default still avoids routinely reading fresh ink aloud. After a failed first hint, the policy calls for a shown missing step with its reason rather than another required guess.

## What an effective explanation should accomplish

Evaluate the learner's next useful connection, rather than fluency or warmth alone:

- A beginner needs familiar objects, the meaning of each relevant symbol and a reason linking steps. Plain wording must preserve the relationship being taught.
- A prepared learner needs their stated vocabulary and supplied reasoning used appropriately, with attention spent on the unknown mechanism or boundary condition. Self-reported familiarity does not establish understanding.
- A confused learner needs a changed representation or a demonstration of the missing step. Repeating the setup or asking renamed versions of the same question does not establish recovery.
- A reading learner needs the actual supplied text and a distinction between what it states, what it suggests and what it cannot establish.
- Across segments, the account should advance toward the requested scope while keeping unfinished content visible. A pleasant short response is insufficient evidence of a complete lesson.

Illustrative target segments below are **authored examples**, not outputs from the app or evidence that the new model follows the policy:

> Introductory fractions, using one whole already divided into four equal pieces: “The bottom number counts all four pieces. The top counts the pieces we're using. They need to be equal, or counting pieces wouldn't tell us how much of the whole we have.”

> Physics, after the learner has stated familiarity with charge and current: “In a steady loop, charge can't keep collecting inside the resistor. If less left than entered each second, charge would build up. The same amount of charge passes each point per second, while the resistor transfers energy.”

These segments provide a specific connection. They would need subsequent examples, appropriate checks and continuity before claiming complete topic coverage or learning.

## Verification and evidence

| Check | Result | Interpretation |
|---|---|---|
| Targeted explanation probes | 9/9 passed after repairs; 1/9 before | Authored adversarial inputs and substituted provider actions |
| New regression file | 15 tests passed | Covers intent, familiarity, novice protection, continuation, minimal context, repetition and source fidelity |
| Full unit/API suite | 252 tests passed across 22 files | Software checks, including the previous pass |
| Full browser suite | 9 passed | Host/renderer, continuation, saving/recovery and mobile regressions; teaching responses are authored transport substitutions |
| Type checks | Passed | Core, web and API |
| Production build | Passed | Web and API |
| Live spectrum before and after | Three failed attempts in each batch; zero teaching words | Later scenario turns were skipped after the delivery failures; teaching quality remains unavailable |
| Path scan | Existing failure in `docs/CLOUD-MIGRATION-PLAN.md`, lines 13–15 | The unrelated document still contains private-path references; no new leak was reported |

The [before live batch](../outputs/tutor-quality-20261022-pass2-before/results.json), [after live batch](../outputs/tutor-quality-20261022-pass2-after/results.json), and [unrated worksheet](../outputs/tutor-quality-20261022-pass2-after/review-worksheet.json) preserve the failures rather than assigning teaching scores to empty responses.

Run the deterministic probes with `npm run kiro:explanation-probes -- --out outputs/NEW-PROBE-RUN`. Run actual teaching scenarios with `npm run kiro:quality -- --out outputs/NEW-LIVE-RUN` once a working connection is available. Both require a fresh output directory.

The remaining explanation-quality assessment needs actual delivered responses across the learner spectrum, subject-specific accuracy review, listening review and real students attempting changed problems without the answer being supplied. Software acceptance alone does not establish naturalness, comprehension, retention or advantage over another teaching method.
