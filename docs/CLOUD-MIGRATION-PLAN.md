# Tutango cloud development and history preservation plan

Prepared 17 October 2026. Status: planning and read-only discovery completed; no upload, deployment, database migration, or source consolidation performed.

## Intended outcome

Work on Tutango by chatting with Codex from a phone while the home PC is off. Preserve the app variants, requirements, research, previous decisions, and recoverable Git history. Provide a separate private HTTPS app preview for testing the result from a phone.

## What discovery established

| Source | Verified location or identity | Treatment |
|---|---|---|
| Folder open in this chat | `C:/Users/visal/OneDrive/Desktop/Srikar's LAB/OneDrive/Documents/ChatGPT/Tutango` | Preserve independently. React/Vite, Fastify API, encrypted browser vault and Supabase sync. Git history plus many uncommitted and untracked changes; no Git remote configured. |
| Other app project | `C:/Users/visal/Documents/Codex/2026-08-07/hey-chat-i-want-to-build` | Preserve independently and compare before choosing the main app. Contains source, curriculum, requirements, deployment resources, Git history and uncommitted changes. Express API and a broader learning platform. |
| Teaching research project | `C:/Users/visal/OneDrive/Desktop/TUTOR PERSONA` | Preserve corpus, provenance, audit results, checkpoints and source-usage constraints. No Git repository reported by the project inventory. |
| Earlier chats | App inventory and thread-reading tools | Relevant history is readable through supported tools. Completeness, older pages and attachment retrieval remain to be audited. |
| GitHub | Connected account `Bgsouzuyvgkzu`; private `TuTaGo` and `EduDNA` repositories visible | GitHub metadata reports size zero for both. Confirm repository contents and branches before selecting a destination; do not infer upload completeness from metadata. |

The first folder's Git HEAD was `97424db`; the other app's HEAD was `c61e682` during discovery. These identify starting points, not complete backups: both working directories contain additional work.

Some local documents are stale. For example, the other app's CURRENT_STATE.md says Git metadata is absent, but Git history is present now. Reconcile documentation against current code and runtime evidence.

## Recommended arrangement

- Private GitHub repositories preserve source and intentional reference material.
- Codex Cloud supplies the coding workspace and phone chat workflow.
- A separate managed application container supplies the private HTTPS Tutango preview.
- Existing Supabase services may supply authentication, PostgreSQL and object storage after configuration and access are verified.
- A hosted authenticated AI endpoint replaces the dependency on a gateway running on the home PC.
- Versioned project documentation supplies durable requirements and context to cloud tasks.

Codex Cloud is a development environment; do not depend on a coding task's workspace as permanent application hosting or database storage. Availability of Codex Cloud in this account must be checked separately from GitHub access.

## Phase 1 — Preserve and identify the app to migrate

1. Inventory both repositories: branches, commits, dirty files, untracked source, ignored assets and external dependencies. Record a manifest and file hashes; exclude secrets from report output.
2. Make recoverable local backups before changing repository configuration. Preserve each repository's history independently. Do not combine unrelated Git histories or overwrite one app with another.
3. Inspect relevant project chats and their older pages; trace decisions to source files and artifacts. Start with “Plan personalized AI tutor”, “Plan the Tutango AI tutor app”, “Trace curriculum-aligned chat”, “Build Tutango Beat Engine”, and recent Tutango repair chats.
4. Compare the two apps by features, whiteboard/voice behavior, curriculum and personalization implementation, recent changes and observed running setup. Select a canonical application using that evidence; treat the other as a preserved reference until comparison is complete.
5. Archive research separately from executable app code. Keep large source media, generated outputs and private learner data out of ordinary source commits; use a private artifact store when appropriate and permitted.

Exit: every source has an inventory and preservation location; the selected main app is explained with evidence. No important dirty or ignored file disappears through a blanket ignore rule.

## Phase 2 — Recover history and make context portable

Memory is useful recall, not an exact source archive. Chat text, downloadable files, repository commits, browser storage, and memory summaries are different sources.

- Recover exact code from existing local folders and Git history first. Check earlier branches and source ZIPs referenced by chats.
- Read project-related chats through supported app tools. Export only relevant messages and useful results, with chat ID, original title, date and source links. Store an index of coverage and missing pages rather than claiming a complete account export.
- For material available only in ChatGPT, use accessible chats and original file downloads. If those cannot be accessed here, obtain an account export where supported and verify its actual contents. Do not assume exports include every attachment, project file or generated download.
- A remembered feature or decision without an original source becomes an unverified requirement to confirm, not a claim that the code exists.
- Preserve original archives separately; create concise reviewed project guidance for cloud tasks: product vision, current architecture, current implementation status, decisions, known issues, test/run commands and source inventory. Add appropriate repository guidance after checking existing instructions.
- Label superseded decisions and distinguish requested behavior from implemented and tested behavior. Preserve the research project's current stage and approval constraints without running or integrating corpus work as part of migration.
- Never upload the whole Codex home directory, unrelated conversations, login sessions, browser profiles or credentials to GitHub.

Exit: a cloud task can understand the project from checked-in guidance and access approved reference artifacts without relying on memory from this PC. Missing historical artifacts are explicitly listed.

## Phase 3 — Replacement and portability work

| Current dependency | Planned cloud treatment | Verification required |
|---|---|---|
| Local project folders | Private GitHub source repositories; preserve variants separately | Fresh clone contains required tracked source/assets and documented recovery references |
| Windows Node installation and node_modules | Reproducible cloud Node environment using lockfiles; the open app requires Node 22.12+ | Clean Linux install, checks and build; resolve actual engine requirements for chosen app |
| Development server bound to loopback | Keep safe local defaults; configure the hosted server/container listener and reverse proxy | HTTPS readiness, correct host/port, streaming and request timeouts |
| Local OmniRoute / CLIProxyAPI URLs | Prefer a compatible hosted authenticated provider endpoint; host a gateway only if routing features are needed | Preserve required request/response behavior, model identifiers, errors, limits, cancellation and streaming |
| Local provider login/session state | Use credentials and authentication explicitly supported on the selected cloud service | Renewals and restart behavior work without the home PC; assess gateway/provider compatibility before selection |
| Python Edge TTS in the other app | Package Python, pinned speech dependencies and worker files, or deliberately select another supported speech path | Actual speech generation, interruption and cold-start behavior from the cloud |
| Existing other-app Dockerfile | Repair/retest packaging: current Node-only runtime omits Python, the virtual environment and `scripts/edge-tts/worker.py` | Container produces teaching audio and survives restarts |
| Browser Kokoro, VAD and model assets | Retain browser processing where it works; serve required assets over HTTPS and document first download | iOS/Android audio permissions, memory use, first-use delay, caching and fallback behavior |
| Speech recognition / optional Whisper | Inventory which path the chosen app actually uses. Package a server recognizer only if required; keep browser/on-device paths when compatible | Real phone microphone, transcription, interruption and permission recovery |
| Local PostgreSQL or file-backed stores | Use managed PostgreSQL for durable application state where required by the chosen app | Schema compatibility, migrations, account isolation and persistence after restart |
| Existing Supabase projects | Inspect before changing; use separate development/staging resources and exact HTTPS auth redirects | Real sign-in, refresh, sign-out, permissions and two-device behavior |
| Browser vault / IndexedDB | Export encrypted backups; restore with passphrase/recovery key; enable verified sync where supported | New phone restores the intended data. Code migration alone does not transfer browser data |
| Local curriculum, uploads and generated artifacts | Inventory durable files and migrate approved material into private object storage | Object ownership, provenance, references, retrieval and backup restoration |
| Local paths and Python executables | Replace machine-specific configuration with portable runtime paths and settings | Clean machine has no dependency on Windows user folders |
| `.env` configuration | Build a complete variable inventory; supply secrets through cloud secret settings | No secret enters Git history or frontend bundles; all required flags documented |
| Local chats, skills and tools | Preserve project guidance; reconnect only necessary cloud tools/skills | Cloud task can run required checks and access intended sources |
| Uncommitted work and manual releases | Snapshot reviewed source, use branches and pull requests, automate appropriate checks | Each change has a traceable revision; app rollback uses a previous tested image |

No automatic gateway, model, TTS or database swap is justified until canonical-app selection. The two app variants have different persistence and authentication designs; do not apply one variant's migrations to the other.

## Phase 4 — GitHub and Codex Cloud setup

1. Confirm intended private repository names and existing contents. Prefer a main app repository plus separate preserved variant/research repositories, with a shared inventory document.
2. Review current files and Git history for accidental secrets before any push. Keep real learner records, private exports and provider credentials out of source history. Remediate any actual exposed credentials found.
3. Upload reviewed snapshots and required history, then verify them with fresh clones. GitHub connector read access does not by itself prove local push authentication is ready; establish that through the supported authentication flow.
4. Create a Codex Cloud environment from the chosen repository on desktop/web, if enabled for this account. Configure install/start instructions, necessary network access and test-only credentials.
5. Test installation, checks and startup in a clean cloud workspace. Publish only after setup is usable. If cloud creation is unavailable, record the actual account/workspace restriction; use paired remote access as a temporary route or evaluate a hosted workstation separately.
6. From the phone, open the published environment, request a small reversible change, inspect its diff and test results, then verify the repository update workflow.

Official setup: https://learn.chatgpt.com/docs/environments/cloud-environments

## Phase 5 — Private app preview and data migration

1. Choose a container host after runtime, speech, storage and streaming requirements are known; compare current pricing and quotas before committing to a provider.
2. Use staging resources, a private/restricted preview and HTTPS. Prepare the chosen app's container, auth origins, cookies, streaming proxy and health checks.
3. Configure a cloud AI endpoint and speech path with measured latency. Keep development credentials separate from deployed app credentials.
4. Back up existing data; rehearse migrations and restore on staging. Confirm actual Supabase/storage state rather than treating old README claims as current verification.
5. Configure logs without private prompts or credentials, request limits, provider spending controls and persistent backups.
6. Document application rollback and database recovery separately. A previous app image does not undo database changes safely.

Exit: the phone can use the preview, and the preview's API, AI gateway, speech and durable data work without the home PC. This establishes a development preview, not full product-release readiness.

## Final acceptance checks

- All identified app variants and relevant research are preserved and indexed.
- Clean cloud install, relevant automated checks and production build pass for the selected app.
- With the home PC off, a phone can open a cloud coding task, request an edit and review the resulting diff/checks.
- The separate HTTPS preview loads from the phone and remains usable after a service restart.
- Real account sign-in and applicable encrypted restore/sync work across devices.
- AI teaching streams, voice playback, microphone permission, interruption and curriculum retrieval work on the user's actual phone.
- No runtime URL, file, model, Python worker or service silently depends on the home PC.
- Source restoration, application rollback and durable-data recovery have documented, tested procedures.
- Remaining historical gaps, external service dependencies and unverified product features remain visible.

## Pending inputs and decisions

- Canonical app choice after comparison, and intended GitHub destinations.
- Codex Cloud availability in the user's account/workspace; GitHub is already readable through the connector.
- Hosting budget, region preference and phone/browser to validate.
- Supported cloud AI endpoint and credentials; required gateway routing capabilities.
- Existing Supabase/storage access and permission to create staging resources when implementation begins.
- Any older chats/files absent from supported app access or local artifacts.

## Documentation boundaries

Conversation sync does not upload a local project folder: https://learn.chatgpt.com/docs/projects

ChatGPT web memory and local Codex memory have separate stores; required guidance belongs in repository documentation: https://learn.chatgpt.com/docs/customization/memories

Paired phone access to an existing computer requires that computer to remain available: https://learn.chatgpt.com/docs/remote-connections
