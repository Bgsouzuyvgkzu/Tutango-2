# Kiro: app change specification

Fixes for the nine flaws found in the Tutango docs. I could not edit your code, so each fix here is a precise change for your implementation agent, with acceptance tests. Everything is derived from your documents, not from the source, so names of files and fields are proposals unless your docs already used them.

Status key: **Done** = a file I produced is the fix. **Spec** = needs a code change; the spec is complete. **Decision** = needs an owner decision first.

| # | Flaw | Status | Where |
| --- | --- | --- | --- |
| 1 | Question forced on every turn | Spec | section 1 |
| 2 | No lesson-plan state | Spec | section 2 |
| 3 | Examples that give away the answer | Done | `kiro_examples_corrected.json` |
| 4 | Rigid wrong-answer, idk and silence rules | Spec | section 3 |
| 5 | Thin, mixed evidence | Done | `kiro_test_scenarios.json` (inputs only, nothing has been run) |
| 6 | Latency and prompt weight | Spec | section 4 and the latency protocol in the scenario file |
| 7 | Research counts disagree | Done (reconciled, one point to confirm) | section 5 |
| 8 | Data-sharing conflict, presentation setting not wired | Decision + Spec | section 6 |
| 9 | Local paths in docs | Done | `sanitized/LIVE-TUTOR-INTEGRATION.md`, section 7 |

---

## 1. Allow a turn that does not end with a question

**Problem.** A terminal `yield` follows one final `ask`, every time. But `teachingBrief.teaching.checkIn` can be `"none"` and the personalization contract says to keep a question budget. A forced question cannot honor either.

**Change**
1. Add a second yield kind. In the action document, the existing end is `yield: {reason:"question", handoff:"await_answer", checkIn:{...}}`. Add `yield: {reason:"continue", handoff:"continue"}` with no `checkIn` and no final `ask`.
2. The server computes `allowContinue` per turn and passes it to the model. It is true only when at least one of these holds:
   - `teachingBrief.teaching.checkIn === "none"`;
   - the learner's last message asked to be shown or said they know the material;
   - the last two turns each ended with an `ask`.
3. Never allow two `continue` turns in a row without learner input. After a `continue` turn the client waits for the learner as usual; there is no auto-continue in v1.
4. Validator: when `handoff === "continue"`, require no `ask` action, still enforce the same word, sentence and board caps, and require that the turn adds exactly one idea.
5. Keep the question budget as server state: count asks in the last five turns and expose it as `asksInLastFive`.

**Acceptance**
- With `allowContinue=false`, behaviour is unchanged and a `continue` yield is rejected.
- With `allowContinue=true`, a `continue` turn passes the validator and the client waits.
- Over the five-turn scenario (S12), at least one turn ends without an ask when the brief says `checkIn: "none"`.

---

## 2. Lesson-plan state

**Problem.** No beat list, roadmap or current-beat field in the live path, so planning and compressing across turns is left to chat history.

**Change.** Store a small plan per learner and topic and pass it as `lessonPlan` in the request.

```json
{
  "topicId": "string",
  "roadmapLine": "First the picture, then the number.",
  "beats": [
    { "id": 1, "idea": "what a lens does to parallel rays", "status": "done|current|todo|skipped" }
  ],
  "createdTurn": 1,
  "revision": 1
}
```

- 3 to 7 beats. The model may return an optional `planUpdate` with changed beats; the server validates and stores a new revision.
- A `done` beat means it was covered, not understood. Never use plan status as evidence of mastery. Keep it out of the evidence journal.
- Reset when the topic changes. Delete with the learner's vault data.
- The roadmap line is optional and at most 15 words. Speak it only on the first turn of a topic.

**Acceptance:** the plan survives a page reload, a changed `planUpdate` produces a new revision, and no plan field appears in evidence records.

---

## 3. Rules that were too rigid

### 3a. Wrong answers

| Situation | Behaviour |
| --- | --- |
| Visible working on the board shows the error | Name the exact step. Ask the learner to fix that step. Offer a way to check. |
| Bare wrong answer, no working | Ask once how they chose it. Do not reveal the correction. |
| Same error repeated after a question | Show the step with its reason, then hand back a similar tiny step. |

The server marks `visibleWorking: true|false` from the board payload and passes it to the model. The validator must stop rejecting a specific correction when `visibleWorking` is true.

### 3b. idk

Track `idkCountOnTask` on the server, reset on a new task or a correct answer. Pass it to the model.

| Count | Behaviour |
| --- | --- |
| 1 | Smaller task on the same case. |
| 2 | Changed picture or a different smaller task. |
| 3 or more | Show one step with its reason, then hand back a tiny similar step. |

Hindi equivalents ("मुझे नहीं पता") count the same.

### 3c. Silence offer

Replace the fixed 9-second offer with a task-aware value. Engineering default, to be tested:

`offerAfterMs = clamp(6000 + 1500 * expectedSteps, 9000, 30000)`

- `expectedSteps` comes from the ask's `checkIn.type`: `predict` 1, `explain_back` 2, `next_step` 1 to 3 (the model may supply it in `checkIn.expectedSteps`).
- Reset the timer on any pen stroke or speech. Do not offer while the learner is actively writing.
- Offer once, then wait. Silence is never stored as evidence.

**Acceptance:** S04, S06 and S13 pass; the offer never appears while a stroke happened in the last 3 seconds.

---

## 4. Latency and prompt weight

**What your docs show.** `LIVE_SYSTEM` is 27,381 characters. First valid action took 4.48 to 13.48 seconds in the final batch and up to about 32 seconds in earlier runs. The one-word control took 11.78 seconds, which suggests the gateway or model is a large share of the delay. So prompt size may help, but I cannot say how much.

**Change**
1. Swap the teaching-policy prose in `LIVE_SYSTEM` for `kiro_runtime_prompt.md` (about 1,100 words). Keep the action-format and vector-format strings.
2. If the provider supports structured output or a response schema, move the action schema out of prose into it.
3. Run the A/B protocol in `kiro_test_scenarios.json` (`latencyProtocol`). Report the median and the slowest run, and compare against the control spread.
4. Only claim a speed-up if the median difference exceeds the control spread.
5. Make the first action short (the prompt already asks for it) so speech can start earlier.

---

## 5. Reconciling the research counts

| Document | What it says | Reading |
| --- | --- | --- |
| WHITEBOARD-TEACHING-DESIGN | six complete timestamped transcripts plus one indexed transcript; also cites an earlier 16-transcript and five-clip review | the six are its own table, probably a subset of the 16 |
| WHITEBOARD-SHORT-TURNS | 18 complete transcripts, two added on top of the earlier 16 | 16 + 2 = 18 |
| LIVE-TUTOR-INTEGRATION | 18 complete transcripts plus selected frames from five clips | same 18 |
| Tutor Bible | ten English transcript files present | a count of files handed over, not of the review |

**Reconciled statement to use everywhere:** "18 complete available transcripts reviewed (16 earlier plus 2 added), with selected frames from five clips; ten English transcript files are included in the handoff." **To confirm with your agent:** that the six in the design doc are inside the 16. I inferred it from the numbers and cannot verify it.

---

## 6. Data sharing and the presentation setting

### 6a. Which data goes to the model

**Conflict.** The build ledger says cloud AI sees only explicitly shared session context. The live docs say the host selects relevant unlocked records for every request. These may or may not agree.

**Decision needed from the owner:** is "explicitly shared" satisfied by (a) a learner-level consent given once at sign-up, or (b) a per-session choice? Until decided, do not describe the current behaviour as "explicit".

**Spec once decided**
- Add `modelSharing: { scope: "session|learner", consentedAt, categories[] }` to the learner record.
- The host builds the brief only from records inside that scope and writes the category list into the request log (without the content).
- Add an "what Kiro can see" view for the learner and a way to turn it off for a session.
- Test: with sharing off, the request contains the board and the current message only.

### 6b. Wiring the calm/playful setting

Add `presentation: "calm" | "playful"` to `teachingBrief`.

- Effect: vocabulary and tone only. Playful may use one light touch of humour at most once every five turns, never about mistakes. Calm uses fewer asides.
- Never changes content, difficulty, correctness or the question budget.
- Acceptance: the same input with each value differs only in tone, and both pass the same caps.

---

## 7. Preventing path leaks

Only one of the eight files contained a local path (`LIVE-TUTOR-INTEGRATION.md`, line 3, a Windows user folder). The sanitized copy replaces it with `<PROJECT_ROOT>`. The other seven were clean, and a scan for common key, password and email patterns across all eight found nothing. Your pasted chat answer also contains many such paths; do not forward it.

Add a pre-handoff check:

```bash
grep -rn -i -E "C:/Users/|C:\\\\Users\\\\|/home/[a-z]|OneDrive|Desktop" docs outputs && echo "path leak found" && exit 1 || echo "clean"
```

---

## What this does not establish

None of the above has been run. The corrected examples satisfy the word and structure caps in your docs (checked with a script of my own, not your validator), but that says nothing about whether they teach well. The scenario file contains inputs and pass criteria only. Latency effects, the Hindi voice behaviour and the consent question all need measurement or a decision from you.
