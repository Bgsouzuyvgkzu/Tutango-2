# Tutango short teaching turns — 4 October 2026

Superseded runtime guidance: use [the current implementation contract](kiro/IMPLEMENTATION-CONTRACT.md) and [the full Kiro Tutor Bible](kiro/kiro_tutor_bible_full.md). Historical measurements below have not been relabeled as new verification.

Historical research count (reconciled): 18 complete available transcripts reviewed (16 earlier plus 2 added), with selected frames from five clips; ten English transcript files are included in the handoff. This is the inherited review record, not a new review performed during this implementation.

> Historical notes from the earlier standalone checkout, including its inspection findings and
> checks. This teaching contract is now integrated into the main app. Current paths, changes,
> actual outputs and limitations are in [LIVE-TUTOR-INTEGRATION.md](LIVE-TUTOR-INTEGRATION.md).

This revision changes the tutor's teaching prompt, streamed turn boundaries, local speech delivery and learner brief. It preserves the existing student whiteboard layout, theme, annotation tools and unrelated app features. This document supersedes the older 400–800-word opening lesson and sparse-question policy in the previous research reports.

## What inspection found before changes

| Part | Previous behavior | Why it mattered |
| --- | --- | --- |
| System prompt | The whiteboard base prompt lives in `server/whiteboard-v17.js`; teaching policy comes from `server/services/whiteboard-pedagogy.ts`. They requested a long opening explanation, generally 400–800 words and 12–24 actions. | A well-written lecture could still talk past a learner. |
| Output and parsing | The provider returns JSON with `tutorPerformance.actions`: `say`, `say_write`, `say_draw`, `write`, `draw`, `ask`. An incremental JSON framer validates each complete action and exposes it as a server-sent event. | There was no terminal yield contract; finishing model generation was separate from actually waiting for a learner. |
| Speech | The bridge connects the portable board to `LocalVoiceSession`, a Kokoro worker and a finite sentence input. Board timing already followed audio progress. | There was no shared math-to-speech cleaner or actual audio-duration limit for a student turn. |
| Personalization | Authenticated middleware in `server/app.ts` rebuilds the learner context from the stored profile, adaptation context and evidence-linked narrative memory. | Pace, step size, quiet patterns and helpful analogies were not packaged as a clear teaching brief. |
| Replies and interruptions | Browser recognition/local Whisper, Silero activity detection and pen input interrupt the teacher. The board retains the delivered conversation prefix. | Half-stroke cleanup, late audio-duration reports, delivered term definitions and a one-shot silence offer needed explicit handling. |

The earlier three-second ceiling was removed in the previous whiteboard rebuild. This pass does not reinstate it. A short **student turn** is different from giving the model only three seconds to think.

## Research used, and what was adapted

The reconciled count is given above. This is transcript and selected-frame analysis, not continuous viewing of every video or a measured imitation of Sal's voice. The earlier 16 examples and teacher-education sources are recorded in [KHAN-BOARD-VOICE-REBUILD.md](KHAN-BOARD-VOICE-REBUILD.md) and [WHITEBOARD-TEACHING-DESIGN.md](WHITEBOARD-TEACHING-DESIGN.md).

Two additional complete official transcripts informed this pass:

| Source | Observation from the transcript | Application |
| --- | --- | --- |
| [Fraction to decimal with rounding, 3:15](https://www.khanacademy.org/math/uk-math-class-7-new/x728b9d83f06e55e7:a-peek-beyond-the-point/x728b9d83f06e55e7:decimal-place-value/v/converting-fractions-to-decimals-ex1) | Around 0:12, an estimate constrains the result before division. Around 0:36–1:08, trial digits are checked against the same numbers. Later regrouping explains the next written step; the process stops once rounding has enough information. | Keep one concrete case, explain the reason for a mark, and leave the next useful small step to the student. Thinking aloud should concern an actual choice. |
| [Resistors in series, 11:05](https://www.khanacademy.org/test-prep/mcat/physical-processes/current-and-resistance/v/circuits-part-2) | A circuit remains visible while labels and relations accumulate. Speech supplies assumptions and reasons connecting those marks. | Keep diagram identity, add only new parts, use stable colors, and introduce a relation after its intuition. |

Those videos sometimes read back equations, answer their own questions or announce a sequence. Tutango follows the user's stricter conversational contract instead: a real student move ends every turn. Older circuit wording also needs care around individual particle motion and fast electrical signals. The scientific checks use the [OpenStax conduction model](https://openstax.org/books/university-physics-volume-2/pages/9-2-model-of-conduction-in-metals); video narration is not automatically accepted as curriculum truth.

[Rosenshine's Principles of Instruction](https://www.aft.org/sites/default/files/Rosenshine.pdf) supports manageable steps, models, guided practice and checks that reveal the student's process. Tutango implements those as one visible example, a short explanation and a specific prediction, next step or reason check. The 45-second ceiling, nine-second offer and one new term are product rules requested here, rather than thresholds established by that paper.

The implemented pattern is: show something worth reasoning about, say why it behaves that way, make one useful mark, and leave one small move unfinished. Color groups quantities; it does not replace an explanation. A learner's uncertainty changes the next step, rather than adding a generic encouragement paragraph.

## What changed

| Area | Files | Result |
| --- | --- | --- |
| Prompt and output contract | `server/services/whiteboard-short-policy.ts`, `whiteboard-turn-format.ts`, `whiteboard-pedagogy.ts` | Original bad/good physics and math examples; everyday speech; one idea; meaning before vocabulary; a final concrete task; specific correct, wrong, unsure and idk responses. |
| Turn boundaries and validation | `server/whiteboard-v17.js`, `server/services/whiteboard-action.ts`, `public/whiteboard-v17/teaching-turns.js`, `src/shared/whiteboard-turns.ts` | Terminal yield, provider cancellation, count/word/token limits, validation before exposure, and a bounded fallback task if a later action cannot be repaired. |
| Playback, interruption and debug | `public/whiteboard-v17/index.html` | Stop reading at yield; discard later events; drain accepted pre-yield beats; preserve heard speech and completed strokes; drop unfinished ink; retain term definitions only when delivered; one silence offer; per-turn debug record. |
| Speech | `public/whiteboard-v17/speech-text.js`, `src/shared/whiteboard-speech.ts`, `src/whiteboard/local-voice.ts`, `whiteboard-bridge.ts`, `sentence-input.ts`, `voice-worker.ts` | Clean math before speech/cue validation, stream punctuation-based chunks, group tiny acknowledgments with the following sentence in the same action, and limit actual played audio. |
| Learner brief | `server/app.ts`, `server/services/whiteboard-memory.ts`, `src/shared/whiteboard-brief.ts`, `whiteboard-learning.ts` | Fresh authenticated pace/step-size information, confirmed helpful analogies, explicit quiet-pattern evidence and a concrete student task on each short turn. |
| Verification | `scripts/verify-whiteboard-short-turns.mjs`, `src/whiteboard/voice-check.ts`, turn/stream/voice/playback tests | Real provider outputs, simulated learner replies, real local speech measurements, bounded fallback and interrupted-history checks. |

Normal turn ceilings are three teaching actions, four say events including the question, three board blocks, 62 teaching words and 80 total words. The final question is at most 18 words. A smaller-step brief reduces teaching to two actions/42 words and the whole turn to 60 words. These are ceilings, not quotas to fill. Individual spoken sentences are at most 24 words. Ordinary board text is at most six words, and diagram labels at most five; formulas remain symbols.

The model receives a 2,600-token generation limit, allowing diagram syntax while keeping the teaching short. A repair is limited to 1,800 tokens and at most two repairs per turn. Complete actions are validated before delivery. Common school jargon plus declared terms enforce the one-term rule; terms must be declared on their first action with an exact spoken meaning before their name. This dictionary is not a universal terminology detector.

### Yield and interruption

The server emits `action` events, then a terminal `yield` after the final ask. It closes the response and cancels generation. The client stops reading at yield and ignores even later frames arriving in the same network chunk. It plays only actions already accepted before yield, including the final question, then waits. Draining those accepted beats is necessary: a model can generate the yield before the local voice has finished the earlier explanation. Dropping that queue would drop the student's task too.

If a turn hits its cap, a document ends mid-action, or a later validated repair fails, completed teaching is retained and one simple check-in is appended. If no valid action was produced, the app still reports the error instead of inventing an explanation. A provider failure is recorded as `provider-stop`, not silently labeled a complete generated lesson.

Student speech or writing cancels audio, synthesis/playback work, generation and future ink. A completed stroke remains; the active unfinished stroke is removed and its geometry is recomputed. An incomplete written object loses its unearned full text label. The next request includes heard words, shown captions, visible marks and confirmed term definitions. It does not include queued explanations as completed teaching. Late interruption acknowledgments are applied before the next request builds its context.

Reopening the student board exposed a transient voice-loading failure. The worker also contained a reproducible race: cancelling a turn before a queued warm job ran returned `cancelled` for that loading job. `voice-worker.test.ts` failed on the original worker with exactly that result. The fix lets model preparation survive turn cancellation while stale queued speech still receives `cancelled`. Closing a lesson still terminates the worker. The test proves that race and its correction; it does not establish that every possible device/network loading failure has the same cause.

The audio meter sums actual played PCM duration. Teaching has a 32-second budget, leaving up to 13 seconds for the task. A sentence that would exceed the budget is skipped whole; it is not cut in the middle. The tutor ends with a short check-in instead of rushing. Only speech time is counted: synthesis/network gaps remain a separate latency problem.

Board cues and mid-sentence heard prefixes still use estimated ordered word progress from actual audio playback. Kokoro does not return forced word alignment. This improves coordination and interruption context, but does not establish exact timing for every syllable or pen stroke.

### Voice and personalization settings

The current free local setting is **Kokoro `af_heart`, speed 0.90**, with **0.86** for slower support or idk. Gentle emphasis can slow it a little further. These speeds are deliberate Tutango settings, not publisher-prescribed numbers. The [publisher's voice guide](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md) rates `af_heart` highly and describes weaknesses with very short or very long inputs. The [official JavaScript implementation](https://github.com/hexgrad/kokoro/blob/main/kokoro.js/README.md) supports local execution and sentence streaming. There is no paid Live API or per-use cloud TTS call in this path.

To change the voice, edit `TUTOR_VOICE` in `src/whiteboard/voice-worker.ts`; both generation modes use it. To change normal/gentle speeds, edit `buildTeachingBrief` in `src/shared/whiteboard-brief.ts` and keep the board/server fallback speed aligned. No new API key is needed. Listening on the intended devices is still needed to choose the most comfortable setting.

Speech cleaning changes `U/V` to “u over v,” powers to spoken powers, numeric units to names and decimal digits to distinct spoken digits. Board symbols stay unchanged. The same cleaned text is used for captions, definition phrases, history and timing cues, so speech cleaning does not invalidate a cue. This covers common notation, not every possible mathematical expression.

The brief silently carries preferred pace, preferred step size, a reported tendency to go quiet when confused, helpful analogies with supporting evidence and the current reply's need for smaller support. A prediction that charge flows slower is not mistaken for a request to teach slower. Unconfirmed recognition and silence do not establish a trait. “4” can be a correct answer; “4, I think” asks for a reason; idk/ok shrink the same task. The background observer can remain slower than the speaking tutor.

A final brief review caught a current request for slower speech/smaller steps being overwritten by the stored default when the first action arrived. The fresh server brief now honors explicit requests such as “Could you explain it a bit more slowly?” for this turn. It records that temporary request separately, without inventing confirmed memory or a quiet/confused pattern. Physics predictions such as “the charge flows slower” do not change the voice setting.

### Debugging

Each turn writes a bounded record to the browser console under `[Tutango turn]` and the hidden `#tutorTurnMetrics` output. It contains seconds spoken before yield, say count, number/names of delivered new terms, check-in type, termination reason and speech/caption delivery. The developer-only `/voice-check.html` page exposes those measurements without adding controls to the learner page. The server's terminal yield separately records structural counts, repairs and model timing; it cannot know actual speaker duration.

## Critique and corrections from real outputs

The initial provider run passed the first structural checks but failed the intended teaching style. I preserved that run rather than rewriting it as a success:

- The simple diagram asked for both total pieces and shaded pieces. Validation now rejects two linked tasks.
- A correct reply produced a completed equation, a readback of it and two undeclared operation names. New checks detect undeclared terms and full equation/value paraphrases; the prompt leaves the next calculation open.
- A wrong reply immediately showed why five was wrong before asking how the learner chose it. The prompt now requests only a method question before a correction.
- The physics sample introduced a named charge unit although comparing flow did not require it. The policy explicitly prefers zero new terms and gives a unit-free version of this example.
- Subsequent review found reminders that merely reworded the same task. Counting and method reminders now require an identifiable smaller part/first step for those common patterns.
- A later idk example said there was one counter in every box, then asked the learner to count that very share. A targeted check now rejects that giveaway and leaves one additional tiny step instead.
- Very long definition clauses were still formal and harder to speak beside a diagram. The sentence ceiling was reduced to 24 words and the prompt replaced textbook introductions with ordinary picture-based language.

These are targeted checks for observed failures. A different paraphrase can still evade a lexical check; a validator does not establish comprehension or factual correctness. The final actual output, timings, student behaviors and browser evidence are recorded below and in [WHITEBOARD-SHORT-TURN-EXAMPLES.json](WHITEBOARD-SHORT-TURN-EXAMPLES.json).

## Verification and practical limits

The final automated suite has **667 passing tests across 99 files**, and the production build succeeds. Tests cover coalesced data after yield, caps, truncated documents, later repair failure, heard vocabulary, interrupted audio duration, partial-stroke cleanup, sentence input completion, actual audio budgets and a one-shot nine-second offer in the ordinary local voice mode. A queued model-preparation job survives a turn cancellation while queued speech is discarded. Current pace/step requests apply without creating unsupported memory. Source credential scanning passes. Earlier Exit, annotation, resizing, selection and account-isolation evidence is retained in the preceding audit; those features were not replaced by this pass.

The remaining measurements and final generated examples follow in the validation appendix. Completion here means the requested short-turn pipeline and checks are implemented. It does not certify Gemini Live latency, completely human-sounding speech, every grade's textbook coverage or real-student teaching effectiveness.


## Validation appendix: actual outputs

These are real OmniRoute/Gemini responses, with synthetic student replies and simulated complete prior delivery. They have not been edited into better prose. The diagram descriptions below summarize the actual vector commands; the full action JSON, cues and geometry are in [WHITEBOARD-SHORT-TURN-EXAMPLES.json](WHITEBOARD-SHORT-TURN-EXAMPLES.json). Numerical cases were refreshed after the final share/readback fixes. All seven stored outputs also pass the final validator, including the later sentence-by-sentence equality check.

| Scenario | Spoken words | Say events | Board blocks | New terms | Check-in | First action |
| --- | ---: | ---: | ---: | ---: | --- | ---: |
| Simple concept: keeping half a shape while subdividing it | 38 | 3 | 2 | 0 | next_step | 6.584 s |
| Numerical problem: share twelve between three groups | 29 | 3 | 2 | 0 | next_step | 26.424 s |
| Misconception: current being used up by a lamp | 42 | 3 | 2 | 0 | predict | 12.190 s |
| Student says 4 (correct) | 24 | 2 | 1 | 0 | next_step | 16.900 s |
| Student says 5 (wrong) | 8 | 1 | 0 | 0 | explain_back | 32.308 s |
| Student says idk | 27 | 2 | 1 | 0 | next_step | 23.199 s |
| Student says 4, I think (correct but unsure) | 8 | 1 | 0 | 0 | explain_back | 29.597 s |

### Simple concept: keeping half a shape while subdividing it

- **say_draw**: “Here is a rectangle split into two equal parts, with one part shaded.” Board: `One half — diagram`.
- **say_draw**: “If we slice across the middle, every piece gets cut into two.” Board: `Split pieces — add new marks to the earlier diagram`.
- **ask**: “How many smaller pieces are shaded now out of the four total pieces?”
- **yield**: `question`, `next_step`. After silence, offer once: “Point to one shaded piece.”

### Numerical problem: share twelve between three groups

- **say_draw**: “Let's set up three empty groups to share twelve counters fairly.” Board: `Three groups — diagram`.
- **say_write**: “Equal sharing means every box gets the exact same amount.” Board: `□ + □ + □ = 12`.
- **ask**: “How many counters should go into one group?”
- **yield**: `question`, `next_step`. After silence, offer once: “Share six counters into three groups.”

### Misconception: current being used up by a lamp

- **say_draw**: “Let's look at charge moving through this lamp.” Board: `Lamp circuit — diagram`.
- **say_write**: “If charge collected inside the lamp, the flow couldn't stay steady. The lamp passes charge along without destroying it.” Board: `Flow in = Flow out`.
- **ask**: “If five units of charge enter the lamp each second, how much leaves each second?”
- **yield**: `question`, `predict`. After silence, offer once: “Does the amount leaving match the amount entering?”

### Student says 4 (correct)

- **say_write**: “Right. We can test your share of four by putting the three groups back together.” Board: `3 × 4 = □`.
- **ask**: “What total do those three groups of four make?”
- **yield**: `question`, `next_step`. After silence, offer once: “Add the first two groups: four plus four.”

### Student says 5 (wrong)

- **ask**: “How did you choose five for one group?”
- **yield**: `question`, `explain_back`. After silence, offer once: “What step did you start with?”

### Student says idk

- **say_draw**: “Let me place one counter in each box to start our sharing.” Board: `Three groups — add new marks to the earlier diagram`.
- **ask**: “If we give each box one more, how many will be in just one box?”
- **yield**: `question`, `next_step`. After silence, offer once: “Count one dot, then add one more.”

### Student says 4, I think (correct but unsure)

- **ask**: “What makes you think each group gets four?”
- **yield**: `question`, `explain_back`. After silence, offer once: “Point to the part that helped you decide.”

### Real browser playback

The ordinary spoken turn delivered **19.49 seconds**, three say events, one delivered new term (`current`) and a prediction check-in. Exactly **9.008 seconds** after the question finished, the silence offer started; it spoke for **2.54 seconds** and did not restart the lecture. The saved state retained only delivered speech, the known term and the offered check-in. This used real local Kokoro speech and a silent virtual microphone. It did not record a person.

A separate repair-failure run ended with a bounded `provider-stop` check-in after **13.62 seconds**, then a **1.94-second** one-shot offer after nine seconds. The proposed second new term was not played. This confirms graceful termination, not successful completion of that model's planned wording.

The ordinary browser run still read back a spoken equality in its second sentence after giving a reason. The original guard only checked the start of an action. I fixed it to check every sentence and added that exact failure as a regression. The recorded browser transcript is preserved unchanged; the final unit-free physics output above passes the updated guard. Actual turn/wait measurements remain evidence about playback, while that browser transcript is not advertised as perfect teaching.

Files in the working checkout: `outputs/live-whiteboard/short-turn-browser-final.json`, `short-turn-browser-provider-stop.json`, `short-turns-initial.json`, `short-turns-review-{1,2,3,4}.json`, `short-turns-improved.json`. Full Khan transcripts and synthetic learner runtime records are excluded from the distributable source archive.

The actual student route restored the saved board and home theme. Pen opened and choosing it closed the popup; Fit adjusted the view while preserving the 1200×840 logical canvas. Exit visibly returned to Learn, not Saved ideas. Screenshots are `outputs/live-whiteboard/short-turn-whiteboard-final.png` and `short-turn-exit-final.png`. Earlier physical pointer-stroke checks and the current annotation regressions remain the drawing evidence; a single canvas click in this pass was not counted as a handwriting stroke.

The first audio in those browser fixtures occurred about 74 and 103 seconds after creating the inspection, including waiting to start and local model preparation. Those times are **not** measured microphone-to-answer latency. They are retained because startup can still be frustrating. Provider first actions in the final seven cases range from **6.584 to 32.308 seconds**; local synthesis adds further time. Streaming and interruption handling alone do not guarantee a fast enough model or device.

### Final critique

The final numerical replies are substantially more useful: a confident answer leaves the check calculation open, a wrong answer receives just a method question, an unsure answer receives just a reason question, and idk gets one counter per box followed by one additional step. The physics example explains a steady-flow constraint without adding a charge unit or reading the equation. The smaller counting reminder now points to one shaded piece.

The numerical opening still uses the slightly textbook-like “Equal sharing means.” It states the condition but could be warmer and more specific in a longer student interaction. The simple opening establishes a subdivision to count; it does not yet explain the whole invariant before the student's reply. Both are intentionally short first turns, not complete stand-alone lessons. Voice remains synthesized, and sparse genuine self-correction cannot be judged from these seven snippets.

Symbols and diagrams necessarily share subject matter with speech. The implemented interpretation avoids reciting a whole written equation or copying explanatory prose, while allowing the tutor to name a visible symbol or quantity to explain it. A strict ban on any shared word would prevent useful pointing. Lexical checks catch observed repetition and jargon patterns; they cannot prove no future paraphrase or unfamiliar term will slip through.

No experiment here establishes learning gains, universal diagram accuracy, all Grade 6–12 textbook coverage, real microphone/echo performance or completely human voice. Those wider limits remain explicit. The short-turn contract, actual duration gate, yield boundary, interruption cleanup, speech cleaner and fresh teaching brief are implemented and verified within this revision's scope.
