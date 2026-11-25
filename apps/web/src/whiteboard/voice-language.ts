import type { KokoroTTS } from 'kokoro-js';
import { phonemizeHindi } from './hindi-phonemizer';

/** Kokoro 1.0 ships Hindi weights, while kokoro-js 1.2.1's high-level voice list is English.
 * Use its public token-to-audio API with the model publisher's Hindi phonemizer/voice. */
export async function hindiSpeech(tts: KokoroTTS, text: string, speed: number) {
  // Explicit owner restriction pending mixed-script pronunciation review.
  // This does not enable a new language or authorize Latin terms in Hindi.
  if (/[A-Za-z]/.test(text)) throw new Error('Hindi speech currently requires Devanagari. Keep English terms on the board.');
  const phonemes = await phonemizeHindi(text);
  const ids = tts.tokenizer(phonemes, { truncation: false }).input_ids;
  if (Number(ids.dims.at(-1)) > 512) throw new Error('This sentence needs to be shorter.');
  const options = { voice: 'hf_alpha', speed } as unknown as Parameters<KokoroTTS['generate_from_ids']>[1];
  return tts.generate_from_ids(ids, options);
}
