# Tutango phased delivery

The founder's direction is explicit: complete one phase carefully; do not compress the entire
product into a one-shot prototype. A phase closes with a demonstrable result and recorded evidence.
The full scope remains the destination. A green test suite does not mean perfection.

## Prototype checkpoint — local learning and evidence foundations

This checkpoint is a demo/engineering prototype. Passing its tests does not close
product development or establish that Tutango understands or teaches a student well.

**Deliverable:** a runnable internal web build with one coherent path from a semantic whiteboard,
through a saved note and practice, to inspectable learner evidence and encrypted recovery.
The three authored math lessons are engineering fixtures, not a substitute for curriculum coverage.

Exit checks:

- [x] Strict typed contracts distinguish events, interpretations, support and task context.
- [x] Lesson viewing, answer exposure and repeated templates cannot establish general mastery.
- [x] Contradictory observations, stale evidence, unknown transfer and unknown retention remain visible.
- [x] Students can inspect provenance and exclude an observation; the summary is recomputed.
- [x] An existing question takes priority over gathering more evidence; check-in offers have a budget.
- [x] Ambiguous numeric input is left uninterpreted in the learner model.
- [x] Original practice keys pass arithmetic checks; practice sets contain distinct items.
- [x] Board selection creates a linked note; clarification and explicit pace choices reach the journal.
- [x] Private records persist as authenticated ciphertext; wrong keys and tampering fail.
- [x] Exported vault can be recovered in a fresh browser context without the original device.
- [x] Conflicting browser-tab writes fail instead of silently overwriting another tab's work.
- [x] Local-only behavior is honest; unavailable live/social processing stays unavailable.
- [x] Desktop/mobile, dark mode, keyboard-labelled controls and motion preferences have browser checks.

**Not certified by this phase:** deep AI understanding, effectiveness, native stylus quality,
full Hindi interface quality, infrastructure security, zero hallucinations, or production reliability.
The rule-based dossier is an admissibility foundation, not the final personalization engine.

## Active phase — secure connected tutoring and voice feasibility

Encrypted cloud persistence is implemented and undergoing local integration checks;
see [CLOUD-SYNC.md](CLOUD-SYNC.md). The main app's whiteboard now uses the real OmniRoute
stream and local voice, with selected learner records and background interpretation connected.
See [the recorded integration checks](LIVE-TUTOR-INTEGRATION.md). Hosted Supabase/OAuth,
physical microphone, educational efficacy and production verification remain open.

1. Provision a development Supabase environment and Google sign-in; add migrations, deny-by-default
   RLS and automated cross-user isolation tests. No service-role key in the browser.
2. Build device enrollment and encrypted synchronization with version conflicts, explicit recovery,
   revocation, retry and interrupted-sync tests. Account identity and decryption authority stay distinct.
3. Validate the actual privately operated OmniRoute installation and provider contract. Check routing,
   cache/log behavior, minors eligibility, retention and region. Configuration flags are not approvals.
4. Implement the requested low-cost pipeline: recognition and local TTS around a protocol-aware
   OmniRoute text stream. Enforce model, context, tool and audio limits. A paid native Live API
   is not required for this route. Streaming and cancellation alone do not guarantee its latency.
5. Demonstrate microphone consent, turn continuation, interruption, cancellation, reconnect, transcript
   alignment and resumption on another device. Measure response latency against a recorded baseline.
6. Establish the board/speech execution protocol: semantic objects, anchored actions, typed tool events,
   narration beats and cancellation epochs. An interruption must not let stale speech or drawing continue.

**Exit:** authenticated multi-device encrypted resume plus a measured, audited live tutoring spike.
If the required gateway/provider capability fails, resolve it before broad feature work. Never silently
bypass OmniRoute or claim the combined pipeline matches a native Live API without measurement.

## Phase 3 — deep personalization, validated as its own system

Build the qualitative interpretation service, task/prerequisite graph and longitudinal memory described
in PERSONALIZATION.md. A separate model role may interpret student reasoning; its output proposes
hypotheses with evidence, alternatives and expiry. Another role authors adaptive material. Neither
can overwrite observed history or independently approve its own claims.

Cover worked steps, spontaneous explanations, questions, annotations, mistakes and response to
instruction. Capture context without repetitive diagnostics. Choose examples, representation, pace
and support from the current goal and evidence; avoid fixed learning-style classifications.

Build expert-annotated bilingual replay sets, including arithmetic slips versus misconceptions,
ambiguous handwriting, contradictory work, scaffolded success, changed task types and delayed recall.
Measure unsupported inference, missed evidence, calibration where numeric estimates are used,
student correction success and tutoring burden. Evaluate actual learning in consented prospective
pilots against a stated baseline; engagement alone cannot validate personalization.

**Exit:** evidence-grounded interpretations and teaching decisions pass predeclared review thresholds,
with clear abstention and correction paths, and a pilot protocol ready for independent evaluation.

## Phase 4 — complete connected study system

- Adaptive textbook with source-grounded chapter versions, prerequisites, editable goals and citations.
- Continually adapting notes that preserve the student's words and distinguish generated suggestions.
- Flashcards and calibrated revision; retention schedules follow evidence and available study time.
- Live mistake book with misconception hypotheses, remediation and later independent resolution checks.
- Exam/test authoring against a syllabus blueprint, rubric-aware marking, handwriting/OCR confirmation,
  uncertain-mark review, uploaded exam analysis and appeals/corrections.
- Deadline preparation, syllabus import, realistic daily planning and replanning without punishment.
- Mentor coach and interpretable progress/coverage views. Marks forecasts remain off until representative
  validation supports calibrated ranges and communicates uncertainty.

**Exit:** changes in student evidence consistently update teaching, materials, revision and planning.
Every generated claim/material has a verification and correction route. No disconnected feature silos.

## Phase 5 — curriculum, native experience and design quality

Complete licensed/reviewed CBSE 6–12 subject coverage and English/Hindi pedagogy. Build iOS/Android
clients and tablet/stylus paths on the shared contracts. Implement reliable offline assets and queued
encrypted edits. Test low-end devices, pressure/latency, mathematical layout, screen readers, contrast,
touch targets, battery/thermal behavior and system voice interruptions.

Develop Kiro's original emotional expression and animation system, age-adaptive presentation,
supportive mastery-oriented rewards, haptics and long-session comfort. Benchmark explanation
clarity and pacing against strong human tutoring; do not copy a teacher's identity or proprietary lessons.

**Exit:** the agreed curriculum and device matrix work end-to-end; human teaching/design review and
accessibility checks pass. Surface polish must not hide missing instructional depth.

## Phase 6 — families, schools, encrypted communities and billing

Implement subscription entitlements, parent/teacher permissions and school enrollment. Share only the
agreed progress scopes. Build invite-only study circles and file sharing with reviewed group E2EE,
device membership/revocation, attachment encryption, key rotation and explicit abuse-report workflows.
Servers must not claim to moderate plaintext they cannot see. Test membership and entitlement failures.

**Exit:** cross-account permission tests, billing reconciliation and independent group-crypto review.

## Phase 7 — release validation and operations

Independent educational/security assessment, consented learning pilots, child-appropriate processing,
provider/source agreements, incident response, deletion/export, support, backup recovery and app-store
requirements. Load test the real service at the initial 1,000 students / 100 simultaneous sessions,
including provider failures and per-session cost. Observe operational metadata without retaining private
prompts, board captures or vault secrets. Release only after outstanding critical findings are resolved.

## Requirements traceability

| User requirement | Delivery phase |
| --- | --- |
| Flashcards, adaptive textbook/notes, live mistake book | 3–4 |
| Deep seamless personalization; revisable digital twin | 1 foundation, 3 validation, 4 integration |
| Fluent live conversation and voice tone | 2 feasibility/implementation, 3 adaptation, 5 teaching review |
| Natural-stroke semantic whiteboard, free drawing, spatial/annotation understanding | 1 local slice, 2 execution, 3 interpretation, 5 native quality |
| Personal mentor and meaningful progress/heatmaps/forecasts | 3–4, release calibration in 7 |
| Exams, uploaded marking, syllabus prep, daily plan, smart revision | 4 |
| Original Kiro, premium emotional design, rewarding learning | 1 direction, 5 completion |
| Supabase, Google account, encrypted multi-device continuity | 1 local crypto, 2 sync |
| OmniRoute-only model access | 1 fail-closed adapter, 2 real integration |
| Partner schools, study groups and encrypted forum/files | 6 |
| Students actually learn and want to return | 3 learning evaluation, 5 usability, 7 independent pilot |

Account access, contracts and independent reviews require the owner's participation when their
phase reaches that dependency. Finish all useful technical work before requesting those inputs.
