# Tutango: teaching with a continuous personal whiteboard

Superseded runtime guidance: use [the current implementation contract](kiro/IMPLEMENTATION-CONTRACT.md) and [the full Kiro Tutor Bible](kiro/kiro_tutor_bible_full.md). Historical measurements below have not been relabeled as new verification.

Historical research count (reconciled): 18 complete available transcripts reviewed (16 earlier plus 2 added), with selected frames from five clips; ten English transcript files are included in the handoff. This is the inherited review record, not a new review performed during this implementation.

> Historical research from the earlier standalone checkout. Implementation paths, budgets and test
> counts below describe that earlier project. For this main application's current behavior and
> verification, use [LIVE-TUTOR-INTEGRATION.md](LIVE-TUTOR-INTEGRATION.md).

**Latest policy:** [WHITEBOARD-SHORT-TURNS.md](WHITEBOARD-SHORT-TURNS.md) supersedes the 400–800-word opening and sparse-question settings described below. This older document preserves the research and earlier implementation history.

Implemented in the supplied Tutango workspace, October 2026. This document connects the research to concrete tutor behavior and identifies what the implementation can and cannot establish.

The earlier 16-transcript / five-clip review, timing cues, progressive diagrams and annotation changes are documented in [KHAN-BOARD-VOICE-REBUILD.md](KHAN-BOARD-VOICE-REBUILD.md). Current main-app verification is in [LIVE-TUTOR-INTEGRATION.md](LIVE-TUTOR-INTEGRATION.md).

## Why the old explanation felt wrong

The Electricity screenshot is a compressed reference paragraph: current, voltage, resistance, Ohm’s law and power are introduced together, without a situation, diagram, worked calculation, units or explanation of why those quantities differ. The instruction to use the sentence mentioning current does not help a learner reason about current. That exact wording exists in the old adaptive lesson fallback. Changing the paragraph’s font or animating its letters would preserve the same teaching problem.

Several independent settings encouraged this result:

| Previous constraint | Consequence | Change |
| --- | --- | --- |
| Adaptive generation budget around 2.2 seconds and 760 output tokens | A complete explanation often lost to a canned fallback | The whiteboard gets a separate generation path and a 90-second default budget |
| Interactive AI deadline around 2.9 seconds, with a 2.95-second ceiling | Removing one local delay did not remove the shared ceiling | Interactive and deep deadlines were revised separately |
| General AI default around 192 output tokens | Too little room for reasoning, diagrams and narration | Increased response budgets; whiteboard generation allows up to 10,000 output tokens |
| Product policy limited explanations to about 150 words | A longer model response could still be shortened downstream | Expanded task limits and a dedicated teaching policy |
| One slide per subtopic | A subtopic became a box to fill, rather than a teaching sequence | One cumulative board, with multiple teaching actions and optional continuation |
| Topic percentages passed as personalization | The tutor could imply understanding without observing the relevant reasoning | Evidence-linked narrative observations with assistance, uncertainty and counterevidence |

The fix is a different teaching contract and state model, in addition to a different screen. A first explanation generally plans 400–800 spoken words in 12–24 actions; a narrow clarification can be much shorter. These are implementation targets, not universal educational rules. The minimum quality check rejects an initial response below 220 words/eight actions or without an example, but it does not pad a focused answer. Provider errors surface as errors rather than invented teaching. A model can still make a factual mistake despite passing these structural checks.

## Teacher education and learning research translated into behavior

I reviewed selected chapters of Seifert and Sutton’s *Educational Psychology*, research summaries and practice guides. This is a representative review, not a claim to have read every teacher-training textbook.

| Source and relevant idea | Tutango behavior implemented |
| --- | --- |
| [Educational Psychology: effective verbal communication](https://courses.lumenlearning.com/suny-hvcc-educationalpsychology/chapter/effective-verbal-communication/): organize explanations and elaborate meaningful links | The tutor must state the bridge itself. “The fraction bar means division, so 3/4 asks how much each of four equal shares receives” supplies a connection; “draw connections” does not. |
| [Differentiated instruction and response to intervention](https://courses.lumenlearning.com/suny-hvcc-educationalpsychology/chapter/differentiated-instruction-and-response-to-intervention/): adjust instruction and support | Vary the example, representation, pace and amount of assistance from observed needs. Do not assign a permanent “visual learner” identity. |
| [Assessment for learning](https://courses.lumenlearning.com/suny-hvcc-educationalpsychology/chapter/assessment-for-learning-an-overview-of-the-process/): gather evidence and use it to alter teaching | Record meaningful utterances, attempts and confirmed annotations during ordinary conversation. Keep the task and assistance alongside the evidence. |
| [Providing feedback](https://courses.lumenlearning.com/suny-hvcc-educationalpsychology/chapter/providing-feedback/): feedback should help improve the work | Refer to the learner’s particular step or statement, explain the consequence, and supply a useful next action. Avoid generic approval or unsupported claims of mastery. |
| [Motivation as self-determination](https://courses.lumenlearning.com/suny-hvcc-educationalpsychology/chapter/motivation-as-self-determination/): autonomy, competence and connection | Learners can interrupt, choose another explanation, request practice, save an idea and correct the tutor’s memory. The welcome and controls reduce pressure without pretending to know the learner’s feelings. |
| [Rosenshine: Principles of Instruction](https://www.aft.org/ae/spring2012/rosenshine): manageable steps, modeling, guided practice and checks | Separate one teaching thought from the next. Show necessary worked steps, explain the reasoning aloud, then give room to try. An assessment action is a real response barrier. |
| [IES: Organizing Instruction and Study](https://ies.ed.gov/ncee/wwc/PracticeGuide/1): combine graphics and words; connect concrete and abstract representations; alternate examples and practice | Diagrams carry quantities and relationships while voice supplies reasoning. Practice and saved review ideas remain available. The guide distinguishes evidence levels; not every recommendation has equally strong support. |
| [IES: Assisting Students Struggling with Mathematics](https://ies.ed.gov/ncee/wwc/practiceguide/26): systematic instruction, mathematical language and representations | Use explicit units, meaningful labels and complete mathematical transformations. A number line, partitioned whole or place-value explanation should serve the specific idea. This elementary intervention guide is not evidence that every method transfers unchanged to every age. |
| [How People Learn II, summary](https://www.nationalacademies.org/read/24783/chapter/2): prior knowledge, context and motivation affect learning; prior knowledge can also mislead | Retrieve specific prior evidence, preserve uncertainty and confront the actual misconception. A subject percentage is insufficient to decide which prerequisite explanation to skip. |

Rosenshine and the IES guide support checking understanding and retrieval practice; they do **not** establish that questions should disappear. The app’s restrained frequency is a product decision responding to the requested conversational experience. Initially Kiro explains without a diagnostic question. Practice requested by the learner permits one task. Otherwise the budget permits at most one question after two explanation turns and a sufficient gap since the previous question. A rhetorical question is answered within the same thought. “Let me try” stops before the solution appears.

## What the Khan Academy review actually covered

The historical table below describes the six-lesson stage, approximately 42 minutes, plus an indexed reflection transcript. The reconciled inherited total is stated above. I did not verify continuous video playback or measure the actual alignment of Sal’s hand strokes against audio frames. The timing observations below refer to the transcripts, and the implementation choices are my interpretation of those examples. No full transcripts or video media are distributed in the app.

| Reviewed lesson | Specific teaching move | Implementation consequence |
| --- | --- | --- |
| [Converting fractions to decimals, 9:22](https://www.youtube.com/watch?v=Gn2pdkvdbGQ) | Around 0:12, 1/2 becomes division; around 1:12, 1/3 introduces repetition; later examples reverse the conversion and compare equivalent decimal forms | Explain the invariant quantity before the procedure. Use a worked example, a contrasting case and a reverse check. Keep unresolved goals available for later turns. |
| [Mixed numbers and improper fractions, 9:14](https://www.youtube.com/watch?v=1xuf6ZKF1_I) | The symbolic procedure is connected to pieces of equal size; around 3:41, 2¼ is pictured as nine quarters | Show what the units of the numerator count. Preserve the denominator’s piece size while regrouping. Do not treat a diagram as decoration after an unexplained rule. |
| [Why do the same thing to both sides?, 2:31](https://www.youtube.com/watch?v=5FBDqY41GjU) | Balanced scales make the invariant visible; removing weight from one side changes the situation | Explain the legal transformation through a contrast. Show the representation before speech refers to it; allow a real prediction pause when practice is requested. |
| [Electricity and Ohm’s law, 9:47](https://www.youtube.com/watch?v=F_vLWkkOETI) | Quantities and units are related to a circuit; a numerical case uses 16 V and 8 Ω; conventional current is distinguished from electron motion | Define the measured quantity, label components and units, show substitution and the result’s meaning. State the limits of an analogy and the conditions of the law. |
| [Comparing decimals, example 3, 1:29](https://www.youtube.com/watch?v=HCC96awA-FM) | Place values are aligned and the first different digit settles the comparison | Match response length to the actual problem. A focused clarification should identify the decisive feature without restarting the chapter. |
| [More on Newton’s first law, 9:29](https://www.youtube.com/watch?v=CQYELiTtUs8) | An apparently contradictory everyday observation is unpacked: motion stopping involves friction/drag; opposing forces can balance | Address the plausible intuition directly, change the relevant condition, and distinguish net force from individual forces. Do not merely restate the law. |
| [Laws of reflection, indexed transcript](https://en.khanacademy.org/science/shs-physical-science/x0492729e402f0c6b%3A4th-quarter/x0492729e402f0c6b%3Alight-as-a-wave-and-a-particle/v/laws-of-reflection2) | The incident/reflected rays and normal carry the geometry; smooth and rough surfaces explain different visual outcomes | Label the normal, indicate angle references, and compare two physical cases with a diagram that actually changes. |

The useful pattern is not a particular voice, catchphrase or handwriting font. It is a sequence: establish a question worth explaining, externalize the representation, reason through a transformation, show what changes and what remains true, then invite a meaningful response. The tutor should not copy Sal’s voice or claim Khan Academy affiliation.

## The teaching unit: one thought, one coordinated action

A response contains `say`, `say_write`, `say_draw`, `write`, `draw` or `ask` actions. Each carries speech, optional board blocks, emphasis and coordination. `focus` points to a real earlier visible block at a spoken phrase. `appendTo` adds new diagram parts in a real earlier diagram’s original frame. References must identify work that exists.

For a deliberately uncued `board_leads` setup, marks become visible before speech refers to them. New spoken board blocks normally use `together` with unique `startAt`/`finishBy` phrases. Actual audio progress gates each mark separately, and the next thought waits for both speech and writing. Legacy `speech_leads` waits before starting ink. Voice explains why the marks matter. Muted narration gives reading time; the saved transcript retains full reasoning.

Diagrams use a bounded vector language: lines, arrows, rectangles, circles, ellipses, polygons, paths, arcs and labels. Coordinates are normalized within the block; the actual footprint, including wrapped labels, reserves space on the board. Circles remain round on a wide block. Circuit components need gaps in wires, meaningful polarity and a consistent direction of conventional current. Validation detects malformed commands, not all scientific errors.

Board text uses readable mathematical notation. Common model TeX is recovered as fractions written with `/`, ordinary operators, radicals, superscripts, subscripts and repeating-digit marks. This is not a complete TeX typesetter. New prompts request notation the handwritten renderer supports; complex expressions should be split into readable steps.

Interruption freezes only the ink already visible and stops narration, requests and queued playback. Future marks are not revealed. A spoken request to continue keeps the cumulative board and uses only what was actually heard. The board grows instead of silently dropping work at the old fixed height. It has a 16,000-pixel working-height ceiling and bounded saved state; export and a fresh board are available when it is full. Continuation is not proof of understanding, and covered goals are not mastered goals.

## A learner model that changes teaching

An observation needs to answer: **what happened, on which task, with how much help, when, and what alternative explanation remains?** A durable record contains the learner’s words, topic, signal type, assistance, confirmation, source IDs and time. An insight contains a specific concept, dimension, modest observation, teaching implication, literal supporting quotes and optional counterevidence. Its status is tentative, contested or dismissed; it is not a confidence percentage.

| Dimension stored | Useful example of evidence | Teaching adjustment |
| --- | --- | --- |
| Meaning | “I thought 3/4 means three pieces of any size.” | Explain the same whole and equal partitions before a conversion rule |
| Procedure | A confirmed attempt divides the denominator by the numerator | Relate the fraction to equal sharing and name the operation order |
| Representation | The learner describes quarters in a picture but asks how that becomes 0.75 | Keep the picture visible and subdivide each quarter into hundredths |
| Prerequisite | A learner asks why 30 tenths become 3 wholes | Briefly model regrouping in the current calculation |
| Transfer | An unfamiliar example changes the learner’s previously stated rule | Preserve both cases; contrast them before suggesting a generalization |
| Language | “By current do you mean electricity gets used up?” | Distinguish charge flow from energy transfer in plain language |
| Preference | “Please show one step at a time.” | Slow the action sequence for this task; do not label a permanent learning style |

For the fractions-to-decimals example, “fractions 50%, decimals 30%” cannot identify whether the difficulty concerns equal parts, division, regrouping, place value or recurring remainders. A useful memory might instead say that the learner described quarters correctly after a worked example, but has not yet solved a conversion independently. The next explanation can retain that representation and make the place-value bridge explicit. A later independent attempt can supply new or conflicting evidence; it should not rewrite the earlier assisted attempt as independent success.

The speaking tutor and background observer are separate. The observer can take several seconds and never blocks the explanation. The default is the available `gemini-3.1-flash-lite`; an independently configured OpenAI-compatible provider can replace it. The server checks every proposed quote against an actual observation. Unsupported trait labels, mastery assertions and invented references are rejected. Even an exact quote does not prove the observer’s interpretation is correct: the learner can inspect and dismiss it in Notebook.

Boards are scoped by account, tenant, grade and topic. Memory is scoped by account, tenant and canonical subject, with dated evidence across that subject’s topics and grade metadata. It keeps bounded recent observations and insights, along with small evidence snapshots. It does not yet provide a fully semantic prerequisite graph spanning every subject or an experimentally calibrated mastery estimate. Older numeric progress features elsewhere in Tutango remain; the new whiteboard does not use a circle, replay, silence or “got it” to increment mastery.

## Student ink and saved ideas

A precise circle/box enclosing a single complete tutor object can save that object as important. An ambiguous mark or recognized handwriting opens a confirmation card: confirm or correct what Kiro read by voice, then save, review or ask about it. A mark signals attention; it does not automatically mean confusion or correctness. Unrecognized ink remains unverified writing, not fabricated text.

Saved board notes reuse Tutango’s annotation store, so they appear in Notebook and the existing Library. Their stable source links point back to the appropriate whiteboard topic. Repeated requests do not create duplicate notes; review category changes update the existing record. The full board, lesson checkpoint, conversation and pending learner observations are saved together. Competing revisions produce an explicit conflict; an unsaved local copy remains exportable instead of silently overwriting newer work.

## Voice and rapport

The October 3 iteration replaces the former paid speech architecture with local Kokoro, continuous browser recognition/local Whisper and Silero VAD. OmniRoute streams validated teaching actions through the authenticated server. Local audio starts board animation, and a board-leading barrier prevents reference to a visual before it is drawn. Long narration is divided into smaller audio jobs without removing its reasoning.

The sound control performs the first browser activation and microphone request; conversation then remains open. Speech activity stops playback and the model stream. Captions and the saved spoken prefix use audio-duration estimates. Local synthesis, VAD, recognition and a full interrupted exchange were tested with synthetic input. Human microphone use, room echo rejection and genuinely low conversational latency still require hands-on testing. Measured delays are documented in WHITEBOARD-REBUILD.md; this is not a claim of Gemini Live parity.

The lesson UI follows the supplied wireframe: topic, mute, exit, full board, captions and one movable pen control. Tools stay hidden until opened, and the home page's theme is shared. Questions are invitations and real response barriers. Persistence and correction support trust more directly than exaggerated praise. The original home and sign-in flows remain intact. No emotional state, disability or sensitive personal trait is inferred from voice or interaction timing.

## Original example of the intended behavior

For a learner asking about current, voltage and resistance, the tutor can begin with a cell, two wires and a lamp. Draw a closed loop with a labeled source, a clear gap for each component and arrows for conventional current. Explain that current measures how much charge passes a point each second; the charge keeps circulating in a steady circuit. The lamp receives energy rather than using up the current.

Next label the source with volts and relate voltage to energy per unit charge. Show that a larger potential difference transfers more energy for each coulomb. Introduce resistance as the relationship between voltage and current for a component, rather than a vague obstacle. For an ohmic resistor under fixed physical conditions, write `V = IR`, then `I = V/R`. Use `12 V ÷ 6 Ω = 2 A`; interpret two amperes as two coulombs passing a point per second.

For contrast, keep the source at 12 V and use a 12 Ω resistor: `I = 1 A`. State the connection explicitly: at the same voltage, doubling this resistance halves the current. Explain the condition that makes that comparison valid. Keep energy transfer and charge flow distinct, and bound any water analogy. If the learner requests practice, ask one useful prediction and stop. If they ask why the lamp does not consume charge, follow that question and draw the relevant charge/energy distinction. Do not demand a prerequisite questionnaire or claim understanding merely because the example was presented.

## Practical limits and next evidence to gather

The rebuild addresses the original generation bottlenecks, substitutes a continuous teaching sequence for the slide route, and connects voice, ink, notes and learner memory. Structural validation, unit tests and real provider calls do not prove educational effectiveness or eliminate hallucinations. Further evaluation should involve students explaining their reasoning before and after a lesson, checking new transfer tasks, inspecting assistance effects and reviewing delayed recall. A comparison with a human tutor or Khan lesson needs a defined task and measured outcomes, not a claim of equivalence based on appearance.

Production PostgreSQL concurrency/load, broad handwriting accuracy, long human Live sessions, every curriculum topic and semantic correctness of arbitrary diagrams are not fully validated by this local run. Those are concrete evaluation needs. They should be recorded honestly rather than replaced with fabricated proficiency scores.
