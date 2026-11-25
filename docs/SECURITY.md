# Privacy and trust boundaries — development build

## Implemented local boundary

A random 256-bit data key encrypts the serialized workspace using AES-GCM. Each write uses a new
96-bit random nonce and purpose-bound associated data. PBKDF2-SHA256 with a random salt and 600,000
iterations derives the passphrase wrapping key. A separate random recovery key wraps the same data
key. Non-extractable CryptoKeys stay in process memory; wrapped keys and ciphertext go to IndexedDB.
This is application encryption using WebCrypto, not a novel encryption algorithm.

Authentication failures, modified ciphertext and wrong purpose contexts fail closed. Imported plaintext
is validated after authenticated decryption. Iteration counts and input sizes are bounded. Writes use
an IndexedDB transaction that checks the previously known ciphertext before replacing it. A stale tab
must export its unsaved work and reload; there is no silent cross-tab merge. A failed save prevents
locking from discarding the only current in-memory copy.

The unlocked browser, its JavaScript origin and the local machine are trusted. This does not defend
against malware, malicious extensions, an XSS-compromised origin or someone using an unlocked
device. JavaScript memory zeroization cannot be guaranteed. Recovery files grant access and must
be kept separately from backups. A remembered Google account cannot reset an encryption key.

## Connected vault boundary

Cloud snapshots use the same private data key and authenticate their project, account,
vault and revision as associated data. Database ownership/RLS, enrolled Auth sessions,
revocation and compare-and-swap writes restrict ciphertext access. The browser retains
an encrypted merge baseline and durable encrypted outbox. Conflicting edits require
an explicit choice; a fresh browser requires the vault passphrase or recovery key.
See [CLOUD-SYNC.md](CLOUD-SYNC.md) for the protocol, setup and remaining limits.
Hosted Supabase/OAuth verification is still pending; local SQL and browser tests use
a substituted Auth boundary. Device enrollment denotes a sign-in session, not hardware
attestation. Revocation cannot erase downloaded plaintext or encrypted copies.

## Connected AI boundary

The optional API validates identity through Supabase and issues short-lived, revocable grants for
one concept. The browser sends only the current question and selected lesson context. It never sends
the vault key. Server/provider processing necessarily sees that authorized plaintext.

Provider secrets belong to server configuration. Only a configured OmniRoute URL receives model
traffic. TLS is required outside loopback. The adapter requests no memory/cache and no storage;
these headers are requests, not verified provider retention guarantees. Inspect the actual gateway,
account agreement and processor behavior before student use. App logging is disabled for prompts.

Answer-schema and citation-ID validation do not prove semantic truth. Responses remain AI drafts.
Live audio is disabled until a protocol-aware bridge enforces the same trust boundary and passes
real integration tests. A configuration flag cannot turn a generic network relay into a safe tutor.

## Work still required

- Real Supabase/OAuth verification, key rotation, encrypted record/chunk scaling,
  cloud account deletion/retention, authenticated backup history and independent crypto review.
- Hardened production CSP, dependency/update policy, resource quotas, per-account cost limits,
  edge/proxy log redaction, telemetry audit and secrets management.
- Approved provider/minors processing, regional/retention guarantees, consent lifecycle and external review.
- Native keychain/keystore integration and offline asset/update integrity.
- Reviewed group E2EE, membership epochs, attachments, invitations, abuse reporting and metadata minimization.
- Independent threat-model, cryptographic implementation and penetration reviews. Local tests cannot certify these.

No community message or uploaded exam is sent by the disconnected UI in this phase.
