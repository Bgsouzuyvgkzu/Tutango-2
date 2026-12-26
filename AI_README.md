# Tutango — AI developer memory and onboarding

Snapshot: 2026-12-26, development checkpoint 3bdc77325cb45b581628d74be46ccec3e631533f. This is a portable engineering handoff for Claude, Gemini, Codex or any other coding assistant. It is not a runtime tutor prompt. The live repository and latest development queue supersede dated status below.

## Start here
Repository: Bgsouzuyvgkzu/Tutango-2 (private). Integration branch: codex/autonomous-development. Never assume the default branch is the newest working build. Read AGENTS.md first; it governs development. Inspect HEAD, open PRs, CI and docs/DEVELOPMENT-QUEUE.md before editing. Multiple agents may be working simultaneously: use isolated task branches, avoid duplicate work, preserve founder changes, independently review before integration. Do not deploy publicly.

## Mission and founder intent
Build a deeply personal, whiteboard-first AI tutor, Kiro, not a chatbot with a decorative canvas or a scripted lesson player. The learner should understand why, apply independently, and increasingly need less help. The tutor should know what to teach next, adapt to the actual difficulty, take useful initiative, listen and respond naturally, and support interruption, questions and changes of direction. Aim for conversational continuity comparable to a capable personal assistant and the explanatory judgment of excellent human teachers, not imitation of catchphrases. Preserve freedom over pace, language, examples, representation, humor, sequence and teaching technique. No rigid teaching templates, mandatory Socratic rituals, phrase quotas or fixed learning-style labels. Accuracy, evidence, agency and safety are boundaries, not a script.

Initial product scope: CBSE classes 6–12, English/Hindi, major science, commerce and humanities subjects. The tutor foundation is broader than that initial curriculum. Web, eventual iOS/Android and tablet/stylus. Adaptive textbook, notes, revision, mistake remediation, exams, planning, longitudinal memory, mentor and progress, private study circles, family/school entitlements and eventual commerce. Initial capacity goal 1,000 registered learners and 100 concurrent live sessions. Offline study materials and edits; online AI. Full agreed scope before public launch; private pilots and independent review first. Do not replace the whiteboard with a chat UI. Maintain a coherent responsive light/dark design and original Kiro mascot.

## Source map (paths verified in checkpoint tree)
- Root package.json: npm workspaces, dev/build/check/test scripts. .env.example: configuration contract. scripts/dev.mjs: integrated startup. .github/workflows/verify.yml: CI.
- apps/web/src/main.tsx, App.tsx, styles.css: React/Vite shell, navigation and design.
- apps/web/src/pages/: Dashboard, Learn, LiveStudio, Studio, Notebook, Revision, Exams, Planner, Progress, Settings, Groups. Presence of a page does not imply complete feature implementation.
- apps/web/public/whiteboard-v17/index.html: active embedded canvas renderer; sibling board-viewport.js, board-palette.js, teaching-cues.js, teaching-turns.js, speech-text.js, session-director.js, host-transport.js, latency.js and experience CSS support it.
- apps/web/src/whiteboard/: whiteboard-bridge.ts and workspace-bridge.ts connect host, board and learner workspace; session-director.ts coordinates delivery state; local-voice.ts, voice-worker.ts, recognition-worker.ts, speech-audio.ts, speech-units.ts, voice-language.ts and Hindi phonemizer support voice.
- apps/web/src/lib/: workspace.tsx, storage.ts, lesson-route.ts, auth.ts, cloud.ts. components/VaultDialog.tsx and CloudVault.tsx expose vault/account controls.
- packages/core/src/: types.ts, validation.ts, content.ts, questions.ts, curriculum.ts, learning.ts, vault.ts; shared domain contracts and original instructional content.
- packages/core/src/personalization/: contracts, journal, dossier, policy, proposals, workspace and legacy adapters. Distinguish observation from interpretation.
- packages/core/src/whiteboard/: live-context, live-store, live-reflection, kiro-plan, whiteboard-types, streams, turns, cues, speech, diagrams, schematics and shared runtime helpers.
- packages/core/src/cloud/: contracts, sync, merge and database/journal tests.
- services/api/src/index.ts, app.ts, omniroute.ts: server startup, API/auth/grants and model gateway.
- services/api/src/whiteboard/live.ts: live tutor integration. kiro-runtime, kiro-context, kiro-intent, kiro-preparation, kiro-review, kiro-repair, kiro-validation, kiro-state, kiro-flags, kiro-action-sequence, kiro-coherent-policy, kiro-quality-policy, kiro-vocabulary: inspect these for Kiro orchestration and feature flags. review-pipeline, review-payload, teaching-judgment, tutor-explanation, tutor-transport, whiteboard-model, whiteboard-action, whiteboard-pedagogy, whiteboard-short-policy, whiteboard-spoken-thoughts and whiteboard-turn-format support generation/review/delivery. Trace actual imports before assuming a path is enabled.
- supabase/migrations/202610020001_encrypted_vault_sync.sql: encrypted persistence and account/device policy.
- tests/e2e/: study, kiro-plan, tutor-quality, universal-tutor browser journeys. tests/cloud/: PostgreSQL-backed sync harness. Colocated *.test.ts files cover core, API and browser modules.
- scripts/kiro-batch.ts, kiro-explanation-probes.ts, kiro-trajectory-probes.ts, benchmark-tutor-latency.ts, inspect-live-provider.ts, verify-live-integration.ts: evaluation and diagnostics.

## System blueprint and flow
Conceptual map (verify exact call signatures in source):
Learner → React workspace / LiveStudio → embedded V17 board ↔ credential-holding host bridge → scoped API lesson grant → bounded learner context / intent / preparation → OmniRoute model generation → validation and configured independent semantic review/repair → typed stream of teaching actions → board and local speech playback → delivered-prefix / floor acknowledgment → learner response or guarded continuation.
Learner work → task-bound evidence / host validation → encrypted workspace journal → conservative dossier and preferences → selected context for subsequent teaching and background review.
Encrypted workspace ↔ local browser persistence ↔ optional authenticated Supabase ciphertext sync, with conflict resolution and recovery.

Do not invent a learner turn to continue teaching. The director tracks tutor/learner/paused/closed floor, pending task and monotonic state/delivered-prefix revisions. Server grants bind actual emitted tasks and reject stale or forged continuation context. Preserve actual delivered speech/board history, not undelivered generated text. Pause, interruption, exit and hidden-tab suspension must prevent stale actions. Inspect current flags and tests before changing automatic continuation.

For exact authored tasks, server-owned rubric binding and deterministic numeric checks can produce bounded evidence without exposing keys. Unknown assistance, exposure or ambiguous responses cannot establish independent mastery. Uninterpretable attempts remain unverified; learner removal/correction must persist. Server-issued attempt replay is idempotent until authenticated host confirms encrypted persistence. Preparation and review should see relevant scoped learner preferences; interests are optional, active avoidances respected. Cache keys must cover actual semantic inputs. Never turn grades, silence, activity or marks into unsupported mastery claims.

## Implemented versus unfinished
Engineering implementation documented in README and queue:
- Integrated continuous whiteboard, spoken/written beats, pen/eraser/undo, zoom/fit, semantic selections, linked notes and captions.
- Arbitrary school-topic generation via OmniRoute; three original checked math lessons, not a reviewed curriculum catalogue.
- Local Kokoro English/Hindi TTS, sentence prefetch, interruption and delivered-prefix history; browser recognition or local Whisper.
- Local numeric practice, notebook/mistake book, starter flashcards, editable study tasks and exam dates.
- Versioned learner evidence, conservative summaries, preferences, corrections and bounded proposals; recent paired preference propagation and checked live-attempt work.
- AES-256-GCM vault, PBKDF2 wrapping, separate recovery key, encrypted import/export, conflicting-tab detection.
- Supabase encrypted sync implementation, retry/merge/conflict resolution, device/session revocation; locally exercised SQL and substituted auth/HTTP, not hosted acceptance.
- Scoped streaming tutor, optional background review, responsive visual foundation.
- Grade 8 one-variable linear-equations bilingual curriculum pack integrated in PR #28: bounded claims, prerequisites, task families and private keys/rubrics; grade and concept matching. Expert and edition review remain open.

Incomplete/unverified: broad reviewed curriculum, general semantic answer checking, calibrated longitudinal inference, actual adaptive teaching benefit, live-provider quality/latency at current configuration, hosted Supabase/Google OAuth, physical microphone/echo/stylus, full native apps/offline installation, full adaptive textbook/exam/planner, score forecasts, secure groups, billing, school portals, load and production operations. No educational efficacy or production security certification. Never infer completion from filenames, mocks or a green suite.

## Latest checkpoint and next task
Queue entry dated Dec 26: PR #30 integrated at 3bdc77325cb45b581628d74be46ccec3e631533f after independent exact-diff review. Post-merge workflow 51935726976 passed 381 unit/API checks, both production builds, 23 browser journeys, 2 cloud checks, 9 authored explanation probes and 14 authored trajectory turns. The trajectory suite now includes a controlled identical-request comparison across gentle small-step and brisk learner preferences; both profiles reached semantic review and released distinct correct explanations. This remains synthetic production-path evidence, not live-provider, human-review, real-learner or educational-effectiveness evidence. Check the newest queue, open PRs and CI before doing anything; choose the highest-value unblocked work only after the integration branch is green and no proposal is active. These are recorded results, not independently rerun for this document.

Priority order: baseline and reproducible evaluation; safe tutor initiative; durable personalization; checked evidence; reviewed curriculum slice; natural speech/board delivery; human outcomes and broader phases. Do not restart finished milestones. Focus on student-facing explanation quality, responsiveness and adaptation, without repeatedly running unrelated exploratory checks; mandatory integration gates still apply.

## Run and verify
Node >=22.12 (developed on 24). npm ci; npm run dev. Normally web http://127.0.0.1:5180 (WEB_PORT override), API loopback 8787 (PORT override). npm run dev:web / dev:api for separate workspaces. Without configured AI, API honestly rejects AI requests; local study can work without an account. Use .env.example and existing approved services, not guessed secrets.
Required gates: npm run check (path leaks, strict types, unit/API tests, production builds); npx playwright install chromium (fresh Linux may need --with-deps); npm run test:e2e; npm run test:cloud. Teaching changes: npm run kiro:explanation-probes and applicable targeted checks; npm run kiro:trajectory-probes for authored trajectories; npm run kiro:quality for representative model batch when configured. Inspect real browser controls and visuals for UI changes. Record exact commands, commit, results, failures and next task in docs/DEVELOPMENT-QUEUE.md. Distinguish authored fixtures, live provider outputs, AI review, human expert review and actual student outcomes. Never fabricate evidence or claim an unavailable provider is down without a request.

## Non-negotiable privacy and architecture
All model traffic through existing private OmniRoute; no silent provider switch, direct provider bypass or new paid service. Supabase for identity/storage; account identity is not decryption authority. No secrets in VITE_ variables, repository, logs or fixtures. No real student data in CI. Unlocked client can read plaintext; explicitly authorized AI processing sees selected plaintext, so do not claim provider-blind inference encryption. Exact meaning of explicitly shared session context remains an owner decision; consult docs/kiro/IMPLEMENTATION-CONTRACT.md. Production processing disabled absent approval. Keep private transcripts/notes private from adults by default. No public release, new paid services, production data or major scope changes without founder involvement.

## Canonical reading map
- AGENTS.md — mandatory developer rules.
- README.md — setup, current app and limitations.
- docs/BUILD.md and docs/PHASES.md — agreed product and exit criteria.
- docs/DEVELOPMENT-QUEUE.md — newest progress, CI, active branches and next action.
- docs/TUTOR-EXCELLENCE-PLAN-20261130.md — active teaching roadmap.
- docs/tutor-foundation/TUTANGO-TUTOR-BIBLE.md and TEACHING-FREEDOM.md — educational judgment and freedom.
- docs/tutor-foundation/YOUTUBE-TEACHING-SYNTHESIS-20261130.md and reference archive — founder's teacher references, not mandatory style imitation.
- docs/PERSONALIZATION.md, docs/SECURITY.md, docs/CLOUD-SYNC.md — contracts and privacy.
- docs/LIVE-TUTOR-INTEGRATION.md, docs/WHITEBOARD-TEACHING-DESIGN.md, docs/WHITEBOARD-SHORT-TURNS.md, docs/TUTOR-PIPELINE-20261023.md — architecture and historical integration evidence.
- docs/kiro/IMPLEMENTATION-CONTRACT.md — runtime boundaries and unresolved decisions.
- docs/AUTONOMOUS-DEVELOPMENT.md — builder/reviewer workflow.

## Maintenance and cross-model resume prompt
Keep this overview current when architecture, product decisions or milestones materially change. The queue is the live ledger; avoid duplicating its daily log. Refresh the snapshot SHA and status from actual source/CI. Do not store credentials or personal learner data here.

Prompt to a new coding assistant: "Read AI_README.md and AGENTS.md in Bgsouzuyvgkzu/Tutango-2 on codex/autonomous-development. Follow the linked canonical documents, inspect the latest queue, open PRs and CI, trace the actual application entry points, and continue from the newest verified checkpoint. Preserve Kiro's teaching freedom and the full founder scope. Work on an isolated branch, verify the actual user flow, report evidence and blockers, and update the queue. Do not rebuild from scratch or silently change providers."
