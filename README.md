# Tutango

An evidence-led, whiteboard-first personal tutor. Built in deliberate phases; **not a released product**.

## Run the integrated app

Requires Node 22.12+ (developed on Node 24) and npm.

```powershell
npm ci
npm run dev
```

Open the address printed by the web server, normally http://127.0.0.1:5180.
`WEB_PORT` changes it; this machine's current preview uses http://127.0.0.1:5190.
The command starts both the app and its API. No account is required for local study.
Create an encrypted vault to persist your work. Until then, the preview lives only in memory.

To run only the API:

```powershell
npm run dev:api
```

Its default loopback port is 8787 (`PORT` can change it). Without configuration it reports local-only mode and rejects AI
requests. `.env.example` documents server/public configuration boundaries. Never put provider keys
in `VITE_` variables. The owner has existing Supabase/OmniRoute services; this checkout still
needs hosted account verification. A separately scoped loopback development preview is connected
to the owner's existing OmniRoute installation. See [live tutor integration](docs/LIVE-TUTOR-INTEGRATION.md)
and [cloud setup](docs/CLOUD-SYNC.md).

## Verify

The [natural-explanation investigation](docs/TUTOR-NATURAL-EXPLANATIONS-20261022.md) traces the screenshot failures, records fixes in both application paths, and separates passing software checks from remaining live teaching and latency limitations.

The [shared tutor and whiteboard fixes](docs/TUTOR-UNIVERSAL-FIXES-20261022.md) cover the current subject-independent teaching/review path, responsive 80% board usage, delivery recovery, tests and remaining live-service and quality limitations. The local model routes were updated to ones that responded; the final sweep hit the service quota. Learner-quality acceptance remains open.

The [earlier live explanation review](docs/TUTOR-LIVE-QUALITY-20261022.md) records the initial Claude evaluation and the accuracy and delivery failures that motivated these changes. Its saved-Gemini blockage describes that earlier configuration.

The [22 October tutor quality review](docs/TUTOR-QUALITY-20261022.md) records the learner-spectrum assessment, current fixes and blocked live-provider checks. To record a fresh 12-scenario batch, run `npm run kiro:quality -- --out outputs/NEW-QUALITY-RUN`. Review whole trajectories by subject and knowledge level; generated replies and schema checks do not establish learning outcomes.

The [second explanation-quality pass](docs/TUTOR-EXPLANATION-QUALITY-PASS2-20261022.md) adds reproduced request, vocabulary, repetition and reading-source regressions. Run its authored checks with `npm run kiro:explanation-probes -- --out outputs/NEW-PROBE-RUN`; these do not call a live model.

```powershell
npm run check
npx playwright install chromium
npm run test:e2e
npm run test:cloud
```

`check` runs strict TypeScript checks, unit/API tests, and a production build. Browser tests exercise
real controls, browser cryptography, IndexedDB, recovery, evidence correction and mobile layout.
Automated tests use authored fixtures and mocked AI/authentication. Separate recorded checks
exercise the real OmniRoute stream, local Kokoro audio and the actual embedded renderer. Neither
kind of test establishes educational efficacy or production security.

## Current implementation

- A continuous live whiteboard inside the main app: short spoken/written beats, terminal turn
  handoffs, pen/eraser/undo, zoom/fit, semantic selections, linked notebook notes and live captions.
- Arbitrary school topics for Classes 6–12 through OmniRoute, alongside three original mathematics
  lessons with checked derivations. General model explanations are not a reviewed textbook catalogue.
- Local Kokoro English/Hindi voices, sentence prefetch, speech interruption and delivered-prefix
  history. Browser speech recognition may use its vendor's service; local Whisper is also available.
- Numeric practice with checked answer keys, a local notebook/mistake book, starter flashcard
  scheduling, editable study tasks and exam dates. These are the local study slice, not the full
  adaptive textbook, curriculum, exam evaluator or planner.
- Versioned learner observations, conservative evidence summaries, explicit preferences,
  counterevidence, student corrections and a question-budget policy. The model-proposal contract
  rejects unsupported references but does not pretend structural checks validate the meaning of AI claims.
- AES-256-GCM client encryption, PBKDF2 passphrase key wrapping, independent recovery key, encrypted
  import/export, and detection of conflicting writes from browser tabs.
- Supabase migration and account-bound encrypted sync: durable retries, three-way merges,
  explicit conflict resolution, passphrase/recovery restore and session revocation. SQL runs
  locally in PostgreSQL tests; hosted Supabase and Google OAuth remain unverified.
- Authenticated, revocable, topic-scoped streaming tutor and optional background learning review
  through OmniRoute. Production processing stays disabled without configuration and approval.
- Responsive light/dark visual foundation and original vector Kiro mascot.

## Boundaries

This is an internal development build. Cloud sync requires the migration and configured account.
It does not yet provide native apps,
full offline app installation, reviewed curriculum coverage, calibrated learner inference, score
forecasting, school portals, encrypted social groups, payments or production operations.
Ink interpretation uses the connected model and can be wrong. Speech/board cues use estimated
word timing; physical microphone, echo cancellation and real stylus devices still need testing.
Gemini Live response speed is not established by this build.

Local and cloud vault snapshots are client-encrypted. An unlocked browser can access the data.
Cloud AI, when deliberately configured and authorized, can read the selected plaintext context while
processing it. This is not provider-blind end-to-end encryption at inference. Google sign-in alone
does not recover a vault. Keep an encrypted backup and recovery key separately.

## Working map

- `apps/web`: React/Vite application and browser vault persistence.
- `packages/core`: learning data, event journal, evidence policy, crypto and validators.
- `services/api`: scoped server sessions, OmniRoute streaming tutor and learning review.
- [Tutor changes, actual outputs and measured delays](docs/LIVE-TUTOR-INTEGRATION.md).
- `tests/e2e`: browser acceptance flows.
- `supabase/migrations`: account/device policies and encrypted persistence RPCs.
- `tests/cloud`: PostgreSQL-backed browser harness with substituted Auth/HTTP endpoints.
- [Phase plan](docs/PHASES.md), [implementation ledger](docs/BUILD.md),
  [personalization contract](docs/PERSONALIZATION.md), [privacy boundary](docs/SECURITY.md).

Do not enable student processing, publish or present a phase as the finished product until its
required technical, educational and independent review gates are met.
