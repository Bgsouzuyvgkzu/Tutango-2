# Understanding a learner: implementation contract

## What the system must do

Maintain a revisable, evidence-backed account of a student's reasoning, support needs,
misconceptions, retention and responses to teaching. Preserve what happened separately from
what an interpreter thinks it means. A numeric profile is not an adequate implementation.

Use worked steps, student explanations, corrections, annotations, help requests and delayed
application as ordinary learning evidence. Do not interrogate the learner to populate a dashboard.
When evidence is insufficient, preserve uncertainty; do not infer understanding from silence,
watch time, clicking through slides, speed, confidence, or finishing a lesson.

## Architecture

1. **Observation journal:** immutable versioned events with task/step context, provenance, support,
   response interpretation quality and source anchors. Corrections are new events, not silent edits.
2. **Task model:** curriculum concept/prerequisite graph; declared objectives, rubric and task family.
   Changing numbers in a familiar question does not make it transfer evidence.
3. **Evidence admissibility:** deduplicate replays and cap repeated opportunities; reject ambiguous
   readings; distinguish answer exposure, prompted success, and independent performance.
4. **Concept dossier:** qualitative, contextual summaries and distinct evidence for conceptual
   reasoning, procedure, transfer, delayed recall and reliance on support. Contradictions remain
   visible. No uncalibrated probability is called mastery.
5. **Interpretation service:** a separate model role proposes bounded claims with source observation
   IDs, alternatives, counterevidence and expiry. Model proposals do not become verified facts merely
   because they cite valid IDs. Review/validation and student corrections are part of the lifecycle.
6. **Teaching policy:** choose representation, pacing, scaffolding and next opportunity from the
   current goal and dossier. Keep a question budget; use the student's existing work first.
7. **Outcome evaluation:** compare predicted needs to later work, delayed recall and transfer.
   Validate interpretation quality and learning outcomes separately from interface engagement.

## Essential distinctions

- A correct answer after a revealed solution is exposure, not independent evidence.
- A familiar numerical template is procedural evidence, not proof of conceptual explanation.
- Retention is observed only on an appropriate later unaided attempt, with no recent reteaching.
- A wrong final answer alone does not identify a misconception. A diagnosis requires discriminating
  steps or explanations, with competing interpretations recorded.
- An explanation followed by success may have helped in that context; it does not establish a
  permanent learning style or a causal treatment effect.
- Reading more slowly, asking for help and switching language are not lower intelligence.
- A student's disagreement retracts an interpretation from active use without destroying history.
- Models must not infer diagnoses, personality traits, emotions or protected characteristics.

## Policy defaults are testable hypotheses

Evidence counts and freshness windows used in the initial deterministic policy are conservative
engineering defaults, not scientifically calibrated mastery thresholds. Their versions and reasons
must travel with every recommendation. Replace them only after replay evaluation and consented
prospective evaluation. Keep cold-start and contradictory evidence cases in the benchmark.

## Evaluation cases

Cold start; fluent explanation but arithmetic slip; confident misconception; quiet but correct
reasoning; success only after hints; repeated identical question; changed numbers in the same
template; novel transfer; delayed retrieval after intervening teaching; OCR ambiguity; student
correction; stale evidence; multi-device replay; mixed-language reasoning; declined check-in;
preference changes; inaccessible voice; model hallucinated evidence IDs; narrative contradicting
source evidence; contradictory successes/failures on distinct representations.

## Research foundations

- IES: https://ies.ed.gov/ncee/wwc/PracticeGuide/1 — spacing, worked examples, retrieval and explanation.
- CMU DataLab: https://www.cmu.edu/datalab/getting-started/key-concepts.html — knowledge components,
  learning curves and validation of student models.
- CMU: https://www.cmu.edu/teaching/designteach/teach/priorknowledge.html — prior knowledge and
  misconceptions in instructional design.

These sources motivate the design; they do not validate Tutango's implementation or establish an
effect size for this product. Human learning studies remain a release requirement.
