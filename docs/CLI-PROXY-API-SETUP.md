# CLI Proxy API local setup

Completed 14 October 2026 for the owner's existing local Tutango preview.

## Active connection

| Component | Installed or configured value |
| --- | --- |
| Desktop manager | EasyCLIProxyAPI 0.3.37, official Windows x64 archive; GitHub asset SHA-256 verified |
| Proxy engine | Bundled CLIProxyAPI 8.0.27 |
| Provider authorization | Antigravity OAuth; Google sign-in and authorization completed by the owner |
| Gateway | `http://127.0.0.1:8317/v1` |
| Tutor model | `gemini-3.8-flash-high` |
| Requested reasoning | `low` |
| Tutango API | `http://127.0.0.1:8790` |
| Tutango preview | `http://127.0.0.1:5190/#/learn` |

The desktop application is installed under `%USERPROFILE%\.local\share\Tutango-CLIProxy\EasyCLIProxyAPI-0.3.37`, outside the synced project directory and the desktop app's package cache. Authentication files remain in that local installation. A launch shortcut was prepared under Programs.

Tutango uses its existing server-only `OMNIROUTE_BASE_URL`, `OMNIROUTE_API_KEY`, `OMNIROUTE_TUTOR_MODEL` and `OMNIROUTE_TUTOR_REASONING` settings to reach the new gateway. Their legacy names do not mean requests still go through OmniRoute. The new client key was stored in the ignored server `.env`; it was not displayed or placed in frontend variables. No teaching feature switches were enabled.

Both services are running locally. The installed manager starts its core on launch; to restart Tutango later, run the existing `npm run dev` from the project. The gateway must also be running.

## Gateway policy

The proxy listens only on loopback and remote management remains disabled. Antigravity credit fallback is disabled. Cooldown scheduling is enabled, transient-error cooldown is initially five seconds, additional credential retry rounds are bounded to one, the credential cap is two per round, and cooldown waiting is limited to two seconds. Ordinary request/debug logging and usage aggregation are disabled. These settings were checked again after restarting the manager; a successful model listing confirmed that the saved account remained usable.

The policy preserves the owner's no-additional-credit-use preference. Account quota still applies. Logging settings do not independently certify upstream retention behavior.

## Verification

All inference inputs were authored synthetic examples. No saved learner vault was opened or sent during setup.

| Check | Actual result |
| --- | --- |
| Google OAuth completion | Saved account authorization; authenticated model listing exposed eight models |
| Small content control, `gemini-3-flash` | HTTP 200, exact `READY` response, approximately 2.26 seconds total |
| First full teaching check, `gemini-3-flash` | Connection worked; teaching validation ended in `provider-stop` after a repair. This route was not adopted. |
| Newer Flash, native default | Three accepted actions and question handoff; first valid action approximately 17.67 seconds; one repair |
| Newer Flash, requested low reasoning | Three accepted actions and question handoff; first valid action approximately 5.66 seconds; one repair |
| Actual Tutango API, scoped synthetic grant | HTTP 200, three accepted actions, question handoff and no repairs; first valid action approximately 17.61 seconds; test grant revoked afterward |
| Restart and final availability | Gateway still listed eight models; API health and web page returned HTTP 200 |

The successful direct and API samples prove the configured connection and existing teaching transport work. They are a small, variable sample, not a controlled speed benchmark, a teaching-quality certification or a first-audible-speech measurement. Requested reasoning metadata does not independently prove the upstream thinking setting was honored.

The browser was opened to the local Tutango preview using the browser connector. Test scripts and measurement results are retained in the ignored `.local` directory.

## Rollback and boundaries

Original gateway and Tutango environment backups were retained outside the project under the installation's sibling `backups` directory. OmniRoute was left installed and running at port 20128. Restoring the previous server environment and restarting Tutango restores that route; verify its model availability separately.

This setup uses the current development preview. Supabase hosted-account verification, native live audio, physical microphone behavior, annotation-image acceptance and broader real teaching evaluation remain separate work. The local setup does not enable production or minor-processing approval.
