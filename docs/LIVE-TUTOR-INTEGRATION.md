# Tutango live tutor integration — 5 October 2026

Historical research count (reconciled): 18 complete available transcripts reviewed (16 earlier plus 2 added), with selected frames from five clips; ten English transcript files are included in the handoff. This is the inherited review record, not a new review performed during this implementation.

The tutor is now connected to the main application in `<PROJECT_ROOT>`. Learning opens the full whiteboard, rather than the previous fixed lesson player. The current local preview is [127.0.0.1:5190](http://127.0.0.1:5190/#/learn). The earlier standalone checkout is a reference, not the main app being delivered.

The implemented flow is: student voice or pen → interruptible OmniRoute teaching stream → validated small teaching beat → local Kokoro speech and coordinated ink → one student task → wait. Saved boards, marked ideas, preferences and evidence use the main workspace and its encrypted vault.

## What inspection found

| Part | Previous main-app behavior | Current connection |
| --- | --- | --- |
| System prompt | `services/api/src/omniroute.ts` asked for a patient CBSE maths tutor, a JSON answer under 250 words, and answers supported by three supplied original lessons. `Studio.tsx` primarily played authored lesson beats. | `services/api/src/whiteboard/live.ts` assembles `LIVE_SYSTEM` from the short teaching policy, action format and vector drawing format. General school topics can use the model; reviewed source status remains explicit. |
| Output | The legacy question endpoint returned one complete answer object. The main lesson player was not using V17's streaming tutor as its brain. | Complete `say`, `say_write`, `say_draw`, `write`, `draw` and `ask` actions are framed from provider output. Each is checked before an SSE `action` reaches the board. The final `ask` creates a terminal `yield`. |
| Speech | The old Studio used browser speech synthesis for authored lines. The standalone code had a separate local voice bridge. | `LocalVoiceSession` connects the main frame to Kokoro workers, sentence/clause chunks, math cleaning, actual played-audio limits and voice activity detection. |
| Personalization | The main app already had an evidence journal, qualitative dossiers and a teaching policy, but the standalone tutor did not read that workspace. | The host selects relevant unlocked records for every request. The server rebuilds the brief, including pace, step size, prerequisites, useful notes, explicit quiet patterns and helpful analogies. |
| Student replies | The old player had text entry and separate playback controls. | The lesson uses voice and pen. Mid-turn activity cancels generation and audio, discards queued work and keeps only delivered speech and visible ink. |

The earlier standalone inspection is retained in [WHITEBOARD-SHORT-TURNS.md](WHITEBOARD-SHORT-TURNS.md). Its paths and 667-test total belong to that older checkout. They are not the current main application's counts.

I did not find a three-second generation ceiling in the main path being integrated. The new model deadline is 90 seconds; the output is bounded by a **teaching turn**, rather than making the model finish a whole topic in three seconds. A long topic takes many short student turns.

## Teaching changes

The board carries symbols, numbers, short labels and diagrams. Speech explains reasons, conditions and the next learner move. New equations cannot be read back as a whole. A brief reference to a symbol while explaining it remains useful. Hindi fractions and equality readback are checked too.

Normal ceilings are three teaching actions, four spoken events including the final question, three board blocks, 62 teaching words and 80 total words. A small-step brief reduces teaching to two actions/42 words and 60 total words. A spoken sentence is at most 24 words; the final task is at most 18. These are ceilings, not targets to fill.

The audio meter allows 32 seconds of teaching and 45 seconds including the student task. An over-budget sentence is skipped whole, followed by a bounded check-in; speech is not cut halfway through a word. This measures played waveform time. Waiting for a model or voice synthesis is recorded separately.

Every turn finishes with one prediction, next step or reason check. The server ends the provider stream at that point. The client ignores later events, finishes only accepted pre-yield beats, then waits. This adaptation matters: the model may emit yield while the earlier speech is still playing. Dropping those accepted beats would also drop the student's question.

After roughly nine seconds with no speech or writing, the client offers the smaller task once. It then waits again. Silence is not stored as evidence of poor understanding.

Wrong answers first get a question about the student's method, without revealing the correction. A clearly correct answer advances a little; an explicitly unsure answer gets a reason check. Idk gets a smaller task on the same case. Short replies can still be correct.

The policy contains original before/after math and physics action JSON. It asks for plain words, meaning before a name, contractions and calm interest, with no hype, numbered spoken headings, presumed understanding or generic “draw connections” directions. At most one new technical term is allowed, including diagram labels. Only definitions actually delivered in the session become known terms.

## Research put into the implementation

The inherited review record is reconciled in the statement above. That analysis is carried forward in [KHAN-BOARD-VOICE-REBUILD.md](KHAN-BOARD-VOICE-REBUILD.md). It is not a claim of fresh continuous viewing of every video or a measured imitation of Sal's voice.

| Evidence | Conclusion used in Tutango |
| --- | --- |
| [Fractions to decimals](https://www.youtube.com/watch?v=Gn2pdkvdbGQ) and [same operation on both sides](https://www.youtube.com/watch?v=5FBDqY41GjU) | Keep the concrete quantity or balance visible. Explain why a transformation is legal before making the next symbolic step. |
| [Law of supply](https://www.youtube.com/watch?v=3xCzhdVtdMI) and [photosynthesis](https://www.youtube.com/watch?v=-rsYk4eCKnA) | Develop one representation progressively. Keep colors tied to the same quantities; speech supplies causes and qualifications. |
| [Current, voltage and resistance](https://www.youtube.com/watch?v=F_vLWkkOETI) | A diagram and compact labels carry relationships; voice explains what is being compared and the limits of an analogy. Video wording still needs scientific review. |
| Seifert and Sutton's *Educational Psychology*: [verbal communication](https://courses.lumenlearning.com/suny-hvcc-educationalpsychology/chapter/effective-verbal-communication/), [assessment for learning](https://courses.lumenlearning.com/suny-hvcc-educationalpsychology/chapter/assessment-for-learning-an-overview-of-the-process/) and [differentiation](https://courses.lumenlearning.com/suny-hvcc-educationalpsychology/chapter/differentiated-instruction-and-response-to-intervention/) | State the actual connection, observe the learner's reasoning, and adjust help from evidence instead of permanent learning-style labels or a subject percentage. This was a selected-chapter review, not every teacher-training textbook. |
| [Rosenshine's principles](https://www.aft.org/ae/spring2012/rosenshine) and the [IES instruction guide](https://ies.ed.gov/ncee/wwc/PracticeGuide/1) | Use manageable steps, worked models, guided practice, and meaningful checks. The one-term, 45-second and nine-second rules are this product's requested limits. |

Khan videos sometimes read an equation aloud, answer their own questions or explain for several minutes. Tutango follows the stricter one-to-one turn-taking specification here. It uses an original synthetic voice, not a clone of a named teacher.

## Main application and personalization

Learning supports arbitrary school topics for Classes 6–12 across the subject picker. The three original checked lessons still map to their existing identities. New topics receive stable identities, so returning to the same topic restores its board and evidence. This is general model coverage, **not a reviewed textbook catalogue for every subject and grade**.

The lesson UI contains Sound, topic, Exit, a movable pen dock and captions. Its colors and font come from the home theme. Annotation tools include pen, eraser, move ink, undo, colors, pan, zoom, fit, reading writing and saved ideas. Exit returns to Learning. Saved notes reopen the exact board.

Spatial context includes stable object IDs, bounds, label regions and a relevant board image. The ring detector now uses the actual stroke bounds, allowing a small circle around Ω. A meaningful mark creates a pinned/review note in the main notebook; marking something is not proof of mastery. Ambiguous handwriting needs confirmation.

The learner brief includes topic grade **and** learner grade, English/Hindi, current pace requests, preferred step size, qualitative evidence and counterevidence. It retrieves fraction history for a decimals/percent/ratio topic, and the small existing prerequisite graph for checked lessons. That graph is not a complete dependency map of all school curricula.

Confirmed student reports can identify going quiet when confused or an analogy that helped. Unconfirmed speech remains an uncertain observation. It can affect the current conversational response without becoming a permanent ability judgment. Hindi requests such as “धीरे बोलो” and “मुझे नहीं पता” now reach the same pace/step handling.

An optional background model review records at most three tentative, cited teaching observations, with alternative explanations, counterevidence and seven-day expiry. It is cancelled when another live turn starts. `OMNIROUTE_REFLECTION_MODEL` can use a separate cheaper model; leaving it blank uses the configured tutor route. These hints never become checked mastery or diagnoses.

Board records and notes round-trip through the existing encrypted vault. Concurrent cloud board versions become reviewable conflicts. Hosted Supabase sign-in and real-account sync were not available for end-to-end testing in this environment; their existing changes were preserved.

## Voice and speed

The implemented free local voice is **Kokoro `af_heart` at 0.90**, or **0.86** for gentle pacing. Hindi uses `hf_alpha` with full Indic phonemizer tables. The high-level English-only phonemizer was the cause of the earlier Hindi failure; changing just the voice name was insufficient.

Change `TUTOR_VOICE` in `apps/web/src/whiteboard/voice-worker.ts` for English. Hindi's voice is in `voice-language.ts`. Normal/gentle pace values are in `packages/core/src/whiteboard/live-context.ts`. These are Tutango settings, not publisher-prescribed speeds. [Kokoro's documentation](https://github.com/hexgrad/kokoro/blob/main/kokoro.js/README.md) supports local sentence streaming and recommends fp32 for WebGPU; the [voice guide](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md) provides voice quality and input-length guidance.

The first sound tap starts listening; normal conversation then needs no pause/resume/interrupt buttons. Browser recognition is preferred where available; local Whisper is the fallback. Browser recognition can use a vendor service, as documented by [MDN](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition). Kokoro synthesis is local after its model download.

Speech is cleaned before synthesis, including fractions, powers and units. Sentence/clause chunks preserve punctuation. The next two accepted beats and smaller question are prefetched. A short cached acknowledgement is used only for an interruption, with a cooldown, rather than filling every pause. Voice activity starts cancellation immediately; utterance-end handling leaves a short silence window. These controls follow the [VAD API](https://docs.vad.ricky0123.com/user-guide/api/).

Ink follows phrases within actual audio playback. Word progress is estimated because Kokoro supplies waveform duration rather than word-level alignment. This is coordinated playback, not measured syllable-perfect synchronization.

The worker stays warm for up to three minutes between lessons, while learner speech caches are cleared and the mic/recognition/playback stop on exit. WebGPU is used when available, with q8 WASM fallback. WASM threading is enabled only when the host already supports isolation; unrelated app headers were not changed. [ONNX's runtime flags](https://onnxruntime.ai/docs/tutorials/web/env-flags-and-session-options.html) explain those constraints.

### Actual latency, rather than a Gemini Live claim

| Diagnostic request | First content token | First valid teaching action |
| --- | ---: | ---: |
| One-word provider control | 11.78 s | — |
| Full tutor, gateway default | 11.43 s | 11.91 s |
| Full tutor, requested low effort | 9.10 s | 9.61 s |
| Full tutor, requested no effort | 11.72 s | 12.28 s |

This was a small sequential sample with uncontrolled gateway load. The compatibility adapter retries unsupported effort parameters without them. Its requested-setting metadata is not proof that OmniRoute honored a Gemini thinking setting. I therefore kept the gateway default. [Google's thinking guide](https://ai.google.dev/gemini-api/docs/thinking) documents model-dependent controls; this gateway's exact mapping remains unverified.

The final six scenario samples began a valid action in **4.48–13.48 seconds**. Earlier samples reached about 32 seconds. A warm board reopen took about 1.6 ms to reacquire the worker, but first uncached PCM generation still took roughly 2.9–5.1 seconds; prefetched later speech could begin in under a millisecond after its speech request. First model preparation/download adds more delay.

The similar tiny-control and full-tutor delay points to a substantial delay before content in the gateway/model path. Client timings do not distinguish provider queue time from model inference. Streaming avoids waiting for the whole answer, but it cannot remove that delay. **Gemini Live speed is not achieved on the current route.**

The next useful speed improvement is a consistently faster route behind the same adapter, measured on the same teaching examples and hardware. Lower thinking can help if the route supports it, but needs repeated measurement. A GPU can reduce local synthesis delay. Stable system-prefix caching is a possible provider optimization, documented by [Google](https://ai.google.dev/gemini-api/docs/caching), but this build keeps the existing no-cache/no-memory headers and `store:false`; it does not enable storage of learner prompts for speed.

## Actual tests, review and corrections

The current main-app check passes **168 tests across 18 files**, type checking and the production build. Dependency audit reports zero known vulnerabilities. API tests cover authorized topic grants, terminal yield, coalesced content after yield, cancellation, caps, repairs, language checks and jargon. Core tests cover evidence selection, uncertain recognition, retractions, note links, encrypted persistence and board merge conflicts. Voice tests cover finite sentence input, worker cancellation, audio limits and delivered-prefix history.

The six real provider scenarios are a simple concept, a numerical problem, a common physics misconception, and correct/wrong/idk replies. All have a terminal yield and pass the current structural checks. Unedited speech and compact actual say/draw JSON are in [teacher-examples.md](../outputs/live-integration/teacher-examples.md); full events and geometry are in [teacher-output.json](../outputs/live-integration/teacher-output.json).

Review did find problems after an earlier run passed some checks. The earlier outputs are kept in the same folder:

- Colored outlines were described as shading. Filled regions are now required for that example.
- Circuit shorthand silently invented labels and an arrow. It now adds only explicitly supplied labels and directions.
- A definition of current smuggled in charge and resistor. Those names count as new terms too; they cannot be assumed from grade or topic.
- A six-word board sentence put the reason in ink. Copula/modal explanatory sentences now fail the compact-board check.
- “This part slows the flow down” could reinforce the used-up-current misconception. A targeted check requires the steady-flow distinction, consistent with [OpenStax's conduction model](https://openstax.org/books/university-physics-volume-2/pages/9-2-model-of-conduction-in-metals).
- Hindi read back its fraction and rephrased the same task after silence. The latest actual Hindi turn avoids readback and asks to count one colored piece instead.
- The numerical response repeated the same sharing reason. Its revised prompt produced a setup, a partial distribution and one next move, without repeating that reason.
- Snapshot data included live stream functions and failed to save. Runtime callbacks are now excluded from saved checkpoints.
- Visual review caught unnecessary scrolling, Fit retaining an old offset, and an oversized canvas on restore. Following now moves only for work outside the view; Fit returns to the origin; initial size growth is bounded by the viewport and native scroll anchoring is disabled. Existing long boards retain their logical ink.

### Browser evidence

| Check | Actual result |
| --- | --- |
| Circle Ω and ask about it | The marked region was selected, saved to the notebook with a board link, and the follow-up explained ohms. Its measured spoken turn was 8.65 s, two spoken events, one new term. |
| Interrupt a real waveform after 1.2 s | Playback stopped at 1.21 s. The next model request contained only “Imagine a bar” and the student's idk, with no undrawn objects. The smaller reply spoke for 7.99 s. |
| Hindi + gentle learner preference | Actual local speech: 14.53 s, three events, zero declared new terms. After silence, one smaller task spoke for 3.08 s. |
| Exit, reopen, resize | Exit returned to the host; saved ink was visibly restored. Zoom/Fit returned to 100% and scroll origin. At 390×844, the main app had no horizontal overflow and retained the essential controls. |

Those runs use the real workspace bridge, provider and local voice, with a synthetic learner and silent virtual input. The timed interruption exercises cancellation after a real played waveform starts; it is not a physical microphone/VAD acoustic test. Real microphone echo cancellation, noisy-room recognition, touch/stylus hardware and perceptual voice naturalness still need device testing. The updated browser regression file was checked through these UI actions; a separate command-line browser suite was not claimed as run.

Remaining style issues are recorded honestly in the examples. The physics phrase “amount would keep piling up” is less natural than a person pointing at the circuit; diagrams can still orient speech rather than adding new reasoning. The dictionary cannot detect every technical term in every subject, and targeted validators cannot prove that arbitrary model output is factually correct or never semantically repeats itself. Human tutoring quality needs repeated lesson review and real learner feedback.

## Main files changed

| Purpose | Files |
| --- | --- |
| Main navigation and lesson | `apps/web/src/App.tsx`, `pages/LiveStudio.tsx`, `pages/Learn.tsx`, `lib/lesson-route.ts` |
| Notebook, preferences and save flushing | `pages/Notebook.tsx`, `pages/Settings.tsx`, `lib/workspace.tsx`, `styles.css` |
| Tutor and workspace connection | `apps/web/src/whiteboard/workspace-bridge.ts`, `whiteboard-bridge.ts` |
| Local speech/recognition | `local-voice.ts`, `voice-worker.ts`, `recognition-worker.ts`, `sentence-input.ts`, `speech-audio.ts`, `voice-language.ts`, `hindi-phonemizer.ts`, `phonemizer-runtime.ts` |
| Portable board and view | `apps/web/public/whiteboard-v17/index.html`, `minimal-experience.css`, `board-viewport.js`, `board-palette.js`, `host-transport.js` |
| Shared teaching rules and saved records | `packages/core/src/whiteboard/`, `packages/core/src/types.ts`, `validation.ts`, `index.ts` |
| Server prompt, stream and analysis | `services/api/src/whiteboard/live.ts`, `whiteboard-short-policy.ts`, `whiteboard-turn-format.ts`, `whiteboard-action.ts`, `whiteboard-pedagogy.ts`; `services/api/src/app.ts`, `index.ts` |
| Runtime assets and verification | `scripts/prepare-live-assets.mjs`, `verify-live-integration.ts`, `benchmark-tutor-latency.ts`, `write-integration-examples.ts`; relevant unit tests and `tests/e2e/study.spec.ts`; package/config files |
| Research and third-party notices | This report, the three archived teaching documents and `docs/third-party/VOICE-ASSETS.md` |

The old `Studio.tsx` remains unreferenced as a migration reference. Existing unrelated auth/cloud work was preserved. No deployment, production permission change, paid Live API or new account was made.

Run `npm run dev` from the main project to start its web and API services using the existing server-side `.env`. API keys remain on the server. `OMNIROUTE_TUTOR_MODEL` selects the teaching model; `OMNIROUTE_REFLECTION_MODEL` optionally selects a separate background model. `npm run check` runs the verified checks. The developer-only `live-check.html` exposes synthetic test controls; those controls are not part of the built learner app.

The requested main integration and turn-handling changes are implemented and checked. That is different from certifying every textbook, every device or a perfectly human voice. The measured gateway delay is the clearest remaining obstacle to Gemini Live-like fluency.


## Kiro implementation addendum — 2026-10-14

New mechanisms are controlled by default-off switches. The saved environment was not changed. See [the current contract](kiro/IMPLEMENTATION-CONTRACT.md) and [the implementation/evidence report](../outputs/kiro-implementation-20261014/IMPLEMENTATION-REPORT.md). This section supersedes conflicting descriptions of optional behavior in the historical handoff above.

Implemented: the shorter runtime policy, conditional no-question yield, encrypted topic plans, visible-working/idk/task counters, adaptive one-shot waits, presentation wiring, English/Hindi script checks and context-scope/category audit mechanisms. The explicit provisional restriction on Latin Hindi speech is enforced at the speech adapter pending owner review. No numerical mastery or score prediction was added.

Local unit/build checks and the eight-test browser regression passed in recorded runs. Encrypted plan reload, backup restore and deletion were exercised. An authored SSE replay with real local Kokoro exercised continue waiting, post-yield discarding, interruption and writing-aware silence; its replies were not model-generated. Real Kokoro Hindi recordings are available, but pronunciation/naturalness requires Hindi-speaker listening review.

The configured OmniRoute model returned upstream errors in all real scenario attempts and controls. New real-provider teaching/persona acceptance, S09/S10 language behavior and useful latency measurements remain unverified. No speed-up, Gemini Live parity, learning gain, textbook coverage or physical microphone/stylus/room-echo claim is made. Dependency audits report seven issues (three high, four moderate).

The owner decisions on compulsory questions, sharing authorization and Latin Hindi terms remain pending. Current automatic host selection is not declared consistent with the build ledger wording.
