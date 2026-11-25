# Encrypted account persistence — implementation and verification

This is an engineering milestone toward Tutango, not completion of the product or
the connected tutoring phase. The learner interpretation model, fluent voice tutor,
adaptive textbook, curriculum, native clients, and educational validation remain open.

## Data path

The browser encrypts the complete workspace with its existing AES-256-GCM vault
key. Cloud payload authentication binds the Supabase origin, account UUID, vault
UUID and revision. The server stores ciphertext, wrapped keys and ownership/device
metadata. It never receives the passphrase, recovery key, raw key, notes or learner
journal in plaintext through these sync endpoints. Model processing has a separate
explicit sharing boundary; this feature does not make cloud AI end-to-end encrypted.

Supabase Auth establishes the account. A real, non-anonymous `auth.sessions` row
must match the JWT's `session_id` and user ID. Enrolling connects that sign-in
session to vault access. A device label is user-supplied metadata, not hardware
attestation. Revocation blocks that session's subsequent reads/writes, including
with an otherwise unexpired JWT. It cannot erase downloaded copies or prevent an
account owner from enrolling a new sign-in. Google account recovery does not recover
the vault key. On a new browser the student supplies their passphrase or recovery key.

Tables deny direct browser writes. RLS restricts reads to the owner with an active
enrolled session. Security-definer RPCs have an empty search path, qualify tables,
derive ownership from Auth, and revoke public/anonymous execution. No service-role
key is needed in the application. Account-bound HTTP requests pin the checked
session token so a concurrent sign-in cannot redirect a save into another account.

## Saves and concurrent edits

1. A local vault and its cloud binding are saved in the same IndexedDB transaction.
   Both are compared with their previous versions to reject another browser tab's write.
2. Before an upload, its operation UUID and exact encrypted snapshot become a durable
   outbox entry. A lost response retries the same request. The database remembers
   idempotency receipts for seven days; older retries reconcile with the current head.
3. The database serializes changes for one account and compares the expected revision.
   A stale request cannot overwrite a newer revision. The browser merges from its last
   encrypted baseline, its current local work and the new cloud snapshot.
4. Separate records and separate profile fields merge automatically. Deletions stay
   deleted unless another device edited that same item, in which case a choice is
   required. Board strokes merge by ID. Journal events remain append-only; retractions
   remain explicit events. Duplicate/colliding IDs stop the merge.
5. Conflicting records remain local until the student selects a version. Selections
   are tied to the exact versions displayed; another incoming edit requires a fresh
   review. Export remains available. Nothing silently chooses by timestamp.
6. Ordinary study edits remain possible while network requests run. A failed local
   transaction prevents upload; a network failure keeps the outbox for retry. Locking
   or changing accounts invalidates in-flight reconciliation.

Sync begins only after explicit connection and runs while unlocked after edits,
on focus/reconnect and periodically. The status reports the last acknowledged
revision, offline/error states and unresolved conflicts. Restoring over an existing
local vault or a nonempty temporary session is refused until that work is preserved.
Deleting the local workspace does not delete the cloud copy.

## Connect the existing development services

1. Copy `.env.example` to `.env` if it does not exist. Fill in
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_URL`,
   `SUPABASE_PUBLISHABLE_KEY`, and the OmniRoute server-only settings. Never put a
   service-role/provider secret in a `VITE_` variable. `.env` is git-ignored.
2. Apply `supabase/migrations/202610020001_encrypted_vault_sync.sql` to the
   **development** Supabase project through its SQL editor or the Supabase CLI.
   The migration creates new tables and functions; it is not a repeatable seed script.
   Keep `tutango_private` out of the project's exposed API schemas.
3. Enable Google OAuth in Supabase. Allow the app's development redirect origin
   (`http://localhost:5180`) and configure the Google provider's callback to the
   Supabase project's Auth callback URL. Use HTTPS origins for a hosted build.
4. Start/restart `npm run dev` and `npm run dev:api` so they load the configuration.
5. In Settings, sign in, create/unlock a vault, name the device and connect it.
   In a separate browser, sign in to the same account and restore with the vault
   passphrase or recovery key. Compare notes, annotations, journal, plans and profile.
6. Test two offline edits, a conflicting edit, sign-out and revocation. Sign in with
   a second account and verify it cannot restore the first account's workspace.
   Record the real project test result before calling hosted integration verified.

The owner has confirmed both Supabase and OmniRoute exist. Their URLs/credentials
have not yet been supplied to this checkout. No hosted migration, Google OAuth flow,
or real provider call has been performed by this milestone.

## Verification layers

- `npm test`: crypto/merge/sync protocol tests and the **actual SQL migration** run
  in PGlite's embedded PostgreSQL engine. Test-only Auth functions supply claims;
  production uses Supabase's real Auth schema. SQL tests exercise roles, grants,
  RLS, session ownership, revocation, input rejection, revisions and idempotency.
- `npm run test:cloud`: independent Chromium browsers run the real UI, crypto,
  IndexedDB persistence and HTTP adapter against that PostgreSQL migration.
  The test harness substitutes Auth/PostgREST HTTP endpoints and fixed test identities.
  It is not Google OAuth or a hosted Supabase deployment. It binds only to loopback,
  is never imported by application code, and accepts no real credentials.
- `npm run test:e2e`: regression coverage for the existing local study experience.
- Hosted Supabase/Auth/PostgREST and OmniRoute verification remains a separate gate.

## Limits before release

This version sends full snapshots (under 8 MiB), with one vault per account and at
most 20 active sign-in sessions. Larger attachments and long histories need encrypted
record/chunk storage, quota enforcement, efficient delta sync and retention controls.
Automatic schema/key migrations, key rotation, account/cloud deletion, authenticated
backup history, independent crypto assessment, real parallel-database load tests,
and native/offline lifecycle work remain required. The single-connection SQL harness
does not prove transaction behavior under actual concurrent PostgREST requests.

An unlocked web client can read decrypted content; XSS or a compromised device can
therefore compromise it. A hostile server could roll back a fresh device's entire
history; an existing device rejects revisions older than its remembered baseline.
Independent rollback witnesses and broader endpoint hardening remain release work.
