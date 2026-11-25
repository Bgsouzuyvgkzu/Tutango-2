# Local voice dependencies

The build copies installed, pinned speech runtimes into `apps/web/public/voice-assets`.
Model weights and Kokoro voice embeddings are fetched from their publisher on first use.
The app does not send narration text to a remote TTS service.

| Component | Source | License notice |
| --- | --- | --- |
| Kokoro / kokoro-js | https://github.com/hexgrad/kokoro | Apache-2.0; copied into `voice-assets/licenses` |
| Transformers.js | https://github.com/huggingface/transformers.js | Apache-2.0; copied into `voice-assets/licenses` |
| English phonemizer.js | https://github.com/xenova/phonemizer.js | Package Apache-2.0; includes eSpeak NG components |
| Hindi eSpeak NG runtime, version 0.3.5 | https://github.com/echogarden-project/espeak-ng-emscripten | GPL-3.0; unmodified runtime and data, with COPYING at `voice-assets/licenses/espeak-ng.txt` |
| eSpeak NG source | https://github.com/echogarden-project/espeak-ng/tree/fork | Source and build instructions for the Hindi runtime above |
| Silero / browser VAD | https://github.com/ricky0123/vad | Third-party VAD license is preserved in this folder and copied to `voice-assets/licenses/vad.txt` |

The full Hindi phoneme table loads only when Hindi is selected. English uses the smaller
English phonemizer already required by kokoro-js. Preserve the accompanying licenses
and corresponding source information when distributing these generated assets.
