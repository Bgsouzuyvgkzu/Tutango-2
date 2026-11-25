# CLI Proxy API assessment for Tutango

Initial assessment: 14 October 2026. This proposal preceded installation. The subsequent completed local setup, active configuration and verification are recorded in [CLI-PROXY-API-SETUP.md](CLI-PROXY-API-SETUP.md).

## Recommendation

CLIProxyAPI is a sensible candidate for Tutango's next local gateway. Trial it alongside OmniRoute and switch after it produces valid teaching streams with better reliability and measured response times. The integration is small because Tutango already uses an OpenAI-compatible HTTP boundary. There is no measured evidence yet that CLIProxyAPI will be faster on this PC/account.

Treat gateway overhead, upstream model availability, account quota and local speech synthesis as separate problems. Replacing the gateway can help its routing and process behavior; it cannot supply an unavailable model or replenish the same upstream account's quota.

The upstream project documents Antigravity access, streaming and text/image input through compatible APIs. These match the main Tutango requirements. [CLIProxyAPI README](https://github.com/router-for-me/CLIProxyAPI/blob/v8.0.28/README.md).

## Infrastructure inspected

| Component | Current configuration or implementation | Effect on migration |
| --- | --- | --- |
| Web app | React/Vite; configured preview port 5190 | Keep the existing browser-to-Tutango API connection. |
| Tutango API | Fastify; configured loopback port 8790 | Continue to own authorization, selected learner context and stream cancellation. |
| Model gateway | Installed OmniRoute 3.8.49; configured base URL `http://127.0.0.1:20128/v1` | Replace this connection with a separate local CLIProxyAPI listener. |
| Teaching model | `antigravity/gemini-3.6-flash-low` | Verify a working upstream model and its new client-visible ID. |
| Teaching transport | `/chat/completions`, bearer authentication, JSON content inside SSE; incremental action validation | Reuse the existing teaching engine after compatibility checks. |
| Annotation input | OpenAI-style text/image messages in the live tutor and board interpretation path | Verify actual image understanding, not just ordinary text replies. |
| Learning review | Optional separate model; otherwise the teaching model; 20-second endpoint deadline | Keep it off the response path and avoid unnecessary competition for upstream quota. |
| Speech | Local Kokoro; browser recognition or local Whisper | A gateway switch does not remove local voice startup/synthesis time. |
| Persistence | Encrypted local vault and Supabase sync integration | No database or vault migration is required for this gateway change. Hosted account verification remains separate. |
| Native live audio | Disabled; no implemented, validated live bridge in the current API | Retain the existing text-stream-plus-local-speech architecture during the trial. |

These are configured values and code findings, not claims that every component was running. During inspection, port 20128 was listening and an authenticated model-list request returned HTTP 200. No listener was observed on 8317, 8790 or 5190 at that time. Model listing used the existing gateway credential without displaying it; no inference request was sent.

## What the existing evidence says

The 5 October [stored benchmark](../outputs/live-integration/latency-benchmark.json) recorded an 11.78-second first content token for a one-word control. The full tutor using the gateway default took 11.43 seconds to first content and 11.91 seconds to its first valid action. This points to substantial delay before content in the gateway/upstream path, but does not isolate OmniRoute overhead from provider queueing or inference. It was a small uncontrolled sample.

The [14 October implementation report](../outputs/kiro-implementation-20261014/IMPLEMENTATION-REPORT.md) records upstream failures across the real scenario runs and latency controls. It includes `model_not_found`/404 errors inside HTTP 200 SSE and a separate 429 from the advertised `agy` alias. Failure durations are not successful first-token measurements. The report does not establish the cause of the reported process crashes.

Today's model list still advertises the configured model. That demonstrates that an advertised ID is insufficient evidence of a usable route. A migration needs a successful content response and a valid Tutango action, not just a healthy listener or populated catalogue.

The [integration record](LIVE-TUTOR-INTEGRATION.md) also reports roughly 2.9–5.1 seconds for first uncached PCM synthesis in earlier runs. That is another contributor to when the learner actually hears the tutor. Keep cold voice preparation separate from warm voice measurements.

## Proposed integration

The intended flow is:

```text
Student browser -> Tutango API -> CLIProxyAPI -> Antigravity account/model
                         |
                         +-> validated actions -> browser board and local speech
```

Run CLIProxyAPI independently on loopback port 8317. Keep OmniRoute available at 20128 during evaluation. Do not put one gateway behind the other: that adds another failure point and makes a speed comparison harder to interpret.

Use the main project release for the first trial; the inspected latest release was [v8.0.28](https://github.com/router-for-me/CLIProxyAPI/releases/tag/v8.0.28). Pin the tested build. A native Windows installation is sufficient for the current topology; Docker or a new cloud server is not required. Add startup and restart supervision when adopting it as the regular gateway.

Authenticate the intended Antigravity account separately in CLIProxyAPI. Its source provides `--antigravity-login`, `--config` and an OAuth callback-port override. The existing OmniRoute client key is not a substitute for that upstream login. Keep credential files outside the repository and its synced project folder. [Release entry point](https://github.com/router-for-me/CLIProxyAPI/blob/v8.0.28/cmd/server/main.go).

Inspect CLIProxyAPI's authenticated `/v1/models` response and verify the selected model with synthetic input. Do not copy the OmniRoute `antigravity/` prefix or its `-low` suffix by assumption: either can represent gateway-specific routing or thinking behavior. A stable application alias such as `tutango-tutor` is a useful later choice after the upstream mapping works.

For an isolated pilot, the current API can use the existing environment names:

```dotenv
OMNIROUTE_BASE_URL=http://127.0.0.1:8317/v1
OMNIROUTE_API_KEY=<new CLIProxyAPI client key>
OMNIROUTE_TUTOR_MODEL=<verified CLIProxyAPI model ID>
```

Supply these as temporary server/test-process values first. The existing saved `.env` remains the rollback configuration until adoption. If a reflection model is configured, verify its mapping independently. All client credentials continue to stay in the Tutango server.

A clean permanent integration should then:

- Introduce gateway-neutral configuration names with temporary support for the old names, and give the HTTP adapter a neutral filename.
- Update processor labels, setup documentation and evaluation scripts to describe the selected gateway accurately.
- Review the OmniRoute-specific no-cache/no-memory headers. Preserve `store:false`, but do not treat those headers as CLIProxyAPI retention controls or as verified upstream guarantees.
- Preserve cancellation, delivered-prefix history, topic grants, JSON validation and checks for errors inside HTTP 200 streams. These already live in Tutango's API and teaching engine.

No frontend, whiteboard renderer, personalization or Supabase rewrite is needed to try the new model boundary.

## Initial gateway policy

Use the tested release's configuration template. The inspected v8 layout has nested settings; avoid mixing it casually with older flat examples. Relevant settings and proposed starting values follow. These values are evaluation choices, not measured optima. [Versioned configuration](https://github.com/router-for-me/CLIProxyAPI/blob/v8.0.28/config.example.yaml).

| Setting | Proposed value |
| --- | --- |
| `server.host` / `server.port` | `127.0.0.1` / `8317` |
| `access.api-keys` | New private Tutango client key |
| `management.allow-remote` | `false` |
| `routing.retry.request-retry` | `1` |
| `routing.retry.max-retry-credentials` | `2` per round |
| `routing.retry.max-retry-interval` | `2` seconds |
| `routing.cooldown.disable-cooling` | `false` |
| `routing.cooldown.transient-error-cooldown-seconds` | `5` seconds initially |
| `requests.streaming.bootstrap-retries` | `0` initially |
| `oauth.providers.antigravity.antigravity-credits` | `false` to preserve the free-only budget |
| `observability.logs.request-log` / `debug` | `false` / `false` |

Additional retry rounds and credentials can multiply attempts; a per-round credential limit is not a total request-attempt limit. Keep account usage modest during the trial. Review error-log content separately, since disabling ordinary request logging alone does not establish retention behavior. Keep diagnostics to status/error category, elapsed time, selected model and retry count where possible.

## Acceptance and rollback

First establish a working model. Then compare both gateways using the same account, upstream model, thinking setting, prompt flags and synthetic scenarios, with reflection disabled during latency measurement. Alternate the gateways sequentially to reduce time-of-day and account-load bias. If the old model is unavailable, compare working replacements separately and label the result as a gateway-and-model migration; it cannot prove a proxy-only speed gain.

Use the existing scenario runner and its immutable output directories. Run a small control/scenario sample first to avoid wasting quota on a broken mapping. Follow with all 14 teaching scenarios once the connection works. Record successful first content token, first validated action, warm first audible speech, total time, repairs, cancellations, error category and failure rate. Count failures separately; do not report them as fast responses.

Check ordinary lessons, Hindi, annotation images, interruption, partial-stream failures and optional review. Review teaching content as well as structural validity. For the initial small sample, compare median and slowest successful runs; collect enough observations before interpreting a tail percentile. Repeat a modest session across idle periods and temporary upstream failures to assess operational stability.

Adopt CLIProxyAPI when the results show useful speed/reliability improvement without losing teaching behavior. Restore the original gateway values if validation or stability regresses. The local browser/API topology remains appropriate for development; a future hosted backend needs a reachable private gateway deployment and cannot reach this PC through its own loopback address.

## Decision boundary

Proceed with a local parallel trial. The strongest reasons are its compatibility with the existing Antigravity route and Tutango's small, replaceable gateway boundary. If upstream quota is the dominant problem, the same account will still run out. If a stale model mapping dominates, fixing the model may also improve OmniRoute. If local synthesis dominates first speech, work on that separately. A full cutover should follow actual successful measurements, rather than the assumption that a different implementation language guarantees faster tutoring.
