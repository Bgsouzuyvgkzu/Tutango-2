# Phase 1 engineering checkpoint — 2026-10-01

## Result

The local study/evidence/privacy slice builds and passes its defined automated checks. This is an
internal foundation checkpoint, not a declaration that Tutango or deep personalization is finished.

## Verification performed

- `npm run check`: passed strict TypeScript checks, **73 core/API tests**, and web/API build.
- `npm run test:e2e`: **7 Chromium flows passed** on the Windows development host.
- Visual inspection of the desktop home, semantic board, learner journey and mobile dark layout.
  Screenshots are generated under `.local/qa/` and are not checked into source control.
- Original answer keys checked against their mathematical equations over 100 seeds per family.
- Practice generation tested for distinct questions in each 20-item set over 100 seeds per family.

Browser coverage:

1. Navigate all current local screens without a runtime exception.
2. Select board content, save an anchored note, draw a stroke, request clarification, record a pace
   preference and inspect the resulting evidence without inferring mastery from viewing.
3. Submit practice with numeric errors and ambiguous input; inspect and exclude an observation.
4. Save encrypted notes, inspect IndexedDB for absence of plaintext, reload, reject a wrong password,
   unlock, export, lock, then recover in a fresh browser context with the separate recovery key.
5. Add a personal task and render it safely on the home page.
6. Edit a vault in two tabs; reject stale writes and retain the unsaved copy for export.
7. Use mobile navigation and dark appearance with reduced motion, no horizontal page overflow,
   and the expected readable heading color.

## Corrections made during verification

- Replaced the initial aggregate progress heuristic with evidence dossiers, provenance and explicit
  uncertainty. Guided answers and self-ratings do not become independent understanding.
- Preserved first-opportunity order when observation timestamps tie; UUID order is not chronology.
- Excluded model-only interpretations, ambiguous responses and unsupported misconception diagnoses.
- Kept task-family variation distinct from transfer; recent lesson/card/solution exposure resets the
  opportunity to observe delayed recall.
- Removed duplicate generated practice items and assigned stable identities to the underlying items.
- Replaced permissive comma stripping and floating-point answer tolerance with exact rational checks.
- Added full workspace validation after decryption, bounded envelope validation and conflicting-write
  protection. Failed persistence prevents locking from throwing away unsaved work.
- Fixed a personal-task dashboard crash, state-mutating sorting, question-selector labeling and dark
  text color. Added modal names, bounded student inputs and reduced-motion handling.
- Removed the generic live WebSocket relay. A protocol-aware OmniRoute adapter is required in Phase 2.

## Limits of this evidence

No real Supabase, OAuth or provider integration was exercised. API tests inject fake identity and AI
responses; they verify access boundaries and request/response contracts. Encryption tests validate
implemented behavior, not cryptographic certification. Browser coverage is Chromium, not the full
native/device/accessibility matrix. No claim of effectiveness, complete bilingual quality, safety
approval or calibrated prediction is supported by these tests.

No production deployment, public release, purchase, or external account changes were made.

## Next phase handoff

Follow Phase 2 in PHASES.md: encrypted cloud schema/RLS and sync/device protocols, followed by a real
OmniRoute native-audio feasibility gate and speech/board execution protocol. The owner will eventually
need to provide the chosen development accounts and approve the relevant processing agreements.
Keep provider credentials out of the browser and do not enable student cloud processing prematurely.
