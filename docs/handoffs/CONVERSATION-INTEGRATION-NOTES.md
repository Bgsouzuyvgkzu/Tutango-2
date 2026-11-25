# Tutango conversation handoff — preparation and feasibility

Prepared 7 October 2026. This handoff contains a build prompt and selected educational context. It does not implement or replace Tutango's runtime.

## Use the package

1. Open Google AI Studio **Build** mode and start a separate conversation-module project.
2. Attach `TUTANGO-TUTOR-BIBLE.md` and `PERSONALIZATION-CONTRACT.md` from this package. Paste the contents of `google-ai-studio-conversation-prompt.md` as the build request.
3. Use `omniroute` as the default. The owner clarified that model access is through Antigravity CLI behind the existing gateway. Keep recognition and synthesis as separate local/browser adapters; a Google Gemini API key is not required for this mode. Configure the OmniRoute key in server-side Secrets, and do not export upstream CLI login credentials. The user's budget is free-only. Do not enable billing or a paid fallback. Gemini Live is optional and disabled by default.
4. For the current local OmniRoute address, export the code and test its backend on this PC. Hosted preview requires a reachable, authenticated gateway endpoint.
5. Export the full project ZIP or source repository, including `INTEGRATION.md`, lockfile, schemas, and test results. Bring that source back to the Tutango developer. A screenshot or shared preview alone is insufficient for integration.

## What is established

Google AI Studio documents a Node.js server runtime, third-party API access, and server-side secret configuration. Its Build documentation also describes ZIP export. These make a separate, exportable module a supported development approach. They do not establish that generated code will meet Tutango's acceptance criteria. [Full-stack guide](https://ai.google.dev/gemini-api/docs/aistudio-fullstack), [Build and export guide](https://ai.google.dev/gemini-api/docs/aistudio-build-mode).

Gemini Live documents native streaming audio, interruption, transcriptions, and tool use. Secure browser access can use server-minted ephemeral tokens; session continuity has its own resumption rules. The model and API access must be verified for the configured Google project. [Live overview](https://ai.google.dev/gemini-api/docs/live-api), [Tool use](https://ai.google.dev/gemini-api/docs/live-api/tools), [Ephemeral tokens](https://ai.google.dev/gemini-api/docs/live-api/ephemeral-tokens), [Session management](https://ai.google.dev/gemini-api/docs/live-api/session-management).

As checked on 7 October 2026, Google's pricing page lists `gemini-3.8-live` with free-tier input/output pricing. An API key from a Free Tier project can be used without upgrading to paid usage, subject to that project's access and active quota. This is quota-limited access, not unlimited free production service. Create a key at the AI Studio API Keys page and retain Free Tier status. [Pricing](https://ai.google.dev/gemini-api/docs/pricing), [Key setup](https://ai.google.dev/gemini-api/docs/api-key), [Billing tiers](https://ai.google.dev/gemini-api/docs/billing), [Rate limits](https://ai.google.dev/gemini-api/docs/rate-limits).

OmniRoute's API reference documents streaming chat and separate audio endpoints. Those are distinct capabilities; the gateway's existence does not establish availability of an upstream speech provider. Its documented generic WebSocket/Responses transports do not establish Gemini Live audio support. [OmniRoute API reference](https://github.com/diegosouzapw/OmniRoute/blob/main/docs/reference/API_REFERENCE.md).

Local inspection found OmniRoute package **3.8.49**, with chat/audio routes and a dashboard event WebSocket server. Inspection of the installed source and route manifest did not identify a Gemini Live audio bridge. Tutango itself rejects `liveValidated` configuration because no validated live adapter is implemented. This is code inspection, not a live credential/model test; no provider keys were read and no inference requests were sent during this task.

The current Tutango configuration was checked by reading only allowlisted non-secret settings: `OMNIROUTE_BASE_URL=http://127.0.0.1:20128/v1` and `OMNIROUTE_TUTOR_MODEL=antigravity/gemini-3.6-flash-low`. Provider keys were not read. These values identify the current route; they do not prove present quota or upstream billing status. A hosted AI Studio backend's loopback address refers to its own host, so it cannot use that address to reach this PC. Exporting and running the new backend locally is the direct way to reuse the current setup.

## Integration to perform after source returns

- Connect the browser voice client through `apps/web/src/whiteboard/whiteboard-bridge.ts` or its replacement adapter. Retain existing host controls and microphone state.
- Supply selected learner records through `selectedLiveContext` / `buildLiveBrief` in `packages/core/src/whiteboard/live-context.ts`. The host remains responsible for scoped selection, evidence semantics, corrections, and persistence.
- Bridge board requests and annotation events through `apps/web/src/whiteboard/workspace-bridge.ts` and the existing whiteboard backend. Preserve renderer ownership, IDs, revisions, student ink, and actual-delivery acknowledgements.
- Connect authorization, revocation, provider secrets, and any server relay through `services/api`. Reconcile existing processor disclosures when cloud microphone audio or a new provider is enabled.
- Replace the old action/turn adaptation deliberately. The current runtime imposes short-turn and compulsory-check rules; the Tutor Bible describes a more flexible teaching foundation. The new prompt uses the latter as the target and keeps resource limits separate.
- Verify both chosen provider behavior and physical microphone/speaker behavior. Compare actual response latency, barge-in, annotation handling, and tutor quality. A different builder alone does not remove provider latency or guarantee a natural tutor.

## Package boundaries

The archive contains only this guide, the prompt, and copies of the two educational policy documents. The Tutor Bible contains reference links, including links to historical companion documents that are not in this package. The prompt is self-contained and does not require those companions.

The package excludes environment files, API keys, learner records, board snapshots, private runtime outputs, recordings, and the full application source. No existing implementation files were edited for this handoff.
