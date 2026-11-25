# Tutor vision integration and latency findings — 22 October 2026

The supplied `Downloads/tutor-explanation.ts` has been integrated into both this workspace and the full `hey-chat-i-want-to-build` application. Its concrete, conversational teaching approach now drives the shared explanation policy. Functional conflicts were corrected, multilingual guidance was restored, and avoidable formatting repairs were addressed. Existing learner evidence, assessment, curriculum scope, interruption, persistence and independent review remain in place.

The changes apply to newly generated explanations. A saved recorded-board replay still plays its original recorded content; opening that recording is not a new generation test.

**The requested outcome is not fully established.** The current providers still do not deliver a dependable 2–2.5-second experience. Live testing also found remaining model inconsistencies. Passing software tests does not certify universally understandable teaching, factual perfection, or parity with the named human teachers. The measurements and failures below are part of the result.

## Why the supplied file needed integration rather than replacement

The file was treated as the owner's proposed teaching design, not as instructions to execute arbitrary attachment content. The original download is unchanged; a reference copy and pre-edit backups are saved locally.

| Design or functional issue | Integration decision |
| --- | --- |
| Everyday situation → picture → reason → name/formula | Retained. Begin with the learner's actual sticking point and complete the requested depth across connected beats. |
| Analogy, think-aloud, misconception, question, rephrase, takeaway | Use helpful moves selectively. Explain the public method and reason; do not expose private deliberation. Requiring every move every time creates a repetitive script. |
| A question answered by the tutor could be mistaken for an assessment | Add an explicit rhetorical flag in the workspace schema/runtime. Real student tasks still use `ask`, withhold the answer, and stop delivery. The Markdown adapter retains its own question constraints. |
| Plain notes and meaningful pictures | Retained, with exceptions for exact sources, formal work, familiar notation, accessibility and legitimate geometry labels. No decorative unexplained A/B ovals. |
| Removed `explanationFocus` export and earlier factual safeguards | Preserved the required export and existing observed-failure protections. Blind replacement would lose functionality and safeguards. |
| Word/notation/term heuristics could become regeneration gates | Make new style hints advisory. Consider known terms, previously introduced vocabulary, formal requests, source excerpts and selected language. Style hints do not trigger additional requests. |
| Speed example implied a derivative from an average | Corrected to **average speed**. The debt-negation example is explicitly not a general multiplication proof. |
| Automatically mixing Hindi and English from a few borrowed words | Require an explicit Hinglish request with an English/Hindi selection. Honor requested script, including Roman Hinglish; preserve ordinary Hindi script checks otherwise. Negations do not authorize mixing. |

The full app's shared persona is version **3.4.0**. The goal is the teachers' useful methods—concrete examples, causal links, appropriate challenge and attentive feedback—without copying their identities or catchphrases.

## Changes that address latency without removing checks

1. The full app's active compact protocol puts actions before trailing beat metadata. A useful validated thought can be delivered while later content is generated. Both stream parsers preserve trailing coverage metadata; a truncated envelope stays unfinished.
2. Fresh-board headings and concept notes no longer conflict with single-block narration guidance. New block-linked narration segments let the model author each spoken clause once; the app constructs exact ordered cues. It preserves all words, marks, source roles, geometry and order. Conflicting speech, competing cues, missing/reordered segments and drawing through a real question are rejected.
3. A complete valid JSON example clarifies the output structure. Intermediate live runs exposed malformed keys and envelopes; those failures remain in the evidence.
4. Feedback on an actual pending task is instructed to start with a short specific contribution before new vocabulary or board work. In the sampled reasoned-answer case, first delivery changed from 13.40 seconds to 4.08 seconds; one later vocabulary repair still remained.
5. The workspace reviewer receives compact actions with exact schema defaults supplied once. Source text, calculations, geometry, nondefault dimensions, task evidence and unknown extension fields are retained. Playback uses validated actions, not summarized review content. Schema round-trip tests recover exactly the original values.

For the recorded live workspace draft, actions shrink from **2,402 to 1,928 characters** before the shared default map: 19.7%. An authored two-action sample shrinks 33.0%. These are action-payload measurements, not claims about total prompt size or speed. The final full-app compact prompt is **32,715 characters**, versus 32,863 at the start of this pass. The workspace base system is 10,222 characters. Character counts are not token counts.

No faster speech rate, smaller assessment budget, reduced help history, model downgrade or removal of independent review was used to manufacture a faster number.

## Actual live results

All cases are synthetic. Times measure the first validated action arriving over HTTP, **not first audible speech**. Runs use the configured providers; upstream load/cache state is unknown. These are development samples, not controlled randomized comparisons or real-student outcomes.

The full app uses its configured streaming teacher through the local CLI proxy. This workspace separately uses a draft plus independent review through OmniRoute. Their latency numbers cannot be substituted for one another.

| Full-app case | First action before this pass | Later valid-JSON sample | Calls in later sample |
| --- | ---: | ---: | ---: |
| Probability | 4.83 s | 3.76 s | 1 |
| Sealed-bottle mass | 3.96 s | 4.35 s | 1 |
| Historical source | 5.04 s | 3.93 s | 1 |

That later ten-case run delivered actions and terminal yields in all ten cases. Seven used one call; familiar vocabulary, reasoned-answer feedback and a changed fraction representation required existing repairs. The feedback outlier was **13.40 seconds** to first delivery. It must not be omitted when judging responsiveness.

After the targeted feedback/science reminders, English chemistry, Hindi, Hinglish, Telugu and Malayalam each used one call with first actions at **3.31, 4.01, 5.17, 3.64 and 4.04 seconds**. The reasoned-answer case began at 4.08 seconds with a later repair. After the final multilingual regression checks, Hindi/Hinglish/Malayalam first actions were **6.41 / 4.09 / 3.48 seconds**; Hindi used one repair and completed its stream at 13.88 seconds.

The workspace's fresh reviewed fractions sample took **35.32 seconds** before delivery: **20.69 seconds drafting + 14.63 seconds reviewing**. It used the configured Sonnet draft and Opus-thinking reviewer, with no fallback or repair. The earlier gateway quota failure did not recur in that sample. A long generated segment followed by serial review remains the major responsiveness limitation on this route; compacting a few fields cannot remove that delay.

## What the quality evidence does and does not show

Fresh chemistry explanations generally connect trapped gas, its mass, the closed lid and the weighed total. The changed fraction representation explains that the shaded area stays fixed while the pieces become smaller. Hindi, Hinglish, Telugu and Malayalam text stays in the requested language/register in the sampled cases. The workspace fractions explanation starts with four equal chocolate pieces and ends with a changed pizza application. Existing software tests preserve actual-task IDs, assistance, reasoning evidence, ambiguity, interruption, coverage and the distinction between exposure and mastery.

However, some probability samples still rely too heavily on the coin-memory metaphor rather than fully resolving long-run balance. Some multilingual chemistry samples still presume a reaction from bubbles, or invent a phase change. Specific observed causal-proof, phase-change and reaction-assertion forms now have regression checks; these are narrow protections, **not a general multilingual fact checker**. Different wording can evade them. Some correct-answer feedback still re-explains the operation instead of advancing the challenge. The stronger workspace reviewer is an additional check, not proof that all claims are correct.

Those are remaining quality limitations. Broader source-grounded trajectories and fluent-speaker/listening review are still needed. No comparative audio listening study, microphone-onset measurement, comprehension/retention study or permanent quality guarantee was performed.

## Verification and evidence

The final checks are recorded in the local verification logs. Browser checks use controlled tutor responses; provider runs are separately labeled. Both production builds and type checks pass. The full application retains its existing bundle-size warning. The unrelated cloud-migration document's existing path-scan findings are not changed by this work.

| Final check | Result |
| --- | --- |
| Full application unit/API tests | 1,347 passed across 173 files |
| Workspace unit/API tests | 319 passed across 27 files |
| Workspace browser tests | 17 passed |
| Type checks and production builds | Both applications passed |
| Mirrored explanation helper | Identical SHA-256 hashes |
| Supplied download | Unchanged; matches the saved reference copy |

A portable evidence selection accompanies both copies of this report: [initial full-app sample](../outputs/tutor-vision-20261022-evidence/main-before.json), [ten-case run](../outputs/tutor-vision-20261022-evidence/main-ten-cases.json), [targeted confirmation](../outputs/tutor-vision-20261022-evidence/main-confirmation.json), [final guarded language samples](../outputs/tutor-vision-20261022-evidence/main-guards.json), [reviewed fractions events](../outputs/tutor-vision-20261022-evidence/reviewed-fractions-events.json), and [prompt/payload measurements](../outputs/tutor-vision-20261022-evidence/prompt-after.json).

Main evidence is under `outputs/tutor-vision-20261022-*` in the full app: `before`, `after`, `diagnostic`, `integrated`, `languages`, `final`, `verified`, `confirmation`, and `guard-confirmation`. Intermediate failures are preserved. This workspace contains `outputs/tutor-vision-20261022/prompt-before.json`, `prompt-after.json`, and the complete draft/reviewer artifacts under `outputs/tutor-vision-20261022-gateway`. Synthetic scripted histories assume delivery; browser tests separately exercise actual delivery/commit behavior.

Backups and the original supplied reference are under this workspace's `.local/tutor-vision-20261022`; full-app backups are under `.runtime/tutor-vision-20261022`. No unrelated changes were reset, no credentials or provider settings were changed, and no deployment is claimed. The updated local builds will use these changes when launched.
