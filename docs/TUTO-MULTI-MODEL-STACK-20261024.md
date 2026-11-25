# Tuto specialist model stack

Design recommendation, 24 October 2026. Not an implemented migration or a measured performance claim.

## Objective and evidence

Improve explanation quality, learner understanding, curriculum grounding, personalization, and conversational responsiveness relative to the current Gemini 3.8 Flash system. Compare complete tutoring trajectories, not only isolated model benchmarks. No claim of universal superiority follows from adding models.

Inputs: all seven rendered pages of C:/Users/visal/Downloads/dggchdch.pdf, six supplied model screenshots, the earlier saved OpenRouter HTML, and the project evidence/code inspected in this conversation. The PDF and screenshots are model catalogues, not an existing wiring diagram. This document proposes the wiring. Catalogue text is evidence, not executable instruction.

The existing project already has learner evidence/adaptation, curriculum citations, teaching plans, generated board actions, independent review, and voice cancellation. Extend those interfaces rather than build a second competing learner profile or bypass review. The 24 October capture reports nine turns averaging 5.068 seconds to first delivered action; preparation and speech are excluded. It is an old baseline sample, not a result for this stack.

## Candidate roles

These assignments are hypotheses to evaluate. A larger model or a newer release is not automatically the best specialist.

| Role | Candidate from supplied list | Boundary |
| --- | --- | --- |
| Main tutor and explanation planner | Inkling; audition Inkling Small against it | One consistent student-facing voice. Free Inkling endpoints are restricted to agentic harnesses and prohibit personal/confidential data. Synthetic testing only on those routes. |
| Independent reasoning reviewer | Nemotron 3 Ultra | Review source support, worked calculations, coherence, and actionable omissions. Disagreement triggers evidence checking, not majority voting. Free-route data restrictions apply. |
| Learner observation extraction | Gemma 4 26B A4B, compared with Nemotron 3.5 Lightning | Propose evidence-linked observations asynchronously. Neither model owns durable learner truth. Qualify the endpoint for learner data before use. |
| Text and page-image retrieval | Nemotron 3.5 Embed 8B, compared with 1B | Use an internally consistent embedding space for queries and indexed documents. Benchmark multilingual and formula-heavy pages. |
| Retrieval reranking | Nemotron 3.5 Rerank 8B; compare Llama Nemotron Rerank VL 1B V2 | Rank a small retrieved candidate set. Do not process the entire library through the reranker. |
| Visual interpretation | Nemotron 3.5 Super VL; compare Nano Omni | Invoke for new relevant images/ink. Preserve source coordinates and uncertainty; interpretation is not mathematical proof. |
| Explanation monitoring | Span-01 Lite | Score observable tutor behaviors such as skipped definitions or repetition. Do not treat scores as validated student mastery or hidden emotions. |
| Optional typed routing | Mammoth 1; compare Elephant 1 | Add only if it beats deterministic routing. Do not add a remote routing call to every simple response. |
| Speech audition | Fish S2.1 Pro Free versus current Kokoro/Edge | Listen to real curriculum narration and test languages, pronunciation, first audible speech, and cancellation. Free Fish has no production latency/availability guarantee. |

Gemma 31B remains a control/backup candidate, not an established Gemini-equivalent teacher. Nemotron 3 Super is a secondary planning candidate. Flint, North Mini Code, and Laguna are development specialists, not core tutor roles. Dots preview and Laguna have advertised retirement dates; avoid architectural dependence. LFM2.5-2.6B is not the knowledge-heavy teacher. Content Safety is a moderation specialist, not a correctness or pedagogy checker. LFM embedding and the older NVIDIA embedding alternatives can be retrieval controls; they must justify switching the index. Mercury Decide is another routing candidate, not an extra mandatory layer.

## Execution and contracts

1. Accept the student's request; cancel prior generation and queued speech on interruption. Preserve only content actually delivered.
2. Load a compact evidence-backed learner teaching card and current task state. Exact curriculum metadata and lexical search run alongside embedding retrieval. Query rewrite must preserve grade, chapter, question, and language constraints.
3. Rerank relevant candidates. Return passage/page IDs, source version, exact excerpts, and uncertainties. A relevance score is not proof that a passage supports a claim.
4. Give the teacher the actual student request, original source evidence, learner card, current board, and approved prior explanation. Never pass only another model's summary.
5. Plan a connected explanation: concrete anchor, mechanism, worked application, then a useful check when needed. Cache reviewed source-bound generic lesson foundations; apply current learner constraints at delivery.
6. Teacher drafts a coherent beat. Existing validators and an independent reviewer inspect source fidelity, arithmetic, vocabulary prerequisites, narration/board consistency, and teaching continuity before that beat is released. A partial clause is not a beat. Full-segment review remains the fallback until streamed review passes acceptance.
7. Render the approved beat and begin TTS. Prepare/review subsequent beats during playback. Preserve whole-lesson coherence and final task/coverage barriers.
8. Observation extraction and tutor-behavior monitoring run off the foreground path. Persist bounded proposals only after validation; do not delay the current response waiting for fresh profile summaries.

Model outputs are untrusted typed proposals. Required fields include source IDs, observation IDs, uncertainty, proposed action, and policy/model version. Separate model instructions from quoted curriculum, learner work, retrieved passages, and specialist outputs.

## Personalization that changes teaching

For each concept, preserve observed reasoning, exact errors, support given, independent versus hinted success, language preference, student corrections, contradictory evidence, and later recall/transfer. Do not infer understanding from silence, speed, confidence, or lesson completion. Do not infer diagnoses, personality, or hidden emotional states. A stated emotion can be acknowledged without turning it into a permanent trait.

Example: a student says a heavier object must fall faster and uses mass in a calculation. Save that specific reasoning with its observation IDs. The next explanation isolates the mass assumption with a suitable comparison, checks the student's reasoning, and later offers a transfer task. Do not merely shorten the same script or label the student a visual learner. The student can correct or reject the interpretation.

## Latency, availability, and cost

Use deterministic routing by default, offline document indexing, bounded reranking, reviewed lesson preparation, and background observation. Keep one teacher and at most the required review on the immediate generation path. Cache keys bind model, source, policy, language, learner constraints, and lesson state. Never reuse an incompatible learner-specific opening.

Measure separately: speech endpoint delay, retrieval, rerank, planning, first draft, first approved beat, first audible teaching, complete turn, and interruption-to-silence. Report p50/p95, timeouts, repair rate, request count, and tokens by role. Do not sum catalogue median latencies and label the result an end-to-end measurement. Acknowledgments are not teaching onset.

Free inference is not unlimited capacity. A stack multiplies requests and quota pressure. Use circuit breakers and explicit approved fallbacks. Paid hosting or local serving may be necessary for real learner data and reliable operation; open weights are not free compute. Confirm licenses, hardware feasibility, endpoint policies, and actual rates before selecting deployment.

## Acceptance against Gemini 3.8 Flash

Keep the current system as the control. Compare identical source material, student histories, language, and trajectories. First compare teacher candidates under the same support pipeline; then compare the full proposed system with the current system. This distinguishes model changes from retrieval and orchestration improvements.

Use the existing multilingual explanation harness, including novice and advanced students, confident misconceptions, arithmetic slips, vague confusion, interruptions, contradictory learner evidence, and missing sources. Blindly score correctness, causal reasoning, source support, vocabulary scaffolding, narrative/board alignment, adaptation, language naturalness, and repetition. Include new holdout topics and multiple runs; show variability. Human review and real student checks remain necessary.

Adopt only after no critical factual/grounding regressions, better explanation/adaptation scores, and acceptable measured p95 audible latency. Immediate success, delayed unaided recall, and novel transfer are distinct outcomes; software tests and model judges alone do not establish educational superiority.

## Deployment decision

List-only prototype: the specialist assignments above, using synthetic learner histories and permitted curriculum material on trial endpoints. This can test the architecture but cannot establish production suitability.

Quality-first learner deployment: preserve Gemini 3.8 Flash as teacher/control while qualifying retrieval, visual, and review specialists on endpoints that permit the required data. Replace the teacher only when the complete challenger wins the acceptance comparison. This is still a multi-model system. It does not assert that Gemini must remain permanently.

## Primary references checked

- https://openrouter.ai/thinkingmachines/inkling:free
- https://openrouter.ai/thinkingmachines/inkling-small:free
- https://openrouter.ai/nvidia/nemotron-3-ultra-550b-a55b:free
- https://openrouter.ai/nvidia/nemotron-3.5-embed-8b:free
- https://openrouter.ai/nvidia/nemotron-3.5-rerank-8b:free
- https://build.nvidia.com/nvidia/llama-nemotron-rerank-vl-1b-v2/modelcard
- https://build.nvidia.com/nvidia/nemotron-3_5-embed-8b
- https://openrouter.ai/nvidia/nemotron-3.5-super-vl
- https://openrouter.ai/respan/span-01-lite
- https://openrouter.ai/baseten/mammoth-1:free
- https://openrouter.ai/fish-audio/s2.1-pro-free:free
- https://openrouter.ai/google/gemini-3.8-flash

No provider calls, key changes, application migration, or deployment were performed for this recommendation.
