# Board and voice teaching revision — 4 October 2026

Superseded runtime guidance: use [the current implementation contract](kiro/IMPLEMENTATION-CONTRACT.md) and [the full Kiro Tutor Bible](kiro/kiro_tutor_bible_full.md). Historical measurements below have not been relabeled as new verification.

Historical research count (reconciled): 18 complete available transcripts reviewed (16 earlier plus 2 added), with selected frames from five clips; ten English transcript files are included in the handoff. This is the inherited review record, not a new review performed during this implementation.

> Historical research and implementation notes from the earlier standalone checkout. Older
> paths and test counts do not describe the main application. Its current integration is recorded
> in [LIVE-TUTOR-INTEGRATION.md](LIVE-TUTOR-INTEGRATION.md).

**Latest policy:** [WHITEBOARD-SHORT-TURNS.md](WHITEBOARD-SHORT-TURNS.md) supersedes this report's long-opening, rhetorical-question and sparse-check-in settings. The cumulative board and semantic voice/ink cues remain; the tutor now yields after one small idea and one concrete learner move.

## Plan before implementation

The requested change is to the teaching performance itself: decide what deserves a mark, what belongs in speech, when the learner sees it, and how the tutor refers back to it. Keep the existing minimal layout, annotation tools, responsive board, learner evidence and home theme.

1. Expand the prior six-lesson review across arithmetic, algebra, geometry, physics, chemistry, biology, economics and narrative explanations. Review complete available transcripts and inspect selected actual board frames. Record which evidence is a transcript, an observed visual, or an implementation inference; do not claim full audiovisual timing from a transcript.
2. Analyze the current real Tutango lesson alongside those examples. Check paragraph density, repeated speech/notes, the relationship between each mark and its spoken explanation, transitions, reference to existing visuals and end-of-sentence pauses.
3. Change the explanation contract and its validation so the board remains a compact visual model and worked record. Preserve full reasoning in voice. Add meaningful cue-based coordination rather than treating speech and pen-point counts as interchangeable.
4. Improve local speech phrasing and continuity without cloning a person, hiding synthesis failures, truncating explanation or introducing a paid Live API. Preserve interruption, delivered-prefix history and all saved marks.
5. Verify compact notes, real worked examples, timing cues, prosody preparation, interruption and persistence with meaningful checks. Generate real lessons and local audio, inspect the learner layout in both themes, and package the checked source and evidence.

Initial code findings: board notes can contain 900 characters per block; the prompt asks for a self-contained study record, encouraging prose duplication. `speech_leads` and `together` currently start the board at the same moment. Narration is split into arbitrary 32-word pieces even though Kokoro already streams sentences. All new marks in a thought share one proportional audio progress counter. These are specific implementation problems to investigate, not a claim that every generated lesson has them.

## Evidence actually reviewed

This historical stage added ten complete transcripts to its six earlier entries. The reconciled total is given above. This is transcript coverage, not a claim to have watched all those videos. Five actual video clips were inspected at selected decoded board frames. Further search excerpts were useful for discovery and are not counted as complete lessons. The earlier six-lesson review and teacher-education sources remain in [WHITEBOARD-TEACHING-DESIGN.md](WHITEBOARD-TEACHING-DESIGN.md).

| Additional complete transcript | What the explanation does |
| --- | --- |
| [Law of supply, 8:24](https://www.khanacademy.org/economics-finance-domain/microeconomics/supply-demand-equilibrium/modal/v/law-of-supply) | Introduces concrete units and a table, then transfers the same cases to a graph. Speech explains the incentives and the distinction between quantity supplied and an entire curve. |
| [Photosynthesis, 13:37](https://www.khanacademy.org/science/biology/v/photosynthesis) | Starts with inputs and outputs, then introduces the net equation and two connected stages. Speech supplies mechanisms and qualifies the misleading “dark reaction” name. |
| [Changes in market equilibrium, 9:04](https://www.khanacademy.org/economics-finance-domain/microeconomics/supply-demand-equilibrium/market-equilibrium-tutorial/v/changes-in-market-equilibrium) | Reuses the old curves and adds a changed curve. Speech reasons through hypothetical shocks and explains when the new price cannot be determined. |
| [Bhaskara’s Pythagorean proof, 9:02](https://en.khanacademy.org/math/geometry-home/geometry-pythagorean-theorem/pythagorean-proofs/v/bhaskara-s-proof-of-pythagorean-theorem-avi) | Keeps the starting square and triangles while building congruence and area relations. Each algebraic step follows an explained geometric reason. |
| [Pythagorean trig identity from the unit circle, 6:11](https://www.khanacademy.org/math/in-in-grade-11-ncert/x79978c5cf3a8f108%3Atrigonometric-functions/x79978c5cf3a8f108%3Atrigonometric-equations/v/pythagorean-trig-identity-from-unit-circle) | Links point coordinates, the circle equation and a right triangle to justify the identity. |
| [The mole and Avogadro’s number, 8:59](https://en.khanacademy.org/science/chemistry/atomic-structure-and-properties/introduction-to-the-atom/v/the-mole-and-avogadro-s-number) | Motivates counting from measurable mass, uses an everyday counting analogy, then explains the units and magnitude of a worked conversion. |
| [Shells, subshells and orbitals, 9:38](https://www.khanacademy.org/science/chemistry/electronic-structure-of-atoms/electron-configurations-jay-sal/v/orbitals) | Corrects the orbit picture with probability regions before introducing the hierarchy of labels. The spoken caveat matters as much as the drawing. |
| [Beginnings of life, 10:26](https://www.khanacademy.org/science/cosmology-and-astronomy/life-earth-universe/history-life-earth-tutorial/v/beginnings-of-life) | Relates timeline events, cell contrasts and environmental consequences. Speech carries uncertainty and the interpretation of large time scales. |
| [Introduction to the atom, about 21:06](https://www.khanacademy.org/science/class-9-chemistry/x46dd29ce84a663ea%3Aatoms-and-molecules/x46dd29ce84a663ea%3Awhat-is-an-atom/v/introduction-to-the-atom) | Moves from a familiar material to particle labels, a limited orbit model, an electron cloud and worked atomic-number/mass cases. |
| [Laws of reflection, 10:10](https://en.khanacademy.org/science/shs-physical-science/x0492729e402f0c6b%3A4th-quarter/x0492729e402f0c6b%3Alight-as-a-wave-and-a-particle/v/laws-of-reflection2) | Builds the incident ray, normal and angles, then uses a rough surface to explain why local reflection and the overall appearance differ. |

The six earlier complete transcripts covered fractions to decimals, mixed numbers to decimals, equal operations on both sides, current/voltage/resistance, comparing decimals and Newton’s first law.

Actual visual observations were made in these clips:

- [Fractions to decimals](https://www.youtube.com/watch?v=Gn2pdkvdbGQ), around 1:00, 2:48 and 5:37: a fraction and long-division work appear progressively; there is no explanatory paragraph poster.
- [Law of supply](https://www.youtube.com/watch?v=3xCzhdVtdMI), around 3:21 and 6:42: a table develops before the graph; colors connect the same cases between representations. Much of the board stays empty.
- [Photosynthesis](https://www.youtube.com/watch?v=-rsYk4eCKnA), around 1:21, 5:26 and 9:31: the same input/output picture gains formal notation and process detail in stages.
- [Current, voltage and resistance](https://www.youtube.com/watch?v=F_vLWkkOETI), around 2:56 and 5:52: compact quantity labels, formulas and pipe drawings carry the visible relationships; speech explains and limits the analogy.
- [Using the Pythagorean trig identity](https://www.youtube.com/watch?v=n0DLSIOYBsQ), around 3:06 and 4:59: algebra retains the two possible signs until the unit-circle location explains which one is valid. **This visual clip is different from the unit-circle proof transcript listed above.**

These observations support design choices about working representations and reference. Selected frames cannot establish every stroke’s timing or measure Sal’s pitch, breathing or prosody. Tutango uses an original tutor voice and does not clone or impersonate him.

The videos are evidence about explanation, not an automatically approved curriculum. For example, the older atom transcript contains an inaccurate statement about the common carbon isotopes; an economics example makes a hypothetical health assumption. Those facts are not imported into Tutango. Full transcripts and screenshots are kept out of the distributable source archive.

## Conclusions applied to Tutango

**Write the object of reasoning; speak the reasoning.** A diagram, equation, changed curve or worked sentence gives the learner something specific to inspect. Voice explains why a mark means what it does, why a step is allowed, and what changes in the example. The old electricity card put several definitions into one paragraph and then told the learner to find a sentence. It never developed a causal model. Rewriting the same paragraph in handwriting could not fix that.

**Keep a concrete case alive.** The tutor should introduce a term when it helps explain a change in that case, rather than deliver several dictionary definitions and append a calculation. A diagram should develop through distinct spoken moments. New arrows or quantities belong in its original frame; the tutor should point back to real earlier work. Color continues to identify the same role.

**Let the board stay sparse without making speech shallow.** Ordinary board prose is normally 3–18 words and is capped at 28. Voice retains full explanations, objections, conditions, examples and consequences. Mathematics, an original worked sentence and a verified supplied literary passage have different needs; there is no fixed speech-to-writing ratio. The saved conversation preserves the reasoning for later review.

**Coordinate by meaning and actual playback.** Each spoken board block has a unique `startAt`/`finishBy` phrase from its own narration. Its ink is held until that portion is heard. `focus` points to an earlier visible object at an actual spoken phrase. `appendTo` adds only new diagram parts in that object’s original coordinate frame. A mistaken overlapping cue can be narrowed using the unchanged words immediately before the next valid start; invalid or invented phrases still require repair. Interrupted audio and partial ink never become a complete worked example.

**Use an attentive teacher’s language.** Natural contractions, varied sentence lengths, specific acknowledgments, plain spoken units and a concrete response to the learner replace slogans, framework announcements and presumed understanding. A rhetorical question is answered within the thought. A real assessment waits for an answer and obeys the existing sparse question budget. A circle means attention; it does not establish confusion or mastery.

**Improve synthesis at its actual boundary.** Kokoro already streams sentences, so arbitrary 32-word cuts were removed. Complete teaching thoughts preserve their references and causal argument. The local voice uses gentle, small pacing changes and ordinary punctuation. Audio processing trims excessive edge silence while preserving internal pauses, quiet consonants and breaths. The [official Kokoro voice guidance](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md) describes better performance for moderate phoneme lengths and warns about very short or excessively long inputs; the [official JavaScript implementation](https://github.com/hexgrad/kokoro/blob/main/kokoro.js/README.md) supplies sentence streaming. The worker checks the untruncated phoneme token count before delivering a streamed chunk, so a silently truncated long sentence is reported as a failure.

An original example of the intended division of work:

| Moment | Board | Spoken explanation |
| --- | --- | --- |
| Concrete amount | One square split into quarters; three shaded | “We’re keeping this same shaded area. The denominator tells us the size of each piece, so these three pieces are quarters of the square.” |
| Refine the pieces | Add subdivisions in the same square; `4 × 25 = 100` | “Each quarter becomes twenty-five smaller pieces. We made more pieces, but we didn’t add any shaded area. Across the whole square, that gives us a hundred equal pieces.” |
| Count and relate | `3 × 25 = 75`; `3/4 = 75/100` | “Only three of the old quarters were shaded. Each of those contributes twenty-five tiny pieces, so seventy-five of our hundred pieces are shaded. The count changed because the pieces got smaller; the amount stayed the same.” |

This is an implementation example, not a quotation from Khan Academy.

## Scientific corrections found in the real lesson

Reviewing a complete delivered lesson exposed a definition that confused current with how fast individual charges move. Current instead counts net charge passing a cross-section per unit time. A second claim about charge being unable to accumulate needed the steady-circuit condition; switching and capacitors require a different account. Those observed mistakes now fail action validation before playback and receive a model repair. The underlying definitions and conduction model were checked against [OpenStax, Electrical Current](https://openstax.org/books/university-physics-volume-2/pages/9-1-electrical-current) and [Model of Conduction in Metals](https://openstax.org/books/university-physics-volume-2/pages/9-2-model-of-conduction-in-metals).

The next real lesson corrected that definition but still used trucks dropping off energy and charges “returning empty.” The analogy needed its limit at the moment it was introduced, not an optional caveat several actions later. The tutor now explains field work in that same thought if it uses a delivery analogy; the observed returning-empty claim is rejected. The original policy distinguishes slow electron drift, field-driven energy transfer and conserved energy becoming heat. This is a targeted correction of observed misconceptions, not universal scientific fact checking or proof that every future analogy is accurate.

A subsequent delivered lesson explained field work correctly but said accumulated charge would instantly stop incoming current. That counterfactual is now rejected too: charge redistribution changes the field and adjusts the currents; a nonzero steady current can remain. The full delivered recordings that exposed the mistakes are retained as review evidence, not relabeled as scientifically perfect results.

The 438-word complete playback then exposed instantaneous field propagation and an electron causing an instantaneous far-end response. The [conduction model](https://openstax.org/books/university-physics-volume-2/pages/9-2-model-of-conduction-in-metals) distinguishes rapid but finite electrical signals from much slower drift. Those literal instantaneous claims now require repair before speech; steady established fields and correctly qualified finite propagation remain valid. Conventional current arrows and electron motion must also be distinguished. Targeted guards prevent the specific observed failures; they are not a substitute for a reviewed scientific corpus.

## Current interaction fixes

Exit now stops the local conversation, preserves a recovery draft and returns to Learn. A save failure no longer opens Saved ideas or traps the learner. Drafts can survive closing/reopening the tab on the same device; stale drafts keep their own branch without overwriting another tab’s saved board. Offline restoration uses the local draft when one exists. If both local stores are full and the server cannot save, Exit attempts a downloadable board backup.

Recovery drafts also carry the actual subject and topic. A reused frame identifier cannot restore a different lesson’s work. If the server finishes this tab’s save after Exit’s bounded wait, reopening accepts the newer revision when the server and draft contain identical state. A genuinely different saved branch still cannot be overwritten.

Opening the annotation dock after Hand restores Pen; choosing Pen closes the tools so the board is accessible. Editing a recovery branch no longer disables ink or voice. Writing interrupts the explanation without turning off the microphone session. Measured glyph regions allow a circle around `Ω` to select that symbol while retaining the surrounding equation and its object ID. Board regions move with their ink.

Opening a lesson directly also initializes the stored home theme before the frame requests its tokens. Previously, a reload could show a light board even though Home was dark, because the theme button was absent from the full-screen lesson.

Voice questions such as “what is this?” attach the current selection and, when student ink is involved, the real board image to the streamed teacher request. This fixes a missing multimodal image in the old stream path. The teacher is instructed to answer the marked question first and then return to the next useful step of the ongoing lesson. Ambiguous handwriting still needs confirmation.

## Verification boundary

Automated and real-provider results are recorded in [WHITEBOARD-COMPLETION-CHECK.md](WHITEBOARD-COMPLETION-CHECK.md). Exact word timing is still estimated from ordered audio progress; Kokoro does not supply forced alignment. This is stronger semantic coordination, not a claim of sample-exact alignment. Voice naturalness, educational effectiveness and physical microphone/echo behavior require listening and evaluation on student devices. Slow provider or local inference still limits conversational fluency; the implementation is not claimed to equal Gemini Live latency.
