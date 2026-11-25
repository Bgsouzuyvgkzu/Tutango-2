# Tutango implementation ledger

## Product commitment

Build the complete agreed product over tested engineering milestones. A visual prototype,
scripted lesson, or heuristic learner summary is not the finished tutor. Do not quietly reduce
scope to make a milestone look complete. Do not manufacture progress, student data, model
responses, citations, accuracy, encryption claims, or feature availability.

The founder explicitly asked for a sustained build, not a one-shot approximation. Personalization
is a core system with its own acceptance criteria, not a cosmetic dashboard or a single prompt.

## Agreed decisions

- CBSE 6–12, English/Hindi, major Science/Commerce/Humanities subjects.
- Web, iOS and Android; tablet/stylus support matters.
- Full feature set before public launch. Private milestones and student pilots precede release.
- Supabase identity/data/storage. Google sign-in, Apple compatibility for iOS.
- All model traffic goes through a privately operated OmniRoute gateway; no direct-provider bypass.
- Client-encrypted personal vault and group E2EE. Cloud AI sees only explicitly shared session context.
- Standalone family access; school partnerships later. Invite-only study circles.
- 1,000 initial registered students / 100 concurrent live tutoring sessions.
- Offline materials, notes, cards and board edits; online AI tutoring.
- Age-adaptive appearance, supportive original Kiro mascot, healthy rewards, accessible controls.
- Family and school entitlements. Private transcripts/notes are not automatically shared with adults.

## Delivery milestones

| Milestone | Required result | Current state |
| --- | --- | --- |
| 0: architecture and feasibility | Recorded decisions, threat model, credible live audio/board and crypto spikes, model/source eligibility | Real OmniRoute text stream and local voice/board integration demonstrated; source eligibility and production review remain open |
| 1: learning and privacy foundations | Validated learner evidence contracts, encrypted persistence, recovery, real tests, accessible local study slice | Local engineering checkpoint passed 2026-10-01; see PHASE-1-REVIEW.md |
| 2: connected learning and live tutor | Supabase encrypted sync, device lifecycle, OmniRoute tutor with local voice, interruption/cancellation, speech/board beats | Main-app live board and selected personalization connected; real model, local audio, annotation and interruption checks recorded in LIVE-TUTOR-INTEGRATION.md. Default-off Kiro mechanisms implemented in the current task; real-provider acceptance is blocked by gateway model errors. Hosted account, physical microphone and device verification remain open |
| 3: deep personalization | Longitudinal memory, evidence-backed qualitative inference, calibrated task interpretation, adaptive teaching and materials | Evidence contracts, transient teaching counters and coverage-plan isolation have local tests; general-topic answer interpretation, real-provider adaptation and efficacy remain unvalidated |
| 4: complete study system | Textbook versions, editable notes, revision, mistake remediation, scans/rubrics, planning, forecasts | Some local workflows; not complete |
| 5: curriculum and design | Licensed reviewed catalogue, bilingual quality, native apps, stylus QA, accessible polished design | Not complete |
| 6: communities and commerce | Tested MLS device/group lifecycle, memberships, moderation reports, school portals, real billing | Not complete; deliberately no insecure replacement chat |
| 7: release | Independent reviews, consented learning pilots, load/recovery tests, app-store compliance, support operations | Not release-ready |

The meaning of “explicitly shared session context” remains an unresolved owner decision; current host record selection is not declared consistent with it. See [the Kiro implementation contract](kiro/IMPLEMENTATION-CONTRACT.md).

## Current implementation constraints

- The local lessons are original instructional fixtures whose arithmetic can be checked. They are
  not the full CBSE curriculum, not retrieved textbook passages, and not independently reviewed.
- The live tutor now combines a streamed text model with local Kokoro, recognition and voice activity
  detection. This is the requested alternative to a paid Live API. It is not proven to match Gemini Live latency.
- The active renderer is the integrated V17 canvas board. Its semantic objects, anchored ink and
  voice cues are connected; precise word alignment, native stylus QA and collaboration remain open.
- AI processor grants and routing must pass real integration tests before enabling student access.
- The local OmniRoute connection is configured and exercised with synthetic learner data.
  Hosted Supabase account setup, source rights and applicable retention approval remain unresolved.
- Do not introduce numerical student mastery or score prediction. Plan status, silence, marks, speed and activity completion are not evidence of understanding.
- No raw student data or encryption secrets in logging, analytics, traces, or model caches.

## Completion discipline

Each milestone must leave a buildable app, meaningful tests, reviewed failure paths and an accurate
status update. Fix foundations before widening the surface. Keep unresolved requirements explicit.
The implementation agent owns technical work. The owner supplies service/account access and signs
legal/payment agreements. Independent educational/security assessment cannot be self-certified.

The active delivery plan is [PHASES.md](PHASES.md). The earlier local checkpoint is a prototype,
not completion of the product foundation or any educational/security release gate.
