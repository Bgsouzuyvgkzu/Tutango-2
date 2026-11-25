**Tutor explanation investigation and fixes — 22 October 2026**

The tutor was being allowed to deliver compressed conclusions where the learner needed a concrete explanation. Adding friendly adjectives to its persona would not fix that. Changes now address the teaching instructions, the final wording on the board, known factual regressions, and avoidable repair calls. They were applied to both the full `hey-chat-i-want-to-build` application and this Tutango workspace.

The screenshots match saved U13 probability and U14 chemistry model actions in this workspace's recorded replay. They are evidence of those saved explanations, not a fresh run of the full application. The original actions remain unchanged and are preserved in a regression fixture.

**Where the experience broke down**

| Finding | Why it matters | Change |
| --- | --- | --- |
| Warmth was described mostly as tone; the model could still substitute labels for reasoning. | “Independence means” and “the condition vanishes” assume the connection the learner is asking for. | Require the learner's specific sticking point, a concrete mechanism or logical link, then useful terminology. Include short examples of that style. |
| Compact board marks could be technically suggestive but unreadable without the missing context. | Conditional notation and “past flips carry no weight” leave a beginner decoding the explanation. | Require notes with a clear subject and relationship; explain unfamiliar notation first and omit unnecessary notation. Check text inside diagrams too. |
| Existing vocabulary/format checks did not establish that arbitrary language was understandable. | A reply could pass with empty vocabulary tags while remaining opaque. | Strengthen the existing workspace reviewer to treat missing meaning as a learning error. Add narrow local checks for the observed failures; do not claim they understand arbitrary prose. |
| The long live renderer contract overshadowed the teaching guidance. | Correct formatting received more specific instructions than useful explanation. | Move the shared teaching policy to the end of the main application's compact live system prompt. Put a small, app-owned reminder for the observed failure family beside the current request. |
| The saved chemistry response conflated conserved atoms with unchanged molecules and described escaping matter as a moving boundary. | Friendly wording can conceal incorrect science. | Reject those claims. Explain that gas has mass, include trapped gas in the weighed total, and distinguish changing contents from changing the chosen boundary. |
| Fresh testing found fairness being used without stating independence, reactions inferred from bubbles, and invented merchant contacts. | A fluent answer can silently add assumptions or evidence. | Add generation reminders and regression checks for those specific mistakes. Preserve formal answers, exact supplied excerpts, explicitly scoped reasoning, and unrelated subjects. |
| One otherwise useful probability response needed a model repair solely because one narrated thought contained multiple text blocks. | A cosmetic container shape added a network round trip. | Locally pack compatible plain text into one multiline block, preserving every word, order and narration. Separate sources, headings, anchors, geometry, duplicate marks and independent timing still use the existing validation path. |

**What changed in the application**

The full application's shared explanation policy is now version 3.3.0. Ordinary written responses and the live tutor use the same teaching voice. Its main files are `src/shared/kiro-explanation-policy.ts`, `src/shared/tutor-explanation.ts`, `server/services/whiteboard-live-prompt.ts`, `server/services/whiteboard-pedagogy.ts`, `server/services/whiteboard-narration.ts`, and `server/whiteboard-v17.js`.

This workspace has the mirrored shared explanation contract, revised coherent policy and existing review policy under `services/api/src/whiteboard`. Its final validator checks the reviewed result before exposure, including a regression where a model reviewer incorrectly approves a bad note. The main app retains its per-action streaming validation and bounded repair path. No new model, separate planning call, new semantic-review call, output allowance, or faster speech rate was introduced.

The live generation reminders are small checks for known failure families, not a new curriculum, learner diagnosis or a universal subject expert. Broader teaching guidance applies across subjects. Hindi speech and existing selected-language rules remain in place. Matching a phrase cannot establish arbitrary factual correctness or comprehension.

**Examples of the intended result**

The following are actual fresh excerpts from the post-reminder focused live run, before the final local text-packing fix. They are not promises about every future answer:

Probability: “When a coin is fair and each toss is completely unaffected by earlier tosses, the next flip still gives tails exactly a one-half chance.” Its note says: “Fair coin, independent tosses: Next toss: tails has a 1/2 chance.” The earlier opening in this run still uses generic reassurance; naturalness can improve further.

Chemistry: “Gas particles are made of matter and still have mass. Because your bottle remains tightly sealed, every gas particle stays inside.” The board retains “Sealed bottle: Gas has mass and cannot escape” and the before/after comparison.

Source analysis: “No, it does not prove that everyone was rich. A single visitor's broad impression cannot establish the condition of every individual resident.” The unsupported claim about the merchant's contacts was absent in that focused sample.

These are improvements in the recorded wording and assumptions. They are not evidence of learning gain, retention, transfer, or parity with a named human tutor.

**Latency and service findings**

The full application's configured proxy was installed but stopped. It was restarted on its saved loopback configuration. Provider/model settings, authentication files and credit policies were not changed. The separate gateway used by this workspace returned HTTP 429 before and after the initial changes; those failed attempts produced no teaching and must not receive quality scores.

No additional network call is required for valid teaching. Application-route tests verify a valid explanation uses one provider call. The workspace keeps its existing draft-plus-review calls. Invalid content can still require bounded repairs; smaller prompts do not guarantee faster real responses.

The effective prompts are smaller than the recorded baseline, including the bounded current-request reminder. Counts are characters, not provider tokens; see the [before](../outputs/tutor-natural-20261022/prompt-before.json) and [after](../outputs/tutor-natural-20261022/prompt-after.json) records.

Six live cases after the teaching-policy revision covered the original two topics, repeated confusion, opening the bottle, source analysis and Hindi. Their first delivered actions took roughly 4.2–5.1 seconds, but that run still exposed assumption/source errors. The stronger checks then prevented those specific errors from being delivered. One source example took 28.9 seconds after two repairs; this is a real failed responsiveness sample, not an acceptable result to average away.

Moving the small checks beside the request produced a subsequent probability/chemistry/history sample with first actions at approximately 5.2, 4.3 and 3.8 seconds. Chemistry and history used one call each. Probability used an existing repair for the narration container issue, which motivated the local text-packing fix. These timings measure HTTP delivery of the first validated action, not first audible speech. Some development runs overlapped checks/builds; there is no controlled before/after latency benchmark.

The requested 2–2.5-second experience is not established. Neither is a universal guarantee of no latency regression: network conditions, provider reasoning and rejected model drafts still matter. The final local narration fix is separately checked before delivery.

After that local fix, a final sequential probability/chemistry/history run used **one teaching call each, zero model repairs, and normal terminal yields**. The first actions arrived at **5.18, 6.38 and 3.63 seconds**; complete action streams arrived at 6.56, 7.59 and 6.52 seconds. [Final live actions and measurements](../outputs/tutor-natural-20261022/live-final.json) preserve the actual responses. The earlier source repair outlier remains in the [guarded-run evidence](../outputs/tutor-natural-20261022/live-guarded.json).

The final chemistry answer still opens by saying bubbles “look like they vanish,” which the learner did not report. The final probability answer says balance happens over many future flips without explaining that random runs do not guarantee exact catch-up. Those are remaining teaching-quality weaknesses, not reasons to call the samples equivalent to a human tutor. The exact screenshot slogans, identity/boundary mistakes, unstated probability assumption and invented merchant contacts did not appear in this final three-case sample.

**Verification and practical limits**

Full test suites, focused regressions, type checks, production builds and browser checks are recorded with the final evidence. The browser suite uses controlled teaching responses; real-provider checks are separately labeled. Tests cover exact saved failures, readable replacements, diagram labels, incorrect reviewer approval, a valid response's call count, source excerpts, formal notation, other subjects, Hindi, and preservation of narration/text during local packing.

| Final check | Result |
| --- | --- |
| Full application test suite | 1,324 passed across 172 files |
| Workspace unit/API suite | 297 passed across 25 files |
| Final focused application regressions | 42 passed across four files |
| Focused workspace pipeline regressions | 43 passed across three files |
| Workspace browser suite | 17 passed |
| Production builds | Both passed; main application `verify` also passed |
| Type checks | Passed |
| Mirrored explanation helper | File hashes identical |

The existing workspace path scan still flags three lines in the unrelated cloud-migration document. Its production build and type checks pass independently. The full application retains its existing bundle-size warning.

The voice path remains text generation followed by the application's existing speech synthesis. This pass changes what the tutor explains; it does not establish ChatGPT Voice/Gemini Live audio quality. No physical microphone or comparative listening study was performed. Human tutor quality across arbitrary topics cannot honestly be certified permanently by prompt edits or these tests. The remaining acceptance work is broader live trajectories, listening review and controlled latency measurement on the final build.
