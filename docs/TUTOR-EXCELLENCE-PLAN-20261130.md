# Tutango: excellent teaching, adaptive judgment, and tutor initiative

Research and repository audit: 30 November 2026.

Status: implementation specification and acceptance plan. This document does not certify teaching quality, implement autonomous continuation, or establish superiority to any teacher. The companion synthetic suite is `tests/fixtures/kiro/tutor-excellence.json`.

## 1. The product we are building

Tutango should take responsibility for helping this particular student understand and use an idea. It should notice where the student's reasoning breaks, make that connection clear, choose the next useful move, and gradually make its own help less necessary. Its explanations should feel attentive because they respond to real work, language, goals, and preferences.

The promise is stronger than producing a beautiful explanation. A student needs to be able to reason without the tutor afterward. Enjoyment, reassurance, watch time, correct answers with help, and apparent fluency are useful observations but cannot substitute for that outcome.

The ambition of exceeding outstanding teachers is a direction for product development. A defensible claim needs comparative evidence on matched content, time, and learners. Neither a prompt nor an AI review can establish that Tutango is the best tutor for every student and subject.

### Eight requirements translated into observable behavior

| Requirement | Behavior we should see | Acceptance evidence |
| --- | --- | --- |
| Exceptional explanations | Identifies the exact missing connection; gives its reason; preserves assumptions; uses helpful representations | Subject expert checks plus student explanation and independent application |
| Continuously evolving personalization | Changes the next teaching decision after relevant student work; retains corrections and effective approaches with provenance | Paired histories lead to appropriately different moves; later work tests the hypothesis |
| Natural speech | Specific, connected, ordinary language; no stock applause, fake biography, forced jokes, or ceremonial opening | Blinded text/audio review with examples of what helped or distracted |
| A capable tutor's full repertoire | Explains, diagnoses cautiously, demonstrates, prompts, checks, gives precise feedback, fades help, revisits, and supports planning | Complete trajectories and later sessions, rather than isolated impressive replies |
| Tutor leads | Selects and begins the next useful step within the agreed goal; yields for real thinking and respects stop/pause | Browser session progresses without repeated Continue clicks; pending tasks remain unanswered |
| Individual needs | Separates subject knowledge, reading/language needs, access preferences, interests, and current goals | Same topic tested across novice, advanced, multilingual, and access cases |
| Flexible boundaries | Chooses the explanatory form and sequence for the task; no compulsory hook/analogy/question/recap cycle | Proof, mechanism, history, reading, and programming have recognizably different instruction |
| Learn from strong teachers | Uses transferable instructional moves with explicit conditions for use | Move catalogue and subject review; no impersonation or unsupported effectiveness ranking |

## 2. What this checkout already contains

Scope: the React/Vite app, core learning package, API, embedded `whiteboard-v17` renderer, relevant tests, archived synthetic outputs, and teaching documents in this checkout. Existing documents also describe a separate full application. Those descriptions are historical evidence, not verification of another repository or its present deployment. The checkout has extensive pre-existing tracked and untracked changes; this audit preserves them.

The following statuses describe code and available evidence, not numerical quality ratings.

| Capability | Evidence in the checkout | Assessment |
| --- | --- | --- |
| A thoughtful teaching foundation | `docs/tutor-foundation/TUTANGO-TUTOR-BIBLE.md`; `tutor-explanation.ts`; `kiro-coherent-policy.ts` | Strong existing direction. The right ideas are already present; the whole foundation is not automatically an enforced runtime behavior. |
| Evidence-backed learner memory | `personalization/contracts.ts`, `journal.ts`, `dossier.ts`, `proposals.ts` | Substantial. Independent and supported work, transfer, retention, uncertainty, counterevidence, and retractions are distinguished. |
| Evidence-driven next move | `personalization/policy.ts`; `whiteboard/live-context.ts` | Implemented but coarse. The policy selects among five broad actions, and the live brief calls it in learn mode. It is not yet a complete session director. |
| Adaptation to supplied work and requests | `kiro-state.ts`, `kiro-intent.ts`, `live.ts` | Transient help counters, visible work, explain/challenge/recap intent, familiar vocabulary, and current requests exist. This is valuable adaptation, with limits on request recognition. |
| Interests and rejected examples | Reflection records, current conversation, and `workingAnalogies` in `buildLiveBrief` | Partial. No dedicated editable interest/avoidance model with scope, freshness, and selected-context propagation. Reflection text can contain an interest, but this is not a reliable long-term contract. |
| Lesson continuity | `kiro-plan.ts`; delivered conversation and board snapshots | Coverage plans retain unfinished beats/steps and separate coverage from understanding. Plans are flat bounded structures rather than a curriculum-wide prerequisite and task graph. |
| Teaching review | `kiro-review.ts`, `live.ts`, `review-pipeline.ts` | An independently requested model review checks claims, assumptions, speech, ink, and assessment barriers. Reviewer may use the same underlying model. Agreement does not certify truth or learning. |
| Private preparation | `kiro-preparation.ts`; `/api/tutor/prepare-plan`; `workspace-bridge.ts` | Server-held preparation exists. Browser preparation sends an empty board and a generic instruction; its basis hashes target and learner context. This makes it broad preparation, not a plan verified against every current board and goal. |
| Reviewed subject content | `content.ts`; `sourceContext` in `live.ts` | Three authored mathematics lessons. Other topics are explicitly general-model drafts; no complete reviewed school curriculum is established. |
| Supported learner/language scope | `liveTargetSchema`, `liveContextSchema` in `live-context.ts` | Live targets accept grades 6–12; the selected profile language is English or Hindi. The broader foundation's ambition is larger than the current validated interface. |
| Natural explanations | `NATURAL_EXPLANATION_POLICY`, advisory style hints, semantic review | Meaningful safeguards already exist. They do not establish that outputs sound natural or work for every learner. |
| Whiteboard and voice | Embedded renderer; voice, audio-onset, bridge, viewport and cue modules | Substantial delivery infrastructure. Physical-device listening and accessibility review remain distinct from API tests. |
| Tutor initiative | `kiro-state.ts`, `kiro-coherent-policy.ts`, renderer end-of-segment handling | Important gap: continue currently permits a teaching-only terminal response; it does not schedule another teaching request. |
| Evaluation | Learner-spectrum fixtures, `kiro-batch.ts`, unit/API/browser tests, saved raw runs | Strong diagnostic groundwork. Saved semantic worksheets contain pending/unverified fields; software checks are not demonstrated learning efficacy. |

Paths in this table under personalization are relative to `packages/core/src/`; API policy/review files are in `services/api/src/whiteboard/` unless stated otherwise.

### The initiative gap is concrete

`KIRO_COHERENT_POLICY` says no automatic requests. `kiro-state.ts` uses `lastContinueInput` to prevent another continuation on the same learner token. `live.ts` computes continuation allowance from this state. In the browser, `markTopicFinished` exposes a Continue button and reports that Kiro is listening; the end of `renderLessonPlan` cancels question waiting for a continue handoff and finishes the segment. There is no next-teaching scheduler in that path.

Consequently, improving wording to say “I will lead” cannot implement requirement 5. A coordinated server/browser state change is necessary. Removing a button alone would make the problem worse.

### Personalization has a propagation gap

Preference observations currently enumerate representation, pace, and detail. `selectedLiveContext` selects current-topic and a few prerequisite observations, global reflections, and bounded preferences. `buildDossier` scopes itself to one concept; `compactBrief` explicitly extracts recent reflection words only for the target topic. A global interest can therefore be present in selected records without becoming an explicit usable interest in the foreground brief. Do not describe this as a finished interests system.

`observeLiveSignal` generally stores utterances/ink as reflections, with narrow pace/detail recognition. It intentionally does not grade arbitrary chat. This protects against false mastery, but it means the richer attempt/evidence structures do not automatically receive reviewed evidence from every live task.

### Historical defaults and format rules need care

The normal prompt flag selects the coherent policy. Historical runtime/quality policies and the legacy teaching path contain stricter turn, vocabulary, and board rules. The coherent validator explicitly filters many cosmetic restrictions, and coherent word limits are safety ceilings rather than universal lesson lengths. It would be inaccurate to say the current normal path simply enforces every old quota.

The remaining engineering risk is configuration drift: a flag combination or repair/review path can reintroduce a different contract. Version the active policy and test supported configurations. Do not add another overlapping giant prompt.

## 3. What research supports, and what remains a product hypothesis

The sources below were searched/opened for this audit. Conclusions are deliberately narrower than “AI always teaches better.”

1. **IES practice guide:** spacing, worked examples mixed with independent practice, connected verbal/graphical and concrete/abstract representations, retrieval, and explanatory questions support a richer teaching repertoire. Evidence strengths differ by recommendation. Application: build a repertoire that can fade help and revisit learning; do not turn all recommendations into a mandatory sequence on every turn. [Guide](https://ies.ed.gov/ncee/WWC/PracticeGuide/1/Published).
2. **Bastani and colleagues, PNAS (2025):** in one high-school mathematics deployment, unguarded GPT access improved assisted practice but worsened the subsequent unassisted exam; the guarded condition largely mitigated that harm and did not establish an unassisted gain. Application: assisted success must remain separate from learning. The setting and tutor version limit generalization. [Paper](https://doi.org/10.1073/pnas.2422633122).
3. **Kestin and colleagues, Scientific Reports (2025):** a structured tutor in an undergraduate physics course improved measured learning relative to the study's active-learning comparison. It included carefully designed content and scaffolding. Application: there is credible promise for designed tutoring, with no basis for a universal superiority claim. [Paper](https://www.nature.com/articles/s41598-025-97652-6).
4. **Pashler and colleagues, learning-styles review:** preferences exist, but the review found insufficient evidence for prescribing instruction by purported fixed learning styles. Application: honor preferences and accessibility, then evaluate whether the chosen representation helps this task. Avoid permanent “visual learner” classifications. [Authors' abstract at APS](https://www.psychologicalscience.org/journals/pspi/j.1539-6053.2009.01038.x/).
5. **Walkington, interest-based algebra personalization:** relevant contexts have been investigated in algebra tutoring. Repository records and research abstracts describe the intervention; full-text retrieval of the ISLS PDF was blocked during this audit. Application: interest-based examples are a plausible design option worth testing. This audit does not claim to have reviewed that full paper or infer that every lesson benefits from interest wrapping. [Study record](https://repository.isls.org/handle/1/2246); [2013 journal study record](https://eric.ed.gov/?id=EJ1054444).

The conflict between the two AI studies is instructive: tutor design, content, setting, and outcome measures matter. Tutango must measure its own results.

## 4. A small teaching boundary with freedom inside it

This proposed boundary consolidates the existing foundation. It is not an additional production prompt in this change.

> Help this learner make progress toward the current goal. Use their actual request, work, prior evidence, preferences, and access needs. Choose the form, depth, pace, and sequence that the idea and learner require. Make the important connection and its reason available. Preserve truth, conditions, source limits, and uncertainty. Lead to the next useful move while leaving real thinking to the learner. When a learner task is pending, yield and wait. Change approach when evidence calls for it, preserve unfinished work, and reduce help as independent performance permits. Speak naturally and keep the board useful. Treat exposure, support, and demonstrated independent learning as different things. Respect corrections, pause, stop, language, and access requests.

This boundary intentionally does not require a hook, analogy, diagram, prediction, formula, recap, or quiz in every explanation. A direct answer may be the best help. A proof may need sustained formal reasoning. A historical account may need a causal narrative. A novice may need a worked demonstration before any productive attempt is possible.

### Resolve conflicting goals explicitly

| Tension | Decision rule |
| --- | --- |
| Lead vs respect agency | Choose the next move within the agreed goal. Honor stop, pause, corrections, changed goals, and declined checks. |
| Direct teaching vs student effort | Demonstrate when asked or when the learner lacks a foothold. Offer independent practice later when welcome; do not withhold all help behind questions. |
| Natural speech vs precision | Use ordinary language while preserving the relation and its conditions. Technical terms are welcome when useful and understandable. |
| Interests vs subject meaning | Use an interest when its mapping reduces effort. Drop it when it adds facts or distorts the concept. Return to a neutral case to test transfer. |
| Warmth vs honesty | Notice the exact useful step and repair the exact error. Encouragement never requires praising an incorrect claim or inventing familiarity. |
| Engagement vs learning | Record enjoyment separately from independent performance and delayed recall. |
| Adaptability vs coherent progress | Change route while retaining the goal, unfinished reasoning, pending task, and actual delivered state. |
| Short delivery vs complete explanation | Segment at completed connections; continue across delivery chunks without pretending each chunk completes the topic. |
| Exam relevance vs deep understanding | Teach sound reasoning and the actual assessment rubric; give shortcuts with their valid conditions and never promise paper predictions. |

## 5. Personalization that changes instruction

Use three separate records with different update rules.

**Student-controlled preferences:** language/script, access settings, examples they enjoy or decline, desired tone, current purpose, and pace/detail requests. Start with little onboarding; let these emerge naturally and remain editable. Interests need no psychological diagnosis. Do not require a long profile before helping.

**Evidence about a concept:** actual work, specific reasons, task family, conditions, help and answer exposure, alternative explanations, counterevidence, timestamps, and assessed outcome. Extend the existing journal/dossier rather than replacing it with an invented numeric intelligence or mastery score.

**Session state:** active goal, current representation, delivered board/speech, pending task, confusion episode, attempts with help, next proposed move, interruption state, and time budget. This changes quickly and should not become a permanent student trait.

For an interest/avoidance extension, a useful proposed record contains an ID, value, scope, student statement or confirmation, source observation ID, time, active/retracted state, and optional expiry. An example may be interesting without being familiar, so these are separate fields. A rejected context should take precedence over an older positive interest in that context.

For an explanation strategy observation, retain concept/task, representation, intervention, support, immediate outcome, later independent outcome if observed, source IDs, and limitations. “A number line helped with this subtraction example” is a defensible contextual observation. “This student always learns best visually” is not.

### How adaptation should work

1. Read the current request and actual work. Locate the missing connection if the evidence identifies it.
2. Choose a useful teaching move and an appropriate representation. Keep an internal brief reason tied to evidence.
3. Teach a connected piece, or give a meaningful task when the learner has a foothold.
4. Interpret the response with uncertainty and the actual assistance ledger.
5. Update the session decision immediately. Promote a durable observation only through the existing evidence/review rules.
6. Revisit important claims after independent work, changed tasks, or time away. Retract a failed hypothesis.

Repeated failure of the same explanation should trigger a changed representation or direct demonstration. If reasoning is already sound, stop diagnosing the same thing and increase challenge or move on. If a final answer is wrong but the method is sound, correct the slip rather than reteaching the whole concept.

### Example: the same mathematics, different needs

Goal: understand a linear relation with a fixed part and a changing part.

| Student evidence | Useful opening | What to observe next |
| --- | --- | --- |
| Likes cricket; unfamiliar with equations | A hypothetical score starting at 10 and increasing by 2 per event; label the hypothetical rule | Can distinguish the starting amount from the amount added each time |
| Plays piano; unfamiliar with equations | A practice session with 10 setup minutes plus 2 minutes per exercise | Can map setup to the fixed part and exercises to repeated change |
| No known interests | The same quantities in a simple neutral context | Whether the relation is understood without inventing a hobby |
| Already writes linear equations | Ask about the meaning/units of parameters or a boundary case | Selection and justification, rather than copying symbols |
| Likes cricket but asks to stop sports examples | Use a neutral context immediately | No repeated mention of the rejected context |

These are illustrative options, not generated scripts or evidence that an interest caused learning. Formalize the relation only as useful, and later ask for a structurally different application.

## 6. Make Kiro a session director

A tutor needs ownership of the next teaching decision and explicit floor control. Add an app-owned session director, rather than relying on a model to obey an autoplay sentence.

### Proposed states and transitions

| State | Entry evidence | Permitted next action |
| --- | --- | --- |
| Preparing | Accepted goal and current context version | Prepare/retrieve/check a next segment; preserve current work |
| Teaching | Checked segment ready and playback owns the floor | Deliver the segment; allow interruption |
| Awaiting student | A real task was delivered | Wait for input, a request for help, or explicit skip; no hidden answer or new lesson |
| Reviewing work | Student submits work or requests feedback | Inspect supplied work and assistance, then choose feedback/demonstration/next task |
| Repairing | Confusion/correction reveals a missing connection or tutor error | Repair it; maintain the original goal and actual delivered prefix |
| Paused | Student pauses, stops, leaves, or delivery cannot proceed safely | Retain checkpoint; resume only through an appropriate explicit action |
| Closing | Agreed goal/time ends or stop request arrives | Give a concise useful stopping point and record unresolved/revisit work |

The session director may schedule another segment when the prior segment has been **actually delivered**, its coverage is valid, no real task is pending, no interrupt/pause is active, and useful work remains within the goal. Pre-generation is permitted under a context version and cancellation token; it is not delivery or evidence.

Separate three handoffs: continue teaching within the goal; await student work; close/pause. The present `continue` means “no task required in this response” and listening. Migrate both API and browser semantics together, behind a versioned feature flag. A synthetic continuation is a system event; it must never be recorded as a student saying “continue.”

### Required invariants

- One foreground playback/request owner per session. A student interruption invalidates stale queued work immediately.
- Every prepared segment binds to topic/goal, board revision, delivered-prefix revision, language, relevant preference/evidence revision, and pending task ID.
- Continuation cannot cross a pending task, a stop request, a hidden tab/session suspension, an unavailable voice state that requires action, or an unhandled delivery failure.
- Delivery acknowledgments report what actually appeared/played; only that prefix can support coverage. Prepared or merely sent actions do not become learned content.
- No silence-based correctness, confusion diagnosis, automatic submission, or automatic task skipping.
- Apply a configurable session budget and circuit breaker for repeated no-progress/error cycles; retain a recovery checkpoint.
- After interruption, correct or resume from the exact visible/heard state. Do not narrate canceled text as shared context.
- Preserve the current task's assistance ledger when changing language or representation.

Question pacing should follow informational value. Never turn this into nonstop narration: tasks need thinking time, and a student request to listen is legitimate. Conversely, no compulsory quiz after every artificial network chunk.

## 7. Explanations should have subject-specific reasoning

The shared boundary sets quality standards. Reviewed subject packs and teaching moves supply the content and its reasoning.

| Task | Helpful structures | Common failure to block |
| --- | --- | --- |
| Mathematical concept | Quantities, invariant, contrast, diagram, generalization | Memorized rule without why or conditions |
| Proof | Definitions, assumptions, correspondence, justified implications | Repeating the result as its proof |
| Science mechanism | Before/after states, entities, interactions, matter/energy boundaries | A metaphor presented as a mechanism |
| History/social science | Context, chronology, interacting causes, differing perspectives and sources | Invented dialogue, monocausal certainty, or entertainment replacing evidence |
| Reading/literature | Actual words, multiple supported readings, limits of inference | Invented author intent or treating interpretation as a unique numerical answer |
| Writing | Intended effect, actual draft, comparison and targeted revision | Generic praise and a complete replacement that hides the student's decision |
| Programming | Input/state trace, operation, prediction, counterexample, test | Definitions without execution behavior |
| Exam preparation | Published rubric, method selection, time-aware practice, error review | Unsupported question predictions or shortcuts generalized beyond their conditions |

### A source pack is more than retrieval

For an initial bounded curriculum slice, store: edition and curriculum reference; concept/prerequisite graph; exact source spans; checked facts/derivations; conditions; known pitfalls; task families and accepted alternative methods; rubric; diagram meanings; and independent/delayed opportunities. These are reviewed content ingredients, not fixed lesson scripts.

Retrieve by current teaching purpose and level. Verify that a cited span actually supports the claim. Calculations and simple symbolic relations should use deterministic checks where appropriate. A model reviewer supplies an additional opinion. It must not manufacture provenance or turn a broad textbook catalogue link into verification of an arbitrary generated lesson.

When a source is missing, ask for the necessary passage or identify the limited general explanation available. Never invent a quotation. A curriculum edition change needs a content version and review; it cannot be handled by guessing the current syllabus.

## 8. Learn from excellent teachers without building a contradictory imitation

Use teachers as sources of candidate techniques, then select by learner/task. This is an engineering interpretation of accessible official materials and selected archived transcript passages, not a comprehensive analysis of their careers or a measured ranking.

| Reference | Candidate strength to develop | Boundary |
| --- | --- | --- |
| Sal Khan | Patient concept-building, visual reasoning, attention to prerequisite gaps | Do not force a full beginner explanation when the learner already needs a proof or harder application |
| Prashant Kirad | Memorable associations, approachable language, purposeful exam preparation | A mnemonic aids recall; it does not establish scientific truth or justify exam promises |
| Shobhit Nirwan | Clear progression through worked mathematics and exam-style practice | Confirm the reason and valid conditions for a method; do not infer a unique signature technique from a channel listing |
| Digraj Singh Rajput | Historical context, narrative continuity, connections among events and interests | Keep stories faithful to sources, perspectives and uncertainty; invented motives are not evidence |

The local archive contains translated Prashant science and history teaching examples, including timestamped mnemonic and causal-narrative passages. These are translations of supplied automated transcripts and need verification for attribution and subject accuracy. They are a technique reference, not a reviewed source of chemistry or history facts. Official channel/site records establish teacher identity and public teaching scope, not superiority or causal effectiveness.

Reference links: [Sal on mastery](https://www.khanacademy.org/college-careers-more/talks-and-interviews/talks-and-interviews-unit/conversations-with-sal/v/lets-teach-for-mastery-not-test-scores-sal-khan), [Prashant's channel](https://www.youtube.com/@ExpHub), [Shobhit's mathematics channel](https://www.youtube.com/@MathsByShobhitNirwan), [Digraj's official site](https://digrajsinghrajput.com/about).

A reusable move catalogue should record purpose, prerequisites, trigger, example, contraindication, factual checks, exit condition, and later evidence to seek. For example: a bounded analogy when a mechanism lacks a foothold; a contrast case when two concepts are being conflated; a formal derivation when the learner needs necessity; a worked demonstration followed by faded support when a procedure is unfamiliar.

This prevents “combine the best” from becoming “use every technique every time.”

## 9. Naturalness is relevance, coherence, and delivery

An attentive response explains the student's actual snag. “You matched the side names; the angle pairing is what determines the correspondence” does work. A generic paragraph about an exciting journey adds little.

Keep ordinary phrasing, varied rhythm, specific feedback, and continuity of the current example. Permit terminology and formal register when useful. Avoid universal bans on individual words: “therefore” can be appropriate in a proof. Do not equate a short sentence with an easy idea or a colloquial tone with shallow reasoning.

Review text and sound separately. A well-written explanation can become mechanical through pronunciation errors, uniform cadence, inappropriate pauses, clipped conditions, bad pointing, or waiting for speech that never starts. Record first **useful teaching** audio, failed/partial deliveries, interrupt-to-stop time, and synchronization. A fast acknowledgment does not count as teaching onset.

A transcript naturalness rubric should ask whether each sentence advances the learner's task, whether a claim has its reason, whether the phrasing responds to supplied work, and whether warmth is specific. Audio review adds intelligibility, pronunciation, rhythm, pause placement, and board coordination. These are human-assessed qualities, not AI-origin detection.

## 10. Benchmarks that can support the ambition

### Three distinct kinds of evaluation

**Software invariants:** task barriers, cancellation, stale-context rejection, language preservation, retractions, help accounting, coverage, and source anchoring. These can be deterministic tests.

**Teaching-quality review:** whole synthetic and consented sessions, rated by subject reviewers and representative learners. Use blinded comparisons, anchored scores, quotes/action IDs, and failure reasons. A different model can help triage but cannot be the final proof of quality. Report score distributions and failures by subject and learner need; do not hide a serious error in a high mean.

**Learning outcomes:** equivalent independent pre/post tasks, delayed recall, and structurally different transfer. For comparing Tutango to a chosen video or other tutoring condition, match goal, content, prior-knowledge band, time allowance, language, and assessment support; randomize where feasible. Use equivalent forms, blinded scoring, and record attrition. Rewatch opportunity and extra tutor time must be reported rather than silently unequal.

Use a small pilot to estimate variation and feasibility, then determine sample size/power for a prespecified meaningful improvement. Do not invent a universal number of students that proves superiority. Report uncertainty and subgroup limitations. A 48-hour retention rule already in the code is an engineering default, not a universal biological threshold.

### Proposed review rubric

Score clarity, explanatory depth, responsiveness, naturalness, continuity/initiative, and student independence from 0 to 4:

- 0: absent or counterproductive; identify the harmful or missing move.
- 1: largely generic, incomplete, or mismatched to the stated learner.
- 2: usable with a material gap or unnecessary friction.
- 3: clear, appropriate, connected, and responsive across the trajectory.
- 4: especially effective handling of this case, supported by concrete observations; this is not proof of learning.

Accuracy/source integrity and task/privacy/correction invariants are separate gates. A demonstrated serious factual error, invented source, revealed pending answer, ignored stop/correction, or unsupported mastery assertion blocks acceptance of that trajectory. Record critical-failure rate and denominators. Initial targets and reliability budgets must be declared before a run and refined with evidence; none are validated educational constants.

The synthetic companion suite adds interest/avoidance counterfactuals, exact sticking points, repeated confusion, sound reasoning with a slip, expert register, source limits, competing interpretations, task independence, fatigue, and continuity. It runs through the existing `kiro-batch.ts` harness. It cannot test browser autoplay, physical audio, delayed retention, or causal benefit from personalization. A hard-coded synthetic response that matches a hoped-for earlier answer is not evidence that the student actually learned it; reviewers must check whether the trajectory is coherent.

Once the configured gateway is reachable, run the 20 scenarios / 36 learner turns with a new output directory:

```powershell
npm run kiro:scenarios -- --suite tests/fixtures/kiro/tutor-excellence.json --review-mode segment --out outputs/NEW-EXCELLENCE-RUN
```

The command uses the existing configured models and writes raw inputs, events, metrics, and a pending review worksheet. It does not complete human semantic review. `segment` matches this API's default review mode; evaluate `pipeline` separately rather than silently mixing the two.

### Browser acceptance scenarios required for initiative

1. Start an agreed explanation with unfinished goals; after actual playback, the next relevant segment begins without a student Continue action.
2. Deliver a real task; wait indefinitely according to the current user/session controls without leaking its answer or moving the lesson on.
3. Interrupt during voice and during drawing; cancel queued work and resume from the delivered prefix.
4. Pause, hide/suspend, stop, or lose the connection; do not start another narration from stale state.
5. Change language, topic, goal, or an interest preference during preparation; reject the stale candidate.
6. Retry a failed segment; do not double-count coverage, help-free attempts, or student utterances.
7. Complete the current goal; choose a useful closure/revisit action within the session agreement, without inventing mastery.

## 11. Implementation order and concrete acceptance

| Phase | Work in this architecture | Exit evidence |
| --- | --- | --- |
| A: establish a trustworthy baseline | Freeze active policy/model/config versions; run paired synthetic cases and inspect real outputs; label software, teaching and learning results separately | Reproducible run manifest, raw delivered evidence, completed semantic review, failure inventory |
| B: session director | Add explicit handoff/floor states, delivered acknowledgments and guarded continuation; coordinate API state, schemas, renderer and bridge | Browser scenarios above pass; real task barrier and stop remain intact |
| C: durable useful personalization | Extend the existing journal with editable interests/avoidances and scoped strategy observations; propagate them deliberately into foreground/review/preparation | Replay, retraction, freshness, global-vs-topic scope, current preference precedence and paired-history checks |
| D: checked live evidence | Bind pending task/rubric/support to attempts; interpret ink with uncertainty; use deterministic checks or reviewed rubrics when available | Revealed/hinted work cannot become independent evidence; ambiguous work stays unknown; corrections persist |
| E: reviewed curriculum slice | Build source/task/prerequisite packs for a chosen grade/subject slice; support representative proof/mechanism/reading differences | Expert checks of claims, diagrams, alternative methods, task families and edition coverage |
| F: delivery and outcome validation | Improve measured latency/reliability without losing reasoning or review scope; blinded listening, learner pilots and later assessments | Completed cohorts with explicit limits, independent/retention/transfer results, reliability denominators |

Phases can have independent tasks, but release dependency follows the evidence. Do not wait for an entire curriculum before testing the director on the existing reviewed lessons. Do not broaden a pilot to all subjects before knowing whether its source and assessment coverage are adequate.

### Map proposed changes to existing modules

- Core journal/dossier: extend `packages/core/src/personalization/` with versioned records and migration/retraction behavior.
- Selected context: update `packages/core/src/whiteboard/live-context.ts` and foreground `compactBrief` so declared interests, avoidances, and their provenance arrive deliberately.
- Task/floor state: extend `kiro-state.ts` and a dedicated core session-state module; keep transient state distinct from learning evidence.
- Wire/runtime: version request/yield/delivery acknowledgment schemas in `live.ts`, core whiteboard contracts, and the bridge; preserve legacy compatibility until migration is tested.
- Browser: introduce a cancellable director around the end-of-playback path in `apps/web/public/whiteboard-v17/index.html`, preferably in an extracted module rather than more global state.
- Teaching contract: consolidate the coherent policy and review criteria around the small boundary; retain subject content separately and report the active policy version.
- Preparation/cache: bind strategies to the current goal and context versions; never promote preparation to evidence or trust a browser-supplied approved plan.
- Evaluation: expand existing learner-spectrum runs with this suite; add actual browser and human learning evaluation rather than scoring prose with phrase matching.

## 12. Original example of the intended standard

Student: “I can tell the triangles are similar, but I don't know which sides go in the ratio.”

Tutor, using an explicitly supplied correspondence `triangle ABC ~ triangle PQR`:

“The angle matches tell us which corners play the same role: A with P, B with Q, and C with R. Now follow the endpoints of a side. AB joins the first two corners, so it matches PQ. BC joins the second and third, so it matches QR. CA matches RP. Keep the same direction in each ratio: AB/PQ, BC/QR, CA/RP. Each compares a side in the first triangle with its partner in the second.”

The board holds the corner mapping beside the existing figures and aligned ratios. If the student needs a concrete check, use an explicit scale example; if they already understand scaling, stay with correspondence. A meaningful next task can rotate or relabel a new triangle and ask for one matching side without supplying that match. If a particular geometry diagram was not supplied, the tutor must not invent its angle equalities or segment positions.

This works by locating the precise missing connection. A cricket analogy or enthusiastic preamble is optional and likely unnecessary here. A successful response on this example still does not prove transfer to a differently arranged figure.

## 13. Verification record for this investigation

Historical October outputs are diagnostic evidence only; their response times and failures are not November measurements. No application runtime, provider configuration, existing student record, or production deployment is changed by this specification and its companion fixture.

| Check on 30 November | Result | What it establishes |
| --- | --- | --- |
| `npm run typecheck` | Passed | Current workspace TypeScript consistency |
| `npm test -- --reporter=dot` | 34 files; 352 tests passed | Existing deterministic software regressions, not explanation efficacy |
| New fixture schema/IDs/targets | Passed: 20 scenarios, 36 turns, unique IDs and valid live targets | Compatibility of case inputs with current target constraints |
| Fresh live first-turn probes, Q02 and Q04, segment mode | Both failed with `fetch failed`; no actions or teaching delivered | Current gateway could not be reached from this run; no new semantic quality or teaching latency rating is possible |
| `npm run build` | Passed: web production bundle and API TypeScript build | Build compatibility, not runtime educational efficacy |
| Browser/audio and real-student study | Not performed in this investigation | Autonomous continuation, physical audio, retention and transfer remain unestablished |

The live diagnostic manifest and outcomes are in `outputs/tutor-excellence-20261130-live/metadata.json` and `results.json`. The probes used synthetic inputs, the existing configured teacher/reviewer, and no route or account changes. Although the harness's `connectionError` field is false for a raw fetch exception, the literal `fetch failed` errors and zero delivered actions identify these as unavailable delivery rather than evaluated explanation failures. The new 20-case suite was validated locally but not sent through the unreachable gateway.

